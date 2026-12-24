import { MAXIM, BOSS, BOMBER, STEALTH, CANVAS } from '../../config.js';
import { Boss } from '../boss.js';
import { Bomber } from '../bomber.js';
import { Stealth } from '../stealth.js';
import { drawAtWrappedPositions, wrap } from '../../utils/canvas.js';
import { circlesOverlap, wrappedDelta as delta } from '../../utils/collision.js';

// L30 boss: Admiral Maxim, aboard The Necessary Order (see LEVELS.md / FUTURE.md).
// The fight is friendly fire: his armour all but ignores the player's shots, but not his
// own fleet's, and his fleet does exactly what he says.
//  - The speech: the fleet lines up on parade and nobody fires until the player hits him
//    or an escort (or he finishes). Cutting him off leaves a short free window.
//  - Orders: BROADSIDE, PINCER, RAMMING SPEED. The escorts park near the ship and keep
//    aiming at it (their lanes of fire show, gold where they'd hit him), so the player can
//    fly until he's in the way. Then the aim locks, and they carry it out.
//  - Fleet bullets, bomber missiles and rammers hurt his hull and each other. Enough of it
//    breaches the hull, and for a few seconds the player's shots do full damage.
//  - Vex's beacons: once the fighting starts they drift in one after another, carrying the
//    fleet's command codes. Flying through one turns the fleet on the flagship for a moment.
//  - 50% (phases[0]), or when his reserves run out: he calls in the last of his ships.
//  - 25% (phases[1]), or when he runs out of ships (his armour still up, so shooting down
//    the fleet is the slow way): the fleet deserts and he fights alone, with every gun. His own homing missiles can still be led back into him.
//  - 10% (phases[2]): Vex's last beacon. Flying through it brings every deserter back, to
//    finish him (mode 'mutiny').
//  - The music (music.js, maximSteps) is one march told five ways, a track for each mode.
//    He gives orders on its beat, and the volleys land on it.
//  - Death: the escape pod launches, and his own debris hits it. Shoot or catch it first
//    for a bonus.
//
// The escorts are ordinary enemies, stealths and bombers tagged `owner: this`. While he's
// `commanding`, the game doesn't update them; _moveFleet does. He writes to them: `seat`
// (parade place), `post` (where to be, null for the parade), `aim`, `charge` (a ram).
export class Maxim extends Boss {
  constructor(x, y, opts = {}) {
    super(x, y, opts);
    this.spin  = 0; // it steers instead of spinning
    this.angle = Math.random() * Math.PI * 2;
    this.vel   = { x: 0, y: 0 };
    this.lines = BOSS.roster.maxim;

    this.mode   = 'speech'; // 'speech' | 'scramble' | 'fleet' | 'alone' | 'mutiny'
    this.modeT  = 0;
    this._line  = 0;
    this._lineT = MAXIM.speech.firstLine;

    this.reserves  = [...MAXIM.fleet.list]; // escorts still to come
    this._incoming = [];                    // { t, seat }: called for, still warping in
    this._fleet    = [];
    this._seen     = new Map();             // escort -> hp, to notice the first shot at one
    this._callT    = MAXIM.fleet.speechEvery;
    this._opened   = false;                 // the first escorts have been called

    this.order     = null;  // { kind, step: 'form' | 'go', t, dir, members, at, gap, volley }
    this._orderT   = 0;     // s to the next order
    this._lastKind = null;
    this._ordered  = 0;
    this._crack    = 0;     // hp lost to friendly fire since the last breach
    this.breachT   = 0;     // s left of the hull breach
    this._breaches = 0;

    this._lastCalled = false; // the last of his ships have been sent for
    this.code     = null;   // { pos, t }: a beacon to fly through
    this._codeT   = MAXIM.codes.first;
    this._codesSeen = 0;
    this._forged  = 0;      // forged orders so far

    this.attack    = null;  // the last stand: { kind, t, volley, aim }
    this._attackT  = MAXIM.alone.interval;
    this._attackN  = 0;
    this._burnT    = 0;
    this._music    = null;  // the march's clock this frame (musicClock), or null
    this._halfBar  = null;  // waiting for the half-bar after this one, to give an order
    this.finale    = false; // the last beacon is out

    this.pod       = null;  // { pos, vel, t, done }
    this._friendlyLine = 0;
    this._tauntT   = 0;
    this._popups   = [];    // { pos, text, t }: damage he did to himself
    this._clock    = 0;
    this._target   = null;
    this._shipAt   = { x, y };
    this._bounds   = { width: CANVAS.width, height: CANVAS.height };
  }

  // The escorts take their orders from him (the game leaves them to _moveFleet).
  get commanding() { return !this.dying && this.mode !== 'alone'; }

  update(dt, bounds, ctx = {}) {
    this._bounds = bounds;
    this._clock += dt;
    super.update(dt, bounds, ctx);
    if (this.dying) this._updatePod(dt, bounds, ctx);
    const P = MAXIM.friendly.popup;
    for (const p of this._popups) { p.t += dt; p.pos.y -= P.rise * dt; }
    this._popups = this._popups.filter(p => p.t < P.life);
  }

  // A capsule along its heading: the long hull, not its bounding circle.
  overlaps(obj, bounds) {
    const d = delta(this.pos, obj.pos, bounds);
    const c = Math.cos(this.angle), s = Math.sin(this.angle);
    const along  = d.x * c + d.y * s;
    const across = -d.x * s + d.y * c;
    const spine = this.radius * MAXIM.hullSpine;
    const off = along - Math.max(-spine, Math.min(spine, along));
    const reach = this.radius * MAXIM.hullBeam + obj.radius;
    return off * off + across * across < reach * reach;
  }

  // The player's shots mostly glance off (they clink, but do a little). `force`: the dev key
  // and his own side's fire, in full.
  hit(damage, { force = false, at = null } = {}) {
    if (force || !this.vulnerable) return super.hit(damage, { force, at });
    const share = this._playerShare();
    if (this.mode === 'speech') this._interrupt();
    const { dead } = super.hit(damage * share, { at });
    return { dead, blocked: !dead && share <= MAXIM.armouredDamage };
  }

  _playerShare() {
    if (this.breachT > 0) return MAXIM.breach.damage;
    if (this.mode === 'scramble') return MAXIM.scrambleDamage;
    if (this.mode === 'mutiny') return MAXIM.aloneDamage;
    if (this.mode !== 'alone') return MAXIM.playerDamage;
    // Out of ships before he's badly hurt: the armour is still up.
    return this.hp > this.maxHp * this.lines.phases[1].at ? MAXIM.armouredDamage : MAXIM.aloneDamage;
  }

  // --- behaviour -------------------------------------------------------------

