import { QUEEN, BOSS, ARENA } from '../../config.js';
import { Boss } from '../boss.js';
import { Asteroid } from '../asteroid.js';
import { Wormhole } from '../wormhole.js';
import { drawAtWrappedPositions, wrap } from '../../utils/canvas.js';
import { wrappedDelta as delta } from '../../utils/collision.js';

// L35 boss: the Queen, who lives behind space and reaches in through holes (LEVELS.md; the
// parts still to come are in FUTURE.md). The fight runs through `act`:
//  'lure'   (spawn option `lure: true`) the level looks won and an exit has opened. It's her
//           mouth. `lurking`: no banner, no HP bar, level-clear music. It turns the wrong
//           way. With the WORMHOLE MAGNET it swallows the player's pickups (swallow());
//           she gives them back when she's beaten. If the player hangs back, it comes to them.
//  'snap'   it grows teeth and bites. The bite always misses: the ship is thrown clear.
//  'gape'   the arena grows, and the holes open.
//  'holes'  four holes in two pairs. A pair is the two ends of one tunnel: an empty pair
//           carries shots, rocks, drones and the ship from one end to the other.
// Only teeth kill: the ship bounces off anything else of hers. In the holes:
//  - The eye sits in one end and shoots out of the other. Its lid is armour against anything
//    from the front, so hit it from behind: send shots or rocks into the other end.
//  - The mouth visits the pair without the eye. It breathes in, and eats what reaches it or
//    comes at it through the tunnel. Open, it can be shot. A purple rock chokes it: a lot of
//    damage, and the eye is stuck open for a while. Leaving, it spits out a rock.
//  - 70% (phases[0]): a claw takes turns with the mouth. It reaches for where the ship was,
//    and drags what it catches back to its hole, where the teeth come up. Shots at the arm
//    (or into the other end of its tunnel) hurt her, and enough of them make it let go.
//  - 40% (phases[1]): the holes start to move, she's quicker about everything, and the pair
//    without the eye sometimes hatches drones (up to QUEEN.brood.cap).
// The mouth, the claw and the brood are her `visits`: one at a time, never in the eye's pair.
export class Queen extends Boss {
  constructor(x, y, opts = {}) {
    super(x, y, { ...opts, size: QUEEN.radius });
    this.spin = 0;
    this.vel  = { x: 0, y: 0 };
    this.holes = [];         // { pos, theta, pair, twin, glow }
    this.eye   = { hole: null, next: null, up: 0, t: 0, shotT: 0, lid: 0, wince: 0, look: 0 };
    this.mouth = { hole: null, state: 'away', t: QUEEN.mouth.firstDelay, up: 0, bite: 0 };
    this.claw  = { hole: null, state: 'away', t: 0, angle: 0, len: 0, hp: 0, held: null, flash: 0 };
    this.brood = { hole: null, t: 0 };
    this.visits = ['mouth']; // what comes, in turn, to the pair without the eye
    this._visit = 0;
    this.choked   = 0;       // s left choking on a purple rock
    this.restless = false;   // after 40%
    this.made     = [];      // rocks she has spat out
    this.swallowed = { coins: 0, platinum: 0, dilithium: 0 };
    this._inside  = new Map(); // thing → the hole it is coming out of (so it doesn't go back in)
    this._spat    = 0;
    this._ship    = null;    // the player's ship, while it's flying
    this._near    = null;    // the hole the ship is close to
    this._pulses  = [];      // { hole, t }: hits on their way down the tunnel to `hole`
    this._coached = {};      // which of Ensign Dobbs's tips have been given
    this._behind  = false;   // the hit being dealt came through the tunnel
    this._clock   = 0;
    this._battleMusic = this.music;
    this.lure = null;        // the false exit (a Wormhole) while it still stands
    if (opts.spawn?.lure) {
      this.warpTimer = 0;
      this.lure = new Wormhole(x, y);
      this.lure.pos  = this.pos;
      this.lure.spin = -1;
      this.music = 'victory';
      this._setAct('lure');
    } else this._setAct('gape');
  }

  get lurking()  { return this.act === 'lure'; }
  get harmless() { return this.act !== 'holes'; }
  get tempo()    { return this.restless ? QUEEN.restless.tempo : 1; }

  _setAct(act) { this.act = act; this.actT = 0; }

  // A pickup went down the false exit (the WORMHOLE MAGNET).
  swallow(kind) { this.swallowed[kind]++; }

  think(dt, bounds, ctx) {
    this._clock += dt;
    this.actT += dt;
    this[`_${this.act}`](dt, bounds, ctx);
  }

  // ---- The false exit -----------------------------------------------------

  _lure(dt, bounds, { target }) {
    const L = QUEEN.lure;
    this.lure.update(dt);
    if (!target) return;
    const d = delta(this.pos, target.pos, bounds);
    const dist = Math.hypot(d.x, d.y) || 1;
    if (dist < L.biteRange) {
      // Thrown clear before the teeth meet.
      target.vel.x = d.x / dist * L.throwSpeed;
      target.vel.y = d.y / dist * L.throwSpeed;
      this.emit({ type: 'protectShip', time: L.protect });
      this.emit({ type: 'sfx', name: 'screech' });
      this.playTrack('silence');
      this._setAct('snap');
      return;
    }
    // Nobody has taken the bait: it comes to them.
    const speed = Math.min(L.creepMax, Math.max(0, this.actT - L.patience) * L.creepAccel);
    this.pos.x += d.x / dist * speed * dt;
    this.pos.y += d.y / dist * speed * dt;
    wrap(this.pos, bounds);
  }

