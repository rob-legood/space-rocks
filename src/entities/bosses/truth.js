import { TRUTH, BOSS, SHIP } from '../../config.js';
import { Boss } from '../boss.js';
import { withHole } from './truth-hole.js';
import { withBossSwap } from './truth-boss.js';
import { withFinale } from './truth-finale.js';
import { Ship, FLAME_SHAPE } from '../ship.js';
import { circlesOverlap, wrappedDelta } from '../../utils/collision.js';
import { drawAtWrappedPositions, drawPolygon, wrap } from '../../utils/canvas.js';

// The Truth Engine (L50). It bends reality:
//   arrive   settles in the middle, and a blast wave clears the rocks the player left
//   fold     it swaps places with the player: it takes the ship, and the player is a rock
//   rock     the warp. The player steers the rock and every piece it breaks into, and it flies
//            the ship and shoots them. Each ship crushed cracks the screen (TRUTH.cracks)
//   freeze   the other warp (TRUTH.warps says which comes when): it bursts, and time runs down
//   still    time only moves while the player turns, thrusts or fires (timeFlow). The burst hangs
//            in the air. Three anchors hold it there; each can only be shot from inside its ring,
//            and cracks the screen. When the last goes, every hanging shot flies at the Engine
//   collapse, hole  the third warp, you're the black hole: truth-hole.js
//   fake, take, boss, alone  the false victory, and you're the boss: truth-boss.js
//   reform, battle, heart, plead, boom, wreck, replay  how it ends: truth-finale.js
//   shatter  the last crack: everyone is back in their own body
//   open     the free-for-all: it can be hurt, and the cannon has no heat. It flies the same path
//            every time, so the player's flights from earlier rounds, replayed alongside, still hit
//   rip      it pulls itself together, back to full, and folds again
// It is the realities it makes, so breaking one breaks it: its shell bursts with the screen and
// shows its heart. The pieces lock back on one by one through the free-for-all, and the last
// shuts it. Each round some never come back. The marks a warp leaves on it are looks only.
// It can only be killed from round TRUTH.rounds on; its hp is sized from the damage of round 1.
// While `gripping` the game's ship is parked, unseen, on the player's biggest piece.
const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => { const k = clamp01(t); return k * k * (3 - 2 * k); };
const between = ([a, b]) => a + Math.random() * (b - a);
const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

class Engine extends withBossSwap(withHole(Boss)) {
  constructor(x, y, opts = {}) {
    super(x, y, opts);
    this.vel      = { x: 0, y: 0 };
    this.spin     = 0;
    this.state    = 'arrive';
    this._startAt = opts.spawn?.start ?? null; // 'boss' or 'finale': straight to it
    this._finale  = false; // the false victory has begun
    this.selves   = [];    // past selves, once the player is the boss
    this._volleys = [];
    this.warps    = opts.spawn?.warps ?? TRUTH.warps; // Level 0 can put the one being tested first
    this.round    = 1;
    this.lowMark  = null;  // the least hp it has been left with, for the HP bar
    this.ghosts   = [];    // earlier rounds: { rec, shots, i, next, alive, color }
    this.pieces   = [];    // the player, as rocks
    this.thief    = null;  // the stolen ship
    this.cracks   = [];    // polylines on the screen
    this._t       = 0;     // s in this state
    this._time    = 0;
    this._crushed = 0;     // ships, this warp
    this._shards  = [];
    this._shots2  = [];    // the stolen ship's
    this._waves   = [];    // rings it sends out: { x, y, r, look, rocks }
    this._heading = -Math.PI / 2;
    this._lunge   = 0;     // s until the rocks can lunge again
    this._held    = false; // the fire key, last frame
    this._dealt   = 0;     // damage this round
    this._told    = new Set();
    this.anchors  = [];    // holding time still: { pos, radius, hp, flash, near }
    this._storm   = [];    // hanging shots (enemy bullets of the game's)
    this._homing  = [];    // ... on their way back: { from, pos, t, time }
    this._flow    = 1;     // how fast time is running
    this._gone    = 0;     // shell pieces lost for good
    this._locked  = 0;     // ... and back in place, this free-for-all
    this._jolt    = 0;     // 1 → 0 after a hit: the heart jumps
    this._rubble  = [];    // knocked off it after the rock warp
  }

  get warp() { return this._finale ? 'boss' : this.warps[(this.round - 1) % this.warps.length]; }

  get takesShip()  { return this.warp !== 'still'; } // the player is something else for this warp
  get gripping()   { return ['fold', 'rock', 'collapse', 'hole', 'take', 'boss'].includes(this.state) || (this.state === 'alone' && !this._returned) || (this.state === 'shatter' && this.takesShip); }
  get freeFire()   { return this.state === 'open' || this.state === 'still'; } // the game skips weapon heat
  get vulnerable() { return super.vulnerable && this.state === 'open'; }
  get cracksNeeded() { return TRUTH.cracks[Math.min(this.round, TRUTH.cracks.length) - 1]; }

  // How fast the game should run just now, given `dt` real seconds and the player's controls.
  // The ship still turns at full speed, so aiming costs little time. A lost ship isn't kept waiting.
  timeFlow(dt, controls, ship) {
    const S = TRUTH.still;
    if (this.state !== 'still' || this.dying || ship.dead) return (this._flow = 1);
    const turning = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
    const want = controls.thrust || controls.fire ? 1 : turning ? S.turnFlow : S.crawl;
    this._flow += (want - this._flow) * (1 - Math.pow(want > this._flow ? S.rise : S.fall, dt));
    ship.angle += turning * SHIP.rotationSpeed * dt * (1 - this._flow);
    return this._flow;
  }

  // Before the last round nothing takes it below a sliver. The dev damage key crushes the
  // stolen ship, breaks an anchor or lands a rock, during a warp.
  hit(damage, opts = {}) {
    if (opts.force && this.state === 'rock' && this.thief) this._crush();
    if (opts.force && this.state === 'still' && this.anchors.length) this._breakAnchor(this.anchors[0]);
    if (opts.force && this.state === 'hole') this._smash({ pos: { ...this.pos } });
    if (opts.force && this.state === 'boss') { const s = this.selves.find(o => o.lives > 0); if (s) this._killSelf(s); }
    if (!this.vulnerable) return { dead: false, blocked: true };
    this._dealt += damage;
    if (this.round < TRUTH.rounds) damage = Math.max(0, Math.min(damage, this.hp - this.maxHp * TRUTH.floor));
    return super.hit(damage, opts);
  }