  think(dt, bounds, { target = null, enemies = [], stealth = [], bombers = [], missiles = [], enemyBullets = [], music = null } = {}) {
    this._target = target;
    this._music = music?.(this.music) ?? null;
    if (target) this._shipAt = { x: target.pos.x, y: target.pos.y };
    this._tauntT = Math.max(0, this._tauntT - dt);
    this.breachT = Math.max(0, this.breachT - dt);
    this._fleet = [...enemies, ...stealth, ...bombers].filter(h => h.owner === this && h.hp > 0);
    for (const i of this._incoming) i.t -= dt;
    this._incoming = this._incoming.filter(i => i.t > 0);
    for (const h of this._fleet) if (h.seat === undefined) h.seat = this._freeSeat();

    this._friendlyFire(bounds, enemyBullets, missiles);
    if (this.dying) return;

    this._steer(dt, bounds);
    this.modeT += dt;
    if (this.mode === 'speech') this._speak(dt);
    else if (this.mode === 'scramble') {
      if (this.modeT >= MAXIM.scramble) this._setMode('fleet');
    } else if (this.mode === 'fleet') {
      this._command(dt, bounds);
    } else if (this.mode === 'mutiny') {
      this._mutiny(dt, bounds);
    }
    if (this.mode === 'alone') {
      this._fightAlone(dt, bounds);
      this._updateCode(dt, bounds);
    }
    else {
      this._updateCode(dt, bounds);
      this._moveFleet(dt, bounds);
    }
  }

  _setMode(mode) {
    this.mode  = mode;
    this.modeT = 0;
    this.playTrack({ alone: 'bossMaximAlone', mutiny: 'bossMaximMutiny' }[mode] ?? 'bossMaximMarch');
  }

  _taunt(text, prefix) {
    if (!text) return;
    this.emit({ type: 'taunt', text, prefix });
    this._tauntT = Math.max(this._tauntT, 2.5); // let it be read before a complaint replaces it
  }

  // Lumber toward the ship. Alone and close, turn a flank to it.
  _steer(dt, bounds) {
    const M = MAXIM;
    const alone = this.mode === 'alone';
    const d = delta(this.pos, this._shipAt, bounds);
    let want = Math.atan2(d.y, d.x);
    if (alone && dist(d) < M.aloneStandoff) {
      const a = want + Math.PI / 2, b = want - Math.PI / 2;
      want = Math.abs(angleDiff(a, this.angle)) < Math.abs(angleDiff(b, this.angle)) ? a : b;
    }
    const step = (alone ? M.aloneTurnRate : M.turnRate) * dt;
    this.angle += Math.max(-step, Math.min(step, angleDiff(want, this.angle)));
    const speed = alone ? M.aloneSpeed : this.mode === 'speech' ? M.speechSpeed : M.speed;
    this.vel.x = Math.cos(this.angle) * speed;
    this.vel.y = Math.sin(this.angle) * speed;
  }

  // --- the speech --------------------------------------------------------------

  _speak(dt) {
    const F = MAXIM.fleet;
    if (!this._opened) {
      this._opened = true;
      for (let i = 0; i < F.first; i++) this._callEscort();
    }
    // Ships he had by the time he started that are now hurt or gone: somebody swung first.
    const live = new Set(this._fleet);
    const struck = [...this._seen].some(([h, hp]) => !live.has(h) || h.hp < hp);
    for (const h of this._fleet) this._seen.set(h, h.hp);
    if (struck) { this._interrupt(); return; }

    this._callT -= dt;
    if (this._callT <= 0) {
      this._callT = F.speechEvery;
      if (this._fleet.length + this._incoming.length < F.min + 2) this._callEscort();
    }
    this._lineT -= dt;
    if (this._lineT > 0) return;
    this._lineT = MAXIM.speech.lineTime;
    const line = this.lines.speech[this._line++];
    if (line) { this._taunt(line); return; }
    this._taunt(this.lines.speechOver);
    this._setMode('fleet');
    this._orderT = MAXIM.orders.wait;
  }

  _interrupt() {
    if (this.mode !== 'speech') return;
    this._setMode('scramble');
    this._orderT = MAXIM.orders.firstWait;
    this._taunt(this.lines.interrupted);
    this.emit({ type: 'sfx', name: 'debtStamp' });
  }

  // --- the fleet ---------------------------------------------------------------

  _freeSeat() {
    const taken = new Set([...this._fleet.map(h => h.seat), ...this._incoming.map(i => i.seat)]);
    let n = 0;
    while (taken.has(n)) n++;
    return n;
  }

  // Parade places run along both flanks, bow to stern, then in a second row further out.
  _paradePost(seat, out = 0) {
    const E = MAXIM.escort;
    const side = seat % 2 ? 1 : -1;
    const k = Math.floor(seat / 2);
    const x = (1.5 - (k % 4)) * E.paradeGap;
    const y = side * (this.radius * MAXIM.hullBeam + E.paradeOut * (1 + Math.floor(k / 4)) + out);
    return this._local(x, y);
  }

  _local(x, y) {
    const c = Math.cos(this.angle), s = Math.sin(this.angle);
    const p = { x: this.pos.x + x * c - y * s, y: this.pos.y + x * s + y * c };
    wrap(p, this._bounds);
    return p;
  }

  // The point `out` px off the hull in world direction `a` from its centre.
  _offHull(a, out) {
    const M = MAXIM;
    const beam = this.radius * M.hullBeam;
    const local = a - this.angle;
    return this._local(Math.cos(local) * (this.radius * M.hullSpine + beam + out), Math.sin(local) * (beam + out));
  }

  _callEscort() {
    const F = MAXIM.fleet;
    const kind = this.reserves.shift();
    if (!kind) return;
    const seat = this._freeSeat();
    let at = this._paradePost(seat, F.arriveDist);
    if (dist(delta(at, this._shipAt, this._bounds)) < F.minShipDist) {
      const d = delta(this._shipAt, this.pos, this._bounds); // the far side of the hull
      at = this._offHull(Math.atan2(d.y, d.x), F.arriveDist);
    }
    this._incoming.push({ t: F.landTime, seat });
    this.emit({ type: 'warpHostile', kind, at, entry: { ...F.entries[kind], owner: this } });
  }

  _topUp() {
    const F = MAXIM.fleet;
    for (let i = 0; i < F.atOnce && this._fleet.length + this._incoming.length < F.min; i++) this._callEscort();
  }

