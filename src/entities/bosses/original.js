import { ORIGINAL, BOSS, SHIP, BULLET, DOPPEL } from '../../config.js';
import { Boss } from '../boss.js';
import { withFinale } from './original-finale.js';
import { Asteroid } from '../asteroid.js';
import { Ship, SHIP_SHAPE, FLAME_SHAPE } from '../ship.js';
import { drawPolygon, wrap } from '../../utils/canvas.js';
import { circlesOverlap, wrappedDelta } from '../../utils/collision.js';

// The Original (L40). The printer stands in the middle of the arena and flies him down a
// cable with the player's own moves, so he is always at the player's position reflected through
// it, facing the opposite way and shooting when they shoot. Any shot aimed to hit him has a twin
// that hits the player, so the way to hurt him is to steer him into a rock. States:
//   mirror   locked to the reflection; a rock knocks him out of it
//   dazed    tumbling, no guns: shoot him now. Out of the mirror his tether is off as well, and
//            the printer sends drones while it reconnects
//   resync   gliding back to the reflection (also while the player's ship is gone or respawning)
//   heal     out of hp: shielded and held by the printer while it heals him and prints copies
//   hunt     after a heal: the printer flies him with a captain's tactics (ORIGINAL.hunt.order).
//            Shooting through the cable drops the signal, and he tumbles
// After the second heal he turns on the printer: original-finale.js has those states.
export class Original extends withFinale(Boss) {
  constructor(x, y, opts) {
    super(x, y, opts);
    this.roster = BOSS.roster.original;
    this.radius = ORIGINAL.radius;
    this.vel    = { x: 0, y: 0 };
    this.spin   = 0;
    this.harmless = true;      // touching him throws the ships apart instead
    this.state  = 'resync';
    this.thrusting = false;
    this.printer = { pos: { x, y }, radius: ORIGINAL.printer.radius, arm: 0 };

    this._t        = 0;        // s in the current state
    this._from     = null;     // where the glide back started: { pos, angle }
    this._hits     = 0;        // rocks he's been flown into
    this._safe     = false;    // the player can't be hurt, so neither can he
    this._coach    = ORIGINAL.coachDelay;
    this._idle     = 0;
    this._idleTold = false;
    this._heals    = 0;        // finished or under way
    this._copy     = null;     // the copy being made: { t }
    this._copiesMade = 0;      // in this heal
    this._reach    = 1;        // how far the tether reaches him, 0-1 (1: attached)
    this._loose    = false;    // it's off him, and he's drifting
    this._launched = 0;        // drones sent out this drift
    this._gun      = ORIGINAL.gun.first;
    this._aim      = null;     // the locked aim line: { angle, t }
    this._said     = new Set(); // lines spoken in this heal
    this.pilot     = null;     // hunt: a Ship flown with the player's own controls
    this._profile  = -1;       // index into ORIGINAL.hunt.order
    this._profileT = 0;        // s it has been loaded
    this._fireTimer = 0;
    this._juke     = 0;        // clock of the sideways dodge
    this._jukeDir  = 1;
    this._ram      = null;     // Chen: { phase, t, angle }
    this._signal   = ORIGINAL.signal.hp;
    this._signalRest = 0;      // s before the cable can be hit again
    this._signalFlash = 0;
    this._dazeTime = 0;
    this._met      = new Set(); // profiles Ensign Dobbs has recognised
    this._lines    = [];       // spoken later: { t, ev }
    this._rockTimer = 0;
    this._rocksLeft = ORIGINAL.rocks.budget;
    this._made     = new Set(); // rocks it sent in
    this._minions  = [];        // its copies and drones still flying
    this._sparks   = 0;
    this._clink    = 0;
    this._time     = 0;
    this._pulses   = [];        // ages of the pulses running down the cable
    this._pulseTimer = 0;
    this._lastAngle  = null;
  }

  get healing() { return this.state === 'heal'; }
  get shielded() { return this.healing || this.state === 'turn' || this.state === 'smash' || this.state === 'adrift'; }

  get profile() { return ORIGINAL.hunt.order[this._profile] ?? null; }
  get cableOpen() { return this.state === 'hunt' && this._signalRest <= 0; }

  armoured() { return this._safe && (this.state === 'mirror' || this.state === 'resync'); }

  // Nothing gets through the printer's shield, not even the dev damage key.
  hit(damage, opts) {
    return this.shielded ? { dead: false, blocked: true } : super.hit(damage, opts);
  }

  overlaps(obj, bounds) {
    return circlesOverlap(obj, { pos: this.pos, radius: this.shielded ? ORIGINAL.heal.shield : this.radius }, bounds);
  }

  _startDying() {
    if (this._heals < ORIGINAL.heal.to.length) this._startHeal();
    else this._farewell();
  }

  update(dt, bounds, ctx = {}) {
    this._time += dt;
    this.printer.pos = { x: bounds.width / 2, y: bounds.height / 2 };
    this.printer.arm += ORIGINAL.printer.armSpeed * dt;
    this._clink = Math.max(0, this._clink - dt);
    super.update(dt, bounds, ctx);
    if (this.dying) this._pulses = [];
  }