  // Out of hp isn't the end of it.
  _startDying() {
    if (this._finale) super._startDying();
    else this._startFake();
  }

  onHit() {
    this._jolt = 1;
    const M = TRUTH.shell.rubble;
    if (this.warp !== 'rock' || this.state !== 'open') return;
    for (let i = 0; i < M.count; i++) {
      const a = Math.random() * TAU, v = between(M.speed), r = between(M.size);
      this._rubble.push({
        x: this.pos.x + Math.cos(a) * this.radius * 0.6, y: this.pos.y + Math.sin(a) * this.radius * 0.6,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v, spin: between([-M.spin, M.spin]), age: 0,
        points: Array.from({ length: 6 }, (_, n) => ({ x: Math.cos(n / 6 * TAU) * r * between([0.7, 1.2]), y: Math.sin(n / 6 * TAU) * r * between([0.7, 1.2]) })),
      });
    }
  }

  // --- the shell: a piece for each corner of the tesseract ---

  get _pieces() { return TESSERACT.length - this._gone; }

  // When piece n (in the order they return) is back in place, s into the free-for-all.
  _lockAt(n) {
    const S = TRUTH.shell;
    return S.firstLock + (TRUTH.open.time - S.lastLock - S.firstLock) * n / Math.max(1, this._pieces - 1);
  }

  // How far piece n is from its place: 0 locked … 1 adrift.
  _adrift(n) {
    if (this.dying) return 1;
    const finale = this._finaleAdrift(n);
    if (finale !== null) return finale;
    if (this.state === 'shatter') return 1 - Math.pow(1 - clamp01(this._t / TRUTH.shell.burstTime), 3);
    if (this.state === 'open') return ease((this._lockAt(n) - this._t) / TRUTH.shell.returnTime);
    return 0;
  }

  _go(state) {
    this.state = state;
    this._t = 0;
    const track = TRUTH.music[state];
    if (track) this.playTrack(Array.isArray(track) ? track[Math.min(this.ghosts.length, track.length - 1)] : track);
  }

  _say(key) {
    if (this._told.has(key) || !TRUTH.coach[key]) return;
    this._told.add(key);
    this.emit({ type: 'taunt', prefix: TRUTH.coachPrefix, text: TRUTH.coach[key] });
  }

  think(dt, bounds, ctx) {
    this._t    += dt;
    this._time += dt;
    this._shards = this._shards.filter(s => (s.age += dt) < TRUTH.shards.life);
    this._jolt   = Math.max(0, this._jolt - dt / TRUTH.shell.joltTime);
    this._rubble = this._rubble.filter(r => (r.age += dt) < TRUTH.shell.rubble.life);
    this._bringHome(dt);
    this._spreadWaves(dt, bounds, ctx);
    if (this.dying) return;
    this[`_${this.state}`](dt, bounds, ctx);
  }

  // --- arrive, and the swap ---

  _arrive(dt, bounds, ctx) {
    const c = middle(bounds);
    this._from ??= { ...this.pos };
    const k = ease(this._t / TRUTH.arriveTime);
    this.pos = mix(this._from, c, k);
    if (k >= 1 && !this._entered) { // the rest of the field is in its way
      this._entered = true;
      this._sendWave(TRUTH.wave, true);
      this.emit({ type: 'shake', px: TRUTH.shatterShake });
    }
    if (this._t >= TRUTH.arriveTime + TRUTH.arriveRest && ctx.target) {
      if (this._startAt === 'boss') this._startTake(ctx);
      else if (this._startAt === 'finale') { this._finale = true; this._startAlone(); }
      else this._startWarp(bounds, ctx);
    }
  }

  // A ring that spreads from it over the whole field. rocks: it breaks every one it passes.
  // It never hurts the ship, though it may shove it (look.kick).
  _sendWave(look, rocks = false) {
    this._waves.push({ ...this.pos, r: 0, look, rocks, kicked: !look.kick });
    this.emit({ type: 'sfx', name: 'shellBreak' });
    this.emit({ type: 'sfx', name: 'gravityPush' });
  }

  _spreadWaves(dt, bounds, { target, asteroids = [] }) {
    const from = (w, o) => { const d = wrappedDelta(w, o.pos, bounds); return { ...d, len: Math.hypot(d.x, d.y) || 1 }; };
    for (const w of this._waves) {
      w.r += w.look.speed * dt;
      const hit = w.rocks ? asteroids.filter(a => from(w, a).len < w.r) : [];
      if (hit.length) {
        for (const a of hit) this.emit({ type: 'blast', at: { ...a.pos }, radius: w.look.rockBlast });
        this.emit({ type: 'crumbleAsteroids', rocks: hit });
      }
      if (w.kicked || !target) continue;
      const d = from(w, target);
      if (d.len > w.r) continue;
      w.kicked = true;
      target.vel.x += d.x / d.len * w.look.kick;
      target.vel.y += d.y / d.len * w.look.kick;
    }
    this._waves = this._waves.filter(w => w.r < Math.hypot(bounds.width, bounds.height));
  }

  _drawWaves(ctx, bounds) {
    const end = Math.hypot(bounds.width, bounds.height);
    ctx.save();
    for (const { x, y, r, look } of this._waves) {
      ctx.strokeStyle = look.color;
      for (const [back, width, alpha] of [[0, look.width, 0.9], [look.width * 2.5, look.width * 2, 0.25]]) {
        if (r < back) continue;
        ctx.globalAlpha = alpha * (1 - r / end);
        ctx.lineWidth = width;
        ctx.beginPath(); ctx.arc(x, y, r - back, 0, TAU); ctx.stroke();
      }
    }
    ctx.restore();
  }

  _startWarp(bounds, ctx) {
    for (const b of ctx.enemyBullets ?? []) b.dead = true;
    this.emit({ type: 'sfx', name: 'riftOpen' });
    const lines = TRUTH.warpTaunts[this.warp];
    this.emit({ type: 'taunt', text: lines[Math.min(Math.floor((this.round - 1) / this.warps.length), lines.length - 1)] });
    if (this.warp === 'still') this._startFreeze();
    else if (this.warp === 'hole') this._startCollapse(ctx);
    else this._startFold(bounds, ctx);
  }

