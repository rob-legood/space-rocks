import { isNightmare } from '../../difficulty.js';
import { BOSS, DREADNOUGHT as D } from '../../config.js';
import { Boss, BossPart } from '../boss.js';
import { DreadnoughtHull, inWall, escapeProgress, escapePoint, escapeStretch } from './dreadnought-hull.js';

// L45: the Architect. A ship too big to kill: the player flies in
// through the bow, fights through to the reactor, the only thing on it that can be hurt, and has
// to get out again. The boss itself is that reactor (pos, hp, the HP bar); the ship around it is
// `hull`, which the game takes over with an 'enterHull' event (src/hull.js). Acts:
//   arrive  the bow slides in and fills the screen
//   inside  throat → hangar (shoot both locks) → trams → presses → lasers → barracks (kill everyone)
//   core    the reactor door shuts. Four couplings shield the core; then the core itself
//   escape  it has blown a hole in the far wall, which sucks the ship over to it. The fire comes after the ship down a new way out
//   blow    clear of it: the camera pulls out, and the ship goes up
// The crew are ordinary enemies whose `owner` is a squad here, so the game leaves them to _flyGuards.
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Dreadnought extends Boss {
  constructor(x, y, opts = {}) {
    super(x, y, { ...opts, size: D.core.radius, speed: 0 });
    this.spin = 0;
    this.warpTimer = 0;
    this.lines = BOSS.roster[this.name] ?? {};
    this.hull = new DreadnoughtHull();
    this.act  = 'arrive';
    this.actT = 0;
    this._clock = 0;
    this._entered = false;
    this._over = false;
    this._said = new Set();  // lines already spoken
    this._dronesT = 0;
    this._bombT = 0;
    this._squads = D.squads.map(q => ({ ...q, commanding: true, wave: -1, landT: 0, done: false })); // wave: the one that's out
    this._reactorSquad = { id: 'reactor', commanding: true, timer: D.reactorGuards.every / 2, next: 0 };
    this._ringT = D.core.ringEvery;
    this._beamT = 0;       // s the core has been open: its beams warm up first
    this._beamA = 0;
    for (const [kind, list] of [['lock', D.locks], ['coupling', D.couplings], ['turret', D.turrets]]) {
      for (const [px, py, face] of list) this.parts.push(new HullPart(this, kind, px, py, face * Math.PI));
    }
  }

  get gripping()     { return this.act === 'arrive' || this.act === 'blow' || (this.act === 'escape' && !!this._pull); }
  get vulnerable()   { return ['inside', 'core', 'escape'].includes(this.act); }
  get materialising() { return false; }
  get finished()     { return this._over; }
  get hidesBar()     { return this.act !== 'core'; } // the HP bar belongs to the reactor
  get freed()        { return this.act === 'escape' || this.act === 'blow'; } // nothing left to fight
  get shielded()     { return this.parts.some(p => p.kind === 'coupling' && !p.dead); }
  get exposed()      { return this.act === 'core' && !this.shielded; }
  get low()          { return this.hp / this.maxHp <= D.core.lowAt; }

  // 0: the camera follows the ship → 1: it has pulled out to watch the end.
  get whole() {
    if (this.act !== 'blow') return 0;
    const F = D.finale;
    const ease = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
    return Math.min(ease(this.actT / F.out), 1 - ease((this.actT - F.home) / (F.end - F.home)));
  }

  // 0: a stretch of the ship → 1: all of it.
  get far() {
    if (this.act !== 'blow') return 0;
    const k = Math.max(0, Math.min(1, (this.actT - D.finale.farAt) / D.finale.farTime));
    return k * k * (3 - 2 * k);
  }

  overlaps(obj, bounds) { return this.act !== 'escape' && super.overlaps(obj, bounds); } // nothing left of it by then
  hit(damage, opts) { return this.act === 'escape' ? { dead: false, blocked: true } : super.hit(damage, opts); }

  update(dt, bounds, ctx = {}) {
    this._clock += dt;
    this.actT += dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    for (const p of this.parts) if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (!this._entered) {
      this._entered = true;
      this.pos.x = D.core.x;
      this.pos.y = D.core.y;
      this.hull.offset = D.arrive.distance;
      this.emit({ type: 'enterHull', hull: this.hull });
      return;
    }
    const ship = ctx.target ?? null;
    this.hull.update(dt, this.vulnerable ? ship : null);
    for (const e of this.hull.events.splice(0)) this.emit({ type: 'sfx', name: e.name });

    if (this.act === 'arrive') this._arrive();
    else if (this.act === 'blow') this._blow(dt, ship);
    else if (this.act === 'escape') this._escape(dt, ship);
    else {
      if (ship) this._progress(ship);
      for (const p of this.parts) if (!p.dead) p.think(dt, ship);
      if (ship) this._launchDrones(dt, ctx.drones ?? []);
      this._runSquads(dt, ship, ctx.enemies ?? []);
      this._flyGuards(dt, ship, ctx.enemies ?? []);
      if (this.act === 'core') this._coreAttacks(dt, ship);
    }
  }

  _setAct(act) { this.act = act; this.actT = 0; }

  _arrive() {
    const A = D.arrive;
    const k = Math.max(0, Math.min(1, this.actT / A.slide));
    const before = this.hull.offset;
    this.hull.offset = A.distance * (1 - k) ** 2;
    if (before > 0) this.emit({ type: 'shake', px: 5 });
    if (before > 0 && this.hull.offset === 0) { this.emit({ type: 'shake', px: 14 }); this.emit({ type: 'sfx', name: 'stoneKnock' }); }
    if (this.actT >= A.end) { this.hull.offset = 0; this._setAct('inside'); }
  }

  _progress(ship) {
    const { x, y } = ship.pos;
    const floors = this.lines.floorMusic;
    if (this.act === 'inside') this.playTrack(floors[Math.min(this.hull.checkpoint, floors.length - 1)]);
    if (x > 2560) this._sayOnce('inside');
    if (y < 2250 && x > 7050) this._sayOnce('spine');
    const [x0, y0, x1, y1] = D.core.room;
    if (this.act === 'inside' && x > x0 && x < x1 && y > y0 && y < y1) {
      this._setAct('core');
      this.hull.checkpoint = Math.max(this.hull.checkpoint, D.lastSkip);
      this.hull.doors.reactor.open = false;
      this._sayOnce('reactor');
      this.playTrack(this.lines.coreMusic);
      this.emit({ type: 'sfx', name: 'bell' });
      this.emit({ type: 'shake', px: 8 });
    }
  }

  _sayOnce(key) {
    if (this._said.has(key)) return;
    this._said.add(key);
    if (this.lines[key]) this.emit({ type: 'taunt', text: this.lines[key] });
  }

  _launchDrones(dt, drones) {
    if (this.act !== 'inside' || this.hull.checkpoint !== 1 || this.hull.doors.hangar.open) return;
    this._dronesT -= dt;
    if (this._dronesT > 0) return;
    this._dronesT = D.drones.hangarEvery;
    if (drones.length >= D.drones.hangarMax) return;
    const [x, y] = D.hatches.hangar;
    this.emit({ type: 'spawnHostile', kind: 'drone', at: { x, y }, entry: { speed: D.drones.speed, minCoins: 0, maxCoins: 1 } });
    this.emit({ type: 'sparks', at: { x, y }, count: 8 });
  }

  // --- The crew -----------------------------------------------------------------

  _callGuard([x, y], squad) {
    this.emit({ type: 'warpHostile', kind: 'enemy', at: { x, y }, entry: { ...D.guard.entry, owner: squad } });
  }

  _runSquads(dt, ship, enemies) {
    for (const q of this._squads) {
      if (q.done) continue;
      if (q.wave < 0) {
        const [x0, y0, x1, y1] = q.in;
        if (!ship || ship.pos.x < x0 || ship.pos.x > x1 || ship.pos.y < y0 || ship.pos.y > y1) continue;
        this._sayOnce(q.id);
      } else {
        q.landT -= dt;
        if (q.landT > 0 || enemies.some(e => e.owner === q)) continue;
      }
      q.wave++;
      if (q.wave < q.waves.length) {
        for (const at of [...q.waves[q.wave], ...(isNightmare() ? q.nightmare[q.wave] : [])]) this._callGuard(at, q);
        q.landT = D.arriveTime;
        continue;
      }
      q.done = true;
      if (q.id !== 'barracks') continue;
      this.hull.doors.reactor.open = true;
      this._sayOnce('cleared');
      this.emit({ type: 'sfx', name: 'organOpen' });
    }

    const R = this._reactorSquad;
    if (this.act !== 'core' || !ship) return;
    R.timer -= dt;
    if (R.timer > 0) return;
    R.timer = D.reactorGuards.every;
    if (enemies.filter(e => e.owner === R).length < D.reactorGuards.max) {
      this._callGuard(D.reactorGuards.at[R.next++ % D.reactorGuards.at.length], R);
    }
  }

  // Dev (Shift+K): walk past the barracks.
  skipBarracks() {
    this._squads.find(q => q.id === 'barracks').done = true;
    this.hull.doors.reactor.open = true;
  }

  // Keep their distance, circle, and shoot at where the ship is going. Out of sight of it, they
  // go and look where they last saw it.
  _flyGuards(dt, ship, enemies) {
    const G = D.guard;
    const mine = enemies.filter(e => e.owner?.commanding && e.hp > 0);
    for (const e of mine) {
      e.guard ??= { side: Math.random() < 0.5 ? -1 : 1, strafeT: 0, shotT: G.interval * (0.4 + Math.random() * 0.6), left: 0, aim: 0, last: null, lostT: 0, warning: false };
      const g = e.guard;
      const dx = ship ? ship.pos.x - e.pos.x : 0, dy = ship ? ship.pos.y - e.pos.y : 0;
      const dist = Math.hypot(dx, dy) || 1;
      const sees = !!ship && dist < G.sight && this.hull.sees(e.pos, ship.pos);
      // Every so often someone calls in where the intruder is.
      g.lostT = sees ? G.report : g.lostT - dt;
      if (sees || (ship && g.lostT <= 0 && dist < G.hunt)) { g.last = { ...ship.pos }; g.lostT = G.report; }

      let ax = 0, ay = 0;
      if (sees) {
        g.strafeT -= dt;
        if (g.strafeT <= 0) { g.strafeT = G.strafeMin + Math.random() * (G.strafeMax - G.strafeMin); g.side = -g.side; }
        const pull = Math.max(-1, Math.min(1, (dist - G.keep) / 120));
        ax = dx / dist * pull - dy / dist * g.side * 0.8;
        ay = dy / dist * pull + dx / dist * g.side * 0.8;
      } else if (g.last) {
        const lx = g.last.x - e.pos.x, ly = g.last.y - e.pos.y, l = Math.hypot(lx, ly);
        if (l < 40) g.last = null;
        else { ax = lx / l; ay = ly / l; }
      }
      for (const o of mine) {
        if (o === e) continue;
        const ox = e.pos.x - o.pos.x, oy = e.pos.y - o.pos.y, d = Math.hypot(ox, oy);
        if (d > 0 && d < G.space) { ax += ox / d; ay += oy / d; }
      }
      // A wall coming up: brake, and circle the other way.
      if (this.hull.stops(e.pos.x + e.vel.x * G.probe, e.pos.y + e.vel.y * G.probe)) {
        const v = Math.hypot(e.vel.x, e.vel.y) || 1;
        ax = -e.vel.x / v * 1.6; ay = -e.vel.y / v * 1.6;
        g.side = -g.side; g.strafeT = G.strafeMin;
      }
      const keep = Math.pow(G.drag, dt);
      e.vel.x = e.vel.x * keep + ax * G.accel * dt;
      e.vel.y = e.vel.y * keep + ay * G.accel * dt;
      const v = Math.hypot(e.vel.x, e.vel.y);
      if (v > G.speed) { e.vel.x *= G.speed / v; e.vel.y *= G.speed / v; }
      e.pos.x += e.vel.x * dt;
      e.pos.y += e.vel.y * dt;

      if (!sees) { g.shotT = Math.max(g.shotT, G.warn); g.left = 0; g.warning = false; continue; }
      const t = dist / G.shot * G.lead;
      g.aim = Math.atan2(dy + ship.vel.y * t, dx + ship.vel.x * t);
      g.shotT -= dt;
      g.warning = g.left === 0 && g.shotT < G.warn;
      if (g.shotT > 0) continue;
      if (g.left === 0) g.left = G.burst;
      this._shoot({ x: e.pos.x + Math.cos(g.aim) * G.barrel, y: e.pos.y + Math.sin(g.aim) * G.barrel },
        g.aim + (Math.random() * 2 - 1) * G.spread, G.shot, G.color);
      g.left--;
      g.shotT = g.left ? G.gap : G.interval;
    }
    this._guards = mine;
  }

  // Each guard's gun, and a glow just before it opens fire.
  _drawGuards(ctx) {
    ctx.save();
    ctx.strokeStyle = D.guard.color;
    ctx.fillStyle = '#fff';
    ctx.lineWidth = 3;
    for (const e of this._guards ?? []) {
      const g = e.guard;
      if (e.hp <= 0) continue;
      const c = Math.cos(g.aim), s = Math.sin(g.aim);
      ctx.beginPath();
      ctx.moveTo(e.pos.x + c * 10, e.pos.y + s * 10); ctx.lineTo(e.pos.x + c * D.guard.barrel, e.pos.y + s * D.guard.barrel);
      ctx.stroke();
      if (g.warning) { ctx.beginPath(); ctx.arc(e.pos.x + c * D.guard.barrel, e.pos.y + s * D.guard.barrel, 4.5, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }

  _coreAttacks(dt, ship) {
    const C = D.core;
    if (!this.shielded) {
      this._beamT += dt;
      if (this._beamT > C.beamWarn) this._beamA += (this.low ? C.beamTurnLow : C.beamTurn) * dt;
    }
    if (!ship) return;
    this._ringT -= dt;
    if (this._ringT > 0) return;
    this._ringT = C.ringEvery * (this.low ? 0.7 : 1);
    const gap = Math.floor(Math.random() * C.ringShots);
    const turn = Math.random() * Math.PI * 2;
    for (let i = 0; i < C.ringShots; i++) {
      if ((i - gap + C.ringShots) % C.ringShots < C.ringGap) continue;
      const a = turn + i / C.ringShots * Math.PI * 2;
      this._shoot({ x: this.pos.x + Math.cos(a) * C.radius, y: this.pos.y + Math.sin(a) * C.radius }, a, C.ringSpeed, C.beamColor);
    }
  }

  _shoot(from, angle, speed, color) {
    this.fire(angle, { from, speed, color });
    const s = this._shots[this._shots.length - 1];
    s.maxDistance = D.range;
    s.maxAge = D.range / speed;
  }

  get beamsLive() { return this.act === 'core' && this._beamT > D.core.beamWarn; }

  // How far beam `a` gets before it meets a wall.
  _beamLength(a) {
    const C = D.core, step = 10;
    let r = C.beamInner;
    while (r < C.beamReach && !inWall(this.pos.x + Math.cos(a) * r, this.pos.y + Math.sin(a) * r)) r += step;
    return r;
  }

  // The hull's machinery and the core's beams.
  strikes(ship) {
    if (this.hull.strikes(ship)) return true;
    if (!this.beamsLive) return false;
    const C = D.core;
    const dx = ship.pos.x - this.pos.x, dy = ship.pos.y - this.pos.y;
    for (let i = 0; i < C.beams; i++) {
      const a = this._beamA + i / C.beams * Math.PI * 2;
      const along = dx * Math.cos(a) + dy * Math.sin(a);
      const off = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a));
      if (along > C.beamInner && along < this._beamLength(a) && off < C.beamWidth / 2 + ship.radius) return true;
    }
    return false;
  }

  onPartDestroyed(part) {
    if (part.kind === 'turret') this.emit({ type: 'loot', at: part.muzzle, loot: D.turret });
    const left = this.parts.filter(p => p.kind === part.kind && !p.dead).length;
    if (part.kind === 'lock' && !left) {
      this.hull.doors.hangar.open = true;
      this._sayOnce('unlocked');
      this.emit({ type: 'sfx', name: 'organOpen' });
    }
    if (part.kind === 'coupling' && !left) {
      this._sayOnce('exposed');
      this.playTrack(this.lines.exposedMusic);
      this.emit({ type: 'sfx', name: 'shieldDown' });
      this.emit({ type: 'sfx', name: 'beamCharge' });
      this.emit({ type: 'shake', px: 12 });
    }
  }

  // The reactor goes. It blows out the far wall, and the rest of the ship is only a matter of time.
  _startDying() {
    this._setAct('escape');
    this._pull = { from: null };
    this.hull.checkpoint = Math.max(this.hull.checkpoint, D.lastSkip + 1); // a lost ship comes back beyond the hole
    this._shots = [];
    this._guards = [];
    this.hull.powered = false;
    this.hull.trams = [];
    this.hull.fire = 0;
    this.hull.doors.breach.open = true;
    this.hull.doors.breach.shown = 1;
    for (const p of this.parts) p.dead = true;
    this.hull.blast(this.pos.x, this.pos.y, 420);
    for (let i = 0; i < 6; i++) this.hull.blast(11180 + Math.random() * 90, 3500 + i * 72, 90 + Math.random() * 60);
    this.emit({ type: 'hullBlown' }); // the game clears the crew and their shots
    this.emit({ type: 'dying', taunt: this.defeatTaunt });
    this.emit({ type: 'sfx', name: 'implode' });
    this.emit({ type: 'sfx', name: 'burst' });
    this.emit({ type: 'shake', px: 24 });
    this.emit({ type: 'protectShip', time: D.escape.pull.time + D.escape.pull.after });
    this.playTrack('silence');
    this._stretch = 0; // of the way out, the furthest reached: the music climbs with it
  }

  // The air going out through the hole takes the ship with it, and leaves it facing the way out.
  _pullToBreach(ship) {
    const P = D.escape.pull;
    if (!ship) { this._pull = null; return; }
    const from = this._pull.from ??= { x: ship.pos.x, y: ship.pos.y, angle: wrapAngle(ship.angle ?? 0) };
    const t = Math.min(1, this.actT / P.time), k = t * t * (3 - 2 * t);
    ship.pos.x = from.x + (P.x - from.x) * k;
    ship.pos.y = from.y + (P.y - from.y) * k;
    ship.angle = from.angle * (1 - k);
    ship.vel.x = ship.vel.y = 0;
    const B = D.doors.breach;
    for (let i = 0; i < P.streaks; i++) {
      const at = { x: ship.pos.x + (Math.random() * 2 - 1) * P.reach, y: ship.pos.y + (Math.random() * 2 - 1) * P.reach };
      if (at.x > B.x || inWall(at.x, at.y)) continue;
      this.emit({ type: 'sparks', at, count: 1, angle: Math.atan2(B.y + B.h / 2 - at.y, B.x + B.w - at.x), spread: 0.1, color: D.escapeColor });
    }
    if (t < 1) return;
    ship.vel.x = P.leave;
    this._pull = null;
  }

  _escape(dt, ship) {
    const E = D.escape, hull = this.hull;
    if (this._pull) this._pullToBreach(ship);
    if (this.actT > E.tipAt && !this._said.has('tip')) {
      this._said.add('tip');
      this.emit({ type: 'taunt', ...this.lines.escape });
    }
    this.emit({ type: 'shake', px: 2.5 });
    if (!ship) {
      // Between ships: the fire falls back to give the next one a start.
      hull.fire = Math.max(0, Math.min(hull.fire, escapeProgress(hull.respawn()) - E.respawnGap));
      hull.bombs = [];
      return;
    }
    const s = escapeProgress(ship.pos);
    this._stretch = Math.max(this._stretch, escapeStretch(s));
    if (this.actT > E.musicAt) this.playTrack(this.lines.escapeMusic[Math.min(this._stretch, this.lines.escapeMusic.length - 1)]);
    if (this.actT > E.delay) hull.fire = Math.max(hull.fire + E.speed * dt, s - E.maxGap);

    this._bombT -= dt;
    if (this._bombT <= 0) {
      this._bombT = E.bomb.every;
      const at = s + E.bomb.ahead[0] + Math.random() * (E.bomb.ahead[1] - E.bomb.ahead[0]);
      if (at > 850 && at < 5900) hull.bombs.push({ ...escapePoint(at, (Math.random() * 2 - 1) * E.bomb.off), t: 0 });
    }
    for (const b of hull.bombs) {
      const before = b.t;
      b.t += dt;
      if (before <= E.bomb.warn && b.t > E.bomb.warn) {
        hull.blast(b.x, b.y, E.bomb.radius * 1.25);
        this.emit({ type: 'sfx', name: 'burst' });
        this.emit({ type: 'shake', px: 7 });
      }
    }
    hull.bombs = hull.bombs.filter(b => b.t < E.bomb.warn + E.bomb.live);

    if (ship.pos.y > E.exitY) {
      this._setAct('blow');
      this.playTrack(this.lines.wholeMusic);
      hull.bombs = [];
      this._blastT = 0;
      this._coast = D.finale.coast;
    }
  }

  _blow(dt, ship) {
    const F = D.finale;
    const t = this.actT;
    if (ship) { // it coasts clear; nobody is flying it while the camera is out
      ship.pos.y = Math.min(D.world.height - 100, ship.pos.y + this._coast * dt);
      this._coast *= Math.pow(F.coastDrag, dt);
      ship.vel.x = ship.vel.y = 0;
    }
    if (t < F.breakAt) {
      this._blastT -= dt;
      while (this._blastT <= 0) {
        this._blastT += F.every;
        const p = this.hull.randomPoint(this.far);
        this.hull.blast(p.x, p.y, (F.blastMin + Math.random() * (F.blastMax - F.blastMin)) * (0.5 + 0.5 * t / F.breakAt) * (1 + (F.far.blast - 1) * this.far));
        if (Math.random() < 0.2) this.emit({ type: 'sfx', name: 'burst' });
        this.emit({ type: 'shake', px: 3 + 6 * t / F.breakAt });
      }
    } else if (this.hull.broken === null) {
      this.hull.breakUp(this.pos);
      this.playTrack('silence'); // cut off before its last chord can resolve
      this.emit({ type: 'sfx', name: 'implode' });
      this.emit({ type: 'sfx', name: 'burst' });
      this.emit({ type: 'shake', px: 30 });
    }
    // The last of it: one big overlapping burst rather than a pop.
    if (t >= F.breakAt && t < F.breakAt + F.lastTime) {
      for (let i = 0; i < 2; i++) {
        const p = this.hull.randomPoint(1);
        this.hull.blast(p.x, p.y, F.last * (0.4 + 0.6 * Math.random()));
      }
    }
    if (t >= F.end && !this._over) {
      this._over = true;
      if (ship) { this.pos.x = ship.pos.x; this.pos.y = ship.pos.y - 200; } // the loot lands within reach
      this.emit({ type: 'leaveHull' });
    }
  }

  outline() { return []; } // it has already come apart

  draw(ctx) {
    if (!['inside', 'core'].includes(this.act)) return;
    for (const p of this.parts) if (!p.dead) p.draw(ctx);
    this._drawGuards(ctx);
    this._drawCore(ctx);
  }

  _drawCore(ctx) {
    const C = D.core;
    const { x, y } = this.pos;
    const t = this._clock;
    ctx.save();
    // Power lines from each coupling still up.
    for (const p of this.parts) {
      if (p.kind !== 'coupling' || p.dead) continue;
      ctx.strokeStyle = D.coupling.color;
      ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 8 + p.pos.x);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.muzzle.x, p.muzzle.y);
      for (let i = 1; i < 10; i++) {
        const k = i / 10, j = Math.sin(t * 20 + i * 2.3) * 7;
        ctx.lineTo(p.muzzle.x + (x - p.muzzle.x) * k + j, p.muzzle.y + (y - p.muzzle.y) * k - j);
      }
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (this.act === 'core' && this._beamT > 0) {
      const live = this.beamsLive;
      ctx.strokeStyle = C.beamColor;
      for (let i = 0; i < C.beams; i++) {
        const a = this._beamA + i / C.beams * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * C.beamInner, y + Math.sin(a) * C.beamInner);
        const reach = this._beamLength(a);
        ctx.lineTo(x + Math.cos(a) * reach, y + Math.sin(a) * reach);
        if (live) { ctx.globalAlpha = 0.25; ctx.lineWidth = C.beamWidth * 3; ctx.stroke(); }
        ctx.globalAlpha = live ? 1 : 0.4 + 0.3 * Math.sin(t * 30);
        ctx.lineWidth = live ? C.beamWidth * 0.6 : 1;
        if (!live) ctx.setLineDash([8, 10]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.globalAlpha = 1;
    // The reactor: a pulsing heart in a turning cage.
    const beat = 1 + 0.08 * Math.sin(t * (this.low ? 14 : 5));
    ctx.fillStyle = this.exposed ? C.beamColor : D.color;
    ctx.globalAlpha = this.exposed ? 0.5 : 0.18;
    ctx.beginPath(); ctx.arc(x, y, C.radius * 0.5 * beat, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = this.hitFlash > 0 ? BOSS.hitFlashColor : this.exposed ? C.beamColor : D.color;
    ctx.lineWidth = 2.5;
    for (const [n, r, w] of [[8, 1, 0.3], [6, 0.76, -0.6], [3, 0.5 * beat, 1.4]]) {
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = t * w + i / n * Math.PI * 2;
        ctx.lineTo(x + Math.cos(a) * C.radius * r, y + Math.sin(a) * C.radius * r);
      }
      ctx.stroke();
    }
    if (this.shielded) {
      ctx.strokeStyle = D.coupling.color;
      ctx.globalAlpha = 0.6 + 0.25 * Math.sin(t * 4);
      ctx.beginPath(); ctx.arc(x, y, C.radius + 12, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
}

// Something bolted to a wall: a lock, a coupling or a turret. It doesn't move with the boss.
class HullPart extends BossPart {
  constructor(boss, kind, x, y, face) {
    const cfg = D[kind];
    super(boss, { id: kind, radius: cfg.radius, hp: cfg.hp, color: cfg.color });
    this.kind = kind;
    this.face = face;
    this.aim  = face;
    this.pos  = { x: x + Math.cos(face) * 6, y: y + Math.sin(face) * 6 };
    this.vel  = { x: 0, y: 0 };
    this.timer = D.turret.interval * (0.5 + Math.random() * 0.5);
    this.warning = false;
  }

  place() {} // fixed to the ship, not to the reactor

  get muzzle() {
    const d = this.kind === 'turret' ? D.turret.barrel : this.radius;
    return { x: this.pos.x + Math.cos(this.aim) * d, y: this.pos.y + Math.sin(this.aim) * d };
  }

  think(dt, ship) {
    if (this.kind !== 'turret') return;
    const T = D.turret;
    const eye = { x: this.pos.x + Math.cos(this.face) * 12, y: this.pos.y + Math.sin(this.face) * 12 };
    const to = ship ? Math.atan2(ship.pos.y - eye.y, ship.pos.x - eye.x) : this.face;
    const sees = !!ship && Math.hypot(ship.pos.x - eye.x, ship.pos.y - eye.y) < T.range &&
      Math.abs(wrapAngle(to - this.face)) < T.arc && this.boss.hull.sees(eye, ship.pos);
    const d = wrapAngle((sees ? to : this.face) - this.aim);
    this.aim = wrapAngle(this.aim + Math.sign(d) * Math.min(Math.abs(d), T.turn * dt));
    if (!sees) { this.timer = Math.max(this.timer, T.warn); this.warning = false; return; }
    this.timer -= dt;
    this.warning = this.timer < T.warn;
    if (this.timer > 0) return;
    this.timer = T.interval;
    this.boss._shoot(this.muzzle, this.aim, T.speed, T.color);
  }

  outline() {
    const n = 6, r = this.radius;
    const at = (i) => ({ x: Math.cos(i / n * Math.PI * 2) * r, y: Math.sin(i / n * Math.PI * 2) * r });
    return Array.from({ length: n }, (_, i) => [at(i), at(i + 1)]);
  }

  draw(ctx) {
    const r = this.radius;
    ctx.save();
    ctx.translate(this.pos.x, this.pos.y);
    ctx.strokeStyle = this.hitFlash > 0 ? BOSS.hitFlashColor : this.color;
    ctx.fillStyle = '#120a0a';
    ctx.lineWidth = 2.5;
    if (this.kind === 'turret') {
      ctx.save();
      ctx.rotate(this.aim);
      ctx.beginPath(); ctx.rect(0, -4, D.turret.barrel, 8); ctx.fill(); ctx.stroke();
      if (this.warning) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(D.turret.barrel, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#120a0a'; }
      ctx.restore();
      ctx.rotate(this.face);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.75, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      const pulse = 0.5 + 0.5 * Math.sin(this.boss._clock * 5 + this.pos.x);
      ctx.rotate(this.face);
      ctx.beginPath();
      ctx.moveTo(-6, -r); ctx.lineTo(r * 0.5, -r * 0.8); ctx.lineTo(r, 0); ctx.lineTo(r * 0.5, r * 0.8); ctx.lineTo(-6, r);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = this.color;
      ctx.globalAlpha = 0.4 + 0.6 * pulse;
      ctx.beginPath(); ctx.arc(r * 0.3, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.5 * (1 - pulse); // "shoot me" ring
      ctx.beginPath(); ctx.arc(r * 0.3, 0, r * (1 + pulse * 0.8), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
}
