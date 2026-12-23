import { INQUISITOR, CATHEDRAL, BOSS, CANVAS, ASTEROID } from '../../config.js';
import { Boss, BossPart } from '../boss.js';
import { Asteroid } from '../asteroid.js';
import { WallPart, SIDES, drawCathedral, drawGargoyle, drawPulpit, drawRose, angleDiff, ease } from './cathedral.js';
import { drawAtWrappedPositions, wrap } from '../../utils/canvas.js';
import { wrappedDelta } from '../../utils/collision.js';

// L25 boss: the Inquisitor, whose flagship is a cathedral (see LEVELS.md / FUTURE.md).
// The fight runs through `act`:
//  'arrive'   the cathedral stands in the field and its doors open. Nothing is dangerous.
//  'beam'     its tractor beam reels in the ship (`gripping`: the game hands over the
//             controls and nothing can kill it) and every rock near the doors.
//  'swallow'  the doors shut over the screen and open again on the nave.
//  'inside'   the edges of the world are its walls (src/walls.js): everything bounces.
//             Gargoyles sing the hymn, a note a shot. They break by gunfire, by rocks
//             bouncing into them, and by a purple rock going off nearby. She keeps
//             swallowing rocks, which come in through a door that glows first.
//  'sick'     the last gargoyle is gone: the place heaves, then throws the ship out.
//  'outside'  the cathedral has burst into pieces and she is out in her pulpit, pulling
//             them back. A piece she recovers docks: a tower is a gun, the rest armour. A
//             piece the player breaks, loose or docked, is gone for good. A shot into the
//             pulpit makes her drop what she's pulling. With no pieces left she is `bare`,
//             flees, and can be hurt.
// Her hp bar is the whole fight: gargoyles are its first half, pieces most of the second.
export class Inquisitor extends Boss {
  constructor(x, y, opts = {}) {
    super(x, y, { ...opts, size: INQUISITOR.facade.radius });
    this.spin   = 0;
    this.vel    = { x: 0, y: 0 };
    this.act    = 'arrive';
    this.actT   = 0;      // s in this act
    this.gripping = false;
    this._grip  = null;   // { from, d, angle } while the ship is being dragged
    this._placed = false;
    this._clock = 0;
    this._cover = 0;      // 0..1: how far the doors are shut over the screen
    this._white = 0;      // 0..1: the flash as the ship is thrown out
    this._bounds = { width: CANVAS.width, height: CANVAS.height };

    // Inside
    this.belly     = [];  // rocks swallowed and not yet let in
    this.gargoyles = [];
    this.dark      = {};  // side → 0..1 once its gargoyles are gone
    this.door      = null; // { side, t, rock } while one is glowing or open
    this._doorT    = INQUISITOR.door.first;
    this._swallowed = 0;
    this._purples  = [];  // purple rocks in the nave last frame: { rock, pos }
    this._beat = 0; this._beatT = INQUISITOR.hymn.first; this._singer = 0;
    this._fall = null;    // s since the walls came down

    // Outside
    this.loose   = [];    // pieces adrift: Asteroids with a `piece` kind
    this.pulling = [];    // the ones she has a line on
    this.lost    = 0;     // pieces broken
    this.rebuilt = false;
    this.bare    = false;
    this.facing  = Math.PI / 2;
    this.strafe  = Math.random() < 0.5 ? -1 : 1;
    this._pullT  = INQUISITOR.pull.first;
    this._stunT  = 0;     // s until she can pull again
    this._calmT  = 0;     // s until another hit can interrupt her
    this._shotT  = INQUISITOR.shot.interval;
    this._shotCharge = null;
    this._orbit  = 0;
  }

  // Touching her does nothing until she is out in the open.
  get harmless() { return this.act !== 'outside'; }
  get total()    { return INQUISITOR.pieces.kinds.length; }
  get docked()   { return this.act === 'outside' ? this.parts.filter(p => !p.dead) : []; }

  _go(act) { this.act = act; this.actT = 0; }

  update(dt, bounds, ctx = {}) {
    this._bounds = bounds;
    this._clock += dt;
    if (!this._placed) this._place(bounds, ctx.target);
    if (this._fall !== null) this._fall += dt;
    super.update(dt, bounds, ctx);
  }

  // The cathedral stands upright in the upper field, as far from the ship as it can.
  _place(bounds, target) {
    this._placed = true;
    const y = bounds.height * INQUISITOR.facade.at;
    const spots = [0.25, 0.5, 0.75].map(k => ({ x: bounds.width * k, y }));
    const from = target?.pos ?? spots[1];
    spots.sort((a, b) => Math.hypot(b.x - from.x, b.y - from.y) - Math.hypot(a.x - from.x, a.y - from.y));
    this.pos.x = spots[0].x;
    this.pos.y = spots[0].y;
  }

  think(dt, bounds, { target = null, asteroids = [] } = {}) {
    this.actT += dt;
    switch (this.act) {
      case 'arrive':  this._arrive(target, bounds); break;
      case 'beam':    this._beam(dt, bounds, target, asteroids); break;
      case 'swallow': this._swallow(target, bounds, asteroids); break;
      case 'inside':  this._inside(dt, bounds, target, asteroids); break;
      case 'sick':    this._sick(target, bounds, asteroids); break;
      case 'outside': this._outside(dt, bounds, target, asteroids); break;
    }
    this._white = Math.max(0, this._white - dt / INQUISITOR.eject.flash);
  }

  // --- swallowed ---------------------------------------------------------------

  get doorway() { return { x: this.pos.x, y: this.pos.y + this.radius * FACADE_DOOR }; }

