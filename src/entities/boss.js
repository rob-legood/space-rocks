import { bossHp } from '../difficulty.js';
import { BOSS } from '../config.js';
import { drawAtWrappedPositions, wrap } from '../utils/canvas.js';
import { circlesOverlap } from '../utils/collision.js';

// Shared boss framework. Every boss is a Boss (or a subclass registered in
// src/entities/bosses/index.js). The base class owns what all bosses share:
//   - hp and phases: crossing a `BOSS.roster[name].phases` hp fraction calls
//     onPhase() once and queues a 'phase' event (taunt banner, music)
//   - warp-in: materialising for BOSS.warpInDuration, harmless and untouchable
//   - sub-parts (BossPart): turrets, eyes, emitters with their own hp. A part with
//     `protects: true` armours the body until it is destroyed
//   - the death timeline: hp 0 → dying (chained 'blast' events, tumbling, no
//     longer solid) → `finished`, when the game plays the final explosion and loot
// The game drains shots with takeShots() and events with takeEvents() every frame,
// so entity code never touches game state. Events a subclass can queue with emit():
//   { type: 'taunt', text, prefix? }     banner with the boss's title, or `prefix`
//   { type: 'sfx', name }                a sound from the game's BOSS_SOUNDS table
//   { type: 'spawnAsteroid', rock }      add an Asteroid the boss built to the field
//   { type: 'crumbleAsteroids', rocks, quiet }  remove these asteroids, no loot
//                                        (quiet: no splinters or sound, e.g. swallowed)
//   { type: 'spawnHostile', kind, at, entry }  spawn a hostile (e.g. 'drone') there
//   { type: 'sparks', at, count, angle?, spread?, color? }  a spray of spark particles
//   { type: 'shed', at }                 platinum glitter particles
//   { type: 'loot', at, loot }           drop loot ({ minCoins, maxPlatinum, ... })
//   { type: 'warpHostile', kind, at, entry }  warp a hostile in there (flare first)
//   { type: 'fireMissile', missile }     launch a homing missile (as Bomber.tryFire builds it)
//   { type: 'playerShot', from }         one of the player's own bullets, from { pos, angle }
//   { type: 'loseLife' }                 the player dies as whatever a gripping boss has made of them
//   { type: 'coolGun' }                  clear the cannon's heat
//   { type: 'dismissHostiles', hostiles }  these warp out, no loot; its own still arriving are called off
//   { type: 'drain', amount }            take `amount` § from the player's bank (it can go
//                                        negative: debt); the game calls deposit(paid, debt)
//   { type: 'breakAsteroid', rock }      break a rock as a shot would
//   { type: 'shake', px }                screen shake
//   { type: 'protectShip', time }        make the ship invulnerable for at least `time` s
//   { type: 'raiseWalls', inset, sight?, strays? }  energize the world's edges (src/walls.js)
//   { type: 'dropWalls', axis? }         'x' or 'y' walls go down; both when omitted
//   { type: 'expandArena' }              the arena pull-back, for a boss that arrived without it
// A boss with a drawBackdrop(ctx, bounds) or drawOverlay(ctx, bounds) gets it drawn under
// or over everything in play. A boss or part that is `harmless` doesn't kill the ship on
// contact. A boss's strikes(ship, bounds) kills it like a shot would (a beam, say).
// A boss that is `finished` and `peaceful` leaves without the final explosion, and the exit
// opens where it was, to its `exitMusic` if it has one (else the victory tune). While it's `freed` it has no HP bar.
// A boss's timeFlow(dt, controls, ship), if it has one, returns how fast the game runs (1: as usual).
// While a boss has `freeFire`, the cannon builds no heat. `lowMark`: an hp fraction marked on its bar.
// While a boss is `lurking`, nothing gives it away: no arrival banner and no HP bar.
// While a boss is `gripping`, it moves the ship itself: the controls and guns are
// dead, and nothing can kill it. While one `sparesShip`, nothing can kill it, but the player flies on.
//
// Subclasses override think() (movement and attacks), drawBody(), and the hooks
// onPhase(), onPartDestroyed() and onDeath(). The base think() is the placeholder
// behaviour: drift, turn slowly, fire a shot in a random direction every shotInterval.
export class Boss {
  constructor(x, y, {
    name = 'boss',
    title = 'Boss',
    hp = BOSS.hp,
    size = BOSS.size,
    speed = BOSS.speed,
    shotInterval = BOSS.shotInterval,
    minCoins = 0, maxCoins = 0,
    minPlatinum = 0, maxPlatinum = 0,
    minDilithium = 0, maxDilithium = 0,
  } = {}) {
    const cfg = BOSS.roster[name] ?? {};
    this.name   = name;
    this.title  = title;
    this.color  = cfg.color ?? BOSS.color;
    this.music  = cfg.music ?? null;
    this.arrivalTaunt = cfg.arrival ?? null;
    this.defeatTaunt  = cfg.defeat ?? null;
    // Highest threshold first, so phase N is the Nth threshold crossed.
    this.phases = [...(cfg.phases ?? [])].sort((a, b) => b.at - a.at);
    this.phase  = 0; // thresholds crossed so far

    this.pos    = { x, y };
    const heading = Math.random() * Math.PI * 2;
    this.vel    = { x: Math.cos(heading) * speed, y: Math.sin(heading) * speed };
    this.angle  = 0;
    this.spin   = (Math.random() < 0.5 ? -1 : 1) * BOSS.spin;
    this.radius = size;
    this.hp     = hp;
    this.maxHp  = hp;
    this.shotInterval = shotInterval;
    this.shotTimer    = shotInterval * (0.5 + Math.random() * 0.5);

    this.hitFlash   = 0;
    this.warpTimer  = BOSS.warpInDuration;
    this.dying      = false;
    this.deathTimer = 0;
    this._blastTimer = 0;
    this.parts      = [];
    this._shots     = [];
    this._events    = [];

    this.minCoins = minCoins; this.maxCoins = maxCoins;
    this.minPlatinum = minPlatinum; this.maxPlatinum = maxPlatinum;
    this.minDilithium = minDilithium; this.maxDilithium = maxDilithium;
  }