  _startFold(bounds, { target }) {
    const d = wrappedDelta(this.pos, target.pos, bounds);
    // It goes where the ship was, or further out that way if the ship was too close.
    const len = Math.hypot(d.x, d.y), a = len > 1 ? Math.atan2(d.y, d.x) : 0, far = Math.max(len, TRUTH.foldApart);
    this._fold0 = { engine: { ...this.pos }, d, out: { x: Math.cos(a) * far, y: Math.sin(a) * far } };
    this._heading = target.angle;
    this._go('fold');
  }

  _fold(dt, bounds, { target }) {
    const k = ease(this._t / TRUTH.foldTime);
    const { engine, d, out } = this._fold0;
    this.pos = { x: engine.x + out.x * k, y: engine.y + out.y * k };
    wrap(this.pos, bounds);
    if (!target) return;
    target.pos.x = engine.x + d.x * (1 - k);
    target.pos.y = engine.y + d.y * (1 - k);
    wrap(target.pos, bounds);
    target.vel = { x: 0, y: 0 };
    target.thrusting = false;
    target.drawScale = 1 - k;
    if (this._t < TRUTH.foldTime) return;
    target.drawScale = 0;
    this.pieces   = [piece('large', target.pos)];
    this._shots2  = [];
    this._crushed = 0;
    this._lunge   = 0;
    this._held    = true; // a key held through the swap isn't a lunge
    this._launchThief(this.pos);
    this._say('rock');
    this._go('rock');
  }

  // --- the warp: you're the rock ---

  _rock(dt, bounds, ctx) {
    this._steerPieces(dt, bounds, ctx);
    this._flyThief(dt, bounds);
    this._thiefShots(dt, bounds);
    if (this.thief) {
      this.pos = { ...this.thief.pos };
      if (this.thief.age > TRUTH.thief.safe && this.pieces.some(p => circlesOverlap(p, this.thief, bounds))) this._crush();
    } else if (this.state === 'rock' && (this._relaunch -= dt) <= 0) {
      this._launchThief(this._farPoint(bounds));
      if (!this.pieces.some(p => p.size !== 'small')) this.pieces.push(piece('large', this._lead(ctx.target).pos));
    }
    if (!this.pieces.length && (this._reformT -= dt) <= 0) {
      this.pieces = [piece('large', this._farPoint(bounds))];
      this.emit({ type: 'sfx', name: 'warpIn' });
    }
    this._park(ctx.target);
  }

  _steerPieces(dt, bounds, { controls = {}, firing = false }) {
    const R = TRUTH.rock;
    this._heading += ((controls.right ? 1 : 0) - (controls.left ? 1 : 0)) * SHIP.rotationSpeed * dt;
    const dir = { x: Math.cos(this._heading), y: Math.sin(this._heading) };
    this._lunge = Math.max(0, this._lunge - dt);
    const lunge = firing && !this._held && this._lunge <= 0 && this.pieces.length > 0;
    this._held = firing;
    if (lunge) {
      this._lunge = R.lungeEvery;
      this.emit({ type: 'sfx', name: 'gravityPush' });
    }
    const keep = Math.pow(R.drag, dt);
    for (const p of this.pieces) {
      if (controls.thrust) { p.vel.x += dir.x * R.accel * dt; p.vel.y += dir.y * R.accel * dt; }
      p.vel.x *= keep; p.vel.y *= keep;
      const speed = Math.hypot(p.vel.x, p.vel.y);
      if (speed > R.maxSpeed) { // a lunge eases off rather than stopping dead
        const k = (R.maxSpeed + (speed - R.maxSpeed) * Math.pow(R.lungeFade, dt)) / speed;
        p.vel.x *= k; p.vel.y *= k;
      }
      if (lunge) { p.vel.x = dir.x * R.lungeSpeed; p.vel.y = dir.y * R.lungeSpeed; }
      p.pos.x += p.vel.x * dt; p.pos.y += p.vel.y * dt;
      wrap(p.pos, bounds);
      p.angle += p.spin * dt;
      p.flash = Math.max(0, p.flash - dt);
    }
  }

  _launchThief(pos) {
    this.thief = { pos: { ...pos }, vel: { x: 0, y: 0 }, angle: this._heading + Math.PI, radius: TRUTH.thief.radius, age: 0, reload: TRUTH.thief.firstShot, thrusting: false };
    this.emit({ type: 'sfx', name: 'warpIn' });
  }

  // It flies by the ship's own rules: it can only thrust where it points, so it can't
  // shoot at a rock while it runs from one.
  _flyThief(dt, bounds) {
    const s = this.thief, T = TRUTH.thief;
    if (!s) return;
    s.age += dt;
    s.reload -= dt;
    s.thrusting = false;
    let near = null, gap = Infinity;
    const away = { x: 0, y: 0 };
    for (const p of this.pieces) {
      const d = wrappedDelta(s.pos, p.pos, bounds);
      const len = Math.hypot(d.x, d.y) || 1;
      const g = len - p.radius;
      if (g < gap) { gap = g; near = { p, d, len }; }
      if (g < T.fleeFrom) { const w = 1 / Math.max(g, 10); away.x -= d.x / len * w; away.y -= d.y / len * w; }
    }
    if (near) {
      const flee = gap < T.fleeFrom;
      const lead = near.len / T.shotSpeed;
      const aim  = Math.atan2(near.d.y + near.p.vel.y * lead, near.d.x + near.p.vel.x * lead);
      const want = flee ? Math.atan2(away.y, away.x) : aim;
      const off  = turnTo(s.angle, want);
      s.angle += Math.sign(off) * Math.min(Math.abs(off), T.turn * dt);
      s.thrusting = (flee && Math.abs(off) < T.thrustWithin) || (!flee && gap > T.closeFrom);
      if (!flee && s.reload <= 0 && Math.abs(off) < T.aimWithin) {
        s.reload = T.reload;
        this._shots2.push({ pos: { x: s.pos.x + Math.cos(s.angle) * SHIP.size, y: s.pos.y + Math.sin(s.angle) * SHIP.size },
                            vel: { x: Math.cos(s.angle) * T.shotSpeed, y: Math.sin(s.angle) * T.shotSpeed }, radius: T.shotRadius, age: 0 });
        this.emit({ type: 'sfx', name: 'gun' });
      }
    }
    if (s.thrusting) { s.vel.x += Math.cos(s.angle) * T.accel * dt; s.vel.y += Math.sin(s.angle) * T.accel * dt; }
    const keep = Math.pow(SHIP.friction, dt);
    const speed = Math.hypot(s.vel.x, s.vel.y);
    const cap = Math.min(1, (T.maxSpeed + T.speedPerRound * (this.round - 1)) / (speed || 1));
    s.vel.x *= keep * cap; s.vel.y *= keep * cap;
    s.pos.x += s.vel.x * dt; s.pos.y += s.vel.y * dt;
    wrap(s.pos, bounds);
  }

