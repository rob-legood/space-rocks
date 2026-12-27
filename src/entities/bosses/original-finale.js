import { ORIGINAL, BOSS } from '../../config.js';
import { circlesOverlap, wrappedDelta } from '../../utils/collision.js';

// The end of the Original's fight, a mixin on his Boss class (original.js). After his second heal
// he has had enough. Still in the printer's own shield, he tears the tether out and rams the
// printer until it breaks, while the player keeps its drones off him. States:
//   turn     ramming (this._run: tear → back → aim → charge, or knocked). The HP bar is the printer's
//   smash    the printer goes up, and everything it made goes dark
//   adrift   crippled and quiet, the shield still up while he talks
//   plea     the shield is down. One shot ends it; so does waiting
//   last     his light going out
const STATES = new Set(['turn', 'smash', 'adrift', 'plea', 'last']);

export const withFinale = (Base) => class extends Base {
  constructor(...args) {
    super(...args);
    this._run    = null;   // { phase, t, side }
    this._torn   = false;  // the tether is out for good
    this._rams   = 0;
    this._knocks = 0;      // times he's been knocked off this ram
    this._knockGrace = 0;
    this._sendTimer  = 0;  // s to the next drone
    this._sent   = 0;
    this._blast  = 0;
    this._armed  = false;  // the shot that ends it needs a fresh press of the key
    this._told   = 0;      // lines spoken while adrift
    this._ctx    = {};
    this._gone   = false;
    this.exitMusic = BOSS.roster.original.endMusic; // in place of the victory tune
    this.peaceful = true;  // no explosion of his own: the exit opens where he was
    this.printerBar = {    // what the HP bar follows while he rams
      title: BOSS.roster.original.printerPrefix, bossColor: ORIGINAL.printer.color,
      hp: ORIGINAL.turn.rams, maxHp: ORIGINAL.turn.rams,
      hit: () => { if (this.state === 'turn' && this._torn) this._impact(); }, // the dev damage key
    };
  }

  get inFinale()  { return STATES.has(this.state); }
  get finished()  { return this._gone; }
  get tearing()   { return this._run?.phase === 'tear'; }
  get barTarget() { return this.state === 'turn' && this._torn ? this.printerBar : this; }
  get vulnerable() {
    return super.vulnerable && this.state !== 'last' && (this.state !== 'plea' || this._armed);
  }

  _finale(dt, bounds, ctx) {
    this._ctx = ctx;
    if (this.state === 'turn') this._turn(dt, bounds, ctx);
    else if (this.state === 'smash') this._smashing(dt);
    else if (this.state === 'adrift') this._adrift(dt, ctx);
    else if (this.state === 'plea') this._plea(dt, ctx);
    else if (this._t >= ORIGINAL.ending.fade) this._gone = true;
  }

  // --- ramming the printer ----------------------------------------------------------

  _startTurn() {
    this._enter('turn');
    this.playTrack('silence'); // a held breath, until the tether goes
    this._copy = null;
    this._run = { phase: 'tear', t: 0 };
    this._sendTimer = ORIGINAL.turn.drones.first;
    this.thrusting = true;
  }

  _phase(phase, extra = {}) {
    this._run = { phase, t: 0, ...extra };
    this.spin = 0;
  }

  _turn(dt, bounds, ctx) {
    const T = ORIGINAL.turn, R = this._run, c = this.printer.pos;
    R.t += dt;
    this._knockGrace = Math.max(0, this._knockGrace - dt);
    if (R.phase === 'tear') {
      if (R.t >= T.tear) this._tearOut();
      return;
    }
    this._sendDrones(dt, bounds);
    this._takeHits(bounds, ctx);
    if (this._run !== R) return; // knocked off it

    const d = wrappedDelta(c, this.pos, bounds);
    const out = Math.atan2(d.y, d.x), dist = Math.hypot(d.x, d.y);
    if (R.phase === 'back') { // out to where he'll start his run, a little way round from here
      R.angle ??= out + R.side * T.swing;
      const to = { x: d.x - Math.cos(R.angle) * T.from, y: d.y - Math.sin(R.angle) * T.from };
      const left = Math.hypot(to.x, to.y) || 1;
      this._ease(dt, -to.x / left * T.speed, -to.y / left * T.speed);
      this._face(dt, Math.atan2(this.vel.y, this.vel.x));
      this.thrusting = true;
      if (left < T.near || R.t >= T.backMax) this._phase('aim');
    } else if (R.phase === 'aim') {
      this._ease(dt, 0, 0);
      this._face(dt, out + Math.PI);
      this.thrusting = false;
      if (R.t < T.aim) return;
      this._phase('charge');
      this.emit({ type: 'sfx', name: 'screech' });
    } else if (R.phase === 'charge') {
      const v = Math.min(T.maxSpeed, T.accel * R.t);
      this.vel = { x: -Math.cos(out) * v, y: -Math.sin(out) * v };
      this.angle = out + Math.PI;
      this.thrusting = true;
      if (dist <= this.printer.radius + ORIGINAL.heal.shield) this._impact();
    } else if (R.t >= R.time) { // knocked back
      this._phase('back', { side: Math.random() < 0.5 ? -1 : 1 });
    } else {
      const keep = Math.pow(T.drag, dt);
      this.vel.x *= keep;
      this.vel.y *= keep;
    }
  }

  _ease(dt, x, y) {
    const k = 1 - Math.pow(ORIGINAL.turn.settle, dt);
    this.vel.x += (x - this.vel.x) * k;
    this.vel.y += (y - this.vel.y) * k;
  }

  _face(dt, angle) {
    const turn = Math.atan2(Math.sin(angle - this.angle), Math.cos(angle - this.angle));
    this.angle += turn * Math.min(1, ORIGINAL.turn.turnRate * dt);
  }

  _tearOut() {
    const R = this.roster;
    this._torn = true;
    this.playTrack(R.turnMusic);
    this._lines = [{ t: BOSS.banner.messageDuration - 0.5, ev: { prefix: R.coachPrefix, text: R.turnCoach } }];
    this._phase('back', { side: Math.random() < 0.5 ? -1 : 1 });
    this.emit({ type: 'sfx', name: 'tetherSnap' });
    this.emit({ type: 'sparks', at: { ...this.pos }, count: 40 });
    this.emit({ type: 'taunt', text: R.turn });
  }

  // The printer sends drones after him now, and one in a few after the player.
  _sendDrones(dt, bounds) {
    const D = ORIGINAL.turn.drones;
    this._sendTimer -= dt;
    if (this._sendTimer > 0) return;
    this._sendTimer = D.every;
    if (this._ownDrones >= D.max) return;
    this._sent++;
    const d = wrappedDelta(this.printer.pos, this.pos, bounds);
    const a = Math.atan2(d.y, d.x) + (Math.random() * 2 - 1) * D.spread;
    const at = this._muzzle(a);
    const entry = { owner: this };
    if (this._sent % D.playerEvery) entry.quarry = this;
    this.emit({ type: 'spawnHostile', kind: 'drone', at, entry });
    this.emit({ type: 'sparks', at: { ...at }, count: 10, angle: a, spread: 0.6, color: ORIGINAL.printer.color });
    this.emit({ type: 'sfx', name: 'vent' });
  }

  // Drones burst on his shield and rocks break on it. They can't hurt him, but they knock him
  // back: only so often in one ram, so he always gets there in the end.
  _takeHits(bounds, { drones = [], asteroids = [] }) {
    const T = ORIGINAL.turn;
    const shell = { pos: this.pos, radius: ORIGINAL.heal.shield };
    let from = null;
    for (const d of drones) {
      if (d.hp <= 0 || !circlesOverlap(d, shell, bounds)) continue;
      d.hp = 0;
      from = d.pos;
    }
    for (const a of asteroids) {
      if (a.dying || a.regrowing || !circlesOverlap(a, shell, bounds)) continue;
      this.emit({ type: 'breakAsteroid', rock: a });
      from = a.pos;
    }
    if (!from || this._knockGrace > 0 || this._knocks >= T.maxKnocks || this._run.phase === 'knocked') return;
    this._knocks++;
    this._knockGrace = T.knockGrace;
    this._knock(wrappedDelta(from, this.pos, bounds), T.knock, T.knockTime);
    this.emit({ type: 'sfx', name: 'bounce' });
  }

  _knock(away, speed, time) {
    const len = Math.hypot(away.x, away.y) || 1;
    this._phase('knocked', { time });
    this.vel  = { x: away.x / len * speed, y: away.y / len * speed };
    this.spin = ORIGINAL.daze.spin * (Math.random() < 0.5 ? -1 : 1);
    this.thrusting = false;
  }

  _impact() {
    const T = ORIGINAL.turn, R = this.roster, c = this.printer.pos;
    const away = { x: this.pos.x - c.x, y: this.pos.y - c.y };
    this._rams++;
    this._knocks = 0;
    this.printerBar.hp = T.rams - this._rams;
    this._knock(away, T.recoil, T.recoilTime);
    this.emit({ type: 'sparks', at: this._muzzle(Math.atan2(away.y, away.x)), count: 40, color: ORIGINAL.printer.color });
    this.emit({ type: 'shake', px: T.shake });
    this.emit({ type: 'sfx', name: 'shellBreak' });
    if (this._rams >= T.rams) { this._smash(); return; }
    this._lines = [{ t: T.reply, ev: { text: R.ramming[this._rams - 1] } }];
    this.emit({ type: 'taunt', prefix: R.printerPrefix, text: R.rammed[this._rams - 1] });
    if (this._ctx.target) this._printClone(this._ctx.bounds, this._ctx.target);
  }

  // --- the printer dies -------------------------------------------------------------

  _smash() {
    const { drones = [], doppels = [], enemies = [], stealth = [], bombers = [], asteroids = [], enemyBullets = [] } = this._ctx;
    this._enter('smash');
    this._blast = 0;
    this._aim   = null;
    this._lines = [];
    this.freed  = true; // no more HP bar
    this.emit({ type: 'taunt', prefix: this.roster.printerPrefix, text: this.roster.printerDies });
    // Quiet: nothing is left to fight, dodge or clear.
    this.emit({ type: 'dismissHostiles', hostiles: [...drones, ...doppels, ...enemies, ...stealth, ...bombers] });
    this.emit({ type: 'crumbleAsteroids', rocks: [...asteroids] });
    for (const b of enemyBullets) b.dead = true;
    this.playTrack('silence');
  }

  _smashing(dt) {
    const E = ORIGINAL.ending, c = this.printer.pos, r = this.printer.radius;
    this._drift(dt);
    this._blast -= dt;
    if (this._blast <= 0) {
      this._blast += E.blastEvery;
      const a = Math.random() * Math.PI * 2, out = Math.sqrt(Math.random()) * r;
      this.emit({ type: 'blast', at: { x: c.x + Math.cos(a) * out, y: c.y + Math.sin(a) * out }, radius: r * 0.4 });
    }
    if (this._t < E.smash) return;
    this.printer.dead = true;
    this.emit({ type: 'blast', at: { ...c }, radius: r * 2 });
    this.emit({ type: 'sparks', at: { ...c }, count: 80, color: ORIGINAL.printer.color });
    this.emit({ type: 'shake', px: E.shake });
    // Everything he's worth comes from the machine: there's nothing to gain by shooting him.
    const { minCoins, maxCoins, minPlatinum, maxPlatinum, minDilithium, maxDilithium } = this;
    this.emit({ type: 'loot', at: { ...c }, loot: { minCoins, maxCoins, minPlatinum, maxPlatinum, minDilithium, maxDilithium } });
    this._enter('adrift');
  }

  // --- the quiet --------------------------------------------------------------------

  // Crippled: he slows to a crawl, still turning a little, spitting a spark now and then.
  _drift(dt) {
    const E = ORIGINAL.ending;
    const keep = Math.pow(E.drag, dt);
    const speed = Math.hypot(this.vel.x, this.vel.y);
    if (speed > E.crawl) { this.vel.x *= keep; this.vel.y *= keep; }
    this.spin = Math.sign(this.spin || 1) * Math.max(E.spin, Math.abs(this.spin) * keep);
    this._sparks -= dt;
    if (this._sparks > 0) return;
    this._sparks = E.sparkEvery;
    this.emit({ type: 'sparks', at: { ...this.pos }, count: 2 });
  }

  _adrift(dt, { bullets = [], firing = false }) {
    const E = ORIGINAL.ending, lines = this.roster.ending;
    this._drift(dt);
    if (this._told < lines.length && this._t >= E.lines[this._told]) this.emit({ type: 'taunt', text: lines[this._told++] });
    if (this._t < E.shieldDown) return;
    // He lets it down himself. A key still held from the fight doesn't count.
    this._enter('plea');
    this.hp = 1;
    this._armed = !firing;
    for (const b of bullets) b.dead = true;
    this.emit({ type: 'sfx', name: 'shieldDown' });
  }

  _plea(dt, { bullets = [], firing = false }) {
    this._drift(dt);
    if (!this._armed && !firing) {
      this._armed = true;
      for (const b of bullets) b.dead = true;
    }
    if (this._t >= ORIGINAL.ending.wait) this._farewell();
  }

  _farewell() {
    this._enter('last');
    this.playTrack(this.roster.endMusic);
    this._lines = [];
    this.vel.x *= 0.5;
    this.vel.y *= 0.5;
    this.emit({ type: 'taunt', text: this.defeatTaunt });
    this.emit({ type: 'sfx', name: 'lastLight' });
  }

  // How much of him is still showing, 1-0.
  get lastLight() { return this.state === 'last' ? Math.max(0, 1 - this._t / ORIGINAL.ending.fade) : 1; }

  _drawLastLight(ctx, x, y) {
    const E = ORIGINAL.ending, t = 1 - this.lastLight;
    ctx.save();
    ctx.globalAlpha *= Math.sin(t * Math.PI) * 0.8;
    ctx.strokeStyle = E.lightColor;
    for (const k of [0.5, 1]) {
      ctx.beginPath();
      ctx.arc(x, y, 4 + E.lightRadius * t * k, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Cracks across the printer, one more set for each ram (it is at the origin).
  _drawCracks(ctx) {
    const r = this.printer.radius;
    ctx.save();
    ctx.strokeStyle = ORIGINAL.turn.crackColor;
    for (let i = 0; i < this._rams * 3; i++) {
      const a = i * 2.4 + 0.5;
      const p = (k, off) => [Math.cos(a + off) * r * k, Math.sin(a + off) * r * k];
      ctx.beginPath();
      ctx.moveTo(...p(1, 0));
      ctx.lineTo(...p(0.75, 0.16));
      ctx.lineTo(...p(0.55, -0.1));
      ctx.lineTo(...p(0.3, 0.2));
      ctx.stroke();
    }
    ctx.restore();
  }
};