  // Fly each escort to its post, or along its charge.
  _moveFleet(dt, bounds) {
    const E = MAXIM.escort;
    const o = this.order;
    const locked = o?.step === 'go';
    const visible = this.mode === 'speech' || o?.step === 'go';
    const k = Math.min(1, E.steer * dt);
    for (const h of this._fleet) {
      if (h instanceof Stealth) { // a stealth: seen on parade and while it attacks
        h.phase = visible ? 'uncloaking' : 'cloaked';
        h.phaseTimer = visible ? Math.min(STEALTH.uncloak, h.phaseTimer + dt) : 0;
        h.angle += STEALTH.rotSpeed * dt;
      }
      if (h.charge) {
        const R = MAXIM.orders.ram;
        h.vel = { x: Math.cos(h.charge.angle) * R.speed, y: Math.sin(h.charge.angle) * R.speed };
        h.charge.left -= R.speed * dt;
        if (h.charge.left <= 0) { h.charge = null; h.post = null; }
      } else {
        const post = h.post ?? this._paradePost(h.seat);
        if (this.mode === 'scramble') {
          post.x += Math.sin(this._clock * 7 + h.seat * 2.1) * E.wander;
          post.y += Math.cos(this._clock * 6 + h.seat * 3.7) * E.wander;
        }
        const d = delta(h.pos, post, bounds);
        const len = dist(d) || 1;
        const speed = Math.min(E.speed, len * E.gain);
        let vx = d.x / len * speed, vy = d.y / len * speed;
        if (this._target && !locked) {
          const s = delta(this._target.pos, h.pos, bounds);
          const near = dist(s) || 1;
          if (near < E.shipClear) {
            const push = E.shipPush * (1 - near / E.shipClear);
            vx += s.x / near * push;
            vy += s.y / near * push;
          }
        }
        h.vel = { x: h.vel.x + (vx - h.vel.x) * k, y: h.vel.y + (vy - h.vel.y) * k };
      }
      h.pos.x += h.vel.x * dt;
      h.pos.y += h.vel.y * dt;
      wrap(h.pos, bounds);
    }
  }

  // --- orders --------------------------------------------------------------------

  _command(dt, bounds) {
    if (this.order) { this._runOrder(dt, bounds); return; }
    this._orderT -= dt;
    if (this._orderT > 0 || this.breachT > 0) return; // too busy panicking to give one
    if (!this.reserves.length && this._fleet.length + this._incoming.length < MAXIM.fleet.lastBelow) this._callLast();
    this._topUp();
    if (!this._fleet.length) {
      if (!this._incoming.length && !this.reserves.length) this._lastStand();
      return;
    }
    if (!this._target) { this._orderT = 0; this._halfBar = null; return; }
    if (this._onCue()) this._give(this._pickOrder());
  }

  // Has the march reached its next half-bar? Always, with no music to wait for, or if its
  // clock has stalled and he's waited that long already.
  _onCue() {
    const M = MAXIM.march;
    const half = M.beat * M.orderBeats;
    const now = this._music && Math.floor(this._music.time / half);
    if (now === null || this._orderT < -half - 0.1 || (this._halfBar !== null && now !== this._halfBar)) { this._halfBar = null; return true; }
    this._halfBar = now;
    return false;
  }

  // s to hold off so that something `ahead` s from now lands on a beat.
  _untilBeat(ahead) {
    if (!this._music) return 0;
    const beat = MAXIM.march.beat;
    return (beat - (this._music.time + ahead) % beat) % beat;
  }

  _pickOrder() {
    if (this._ordered === 0) return 'broadside'; // the plainest one first
    const fighters = this._fleet.filter(h => !isBomber(h)).length;
    const kinds = ['broadside'];
    if (this._fleet.length >= 4) kinds.push('pincer');
    if (fighters >= 2) kinds.push('ram');
    const fresh = kinds.filter(k => k !== this._lastKind);
    const from = fresh.length ? fresh : kinds;
    return from[Math.floor(Math.random() * from.length)];
  }

  _give(kind) {
    const O = MAXIM.orders;
    const members = this._fleet.filter(h => kind !== 'ram' || !isBomber(h));
    if (!members.length) return;
    // Where they park: roughly across the ship from the flagship, but off to one side, so
    // the player has a short way to fly to put him in the way.
    const d = delta(this._shipAt, this.pos, this._bounds);
    const turn = O[kind].minTurn === undefined ? 0
      : (Math.random() < 0.5 ? -1 : 1) * (O[kind].minTurn + Math.random() * (O[kind].maxTurn - O[kind].minTurn));
    this.order = {
      kind, step: 'form', t: 0, volley: 0,
      dir: Math.atan2(d.y, d.x) + turn,
      at: { ...this._shipAt },
      gap: members.length > 2 ? 1 + Math.floor(Math.random() * (members.length - 1)) : 0,
      members, launched: new Set(), gunT: 0, missileT: 0,
    };
    for (const h of this._fleet) { h.post = null; h.charge = null; h.aim = null; }
    this._lastKind = kind;
    this._ordered++;
    this.emit({ type: 'sfx', name: 'bugle', args: [kind] });
    if (this.mode === 'mutiny') return; // he's said all he has to say
    if (kind === 'forged') this.playTrack('bossMaximVex');
    if (kind === 'forged') this._taunt(this.lines.forged[this._forged++ % this.lines.forged.length], this.lines.forgedPrefix);
    else this._taunt(this.lines.orders[kind]);
  }

  _endOrder() {
    if (this.order?.kind === 'forged' && this.breachT <= 0 && this.mode !== 'mutiny') { // he has them back
      this._taunt(this.lines.regained[(this._forged - 1) % this.lines.regained.length]);
    }
    if (this.mode === 'fleet') this.playTrack('bossMaximMarch');
    this.order = null;
    for (const h of this._fleet) { h.post = null; h.charge = null; h.aim = null; }
    this._orderT = this._lastCalled ? MAXIM.orders.lateWait : MAXIM.orders.wait;
  }

  _runOrder(dt, bounds) {
    const o = this.order;
    const O = MAXIM.orders;
    const spec = O[o.kind];
    const forged = o.kind === 'forged';
    const live = new Set(this._fleet);
    o.members = o.members.filter(h => live.has(h));
    if (!o.members.length) { this._endOrder(); return; }
    // The ship is gone: stand down, unless the shooting has started.
    if (!this._target && !forged && (o.step === 'form' || o.kind === 'ram')) { this._endOrder(); return; }

    o.t += dt;
    if (o.step === 'form') {
      this._post(o);
      const ready = o.members.every(h => dist(delta(h.pos, h.post, bounds)) < MAXIM.escort.arrive);
      if ((ready && o.t >= O.formMin) || o.t >= O.formMax) { o.step = 'go'; o.t = -this._untilBeat(spec.aim); }
      return;
    }
    if (forged) this._post(o); // it moves with him
    this._coach(o);

    if (o.kind === 'ram') { this._runRam(o, bounds); return; }
    if (!forged && !o.locked) {
      if (o.t < spec.aim - spec.lock) this._post(o); // still aiming at the ship
      else { o.locked = true; this.emit({ type: 'sfx', name: 'beamLock' }); }
    }
    if (o.volley < spec.volleys && o.t >= spec.aim + o.volley * spec.volleyGap) {
      for (const h of o.members) {
        if (isBomber(h) && o.kind !== 'forged') { if (o.volley === 0) this._launch(h.pos, h); }
        else this._fleetShot(h, o.kind === 'forged');
      }
      o.volley++;
    }
    if (o.t >= spec.aim + (spec.volleys - 1) * spec.volleyGap + spec.hold) this._endOrder();
  }