  _thiefShots(dt, bounds) {
    for (const b of this._shots2) {
      b.age += dt;
      b.pos.x += b.vel.x * dt; b.pos.y += b.vel.y * dt;
      wrap(b.pos, bounds);
      const p = this.pieces.find(q => circlesOverlap(b, q, bounds));
      if (!p) continue;
      b.age = Infinity;
      this.emit({ type: 'sparks', at: { ...b.pos }, count: TRUTH.rock.sparks });
      p.flash = BOSS.hitFlashDuration;
      if (--p.hp > 0) { this.emit({ type: 'sfx', name: 'hit' }); continue; }
      this._split(p, b);
    }
    this._shots2 = this._shots2.filter(b => b.age < TRUTH.thief.shotLife);
  }

  _split(p, shot) {
    this.emit({ type: 'sfx', name: 'stoneKnock' });
    this.pieces = this.pieces.filter(q => q !== p);
    const child = TRUTH.rock.sizes[p.size].child;
    if (child) {
      const a = Math.atan2(shot.vel.y, shot.vel.x);
      for (const side of [-1, 1]) {
        const n = a + side * Math.PI / 2, v = TRUTH.rock.splitSpeed;
        const q = piece(child, { x: p.pos.x + Math.cos(n) * p.radius / 2, y: p.pos.y + Math.sin(n) * p.radius / 2 });
        q.vel = { x: p.vel.x + Math.cos(n) * v, y: p.vel.y + Math.sin(n) * v };
        this.pieces.push(q);
      }
      this._say('split');
    }
    if (this.pieces.length) return;
    this._reformT = TRUTH.rock.reformTime;
    this.emit({ type: 'blast', at: { ...p.pos }, radius: TRUTH.rock.lossBlast });
    this.emit({ type: 'shake', px: TRUTH.crackShake });
    this.emit({ type: 'loseLife' }); // the last piece: that was the player
    this._say('gone');
  }

  _crush() {
    const at = { ...this.thief.pos };
    this.thief = null;
    this._relaunch = TRUTH.thief.relaunch;
    this._crushed++;
    this.cracks.push(...crackFrom(at));
    this.emit({ type: 'blast', at, radius: TRUTH.thief.blast });
    this.emit({ type: 'sfx', name: 'shellBreak' });
    this.emit({ type: 'shake', px: TRUTH.crackShake });
    this._crushedAt = at;
    if (this._crushed >= this.cracksNeeded) this._shatterNow = true;
    else this._say('crack');
  }

  _farPoint(bounds) {
    let best = null, far = -1;
    for (let i = 0; i < TRUTH.thief.tries; i++) {
      const pos = { x: Math.random() * bounds.width, y: Math.random() * bounds.height };
      const others = [...this.pieces, ...(this.thief ? [this.thief] : [])];
      const d = Math.min(...others.map(p => { const w = wrappedDelta(pos, p.pos, bounds); return Math.hypot(w.x, w.y); }), Infinity);
      if (d > far) { far = d; best = pos; }
    }
    return best;
  }

  _lead(target) { return this.pieces.reduce((a, b) => (b.radius > a.radius ? b : a), this.pieces[0] ?? { pos: target.pos, radius: 0 }); }

  // --- the other warp: time is yours ---

  _crackFrom(at) { return crackFrom(at); }

  _startFreeze() {
    this._storm  = [];
    this._bursts = 0;
    this._aimT   = TRUTH.still.aimEvery;
    this.emit({ type: 'protectShip', time: TRUTH.still.freezeTime + TRUTH.still.grace });
    this._go('freeze');
  }

  _freeze(dt, bounds) {
    const S = TRUTH.still;
    while (this._bursts < S.bursts.length && this._t >= S.bursts[this._bursts].at) {
      this._hang(this.pos, S.bursts[this._bursts].shots, S.bursts[this._bursts].speed, this._bursts / 2, this.radius * 0.5);
      this._bursts++;
      this.emit({ type: 'sfx', name: 'gravityPush' });
    }
    if (this._t < S.freezeTime) return;
    this.anchors = S.anchors.map(([x, y]) => ({ pos: { x: x * bounds.width, y: y * bounds.height }, radius: S.anchorRadius, hp: S.anchorHp, flash: 0, near: false }));
    this.emit({ type: 'sfx', name: 'gravityPull' });
    this._say('still');
    this._go('still');
  }

  // A ring of shots that stay up until something meets them.
  _hang(at, n, speed, turn, out) {
    for (let i = 0; i < n; i++) this._hangOne(at, (i + turn) / n * TAU, speed, out);
  }

  _hangOne(at, a, speed, out) {
    this.fire(a, { from: { x: at.x + Math.cos(a) * out, y: at.y + Math.sin(a) * out }, speed, color: TRUTH.shotColor });
    const shot = this._shots.at(-1);
    shot.maxAge = shot.maxDistance = Infinity;
    this._storm.push(shot);
  }

  _still(dt, bounds, { target, bullets = [], enemyBullets }) {
    const S = TRUTH.still;
    if (enemyBullets) this._storm = this._storm.filter(b => !b.dead && (enemyBullets.includes(b) || this._shots.includes(b)));
    for (const a of this.anchors) {
      a.flash = Math.max(0, a.flash - dt);
      const d = target ? wrappedDelta(target.pos, a.pos, bounds) : null;
      a.near = !!d && Math.hypot(d.x, d.y) < S.reach;
      for (const b of bullets) {
        if (b.dead || a.hp <= 0 || !circlesOverlap(b, a, bounds)) continue;
        b.dead = true;
        if (!a.near) { this.emit({ type: 'sfx', name: 'bounce' }); this._say('far'); continue; }
        a.hp -= b.damage;
        a.flash = BOSS.hitFlashDuration;
        this.emit({ type: 'sfx', name: 'hit' });
        this.emit({ type: 'sparks', at: { ...b.pos }, count: TRUTH.rock.sparks, color: S.color });
      }
    }
    const broken = this.anchors.find(a => a.hp <= 0);
    if (broken) { this._breakAnchor(broken); return; }
    if (target && (this._aimT -= dt) <= 0) {
      this._aimT = S.aimEvery;
      const d = wrappedDelta(this.pos, target.pos, bounds);
      if (this._storm.length < S.maxShots) this._hangOne(this.pos, Math.atan2(d.y, d.x), S.aimSpeed, this.radius * 0.5);
    }
  }