  think(dt, bounds, ctx) {
    const { target = null } = ctx;
    this._minions = [...(ctx.doppels ?? []), ...(ctx.drones ?? [])].filter(d => d.owner === this);
    this._ownDrones = (ctx.drones ?? []).filter(d => d.owner === this).length;
    this._bigRocks = (ctx.asteroids ?? []).filter(worthHitting).length;
    this._tetherTick(dt);
    this._t += dt;
    this._safe = !!ctx.shipSafe;
    this._coachTick(dt);
    this._linesTick(dt);
    if (this.inFinale) {
      this._printerTick(bounds, ctx);
      this._gunTick(dt, target, bounds);
      this._finale(dt, bounds, { ...ctx, bounds });
      if (target) this._keepApart(target, bounds);
      return;
    }
    this._printerTick(bounds, ctx);
    this._cableTick(dt, target, ctx.fired);
    this._signalTick(dt, ctx.bullets);
    this._feedRocks(dt, bounds, ctx);
    this._watchIdle(dt, target);
    this._gunTick(dt, target, bounds);

    if (this.healing) this._heal(dt, bounds, ctx);
    else if (this.state === 'dazed') this._tumble(dt);
    else if (this.state === 'hunt') this._hunt(dt, bounds, ctx);
    else if (!target) this._holdStill();
    else if (this.state === 'resync') this._glide(target, bounds);
    else this._mirror(target, bounds, ctx);

    if (target) this._keepApart(target, bounds);
  }

  // --- the mirror ---------------------------------------------------------------

  // The player's place in the mirror: through the printer and out the other side.
  _reflection(ship, bounds) {
    const pos = { x: bounds.width - ship.pos.x, y: bounds.height - ship.pos.y };
    return { pos, angle: ship.angle + Math.PI };
  }

  _mirror(ship, bounds, ctx) {
    const at = this._reflection(ship, bounds);
    this.pos.x = at.pos.x;
    this.pos.y = at.pos.y;
    this.angle = at.angle;
    this.thrusting = ship.thrusting;
    if (ctx.fired) this._shoot();
    if (this._t < ORIGINAL.mirror.grace) return;
    const rock = (ctx.asteroids ?? []).find(a => !a.dying && !a.regrowing && circlesOverlap(a, this, bounds));
    if (rock) this._crash(rock, bounds);
  }

  // Same speed as the player's shot, so the twins meet halfway.
  _shoot() {
    const nose = { x: this.pos.x + Math.cos(this.angle) * SHIP.size, y: this.pos.y + Math.sin(this.angle) * SHIP.size };
    this.fire(this.angle, { from: nose, speed: BULLET.speed, color: ORIGINAL.mirror.shotColor });
    this._shots.at(-1).mirrored = true;
  }

  _holdStill() {
    this._enter('resync');
    this._from = null;
    this.thrusting = false;
  }

  _glide(ship, bounds) {
    this._from ??= { pos: { ...this.pos }, angle: this.angle, t: this._t };
    const p = Math.min(1, (this._t - this._from.t) / ORIGINAL.mirror.resyncTime);
    const e = p * p * (3 - 2 * p);
    const to = this._reflection(ship, bounds);
    const d  = wrappedDelta(this._from.pos, to.pos, bounds);
    this.pos.x = this._from.pos.x + d.x * e;
    this.pos.y = this._from.pos.y + d.y * e;
    wrap(this.pos, bounds);
    this.angle = this._from.angle + turnTo(this._from.angle, to.angle) * e;
    this.thrusting = false;
    if (p >= 1) this._enter('mirror');
  }

  _enter(state) {
    if (this.state === state) return;
    this.state = state;
    this._t = 0;
    this._from = null;
    this._ram = null;
    this.harmless = state !== 'hunt'; // hunting, he'll ram
  }

  // --- flown into a rock ----------------------------------------------------------

  _crash(rock, bounds) {
    const D = ORIGINAL.daze;
    const away = wrappedDelta(rock.pos, this.pos, bounds);
    const len  = Math.hypot(away.x, away.y) || 1;
    this.vel  = { x: away.x / len * D.speed, y: away.y / len * D.speed };
    const mirrored = this._heals === 0;
    this._daze(mirrored ? D.time : D.huntTime);
    if (mirrored) this._loseTether();
    this.emit({ type: 'breakAsteroid', rock });
    this.emit({ type: 'sparks', at: { ...this.pos }, count: 24 });
    this.emit({ type: 'sfx', name: 'sparks' });

    const R = this.roster;
    this._hits++;
    const share = (D.rockDamage[rock.size] ?? 0) * (mirrored ? 1 : D.huntShare);
    this.hit(Math.ceil(this.maxHp * share), { force: true });
    if (this.dying || this.healing) return;
    if (this._hits === 1) {
      this.emit({ type: 'taunt', text: R.firstHit });
      this._lines.push({ t: BOSS.banner.messageDuration - 1, ev: { prefix: R.printerPrefix, text: R.tetherOff } });
    }
    else if (R.printer[this._hits - 2]) this.emit({ type: 'taunt', prefix: R.printerPrefix, text: R.printer[this._hits - 2] });
  }

  _daze(time) {
    this.spin = ORIGINAL.daze.spin * (Math.random() < 0.5 ? -1 : 1);
    this.thrusting = false;
    this._sparks = 0;
    this._pulses = [];
    this._dazeTime = time;
    this._enter('dazed');
  }

  _loseTether() {
    this._loose = true;
    this._launched = 0;
    this.playTrack(this.roster.looseMusic);
    this.emit({ type: 'sfx', name: 'tetherSnap' });
  }

