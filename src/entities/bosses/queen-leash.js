import { QUEEN, BOSS } from '../../config.js';
import { BossPart } from '../boss.js';
import { drawMaw } from './queen-art.js';
import { drawAtWrappedPositions, wrap } from '../../utils/canvas.js';
import { wrappedDelta as delta } from '../../utils/collision.js';

// The end of the L35 Queen's fight, as a mixin for queen.js. Three more acts:
//  'through'  the holes tear into one and she is dragged through it: a hand the size of a
//             small moon, an eye in its palm, and Space Command's transmitter bolted to it.
//  'leash'    the transmitter orders her about in the Captain's voice, and each order is the
//             warning for what she does (`order`): burn, hold, swarm, feed. Nothing hurts
//             her; the three bolts can be broken. Her hp is what's left of them. Each one
//             frees some of her brood (`children`), who go for the next bolt. Only teeth
//             kill: the ship bounces off her, unless her palm is a mouth (`_mawBites`).
//  'free'     the transmitter floats off and everything stops. She gives back what she took,
//             opens a way out and leaves by it (`peaceful`: no explosion). The game puts the
//             real exit where she went.
export const withLeash = (Base) => class extends Base {
  constructor(...args) {
    super(...args);
    this.size     = 0;      // 0..1: how far through she is
    this.maw      = 0;      // 0 her palm is an eye → 1 it's a mouth
    this.order    = { name: null, state: 'rest', t: 0, n: 0, count: 0 };
    this.children = [];     // freed drones: { pos, vel, angle, wait }
    this.box      = null;   // the transmitter, once it has come off: { pos, vel, angle }
    this.gone     = false;
    this._heal    = 0;      // 0..1: her colour turning as she's freed
  }

  get freed()    { return this.act === 'free'; }
  get peaceful() { return this.freed; }
  get finished() { return this.gone || super.finished; }
  get vulnerable() { return super.vulnerable && this.act !== 'through' && this.act !== 'free'; }

  // ---- Through ------------------------------------------------------------

  _startThrough() {
    if (this.claw.held) this._letGo(false);
    this.claw.hole = this.brood.hole = this.mouth.hole = null;
    this.claw.len = this.mouth.up = this.eye.up = this.choked = 0;
    this.eye.hole = this.eye.next = this.lure = null;
    this.eye.wince = this.eye.lid = 0;
    this._pulses = [];
    this._inside.clear();
    for (const h of this.holes) h.from = { ...h.pos };
    const T = QUEEN.through;
    this.emit({ type: 'protectShip', time: T.gather + T.emerge + T.protect });
    this.emit({ type: 'sfx', name: 'riftOpen' });
    this._coach('through');
    this._setAct('through');
  }

  _through(dt, bounds, { target, asteroids }) {
    const T = QUEEN.through;
    this.pos.x = bounds.width / 2;
    this.pos.y = bounds.height / 2;
    if (this.actT < T.gather) { // the holes circle in on each other
      const k = (this.actT / T.gather) ** 2;
      for (const h of this.holes) {
        const x = h.from.x - this.pos.x, y = h.from.y - this.pos.y;
        const a = k * T.twist;
        h.pos.x = this.pos.x + (x * Math.cos(a) - y * Math.sin(a)) * (1 - k);
        h.pos.y = this.pos.y + (x * Math.sin(a) + y * Math.cos(a)) * (1 - k);
        h.glow = 1;
      }
      this.emit({ type: 'shake', px: T.rumble * k });
      return;
    }
    if (this.actT - dt < T.gather) {
      this.holes = [];
      this.playTrack(BOSS.roster.queen.leashMusic[0]);
      this.emit({ type: 'sfx', name: 'implode' });
      this.emit({ type: 'sfx', name: 'screech' });
      this.emit({ type: 'shake', px: T.shake });
      this.emit({ type: 'sparks', at: { ...this.pos }, count: T.sparks, color: this.color });
      this.emit({ type: 'crumbleAsteroids', rocks: [...asteroids] });
    }
    const k = Math.min(1, (this.actT - T.gather) / T.emerge);
    this.size = 1 - (1 - k) ** 3;
    this._look(target, bounds);
    this._keepOff(target, bounds);
    if (k < 1) return;
    const L = QUEEN.leash;
    for (const a of L.bolt.at) {
      this.parts.push(new Bolt(this, {
        id: 'bolt', offset: { x: Math.cos(a) * L.bolt.from, y: Math.sin(a) * L.bolt.from },
        radius: L.bolt.radius, hp: L.bolt.hp, color: L.bolt.color,
      }));
    }
    this.spin = L.spin;
    this.order.t = L.firstOrder;
    this._coach('leash');
    this._setAct('leash');
  }

  // ---- On the leash -------------------------------------------------------

  _leash(dt, bounds, ctx) {
    const L = QUEEN.leash;
    const { target } = ctx;
    this._ship = target;
    this._look(target, bounds);
    this.eye.wince = Math.max(0, this.eye.wince - dt / QUEEN.eye.winceTime);
    this._obey(dt, bounds, ctx);
    this._moveClaw(dt, bounds, ctx);
    const feeding = this.order.name === 'feed' && this.order.state === 'do';
    const want = feeding || this.claw.held ? 1 : 0;
    this.maw += Math.sign(want - this.maw) * Math.min(Math.abs(want - this.maw), dt / L.mawTime);
    // She drifts after the ship; told to feed, she comes for it.
    const d = target ? delta(this.pos, target.pos, bounds) : { x: 0, y: 0 };
    const dist = Math.hypot(d.x, d.y) || 1;
    const speed = feeding ? L.feed.speed : this.claw.hole ? 0 : L.drift;
    const ease = 1 - Math.pow(L.ease, dt);
    this.vel.x += (d.x / dist * speed - this.vel.x) * ease;
    this.vel.y += (d.y / dist * speed - this.vel.y) * ease;
    if (feeding && target && dist < L.feed.pullRange) {
      target.vel.x -= d.x / dist * L.feed.pull * dt;
      target.vel.y -= d.y / dist * L.feed.pull * dt;
    }
    this._keepOff(target, bounds);
    this._moveChildren(dt, bounds, ctx);
  }

  // The transmitter's orders, in turn: rest → tell (the voice, and a sign of what's
  // coming) → do.
  _obey(dt, bounds, { target, drones = [] }) {
    const L = QUEEN.leash;
    const O = this.order;
    O.t -= dt;
    if (O.state === 'rest') {
      if (O.t > 0 || !target) return;
      O.name = L.orders[O.count % L.orders.length];
      const lines = BOSS.roster.queen.orders[O.name];
      const text = lines[Math.floor(O.count / L.orders.length) % lines.length];
      O.count++;
      O.state = 'tell';
      O.t = L.tell;
      this.emit({ type: 'taunt', prefix: BOSS.roster.queen.voicePrefix, text });
      this.emit({ type: 'sfx', name: 'order' });
      return;
    }
    if (O.state === 'tell') {
      if (O.t > 0) return;
      O.state = 'do';
      O.t = 0;
      O.n = 0;
      if (O.name === 'hold') {
        // The claw again, reaching out of the palm.
        Object.assign(this.claw, { hole: { pos: this.pos, pair: -1, twin: null, glow: 0 },
          state: 'warn', t: L.holdWarn, len: 0, hp: QUEEN.claw.hp, held: null, lunges: 1 });
      } else if (O.name === 'feed') {
        O.t = L.feed.time;
        this.emit({ type: 'sfx', name: 'belch' });
      }
      return;
    }
    if (O.name === 'burn') {
      if (O.t > 0) return;
      O.t = L.burn.every;
      for (const { x, y, angle } of this._fingertips()) {
        for (const a of L.burn.spread) this.fire(angle + a, { from: { x, y }, speed: L.burn.speed, color: this.color });
      }
      if (++O.n < L.burn.volleys) return;
    } else if (O.name === 'swarm') {
      let room = L.swarm.cap - drones.filter(d => d.owner === this).length;
      for (const at of this._fingertips()) {
        if (room-- <= 0) break;
        wrap(at, bounds);
        this.emit({ type: 'spawnHostile', kind: 'drone', at, entry: { ...QUEEN.brood.drone, owner: this } });
        this.emit({ type: 'sparks', at, count: QUEEN.brood.sparks, color: QUEEN.brood.color });
      }
      this.emit({ type: 'sfx', name: 'gulp' });
    } else if (O.name === 'hold') {
      if (this.claw.hole) return;
    } else if (O.t > 0) return; // feed
    O.state = 'rest';
    O.t = L.rest * (0.5 + 0.5 * this.livingParts.length / L.bolt.at.length); // it shouts more as it's losing
  }

  // Her palm is a mouth right now, and the ship is in it.
  _mawBites(ship, bounds) {
    if (this.act !== 'leash' || this.maw < 1) return false;
    const d = delta(this.pos, ship.pos, bounds);
    return Math.hypot(d.x, d.y) < QUEEN.leash.mawRadius;
  }

  // The ship bounces off her: only the teeth are dangerous.
  _keepOff(ship, bounds) {
    if (!ship || ship === this.claw.held || this.maw >= 1) return;
    const L = QUEEN.leash;
    const d = delta(this.pos, ship.pos, bounds);
    const dist = Math.hypot(d.x, d.y) || 1;
    const edge = L.radius * this.size + ship.radius;
    if (dist >= edge) return;
    const [nx, ny] = [d.x / dist, d.y / dist];
    ship.pos.x = this.pos.x + nx * edge;
    ship.pos.y = this.pos.y + ny * edge;
    wrap(ship.pos, bounds);
    const out = ship.vel.x * nx + ship.vel.y * ny;
    if (out < L.bounce) {
      ship.vel.x += (L.bounce - out) * nx;
      ship.vel.y += (L.bounce - out) * ny;
      if (this.act === 'leash') this.emit({ type: 'sfx', name: 'bounce' });
    }
  }

  _look(target, bounds) {
    if (!target) return;
    const d = delta(this.pos, target.pos, bounds);
    this.eye.look = Math.atan2(d.y, d.x);
  }

  // Her hp is the bolts that are left, on top of nothing.
  hitPart(part, damage) {
    const r = super.hitPart(part, damage);
    const total = QUEEN.leash.bolt.at.length * QUEEN.leash.bolt.hp;
    this.hp = this.leashHp * this.livingParts.reduce((sum, p) => sum + p.hp, 0) / total;
    this.eye.wince = Math.max(this.eye.wince, 0.5);
    return r;
  }

  onPartDestroyed(part) {
    const left = this.livingParts.length;
    this.emit({ type: 'shake', px: QUEEN.leash.bolt.shake });
    if (!left) { this._startFree(); return; }
    this._freeBrood(part.pos);
    this.playTrack(BOSS.roster.queen.leashMusic[QUEEN.leash.bolt.at.length - left]);
    if (left === QUEEN.leash.bolt.at.length - 1) this._coach('children');
    else this.emit({ type: 'taunt', prefix: BOSS.roster.queen.voicePrefix, text: BOSS.roster.queen.losing });
  }

  // Some of the brood changes sides: hers that are about, then new ones from the bolt's wound.
  _freeBrood(at) {
    const turned = (this._brood ?? []).slice(0, QUEEN.child.perBolt);
    if (turned.length) this.emit({ type: 'dismissHostiles', hostiles: turned });
    this._brood = (this._brood ?? []).filter(d => !turned.includes(d));
    for (let i = 0; i < QUEEN.child.perBolt; i++) this._addChild(turned[i]?.pos ?? at);
    this.emit({ type: 'sfx', name: 'childFree' });
  }

  _addChild(at) {
    const a = Math.random() * Math.PI * 2;
    this.children.push({ pos: { ...at }, vel: { x: Math.cos(a) * QUEEN.child.speed, y: Math.sin(a) * QUEEN.child.speed }, angle: a, wait: Math.random() * QUEEN.child.bite });
  }

  // They dive at the bolts, turn about, and dive again. Free, they fly rings round the ship
  // and then round her.
  _moveChildren(dt, bounds, { target }) {
    const C = QUEEN.child;
    const bolts = this.livingParts;
    this.children.forEach((c, i) => {
      c.wait = Math.max(0, c.wait - dt);
      let goal;
      if (bolts.length) goal = bolts[i % bolts.length].pos;
      else {
        const round = target && this.actT < QUEEN.free.speechAt ? target.pos : this.pos;
        const r = round === this.pos ? C.ring * this.size : C.shipRing;
        const a = this._clock * C.ringSpeed + i / this.children.length * Math.PI * 2;
        goal = { x: round.x + Math.cos(a) * r, y: round.y + Math.sin(a) * r };
      }
      const d = delta(c.pos, goal, bounds);
      const dist = Math.hypot(d.x, d.y) || 1;
      if (bolts.length && c.wait <= 0 && dist < C.reach) {
        c.wait = C.bite;
        this.emit({ type: 'sparks', at: { ...c.pos }, count: C.sparks, color: C.color });
        this.hitPart(bolts[i % bolts.length], C.damage);
        c.vel.x = -d.x / dist * C.speed;
        c.vel.y = -d.y / dist * C.speed;
      } else if (c.wait <= C.bite / 2) {
        c.vel.x += d.x / dist * C.accel * dt;
        c.vel.y += d.y / dist * C.accel * dt;
      }
      const v = Math.hypot(c.vel.x, c.vel.y) || 1;
      if (v > C.speed) { c.vel.x *= C.speed / v; c.vel.y *= C.speed / v; }
      c.angle = Math.atan2(c.vel.y, c.vel.x);
      c.pos.x += c.vel.x * dt;
      c.pos.y += c.vel.y * dt;
      wrap(c.pos, bounds);
    });
  }

  // ---- Free ---------------------------------------------------------------

  _startFree() {
    if (this.claw.held) this._letGo(false);
    this.claw.hole = null;
    this.claw.len = 0;
    const a = this.angle + QUEEN.leash.boxAt;
    this.box = { pos: { x: this.pos.x + Math.cos(a) * QUEEN.leash.boxFrom, y: this.pos.y + Math.sin(a) * QUEEN.leash.boxFrom },
      vel: { x: Math.cos(a) * QUEEN.free.boxSpeed, y: Math.sin(a) * QUEEN.free.boxSpeed }, angle: this.angle };
    this._shots = [];
    this.emit({ type: 'protectShip', time: QUEEN.free.total + 1 });
    this.emit({ type: 'sfx', name: 'tetherSnap' });
    this.playTrack('silence');
    this._setAct('free');
  }

  _free(dt, bounds, ctx) {
    const F = QUEEN.free;
    const at = (t) => this.actT >= t && this.actT - dt < t;
    // Whatever was fighting stops.
    for (const b of ctx.enemyBullets ?? []) b.dead = true;
    if (at(dt)) {
      this.emit({ type: 'crumbleAsteroids', rocks: [...ctx.asteroids] });
      this._brood = (ctx.drones ?? []).filter(d => d.owner === this);
      this.emit({ type: 'dismissHostiles', hostiles: this._brood });
      for (const d of this._brood) this._addChild(d.pos);
    }
    const slow = Math.pow(F.drag, dt);
    this.vel.x *= slow;
    this.vel.y *= slow;
    this.spin  *= slow;
    this.maw = Math.max(0, this.maw - dt / QUEEN.leash.mawTime);
    this.eye.wince = 0;
    this._heal = Math.min(1, this._heal + dt / F.healTime);
    this._look(ctx.target, bounds);
    this.box.pos.x += this.box.vel.x * dt;
    this.box.pos.y += this.box.vel.y * dt;
    this.box.angle += F.boxSpin * dt;
    wrap(this.box.pos, bounds);
    if (Math.random() < F.boxSparks * dt) this.emit({ type: 'sparks', at: { ...this.box.pos }, count: 3, color: QUEEN.leash.bolt.color });
    if (at(F.musicAt)) this.playTrack(BOSS.roster.queen.freeMusic);
    if (at(F.speechAt)) this.emit({ type: 'taunt', prefix: this.title.toUpperCase(), text: BOSS.roster.queen.freed });
    if (at(F.lootAt)) {
      const { coins, platinum, dilithium } = this.swallowed;
      this.emit({ type: 'loot', at: { ...this.pos }, loot: {
        minCoins:     this.minCoins + coins,         maxCoins:     this.maxCoins + coins,
        minPlatinum:  this.minPlatinum + platinum,   maxPlatinum:  this.maxPlatinum + platinum,
        minDilithium: this.minDilithium + dilithium, maxDilithium: this.maxDilithium + dilithium } });
      this.emit({ type: 'sfx', name: 'childFree' });
    }
    if (at(F.leaveAt)) this.emit({ type: 'sfx', name: 'riftOpen' });
    if (this.actT > F.leaveAt) this.size = Math.max(0, 1 - (this.actT - F.leaveAt - F.openTime) / F.leaveTime) ** 0.7 || 0;
    if (this.actT <= F.leaveAt + F.openTime) this.size = 1;
    this._moveChildren(dt, bounds, ctx);
    if (this.actT >= F.total) this.gone = true;
  }

  // ---- Drawing --------------------------------------------------------------

  // Finger `i`'s joints, from the palm out, in her own frame (unturned, full size).
  _finger(i) {
    const { angle, length, width } = QUEEN.leash.fingers[i];
    const L = QUEEN.leash;
    const pts = [];
    const tense = this.order.name === 'burn' && this.order.state !== 'rest' ? 0.25 : 1;
    let a = angle;
    let [x, y] = [Math.cos(a) * L.radius * 0.85, Math.sin(a) * L.radius * 0.85];
    pts.push([x, y]);
    for (let j = 0; j < 3; j++) {
      a += (Math.sin(this._clock * (this.freed ? 0.9 : 1.8) + i * 1.3 + j * 0.8) * 0.22 + (i === 4 ? -0.12 : 0)) * tense;
      const l = length * [0.42, 0.33, 0.25][j];
      x += Math.cos(a) * l;
      y += Math.sin(a) * l;
      pts.push([x, y]);
    }
    return { pts, angle: a, width };
  }

  _fingertips() {
    return QUEEN.leash.fingers.map((_, i) => {
      const { pts, angle } = this._finger(i);
      const [x, y] = pts[3];
      const c = Math.cos(this.angle), s = Math.sin(this.angle);
      return { x: this.pos.x + (x * c - y * s) * this.size, y: this.pos.y + (x * s + y * c) * this.size, angle: angle + this.angle };
    });
  }

  _drawHer(ctx, bounds) {
    const L = QUEEN.leash;
    const F = QUEEN.free;
    if (this.freed && this.actT > F.leaveAt) { // the way out, under her
      const k = Math.min(1, (this.actT - F.leaveAt) / F.openTime);
      const r = L.radius * 1.5 * k * (0.2 + 0.8 * this.size);
      drawAtWrappedPositions(this.pos, r, bounds, (x, y) => {
        ctx.save();
        ctx.fillStyle = QUEEN.hole.dark;
        ctx.strokeStyle = F.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const q = 1 - ((this._clock * 0.5 + i / 4) % 1);
          ctx.globalAlpha = 0.5 * q;
          ctx.beginPath();
          ctx.arc(x, y, r * q, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      });
    }
    if (this.size > 0.01) {
      drawAtWrappedPositions(this.pos, L.radius * 2.6 * this.size, bounds, (x, y) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(this.size, this.size);
        this._drawHand(ctx);
        ctx.restore();
      });
    }
    if (this.box) this._drawAt(ctx, this.box.pos, bounds, () => {
      ctx.globalAlpha = Math.max(0.25, 1 - this.actT / F.total);
      ctx.rotate(this.box.angle);
      this._drawBox(ctx, false);
    });
    for (const p of this.parts) if (!p.dead) p.draw(ctx, bounds);
    ctx.strokeStyle = QUEEN.child.color;
    ctx.fillStyle = QUEEN.hole.dark;
    const k = this.freed && this.actT > F.leaveAt + F.openTime ? this.size : 1;
    for (const c of this.children) {
      this._drawAt(ctx, c.pos, bounds, () => {
        ctx.rotate(c.angle);
        ctx.scale(k, k);
        const r = QUEEN.child.radius;
        ctx.beginPath();
        ctx.moveTo(r, 0);
        ctx.lineTo(-r * 0.4, -r * 0.65);
        ctx.lineTo(-r * 0.1, 0);
        ctx.lineTo(-r * 0.4, r * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
    }
  }

  _drawAt(ctx, pos, bounds, fn) {
    drawAtWrappedPositions(pos, 40, bounds, (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      fn();
      ctx.restore();
    });
  }

  _drawHand(ctx) {
    const L = QUEEN.leash;
    const O = this.order;
    const telling = O.state === 'tell';
    const blink = Math.floor(this._clock * 8) % 2 === 0;
    const danger = this.maw >= 1 || (this.maw > 0 && blink) || (telling && O.name === 'feed' && blink);
    const color = this._heal > 0.5 ? QUEEN.free.color : this.color;
    ctx.save();
    ctx.rotate(this.angle);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.fillStyle = QUEEN.hole.dark;
    // Fingers: long bones, each ending in a hook. The tips burn before they fire.
    for (let i = 0; i < L.fingers.length; i++) {
      const { pts, angle, width } = this._finger(i);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      for (let j = 0; j < 3; j++) {
        const [ax, ay] = pts[j], [bx, by] = pts[j + 1];
        const n = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
        const w = width * (1 - 0.24 * j);
        const [mx, my] = [ax + (bx - ax) * 0.25, ay + (by - ay) * 0.25];
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(mx + Math.cos(n) * w, my + Math.sin(n) * w);
        ctx.lineTo(bx, by);
        ctx.lineTo(mx - Math.cos(n) * w, my - Math.sin(n) * w);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      const [x, y] = pts[3];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(angle) * 22, y + Math.sin(angle) * 22, x + Math.cos(angle + 0.7) * 30, y + Math.sin(angle + 0.7) * 30);
      ctx.stroke();
      if (O.name === 'burn' && O.state !== 'rest') {
        ctx.save();
        ctx.fillStyle = BOSS.hitFlashColor;
        ctx.globalAlpha = telling ? 1 - O.t / L.tell : 1;
        ctx.beginPath();
        ctx.arc(x, y, 6 + 2 * Math.sin(this._clock * 20 + i), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    // The palm.
    ctx.strokeStyle = danger ? QUEEN.mouth.color : color;
    ctx.lineWidth = danger ? 5 : 3;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = i / 48 * Math.PI * 2;
      const r = L.radius * (1 + 0.03 * Math.sin(a * 5 + this._clock * 1.3) + 0.025 * Math.sin(a * 3 - this._clock));
      if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.fill();
    ctx.stroke();
    // Eyes that aren't eyes, blinking when they like.
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    if (this.maw < 0.5) {
      L.spots.forEach(([a, d, r], i) => {
        const open = Math.max(0.08, Math.min(1, 1.6 * Math.abs(Math.sin(this._clock * 0.7 + i * 1.9))));
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, r, r * open, a, 0, Math.PI * 2);
        ctx.moveTo(Math.cos(a) * d + r * 0.3, Math.sin(a) * d);
        ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.3 * open, 0, Math.PI * 2);
        ctx.stroke();
      });
    }
    // The transmitter, and what's left of its cables.
    if (this.act !== 'free' && this.maw < 1) {
      const [bx, by] = [Math.cos(L.boxAt) * L.boxFrom, Math.sin(L.boxAt) * L.boxFrom];
      ctx.save();
      ctx.strokeStyle = L.bolt.color;
      for (const p of this.livingParts) {
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo((bx + p.offset.x) * 0.62, (by + p.offset.y) * 0.62, p.offset.x, p.offset.y);
        ctx.stroke();
      }
      ctx.translate(bx, by);
      this._drawBox(ctx, telling);
      ctx.restore();
    }
    ctx.rotate(-this.angle);
    // The middle of it: an eye, until it's told to be a mouth.
    if (this.maw > 0) drawMaw(ctx, L.radius * 0.94, 0.45 * this.maw + (this.maw >= 1 ? 0.06 * Math.sin(this._clock * 9) : 0), this._clock, QUEEN.mouth.color, { drool: true });
    if (this.maw < 1) {
      const was = this.color;
      this.color = color;
      ctx.globalAlpha = 1 - this.maw;
      this._drawEye(ctx, L.eyeRadius, 1, false);
      this.color = was;
    }
    ctx.restore();
  }

  // Space Command's box: bolted steel, a dish, and rings of static as it speaks.
  _drawBox(ctx, speaking) {
    const c = QUEEN.leash.bolt.color;
    ctx.strokeStyle = c;
    ctx.fillStyle = QUEEN.hole.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(-15, -11, 30, 22);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-15, -4); ctx.lineTo(4, -4);
    ctx.moveTo(-15, 3);  ctx.lineTo(4, 3);
    ctx.moveTo(10, -11); ctx.lineTo(10, -24);
    ctx.moveTo(3, -28);  ctx.quadraticCurveTo(10, -18, 17, -28);
    ctx.stroke();
    if (!speaking) return;
    for (let i = 0; i < 3; i++) {
      const k = (this._clock * 1.6 + i / 3) % 1;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath();
      ctx.arc(10, -26, 10 + 50 * k, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
};

// One of the bolts that hold the transmitter on. It wears the "shoot here" ring. The ship
// can brush against it safely.
class Bolt extends BossPart {
  get harmless() { return true; }

  outline() {
    return Array.from({ length: 6 }, (_, i) => [hex(i, this.radius), hex(i + 1, this.radius)]);
  }

  draw(ctx, bounds) {
    ctx.save();
    ctx.strokeStyle = this.hitFlash > 0 ? BOSS.hitFlashColor : this.color;
    ctx.fillStyle = QUEEN.hole.dark;
    ctx.lineWidth = 2.5;
    drawAtWrappedPositions(this.pos, this.radius * 2, bounds, (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.save();
      ctx.rotate(this.boss.angle + (1 - this.hp / this.maxHp) * QUEEN.leash.bolt.unscrew);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const p = hex(i, this.radius); ctx.lineTo(p.x, p.y); }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-this.radius * 0.5, 0);
      ctx.lineTo(this.radius * 0.5, 0);
      ctx.stroke();
      ctx.restore();
      this.boss._drawTarget(ctx, this.radius * 1.9);
      ctx.restore();
    });
    ctx.restore();
  }
}

const hex = (i, r) => ({ x: Math.cos(i * Math.PI / 3) * r, y: Math.sin(i * Math.PI / 3) * r });