  _breakAnchor(a) {
    const S = TRUTH.still;
    this.anchors = this.anchors.filter(o => o !== a);
    this.cracks.push(...crackFrom(a.pos));
    this.emit({ type: 'blast', at: { ...a.pos }, radius: TRUTH.thief.blast });
    this.emit({ type: 'sfx', name: 'shellBreak' });
    this.emit({ type: 'shake', px: TRUTH.crackShake });
    if (this.anchors.length) { this._hang(a.pos, S.breakShots, S.breakSpeed, 0, a.radius); this._say('anchor'); return; }
    // Time is back, all of it at once.
    this._homing = this._storm.map(b => ({ from: { ...b.pos }, pos: { ...b.pos }, t: 0, time: TRUTH.shatterTime + between(S.homeTime), share: S.homeDamage / this._storm.length }));
    for (const b of this._storm) b.dead = true;
    this._storm = [];
    this._wayOut = { ...this.pos };
    this.emit({ type: 'protectShip', time: TRUTH.shatterTime });
    this._say('snap');
    this._break(a.pos);
  }

  // The storm, falling on the one who made it.
  _bringHome(dt) {
    for (const h of this._homing) {
      h.t += dt;
      const k = clamp01(h.t / h.time);
      h.pos = mix(h.from, this.pos, k * k * k);
      if (k < 1) continue;
      h.done = true;
      this.emit({ type: 'sparks', at: { ...h.pos }, count: 3, color: TRUTH.still.color });
      const dealt = this._dealt;
      this.hit(this.maxHp * h.share);
      this._dealt = dealt; // not the player's shooting, which is what sizes its hp
    }
    this._homing = this._homing.filter(h => !h.done);
  }

  // The game's own ship rides along unseen, where the player will be when reality breaks.
  _park(target) {
    if (!target) return;
    const lead = this._lead(target);
    target.pos.x = lead.pos.x; target.pos.y = lead.pos.y;
    target.vel = { x: 0, y: 0 };
    target.angle = this._heading;
    if (!this._shatterNow) return;
    this._shatterNow = false;
    this._wayOut  = { ...this._crushedAt };
    this.pieces   = [];
    this._shots2  = [];
    this._break(this._crushedAt);
  }

  // The last crack, at `at`: the screen flies apart.
  _break(at) {
    this._gone   = Math.min(TRUTH.shell.maxGone, TRUTH.shell.gonePerRound * (this.round - 1));
    this._locked = 0;
    this._burstScreen(at);
    this.cracks   = [];
    this.emit({ type: 'sfx', name: 'shellBreak' });
    this.emit({ type: 'sfx', name: 'lastLight' });
    this.emit({ type: 'shake', px: TRUTH.shatterShake });
    this.emit({ type: 'coolGun' });
    this._go('shatter');
  }

  _shatter(dt, bounds, { target }) {
    const k = ease(this._t / TRUTH.shatterTime);
    this.pos = mix(this._wayOut, this._path(0, bounds), k);
    const stolen = this.takesShip;
    if (target && stolen) target.drawScale = k;
    if (this._t < TRUTH.shatterTime) return;
    if (target && stolen) target.drawScale = 1;
    this.emit({ type: 'protectShip', time: TRUTH.open.grace });
    this._say(`open${this.round}`);
    this._rec    = [];
    this._fired  = [];
    this._dealt  = 0;
    this._rings  = 0;
    for (const g of this.ghosts) { g.i = 0; g.next = 0; g.alive = true; }
    this._go('open');
  }

  // --- the free-for-all ---

  _path(t, bounds) {
    const P = TRUTH.open.path, c = middle(bounds);
    return { x: c.x + P.x * Math.sin(t / P.xTime * TAU), y: c.y + P.y * Math.sin(t / P.yTime * TAU + P.phase) };
  }

  _open(dt, bounds, { target, fired }) {
    const O = TRUTH.open, t = this._t;
    this.pos = this._path(t, bounds);
    this._rec.push({ t, x: target?.pos.x ?? 0, y: target?.pos.y ?? 0, angle: target?.angle ?? 0, thrust: !!target?.thrusting, alive: !!target });
    if (target && fired) this._fired.push({ t, pos: { ...target.pos }, angle: target.angle });

    for (const g of this.ghosts) {
      while (g.i < g.rec.length - 1 && g.rec[g.i + 1].t <= t) g.i++;
      const now = g.rec[g.i];
      if (g.alive && !now.alive) this.emit({ type: 'sparks', at: { ...g.last }, count: O.ghostSparks, color: g.color }); // where it died that time
      g.alive = now.alive;
      if (now.alive) g.last = { x: now.x, y: now.y };
      while (g.next < g.shots.length && g.shots[g.next].t <= t) this.emit({ type: 'playerShot', from: g.shots[g.next++] });
    }

    while (t >= O.ringFrom + this._rings * O.ringEvery) {
      for (let i = 0; i < O.ringShots; i++) this.fire((i + (this._rings % 2) / 2) / O.ringShots * TAU, { speed: O.shotSpeed, color: TRUTH.shotColor });
      this._rings++;
    }
    while (this._locked < this._pieces && t >= this._lockAt(this._locked)) {
      this._locked++;
      this.emit({ type: 'sfx', name: 'stoneKnock' });
    }
    if (t >= O.time) this._closeUp();
  }

  _closeUp() {
    this.lowMark = Math.min(this.lowMark ?? 1, this.hp / this.maxHp);
    this._ripFrom = { pos: { ...this.pos }, frac: this.hp / this.maxHp };
    if (this.round === 1) { // from what one ship did, so that TRUTH.rounds of them are enough
      this.maxHp = Math.max(TRUTH.minHp, Math.round(this._dealt * TRUTH.hpPerDamage));
      this.hp = this.maxHp * this._ripFrom.frac;
    }
    this._keepRun();
    this.round++;
    this.emit({ type: 'sfx', name: 'implode' });
    this._go('rip');
  }