  // The first few orders: say what the lanes are for.
  _coach(o) {
    if (o.coached || o.kind === 'forged' || this._ordered > MAXIM.orders.coached) return;
    o.coached = true;
    this._taunt(this.lines.coach, this.lines.coachPrefix);
  }

  // Set every member's post and aim. Posts stay where the ship was when the order came; the
  // aim follows the ship, a whole rank at a time so the lanes stay parallel.
  _post(o) {
    const spec = MAXIM.orders[o.kind];
    const n = o.members.length;
    const put = (h, x, y, aim) => {
      h.post = { x, y };
      wrap(h.post, this._bounds);
      h.aim = aim;
    };
    const aimFrom = (x, y) => {
      const d = delta({ x, y }, this._shipAt, this._bounds);
      return Math.atan2(d.y, d.x);
    };
    if (o.kind === 'broadside') {
      // A line across `dir`, firing at the ship, with one empty place to slip through.
      const slots = n + (o.gap ? 1 : 0);
      const aim = aimFrom(o.at.x + Math.cos(o.dir) * spec.dist, o.at.y + Math.sin(o.dir) * spec.dist);
      o.members.forEach((h, i) => {
        const u = (i + (o.gap && i >= o.gap ? 1 : 0) - (slots - 1) / 2) * spec.spacing;
        const c = Math.cos(o.dir), s = Math.sin(o.dir);
        put(h, o.at.x + c * spec.dist - s * u, o.at.y + s * spec.dist + c * u, aim);
      });
    } else if (o.kind === 'pincer') {
      // Two ranks either side of the ship, facing each other.
      const c = Math.cos(o.dir), s = Math.sin(o.dir);
      const aims = [1, -1].map(side => aimFrom(o.at.x + side * c * spec.dist, o.at.y + side * s * spec.dist));
      const ranks = Math.ceil(n / 2);
      o.members.forEach((h, i) => {
        const side = i % 2 ? -1 : 1;
        const u = (Math.floor(i / 2) - (ranks - 1) / 2) * spec.spacing;
        put(h, o.at.x + side * c * spec.dist - s * u, o.at.y + side * s * spec.dist + c * u, aims[i % 2]);
      });
    } else if (o.kind === 'ram') {
      o.members.forEach((h, i) => {
        const a = o.dir + (i - (n - 1) / 2) * spec.arc;
        const x = o.at.x + Math.cos(a) * spec.dist, y = o.at.y + Math.sin(a) * spec.dist;
        put(h, x, y, aimFrom(x, y));
      });
    } else { // forged: all round the flagship, guns inward
      o.members.forEach((h, i) => {
        const a = this.angle + ((i + 0.5) / n) * Math.PI * 2;
        const p = this._offHull(a, spec.out);
        const local = a - this.angle;
        const at = this._local(Math.cos(local) * this.radius * MAXIM.hullSpine, 0); // the nearest bit of hull
        const d = delta(p, at, this._bounds);
        put(h, p.x, p.y, Math.atan2(d.y, d.x));
      });
    }
  }

  // One after another: aim, lock, go.
  _runRam(o, bounds) {
    const R = MAXIM.orders.ram;
    if (!o.queue) o.queue = [...o.members];
    let busy = false;
    o.queue.forEach((h, i) => {
      if (!o.members.includes(h) || o.launched.has(h)) { if (h.charge && o.members.includes(h)) busy = true; return; }
      busy = true;
      const at = R.aim + i * R.stagger;
      if (o.t < at - R.lock) {
        const d = delta(h.pos, this._shipAt, bounds);
        h.aim = Math.atan2(d.y, d.x);
      } else if (o.t >= at) {
        o.launched.add(h);
        h.charge = { angle: h.aim, left: R.range, clear: false };
        this.emit({ type: 'sfx', name: 'whipCrack' });
      }
    });
    if (busy) { o.doneAt = null; return; }
    o.doneAt ??= o.t;
    if (o.t - o.doneAt >= R.hold) this._endOrder();
  }

  // --- shooting --------------------------------------------------------------------

  // An escort's shot along its aim. `fleet` marks it as one that can hit him.
  _fleetShot(h, forged) {
    const B = MAXIM.orders.bullet;
    this.fire(h.aim, { from: h.pos, speed: B.speed, color: forged ? MAXIM.orders.forged.color : B.color });
    const shot = this._shots[this._shots.length - 1];
    shot.radius = B.radius;
    shot.maxDistance = B.range;
    shot.maxAge = B.range / B.speed + 1;
    shot.fleet = { boss: this, by: h, forged, clear: false };
  }

  _fan(from, aim, shots, arc) {
    for (let i = 0; i < shots; i++) {
      this.fire(aim + (shots > 1 ? i / (shots - 1) - 0.5 : 0) * arc, { from, color: MAXIM.trimColor });
    }
  }

  // A homing missile (the game flies it), which can come back to him.
  _launch(from, by = null, angle = null) {
    if (!this._target) return;
    const d = delta(from, this._target.pos, this._bounds);
    const a = angle ?? Math.atan2(d.y, d.x);
    const v = BOMBER.missile.speed * 0.5;
    this.emit({ type: 'fireMissile', missile: {
      pos: { x: from.x, y: from.y }, vel: { x: Math.cos(a) * v, y: Math.sin(a) * v },
      angle: a, age: 0, radius: BOMBER.missile.radius, bomberId: by?.id ?? null, dead: false,
      fleet: { boss: this, by, clear: false },
    } });
  }

  // --- friendly fire -----------------------------------------------------------------