  get materialising() { return this.warpTimer > 0; }
  // Solid and hittable at all (bullets meet it, it can ram the ship).
  get vulnerable()    { return this.warpTimer <= 0 && !this.dying; }
  // The body takes damage only while no protecting part is left standing.
  get exposed()       { return this.vulnerable && !this.parts.some(p => p.protects && !p.dead); }
  get finished()      { return this.dying && this.deathTimer <= 0; }
  get livingParts()   { return this.parts.filter(p => !p.dead); }
  // hp fractions of the phase thresholds, for the HP bar's tick marks.
  get phaseMarks()    { return this.phases.map(p => p.at); }
  get bossColor()     { return this.color; }

  addPart(opts) {
    const part = new BossPart(this, opts);
    this.parts.push(part);
    part.place(this);
    return part;
  }

  update(dt, bounds, ctx = {}) {
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    for (const p of this.parts) if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);

    if (this.warpTimer > 0) {
      this.warpTimer = Math.max(0, this.warpTimer - dt);
      this._placeParts(bounds);
      return;
    }

    if (this.dying) {
      const D = BOSS.death;
      this.deathTimer = Math.max(0, this.deathTimer - dt);
      this._blastTimer -= dt;
      while (this._blastTimer <= 0 && this.deathTimer > 0) {
        this._blastTimer += D.blastInterval;
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * this.radius * D.blastSpread;
        const at = { x: this.pos.x + Math.cos(a) * r, y: this.pos.y + Math.sin(a) * r };
        wrap(at, bounds);
        this._events.push({ type: 'blast', at, radius: this.radius * D.blastScale });
      }
      const keep = Math.pow(D.drag, dt);
      this.vel.x *= keep;
      this.vel.y *= keep;
      this.angle += Math.sign(this.spin) * D.spin * dt;
    } else {
      this.think(dt, bounds, ctx);
      this.angle += this.spin * dt;
    }

    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    wrap(this.pos, bounds);
    this._placeParts(bounds);
  }

  // Placeholder behaviour: drift and fire a shot in a random direction.
  // ctx: { target } — the player's ship, or null while it's dead or warping.
  think(dt) {
    this.shotTimer -= dt;
    if (this.shotTimer <= 0) {
      this.shotTimer += this.shotInterval;
      this.fire(Math.random() * Math.PI * 2);
    }
  }

  // Queue an enemy bullet heading `angle`, from `from` (default: the boss's centre).
  fire(angle, { from = this.pos, speed = BOSS.bullet.speed, color } = {}) {
    const { maxDistance, maxAge, radius } = BOSS.bullet;
    this._shots.push({
      pos: { x: from.x, y: from.y },
      vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
      age: 0,
      distanceTraveled: 0,
      radius, maxDistance, maxAge,
      ...(color ? { color } : {}),
      dead: false,
    });
  }

  takeShots() {
    const s = this._shots;
    this._shots = [];
    return s;
  }

  emit(event) {
    this._events.push(event);
  }

  takeEvents() {
    const e = this._events;
    this._events = [];
    return e;
  }

  // Damage the body. Returns { dead, blocked }: blocked when it isn't exposed
  // (materialising, dying, or armoured by a protecting part). `force` skips the
  // armour check (dev damage key). `at`: where the bullet struck, for a boss whose
  // armour depends on it (see armoured()).
  hit(damage, { force = false, at = null } = {}) {
    if (!(force ? this.vulnerable : this.exposed)) return { dead: false, blocked: true };
    if (!force && this.armoured(at)) return { dead: false, blocked: true };
    this.hp = Math.max(0, this.hp - damage);
    this.hitFlash = BOSS.hitFlashDuration;
    this.onHit(damage);
    if (this.hp > 0) {
      const frac = this.hp / this.maxHp;
      while (this.phase < this.phases.length && frac <= this.phases[this.phase].at) {
        const index = this.phase++;
        const p = this.phases[index];
        if (p.music) this.music = p.music;
        this._events.push({ type: 'phase', index, taunt: p.taunt ?? null });
        this.onPhase(index, p);
      }
      return { dead: false, blocked: false };
    }
    this._startDying();
    return { dead: true, blocked: false };
  }

  // Move on to another track (music.js), other than at a phase.
  playTrack(track) {
    if (this.music === track) return;
    this.music = track;
    this.emit({ type: 'music' });
  }

  // Damage a sub-part. Returns { destroyed }.
  hitPart(part, damage) {
    if (part.dead || !this.vulnerable) return { destroyed: false };
    part.hp = Math.max(0, part.hp - damage);
    part.hitFlash = BOSS.part.hitFlashDuration;
    if (part.hp > 0) return { destroyed: false };
    part.dead = true;
    this._events.push({ type: 'partDestroyed', part });
    this.onPartDestroyed(part);
    return { destroyed: true };
  }

  _startDying() {
    this.dying       = true;
    this.deathTimer  = BOSS.death.duration;
    this._blastTimer = 0;
    this._shots      = [];
    for (const p of this.parts) p.dead = true;
    this._events.push({ type: 'dying', taunt: this.defeatTaunt });
    this.onDeath();
  }

  // True when `obj` (anything with pos and radius) touches the hull. The game uses it
  // for bullets and ramming. A circle of `radius` by default; a long hull overrides it.
  overlaps(obj, bounds) { return circlesOverlap(obj, this, bounds); }

  // Hooks for subclasses.
  // True when a hit at `at` (or anywhere, when null) glances off: e.g. a weak spot
  // that is only open some of the time, or only on one side.
  armoured(_at) { return false; }
  onHit(_damage) {}
  onPhase(_index, _phase) {}
  onPartDestroyed(_part) {}
  onDeath() {}

  _placeParts(bounds) {
    for (const p of this.parts) p.place(this, bounds);
  }

  // Hull segments as offsets from pos, for the death explosion's debris.
  outline() {
    const pts = diamond(this.radius).map(p => rotate(p, this.angle));
    return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
  }

  draw(ctx, bounds) {
    const D = BOSS.death;
    if (this.dying && Math.floor(this.deathTimer * D.flickerRate) % 2 === 1) return;
    const warpT = this.warpTimer / BOSS.warpInDuration; // 1 → 0 while materialising
    const extent = this.radius * Math.max(1, warpT > 0 ? BOSS.warpRingScale : 1);
    const color = this.hitFlash > 0 ? BOSS.hitFlashColor : this.color;

    ctx.save();
    ctx.strokeStyle = color;
    drawAtWrappedPositions(this.pos, extent, bounds, (x, y) => {
      if (warpT > 0) {
        ctx.save();
        ctx.globalAlpha = 1 - warpT * 0.5;
        ctx.beginPath();
        ctx.arc(x, y, this.radius * (1 + (BOSS.warpRingScale - 1) * warpT), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.globalAlpha = 1 - warpT;
      this.drawBody(ctx, x, y);
      ctx.restore();
    });
    ctx.restore();

    for (const p of this.parts) if (!p.dead) p.draw(ctx, bounds, warpT);
  }

  // Placeholder body: a big diamond with an inner diamond and a cross bar,
  // like the old placeholder enemy, in the boss's colour. Stroke colour is set.
  drawBody(ctx, x, y) {
    for (const scale of [1, BOSS.innerScale]) {
      const pts = diamond(this.radius * scale).map(p => rotate(p, this.angle));
      ctx.beginPath();
      ctx.moveTo(x + pts[0].x, y + pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(x + pts[i].x, y + pts[i].y);
      ctx.closePath();
      ctx.stroke();
    }
    const bar = diamond(this.radius).map(p => rotate(p, this.angle));
    ctx.beginPath();
    ctx.moveTo(x + bar[1].x, y + bar[1].y);
    ctx.lineTo(x + bar[3].x, y + bar[3].y);
    ctx.stroke();
  }
}

// A sub-part riding on a boss: its own hp, collision circle and hit flash, placed at
// `offset` (boss-local, rotating with the boss). It can wear a shield like any hostile.
export class BossPart {
  constructor(boss, {
    id = null,
    offset = { x: 0, y: 0 },
    radius = BOSS.part.radius,
    hp = BOSS.part.hp,
    protects = false,
    color = null,
  } = {}) {
    this.boss     = boss;
    this.id       = id;
    this.offset   = { x: offset.x, y: offset.y };
    this.radius   = radius;
    this.hp       = bossHp(hp);
    this.maxHp    = this.hp;
    this.protects = protects;
    this.color    = color ?? BOSS.part.color;
    this.pos      = { x: boss.pos.x, y: boss.pos.y };
    this.vel      = boss.vel;
    this.hitFlash = 0;
    this.dead     = false;
    this.shield   = null;
  }

  get vulnerable()    { return this.boss.vulnerable; }
  get materialising() { return this.boss.materialising; }

  place(boss, bounds) {
    const o = rotate(this.offset, boss.angle);
    this.pos.x = boss.pos.x + o.x;
    this.pos.y = boss.pos.y + o.y;
    this.vel = boss.vel;
    if (bounds) wrap(this.pos, bounds);
  }

  outline() {
    const pts = diamond(this.radius);
    return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
  }

  draw(ctx, bounds, warpT = 0) {
    ctx.save();
    ctx.strokeStyle = this.hitFlash > 0 ? BOSS.hitFlashColor : this.color;
    ctx.globalAlpha = 1 - warpT;
    drawAtWrappedPositions(this.pos, this.radius, bounds, (x, y) => {
      ctx.beginPath();
      ctx.arc(x, y, this.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, this.radius * 0.4, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();
  }
}

function diamond(r) {
  return [{ x: 0, y: -r }, { x: r * 0.65, y: 0 }, { x: 0, y: r * 0.55 }, { x: -r * 0.65, y: 0 }];
}

function rotate({ x, y }, a) {
  const cos = Math.cos(a), sin = Math.sin(a);
  return { x: cos * x - sin * y, y: sin * x + cos * y };
}