  _arrive(target, bounds) {
    if (this.actT < INQUISITOR.facade.openTime || !target) return;
    this._go('beam');
    this._seize(target, this.doorway, bounds);
    this.emit({ type: 'sfx', name: 'beamLock' });
    this.emit({ type: 'sfx', name: 'beamCharge' });
  }

  // Take the ship's controls and drag it to `to`.
  _seize(target, to, bounds) {
    this.gripping = true;
    this._grip = { from: { ...target.pos }, d: wrappedDelta(target.pos, to, bounds), angle: target.angle ?? 0 };
  }

  // k: 0 → 1 along the way; it spins and shrinks (to `scale`) as it goes.
  _drag(target, k, scale) {
    const g = this._grip;
    target.pos.x = g.from.x + g.d.x * k * k;
    target.pos.y = g.from.y + g.d.y * k * k;
    wrap(target.pos, this._bounds);
    target.vel.x = target.vel.y = 0;
    target.angle = g.angle + k * k * INQUISITOR.beam.spins * Math.PI * 2;
    target.drawScale = 1 - (1 - scale) * k * k;
  }

  _release(target) {
    this.gripping = false;
    this._grip = null;
    if (target) target.drawScale = 1;
  }

  _beam(dt, bounds, target, asteroids) {
    const B = INQUISITOR.beam;
    const k = Math.min(1, this.actT / B.time);
    this._drag(target, k, B.shrink);
    const eaten = [];
    for (const rock of asteroids) {
      const d = wrappedDelta(rock.pos, this.doorway, bounds);
      const len = Math.hypot(d.x, d.y) || 1;
      if (len < B.gulp) { eaten.push(rock); continue; }
      rock.cruise = null;
      const s = Math.min(1, B.rockSteer * dt);
      rock.vel.x += (d.x / len * B.rockSpeed - rock.vel.x) * s;
      rock.vel.y += (d.y / len * B.rockSpeed - rock.vel.y) * s;
    }
    if (eaten.length) this._eat(eaten);
    if (k >= 1) { this._go('swallow'); this.emit({ type: 'sfx', name: 'doorsClose', args: [INQUISITOR.swallow.shut] }); }
  }

  _eat(rocks) {
    this.belly.push(...rocks);
    this.emit({ type: 'crumbleAsteroids', rocks, quiet: true });
    this.emit({ type: 'sfx', name: 'gulp' });
  }

  _swallow(target, bounds, asteroids) {
    const W = INQUISITOR.swallow;
    const open = W.shut + W.dark;
    this._cover = this.actT < W.shut ? ease(this.actT / W.shut)
      : this.actT < open ? 1 : 1 - ease(Math.min(1, (this.actT - open) / W.open));
    if (this.actT >= W.shut && !this.gargoyles.length) this._enter(target, bounds, asteroids);
    if (this.actT < open + W.open) return;
    this._cover = 0;
    this._release(target);
    this._go('inside');
  }

  // Behind the shut doors: swap the field for the nave.
  _enter(target, bounds, asteroids) {
    if (asteroids.length) this._eat([...asteroids]);
    this.pos = { x: bounds.width / 2, y: bounds.height / 2 };
    for (const side of SIDES) {
      this.dark[side] = 0;
      for (const at of INQUISITOR.gargoyle.at) this.gargoyles.push(new Gargoyle(this, { side, at }));
    }
    this.parts = [...this.gargoyles];
    this.emit({ type: 'raiseWalls', inset: CATHEDRAL.inset });
    target.pos.x = bounds.width / 2;
    target.pos.y = bounds.height - INQUISITOR.swallow.shipFrom;
    target.vel.x = target.vel.y = 0;
    target.angle = -Math.PI / 2;
    target.drawScale = 1;
    this.emit({ type: 'protectShip', time: INQUISITOR.swallow.dark + INQUISITOR.swallow.open + INQUISITOR.swallow.grace });
    this.emit({ type: 'taunt', text: BOSS.roster.inquisitor.inside });
  }

  // --- inside ------------------------------------------------------------------

  _inside(dt, bounds, target, asteroids) {
    for (const side of SIDES) {
      if (this._choir(side).length === 0) this.dark[side] = Math.min(1, this.dark[side] + dt / INQUISITOR.gargoyle.darkTime);
    }
    this._sing(dt, bounds, target);
    this._doorman(dt, bounds, target, asteroids);
    this._watchPurples(asteroids);
    this._rocksVsGargoyles(asteroids);
    if (this._choir().length === 0) {
      this._go('sick');
      this.door = null;
      this.emit({ type: 'protectShip', time: INQUISITOR.eject.heave });
      this.emit({ type: 'taunt', text: BOSS.roster.inquisitor.sick });
      this.emit({ type: 'sfx', name: 'grind' });
    }
  }

  _choir(side = null) { return this.gargoyles.filter(g => !g.dead && (!side || g.side === side)); }

  // The hymn: a note a beat, each sung by the next gargoyle in turn. A thin choir sings
  // only every other note.
  _sing(dt, bounds, target) {
    const H = INQUISITOR.hymn;
    for (const g of this._choir()) {
      if (g.charge === null) continue;
      g.charge -= dt;
      if (g.charge > 0) continue;
      g.charge = null;
      if (!target) continue;
      const m = g.mouth();
      const d = wrappedDelta(m, target.pos, bounds);
      this.fire(Math.atan2(d.y, d.x), { from: m, speed: H.shotSpeed, color: INQUISITOR.gargoyle.shotColor });
      this.emit({ type: 'sfx', name: 'hymnNote', args: [g.note] });
    }
    this._beatT -= dt;
    if (this._beatT > 0) return;
    this._beatT += H.beat;
    const at = this._beat++;
    const note = H.notes[at % H.notes.length];
    const living = this._choir();
    const ready = living.filter(g => g.charge === null);
    if (note === null || !target || !ready.length || living.length - ready.length >= H.maxVoices) return;
    if (living.length < H.fullChoir && at % 4 >= 2) return;
    const g = ready[this._singer++ % ready.length];
    g.note = note;
    g.charge = H.beat * H.tellBeats;
  }