  // This free-for-all's flight joins the others.
  _keepRun() {
    this.ghosts.push({ rec: this._rec, shots: this._fired, i: 0, next: 0, alive: false, last: { ...this.pos }, color: TRUTH.ghostColors[(this.round - 1) % TRUTH.ghostColors.length] });
  }

  _rip(dt, bounds, ctx) {
    const k = ease(this._t / TRUTH.ripTime);
    this.pos = mix(this._ripFrom.pos, middle(bounds), k);
    this.hp  = this.maxHp * (this._ripFrom.frac + (1 - this._ripFrom.frac) * k);
    if (this._t >= TRUTH.ripTime + TRUTH.ripRest && ctx.target) this._startWarp(bounds, ctx);
  }

  // --- drawing ---

  get _warped() {
    if (this.dying) return 0;
    if (this.state === 'fold')   return ease(this._t / TRUTH.foldTime);
    if (this.state === 'freeze') return ease(this._t / TRUTH.still.freezeTime);
    if (this.state === 'collapse') return ease(this._t / TRUTH.hole.collapseTime);
    if (this.state === 'take')  return ease(this._t / TRUTH.boss.takeTime);
    if (this.state === 'alone') return 1 - ease(this._t / TRUTH.boss.returnTime);
    return ['rock', 'still', 'hole', 'boss'].includes(this.state) ? 1 : 0;
  }