  // Off him, the tether springs back and hangs; it reaches him again as the drift ends (or at once,
  // when he's out of hp and the printer wants him back).
  _tetherTick(dt) {
    const T = ORIGINAL.tether;
    if (this._torn) { this._reach = Math.max(0, this._reach - dt / T.recoil); return; }
    if (this.state !== 'dazed') this._loose = false;
    if (!this._loose) { this._reach = Math.min(1, this._reach + dt / T.snatch); return; }
    const left = this._dazeTime - this._t;
    this._reach = left < T.reconnect ? Math.max(0, 1 - left / T.reconnect)
                                     : Math.max(0, this._reach - dt / T.recoil);
    this._launchDrones();
  }

  _launchDrones() {
    const D = ORIGINAL.drones;
    if (this._launched >= D.count || this._t < D.first + this._launched * D.every) return;
    this._launched++;
    this._throwRock();
    if (this._ownDrones >= D.max) return;
    const a = this._launchAngle();
    const at = this._muzzle(a);
    this.emit({ type: 'spawnHostile', kind: 'drone', at, entry: { owner: this } });
    this.emit({ type: 'sparks', at: { ...at }, count: 10, angle: a, spread: 0.6, color: ORIGINAL.printer.color });
    this.emit({ type: 'sfx', name: 'vent' });
  }

  // Out of the middle of the printer, so there's a moment to see it coming.
  _throwRock() {
    const R = ORIGINAL.drones.rock;
    if (this._bigRocks >= R.maxRocks) return;
    const rock = new Asteroid(this.printer.pos.x, this.printer.pos.y, R.sizes[(this._launched - 1) % R.sizes.length]);
    const a = this._launchAngle() + Math.PI;
    const cruise = Math.hypot(rock.vel.x, rock.vel.y);
    rock.vel = { x: Math.cos(a) * R.speed, y: Math.sin(a) * R.speed };
    rock.cruise = cruise; // thrown fast, then it settles to its usual pace
    this._made.add(rock);
    this.emit({ type: 'spawnAsteroid', rock, warp: true });
  }

  // Three ways round, so they come from different sides.
  _launchAngle() {
    const c = this.printer.pos;
    return Math.atan2(this.pos.y - c.y, this.pos.x - c.x) + this._launched * Math.PI * 2 / ORIGINAL.drones.count;
  }

  _tumble(dt) {
    const D = ORIGINAL.daze;
    const keep = Math.pow(D.drag, dt);
    this.vel.x *= keep;
    this.vel.y *= keep;
    this._sparks -= dt;
    if (this._sparks <= 0) {
      this._sparks += D.sparkEvery;
      this.emit({ type: 'sparks', at: { ...this.pos }, count: 3 });
    }
    if (this._t < this._dazeTime) return;
    this.spin = 0;
    if (this._heals > 0) this._takeOff();
    else {
      this.vel = { x: 0, y: 0 };
      this._enter('resync');
      this.playTrack(this.roster.music);
    }
  }

  // --- not allowed to die -----------------------------------------------------------

  _startHeal() {
    this._heals++;
    this._enter('heal');
    this.playTrack(this.roster.healMusic);
    this.hp   = 0;
    this.vel  = { x: 0, y: 0 };
    this.spin = 0;
    this.thrusting = false;
    this._aim    = null;
    this._pulses = [];
    this._said.clear();
    this._copy   = null;
    this._copiesMade = 0;
    this._lines  = [];
    this.emit({ type: 'sfx', name: 'shieldUp' });
    this.emit({ type: 'sparks', at: { ...this.pos }, count: 30, color: ORIGINAL.heal.shieldColor });
    this.emit({ type: 'taunt', prefix: this.roster.printerPrefix, text: this.roster.healStart[this._heals - 1] });
  }

  _heal(dt, bounds, { target }) {
    const H = ORIGINAL.heal, R = this.roster, n = this._heals - 1;
    const c = this.printer.pos;
    // Reeled in along the cable, then held there.
    if (!this._from) {
      const out = Math.atan2(this.pos.y - c.y, this.pos.x - c.x);
      this._from = { pos: { ...this.pos }, to: { x: Math.cos(out) * H.dist, y: Math.sin(out) * H.dist }, angle: this.angle, out };
    }
    const F = this._from;
    const p = Math.min(1, this._t / H.reelTime);
    const e = p * p * (3 - 2 * p);
    this.pos.x = F.pos.x + (c.x + F.to.x - F.pos.x) * e;
    this.pos.y = F.pos.y + (c.y + F.to.y - F.pos.y) * e;
    // The second time he fights it: nose out, engine lit, going nowhere.
    if (n > 0) {
      this.angle = F.angle + turnTo(F.angle, F.out) * e;
      this.thrusting = true;
    }

    const once = (key, at, ev) => {
      if (this._t < at || this._said.has(key)) return;
      this._said.add(key);
      this.emit({ type: 'taunt', ...ev });
    };
    if (n === 0) once('coach', H.coach, { prefix: R.coachPrefix, text: R.healCoach });
    once('line', n === 0 ? H.line + 1 : H.line, { text: R.healLine[n] });

    const healed = Math.min(1, Math.max(0, this._t - H.reelTime) / H.time);
    this.hp = this.maxHp * H.to[n] * healed;

    this._copyTick(dt, bounds, target);
    if (healed < 1) return;

    this.thrusting = false;
    if (n === 0) this.emit({ type: 'sfx', name: 'shieldDown' });
    if (n === 0) this._takeOff({ quiet: true });
    else this._startTurn();
    if (n === 0) this._lines.push({ t: ORIGINAL.signal.tip, ev: { prefix: R.coachPrefix, text: R.signalTip } });
    this._gun = ORIGINAL.gun.first;
    this._rocksLeft = ORIGINAL.rocks.budget;
    this.emit({ type: 'taunt', prefix: R.printerPrefix, text: R.healEnd[n] });
  }