  // Swallowed rocks come in one at a time: the door glows, opens, and in it drifts.
  _doorman(dt, bounds, target, asteroids) {
    const D = INQUISITOR.door;
    if (this.door) {
      const door = this.door;
      door.t += dt;
      if (door.rock && door.t >= D.glow) {
        const rock = door.rock;
        door.rock = null;
        const p = doorAt(door.side, bounds);
        const a = p.angle + (Math.random() - 0.5) * D.spread;
        rock.pos = { x: p.x, y: p.y };
        rock.vel = { x: Math.cos(a) * D.speed, y: Math.sin(a) * D.speed };
        this.emit({ type: 'spawnAsteroid', rock });
        this.emit({ type: 'sfx', name: 'gulp' });
      }
      if (door.t >= D.glow + D.open) this.door = null;
      return;
    }
    this._doorT -= dt;
    if (this._doorT > 0 || !target || asteroids.length >= D.maxRocks || this._swallowed >= D.budget) return;
    this._doorT = D.interval;
    const sides = SIDES.filter(s => { const p = doorAt(s, bounds); return Math.hypot(p.x - target.pos.x, p.y - target.pos.y) > D.clear; });
    const n = ++this._swallowed;
    let rock;
    if (n % D.purpleEvery === 0) {
      rock = new Asteroid(0, 0, 'fragile');
      rock.childCount = D.purpleShards; // a full burst would fill the nave
    } else {
      rock = this.belly.shift() ?? new Asteroid(0, 0, D.size);
    }
    this.door = { side: sides[Math.floor(Math.random() * sides.length)], t: 0, rock };
    this.emit({ type: 'sfx', name: 'gravityWarn' });
  }

  // A purple rock that is gone since last frame went off: its blast cracks statues.
  _watchPurples(asteroids) {
    const P = INQUISITOR.purple;
    const here = new Set(asteroids);
    for (const { rock, pos } of this._purples) {
      if (here.has(rock)) continue;
      this.emit({ type: 'sfx', name: 'burst' });
      this.emit({ type: 'sparks', at: pos, count: P.sparks, color: ASTEROID.sizes.fragile.color });
      this.emit({ type: 'shake', px: P.shake });
      for (const g of this._choir()) {
        if (Math.hypot(g.pos.x - pos.x, g.pos.y - pos.y) <= P.reach) this.hitPart(g, P.damage);
      }
    }
    this._purples = asteroids.filter(a => a.size === 'fragile').map(rock => ({ rock, pos: { ...rock.pos } }));
  }

  // A rock that bounces into a gargoyle cracks it: the bigger, the harder.
  _rocksVsGargoyles(asteroids) {
    for (const g of this._choir()) {
      for (const rock of asteroids) {
        const dx = rock.pos.x - g.pos.x, dy = rock.pos.y - g.pos.y;
        const len = Math.hypot(dx, dy) || 1;
        if (len >= rock.radius + g.radius) continue;
        const nx = dx / len, ny = dy / len;
        const into = -(rock.vel.x * nx + rock.vel.y * ny);
        if (into <= 0) continue; // already on its way out
        rock.vel.x += 2 * into * nx;
        rock.vel.y += 2 * into * ny;
        const at = { x: g.pos.x + nx * g.radius, y: g.pos.y + ny * g.radius };
        this.emit({ type: 'sparks', at, count: 8, color: g.color });
        this.emit({ type: 'sfx', name: 'stoneKnock' });
        this.hitPart(g, INQUISITOR.gargoyle.rockDamage[rock.size] ?? 1);
        if (rock.size === 'fragile') this.emit({ type: 'breakAsteroid', rock }); // and its blast follows
        if (g.dead) break;
      }
    }
  }

  // --- thrown out ----------------------------------------------------------------

  _sick(target, bounds, asteroids) {
    const E = INQUISITOR.eject;
    for (const side of SIDES) this.dark[side] = 1;
    this.emit({ type: 'shake', px: E.shake * Math.min(1, this.actT / E.heave) });
    if (!this.gripping) {
      if (this.actT < E.heave || !target) return;
      this._seize(target, { x: bounds.width / 2, y: bounds.height }, bounds); // the front doors
      this.actT = E.heave;
      this.emit({ type: 'sfx', name: 'belch' });
      return;
    }
    const k = Math.min(1, (this.actT - E.heave) / E.time);
    this._drag(target, k, 1);
    if (k >= 1) this._burst(target, bounds, asteroids);
  }