  // Whatever his side fired or flew that has reached him, or one of his own. A shot has to
  // get clear of the hull it started over before it can hit it.
  _friendlyFire(bounds, bullets, missiles) {
    const F = MAXIM.friendly;
    for (const b of bullets) {
      if (b.dead || b.fleet?.boss !== this) continue;
      if (this.overlaps(b, bounds)) {
        if (!b.fleet.clear) continue;
        b.dead = true;
        this._hitByOwn(!b.fleet.forged ? F.bullet : this.mode === 'mutiny' ? F.mutiny : F.forged, b.pos, { forged: b.fleet.forged });
        if (this.dying) return;
        continue;
      }
      b.fleet.clear = true;
      const h = this._fleet.find(h => h !== b.fleet.by && h.hp > 0 && circlesOverlap(b, h, bounds));
      if (h) { b.dead = true; this._hurtEscort(h, F.escort, b.pos); }
    }
    for (const m of missiles) {
      if (m.dead || m.fleet?.boss !== this) continue;
      const hull = this.overlaps(m, bounds);
      const mates = this._fleet.filter(h => h.hp > 0 && circlesOverlap(m, h, bounds));
      if (!hull && !mates.length && m.age >= MAXIM.missile.arm) m.fleet.clear = true;
      if (!m.fleet.clear || (!hull && !mates.length)) continue;
      m.dead = true;
      this.emit({ type: 'blast', at: { ...m.pos }, radius: 22 });
      const blast = { pos: m.pos, radius: F.blastRadius };
      for (const h of this._fleet) if (h.hp > 0 && circlesOverlap(blast, h, bounds)) this._hurtEscort(h, F.blastEscort, h.pos);
      if (hull) this._hitByOwn(F.missile, m.pos, { big: true });
      if (this.dying) return;
    }
    for (const h of this._fleet) {
      if (!h.charge || h.hp <= 0) continue;
      if (this.overlaps(h, bounds)) {
        if (!h.charge.clear) continue;
        h.hp = 0; // the game blows it up
        this._hitByOwn(F.ram, h.pos, { big: true });
        if (this.dying || this.mode === 'alone') return; // the rest have warped out
        continue;
      }
      h.charge.clear = true;
      const other = this._fleet.find(o => o !== h && o.hp > 0 && circlesOverlap(h, o, bounds));
      if (other && h.charge.left < MAXIM.orders.ram.range - 60) { // not its neighbour, on the way out
        h.hp = 0;
        this._hurtEscort(other, F.ramEscort, other.pos);
      }
    }
  }

  _hurtEscort(h, damage, at) {
    h.hp -= damage;
    h.hitFlash = BOSS.part.hitFlashDuration;
    this.emit({ type: 'sparks', at: { ...at }, count: 6 });
  }

  _hitByOwn(damage, at, { big = false, forged = false } = {}) {
    const F = MAXIM.friendly;
    this._popups.push({ pos: { x: at.x, y: at.y }, text: `-${damage}`, t: 0 });
    this.emit({ type: 'sparks', at: { ...at }, count: big ? 24 : 10, color: MAXIM.trimColor });
    this.emit({ type: 'sfx', name: big ? 'shellBreak' : 'stoneKnock' });
    if (big) this.emit({ type: 'shake', px: F.shake });
    if (this._tauntT <= 0 && !forged && this.mode !== 'alone') {
      const lines = this.lines.friendly;
      this._taunt(lines[this._friendlyLine++ % lines.length]);
      this._tauntT = F.tauntGap;
    }
    this.hit(damage, { force: true });
    if (this.dying || this.breachT > 0 || this.mode === 'mutiny') return;
    this._crack += damage;
    if (this._crack >= MAXIM.breach.at) this._breach();
  }

  // His own side has holed the armour: for a while the player's shots count in full.
  _breach() {
    this._crack = 0;
    this.breachT = MAXIM.breach.time;
    this.emit({ type: 'sfx', name: 'shellBreak' });
    this.emit({ type: 'shake', px: MAXIM.breach.shake });
    if (this._breaches++ === 0) this._taunt(this.lines.breachCoach, this.lines.coachPrefix);
    else this._taunt(this.lines.breach);
  }

  // --- Vex's beacons -------------------------------------------------------------------

  _updateCode(dt, bounds) {
    const last = this.mode === 'alone' && this.finale;
    if (this.mode !== 'fleet' && !last) return;
    const C = MAXIM.codes;
    if (this.code) {
      this.code.t += dt;
      if (this.overlaps({ pos: this.code.pos, radius: C.clearHull }, bounds)) { // pushed along ahead of the hull
        const d = delta(this.pos, this.code.pos, bounds);
        const len = dist(d) || 1;
        this.code.pos.x += d.x / len * C.pushed * dt;
        this.code.pos.y += d.y / len * C.pushed * dt;
        wrap(this.code.pos, bounds);
      }
      const near = this._target && circlesOverlap({ pos: this.code.pos, radius: C.radius }, this._target, bounds);
      if (near && last) {
        this.emit({ type: 'sparks', at: { ...this.code.pos }, count: 60, color: C.color });
        this._startMutiny();
      } else if (near && this._fleet.length) {
        this.emit({ type: 'sparks', at: { ...this.code.pos }, count: 24, color: C.color });
        this.code = null;
        this._codeT = C.gap;
        this._give('forged');
      } else if (this.code.t >= C.life) {
        this.code = null;
        this._codeT = last ? C.lastGap : C.missedGap;
      }
      return;
    }
    this._codeT -= dt;
    if (this._codeT > 0 || !this._target || (!last && !this._fleet.length) || this.order?.kind === 'forged') return;
    for (let i = 0; i < 30; i++) {
      const pos = {
        x: C.margin + Math.random() * (bounds.width - 2 * C.margin),
        y: C.margin + Math.random() * (bounds.height - 2 * C.margin),
      };
      const away = dist(delta(pos, this._target.pos, bounds));
      if (away < C.minShip || away > C.maxShip) continue;
      if (this.overlaps({ pos, radius: C.minHull }, bounds)) continue;
      this.code = { pos, t: 0 };
      if (this._codesSeen++ === 0 && !last) this._taunt(this.lines.vex, this.lines.vexPrefix);
      this.emit({ type: 'sfx', name: 'beamCharge' });
      return;
    }
  }

  // --- the last stand --------------------------------------------------------------------

  _lastStand() {
    if (this.mode === 'alone' || this.mode === 'mutiny') return;
    this._dismiss();
    this._setMode('alone');
    this._taunt(this.lines.alone);
  }

  // The fleet leaves.
  _dismiss() {
    this.emit({ type: 'dismissHostiles', hostiles: this._fleet.filter(h => h.hp > 0) });
    this._fleet = [];
    this._incoming = [];
    this.reserves = [];
    this.order = null;
    this.code = null;
  }

  // The last beacon reaches everyone who ever served under him.
  _finale() {
    if (this.finale) return;
    this.finale = true;
    this.code   = null;
    this._codeT = MAXIM.codes.lastFirst;
    this._taunt(this.lines.lastBeacon, this.lines.vexPrefix);
  }

  _startMutiny() {
    this.code   = null;
    this.attack = null;
    this.breachT = 0;
    this._setMode('mutiny');
    this._callMutineers();
    this.emit({ type: 'sfx', name: 'bugle', args: ['forged'] });
    this._taunt(this.lines.mutiny);
  }

  _callMutineers() {
    this.reserves = [...MAXIM.fleet.mutineers];
    while (this.reserves.length) this._callEscort();
  }

  // They're back, and they aren't his: volley after volley until he's done.
  _mutiny(dt, bounds) {
    if (this.order) this._runOrder(dt, bounds);
    else if (this._incoming.length) return;
    else if (this._fleet.length) this._give('forged');
    else this._callMutineers();
  }