  // --- the hunt -------------------------------------------------------------------

  // Out of a heal or a tumble, with the next captain loaded.
  _takeOff({ quiet = false } = {}) {
    this._enter('hunt');
    this.playTrack(this.roster.huntMusic);
    this.pilot = new Ship(this.pos.x, this.pos.y);
    this.pilot.vel   = { ...this.vel };
    this.pilot.angle = this.angle;
    this.vel = { x: 0, y: 0 };
    this._signal     = ORIGINAL.signal.hp;
    this._signalRest = quiet ? 0 : ORIGINAL.signal.rest;
    this._loadProfile(quiet);
  }

  _loadProfile(quiet = false) {
    const H = ORIGINAL.hunt, R = this.roster;
    this._profile  = (this._profile + 1) % H.order.length;
    this._profileT = 0;
    this._fireTimer = 0;
    this._ram = null;
    const lines = R.profiles[this.profile];
    if (quiet) return;
    this.emit({ type: 'taunt', prefix: R.printerPrefix, text: lines.printer });
    if (!lines.dobbs || this._met.has(this.profile)) return;
    this._met.add(this.profile);
    this._lines.push({ t: H.line, ev: { prefix: R.coachPrefix, text: lines.dobbs } });
  }

  _hunt(dt, bounds, ctx) {
    const { target = null, asteroids = [], thrustAccel = SHIP.thrustAccel, cooldown = 0.25 } = ctx;
    const H = ORIGINAL.hunt, ship = this.pilot;
    this._profileT += dt;
    this._fireTimer += dt;
    if (this._profileT >= H.profileTime && this._ram?.phase !== 'dash') this._loadProfile();

    if (!target) {
      this._ram = null;
      ship.update(dt, {}, bounds, thrustAccel);
    } else if (this.profile === 'chen') {
      this._flyChen(dt, bounds, target, thrustAccel);
    } else {
      const to   = wrappedDelta(ship.pos, target.pos, bounds);
      const dist = Math.hypot(to.x, to.y);
      const rock = this._rockNear(asteroids, bounds);
      if (this.profile === 'number') this._flyNumber(dt, bounds, target, to, dist, rock, thrustAccel, cooldown);
      else this._flyLopez(dt, bounds, to, dist, rock, thrustAccel, cooldown);
    }
    this.pos.x = ship.pos.x;
    this.pos.y = ship.pos.y;
    this.angle = ship.angle;
    this.thrusting = !!ship.thrusting;

    if (this._t < H.grace) return;
    const rock = asteroids.find(a => !a.dying && !a.regrowing && circlesOverlap(a, this, bounds));
    if (rock) this._crash(rock, bounds);
  }

  // Steer with the player's controls: turn towards heading, and thrust once facing it.
  _steer(dt, bounds, heading, go, accel) {
    const turn = turnTo(this.pilot.angle, heading);
    const slack = SHIP.rotationSpeed * dt;
    this.pilot.update(dt, {
      left:   turn < -slack,
      right:  turn > slack,
      thrust: go && Math.abs(turn) < ORIGINAL.hunt.thrustCone,
    }, bounds, accel);
  }

  // The way out from the nearest rock within reach (or the printer), or null.
  _rockNear(asteroids, bounds) {
    let best = null, gap = ORIGINAL.hunt.avoid;
    for (const a of asteroids) {
      const d = wrappedDelta(a.pos, this.pos, bounds);
      const g = Math.hypot(d.x, d.y) - a.radius - this.radius;
      if (g < gap) { gap = g; best = Math.atan2(d.y, d.x); }
    }
    if (best !== null) return best;
    const d = wrappedDelta(this.printer.pos, this.pos, bounds);
    return Math.hypot(d.x, d.y) < this.printer.radius + ORIGINAL.hunt.clearPrinter ? Math.atan2(d.y, d.x) : null;
  }

  _flyNumber(dt, bounds, target, to, dist, rock, accel, cooldown) {
    const N = ORIGINAL.hunt.number;
    const t = dist / ORIGINAL.hunt.shotSpeed;
    const aim = Math.atan2(to.y + target.vel.y * t, to.x + target.vel.x * t);
    this._juke += dt;
    if (this._juke >= N.jukeEvery + N.jukeTime) { this._juke = 0; this._jukeDir *= -1; }
    const juking = this._juke >= N.jukeEvery;
    if (rock !== null) this._steer(dt, bounds, rock, true, accel);
    else if (dist < N.close) this._steer(dt, bounds, aim + Math.PI + this._jukeDir * Math.PI / 4, true, accel);
    else if (juking) this._steer(dt, bounds, aim + this._jukeDir * Math.PI / 2, true, accel);
    else this._steer(dt, bounds, aim, dist > N.standoff, accel);

    if (dist > N.fireRange || this._fireTimer < cooldown * N.cooldown) return;
    if (Math.abs(turnTo(this.pilot.angle, aim)) > N.fireCone) return;
    this._fireTimer = 0;
    this._huntShot(this.pilot.angle + (Math.random() * 2 - 1) * N.aimError);
  }

  _flyLopez(dt, bounds, to, dist, rock, accel, cooldown) {
    const L = ORIGINAL.hunt.lopez;
    // Round the ship, bending in when too far out and away when too close.
    const bend = Math.max(-1.2, Math.min(1.2, (dist - L.radius) * L.pull));
    const heading = Math.atan2(to.y, to.x) - this._jukeDir * (Math.PI / 2 - bend);
    this._steer(dt, bounds, rock ?? heading, true, accel);
    if (this._fireTimer < cooldown * L.cooldown) return;
    this._fireTimer = 0;
    for (const side of [-1, 1]) this._huntShot(this.pilot.angle + side * Math.PI / 2);
  }