  // The cathedral comes apart around her, and the ship is out in the open again.
  _burst(target, bounds, asteroids) {
    const E = INQUISITOR.eject, P = INQUISITOR.pieces;
    this._white = 1;
    this._fall  = 0;
    this.emit({ type: 'dropWalls' });
    // The rocks still in the nave are pulverised, and pay out.
    if (asteroids.length) this.emit({ type: 'crumbleAsteroids', rocks: [...asteroids] });
    for (const rock of asteroids) this.emit({ type: 'loot', at: { ...rock.pos }, loot: P.rockLoot });
    this.belly = [];
    this._purples = [];

    this._release(target);
    target.pos.x = bounds.width / 2;
    target.pos.y = bounds.height * E.shipAt;
    target.vel.x = 0;
    target.vel.y = E.speed;
    target.angle = -Math.PI / 2;
    this.emit({ type: 'protectShip', time: E.grace });

    this.parts  = [];
    this.radius = INQUISITOR.pulpit.radius;
    this.pos    = { x: bounds.width / 2, y: bounds.height * INQUISITOR.pulpit.at };
    this._go('outside');
    P.kinds.forEach((kind, i) => {
      const a = ((i + 0.5) / P.kinds.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const rock = buildPiece(kind, this.pos.x + Math.cos(a) * P.from, this.pos.y + Math.sin(a) * P.from);
      const speed = P.minSpeed + Math.random() * (P.maxSpeed - P.minSpeed);
      rock.vel = { x: Math.cos(a) * speed, y: Math.sin(a) * speed };
      rock.cruise = P.cruise;
      if (P.kept.includes(i)) { // she never let go of these
        const part = new Docked(this, kind, rock.hp);
        part.turn = a;
        this.parts.push(part);
        return;
      }
      this.loose.push(rock);
      this.emit({ type: 'spawnAsteroid', rock });
    });
    this._tally();
    this.phase = 1;
    const p = this.phases[0];
    if (p?.music) this.music = p.music;
    this.emit({ type: 'phase', index: 0, taunt: p?.taunt ?? null });
    this.emit({ type: 'blast', at: { ...this.pos }, radius: P.blast });
  }

  // --- outside -------------------------------------------------------------------

  _outside(dt, bounds, target, asteroids) {
    this._stunT = Math.max(0, this._stunT - dt);
    this._calmT = Math.max(0, this._calmT - dt);
    const d = target ? wrappedDelta(this.pos, target.pos, bounds) : null;
    if (d) this.facing += angleDiff(Math.atan2(d.y, d.x), this.facing) * Math.min(1, INQUISITOR.pulpit.turn * dt);
    this._fly(dt, d);

    // Loose pieces the player has broken.
    const here = new Set(asteroids);
    for (const c of this.loose.filter(c => !here.has(c))) {
      this.loose   = this.loose.filter(x => x !== c);
      this.pulling = this.pulling.filter(x => x !== c);
      this._pieceLost(c.piece);
    }
    if (!this.bare) this._pull(dt, bounds);
    this._turnRing(dt);
    this._gunnery(dt, bounds, target);
  }

  _fly(dt, d) {
    const M = INQUISITOR.pulpit;
    let wx = 0, wy = 0;
    if (d && this._stunT <= 0) {
      const len = Math.hypot(d.x, d.y) || 1;
      const nx = d.x / len, ny = d.y / len;
      const close = this.bare ? -1 : Math.max(-1, Math.min(1, (len - M.standoff) / M.band)); // bare: she runs
      const side = M.strafe * this.strafe;
      wx = nx * close - ny * side;
      wy = ny * close + nx * side;
      const w = Math.max(1, Math.hypot(wx, wy));
      wx /= w; wy /= w;
    }
    const speed = this.bare ? M.bareSpeed : this.rebuilt ? M.rebuiltSpeed : M.speed;
    const k = Math.min(1, M.steer * dt);
    this.vel.x += (wx * speed - this.vel.x) * k;
    this.vel.y += (wy * speed - this.vel.y) * k;
  }

  // Lines on the nearest loose pieces, reeling them in to dock.
  _pull(dt, bounds) {
    const P = INQUISITOR.pull;
    const left = this.total - this.lost;
    const lines = left <= P.hasteAt ? P.lateLines : P.lines;
    this._pullT -= dt;
    if (this._stunT <= 0 && this._pullT <= 0 && this.pulling.length < lines) {
      const free = this.loose.filter(c => !this.pulling.includes(c));
      const range = (c) => { const d = wrappedDelta(this.pos, c.pos, bounds); return Math.hypot(d.x, d.y); };
      const next = free.sort((a, b) => range(a) - range(b))[0];
      if (next) {
        next.cruise = null;
        this.pulling.push(next);
        this._pullT = P.cooldown;
        this.emit({ type: 'sfx', name: 'lasso' });
      }
    }
    for (const c of [...this.pulling]) {
      const d = wrappedDelta(c.pos, this.pos, bounds);
      const len = Math.hypot(d.x, d.y) || 1;
      if (len <= this._ringRadius() + P.dock) { this._dock(c); continue; }
      const k = Math.min(1, P.steer * dt);
      c.vel.x += (d.x / len * P.speed - c.vel.x) * k;
      c.vel.y += (d.y / len * P.speed - c.vel.y) * k;
    }
  }

  _dock(c) {
    this.loose   = this.loose.filter(x => x !== c);
    this.pulling = this.pulling.filter(x => x !== c);
    this.emit({ type: 'crumbleAsteroids', rocks: [c], quiet: true });
    const part = new Docked(this, c.piece, c.hp);
    this.parts.push(part);
    this.emit({ type: 'sfx', name: 'stoneKnock' });
    this._turnRing(0);
    if (this.rebuilt || this.loose.length || this.docked.length < INQUISITOR.rebuilt.min) return;
    // Everything that is left is back on: tougher and faster for the rest of the fight.
    this.rebuilt = true;
    for (const p of this.docked) p.hp = p.maxHp = p.maxHp + INQUISITOR.rebuilt.hp;
    this.emit({ type: 'taunt', text: BOSS.roster.inquisitor.rebuilt });
    this.emit({ type: 'sfx', name: 'organOpen' });
  }

  _ringRadius() { return this.radius + INQUISITOR.dock.gap + this.docked.length * INQUISITOR.dock.perPiece; }

  // Docked pieces circle her, evenly spread.
  _turnRing(dt) {
    this._orbit += INQUISITOR.dock.spin * dt;
    const ring = this.docked;
    const r = this._ringRadius();
    ring.forEach((p, i) => {
      p.slot = this._orbit + (i / ring.length) * Math.PI * 2;
      // Ease round to its slot, so the ring closes up smoothly.
      p.turn = p.turn === null ? p.slot : p.turn + angleDiff(p.slot, p.turn) * Math.min(1, INQUISITOR.dock.settle * dt);
      p.offset = { x: Math.cos(p.turn) * r, y: Math.sin(p.turn) * r };
    });
  }

  _gunnery(dt, bounds, target) {
    const S = INQUISITOR.shot, T = INQUISITOR.tower;
    if (this._stunT > 0) return;
    const pace = this.rebuilt ? INQUISITOR.rebuilt.pace : 1;
    if (this._shotCharge !== null) {
      this._shotCharge -= dt;
      if (this._shotCharge <= 0) {
        this._shotCharge = null;
        if (target) this.fire(this.facing, { speed: S.speed, color: S.color, from: { x: this.pos.x + Math.cos(this.facing) * this.radius, y: this.pos.y + Math.sin(this.facing) * this.radius } });
      }
    } else if ((this._shotT -= dt) <= 0) {
      this._shotT = S.interval * pace;
      this._shotCharge = S.tell;
    }
    for (const p of this.docked) {
      if (p.kind !== 'tower') continue;
      p.gunT -= dt;
      if (p.gunT > 0 || !target) continue;
      p.gunT = T.interval * pace * (0.8 + Math.random() * 0.4);
      const d = wrappedDelta(p.pos, target.pos, bounds);
      this.fire(Math.atan2(d.y, d.x), { from: p.pos, speed: T.speed, color: T.color });
    }
  }

  // A piece broken for good, loose or docked.
  _pieceLost(kind) {
    this.lost++;
    if (kind === 'bell') { // it tolls: she can't do a thing while it rings
      this._stunT = INQUISITOR.bell.stun;
      this._dropLines();
      this.emit({ type: 'sfx', name: 'bell' });
      this.emit({ type: 'shake', px: INQUISITOR.bell.shake });
      this.emit({ type: 'taunt', text: BOSS.roster.inquisitor.bell });
    }
    this._tally();
    if (this.lost < this.total || this.bare) return;
    this.bare = true;
    this._stunT = 0;
    this.emit({ type: 'taunt', text: BOSS.roster.inquisitor.bare });
    this.emit({ type: 'sfx', name: 'shieldDown' });
  }

  _dropLines() {
    for (const c of this.pulling) c.cruise = INQUISITOR.pieces.cruise;
    this.pulling = [];
  }

  // --- damage --------------------------------------------------------------------

  // hp stands for what is left of the whole fight.
  _tally() {
    const half = this.maxHp / 2;
    if (this.act === 'outside') {
      const bare = INQUISITOR.pulpit.hp;
      this.hp = bare + (half - bare) * (this.total - this.lost) / this.total;
    } else if (this.gargoyles.length) {
      const max = this.gargoyles.reduce((n, g) => n + g.maxHp, 0);
      this.hp = half + half * this.gargoyles.reduce((n, g) => n + g.hp, 0) / max;
    }
  }

  overlaps(obj, bounds) {
    if (this.act === 'inside' || this.act === 'sick' || (this.act === 'swallow' && this.gargoyles.length)) return false; // she's all around
    const reach = this.act === 'outside' ? this.radius : this.radius * INQUISITOR.facade.hitScale;
    const d = wrappedDelta(this.pos, obj.pos, bounds);
    return d.x * d.x + d.y * d.y < (reach + obj.radius) ** 2;
  }

  // Only the bare pulpit takes damage. Before that a hit makes her drop her lines.
  hit(damage, opts = {}) {
    if (this.bare) return super.hit(damage, opts);
    if (!this.vulnerable) return { dead: false, blocked: true };
    if (opts.force) this._devBreakOne();
    else if (this.act === 'outside' && this.pulling.length && this._calmT <= 0) {
      this._dropLines();
      this._stunT = Math.max(this._stunT, INQUISITOR.pull.stun);
      this._calmT = INQUISITOR.pull.calm;
      this.emit({ type: 'sfx', name: 'tetherSnap' });
    }
    return { dead: false, blocked: true };
  }

  // F2 + Shift+K: a gargoyle or a piece at a time.
  _devBreakOne() {
    const part = this.livingParts[0];
    if (part) this.hitPart(part, part.hp);
    else if (this.act === 'outside' && this.loose.length) this.emit({ type: 'breakAsteroid', rock: this.loose[0] });
  }

  hitPart(part, damage) {
    const r = super.hitPart(part, damage);
    if (this.act !== 'outside') this._tally();
    return r;
  }

  onPartDestroyed(part) {
    this.emit({ type: 'loot', at: { ...part.pos }, loot: part.loot });
    if (part instanceof Docked) { this._pieceLost(part.kind); return; }
    if (this._choir(part.side).length) return;
    // That wall has fallen silent.
    this.emit({ type: 'shake', px: INQUISITOR.gargoyle.wallShake });
    this.emit({ type: 'sfx', name: 'shellBreak' });
    const line = BOSS.roster.inquisitor.walls[SIDES.filter(s => !this._choir(s).length).length - 1];
    if (line) this.emit({ type: 'taunt', text: line });
  }

  onDeath() {
    if (this.loose.length) this.emit({ type: 'crumbleAsteroids', rocks: this.loose });
    this.loose = [];
    this.pulling = [];
  }

  // --- drawing -------------------------------------------------------------------

  outline() { return super.outline(); }

  // Outside only: before that she is the scenery (drawBackdrop).
  draw(ctx, bounds) {
    if (this.act === 'outside') {
      this._drawLines(ctx, bounds);
      super.draw(ctx, bounds);
    } else {
      for (const p of this.parts) if (!p.dead) p.draw(ctx, bounds);
    }
  }

  drawBody(ctx, x, y) {
    const S = INQUISITOR.shot;
    const jitter = this._stunT > 0 ? Math.sin(this._clock * 70) * INQUISITOR.pulpit.stunJitter : 0;
    drawPulpit(ctx, x + jitter, y, this.radius, {
      facing: this.facing, clock: this._clock, flash: this.hitFlash > 0,
      charge: this._shotCharge === null ? null : 1 - this._shotCharge / S.tell, chargeColor: S.color,
    });
    if (this.bare || this.dying) return;
    // While a stone stands, so does she: the bubble that shrugs shots off.
    ctx.save();
    ctx.strokeStyle = INQUISITOR.pulpit.wardColor;
    ctx.globalAlpha *= 0.35 + 0.25 * Math.sin(this._clock * 4);
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(x, y, this.radius + 5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  _drawLines(ctx, bounds) {
    ctx.save();
    ctx.strokeStyle = INQUISITOR.pull.color;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = -this._clock * 60;
    for (const c of this.pulling) {
      const d = wrappedDelta(this.pos, c.pos, bounds);
      drawAtWrappedPositions(this.pos, Math.hypot(d.x, d.y), bounds, (x, y) => {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + d.x, y + d.y); ctx.stroke();
      });
    }
    ctx.restore();
  }

  // Under everything in play: the cathedral from outside, or the nave.
  drawBackdrop(ctx, bounds) {
    if (this.act === 'outside') {
      const f = this._fall / CATHEDRAL.fallTime;
      if (f < 1) drawCathedral(ctx, bounds, { gone: { x: f, y: f }, dark: this.dark, clock: this._clock, color: this.color });
      return;
    }
    if (!this.gargoyles.length) {
      this._drawFacade(ctx);
      this._drawBeam(ctx);
      return;
    }
    ctx.save();
    if (this.act === 'sick') { // the whole nave heaves
      const E = INQUISITOR.eject;
      const s = 1 + Math.sin(this.actT * E.heaveRate) * E.heaveScale * Math.min(1, this.actT / E.heave);
      ctx.translate(bounds.width / 2, bounds.height / 2);
      ctx.scale(s, 2 - s);
      ctx.translate(-bounds.width / 2, -bounds.height / 2);
    }
    drawCathedral(ctx, bounds, { dark: this.dark, clock: this._clock, color: this.color });
    ctx.restore();
    if (this.door) this._drawDoor(ctx, doorAt(this.door.side, bounds), this.door.t);
    if (this.act === 'sick' && this.gripping) this._drawDoor(ctx, doorAt('bottom', bounds), INQUISITOR.door.glow);
  }

  _drawDoor(ctx, p, t) {
    const D = INQUISITOR.door;
    const glow = Math.min(1, t / D.glow);
    const open = t < D.glow ? 0 : Math.min(1, (t - D.glow) / 0.15);
    const depth = CATHEDRAL.inset + 4;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = open ? '#000' : CATHEDRAL.stoneFill;
    ctx.fillRect(0, -D.width / 2, depth, D.width);
    ctx.strokeStyle = D.color;
    ctx.fillStyle = D.color;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * D.blink));
    ctx.strokeRect(0, -D.width / 2, depth, D.width);
    for (const s of [-1, 1]) { // the two leaves, drawing apart
      const w = D.width / 2 * (1 - open);
      if (w > 1) ctx.strokeRect(0, s > 0 ? D.width / 2 - w : -D.width / 2, depth, w);
    }
    // Light spilling into the nave.
    ctx.globalAlpha = 0.16 * glow;
    ctx.beginPath();
    ctx.moveTo(depth, -D.width / 2); ctx.lineTo(depth + D.spill, -D.width);
    ctx.lineTo(depth + D.spill, D.width); ctx.lineTo(depth, D.width / 2);
    ctx.fill();
    ctx.restore();
  }