  _fightAlone(dt, bounds) {
    const A = MAXIM.alone;
    this._burnT -= dt;
    if (this._burnT <= 0) { // the hull burns, more the nearer he is to done
      const left = this.hp / this.maxHp / this.lines.phases[1].at;
      this._burnT = A.burn.min + (A.burn.max - A.burn.min) * Math.min(1, left);
      const at = this._local((Math.random() * 2 - 1) * this.radius * MAXIM.hullSpine, (Math.random() * 2 - 1) * this.radius * MAXIM.hullBeam * 0.8);
      this.emit({ type: 'sparks', at, count: A.burn.count, color: MAXIM.flameColor });
    }
    if (!this.attack) {
      this._attackT -= dt;
      if (this._attackT > 0 || !this._target) return;
      const kind = ['broadside', 'missiles', 'fan'][this._attackN++ % 3];
      this.attack = { kind, t: 0, volley: 0, aim: this._aim(bounds) };
      this.emit({ type: 'sfx', name: 'bugle', args: [kind] }); // he gives himself the order
      if (kind !== 'missiles') this.emit({ type: 'sfx', name: 'beamCharge' });
    }
    const a = this.attack;
    a.t += dt;
    let done = false;
    if (a.kind === 'broadside') {
      const B = A.broadside;
      if (a.t >= B.aim + a.volley * B.volleyGap) {
        for (const p of this._ports()) this.fire(p.angle, { from: p, color: MAXIM.trimColor });
        done = ++a.volley >= B.volleys;
      }
    } else if (a.kind === 'missiles') {
      for (let i = 0; i < A.missiles; i++) {
        const side = i % 2 ? 1 : -1;
        this._launch(this._local(-this.radius * 0.3, side * this.radius * MAXIM.hullBeam), null, this.angle + side * Math.PI / 2);
      }
      done = true;
    } else {
      if (a.t < A.fan.aim / 2) a.aim = this._aim(bounds);
      if (a.t >= A.fan.aim) { this._fan(this._bow(), a.aim, A.fan.shots, A.fan.arc); done = true; }
    }
    if (done) { this.attack = null; this._attackT = A.interval; }
  }

  _bow() { return this._local(this.radius * 0.6, 0); }

  _aim(bounds) {
    const d = delta(this._bow(), this._shipAt, bounds);
    return Math.atan2(d.y, d.x);
  }