  _snap(dt) {
    const L = QUEEN.lure;
    this.lure.update(dt);
    if (this.actT - dt < L.snapTime && this.actT >= L.snapTime) {
      this.emit({ type: 'sfx', name: 'chomp' });
      this.emit({ type: 'shake', px: L.shake });
      this.emit({ type: 'sparks', at: { ...this.pos }, count: L.sparks, color: this.color });
    }
    if (this.actT < L.snapTime + L.holdTime) return;
    this.playTrack(this._battleMusic);
    this.emit({ type: 'expandArena' });
    this.emit({ type: 'taunt', ...BOSS.roster.queen.reveal });
    this._setAct('gape');
  }

  _gape(dt, bounds) {
    if (this.lure && this.actT > QUEEN.lure.shutTime) this.lure = null;
    if (!this.holes.length) {
      if (this.actT < ARENA.zoomDuration) return;
      const pairs = Math.random() < 0.5 ? [0, 1, 0, 1] : [0, 1, 1, 0]; // round the ring
      const turn  = Math.floor(Math.random() * 4);
      this.holes = pairs.map((_, i) => ({ pos: { x: 0, y: 0 }, theta: (i + 0.5) * Math.PI / 2, pair: pairs[(i + turn) % 4], glow: 0 }));
      for (const h of this.holes) h.twin = this.holes.find(o => o !== h && o.pair === h.pair);
      this._placeHoles(0, bounds);
      this._openedAt = this.actT;
      this.emit({ type: 'sfx', name: 'riftOpen' });
    }
    if (this.actT - this._openedAt < QUEEN.hole.openTime) return;
    this._sendEye();
    this._coach('rules', this.eye.next);
    this._setAct('holes');
  }

  // A tip from Ensign Dobbs, once each. {color}: the colour of `hole`'s pair.
  _coach(tip, hole) {
    if (this._coached[tip]) return;
    this._coached[tip] = true;
    const { coachPrefix, coach } = BOSS.roster.queen;
    this.emit({ type: 'taunt', prefix: coachPrefix, text: coach[tip].replaceAll('{color}', QUEEN.hole.names[hole.pair]) });
  }

  // ---- The holes ------------------------------------------------------------

  // They sit on an ellipse round the middle of the arena, and travel round it after 40%.
  _placeHoles(dt, bounds) {
    const H = QUEEN.hole;
    for (const h of this.holes) {
      if (this.restless) h.theta += QUEEN.restless.turn * dt;
      h.pos.x = bounds.width  * (0.5 + H.spread * Math.cos(h.theta));
      h.pos.y = bounds.height * (0.5 + H.spread * Math.sin(h.theta));
    }
  }

  _holes(dt, bounds, ctx) {
    this._placeHoles(dt, bounds);
    for (const h of this.holes) h.glow = Math.max(0, h.glow - dt * QUEEN.hole.glowFade);
    this.choked = Math.max(0, this.choked - dt);
    this._ship = ctx.target;
    this._brood = (ctx.drones ?? []).filter(d => d.owner === this);
    for (const p of this._pulses) p.t += dt / QUEEN.eye.pulseTime;
    this._pulses = this._pulses.filter(p => p.t < 1);
    if (this.made.length) this.made = this.made.filter(r => !r._spatOut || ctx.asteroids.includes(r));
    this._moveEye(dt, bounds, ctx.target);
    this._moveMouth(dt, bounds, ctx);
    this._moveClaw(dt, bounds, ctx);
    this._hatch(dt, ctx);
    this._tunnel(bounds, ctx);
  }

  _sendEye() {
    const E = this.eye;
    // A visitor may be in (or on its way to) one of the pairs.
    const free = this.holes.filter(h => h !== E.hole && h.pair !== this._visitor?.pair);
    E.next = free[Math.floor(Math.random() * free.length)];
    E.t = 0;
  }

  _moveEye(dt, bounds, target) {
    const C = QUEEN.eye;
    const E = this.eye;
    E.lid = Math.max(0, E.lid - dt / C.lidTime);
    E.wince = Math.max(0, E.wince - dt / C.winceTime);
    if (E.next) { // on the move: down, a glow where it's going, up
      E.t += dt;
      E.up = Math.max(0, E.up - dt / C.rise);
      E.next.glow = 1;
      if (E.up <= 0 && E.t >= C.warn) {
        E.hole = E.next;
        E.next = null;
        E.t = C.dwell / this.tempo;
        E.shotT = C.firstShot;
        this.emit({ type: 'sfx', name: 'eyeOpen' });
      }
      return;
    }
    E.up = Math.min(1, E.up + dt / C.rise);
    this.pos.x = E.hole.pos.x; // where the death blasts and loot go
    this.pos.y = E.hole.pos.y;
    if (target) {
      const d = delta(E.hole.pos, target.pos, bounds);
      E.look = Math.atan2(d.y, d.x);
    }
    if (this.choked > 0) return; // it can only stare
    E.t -= dt;
    if (E.t <= 0) { this._sendEye(); return; }
    if (E.up < 1 || !target) return;
    E.shotT -= dt * this.tempo;
    if (E.shotT < C.shotWarn) E.hole.twin.glow = 1;
    if (E.shotT <= 0) {
      const d = delta(E.hole.twin.pos, target.pos, bounds);
      if (Math.hypot(d.x, d.y) < C.pointBlank) { E.shotT = C.shotWarn; return; } // never in its face
      E.shotT = C.shotEvery;
      const aim = Math.atan2(d.y, d.x);
      const spread = this.restless ? QUEEN.restless.spread : [0];
      for (const a of spread) this.fire(aim + a, { from: E.hole.twin.pos, speed: C.shotSpeed, color: this.color });
    }
  }

  // The hole where the mouth, the claw or the brood is.
  get _visitor() { return this.mouth.hole ?? this.claw.hole ?? this.brood.hole; }

  // A visit is over: the next one after a while. (The mouth's timer runs them all.)
  _visitOver() { this.mouth.t = QUEEN.mouth.every; }