  _flyChen(dt, bounds, target, accel) {
    const C = ORIGINAL.hunt.chen, ship = this.pilot;
    this._ram ??= { phase: 'aim', t: 0, angle: ship.angle };
    const R = this._ram;
    R.t += dt;
    if (R.phase === 'aim' || R.phase === 'lock') {
      if (R.phase === 'aim') {
        const to = wrappedDelta(ship.pos, target.pos, bounds);
        R.angle = Math.atan2(to.y, to.x);
        this._steer(dt, bounds, R.angle, false, accel);
        if (R.t < C.aim) return;
        this._ram = { phase: 'lock', t: 0, angle: R.angle };
        this.emit({ type: 'sfx', name: 'screech' });
        return;
      }
      this._steer(dt, bounds, R.angle, false, accel);
      if (R.t >= C.lock) this._ram = { phase: 'dash', t: 0, angle: R.angle };
      return;
    }
    if (R.phase === 'dash') {
      ship.angle = R.angle;
      ship.thrusting = true;
      ship.pos.x += Math.cos(R.angle) * C.speed * dt;
      ship.pos.y += Math.sin(R.angle) * C.speed * dt;
      wrap(ship.pos, bounds);
      if (R.t < C.dash) return;
      ship.vel = { x: Math.cos(R.angle) * SHIP.maxSpeed, y: Math.sin(R.angle) * SHIP.maxSpeed };
      this._ram = { phase: 'rest', t: 0, angle: R.angle };
      return;
    }
    ship.update(dt, {}, bounds, accel);
    if (R.t >= C.rest) this._ram = null;
  }

  _huntShot(angle) {
    const from = { x: this.pos.x + Math.cos(angle) * SHIP.size, y: this.pos.y + Math.sin(angle) * SHIP.size };
    this.fire(angle, { from, speed: ORIGINAL.hunt.shotSpeed, color: ORIGINAL.mirror.shotColor });
  }

  // --- the signal -------------------------------------------------------------------

  _signalTick(dt, bullets = []) {
    const S = ORIGINAL.signal;
    this._signalFlash = Math.max(0, this._signalFlash - dt);
    if (this.state !== 'hunt') return;
    this._signalRest = Math.max(0, this._signalRest - dt);
    if (!this.cableOpen) return;
    for (const b of bullets) {
      if (b.dead || b.bite || !this._onCable(b.pos)) continue;
      b.dead = true;
      this._signal -= b.damage ?? 1;
      this._signalFlash = S.flash;
      this.emit({ type: 'sparks', at: { ...b.pos }, count: 5, color: S.color });
      this.emit({ type: 'sfx', name: 'hit' });
      if (this._signal > 0) continue;
      this.vel = { ...this.pilot.vel };
      this._daze(S.daze);
      this.emit({ type: 'sparks', at: { ...b.pos }, count: 24, color: S.color });
      this.emit({ type: 'sfx', name: 'tetherSnap' });
      this._lines = [];
      this.emit({ type: 'taunt', prefix: this.roster.printerPrefix, text: this.roster.signalLost });
      return;
    }
  }