  // The gun ports down both flanks: { x, y, angle }.
  _ports() {
    const A = MAXIM.alone;
    const out = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < A.ports; i++) {
        const x = (i / (A.ports - 1) - 0.5) * 2 * A.portSpan * this.radius;
        out.push({ ...this._local(x, side * this.radius * MAXIM.hullBeam), angle: this.angle + side * Math.PI / 2 });
      }
    }
    return out;
  }

  // --- hooks ---------------------------------------------------------------------------------

  onPhase(index) {
    if (index === 0) this._callLast();
    else if (index === 1) this._lastStand();
    else if (index === 2) this._finale();
  }

  // He sends for the last of his ships.
  _callLast() {
    if (this._lastCalled || this.mode === 'alone') return;
    this._lastCalled = true;
    this.reserves.push(...MAXIM.fleet.lastShips);
    this._topUp();
    if (this.mode === 'speech') this._interrupt(); // the dev key
    this._taunt(this.lines.lastShips);
  }

  onDeath() {
    this.emit({ type: 'music', track: 'silence' });
    this.spin = Math.random() < 0.5 ? -0.3 : 0.3; // the death tumble's direction
    this._dismiss();
    this.attack = null;
    this.deathTimer = MAXIM.pod.dying;
  }

  // The escape pod: out of the bridge, away from the ship, and his own debris after it.
  _updatePod(dt, bounds, { target = null, bullets = [] } = {}) {
    const P = MAXIM.pod;
    const t = P.dying - this.deathTimer;
    if (!this.pod) {
      if (t < P.launch) return;
      const d = delta(this._shipAt, this.pos, bounds); // off the flank away from the ship
      const side = Math.cos(Math.atan2(d.y, d.x) - this.angle - Math.PI / 2) < 0 ? -1 : 1;
      const a = this.angle + side * Math.PI / 2;
      this.pod = { pos: { ...this.pos }, angle: a, vel: { x: Math.cos(a) * P.speed, y: Math.sin(a) * P.speed }, done: false };
      this.emit({ type: 'sfx', name: 'vent' });
      return;
    }
    const pod = this.pod;
    if (pod.done) return;
    pod.pos.x += pod.vel.x * dt;
    pod.pos.y += pod.vel.y * dt;
    wrap(pod.pos, bounds);
    const body = { pos: pod.pos, radius: P.radius };
    const shot = bullets.find(b => !b.dead && circlesOverlap(b, body, bounds));
    const caught = shot || (target && circlesOverlap(target, body, bounds));
    if (!caught && t < P.hitAt) return;
    pod.done = true;
    if (shot) shot.dead = true;
    this.emit({ type: 'blast', at: { ...pod.pos }, radius: P.radius * 2.5 });
    this.emit({ type: 'sparks', at: { ...pod.pos }, count: 30, color: MAXIM.trimColor });
    if (caught) {
      this.emit({ type: 'loot', at: { ...pod.pos }, loot: P.loot });
      this._taunt(this.lines.caught);
    }
  }

  // --- drawing -----------------------------------------------------------------

  draw(ctx, bounds) {
    if (this.vulnerable) this._drawLanes(ctx, bounds);
    super.draw(ctx, bounds);
    if (this.vulnerable) this._drawTurned(ctx, bounds);
    if (this.vulnerable) this._drawOrder(ctx, bounds);
    if (this.code) this._drawCode(ctx, bounds);
    if (this.pod && !this.pod.done) this._drawPod(ctx, bounds);
    this._drawPopups(ctx, bounds);
  }

  // Where the escorts (or his own guns) are about to fire: dashed while they aim, solid once
  // locked. A lane that runs into the hull turns gold: that one is going to hit him.
  _drawLanes(ctx, bounds) {
    const O = MAXIM.orders;
    const o = this.order;
    const lanes = [];
    if (o && !(O[o.kind].volleys && o.volley >= O[o.kind].volleys)) {
      const color = o.kind === 'forged' ? O.forged.color : o.kind === 'ram' ? '#f44' : O.bullet.color;
      for (const h of o.members) {
        if (h.charge || o.launched.has(h) || h.aim === null || !h.post) continue;
        if (isBomber(h) && o.kind !== 'forged') continue; // missiles home
        if (o.step === 'form' && dist(delta(h.pos, h.post, bounds)) > O.laneNear) continue; // still flying in
        const len = o.kind === 'ram' ? O.ram.range : O.bullet.range;
        const reach = this._laneHit(h.pos, h.aim, len, bounds);
        lanes.push({ from: h.pos, angle: h.aim, len: reach ?? len, color: reach === null ? color : O.laneHotColor, hot: reach !== null, solid: o.locked });
      }
    }
    if (this.attack?.kind === 'broadside') {
      for (const p of this._ports()) lanes.push({ from: p, angle: p.angle, len: BOSS.bullet.maxDistance, color: MAXIM.trimColor });
    } else if (this.attack?.kind === 'fan') {
      const F = MAXIM.alone.fan;
      for (const s of [-0.5, 0.5]) lanes.push({ from: this._bow(), angle: this.attack.aim + s * F.arc, len: 260, color: MAXIM.trimColor });
    }
    if (!lanes.length) return;
    ctx.save();
    ctx.setLineDash(O.laneDash);
    ctx.lineDashOffset = -this._clock * 60;
    for (const l of lanes) {
      ctx.strokeStyle = l.color;
      ctx.setLineDash(l.solid ? [] : O.laneDash);
      ctx.globalAlpha = l.hot ? Math.min(1, O.laneAlpha * 2) : O.laneAlpha;
      drawAtWrappedPositions(l.from, l.len, bounds, (x, y) => {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(l.angle) * l.len, y + Math.sin(l.angle) * l.len);
        ctx.stroke();
      });
    }
    ctx.restore();
  }

  // How far along a lane the hull is, or null if it misses (starting over it doesn't count).
  _laneHit(from, angle, len, bounds) {
    const probe = { pos: { x: 0, y: 0 }, radius: MAXIM.orders.bullet.radius };
    let clear = false;
    for (let d = 0; d <= len; d += 14) {
      probe.pos.x = from.x + Math.cos(angle) * d;
      probe.pos.y = from.y + Math.sin(angle) * d;
      wrap(probe.pos, bounds);
      if (!this.overlaps(probe, bounds)) clear = true;
      else if (clear) return d;
    }
    return null;
  }

  // HULL BREACH, or the order he just gave, flying over the hull, blinking until the fleet has formed up.
  _drawOrder(ctx, bounds) {
    const o = this.order;
    const breached = this.breachT > 0;
    const mutiny = this.mode === 'mutiny';
    const self = this.mode === 'alone' ? this.attack?.kind : null; // an order to himself
    if (!breached && !o && !mutiny && !self) return;
    if ((breached || mutiny || o?.step === 'form') && Math.sin(this._clock * 14) < -0.3) return;
    const text = mutiny ? 'MUTINY' : breached ? 'HULL BREACH' : { broadside: 'BROADSIDE', pincer: 'PINCER', ram: 'RAMMING SPEED', forged: 'TARGET: FLAGSHIP', missiles: 'MISSILES', fan: 'FIRE AT WILL' }[self ?? o.kind];
    ctx.save();
    ctx.fillStyle = breached ? MAXIM.breach.color : mutiny || o?.kind === 'forged' ? MAXIM.orders.forged.color : MAXIM.trimColor;
    ctx.font = MAXIM.orderFont;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawAtWrappedPositions(this.pos, 110, bounds, (x, y) => {
      const w = ctx.measureText(text).width + 14;
      ctx.save();
      ctx.fillStyle = CANVAS.background;
      ctx.fillRect(x - w / 2, y - 15, w, 30);
      ctx.strokeStyle = this.color;
      ctx.strokeRect(x - w / 2, y - 15, w, 30);
      ctx.restore();
      ctx.fillText(text, x, y + 1);
    });
    ctx.restore();
  }

  // Rings round the escorts that are taking their orders from a beacon.
  _drawTurned(ctx, bounds) {
    if (this.order?.kind !== 'forged') return;
    ctx.save();
    ctx.strokeStyle = MAXIM.codes.color;
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(this._clock * 12);
    for (const h of this.order.members) {
      if (h.hp <= 0) continue;
      const r = h.radius + MAXIM.codes.ring;
      drawAtWrappedPositions(h.pos, r, bounds, (x, y) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
      });
    }
    ctx.restore();
  }

  _drawCode(ctx, bounds) {
    const C = MAXIM.codes;
    const { pos, t } = this.code;
    if (C.life - t < 3 && Math.sin(t * 16) < 0) return; // about to go
    ctx.save();
    ctx.strokeStyle = C.color;
    ctx.fillStyle = C.color;
    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawAtWrappedPositions(pos, C.radius * 3, bounds, (x, y) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = t * 0.8 + i * Math.PI / 3;
        ctx.lineTo(x + Math.cos(a) * C.radius, y + Math.sin(a) * C.radius);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.fillText('V', x, y + 1);
      const p = (t * 0.9) % 1;
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.beginPath();
      ctx.arc(x, y, C.radius * (1 + 2 * p), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }

  // The pod, still talking, and the chunk of hull catching up with it.
  _drawPod(ctx, bounds) {
    const P = MAXIM.pod;
    const { pos, angle } = this.pod;
    const t = P.dying - this.deathTimer;
    const back = P.debrisFrom * Math.max(0, 1 - (t - P.launch) / (P.hitAt - P.launch));
    ctx.save();
    drawAtWrappedPositions(pos, P.debrisFrom + 30, bounds, (x, y) => {
      ctx.strokeStyle = P.color;
      ctx.beginPath();
      ctx.arc(x, y, P.radius, 0, Math.PI * 2);
      ctx.moveTo(x + P.radius * 0.45, y);
      ctx.arc(x, y, P.radius * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = MAXIM.flameColor;
      ctx.beginPath();
      const c = Math.cos(angle), s = Math.sin(angle);
      const flame = P.radius * (1.8 + 0.5 * Math.sin(this._clock * 30));
      ctx.moveTo(x - c * P.radius - s * 4, y - s * P.radius + c * 4);
      ctx.lineTo(x - c * flame, y - s * flame);
      ctx.lineTo(x - c * P.radius + s * 4, y - s * P.radius - c * 4);
      ctx.stroke();
      ctx.save();
      ctx.translate(x - c * back, y - s * back);
      ctx.rotate(this._clock * 6);
      ctx.strokeStyle = this.color;
      ctx.beginPath();
      ctx.moveTo(-14, -5); ctx.lineTo(10, -9); ctx.lineTo(15, 4); ctx.lineTo(-3, 9);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }

  _drawPopups(ctx, bounds) {
    if (!this._popups.length) return;
    const P = MAXIM.friendly.popup;
    ctx.save();
    ctx.fillStyle = P.color;
    ctx.font = P.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of this._popups) {
      ctx.globalAlpha = 1 - p.t / P.life;
      drawAtWrappedPositions(p.pos, 20, bounds, (x, y) => ctx.fillText(p.text, x, y));
    }
    ctx.restore();
  }

  // The Necessary Order, bow along +x: an armoured hull, three gun turrets, the bridge, the
  // signal mast and its flag, a row of medal ribbons, and the engines. Stroke colour is set.
  drawBody(ctx, x, y) {
    const M = MAXIM;
    const r = this.radius;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.angle);
    ctx.save();
    ctx.scale(r, r);
    ctx.lineWidth = ctx.lineWidth / r;
    poly(ctx, HULL);
    poly(ctx, DECK);
    ctx.beginPath(); // armour seams
    for (const sx of [-0.62, -0.3, 0.3, 0.56]) {
      const w = sx > 0.5 ? 0.17 : 0.2;
      ctx.moveTo(sx, -w); ctx.lineTo(sx, -w + 0.06);
      ctx.moveTo(sx, w);  ctx.lineTo(sx, w - 0.06);
    }
    // The gun ports.
    for (const side of [-1, 1]) {
      for (let i = 0; i < M.alone.ports; i++) {
        const px = (i / (M.alone.ports - 1) - 0.5) * 2 * M.alone.portSpan;
        ctx.moveTo(px - 0.015, side * 0.2); ctx.lineTo(px - 0.015, side * 0.225);
        ctx.moveTo(px + 0.015, side * 0.2); ctx.lineTo(px + 0.015, side * 0.225);
      }
    }
    ctx.stroke();
    ctx.strokeRect(-0.2, -0.085, 0.26, 0.17); // the bridge
    ctx.strokeRect(-0.12, -0.05, 0.12, 0.1);

    // Cracks: more of them the closer the hull is to a breach, and all alight during one.
    const open = this.breachT > 0;
    const cracks = open ? CRACKS.length : Math.floor(CRACKS.length * this._crack / M.breach.at);
    if (cracks > 0 && !this.dying) {
      ctx.save();
      ctx.strokeStyle = M.breach.color;
      if (open) { ctx.lineWidth *= 1.8; ctx.globalAlpha = 0.65 + 0.35 * Math.sin(this._clock * 18); }
      ctx.beginPath();
      for (const pts of CRACKS.slice(0, cracks)) pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
      ctx.restore();
    }

    // Turrets follow the ship.
    const d = delta(this.pos, this._shipAt, this._bounds);
    const aim = Math.atan2(d.y, d.x) - this.angle;
    for (const tx of [0.6, 0.34, -0.46]) {
      ctx.beginPath();
      ctx.arc(tx, 0, 0.05, 0, Math.PI * 2);
      for (const o of [-0.018, 0.018]) {
        ctx.moveTo(tx + Math.cos(aim) * 0.05 - Math.sin(aim) * o, Math.sin(aim) * 0.05 + Math.cos(aim) * o);
        ctx.lineTo(tx + Math.cos(aim) * 0.12 - Math.sin(aim) * o, Math.sin(aim) * 0.12 + Math.cos(aim) * o);
      }
      ctx.stroke();
    }

    ctx.save(); // lit windows round the bridge
    ctx.strokeStyle = M.windowColor;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      for (const side of [-1, 1]) {
        ctx.moveTo(-0.17 + i * 0.045, side * 0.07);
        ctx.lineTo(-0.15 + i * 0.045, side * 0.07);
      }
    }
    ctx.stroke();
    ctx.restore();

    ctx.save(); // medals
    M.ribbons.forEach((color, i) => {
      ctx.strokeStyle = color;
      ctx.strokeRect(0.12 + (i % 3) * 0.05, i < 3 ? -0.125 : 0.09, 0.035, 0.03);
    });
    ctx.restore();

    // The signal mast: its lamp flashes while an order is going out.
    const calling = this.order?.step === 'form';
    ctx.save();
    ctx.strokeStyle = this.order?.kind === 'forged' ? M.orders.forged.color : M.trimColor;
    ctx.beginPath();
    ctx.arc(-0.27, 0, 0.022, 0, Math.PI * 2);
    if (calling) {
      const p = (this._clock * 2.5) % 1;
      ctx.moveTo(-0.27 + 0.03 + p * 0.12, 0);
      ctx.arc(-0.27, 0, 0.03 + p * 0.12, 0, Math.PI * 2);
    }
    const wave = Math.sin(this._clock * 6) * 0.012;
    ctx.moveTo(-0.27, 0); ctx.lineTo(-0.36, -0.03 + wave); ctx.lineTo(-0.36, 0.03 + wave); ctx.closePath();
    ctx.stroke();
    ctx.restore();

    if (!this.dying) {
      ctx.save();
      ctx.strokeStyle = M.flameColor;
      ctx.beginPath();
      for (const o of [-0.1, 0, 0.1]) {
        const len = 0.07 + 0.03 * Math.sin(this._clock * 21 + o * 40);
        ctx.moveTo(-0.96, o - 0.025);
        ctx.lineTo(-0.96 - len, o);
        ctx.lineTo(-0.96, o + 0.025);
      }
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Her name, readable whichever way she points.
    ctx.save();
    if (Math.cos(this.angle) < 0) ctx.rotate(Math.PI);
    ctx.fillStyle = this.color;
    ctx.font = M.nameFont;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('THE NECESSARY ORDER', 0, r * 0.155);
    ctx.restore();
    ctx.restore();
  }

  outline() {
    const c = Math.cos(this.angle), s = Math.sin(this.angle);
    const pts = HULL.map(([px, py]) => ({ x: (px * c - py * s) * this.radius, y: (px * s + py * c) * this.radius }));
    return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
  }
}

// Hull and deck outlines, x r, bow along +x.
const HULL = [[1, 0], [0.86, -0.1], [0.62, -0.17], [0.45, -0.2], [-0.8, -0.2], [-0.96, -0.14], [-0.96, 0.14], [-0.8, 0.2], [0.45, 0.2], [0.62, 0.17], [0.86, 0.1]];
const DECK = [[0.84, 0], [0.6, -0.12], [-0.78, -0.14], [-0.86, -0.08], [-0.86, 0.08], [-0.78, 0.14], [0.6, 0.12]];

const CRACKS = [
  [[0.2, -0.2], [0.24, -0.13], [0.19, -0.08], [0.25, -0.01]],
  [[-0.55, 0.2], [-0.5, 0.12], [-0.57, 0.06], [-0.52, -0.02]],
  [[0.5, 0.19], [0.46, 0.11], [0.52, 0.05], [0.47, -0.02]],
  [[-0.7, -0.2], [-0.66, -0.12], [-0.73, -0.06], [-0.68, 0.01]],
  [[0.02, 0.2], [0.07, 0.13], [0.1, 0.05], [0.16, 0.02]],
  [[-0.32, -0.2], [-0.37, -0.12], [-0.31, -0.07], [-0.4, 0.0]],
];

function isBomber(h) { return h instanceof Bomber; }

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.stroke();
}

function angleDiff(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
function dist(d) { return Math.hypot(d.x, d.y); }