  _moveMouth(dt, bounds, ctx) {
    const C = QUEEN.mouth;
    const M = this.mouth;
    M.bite = Math.max(0, M.bite - dt / C.biteTime);
    M.t -= dt * (M.state === 'away' ? this.tempo : 1);
    if (M.state === 'away') {
      if (M.t > 0) return;
      const taken = (this.eye.next ?? this.eye.hole).pair;
      if (this.eye.next && this.eye.hole && this.eye.hole.pair !== taken && this.eye.up > 0) return; // it's still leaving
      const free = this.holes.filter(h => h.pair !== taken);
      const hole = free[Math.floor(Math.random() * free.length)];
      const visit = this.visits[this._visit++ % this.visits.length];
      if (visit !== 'mouth') { M.t = Infinity; this[`_start_${visit}`](hole); return; }
      M.hole = hole;
      M.state = 'warn';
      M.t = C.warn;
      this.emit({ type: 'sfx', name: 'belch' });
      this._coach('mouth', M.hole);
    } else if (M.state === 'warn') {
      M.hole.glow = 1;
      if (M.t <= 0) { M.state = 'open'; M.t = C.openTime; }
    } else if (M.state === 'open') {
      M.up = Math.min(1, M.up + dt / C.rise);
      if (this.choked <= 0) this._inhale(dt, bounds, ctx);
      if (M.t <= 0 && this.choked <= 0) this._shutMouth(true, bounds, ctx.target);
    } else if (M.state === 'leave') {
      M.up = Math.max(0, M.up - dt / C.rise);
      if (M.up <= 0) { M.state = 'away'; M.hole = null; this._visitOver(); }
    }
  }

  // Draw the ship and the rocks in. Weaker than the thrusters.
  _inhale(dt, bounds, { target, asteroids }) {
    const C = QUEEN.mouth;
    for (const o of [target, ...asteroids]) {
      if (!o || this._inside.has(o)) continue;
      const d = delta(o.pos, this.mouth.hole.pos, bounds);
      const dist = Math.hypot(d.x, d.y);
      if (dist > C.pullRange || dist < 1) continue;
      const pull = (o === target ? C.shipPull : C.rockPull) * (1 - 0.5 * dist / C.pullRange) * dt;
      o.vel.x += d.x / dist * pull;
      o.vel.y += d.y / dist * pull;
    }
  }

  _shutMouth(spit, bounds, target) {
    const C = QUEEN.mouth;
    const M = this.mouth;
    M.state = 'leave';
    M.bite = 1;
    this.emit({ type: 'sfx', name: 'chomp' });
    if (!spit || this.made.length >= C.rockCap) return;
    const size = C.rocks[this._spat++ % C.rocks.length];
    const rock = new Asteroid(M.hole.pos.x, M.hole.pos.y, size);
    const d = target ? delta(M.hole.pos, target.pos, bounds) : { x: 1, y: 0 };
    const a = Math.atan2(d.y, d.x) + (Math.random() * 2 - 1) * C.spitSpread;
    rock.vel = { x: Math.cos(a) * C.spitSpeed, y: Math.sin(a) * C.spitSpeed };
    this.made.push(rock);
    this._inside.set(rock, M.hole);
    this.emit({ type: 'spawnAsteroid', rock });
  }

  // ---- The claw ---------------------------------------------------------------

  _start_claw(hole) {
    Object.assign(this.claw, { hole, state: 'warn', t: QUEEN.claw.warn, len: 0, hp: QUEEN.claw.hp, held: null, lunges: this.restless ? 2 : 1 });
    this.emit({ type: 'sfx', name: 'belch' });
    this._coach('claw', hole);
  }

  // Where the hand is.
  _hand() {
    const { hole, angle, len } = this.claw;
    return { x: hole.pos.x + Math.cos(angle) * len, y: hole.pos.y + Math.sin(angle) * len };
  }

  _moveClaw(dt, bounds, { target, shipSafe }) {
    const C = QUEEN.claw;
    const K = this.claw;
    if (!K.hole) return;
    K.flash = Math.max(0, K.flash - dt);
    const toShip = target && delta(K.hole.pos, target.pos, bounds);
    if (K.state === 'warn') {
      K.hole.glow = 1;
      K.t -= dt;
      if (toShip) K.angle = Math.atan2(toShip.y, toShip.x);
      if (K.t > 0 || !target) return;
      K.state = 'lunge'; // at where the ship is now
      this.emit({ type: 'sfx', name: 'screech' });
    } else if (K.state === 'lunge') {
      K.len += C.speed * dt;
      if (target && !shipSafe && K.len > C.grabFrom && !this._inside.has(target)) {
        const d = delta(this._hand(), target.pos, bounds);
        if (Math.hypot(d.x, d.y) < C.handRadius + target.radius) {
          K.held = target;
          K.state = 'drag';
          // Always at least minDrag s from the teeth: time to turn round and shoot.
          const teeth = QUEEN.hole.radius * QUEEN.hole.solid;
          K.pull = Math.min(C.dragSpeed, (K.len - teeth) / C.minDrag);
          K.hp = C.hp;
          this.emit({ type: 'sfx', name: 'lasso' });
          this._coach('held', K.hole);
          return;
        }
      }
      if (K.len >= C.reach) { K.state = 'spread'; K.t = C.hold; }
    } else if (K.state === 'spread') { // missed: it hangs there, an easy shot
      K.t -= dt;
      if (K.t <= 0) K.state = 'back';
    } else if (K.state === 'drag') {
      if (!target || shipSafe) { this._letGo(false); return; }
      K.len = Math.max(0, K.len - K.pull * dt);
      const at = this._hand();
      wrap(at, bounds);
      target.pos.x = at.x;
      target.pos.y = at.y;
      target.vel.x = target.vel.y = 0;
    } else { // 'back'
      K.len -= C.backSpeed * dt;
      if (K.len > 0) return;
      K.len = 0;
      if (--K.lunges > 0 && K.hp > 0) { K.state = 'warn'; K.t = C.warn / 2; return; }
      K.hole = null;
      K.state = 'away';
      this._visitOver();
    }
  }