  // The other reality: a rippling grid under everything.
  drawBackdrop(ctx, bounds) {
    const G = TRUTH.grid, w = this._warped;
    const look = G.looks[this.warp];
    if (w > 0) {
      const ripple = (a, b) => Math.sin(a * G.wave + this._time * G.speed) * Math.cos(b * G.wave * 0.7 - this._time * G.speed) * G.amp * w;
      ctx.save();
      ctx.globalAlpha = w;
      ctx.fillStyle = look.tint;
      ctx.fillRect(0, 0, bounds.width, bounds.height);
      ctx.strokeStyle = look.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= bounds.width; x += G.gap) for (let y = 0; y <= bounds.height; y += G.step) {
        const px = x + ripple(y, x), s = this._sink(px, y, bounds);
        if (y === 0) ctx.moveTo(px + s.x, y + s.y); else ctx.lineTo(px + s.x, y + s.y);
      }
      for (let y = 0; y <= bounds.height; y += G.gap) for (let x = 0; x <= bounds.width; x += G.step) {
        const py = y + ripple(x, y), s = this._sink(x, py, bounds);
        if (x === 0) ctx.moveTo(x + s.x, py + s.y); else ctx.lineTo(x + s.x, py + s.y);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (this.state === 'open' && !this.dying && this.warp === 'still') this._drawEchoes(ctx, bounds);
    if (this.state === 'open' && !this.dying) { // where it is about to go
      const O = TRUTH.open;
      ctx.save();
      ctx.fillStyle = TRUTH.shotColor;
      for (let i = 1; i <= O.dots; i++) {
        const p = this._path(this._t + i * O.dotGap, bounds);
        ctx.globalAlpha = O.dotAlpha * (1 - i / (O.dots + 1));
        ctx.beginPath();
        ctx.arc(p.x, p.y, O.dotRadius, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // After the time warp it leaves itself behind, a moment at a time.
  _drawEchoes(ctx, bounds) {
    const E = TRUTH.shell.echo, last = Math.floor(this._t / E.every);
    ctx.save();
    ctx.strokeStyle = TRUTH.still.color;
    const v = this._wire(this.radius * E.scale);
    for (let i = 1; i < E.count && last - i >= 0; i++) { // not the newest: it would hide the heart
      const p = this._path((last - i) * E.every, bounds);
      ctx.globalAlpha = E.alpha * (1 - i / E.count);
      ctx.beginPath();
      for (const [a, b] of EDGES) { ctx.moveTo(p.x + v[a].x, p.y + v[a].y); ctx.lineTo(p.x + v[b].x, p.y + v[b].y); }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawOverlay(ctx, bounds) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = TRUTH.shell.rubble.color;
    for (const r of this._rubble) {
      ctx.globalAlpha = 1 - r.age / TRUTH.shell.rubble.life;
      drawPolygon(ctx, r.points, { x: r.x + r.vx * r.age, y: r.y + r.vy * r.age, angle: r.spin * r.age });
    }
    ctx.globalAlpha = 1;
    this._drawWaves(ctx, bounds);
    if (this.state === 'fold') this._drawPiece(ctx, bounds, { ...piecePreview(this), scale: ease(this._t / TRUTH.foldTime) });
    if (this.state === 'rock') {
      for (const p of this.pieces) this._drawPiece(ctx, bounds, p);
      ctx.fillStyle = TRUTH.shotColor;
      for (const b of this._shots2) { ctx.beginPath(); ctx.arc(b.pos.x, b.pos.y, b.radius, 0, TAU); ctx.fill(); }
    }
    if (this.state === 'still' && !this.dying) this._drawStill(ctx, bounds);
    if (this.state === 'collapse' || this.state === 'hole') this._drawHole(ctx, bounds);
    if (this.state === 'boss') this._drawBossFight(ctx, bounds);
    ctx.strokeStyle = TRUTH.still.color;
    for (const h of this._homing) {
      const k = clamp01(h.t / h.time), tail = mix(h.from, h.pos, k);
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(h.pos.x, h.pos.y);
      ctx.stroke();
    }
    if (this.thief && !this.dying) this._drawShip(ctx, bounds, this.thief, TRUTH.shotColor, 1);
    const fade = this.dying ? clamp01(this.deathTimer / BOSS.death.duration) : 1;
    if (this.state === 'open') for (const g of this.ghosts) {
      const r = g.rec[g.i];
      if (g.alive) this._drawShip(ctx, bounds, { pos: r, angle: r.angle, thrusting: r.thrust }, g.color, TRUTH.ghostAlpha * fade);
    }
    ctx.strokeStyle = TRUTH.crackColor;
    ctx.lineWidth = TRUTH.crackWidth;
    for (const line of this.cracks) {
      ctx.beginPath();
      line.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    }
    this._drawShards(ctx, bounds);
    ctx.restore();
  }

  // The anchors with their rings, and where each hanging shot is going.
  _drawStill(ctx, bounds) {
    const S = TRUTH.still;
    ctx.save();
    ctx.strokeStyle = TRUTH.shotColor;
    ctx.globalAlpha = S.aheadAlpha;
    ctx.beginPath();
    for (const b of this._storm) {
      ctx.moveTo(b.pos.x, b.pos.y);
      ctx.lineTo(b.pos.x + b.vel.x * S.ahead, b.pos.y + b.vel.y * S.ahead);
    }
    ctx.stroke();
    for (const a of this.anchors) {
      ctx.strokeStyle = S.color;
      ctx.globalAlpha = S.chainAlpha;
      ctx.beginPath();
      ctx.moveTo(this.pos.x, this.pos.y);
      ctx.lineTo(a.pos.x, a.pos.y);
      ctx.stroke();
      drawAtWrappedPositions(a.pos, S.reach, bounds, (x, y) => {
        ctx.globalAlpha = a.near ? 1 : S.ringAlpha;
        ctx.setLineDash(a.near ? [] : S.dash);
        ctx.beginPath();
        ctx.arc(x, y, S.reach, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = a.flash > 0 ? BOSS.hitFlashColor : S.color;
        ctx.lineWidth = a.near ? 2.5 : 1.5;
        for (const turn of [0, Math.PI / 4]) { // an eight-pointed star, out of true while time moves
          drawPolygon(ctx, SQUARE.map(p => ({ x: p.x * a.radius, y: p.y * a.radius })), { x, y, angle: turn + (turn ? 1 : -1) * this._time * S.spin });
        }
      });
    }
    ctx.restore();
  }

  _drawShip(ctx, bounds, { pos, angle, thrusting }, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    drawAtWrappedPositions(pos, SHIP.size, bounds, (x, y) => {
      if (thrusting) { ctx.strokeStyle = SHIP.flameColor; drawPolygon(ctx, FLAME_SHAPE, { x, y, angle }); }
      ctx.strokeStyle = color;
      Ship.drawAt(ctx, x, y, angle);
    });
    ctx.restore();
  }

  _drawPiece(ctx, bounds, p) {
    const R = TRUTH.rock, k = p.scale ?? 1, r = p.radius * k;
    ctx.save();
    ctx.lineWidth = R.lineWidth;
    drawAtWrappedPositions(p.pos, r * 1.3, bounds, (x, y) => {
      ctx.strokeStyle = p.flash > 0 ? BOSS.hitFlashColor : R.color;
      drawPolygon(ctx, p.shape, { x, y, angle: p.angle, scale: k });
      ctx.save(); // which way it is pointed; filled when it can lunge
      ctx.translate(x, y);
      ctx.rotate(this._heading);
      ctx.beginPath();
      ctx.moveTo(r * 0.6, 0);
      ctx.lineTo(r * 0.1, -r * 0.3);
      ctx.lineTo(r * 0.1, r * 0.3);
      ctx.closePath();
      ctx.fillStyle = R.color;
      if (this._lunge <= 0) ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }

  _burstScreen(at) { this._shards = shards(at, TRUTH.shards); }

  _drawShards(ctx, bounds) {
    const S = TRUTH.shards;
    if (!this._shards.length) return;
    const t = this._shards[0].age / S.life;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - this._shards[0].age / S.flash);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, bounds.width, bounds.height);
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = S.fill;
    ctx.strokeStyle = TRUTH.crackColor;
    for (const s of this._shards) {
      drawPolygon(ctx, s.points, { x: s.x + s.vx * s.age, y: s.y + s.vy * s.age, angle: s.spin * s.age, scale: 1 - t * S.shrink, fill: S.fill });
    }
    ctx.restore();
  }

  // A turning tesseract, seen flat, with its colours slipping apart. Small round the ship it stole.
  _wire(scale) {
    const a = this._time * TRUTH.wire.spin, b = a * 0.7;
    const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    return TESSERACT.map(([x, y, z, w]) => {
      const x1 = x * ca - w * sa, w1 = x * sa + w * ca;
      const y1 = y * cb - z * sb, z1 = y * sb + z * cb;
      const x2 = x1 * cb - y1 * sb, y2 = x1 * sb + y1 * cb;
      const k = scale * TRUTH.wire.size / (TRUTH.wire.depth - w1) * TRUTH.wire.depth / (TRUTH.wire.depth - z1);
      return { x: x2 * k, y: y2 * k };
    });
  }

  outline() {
    const v = this._wire(this.radius);
    return EDGES.map(([i, j]) => [v[i], v[j]]);
  }

  drawBody(ctx, x, y) {
    const W = TRUTH.wire;
    let scale = this.radius;
    if (this._hidden || (this.state === 'boss' && this._down > 0 && Math.floor(this._down * 10) % 2)) return;
    if (this.state === 'fold') scale *= 1 - (1 - W.stolen) * ease(this._t / TRUTH.foldTime);
    if (this.state === 'rock') { if (!this.thief) return; scale *= W.stolen; }
    if (this.state === 'shatter' && this.warp === 'rock') scale *= W.stolen + (1 - W.stolen) * ease(this._t / TRUTH.shatterTime);
    if (this.state === 'open' && this.warp === 'hole') this._drawSinking(ctx, x, y, scale);
    if (['open', 'shatter', 'fake', 'boss'].includes(this.state) || this.dying) this._drawHeart(ctx, x, y, scale);
    const v = this._wire(scale);
    const alpha = ctx.globalAlpha * (this.state === 'rock' ? W.stolenAlpha : 1);
    const copies = this.hitFlash > 0 && this.state !== 'open' ? [[0, BOSS.hitFlashColor, 1]] : [[-W.slip, W.left, W.slipAlpha], [W.slip, W.right, W.slipAlpha], [0, this.color, 1]];
    for (const [dx, color, a] of copies) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha * a;
      for (let n = 0; n < this._pieces; n++) this._drawShellPiece(ctx, v, n, x + dx, y, scale);
    }
  }

  // A corner of the tesseract with half of each edge that meets there. Its other halves belong
  // to its neighbours, so a missing piece leaves a hole.
  _drawShellPiece(ctx, v, n, x, y, scale) {
    const S = TRUTH.shell, c = PIECE_ORDER[n], far = this._adrift(n);
    const p = v[c], len = Math.hypot(p.x, p.y) || 1;
    const out = far * scale * (S.spread + S.wobble * Math.sin(this._time * S.wobbleSpeed + c * 1.7));
    const ox = x + p.x / len * out, oy = y + p.y / len * out;
    const since = this.state === 'open' ? this._t - this._lockAt(n) : -1;
    const lit = since >= 0 && since < S.lockFlash;
    ctx.save();
    const loose = Math.min(1, far); // further out than adrift only as it flies back together
    ctx.globalAlpha *= 1 - (1 - S.looseAlpha) * loose;
    if (lit) { ctx.strokeStyle = S.lockColor; ctx.lineWidth = S.lockWidth; }
    ctx.beginPath();
    for (const b of [1, 2, 4, 8]) {
      const q = v[c ^ b], k = 0.5 - S.shy * loose;
      ctx.moveTo(ox + p.x, oy + p.y);
      ctx.lineTo(ox + p.x + (q.x - p.x) * k, oy + p.y + (q.y - p.y) * k);
    }
    ctx.stroke();
    ctx.restore();
  }

  // What it hides: a voice, drawn as a wave. It beats, jumps when hit, and dims as the shell shuts.
  _drawHeart(ctx, x, y, scale) {
    const H = TRUTH.shell.heart;
    const shut = this.state === 'open' && !this.dying ? this._locked / this._pieces : 0;
    const beat = Math.pow(Math.max(0, Math.sin(this._time * H.rate * TAU)), 6);
    const r = scale * H.size * (1 + H.beat * beat + H.jump * this._jolt);
    ctx.save();
    ctx.globalAlpha *= 1 - (1 - H.shutAlpha) * shut;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * H.glow);
    glow.addColorStop(0, this._jolt > 0.6 ? H.hitGlow : H.glowColor);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * H.glow, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = this._jolt > 0.6 ? BOSS.hitFlashColor : H.color;
    ctx.lineWidth = H.width;
    ctx.beginPath();
    for (let i = 0; i <= H.points; i++) {
      const u = i / H.points * 2 - 1; // -1 … 1 along the wave
      const t = this._time * H.speed;
      const wave = Math.sin(u * 9 + t) * 0.5 + Math.sin(u * 17 - t * 1.7) * 0.3 + Math.sin(u * 31 + t * 2.3) * 0.2;
      const h = wave * (1 - u * u) * r * (H.quiet + (1 - H.quiet) * beat + H.jolt * this._jolt);
      if (i) ctx.lineTo(x + u * r, y + h); else ctx.moveTo(x + u * r, y + h);
    }
    ctx.stroke();
    ctx.restore();
  }
}

// How it ends goes round all of the above.
export class TruthEngine extends withFinale(Engine) {}

const SQUARE = [0, 1, 2, 3].map(i => ({ x: Math.cos(i * Math.PI / 2), y: Math.sin(i * Math.PI / 2) }));
const TESSERACT = Array.from({ length: 16 }, (_, i) => [1, 2, 4, 8].map(b => (i & b ? 1 : -1)));
// Opposite corners in turn, so it closes evenly from all round. The last ones are lost first.
const PIECE_ORDER = [0, 15, 3, 12, 5, 10, 6, 9, 1, 14, 2, 13, 4, 11, 7, 8];
const EDGES = [];
for (let i = 0; i < 16; i++) for (const b of [1, 2, 4, 8]) if (!(i & b)) EDGES.push([i, i | b]);

const middle = (bounds) => ({ x: bounds.width / 2, y: bounds.height / 2 });
const mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

function piece(size, pos) {
  const { radius, hp } = TRUTH.rock.sizes[size];
  const n = TRUTH.rock.points;
  const shape = Array.from({ length: n }, (_, i) => {
    const r = radius * (1 + (Math.random() * 2 - 1) * TRUTH.rock.jagged), a = i / n * TAU;
    return { x: Math.cos(a) * r, y: Math.sin(a) * r };
  });
  return { size, radius, hp, shape, pos: { ...pos }, vel: { x: 0, y: 0 }, angle: Math.random() * TAU, spin: between([-1, 1]) * TRUTH.rock.spin, flash: 0 };
}

// The rock the player is turning into, during the swap: a plain round one, growing.
function piecePreview(boss) {
  const { engine, d } = boss._fold0, k = 1 - ease(boss._t / TRUTH.foldTime);
  const n = TRUTH.rock.points, r = TRUTH.rock.sizes.large.radius;
  return { radius: r, flash: 0, angle: 0, pos: { x: engine.x + d.x * k, y: engine.y + d.y * k },
           shape: Array.from({ length: n }, (_, i) => ({ x: Math.cos(i / n * TAU) * r, y: Math.sin(i / n * TAU) * r })) };
}

// Cracks running out from a point, each with a side branch.
function crackFrom(at) {
  const C = TRUTH.crack, lines = [];
  const run = (from, angle, steps) => {
    const line = [{ ...from }];
    for (let i = 0; i < steps; i++) {
      angle += between([-C.bend, C.bend]);
      const p = line.at(-1), len = between(C.step);
      line.push({ x: p.x + Math.cos(angle) * len, y: p.y + Math.sin(angle) * len });
    }
    lines.push(line);
    return line;
  };
  for (let i = 0; i < C.rays; i++) {
    const a = (i + Math.random() * 0.7) / C.rays * TAU;
    const line = run(at, a, C.steps);
    run(line[2], a + (Math.random() < 0.5 ? -1 : 1) * C.branch, 2);
  }
  return lines;
}

// The broken screen: jittered triangles over the whole arena, flying out from `at`.
function shards(at, S) {
  const out = [], pts = [];
  const { width, height } = S.cover;
  for (let r = 0; r <= S.rows; r++) for (let c = 0; c <= S.cols; c++) {
    const inside = (n, max) => (n > 0 && n < max ? (Math.random() - 0.5) * S.jitter : 0);
    pts.push({ x: (c + inside(c, S.cols)) / S.cols * width, y: (r + inside(r, S.rows)) / S.rows * height });
  }
  const i = (r, c) => pts[r * (S.cols + 1) + c];
  for (let r = 0; r < S.rows; r++) for (let c = 0; c < S.cols; c++) {
    for (const tri of [[i(r, c), i(r, c + 1), i(r + 1, c)], [i(r, c + 1), i(r + 1, c + 1), i(r + 1, c)]]) {
      const x = (tri[0].x + tri[1].x + tri[2].x) / 3, y = (tri[0].y + tri[1].y + tri[2].y) / 3;
      const a = Math.atan2(y - at.y, x - at.x), v = between(S.speed);
      out.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, spin: between([-S.spin, S.spin]), age: 0, points: tri.map(p => ({ x: p.x - x, y: p.y - y })) });
    }
  }
  return out;
}