  // The flagship head on: two spired towers, the rose window and the great doors.
  _drawFacade(ctx) {
    const F = INQUISITOR.facade;
    const r = this.radius;
    const warp = this.warpTimer / BOSS.warpInDuration; // 1 → 0
    const open = this.act === 'arrive' ? ease(Math.min(1, this.actT / F.openTime)) : 1;
    const { x, y } = this.pos;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 1 - warp;
    ctx.strokeStyle = this.color;
    ctx.fillStyle = CATHEDRAL.stoneFill;
    ctx.lineWidth = 2;
    const path = (pts, fill = true) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px * r, py * r) : ctx.moveTo(px * r, py * r)));
      if (fill) { ctx.closePath(); ctx.fill(); }
      ctx.stroke();
    };
    for (const s of [-1, 1]) { // flying buttresses, then the towers
      path([[s * 0.62, 0.0], [s * 0.95, 0.35], [s * 0.95, 0.75], [s * 0.85, 0.75], [s * 0.85, 0.42], [s * 0.62, 0.2]]);
      path([[s * 0.34, 0.75], [s * 0.34, -0.42], [s * 0.38, -0.42], [s * 0.49, -1], [s * 0.6, -0.42], [s * 0.64, -0.42], [s * 0.64, 0.75]]);
      path([[s * 0.34, -0.05], [s * 0.64, -0.05]], false);
      path([[s * 0.34, 0.35], [s * 0.64, 0.35]], false);
      path([[s * 0.64, -0.36], [s * 0.76, -0.4], [s * 0.72, -0.3], [s * 0.64, -0.28]]); // a gargoyle
    }
    path([[-0.34, 0.75], [-0.34, -0.3], [0, -0.68], [0.34, -0.3], [0.34, 0.75]]); // the nave's gable
    ctx.save();
    ctx.lineWidth = 1;
    CATHEDRAL.glass.slice(0, 2).forEach((c, i) => [-1, 1].forEach((s) => { // lancets in the towers
      ctx.fillStyle = c;
      ctx.save(); ctx.globalAlpha *= 0.45;
      ctx.fillRect((s * 0.49 - 0.04) * r, (i ? 0.05 : -0.32) * r, 0.08 * r, 0.2 * r);
      ctx.restore();
    }));
    ctx.fillStyle = this.color;
    ctx.save(); ctx.globalAlpha *= 0.2; ctx.beginPath(); ctx.arc(0, -0.14 * r, 0.24 * r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    drawRose(ctx, 0, -0.14 * r, 0.24 * r, this._clock * 0.3);
    ctx.restore();
    // The doors: a pointed arch, its leaves swinging open on the glow inside.
    const arch = () => {
      ctx.beginPath();
      ctx.moveTo(-0.2 * r, 0.75 * r);
      ctx.lineTo(-0.2 * r, 0.42 * r);
      ctx.quadraticCurveTo(-0.18 * r, 0.24 * r, 0, 0.16 * r);
      ctx.quadraticCurveTo(0.18 * r, 0.24 * r, 0.2 * r, 0.42 * r);
      ctx.lineTo(0.2 * r, 0.75 * r);
    };
    arch();
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.save();
    ctx.globalAlpha *= 0.55 * open;
    ctx.fillStyle = INQUISITOR.beam.color;
    arch(); ctx.fill();
    ctx.restore();
    arch(); ctx.stroke();
    const leaf = 0.2 * (1 - open);
    if (leaf > 0.01) for (const s of [-1, 1]) path([[s * 0.2, 0.75], [s * 0.2, 0.42], [s * (0.2 - leaf), 0.3], [s * (0.2 - leaf), 0.75]]);
    ctx.restore();
  }

  // The tractor beam, from the doors to the ship, with rings running up it.
  _drawBeam(ctx) {
    if (!this._grip) return;
    const B = INQUISITOR.beam;
    const g = this._grip;
    const k = this.act === 'beam' ? Math.min(1, this.actT / B.time) : 1;
    const len = Math.hypot(g.d.x, g.d.y) * (1 - k * k);
    if (len < 4) return;
    const from = this.doorway;
    ctx.save();
    ctx.translate(from.x, from.y);
    ctx.rotate(Math.atan2(-g.d.y, -g.d.x));
    ctx.fillStyle = ctx.strokeStyle = B.color;
    ctx.globalAlpha = B.alpha + 0.05 * Math.sin(this._clock * 20);
    ctx.beginPath();
    ctx.moveTo(0, -B.nearWidth); ctx.lineTo(len, -B.farWidth); ctx.lineTo(len, B.farWidth); ctx.lineTo(0, B.nearWidth);
    ctx.fill();
    ctx.lineWidth = 1.5;
    for (let i = 0; i < B.rings; i++) {
      const t = 1 - ((this._clock * B.ringRate + i / B.rings) % 1);
      const w = B.nearWidth + (B.farWidth - B.nearWidth) * t;
      ctx.globalAlpha = 0.6 * (1 - t) + 0.15;
      ctx.beginPath(); ctx.ellipse(len * t, 0, w * 0.3, w, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // Over everything in play: the great doors shutting, and the flash of being thrown out.
  drawOverlay(ctx, bounds) {
    const { width: w, height: h } = bounds;
    if (this._cover > 0) {
      const W = INQUISITOR.swallow;
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.translate(w / 2 + s * (1 - this._cover) * w / 2, 0);
        ctx.scale(s, 1); // each leaf runs from the middle outward
        ctx.fillStyle = CATHEDRAL.stoneFill;
        ctx.fillRect(0, 0, w / 2 + 20, h);
        ctx.strokeStyle = CATHEDRAL.stoneColor;
        ctx.lineWidth = 3;
        ctx.strokeRect(0, -10, w / 2 + 20, h + 20);
        ctx.lineWidth = 2;
        for (let y = h / W.bands / 2; y < h; y += h / W.bands) { // iron bands and studs
          ctx.strokeRect(0, y - 12, w / 2 + 20, 24);
          for (let x = 30; x < w / 2; x += 60) { ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.stroke(); }
        }
        ctx.strokeStyle = this.color;
        ctx.beginPath(); ctx.arc(36, h / 2, 16, 0, Math.PI * 2); ctx.stroke(); // the ring handle
        ctx.restore();
      }
    }
    if (this._white > 0) {
      ctx.save();
      ctx.globalAlpha = this._white;
      ctx.fillStyle = '#fff';
      ctx.fillRect(-20, -20, w + 40, h + 40);
      ctx.restore();
    }
  }
}

const FACADE_DOOR = 0.5; // the doorway's centre below the middle, × radius

// The middle of a wall, at the world's edge, and the way into the arena from there.
function doorAt(side, { width: w, height: h }) {
  return {
    top:    { x: w / 2, y: 0,     angle: Math.PI / 2 },
    bottom: { x: w / 2, y: h,     angle: -Math.PI / 2 },
    left:   { x: 0,     y: h / 2, angle: 0 },
    right:  { x: w,     y: h / 2, angle: Math.PI },
  }[side];
}

class Gargoyle extends WallPart {
  constructor(boss, spot) {
    const G = INQUISITOR.gargoyle;
    super(boss, { ...spot, id: 'gargoyle', radius: G.radius, hp: G.hp, color: G.color });
    this.loot   = G.loot;
    this.charge = null; // s until it fires, or null
    this.note   = 0;
  }

  get standOff() { return this.radius * 0.35; }

  mouth() {
    return { x: this.pos.x + Math.cos(this.angle) * this.radius, y: this.pos.y + Math.sin(this.angle) * this.radius };
  }

  drawShape(ctx, r) {
    const H = INQUISITOR.hymn;
    drawGargoyle(ctx, r, this.charge === null ? null : 1 - this.charge / (H.beat * H.tellBeats), INQUISITOR.gargoyle);
    // Cracks as it wears down.
    const hurt = 1 - this.hp / this.maxHp;
    ctx.lineWidth = 1;
    CRACKS.forEach((c, i) => {
      if (hurt <= i / CRACKS.length) return;
      ctx.beginPath();
      c.forEach(([x, y], j) => (j ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
      ctx.stroke();
    });
  }
}

const CRACKS = [[[-0.7, 0.2], [-0.2, 0.05], [0.1, 0.25]], [[0.3, -0.6], [0, -0.3], [-0.3, -0.35]], [[-0.6, -0.4], [-0.1, 0], [0.5, 0.05]]];

// A piece of the cathedral, adrift: a rock with its own outline. It breaks clean away.
function buildPiece(kind, x, y) {
  const P = INQUISITOR.pieces;
  const look = P[kind];
  const rock = new Asteroid(x, y, 'medium');
  rock.piece = kind;
  rock.radius = P.radius;
  rock.shape = PIECES[kind].map(([px, py]) => ({ x: px * P.radius, y: py * P.radius }));
  rock.outerRadius = Math.max(...rock.shape.map(p => Math.hypot(p.x, p.y)));
  rock.color = look.color;
  rock.hp = look.hp;
  rock.childType = null;
  rock.childCount = 0;
  Object.assign(rock, look.loot);
  return rock;
}

// A piece back in place: it circles her, soaking up shots, and a tower shoots.
class Docked extends BossPart {
  constructor(boss, kind, hp) {
    const P = INQUISITOR.pieces;
    super(boss, { id: 'piece', radius: P.radius, hp: P[kind].hp, color: P[kind].color });
    this.hp   = Math.min(hp, this.maxHp); // it keeps the damage it had
    this.kind = kind;
    this.loot = P[kind].loot;
    this.turn = null; // its angle round her
    this.gunT = INQUISITOR.tower.interval * (0.5 + Math.random() * 0.5);
  }

  outline() {
    const pts = PIECES[this.kind].map(([x, y]) => ({ x: x * this.radius, y: y * this.radius }));
    return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
  }

  draw(ctx, bounds) {
    ctx.save();
    ctx.strokeStyle = this.hitFlash > 0 ? BOSS.hitFlashColor : this.color;
    ctx.fillStyle = CANVAS.background;
    drawAtWrappedPositions(this.pos, this.radius * 1.4, bounds, (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((this.turn ?? 0) + Math.PI / 2); // tops outward
      ctx.beginPath();
      PIECES[this.kind].forEach(([px, py], i) => (i ? ctx.lineTo(px * this.radius, py * this.radius) : ctx.moveTo(px * this.radius, py * this.radius)));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (this.kind === 'tower') { // about to fire
        ctx.fillStyle = INQUISITOR.tower.color;
        ctx.globalAlpha = Math.max(0.15, 1 - this.gunT / INQUISITOR.tower.tell);
        ctx.beginPath(); ctx.arc(0, -this.radius * 0.1, 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });
    ctx.restore();
  }
}

// Outlines, × radius, tops up (-y).
const PIECES = {
  tower: [[-0.45, 1.0], [-0.45, -0.3], [-0.6, -0.3], [0, -1.35], [0.6, -0.3], [0.45, -0.3], [0.45, 1.0]],
  wall:  [[-1.0, 0.7], [-1.0, -0.4], [-0.6, -0.4], [-0.6, -0.7], [-0.2, -0.7], [-0.2, -0.4], [0.2, -0.4], [0.2, -0.7], [0.6, -0.7], [0.6, -0.4], [1.0, -0.4], [0.85, 0.7]],
  doors: [[-0.7, 0.9], [-0.7, -0.2], [-0.45, -0.7], [0, -1.0], [0.45, -0.7], [0.7, -0.2], [0.7, 0.9], [0.06, 0.9], [0.06, -0.6], [-0.06, -0.6], [-0.06, 0.9]],
  rose:  Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2, k = i % 2 ? 0.75 : 1; return [Math.cos(a) * k, Math.sin(a) * k]; }),
  bell:  [[-0.2, -0.9], [0.2, -0.9], [0.5, -0.5], [0.6, 0.3], [0.95, 0.7], [0.2, 0.7], [0.15, 0.95], [-0.15, 0.95], [-0.2, 0.7], [-0.95, 0.7], [-0.6, 0.3], [-0.5, -0.5]],
};