  // It drops the ship, throwing it off away from the teeth.
  _letGo(hurt) {
    const C = QUEEN.claw;
    const K = this.claw;
    if (K.held && !K.held.dead) {
      K.held.vel.x = Math.cos(K.angle) * C.dropSpeed;
      K.held.vel.y = Math.sin(K.angle) * C.dropSpeed;
    }
    K.held = null;
    K.state = 'back';
    if (hurt) {
      this.emit({ type: 'sfx', name: 'tetherSnap' });
      this.emit({ type: 'sparks', at: this._hand(), count: C.sparks, color: this.color });
    }
  }

  // Does `obj` touch the arm?
  _touchingArm(obj, bounds) {
    const { hole, angle, len } = this.claw;
    if (!hole || len <= 0) return false;
    const d = delta(hole.pos, obj.pos, bounds);
    const along = d.x * Math.cos(angle) + d.y * Math.sin(angle);
    const k = Math.max(0, Math.min(len, along));
    const off = Math.hypot(d.x - Math.cos(angle) * k, d.y - Math.sin(angle) * k);
    return off < (k > len - QUEEN.claw.handRadius ? QUEEN.claw.handRadius : QUEEN.claw.armRadius) + obj.radius;
  }

  _hurtClaw(damage) {
    const K = this.claw;
    K.flash = QUEEN.claw.flashTime;
    K.hp -= damage;
    if (K.hp <= 0 && K.state !== 'back') this._letGo(true);
  }

  // ---- The brood --------------------------------------------------------------

  _start_brood(hole) {
    Object.assign(this.brood, { hole, t: QUEEN.brood.warn });
    this.emit({ type: 'sfx', name: 'belch' });
    this._coach('brood', hole);
  }

  // Both ends swell with eggs, then each lets drones go.
  _hatch(dt, { drones = [] }) {
    const C = QUEEN.brood;
    const B = this.brood;
    if (!B.hole) return;
    B.hole.glow = B.hole.twin.glow = 1;
    B.t -= dt;
    if (B.t > 0) return;
    let room = C.cap - drones.filter(d => d.owner === this).length;
    for (const h of [B.hole, B.hole.twin]) {
      for (let i = 0; i < C.each && room > 0; i++, room--) {
        const a = Math.random() * Math.PI * 2;
        const at = { x: h.pos.x + Math.cos(a) * C.from, y: h.pos.y + Math.sin(a) * C.from };
        this.emit({ type: 'spawnHostile', kind: 'drone', at, entry: { ...C.drone, owner: this } });
        this.emit({ type: 'sparks', at, count: C.sparks, color: C.color });
      }
    }
    this.emit({ type: 'sfx', name: 'gulp' });
    B.hole = null;
    this._visitOver();
  }

  // ---- The tunnels ------------------------------------------------------------

  // Whatever flies into a hole: carried to the other end, or it meets what is in there.
  _tunnel(bounds, { target, asteroids, bullets = [], drones = [], enemyBullets = [], missiles = [] }) {
    const reach = QUEEN.hole.radius * QUEEN.hole.entry;
    const at = (o) => this.holes.find(h => {
      const d = delta(h.pos, o.pos, bounds);
      return d.x * d.x + d.y * d.y < reach * reach;
    });
    const things = [target, ...bullets, ...asteroids, ...drones, ...enemyBullets, ...missiles].filter(Boolean);
    const live = new Set(things);
    for (const o of this._inside.keys()) if (!live.has(o)) this._inside.delete(o);
    this._near = null;
    if (target) {
      let best = QUEEN.hole.nearRange;
      for (const h of this.holes) {
        const d = delta(h.pos, target.pos, bounds);
        const dist = Math.hypot(d.x, d.y);
        if (dist < best) { best = dist; this._near = h; }
      }
    }
    for (const rock of this.made) if (live.has(rock)) rock._spatOut = true; // the field has it now

    for (const o of things) {
      if (o.dead || o === this.claw.held) continue;
      const h = at(o);
      if (!h) { this._inside.delete(o); continue; }
      if (this._inside.get(o) === h) continue;
      const kind = o === target ? 'ship' : bullets.includes(o) ? 'bullet' : asteroids.includes(o) ? 'rock' : 'other';
      this._enter(o, kind, h, bounds);
      if (this.dying) return;
    }
  }

  _enter(o, kind, h, bounds) {
    const E = this.eye;
    const M = this.mouth;
    const eyeIn   = E.hole && E.up > QUEEN.eye.solid ? E.hole : null;
    const mouthIn = M.hole && M.up > QUEEN.mouth.solid && M.state === 'open' ? M.hole : null;

    if (kind === 'rock' && mouthIn && h.pair === mouthIn.pair) { this._eat(o); return; }
    if (kind === 'ship' && this._occupied(h.pair)) {
      if (!this._biting(h)) this._bounce(o, h, bounds); // teeth: strikes()
      return;
    }
    if (h === eyeIn || h === mouthIn) return; // the front: overlaps() and armoured() have it
    if (eyeIn && h === eyeIn.twin) {
      if (kind === 'bullet') { o.dead = true; this._hitBehind(o.damage, eyeIn); }
      else if (kind === 'rock') {
        this.emit({ type: 'breakAsteroid', rock: o });
        this._hitBehind(QUEEN.eye.rockDamage[o.size] ?? 1, eyeIn);
      }
      return;
    }
    if (mouthIn && h === mouthIn.twin) {
      if (kind === 'bullet') { o.dead = true; this._hitBehind(o.damage, mouthIn); }
      return;
    }
    if (kind === 'bullet' && h === this.claw.hole?.twin && this.claw.len > 0) { // up the sleeve
      o.dead = true;
      this._hitBehind(o.damage, this.claw.hole);
      this._hurtClaw(o.damage);
      return;
    }
    // Her eye or mouth is still on its way in or out: nothing gets past it.
    if (this._occupied(h.pair)) return;

    // Nobody home: out of the other end, still going the same way.
    const d = delta(h.pos, o.pos, bounds);
    o.pos.x = h.twin.pos.x + d.x;
    o.pos.y = h.twin.pos.y + d.y;
    wrap(o.pos, bounds);
    this._inside.set(o, h.twin);
    h.twin.glow = 1;
    if (kind === 'ship') this.emit({ type: 'sfx', name: 'warpIn' });
    else if (kind === 'rock') this.emit({ type: 'sfx', name: 'gulp' });
  }