  _onCable(p) {
    const S = ORIGINAL.signal, steps = 16;
    let a = this._cablePoint(0);
    for (let i = 1; i <= steps; i++) {
      const b = this._cablePoint(i / steps * S.clearEnd);
      const dx = b.x - a.x, dy = b.y - a.y;
      const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(p.x - a.x - dx * u, p.y - a.y - dy * u) < S.reach) return true;
      a = b;
    }
    return false;
  }

  // The low point the cable hangs through (a curve's control point), and a point t (0-1) along it.
  _cableMid() {
    const C = ORIGINAL.cable, T = ORIGINAL.tether, c = this.printer.pos, end = this._cableEnd();
    const whip = Math.sin(this._time * T.whipRate) * T.whip * (1 - this._reach);
    return {
      x: (c.x + end.x) / 2 + Math.sin(this._time * C.swayRate) * C.sag * 0.5 + whip,
      y: (c.y + end.y) / 2 + C.sag * this._reach + whip,
    };
  }

  // Where the cable ends: at him, or on its way back to him.
  _cableEnd() {
    if (this._reach >= 1) return this.pos;
    const T = ORIGINAL.tether, c = this.printer.pos;
    const dx = this.pos.x - c.x, dy = this.pos.y - c.y, len = Math.hypot(dx, dy) || 1;
    const rest = Math.min(len, this.printer.radius + T.loose);
    const at = rest + (len - rest) * this._reach;
    const lash = Math.cos(this._time * T.whipRate) * T.whip * (1 - this._reach);
    return { x: c.x + dx / len * at - dy / len * lash, y: c.y + dy / len * at + dx / len * lash };
  }

  _cablePoint(t) {
    const u = 1 - t, c = this.printer.pos, m = this._cableMid(), e = this._cableEnd();
    return { x: u * u * c.x + 2 * u * t * m.x + t * t * e.x,
             y: u * u * c.y + 2 * u * t * m.y + t * t * e.y };
  }

  _linesTick(dt) {
    for (const l of this._lines) l.t -= dt;
    for (const l of this._lines.filter(l => l.t <= 0)) this.emit({ type: 'taunt', ...l.ev });
    this._lines = this._lines.filter(l => l.t > 0);
  }

  // Scan him, send the pattern down the cable, print it, throw it out.
  _copyTick(dt, bounds, target) {
    const C = ORIGINAL.clones;
    if (!this._copy) {
      const due = ORIGINAL.heal.reelTime + C.first + this._copiesMade * C.every;
      if (this._copiesMade >= C.count || this._t < due) return;
      this._copiesMade++;
      this._copy = { t: 0 };
      this.emit({ type: 'sfx', name: 'beamCharge' });
    }
    this._copy.t += dt;
    if (this._copy.t < C.scan + C.travel + C.print) return;
    this._copy = null;
    this._printClone(bounds, target);
  }

  // How far the copy being made has got: { scan, travel, print }, one of them 0-1, the rest null.
  get copyStage() {
    if (!this._copy) return null;
    const C = ORIGINAL.clones, t = this._copy.t;
    const stage = (from, time) => (t >= from && t < from + time ? (t - from) / time : null);
    return { scan: stage(0, C.scan), travel: stage(C.scan, C.travel), print: stage(C.scan + C.travel, C.print) };
  }

  // Out on the player's side, where they'll see it.
  _printClone(bounds, target) {
    const C = ORIGINAL.clones;
    const to = target ? wrappedDelta(this.printer.pos, target.pos, bounds) : { x: 0, y: -1 };
    const a = Math.atan2(to.y, to.x);
    const r = this.printer.radius + C.offset;
    const at = { x: this.printer.pos.x + Math.cos(a) * r, y: this.printer.pos.y + Math.sin(a) * r };
    wrap(at, bounds);
    this.emit({ type: 'spawnHostile', kind: 'doppel', at, entry: {
      owner: this, hp: C.hp, learnTime: C.learnTime,
      minCoins: 0, maxCoins: 0, minPlatinum: 0, maxPlatinum: 0, minDilithium: 0, maxDilithium: 0,
    } });
    this.emit({ type: 'sparks', at: { ...at }, count: 16, color: DOPPEL.color });
    this.emit({ type: 'sfx', name: 'warpIn' });
  }

  // --- the printer ----------------------------------------------------------------

  // Shots stop at it, and his and the player's wipe each other out where they meet.
  _printerTick(bounds, { bullets = [], enemyBullets = [] }) {
    if (this.printer.dead) return;
    const mine = enemyBullets.filter(b => b.mirrored && !b.dead);
    for (const b of enemyBullets) if (!b.fromPrinter && circlesOverlap(b, this.printer, bounds)) b.dead = true;
    for (const b of bullets) {
      if (b.dead || b.bite) continue;
      if (circlesOverlap(b, this.printer, bounds)) {
        b.dead = true;
        if (this._clink > 0) continue;
        this._clink = ORIGINAL.printer.clinkGap;
        this.emit({ type: 'sparks', at: { ...b.pos }, count: 3, color: ORIGINAL.printer.color });
        this.emit({ type: 'sfx', name: 'bounce' });
        continue;
      }
      const twin = mine.find(m => {
        if (m.dead) return false;
        const d = wrappedDelta(b.pos, m.pos, bounds);
        return Math.hypot(d.x, d.y) < ORIGINAL.mirror.cancel;
      });
      if (!twin) continue;
      b.dead = twin.dead = true;
      this.emit({ type: 'sparks', at: { ...b.pos }, count: 6 });
    }
  }

  // The ship bounces off the printer, and off him: reflected through the middle, the two also
  // meet at the edges of the world.
  _keepApart(ship, bounds) {
    const push = (from, range, speed) => {
      const d = wrappedDelta(from, ship.pos, bounds);
      let dist = Math.hypot(d.x, d.y);
      if (dist >= range) return false;
      if (dist < 1e-6) { d.x = 0; d.y = 1; dist = 1; }
      const nx = d.x / dist, ny = d.y / dist;
      const along = ship.vel.x * nx + ship.vel.y * ny;
      if (along >= speed) return false; // already on its way out
      ship.vel.x += (speed - along) * nx;
      ship.vel.y += (speed - along) * ny;
      return true;
    };
    const P = ORIGINAL.printer, M = ORIGINAL.mirror;
    if ((!this.printer.dead && push(this.printer.pos, P.radius + ship.radius, P.bounce)) ||
        (this.state === 'mirror' && push(this.pos, M.shoveRange, M.shove)) ||
        (this.shielded && push(this.pos, ORIGINAL.heal.shield + ship.radius, ORIGINAL.heal.shove))) {
      this.emit({ type: 'sfx', name: 'bounce' });
    }
  }

  _feedRocks(dt, bounds, { target, asteroids = [] }) {
    const F = ORIGINAL.rocks;
    this._rockTimer -= dt;
    if (this._rockTimer > 0 || this._rocksLeft <= 0) return;
    if (asteroids.filter(worthHitting).length >= F.floor) return;
    const clear = (p) => [this.pos, target?.pos].every(q => {
      if (!q) return true;
      const d = wrappedDelta(p, q, bounds);
      return Math.hypot(d.x, d.y) > F.clear;
    });
    for (let i = 0; i < 20; i++) {
      const side = Math.random() < 0.5;
      const p = side ? { x: 0, y: Math.random() * bounds.height } : { x: Math.random() * bounds.width, y: 0 };
      if (!clear(p)) continue;
      const rock = new Asteroid(p.x, p.y, F.sizes[(F.budget - this._rocksLeft) % F.sizes.length]);
      this._made.add(rock);
      this._rocksLeft--;
      this._rockTimer = F.interval;
      this.emit({ type: 'spawnAsteroid', rock, warp: true });
      return;
    }
  }

  // It needs data. A ship that gives it none gets shot at more.
  _watchIdle(dt, ship) {
    const I = ORIGINAL.idle;
    if (!ship || this.state !== 'mirror' || Math.hypot(ship.vel.x, ship.vel.y) > I.speed) { this._idle = 0; return; }
    this._idle += dt;
    if (this._idle < I.time || this._idleTold) return;
    this._idleTold = true;
    this.emit({ type: 'taunt', prefix: this.roster.printerPrefix, text: this.roster.idle });
  }

  // It leaves the shooting to the copies while it heals him.
  _gunTick(dt, ship, bounds) {
    const G = ORIGINAL.gun, life = this._heals;
    if (this.healing || this._loose || (this.inFinale && !(this.state === 'turn' && this._torn))) return; // the drones and copies do the work
    if (this._aim) {
      this._aim.t += dt;
      if (this._aim.t < G.warn) return;
      const n = G.shots[life];
      for (let i = 0; i < n; i++) {
        const a = this._aim.angle + (i - (n - 1) / 2) * G.spread;
        this.fire(a, { from: this._muzzle(a), speed: G.speed, color: G.color });
        this._shots.at(-1).fromPrinter = true;
      }
      this._aim = null;
      this._gun = G.interval[life];
      return;
    }
    if (!ship) return;
    this._gun -= dt * (this._idle >= ORIGINAL.idle.time ? ORIGINAL.idle.rate : 1);
    if (this._gun > 0) return;
    const d = wrappedDelta(this.printer.pos, ship.pos, bounds);
    this._aim = { angle: Math.atan2(d.y, d.x), t: 0 };
    this.emit({ type: 'sfx', name: 'beamCharge' });
  }

  _muzzle(a) {
    const { pos, radius } = this.printer;
    return { x: pos.x + Math.cos(a) * radius, y: pos.y + Math.sin(a) * radius };
  }

  _coachTick(dt) {
    if (this._coach <= 0) return;
    this._coach -= dt;
    if (this._coach <= 0) this.emit({ type: 'taunt', prefix: this.roster.coachPrefix, text: this.roster.coach });
  }

  // --- the cable ------------------------------------------------------------------

  // A pulse for every bit of the player's flying that goes down it.
  _cableTick(dt, ship, fired) {
    const C = ORIGINAL.cable;
    this._pulses = this._pulses.map(t => t + dt / C.pulseTime).filter(t => t < 1);
    this._pulseTimer = Math.max(0, this._pulseTimer - dt);
    const turning = ship && this._lastAngle !== null && ship.angle !== this._lastAngle;
    this._lastAngle = ship ? ship.angle : null;
    if ((this.healing || this.state === 'hunt') && this._pulseTimer <= 0) {
      this._pulseTimer = ORIGINAL.heal.pulseEvery;
      this._pulses.push(0);
    }
    if (!ship || this.state !== 'mirror' || this._pulseTimer > 0) return;
    if (!turning && !ship.thrusting && !fired) return;
    this._pulseTimer = C.pulseEvery;
    this._pulses.push(0);
  }

  drawBackdrop(ctx) {
    if (this.printer.dead) return;
    const P = ORIGINAL.printer, C = ORIGINAL.cable;
    const { pos, radius, arm } = this.printer;
    ctx.save();
    ctx.globalAlpha = 1 - this.warpTimer / BOSS.warpInDuration;

    if (!this.dying) {
      const mid = this._cableMid(), end = this._cableEnd();
      if (this.healing) {
        ctx.save();
        ctx.strokeStyle = ORIGINAL.heal.shieldColor;
        ctx.lineWidth = ORIGINAL.heal.beamWidth;
        ctx.globalAlpha *= 0.3 + 0.1 * Math.sin(this._time * 9);
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
        ctx.quadraticCurveTo(mid.x, mid.y, end.x, end.y);
        ctx.stroke();
        ctx.restore();
      }
      ctx.strokeStyle = C.color;
      if (this.cableOpen) { // worth shooting
        const S = ORIGINAL.signal;
        ctx.strokeStyle = this._signalFlash > 0 ? BOSS.hitFlashColor : this._signal <= S.hp / 2 ? S.hurtColor : S.color;
      }
      if (this.state === 'dazed' && !this._loose) ctx.setLineDash([3, 6]); // the signal is lost
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      ctx.quadraticCurveTo(mid.x, mid.y, end.x, end.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const pulse = (t, color) => {
        const p = this._cablePoint(t);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, C.pulseSize, 0, Math.PI * 2);
        ctx.fill();
      };
      for (const t of this._pulses) {
        pulse(t, C.pulseColor);
      }
    }

    if (!this.dying && this._reach < 1) { // the plug on the loose end
      const e = this._cableEnd();
      ctx.save();
      ctx.strokeStyle = C.pulseColor;
      ctx.beginPath();
      ctx.arc(e.x, e.y, ORIGINAL.tether.tip, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const travel = this.copyStage?.travel ?? null;
    if (travel !== null) { // his pattern, on its way to the printer
      const p = this._cablePoint(1 - travel);
      ctx.save();
      ctx.strokeStyle = this.color;
      drawPolygon(ctx, SHIP_SHAPE, { x: p.x, y: p.y, angle: this.angle });
      ctx.restore();
    }

    if (this._ram?.phase === 'aim' || this._ram?.phase === 'lock') {
      const L = ORIGINAL.hunt.chen.lineLength, a = this._ram.angle;
      ctx.save();
      ctx.strokeStyle = this.color;
      if (this._ram.phase === 'aim') { ctx.globalAlpha *= 0.5; ctx.setLineDash([4, 8]); }
      ctx.beginPath();
      ctx.moveTo(this.pos.x, this.pos.y);
      ctx.lineTo(this.pos.x + Math.cos(a) * L, this.pos.y + Math.sin(a) * L);
      ctx.stroke();
      ctx.restore();
    }

    if (this._aim) {
      const G = ORIGINAL.gun, a = this._aim.angle, from = this._muzzle(a);
      ctx.save();
      ctx.strokeStyle = G.color;
      ctx.globalAlpha *= 0.3 + 0.7 * this._aim.t / G.warn;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(from.x + Math.cos(a) * G.lineLength, from.y + Math.sin(a) * G.lineLength);
      ctx.stroke();
      ctx.restore();
    }

    // The machine: an octagon, a print bed with a ship outline on it, and a scanning arm.
    ctx.translate(pos.x, pos.y);
    ctx.fillStyle = '#000';
    ctx.strokeStyle = P.color;
    for (const scale of [1, 0.72]) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i + 0.5) / 8 * Math.PI * 2;
        ctx.lineTo(Math.cos(a) * radius * scale, Math.sin(a) * radius * scale);
      }
      ctx.closePath();
      if (scale === 1) ctx.fill();
      ctx.stroke();
    }
    ctx.strokeStyle = P.armColor;
    this._drawCracks(ctx);
    ctx.strokeStyle = P.armColor;
    const print = this.copyStage?.print ?? null;
    if (print !== null) this._drawPrint(ctx, print);
    else drawPolygon(ctx, SHIP_SHAPE, { x: 0, y: 0, angle: -Math.PI / 2 });
    ctx.beginPath();
    ctx.moveTo(-Math.cos(arm) * radius * 0.72, -Math.sin(arm) * radius * 0.72);
    ctx.lineTo(Math.cos(arm) * radius * 0.72, Math.sin(arm) * radius * 0.72);
    ctx.stroke();
    ctx.restore();
  }

  // The copy's outline, drawn a line at a time (the printer is at the origin).
  _drawPrint(ctx, t) {
    const S = ORIGINAL.clones.bedScale;
    const pts = [...SHIP_SHAPE, SHIP_SHAPE[0]].map(p => ({ x: p.y * S, y: -p.x * S })); // nose up
    const far = t * SHIP_SHAPE.length;
    ctx.save();
    ctx.strokeStyle = DOPPEL.color;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    let head = pts[0];
    for (let i = 0; i < far; i++) {
      const k = Math.min(1, far - i), a = pts[i], b = pts[i + 1];
      head = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      ctx.lineTo(head.x, head.y);
    }
    ctx.stroke();
    ctx.fillStyle = ORIGINAL.clones.scanColor; // the print head
    ctx.beginPath();
    ctx.arc(head.x, head.y, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // --- him ------------------------------------------------------------------------

  drawBody(ctx, x, y) {
    if (this.state === 'last') {
      this._drawLastLight(ctx, x, y);
      ctx.globalAlpha *= this.lastLight; // Boss.draw restores it
    }
    if (this.shielded) {
      const H = ORIGINAL.heal;
      ctx.save();
      ctx.strokeStyle = H.shieldColor;
      ctx.beginPath();
      ctx.arc(x, y, H.shield, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha *= 0.5;
      ctx.beginPath();
      ctx.arc(x, y, H.shield - 5, this._time * 2, this._time * 2 + Math.PI * 1.3);
      ctx.stroke();
      const scan = this.copyStage?.scan ?? null;
      if (scan !== null) { // a bright line crosses him, there and back
        const off = Math.cos(scan * Math.PI * 2) * H.shield * 0.9;
        const half = Math.sqrt(H.shield ** 2 - off ** 2);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = ORIGINAL.clones.scanColor;
        ctx.beginPath();
        ctx.moveTo(x - half, y + off);
        ctx.lineTo(x + half, y + off);
        ctx.stroke();
      }
      ctx.restore();
      if (this._heals > 1 && (this.healing || this.tearing)) {
        x += (Math.random() * 2 - 1) * H.strain;
        y += (Math.random() * 2 - 1) * H.strain;
      }
    }
    const tf = { x, y, angle: this.angle };
    if (this.thrusting && Math.random() > 0.3) {
      ctx.save();
      ctx.strokeStyle = SHIP.flameColor;
      drawPolygon(ctx, FLAME_SHAPE, tf);
      ctx.restore();
    }
    drawPolygon(ctx, SHIP_SHAPE, tf);
    drawPolygon(ctx, SHIP_SHAPE, { ...tf, scale: ORIGINAL.innerScale });
  }

  outline() {
    const cos = Math.cos(this.angle), sin = Math.sin(this.angle);
    const pts = SHIP_SHAPE.map(({ x, y }) => ({ x: cos * x - sin * y, y: sin * x + cos * y }));
    return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
  }
}

// A rock big enough to be worth flying him into.
function worthHitting(rock) { return rock.size !== 'small' && rock.size !== 'tiny'; }

// Signed shortest turn from angle a to b, in [-π, π].
function turnTo(a, b) {
  const d = (b - a) % (Math.PI * 2);
  if (d >  Math.PI) return d - Math.PI * 2;
  if (d < -Math.PI) return d + Math.PI * 2;
  return d;
}