  // Something of hers is in this pair, or on its way in or out.
  _occupied(pair) {
    return (this.eye.up > 0 && this.eye.hole?.pair === pair) || (this.mouth.up > 0 && this.mouth.hole?.pair === pair) ||
      (this.claw.len > 0 && this.claw.hole?.pair === pair);
  }

  // `hole` is at either end of the open mouth, or of a claw that is bringing it the ship.
  // Choking, it can't bite.
  _biting(hole) {
    if (this.claw.held && hole.pair === this.claw.hole.pair) return true;
    const M = this.mouth;
    return M.state === 'open' && M.up >= 1 && this.choked <= 0 && hole.pair === M.hole.pair;
  }

  _hitBehind(damage, hole) {
    if (hole === this.eye.hole) this.eye.wince = 1;
    this._pulses.push({ hole, t: 0 });
    this._behind = true;
    this.hit(damage);
    this._behind = false;
    this.emit({ type: 'sparks', at: { ...hole.pos }, count: QUEEN.eye.hitSparks, color: this.color });
    this.emit({ type: 'sfx', name: 'hit' });
    if (hole === this.eye.hole) this.emit({ type: 'sfx', name: 'wince' });
  }

  // The ship flew into something that isn't teeth: it's thrown back out the way it came.
  _bounce(ship, h, bounds) {
    const d = delta(h.pos, ship.pos, bounds);
    const a = Math.hypot(d.x, d.y) > 1 ? Math.atan2(d.y, d.x) : Math.atan2(-ship.vel.y, -ship.vel.x);
    ship.vel.x = Math.cos(a) * QUEEN.eye.bounce;
    ship.vel.y = Math.sin(a) * QUEEN.eye.bounce;
    this.emit({ type: 'sfx', name: 'bounce' });
  }

  _eat(rock) {
    this.emit({ type: 'crumbleAsteroids', rocks: [rock], quiet: true });
    rock.dead = true;
    if (rock.size !== 'fragile') { this._shutMouth(false); return; }
    // It goes off inside her.
    const C = QUEEN.choke;
    this.choked = C.time;
    this.mouth.t = 0; // it leaves when the choking stops
    this.emit({ type: 'sfx', name: 'burst' });
    this.emit({ type: 'shake', px: C.shake });
    this.emit({ type: 'sparks', at: { ...this.mouth.hole.pos }, count: C.sparks, color: C.color });
    this._behind = true;
    this.hit(this.maxHp * C.damage);
    this._behind = false;
  }

  // Each phase brings something new, soon.
  onPhase(index) {
    this.visits = index === 0 ? ['claw', 'mouth'] : ['brood', 'claw', 'mouth'];
    this._visit = 0;
    if (index > 0) this.restless = true;
    if (this.mouth.state === 'away') this.mouth.t = Math.min(this.mouth.t, this._visitor ? Infinity : QUEEN.nextPhaseDelay);
  }

  onDeath() {
    this._inside.clear();
    if (this.claw.held) this._letGo(false);
    this.claw.hole = this.brood.hole = null;
    this.emit({ type: 'dismissHostiles', hostiles: this._brood ?? [] });
    const { coins, platinum, dilithium } = this.swallowed;
    if (coins + platinum + dilithium > 0) {
      this.emit({ type: 'loot', at: { ...this.pos }, loot: {
        minCoins: coins, maxCoins: coins, minPlatinum: platinum, maxPlatinum: platinum,
        minDilithium: dilithium, maxDilithium: dilithium } });
    }
    this.emit({ type: 'crumbleAsteroids', rocks: this.made });
  }

  // ---- Hits -------------------------------------------------------------------

  // The holes she shows herself in. The rest of her isn't here.
  _touching(obj, hole, bounds) {
    const d = delta(hole.pos, obj.pos, bounds);
    return Math.hypot(d.x, d.y) < QUEEN.hole.radius * QUEEN.hole.solid + obj.radius;
  }

  overlaps(obj, bounds) {
    if (this.act !== 'holes' || obj === this._ship) return false; // the ship: strikes(), _bounce()
    const E = this.eye;
    const M = this.mouth;
    if (this._inside.has(obj)) return false; // coming out of the tunnel
    this._atClaw = this._touchingArm(obj, bounds);
    if (this._atClaw) return true;
    this._atMouth = !!M.hole && M.up > QUEEN.mouth.solid && this._touching(obj, M.hole, bounds);
    return this._atMouth || (!!E.hole && E.up > QUEEN.eye.solid && this._touching(obj, E.hole, bounds));
  }

  // Only the teeth kill, at either end of the mouth's tunnel.
  strikes(ship, bounds) {
    return this.act === 'holes' && this.holes.some(h =>
      this._biting(h) && this._touching({ pos: ship.pos, radius: 0 }, h, bounds));
  }

  // From the front only the open mouth and a choking eye can be hurt. (overlaps() has just
  // said which of them the shot met.) The arm has no armour at all.
  armoured() {
    if (this.act !== 'holes') return true;
    if (this._behind || this.choked > 0 || this._atClaw) return false;
    if (this._atMouth) return this.mouth.state !== 'open';
    this.eye.lid = 1;
    this._coach('front', this.eye.hole);
    return true;
  }

  onHit(damage) { if (this._atClaw && !this._behind) this._hurtClaw(damage); }

  // ---- Drawing ------------------------------------------------------------------

  draw(ctx, bounds) {
    ctx.save();
    if (this.lure) this._drawLure(ctx);
    const open = this.act === 'gape' ? Math.min(1, (this.actT - (this._openedAt ?? 0)) / QUEEN.hole.openTime)
      : this.dying ? this.deathTimer / BOSS.death.duration : 1;
    if (this.act === 'holes' && !this.dying) this._drawLinks(ctx);
    for (const h of this.holes) {
      drawAtWrappedPositions(h.pos, QUEEN.hole.radius * 1.5, bounds, (x, y) => this._drawHole(ctx, h, x, y, open));
    }
    if (this.claw.hole) {
      drawAtWrappedPositions(this.claw.hole.pos, QUEEN.claw.reach + QUEEN.claw.handRadius, bounds, (x, y) => this._drawClaw(ctx, x, y));
    }
    ctx.restore();
  }

  _drawLure(ctx) {
    const L = QUEEN.lure;
    if (this.act === 'lure') { this.lure.draw(ctx); return; }
    const k = this.act === 'snap' ? Math.min(1, this.actT / L.snapTime) : 1;
    const shut = this.act === 'gape' ? 1 - this.actT / L.shutTime : 1;
    const r = (this.lure.radius + (L.mouthRadius - this.lure.radius) * Math.min(1, k * 2)) * Math.max(0, shut);
    ctx.save();
    ctx.translate(this.pos.x, this.pos.y);
    ctx.fillStyle = QUEEN.hole.dark;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // The false exit's rings hang on round the lips for a moment. Then the fangs burst out,
    // row behind row, and the bite twists shut.
    ctx.save();
    ctx.globalAlpha = 0.7 * (1 - k);
    for (let i = 0; i < 3; i++) {
      const a = -k * 9 + i / 3 * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * (1 + 0.5 * k), a, a + Math.PI * 0.5 * (1 - k));
      ctx.stroke();
    }
    ctx.restore();
    const gape = k < 0.6 ? 0.6 * (k / 0.6) : 0.6 + 0.4 * ((k - 0.6) / 0.4) ** 2;
    drawMaw(ctx, r, gape, this._clock, QUEEN.mouth.color, { drool: k < 1 });
    ctx.restore();
  }

  // A dotted line between the two ends of a tunnel, its dots running toward `to`.
  _drawLink(ctx, from, to, color, alpha) {
    const a = Math.atan2(to.pos.y - from.pos.y, to.pos.x - from.pos.x);
    const R = QUEEN.hole.radius + 14;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 11]);
    ctx.lineDashOffset = -this._clock * 60;
    ctx.beginPath();
    ctx.moveTo(from.pos.x + Math.cos(a) * R, from.pos.y + Math.sin(a) * R);
    ctx.lineTo(to.pos.x - Math.cos(a) * R, to.pos.y - Math.sin(a) * R);
    ctx.stroke();
    ctx.restore();
  }

  // The eye's tunnel always shows, so the back of the eye points at the eye. An empty one
  // shows when the ship is close: this is where you'd come out. Hits run along theirs.
  _drawLinks(ctx) {
    const H = QUEEN.hole;
    const E = this.eye;
    if (E.hole && E.up > 0) this._drawLink(ctx, E.hole.twin, E.hole, this.color, 0.7 * E.up);
    if (this._near && !this._occupied(this._near.pair)) {
      this._drawLink(ctx, this._near, this._near.twin, H.colors[this._near.pair], 0.8);
    }
    ctx.save();
    ctx.strokeStyle = BOSS.hitFlashColor;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const p of this._pulses) {
      const a = p.hole.twin.pos, b = p.hole.pos;
      const at = (k) => [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k];
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(...at(Math.max(0, p.t - 0.15)));
      ctx.lineTo(...at(p.t));
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawHole(ctx, h, x, y, open) {
    const H = QUEEN.hole;
    const E = this.eye;
    const M = this.mouth;
    const color = H.colors[h.pair];
    const r = H.radius * open * (1 + 0.03 * Math.sin(this._clock * 3 + h.theta));
    if (r < 1) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = H.dark;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // The rim says which pair: its colour, and beads or barbs round it. It's red at both
    // ends of the mouth's tunnel (flashing while it's on its way): keep out.
    const fed = !!this.claw.held && this.claw.hole.pair === h.pair;
    const mouthPair = fed || (M.hole?.pair === h.pair && M.state !== 'leave' && this.choked <= 0);
    const red = mouthPair && (fed || M.state === 'open' || Math.floor(this._clock * 8) % 2 === 0);
    ctx.strokeStyle = red ? QUEEN.mouth.color : color;
    ctx.lineWidth = (mouthPair ? 4 : 2) + 2 * h.glow;
    ctx.stroke();
    if (h.glow > 0) {
      ctx.save();
      ctx.globalAlpha = 0.3 * h.glow;
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    const turn = this._clock * H.rimSpin * (h.pair ? -1 : 1);
    for (let i = 0; i < H.marks; i++) {
      ctx.save();
      ctx.rotate(turn + i / H.marks * Math.PI * 2);
      ctx.beginPath();
      if (h.pair) { ctx.moveTo(r, -5); ctx.lineTo(r + 9, 0); ctx.lineTo(r, 5); }
      else ctx.arc(r + 5, 0, 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Empty, it's a way through: arrowheads and rings run down the tunnel.
    if (!this._occupied(h.pair) && !mouthPair) {
      for (let i = 0; i < 3; i++) {
        const k = 1 - ((this._clock * 0.6 + i / 3) % 1);
        ctx.globalAlpha = 0.9 * Math.min(1, (1 - k) * 4) * (0.3 + 0.7 * k);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.9 * k, 0, Math.PI * 2);
        for (let j = 0; j < 4; j++) {
          const a = j * Math.PI / 2 + Math.PI / 4;
          const [c, n] = [Math.cos(a), Math.sin(a)];
          const tip = r * 0.62 * k, back = r * 0.85 * k, wing = r * 0.16 * k;
          ctx.moveTo(c * back - n * wing, n * back + c * wing);
          ctx.lineTo(c * tip, n * tip);
          ctx.lineTo(c * back + n * wing, n * back - c * wing);
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    const flash = this.hitFlash > 0;
    if (h === E.hole && E.up > 0) this._drawEye(ctx, r * 0.86, E.up, flash);
    else if (h === E.hole?.twin && E.up > 0) this._drawEyeBack(ctx, r, E.up, h.glow);
    else if (h === this.claw.hole?.twin && this.claw.len > 0 && !fed) this._drawTarget(ctx, r);
    if (this.brood.hole?.pair === h.pair) this._drawEggs(ctx, r);
    if (fed) drawMaw(ctx, r * 0.96, 0.5 + 0.08 * Math.sin(this._clock * 9), this._clock, QUEEN.mouth.color, { drool: true });
    // Both ends of the mouth's tunnel show the same teeth, because both ends bite.
    if (h.pair === M.hole?.pair) {
      const gap = M.state === 'open' ? 0.5 + 0.08 * Math.sin(this._clock * 9) : M.state === 'warn' ? 0.12 : 1;
      const up = M.state === 'warn' ? 0.6 : M.up;
      ctx.globalAlpha = M.state === 'warn' ? 0.7 : 1;
      const c = flash && this._atMouth ? BOSS.hitFlashColor : this.choked > 0 ? QUEEN.choke.color : QUEEN.mouth.color;
      drawMaw(ctx, r * 0.96, this.choked > 0 ? 0.15 : gap * up, this._clock, c, { drool: M.state === 'open' });
    }
    ctx.restore();
  }

  // The soft side of the eye: a veined ball in a closing target. Shoot here.
  _drawEyeBack(ctx, r, up, glow) {
    const hurt = this.eye.wince;
    const ball = r * up * (0.5 - 0.08 * hurt + 0.04 * Math.sin(this._clock * 4));
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = hurt > 0.5 ? BOSS.hitFlashColor : this.color;
    ctx.globalAlpha = 0.35 + 0.4 * Math.max(glow, hurt);
    ctx.beginPath();
    ctx.arc(0, 0, ball, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { // veins, running out from the nerve
      const a = i / 6 * Math.PI * 2 + 0.3;
      ctx.moveTo(Math.cos(a) * ball * 0.2, Math.sin(a) * ball * 0.2);
      ctx.lineTo(Math.cos(a + 0.35) * ball * 0.55, Math.sin(a + 0.35) * ball * 0.55);
      ctx.lineTo(Math.cos(a + 0.1) * ball * 0.9, Math.sin(a + 0.1) * ball * 0.9);
    }
    ctx.stroke();
    this._drawTarget(ctx, r);
    ctx.restore();
  }

  // The mark for "shoot here": a white ring in four pieces, closing in.
  _drawTarget(ctx, r) {
    const k = 0.72 + 0.12 * (1 - (this._clock * 1.2) % 1);
    ctx.save();
    ctx.strokeStyle = BOSS.hitFlashColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      ctx.moveTo(Math.cos(a - 0.35) * r * k, Math.sin(a - 0.35) * r * k);
      ctx.arc(0, 0, r * k, a - 0.35, a + 0.35);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Eggs crowding a hole, with something moving in each. They swell until they hatch.
  _drawEggs(ctx, r) {
    const C = QUEEN.brood;
    const k = 1 - this.brood.t / C.warn;
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = C.color;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 + 0.4;
      const size = r * (0.16 + 0.12 * k) * (1 + 0.12 * k * Math.sin(this._clock * 22 + i * 2));
      const x = Math.cos(a) * r * 0.5, y = Math.sin(a) * r * 0.5;
      ctx.beginPath();
      ctx.ellipse(x, y, size, size * 1.35, a + Math.PI / 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.25 + 0.5 * k;
      ctx.beginPath();
      ctx.arc(x + Math.sin(this._clock * 6 + i) * size * 0.3, y, size * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // Fingers feeling round the rim, then the whole arm: bony joints and a hooked hand.
  _drawClaw(ctx, x, y) {
    const C = QUEEN.claw;
    const K = this.claw;
    const color = K.flash > 0 ? BOSS.hitFlashColor : this.color;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(K.angle);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = ctx.lineCap = 'round';
    const R = QUEEN.hole.radius;
    if (K.state === 'warn') {
      const k = Math.min(1, 2 * (1 - K.t / C.warn));
      ctx.beginPath();
      for (let i = 0; i < 4; i++) { // tapping
        const a = (i - 1.5) * 0.42;
        const tap = R * (1.05 + 0.2 * k + 0.08 * Math.sin(this._clock * 14 + i * 1.4));
        ctx.moveTo(Math.cos(a) * R * 0.45, Math.sin(a) * R * 0.45);
        ctx.lineTo(Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.95);
        ctx.lineTo(Math.cos(a * 0.8) * tap, Math.sin(a * 0.8) * tap);
      }
      ctx.stroke();
      ctx.globalAlpha = 0.5 * k; // where it's about to reach
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 10]);
      ctx.beginPath();
      ctx.moveTo(R * 1.4, 0);
      ctx.lineTo(C.reach, 0);
      ctx.stroke();
      ctx.restore();
      return;
    }
    // The arm: tapering bones from the hole to the wrist, bowed and swaying.
    const n = C.joints;
    const bow = (t) => Math.sin(t * Math.PI) * C.bow * Math.sin(this._clock * 5 + t * 4) * Math.min(1, K.len / 100);
    const joint = (i) => [K.len * i / n, bow(i / n)];
    ctx.fillStyle = QUEEN.hole.dark;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = joint(i), [bx, by] = joint(i + 1);
      const w = C.armRadius * (1 - 0.45 * i / n);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + (bx - ax) * 0.3, ay + (by - ay) * 0.3 - w);
      ctx.lineTo(bx, by);
      ctx.lineTo(ax + (bx - ax) * 0.3, ay + (by - ay) * 0.3 + w);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // The hand: closed round the ship, spread when it reaches.
    ctx.translate(...joint(n));
    const grip = K.held ? 1 : K.state === 'back' ? 0.7 : 0;
    const H = C.handRadius;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const s = (i - 2) / 2; // -1 … 1 across the fingers
      const root = s * 1.25;
      const knuckle = [Math.cos(root) * H * 0.9, Math.sin(root) * H * (1 - 0.1 * grip)];
      const tipA = root * (1 - 0.75 * grip);
      const tip = [Math.cos(tipA) * H * (1.9 - 0.45 * grip), Math.sin(tipA) * H * (1.7 - 0.6 * grip)];
      ctx.moveTo(-H * 0.3, s * H * 0.3);
      ctx.lineTo(...knuckle);
      ctx.quadraticCurveTo(knuckle[0] + H * 0.6, knuckle[1] * 1.2, ...tip);
    }
    ctx.stroke();
    ctx.restore();
  }

  _drawEye(ctx, r, up, flash) {
    const E = this.eye;
    const C = QUEEN.eye;
    if (E.wince > 0) { // screwed shut, shaking
      const j = () => (Math.random() * 2 - 1) * C.winceShake * E.wince;
      ctx.save();
      ctx.translate(j(), j());
      ctx.strokeStyle = E.wince > 0.6 ? BOSS.hitFlashColor : this.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, -r * 0.4); ctx.lineTo(r * 0.45, 0); ctx.lineTo(-r * 0.8, r * 0.4);
      ctx.moveTo(-r * 0.8, 0); ctx.lineTo(r * 0.45, 0);
      for (const s of [-1, 1]) { ctx.moveTo(r * 0.6, s * r * 0.15); ctx.lineTo(r * 0.85, s * r * 0.35); }
      ctx.stroke();
      ctx.restore();
      return;
    }
    const wide = this.choked > 0 ? 1 : 0.62;
    const h = r * wide * up * (1 - E.lid * 0.9);
    ctx.strokeStyle = flash ? BOSS.hitFlashColor : this.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.quadraticCurveTo(0, -h * 2, r, 0);
    ctx.quadraticCurveTo(0, h * 2, -r, 0);
    ctx.stroke();
    ctx.save();
    ctx.clip();
    const px = Math.cos(E.look) * r * C.pupilShift;
    const py = Math.sin(E.look) * r * C.pupilShift * wide;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath(); // not a round pupil: a slit
    ctx.ellipse(px, py, r * 0.1, r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Her mouth, from radius r in: two rows of hooked fangs, uneven like a deep-sea fish's, a
// ring of small teeth turning in the throat, and drool. shut: 0 none → 1 they meet.
function drawMaw(ctx, r, shut, clock, color, { drool = false } = {}) {
  if (shut <= 0 || r <= 1) return;
  const { teeth: n, toothColor, boneColor } = QUEEN.mouth;
  const uneven = (i) => 0.5 + 0.5 * Math.sin(i * 12.9 + 4); // the same every frame
  const tips = [];
  const row = (count, reach, turn, width, hook, fill) => {
    const half = Math.PI / count;
    for (let i = 0; i < count; i++) {
      const a = i * half * 2 + turn;
      const long = 0.5 + 0.5 * uneven(i + count);
      const len = r * (1 - Math.min(1, reach * (shut > 0.6 ? long + (1 - long) * (shut - 0.6) / 0.4 : long)));
      const tip = a + hook * (1 - len / r);
      const p = (ang, d) => [Math.cos(ang) * d, Math.sin(ang) * d];
      const mid = (r + len) / 2;
      ctx.beginPath();
      ctx.moveTo(...p(a - half * width, r));
      ctx.quadraticCurveTo(...p(a - half * width * 0.55, mid), ...p(tip, len));
      ctx.quadraticCurveTo(...p(a + half * width * 0.95, mid), ...p(a + half * width, r));
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.stroke();
      if (fill) tips.push(p(tip, len));
    }
  };
  ctx.save();
  const alpha = ctx.globalAlpha;
  ctx.strokeStyle = color;
  ctx.lineJoin = 'round';
  // The throat.
  ctx.globalAlpha = alpha * 0.6;
  ctx.lineWidth = 1;
  const throat = r * 0.4 * (1 - shut * 0.7);
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = i / 24 * Math.PI * 2 - clock * 1.5;
    const d = throat * (i % 2 ? 0.6 : 1);
    if (i) ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    else ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.stroke();
  // The back row, then the front one over it.
  ctx.globalAlpha = alpha * 0.55;
  row(n + 4, shut * 0.95, 0.2 - clock * 0.15, 0.7, -0.5, null);
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = color === BOSS.hitFlashColor ? color : boneColor;
  row(n, shut, 0, 0.6, 0.75, toothColor);
  ctx.strokeStyle = color;
  // Gums.
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = i / 60 * Math.PI * 2;
    const d = r * (1 + 0.03 * Math.sin(a * n + clock * 4));
    if (i) ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    else ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.stroke();
  if (drool) {
    ctx.globalAlpha = alpha * 0.45;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < n; i += 3) { // strands sagging between the fangs
      const [a, b] = [tips[i], tips[(i + 2) % n]];
      const sway = 0.65 + 0.1 * Math.sin(clock * 3 + i);
      ctx.moveTo(...a);
      ctx.quadraticCurveTo((a[0] + b[0]) / 2 * sway, (a[1] + b[1]) / 2 * sway + r * 0.08, ...b);
    }
    ctx.stroke();
  }
  ctx.restore();
}
