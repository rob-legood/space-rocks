import { TRUTH_FINALE as F, TRUTH, BOSS, SHIP, BULLET, DREADNOUGHT, MULLIGAN } from '../../config.js';
import { INTRO_TEXT } from '../../levels.js';
import { wrappedDelta } from '../../utils/collision.js';
import { drawAtWrappedPositions, drawPolygon, wrap } from '../../utils/canvas.js';
import { SHIP_SHAPE, FLAME_SHAPE } from '../ship.js';
import { Mulligan } from '../mulligan.js';
import { Wrangler } from './wrangler.js';
import { Hollow } from './hollow.js';
import { Tug } from './tug.js';
import { Officer } from './officer.js';
import { Inquisitor } from './inquisitor.js';
import { Maxim } from './maxim.js';
import { Queen } from './queen.js';

// How the Truth Engine's fight ends (truth.js): a mixin, withFinale, that goes round the rest.
//   alone   it tells the player what it is, comes apart and reforms itself, bigger, then:
//   reform  the bosses the player killed come back one at a time, pale, each to its own theme.
//           Each turns on the ship and attacks, one signature move each, while the next forms.
//           The Queen is last, but the player never killed her: she isn't one of the Engine's.
//           Told to attack, she looks at it instead
//   battle  her claw takes hold of the Engine and tears at its shell. Dr. Penn sends a Mulligan,
//           which turns time back for the Original, who died at L40, then for Chen, Lopez and
//           hundreds of captains. They take the bosses apart. The Architect's bow comes last
//   heart   the last boss is gone and so is the shell: everyone shoots the heart, and the Queen
//           lets go. From here to the end her eye is back in its hole, watching
//   plead   down to a sliver, everyone stops. It bargains. The last shot is the player's, on a
//           fresh press of the key, and cuts it off mid-word
//   boom    the biggest explosion in the game
//   wreck   one small thing is left. The player flies over and picks it up
//   replay  it's the game's first line, in the player's own voice. Then the exit opens
// Nothing here can kill the player (sparesShip): what hits them only shoves them.
// The returned bosses ("foes") are puppets: the real classes, never updated, used for their
// drawBody. The captains ("fleet") are light things of this file's own, not game entities.
const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => { const k = clamp01(t); return k * k * (3 - 2 * k); };
const between = ([a, b]) => a + Math.random() * (b - a);
// Straight there, not round the edge: the foes look and aim across the screen.
const toward = (a, b) => ({ x: b.x - a.x, y: b.y - a.y });
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const turnBy = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const polar = (a, r) => ({ x: Math.cos(a) * r, y: Math.sin(a) * r });
const STATES = ['reform', 'battle', 'heart', 'plead', 'boom', 'wreck', 'replay'];
const PUPPETS = { wrangler: Wrangler, hollow: Hollow, tug: Tug, officer: Officer, inquisitor: Inquisitor, maxim: Maxim };
const TESSERACT_PIECES = 16; // the shell, whole: one for each corner
const FACADE_DROP = 0.5;  // the cathedral front is drawn from its door, this far below its middle
const FIRST_LINE = INTRO_TEXT.storytext.trim().split('\n')[0].trim();
// The Architect's bow, nose at the origin, running off to the right.
const BOW = [[0, -14], [50, -58], [150, -98], [330, -140], [760, -170], [760, 170], [330, 140], [150, 98], [50, 58], [0, 14]];

export const withFinale = (Base) => class extends Base {
  constructor(...args) {
    super(...args);
    this.foes   = [];   // { kind, body, home, pos, angle, hp, max, state: 'form' | 'live' | 'dying' | 'gone', t, ... }
    this.fleet  = [];   // the captains
    this._moves = [];   // the foes' attacks under way: { kind, foe, t, ... }
    this._bolts = [];   // what they throw: { pos, vel, radius, age, rock }
    this._fire  = [];   // the captains' shots: { x, y, vx, vy, t, foe }
    this._texts = [];   // words over the field: { x, y, text, age, color }
    this._voices = [];  // banners waiting their turn
    this._voiceT = 0;
    this._holes = [];   // the captains' ways in, and home: { x, y, since }
    this._mull  = null; // the Mulligan
    this._torn  = [];   // when each piece of the shell was torn off, in s of _time
    this._claw  = null; // the Queen's arm: { t, held, len, angle }
    this._sent  = new Map(); // wave → captains it has sent
    this._letters = 0;
  }

  get _ending()    { return STATES.includes(this.state); }
  get sparesShip() { return this._ending || (this.state === 'alone' && this._returned); }
  get freeFire()   { return this._ending || super.freeFire; }
  get holdsFire()  { return this.state === 'plead' && !this._armed; } // the game won't fire the cannon
  get _bare()      { return ['boom', 'wreck', 'replay'].includes(this.state); }
  get _hidden()    { return this._bare || super._hidden; }
  get hidesBar()   { return this._bare || super.hidesBar; }
  get bossColor()  { return this.state === 'heart' || this.state === 'plead' ? TRUTH.shell.heart.color : super.bossColor; }
  get liveFoes()   { return this.foes.filter(f => f.state === 'live' || f.state === 'form'); }

  // The dev damage key: on to the next thing.
  hit(damage, opts = {}) {
    if (!opts.force || !this._ending) return super.hit(damage, opts);
    if (this.state === 'battle') {
      const foe = this._focus() ?? this.liveFoes[0];
      if (foe && this._t > F.fleet.fallAt) this._fell(foe);
    }
    if (this.state === 'heart' && this._t > F.heart.stripTime) this.hp = Math.min(this.hp, this.maxHp * F.heart.sliver);
    if (this.state === 'plead') this._lastWord();
    return { dead: false, blocked: true };
  }

  // Time slows while the shot that ends it is in the air.
  timeFlow(dt, controls, ship) {
    if (this.state === 'plead' && this._shot) return Math.min(F.plead.slow, this._shotFrom / BULLET.speed / F.plead.flight);
    return super.timeFlow(dt, controls, ship);
  }

  think(dt, bounds, ctx) {
    this._voiceT -= dt;
    if (this._voices.length && this._voiceT <= 0) {
      const { text, prefix } = this._voices.shift();
      this._voiceT = Math.max(F.voice.min, text.length * F.voice.perLetter);
      this.emit({ type: 'taunt', text, prefix });
    }
    this._ship = ctx.target ?? null; // for drawing
    this._bold = clamp01((this._bold ?? 0) + (this.fleet.length ? dt : -dt) / F.player.fadeIn);
    this._texts = this._texts.filter(t => (t.age += dt) < F.text.life);
    super.think(dt, bounds, ctx);
    if (this._mull) this._runMulligan(dt, bounds);
    if (this._queen && !['reform', 'battle'].includes(this.state)) this._gaze(dt);
  }

  // --- it reforms itself ---

  // s since it began to, or -1 when it isn't.
  get _regrowing() {
    const R = F.regrow, t = this._t - R.at;
    return this.state === 'alone' && t >= 0 && t < this._regrown ? t : -1;
  }
  get _regrown() { const R = F.regrow; return R.burst + R.hang + this._pieces * R.every + R.home; }

  _regrowBeats() {
    const R = F.regrow, sfx = (name) => this.emit({ type: 'sfx', name });
    const all = TESSERACT_PIECES, homeAt = (n) => R.at + R.burst + R.hang + n * R.every + R.home;
    return [
      [R.at, () => { // even the pieces it lost in the fight come back
        this._gone = 0;
        this._jolt = 1;
        this.emit({ type: 'shake', px: R.shake });
        sfx('shellBreak');
      }],
      [R.at + R.burst + R.hang * 0.5, () => sfx('implode')],
      ...Array.from({ length: all }, (_, n) => [homeAt(n), () => {
        this._jolt = 1;
        this.emit({ type: 'shake', px: R.shake * (0.25 + 0.5 * n / all) });
        sfx('stoneKnock');
        if (n < all - 1) return;
        this._sendWave(R.wave);
        this.emit({ type: 'shake', px: TRUTH.shatterShake });
        sfx('lastLight');
      }]),
    ];
  }

  // Each piece that comes home makes it bigger.
  _regrow() {
    const R = F.regrow, t = this._t - R.at - R.burst - R.hang;
    this.radius = this._size * (1 + (R.size - 1) * ease(t / (this._pieces * R.every + R.home)));
  }

  // A banner, after the ones already waiting. who: a key of F.prefixes, or null for the Engine.
  _speak(text, who = null) { this._voices.push({ text, prefix: who ? F.prefixes[who] : undefined }); }
  _once(key, who = null) { if (!this._told.has(key)) { this._told.add(key); this._speak(F.lines[key], who); } }
  _word(text, { x, y }, color = F.text.color) { this._texts.push({ x, y, text, color, age: 0 }); }

  // Run each [time, fn] once, as this state passes its time.
  _run(beats) { while (this._beats < beats.length && this._t >= beats[this._beats][0]) beats[this._beats++][1](); }
  _next(state) { this._beats = 0; this._go(state); }

  // --- the bosses the player killed ---

  _startReform(bounds) {
    this._base = { ...this.pos };
    this.foes  = F.foes.list.map(def => this._foe(def, bounds));
    let at = F.foes.first;
    for (const f of this.foes) { f.at = at; f.t = -at; at += f.stage; }
    this._queenAt = at;
    this._speak(F.lines.reform);
    this._next('reform');
  }

  _foe(def, { width, height }) {
    const home = { x: def.at[0] * width, y: def.at[1] * height };
    let body = null;
    if (PUPPETS[def.kind]) {
      body = new PUPPETS[def.kind](home.x, home.y, { name: def.kind, size: def.size, spawn: {} });
      body.warpTimer = 0;
      body.radius = def.size;
      body.color  = def.color;
    }
    const hp = def.hp ?? F.foes.hp;
    // They come back facing anywhere but the player.
    return { ...def, body, home, pos: { ...home }, angle: Math.atan2(home.y - height / 2, home.x - width / 2), hp, max: hp, state: 'form', t: 0, came: false, flash: 0, seed: Math.random() * TAU, blastT: 0, moveT: 0, ready: def.kind === 'architect' };
  }

  _reform(dt, bounds, ctx) {
    const Q = F.queen, L = F.lines, q = this._queenAt, last = this.foes.at(-1);
    const hush = this._t > q + Q.orderAt;
    this._flyFoes(dt, bounds, hush ? { target: { pos: this._queen } } : ctx);
    this._makeMoves(dt, bounds, ctx, hush);
    this._shootFoes(bounds, ctx);
    if (this._queen) this._watch(dt, this._t - q, ctx);
    this._run([
      ...this.foes.map(f => [f.at, () => { this.playTrack(f.music); this._speak(f.says); this._jolt = 1; }]),
      [last.at + F.foes.countAt, () => this._speak(L.count, 'dobbs')],
      [q, () => {
        this._queen = this._makeQueen(bounds);
        this.playTrack(Q.music);
        this.emit({ type: 'sfx', name: 'riftOpen' });
        this._speak(L.her);
      }],
      [q + Q.eyeAt, () => this.emit({ type: 'sfx', name: 'eyeOpen' })],
      [q + Q.dobbsAt, () => this._speak(L.hole, 'dobbs')],
      [q + Q.orderAt, () => this._speak(L.attack)],
      [q + Q.blinkAt, () => this.playTrack(Q.hushMusic)], // she blinks. That's all
      [q + Q.againAt, () => this._speak(L.again2)],
      [q + Q.neverAt, () => this._speak(L.never, 'dobbs')],
      [q + Q.turnAt, () => this.emit({ type: 'sfx', name: 'grind' })],
      [q + Q.whatAt, () => this._speak(L.what)],
      [q + Q.goAt, () => this._next('battle')],
    ]);
  }

  // Her eye: on the player, a blink, then slowly round to the Engine.
  _watch(dt, t, { target }) {
    const Q = F.queen, q = this._queen, eye = q.body.eye;
    q.t += dt;
    q.body._clock += dt;
    const at = (p) => Math.atan2(p.y - q.y, p.x - q.x), k = ease((t - Q.turnAt) / Q.turnTime);
    if (target) this._seen = at(target.pos);
    const from = this._seen ?? Math.PI / 2;
    eye.hole = q.hole;
    eye.look = from + turnBy(from, at(this.pos)) * k;
    eye.up   = ease((t - Q.eyeAt) / Q.eyeTime) * (1 - ease((t - Q.shutAt) / (Q.goAt - Q.shutAt)));
    eye.lid  = Math.max(0, 1 - Math.abs(t - Q.blinkAt - Q.blinkTime / 2) / (Q.blinkTime / 2));
  }

  _flyFoes(dt, bounds, { target }) {
    for (const f of this.foes) {
      f.t += dt;
      f.flash = Math.max(0, f.flash - dt);
      if (f.state === 'gone') continue;
      if (f.state === 'form') {
        if (f.t >= 0 && !f.came) { f.came = true; this.emit({ type: 'sfx', name: 'warpIn' }); this.emit({ type: 'shake', px: 3 }); }
        if (f.t >= F.foes.formTime) { f.state = 'live'; f.t = 0; }
      }
      const turning = f.state === 'form' ? 0 : f.ready ? F.foes.turn : Math.PI / F.foes.turnTime;
      if (f.state === 'live' && f.t > F.foes.attackAfter) f.ready = true;
      if (f.state === 'dying') { this._dieSlowly(f, dt); continue; }
      const sway = { x: Math.sin(this._time * 0.7 + f.seed), y: Math.cos(this._time * 0.9 + f.seed) };
      const slide = f.kind === 'architect' ? (1 - ease(f.t / F.foes.architect.slide)) * (f.state === 'form' ? 1 : 0) * bounds.width * 0.4 : 0;
      f.pos.x = f.home.x + sway.x * F.foes.drift + slide;
      f.pos.y = f.home.y + sway.y * F.foes.drift;
      if (target && f.kind !== 'architect') {
        const d = toward(f.pos, target.pos), off = turnBy(f.angle, Math.atan2(d.y, d.x));
        f.angle += Math.sign(off) * Math.min(Math.abs(off), turning * dt);
      }
      const b = f.body;
      if (!b) continue;
      b._clock = (b._clock ?? 0) + dt;
      if (target) b._shipAt = target.pos;
      if (f.kind === 'hollow') { b._grinder += dt * 5; const want = this._moves.some(m => m.foe === f) ? 1 : 0; b.mawOpen += (want - b.mawOpen) * Math.min(1, dt * 6); }
      if (f.kind === 'tug') { const m = this._moves.find(o => o.foe === f); b.mode = m && m.t > F.moves.field.flip ? 'push' : 'pull'; }
    }
  }

  _over(f, { pos, radius }, bounds) {
    const d = wrappedDelta(f.pos, pos, bounds);
    if (f.kind === 'architect') return d.x > -radius && Math.abs(d.y) < 25 + Math.max(0, d.x) * 0.45 + radius && Math.abs(d.y) < 150;
    if (!f.long) return Math.hypot(d.x, d.y) < f.size + radius;
    const [c, s] = [Math.cos(f.angle), Math.sin(f.angle)];
    return Math.abs(d.x * c + d.y * s) < f.size + radius && Math.abs(d.y * c - d.x * s) < f.size * 0.25 + radius;
  }

  _hurtFoe(f, damage) {
    if (f.state !== 'live') return;
    f.hp -= damage;
    f.flash = BOSS.hitFlashDuration;
    f.hp = Math.max(f.hp, this._least(f));
    if (f.hp > 0) return;
    if (this._t > F.fleet.fallAt && this.state === 'battle') { this._fell(f); return; }
    // Before the captains win their fight, it comes straight back.
    this.emit({ type: 'blast', at: { ...f.pos }, radius: F.foes.lastBlast });
    f.state = 'form'; f.t = -0.4; f.hp = f.max; f.came = false;
    this._once('again');
  }

  // The least hp it can have just now: each has its moment before the next goes down, and the
  // Architect holds out until every captain is here to see it.
  _least(f) {
    const X = F.fleet;
    if (this.state !== 'battle' || this._t <= X.fallAt) return 0; // it would only come back
    const down = this.foes.filter(o => o.state === 'dying' || o.state === 'gone').length;
    const from = f.kind === 'architect' ? X.allHere : X.fallAt + X.firstFall + down * X.fallGap;
    return this._t < from ? f.max * 0.1 : 0;
  }

  _fell(f) {
    f.state = 'dying'; f.t = 0; f.hp = 0;
    this._moves = this._moves.filter(m => m.foe !== f);
    this._word(f.last, { x: Math.max(170, Math.min(1030, f.pos.x)), y: f.pos.y - 70 }, f.color);
  }

  _dieSlowly(f, dt) {
    f.blastT -= dt;
    const at = () => {
      const r = f.size * Math.random(), o = f.kind === 'architect' ? { x: Math.random() * 320, y: (Math.random() - 0.5) * 200 } : f.long ? polar(f.angle, (Math.random() * 2 - 1) * f.size) : polar(Math.random() * TAU, r);
      return { x: f.pos.x + o.x, y: f.pos.y + o.y };
    };
    if (f.blastT <= 0) { f.blastT = F.foes.blastEvery; this.emit({ type: 'blast', at: at(), radius: F.foes.blast }); }
    if (f.t < F.foes.dieTime) return;
    f.state = 'gone';
    this.emit({ type: 'blast', at: f.kind === 'architect' ? { x: f.pos.x + 140, y: f.pos.y } : { ...f.pos }, radius: F.foes.lastBlast });
    this.emit({ type: 'shake', px: TRUTH.crackShake });
    this.emit({ type: 'sfx', name: 'shellBreak' });
  }

  // --- their moves: each does the one thing the player will know it by ---

  _startMove(f, bounds, target) {
    const kind = { wrangler: 'whip', hollow: 'maw', tug: 'field', officer: 'beam', inquisitor: 'toll', maxim: 'order', architect: 'guns' }[f.kind];
    const m = { kind, foe: f, t: 0, n: 0, at: target };
    if (kind === 'order') { this._word(F.moves.order.lines[this._orders = ((this._orders ?? -1) + 1) % F.moves.order.lines.length], { x: f.pos.x, y: f.pos.y - 60 }, f.color); this.emit({ type: 'sfx', name: 'bugle', args: ['broadside'] }); }
    const sound = { whip: 'lasso', maw: 'gravityPull', field: 'gravityPull', beam: 'beamLock', toll: 'bell' }[kind];
    if (sound) this.emit({ type: 'sfx', name: sound });
    this._moves.push(m);
  }

  // hush: they finish what they started, and start nothing.
  _makeMoves(dt, bounds, { target }, hush = false) {
    this._moveT = (this._moveT ?? 0) - dt;
    if (this._moveT <= 0 && !hush) {
      const crowd = this.fleet.length > 5;
      this._moveT = crowd ? F.foes.busyEvery : F.foes.moveEvery;
      const free = this.foes.filter(f => f.state === 'live' && f.ready && !this._moves.some(m => m.foe === f)).sort((a, b) => a.moveT - b.moveT)[0];
      if (free) { // whoever has waited longest. In the crush, half of them pick on the captains
        free.moveT = this._time;
        const at = crowd && Math.random() < 0.5 ? pick(this.fleet) : target;
        if (at) this._startMove(free, bounds, at);
      }
    }
    for (const m of this._moves) { m.t += dt; this[`_${m.kind}`](m, dt, bounds, target); }
    this._moves = this._moves.filter(m => m.t < F.moves[m.kind].time);
    for (const b of this._bolts) {
      b.age += dt;
      b.pos.x += b.vel.x * dt; b.pos.y += b.vel.y * dt;
      wrap(b.pos, bounds);
      if (target && this._near(b.pos, target.pos, b.radius + F.moves.shipRadius, bounds)) { b.age = Infinity; this._knock(target, Math.atan2(b.vel.y, b.vel.x)); continue; }
      const s = this.fleet.find(o => Math.abs(o.pos.x - b.pos.x) < b.radius + 8 && Math.abs(o.pos.y - b.pos.y) < b.radius + 8);
      if (s) { s.vel.x += b.vel.x; s.vel.y += b.vel.y; s.reel = 0.8; b.age += 0.5; }
    }
    this._bolts = this._bolts.filter(b => b.age < F.moves.shotLife);
  }

  _near(a, b, r, bounds) { const d = wrappedDelta(a, b, bounds); return Math.hypot(d.x, d.y) < r; }

  // What would have killed the player.
  _knock(ship, angle, speed = F.moves.shove) {
    const v = polar(angle, speed);
    ship.vel.x += v.x; ship.vel.y += v.y;
    this.emit({ type: 'sparks', at: { ...ship.pos }, count: F.moves.sparks });
    this.emit({ type: 'shake', px: F.moves.shake });
    this.emit({ type: 'sfx', name: 'bounce' });
    this._once('unkilled', 'dobbs');
  }

  _pull(target, f, accel, reach, dt, bounds) {
    for (const s of [target, ...this.fleet]) {
      if (!s) continue;
      const d = wrappedDelta(s.pos, f.pos, bounds), len = Math.hypot(d.x, d.y) || 1;
      if (len > reach || (accel > 0 && len < f.size)) continue;
      s.vel.x += d.x / len * accel * dt; s.vel.y += d.y / len * accel * dt;
    }
  }

  _throw(from, angle, speed, radius, rock = false) {
    this._bolts.push({ pos: { ...from }, vel: polar(angle, speed), radius, age: 0, rock, shape: rock ? Array.from({ length: 8 }, (_, i) => polar(i / 8 * TAU, radius * between([0.75, 1.2]))) : null });
  }

  _whip(m) {
    const W = F.moves.whip, d = toward(m.foe.pos, m.at.pos), aim = Math.atan2(d.y, d.x);
    const o = polar(aim + (m.t / W.time - 1) * TAU, W.swing);
    m.tip = { x: m.foe.pos.x + o.x, y: m.foe.pos.y + o.y };
    if (m.t < W.time) return;
    const e = toward(m.tip, m.at.pos);
    this._throw(m.tip, Math.atan2(e.y, e.x), W.speed, W.radius, true);
    this.emit({ type: 'sfx', name: 'whipCrack' });
  }

  _maw(m, dt, bounds, target) {
    const M = F.moves.maw;
    this._pull(target, m.foe, M.pull, M.reach, dt, bounds);
    if (m.t < M.time) return;
    this.emit({ type: 'sfx', name: 'belch' });
    for (let i = 0; i < M.chunks; i++) this._throw(m.foe.pos, m.foe.angle + (i / (M.chunks - 1) - 0.5) * M.spread, M.speed * between([0.8, 1.2]), M.radius, true);
  }

  _field(m, dt, bounds, target) {
    const M = F.moves.field, pushing = m.t > M.flip;
    if (pushing && !m.n) { m.n = 1; this.emit({ type: 'sfx', name: 'gravityPush' }); }
    this._pull(target, m.foe, pushing ? -M.push : M.pull, M.reach, dt, bounds);
  }

  _beam(m, dt) {
    const M = F.moves.beam, keep = Math.pow(M.slow, dt), v = m.at.vel;
    v.x *= keep; v.y *= keep;
    if (m.t > m.n * M.every) { m.n++; this._word(M.text, { x: m.at.pos.x + 20, y: m.at.pos.y - 20 }, M.color); }
  }

  _toll(m, dt, bounds, target) {
    const M = F.moves.toll, r = m.t * M.speed;
    if (!target || m.n) return;
    const d = wrappedDelta(m.foe.pos, target.pos, bounds);
    if (Math.hypot(d.x, d.y) < r) { m.n = 1; if (r < 700) this._knock(target, Math.atan2(d.y, d.x), M.shove); }
  }

  _order() {} // nobody comes

  _guns(m) {
    const M = F.moves.guns;
    if (m.n || m.t < M.time * 0.5) return;
    m.n = 1;
    const nose = { x: m.foe.pos.x + 20, y: m.foe.pos.y }, d = toward(nose, m.at.pos), aim = Math.atan2(d.y, d.x);
    for (let i = 0; i < M.shots; i++) this._throw(nose, aim + (i / (M.shots - 1) - 0.5) * M.spread, M.speed, M.radius);
    this.emit({ type: 'sfx', name: 'sermon' });
  }

  // --- the battle ---

  _battle(dt, bounds, ctx) {
    const L = F.lines, Q = F.queen, X = F.fleet;
    this._flyFoes(dt, bounds, ctx);
    this._makeMoves(dt, bounds, ctx);
    this._shootFoes(bounds, ctx);
    this._pullAbout(dt, bounds);
    this._openHoles(bounds);
    this._flyFleet(dt, bounds, ctx);
    this._run([
      [Q.reachAt, () => { this._claw = { t: 0, held: false }; this.emit({ type: 'sfx', name: 'lasso' }); }],
      [Q.reachAt + Q.reachTime, () => {
        this._claw.held = true;
        this._voices = [];
        this._voiceT = 0;
        this.playTrack(F.music.queen);
        this.emit({ type: 'sfx', name: 'chomp' });
        this.emit({ type: 'sfx', name: 'screech' });
        this.emit({ type: 'shake', px: TRUTH.shatterShake });
        this._speak(L.grab, 'dobbs');
      }],
      [Q.pleaAt, () => this._speak(L.order, 'fake')],
      [Q.firstTear, () => { this._tear(1); this._speak(L.ignored, 'dobbs'); }],
      [F.mulligan.at, () => { this._sendMulligan(bounds); this._speak(L.sent, 'dobbs'); }],
      [F.mulligan.explainAt, () => this._speak(L.explain, 'dobbs')],
      [X.originalAt, () => { this.playTrack(F.music.fleet); this._addCaptain('original', bounds); this._voices = []; this._voiceT = 0; this._speak(L.covering, 'original'); }],
      [F.mulligan.funeralAt, () => this._speak(L.funeral, 'dobbs')],
      [X.chenAt, () => { this._addCaptain('chen', bounds); this._speak(L.chen, 'chen'); }],
      [X.lopezAt, () => { this._addCaptain('lopez', bounds); this._speak(L.lopez, 'lopez'); this._speak(L.names[0], 'dobbs'); }],
      ...X.namesAt.map((at, i) => [at, () => this._speak(L.names[i + 1], 'dobbs')]),
      [X.eraseAt, () => { this._erase = 0; this.emit({ type: 'sfx', name: 'implode' }); this._voices = []; this._speak(L.erase); this._speak(L.unwritten); this._speak(L.wedid, 'original'); this._speak(L.names.at(-1), 'dobbs'); }],
    ]);
    if (this._erase !== undefined) this._erase += dt;
    for (const w of X.waves) {
      const due = Math.floor(w.count * clamp01((this._t - w.at) / w.over));
      for (let n = this._sent.get(w) ?? 0; n < due; n++) this._addCaptain('captain', bounds);
      this._sent.set(w, due);
    }
    // They bring them down one at a time.
    const focus = this._focus();
    if (focus && this._t > X.fallAt) {
      focus.hp -= focus.max / (focus.fallTime ?? X.fallTime) * dt * Math.min(1, this.fleet.length / 8);
      focus.hp = Math.max(focus.hp, this._least(focus));
      if (focus.hp <= 0) this._fell(focus);
    }
    const A = F.foes.architect;
    if (this._t > X.fallAt && !this.foes.some(f => f.kind === 'architect') && this.foes.filter(f => f.state !== 'gone' && f.state !== 'dying').length <= A.whenLeft) {
      this.foes.push(this._foe(A, bounds));
      this.emit({ type: 'shake', px: A.shake });
      this.emit({ type: 'sfx', name: 'doorsClose' });
      this._speak(L.bow, 'dobbs');
    }
    // The shell comes off as they fall.
    const fallen = this.foes.filter(f => f.state === 'gone').length, all = F.foes.list.length + 1;
    if (this._t > X.fallAt) this._tear(1 + Math.floor((this._pieces - 3) * fallen / all));
    if (fallen === all) this._strip();
  }

  // Who the captains are taking down now. The Architect is last.
  _focus() { return this.foes.find(f => f.state === 'live' && f.kind !== 'architect') ?? this.foes.find(f => f.state === 'live'); }

  _shootFoes(bounds, { bullets = [] }) {
    for (const b of bullets) {
      if (b.dead) continue;
      const f = this.foes.find(o => o.state === 'live' && this._over(o, { pos: b.pos, radius: b.radius }, bounds));
      if (!f) continue;
      b.dead = true;
      this.emit({ type: 'sparks', at: { ...b.pos }, count: 5, color: f.color });
      this.emit({ type: 'sfx', name: 'hit' });
      this._hurtFoe(f, b.damage ?? 1);
    }
  }

  // --- the Queen ---

  _makeQueen({ width, height }) {
    const q = new Queen(0, 0, { name: 'queen', spawn: {} });
    q.warpTimer = 0;
    return { body: q, hole: { pair: 0, glow: 0, theta: 0, pos: { x: 0, y: 0 } }, x: F.queen.at[0] * width, y: F.queen.at[1] * height, t: 0 };
  }

  // The claw has hold of the Engine, and it is hauled about.
  _pullAbout(dt) {
    const Q = F.queen;
    if (this._queen) { this._queen.t += dt; this._queen.body._clock += dt; }
    if (!this._claw) return;
    this._claw.t += dt;
    if (!this._claw.held) return;
    const d = Math.atan2(this._queen.y - this._base.y, this._queen.x - this._base.x), pull = Q.tug * (1 + Math.sin(this._time * Q.tugRate));
    this.pos.x = this._base.x + Math.cos(d) * pull + Math.sin(this._time * 31) * 2;
    this.pos.y = this._base.y + Math.sin(d) * pull + Math.sin(this._time * 27) * 2;
  }

  // Up to n pieces of the shell are gone.
  _tear(n) {
    while (this._torn.length < Math.min(n, this._pieces)) {
      this._torn.push(this._time);
      this.hp = this.maxHp * Math.max(F.heart.sliver, 1 - this._torn.length / this._pieces); // the bar is the shell, for now
      this._jolt = 1;
      this.emit({ type: 'sfx', name: 'shellBreak' });
      this.emit({ type: 'sparks', at: { ...this.pos }, count: 16 });
      this.emit({ type: 'shake', px: TRUTH.crackShake });
    }
  }

  // The last piece is torn off first.
  _finaleAdrift(n) {
    if (this._regrowing >= 0) {
      const R = F.regrow, t = this._regrowing;
      return R.far * (1 - Math.pow(1 - clamp01(t / R.burst), 3)) * (1 - ease((t - R.burst - R.hang - n * R.every) / R.home));
    }
    if (!this._ending) return super._finaleAdrift(n);
    const torn = this._torn[this._pieces - 1 - n];
    return torn === undefined ? 0 : (this._time - torn) * F.queen.tearSpeed;
  }

  _drawShellPiece(ctx, v, n, ...rest) {
    if (this._ending && this._adrift(n) > F.queen.tearOut) return;
    super._drawShellPiece(ctx, v, n, ...rest);
  }

  // --- the captains ---

  _openHoles({ width, height }) {
    const X = F.fleet, n = this._t < X.holesFrom ? 0 : Math.min(X.holes.length, 1 + Math.floor((this._t - X.holesFrom) / X.holeEvery));
    while (this._holes.length < n) {
      const [x, y] = X.holes[this._holes.length];
      this._holes.push({ x: x * width, y: y * height, since: this._time });
      this.emit({ type: 'sfx', name: 'rewindLock' });
    }
  }

  _addCaptain(style, bounds) {
    const X = F.fleet, i = this.fleet.length, grown = F.mulligan.grows.find(g => g.style === style);
    const from = grown ? { x: grown.at[0] * bounds.width, y: grown.at[1] * bounds.height } : this._holes[i % this._holes.length];
    const look = X[style] ?? {};
    const inward = Math.atan2(bounds.height / 2 - from.y, bounds.width / 2 - from.x) + between([-0.9, 0.9]);
    const name = { original: null, chen: 'Chen', lopez: 'Lopez' }[style];
    if (grown) { this.emit({ type: 'sfx', name: 'regrown' }); this.emit({ type: 'sparks', at: { ...from }, count: 24, color: MULLIGAN.beamColor }); }
    this.fleet.push({
      style, color: look.color ?? X.colors[i % X.colors.length], tag: name ?? (style === 'captain' && i < X.tags ? F.names[(i - 3) % F.names.length] : null),
      pos: { x: from.x, y: from.y }, vel: grown ? { x: 0, y: 0 } : polar(inward, between(X.maxSpeed)), angle: grown ? -Math.PI / 2 : inward, age: 0,
      slot: i * 2.39996, orbit: look.orbit ?? between(X.orbit), spin: look.orbitSpeed ?? between(X.orbitSpeed) * (Math.random() < 0.5 ? -1 : 1), top: between(X.maxSpeed),
      reload: between(X.reload), foe: null, dash: 0, reel: 0, gone: 0, leave: Math.random(), i,
    });
    if (i < 14 || i % 6 === 0) this.emit({ type: 'sfx', name: 'warpIn' });
  }

  // --- the Mulligan ---

  _sendMulligan({ width, height }) {
    const M = F.mulligan, m = new Mulligan(M.stage[0] * width, height + M.radius * 2);
    m.radius = M.radius;
    m.angle  = 0;
    this._mull = { m, t: 0, from: { ...m.pos }, to: { x: M.stage[0] * width, y: M.stage[1] * height }, tick: 0, grow: null, spent: null };
    this.emit({ type: 'sfx', name: 'warpIn' });
  }

  _runMulligan(dt, { width, height }) {
    const M = F.mulligan, q = this._mull, m = q.m, k = ease(q.t / M.flyTime), fighting = this.state === 'battle';
    q.t += dt;
    m._clock += dt;
    m.angle = q.spent === null ? Math.sin(q.t * 1.3) * 0.25 : m.angle + MULLIGAN.spentSpin * 0.4 * dt;
    m.pos = { x: q.from.x + (q.to.x - q.from.x) * k + Math.sin(q.t * 0.9) * 6, y: q.from.y + (q.to.y - q.from.y) * k + Math.cos(q.t * 0.7) * 5 };
    if (q.spent !== null) { q.spent += dt; m.t = q.spent; q.grow = null; return; }
    if (!fighting || this._t >= M.spentAt) { // everyone is back, and it has nothing left
      q.spent = 0;
      m.state = 'spent';
      this.emit({ type: 'sfx', name: 'mulliganBurnout' });
      this.emit({ type: 'sparks', at: { ...m.pos }, count: M.sparks, color: MULLIGAN.sandColor });
      return;
    }
    const g = M.grows.find(o => this._t >= o.from && this._t < o.to) ?? null;
    if (g && g !== q.grow?.g) {
      q.grow = { g, pos: { x: g.at[0] * width, y: g.at[1] * height }, bits: SHIP_SHAPE.map(() => ({ a: Math.random() * TAU, spin: between([-5, 5]), far: between([0.6, 1]) })) };
      q.tick = 0;
      this.emit({ type: 'sfx', name: 'rewindLock' });
    }
    if (!g) q.grow = null;
    const X = F.fleet, busy = g || this._holes.length;
    m.state = busy ? 'beam' : 'hunt';
    // Its sand runs up through each beam: once for each of the first three, and once for all the rest.
    [m.t, m.beamTime] = g ? [this._t - g.from, g.to - g.from] : [this._t - X.holesFrom, M.spentAt - X.holesFrom];
    if (g && (q.tick -= dt) <= 0) { q.tick = MULLIGAN.tickTime; this.emit({ type: 'sfx', name: 'rewindTick', args: [m.progress] }); }
  }

  // Its beams, the clocks they turn back, and the captain who is growing back in one.
  _drawMulligan(ctx) {
    const M = F.mulligan, { m, grow, spent } = this._mull, open = { width: 1e6, height: 1e6 }; // its beams never go round the edge
    ctx.save();
    const fade = spent === null ? 1 : 1 - clamp01(spent / M.dialFade);
    if (fade > 0 && this.state !== 'replay') for (const h of this._holes) {
      ctx.save();
      ctx.globalAlpha = fade;
      m.rock = { pos: h, radius: M.dial * ease((this._time - h.since) / M.dialFade) * fade };
      m._drawBeam(ctx, open);
      ctx.restore();
    }
    if (grow) {
      m.rock = { pos: grow.pos, radius: M.ship };
      m._drawBeam(ctx, open);
      this._drawRegrowth(ctx, grow, m.progress);
    }
    m.rock = null;
    m.draw(ctx, open);
    ctx.restore();
  }

  // The pieces of a ship, long since blown up, coming back together.
  _drawRegrowth(ctx, { g, pos, bits }, k) {
    const M = F.mulligan, left = 1 - ease(k), scale = 1 + (M.scale - 1) * left, look = F.fleet[g.style];
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(-Math.PI / 2);
    ctx.strokeStyle = look.color;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.25 + 0.75 * k;
    SHIP_SHAPE.forEach((p, i) => {
      const n = SHIP_SHAPE[(i + 1) % SHIP_SHAPE.length], b = bits[i], o = polar(b.a + left * 2, M.scatter * b.far * left);
      const mid = { x: (p.x + n.x) / 2, y: (p.y + n.y) / 2 };
      ctx.save();
      ctx.translate(o.x + mid.x * scale, o.y + mid.y * scale);
      ctx.rotate(b.spin * left);
      ctx.beginPath();
      ctx.moveTo((p.x - mid.x) * scale, (p.y - mid.y) * scale);
      ctx.lineTo((n.x - mid.x) * scale, (n.y - mid.y) * scale);
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }

  // --- she watches ---

  // Once she has let go, her eye comes back: on the Engine, then on what is left of it, then on
  // the player. She shuts it for the explosion.
  _gaze(dt) {
    const Q = F.queen, G = Q.gaze, q = this._queen, eye = q.body.eye;
    q.t += dt;
    q.body._clock += dt;
    if (this._claw) {
      if (this._claw.off === undefined || this._claw.t - this._claw.off < Q.retreatTime) return;
      this._claw = null;
      this._gazeT = 0;
      this.emit({ type: 'sfx', name: 'eyeOpen' });
    }
    this._gazeT += dt;
    const at = this.state === 'replay' ? this._ship?.pos ?? this.pos : this.state === 'boom' ? this._blown : this.pos;
    eye.hole = q.hole;
    eye.look += turnBy(eye.look, Math.atan2(at.y - q.y, at.x - q.x)) * (1 - Math.exp(-G.turn * dt));
    eye.up = ease(this._gazeT / Q.eyeTime);
    const blink = this._gazeT % G.blinkEvery, half = G.blinkTime / 2;
    eye.lid = this.state === 'boom' && this._t < 1 ? 1 - ease(this._t * 2 - 1) : Math.max(0, 1 - Math.abs(blink - half) / half) * (this._gazeT > 1 ? 1 : 0);
  }

  // Fly every captain toward where they want to be, by state.
  _flyFleet(dt, bounds, { target }) {
    const X = F.fleet, focus = this.state === 'battle' ? this._focus() : null, live = this.foes.filter(f => f.state === 'live');
    this._gunT = (this._gunT ?? 0) - dt;
    for (const s of this.fleet) {
      s.age += dt;
      s.reel = Math.max(0, s.reel - dt);
      s.slot += s.spin * dt;
      if (this.state === 'battle' && (!s.foe || s.foe.state !== 'live')) s.foe = Math.random() < X.focus ? focus : pick(live) ?? focus;
      const enemy = this.state === 'battle' ? s.foe : this.state === 'heart' ? this : null;
      const goal = this._goal(s, enemy, target, bounds);
      if (s.reel > 0) s.angle += 14 * dt; // knocked spinning
      else if (s.style === 'chen' && enemy) this._flyChen(s, enemy, dt);
      else if (this.state === 'boom' && this._t > F.boom.cheerAt) { // loops of joy
        s.angle += F.boom.cheerTurn * Math.sign(s.spin) * dt;
        s.vel = polar(s.angle, F.boom.cheerSpeed);
      } else {
        const wx = (goal.x - s.pos.x) * 2, wy = (goal.y - s.pos.y) * 2, top = goal.top ?? s.top, cap = Math.min(1, top / (Math.hypot(wx, wy) || 1)), k = 1 - Math.exp(-X.accel * dt);
        s.vel.x += (wx * cap - s.vel.x) * k; s.vel.y += (wy * cap - s.vel.y) * k;
        const face = goal.face ?? (enemy ? Math.atan2(enemy.pos.y - s.pos.y, enemy.pos.x - s.pos.x) : Math.atan2(s.vel.y, s.vel.x));
        const off = turnBy(s.angle, face);
        s.angle += Math.sign(off) * Math.min(Math.abs(off), X.turn * dt);
      }
      s.pos.x += s.vel.x * dt; s.pos.y += s.vel.y * dt;
      s.reload -= dt;
      if (enemy && s.reload <= 0 && s.reel <= 0 && (this.state !== 'heart' || this._t > F.heart.stripTime)) {
        s.reload = X[s.style]?.reload ?? between(X.reload);
        this._shootAt(s, enemy);
      }
    }
    for (const b of this._fire) {
      b.t -= dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.t > 0) continue;
      if (b.foe.flash !== undefined) b.foe.flash = Math.max(b.foe.flash, 0.03);
      if (Math.random() < X.sparkChance) this.emit({ type: 'sparks', at: { x: b.x, y: b.y }, count: 2, color: b.color });
    }
    this._fire = this._fire.filter(b => b.t > 0);
  }

  _shootAt(s, enemy) {
    const X = F.fleet;
    if (this._fire.length >= X.maxShots) return;
    const size = enemy === this ? 20 : enemy.size * 0.4, o = polar(Math.random() * TAU, Math.random() * size);
    const x = enemy.pos.x + o.x + (enemy.kind === 'architect' ? 60 : 0), y = enemy.pos.y + o.y;
    const len = Math.hypot(x - s.pos.x, y - s.pos.y) || 1, k = X.shotSpeed / len;
    this._fire.push({ x: s.pos.x, y: s.pos.y, vx: (x - s.pos.x) * k, vy: (y - s.pos.y) * k, t: len / X.shotSpeed, foe: enemy, color: s.color });
    if (this._gunT <= 0) { this._gunT = X.gunEvery; this.emit({ type: 'sfx', name: 'gun' }); }
  }

  // { x, y, face?, top? }
  _goal(s, enemy, target, { width, height }) {
    if (this.state === 'plead') { // a ring round the heart, everyone facing in
      const P = F.plead, c = this._stage;
      let row = 0, left = s.i;
      for (let room = this._room(0); left >= room; room = this._room(++row)) left -= room;
      const before = s.i - left, inRow = Math.min(this._room(row), this.fleet.length - before);
      const a = left / inRow * TAU + row * 0.13, r = P.ring + row * P.ringGap;
      return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r * 0.95, face: a + Math.PI, top: 420 };
    }
    if (s.style === 'original' && target && this.state !== 'boom') { // on the player's wing
      const [back, side] = F.fleet.original.wing, c = Math.cos(target.angle), n = Math.sin(target.angle);
      return { x: target.pos.x + c * back - n * side, y: target.pos.y + n * back + c * side, top: 460, face: enemy ? undefined : target.angle };
    }
    if (enemy) {
      const near = enemy === this ? 60 : enemy.size * 0.6;
      return { x: enemy.pos.x + Math.cos(s.slot) * (s.orbit + near), y: Math.max(30, Math.min(height - 30, enemy.pos.y + Math.sin(s.slot) * (s.orbit + near))) };
    }
    if (this.state === 'replay' && s.leaving) return { ...s.leaving, top: 420 };
    // Nothing to do: drift round the edge and watch.
    return { x: width / 2 + Math.cos(s.slot * 0.4) * (330 + s.orbit), y: height / 2 + Math.sin(s.slot * 0.4) * (230 + s.orbit * 0.7), top: F.fleet.watchSpeed };
  }

  _room(row) { const P = F.plead; return Math.floor(TAU * (P.ring + row * P.ringGap) / P.perShip); }

  // Chen lines up, then goes straight through.
  _flyChen(s, enemy, dt) {
    const C = F.fleet.chen;
    s.dash -= dt;
    if (s.dash <= -C.wind) { // go
      s.dash = C.dashTime;
      s.angle = Math.atan2(enemy.pos.y - s.pos.y, enemy.pos.x - s.pos.x);
      s.vel = polar(s.angle, C.dash);
      s.struck = false;
    }
    if (s.dash > 0) {
      if (!s.struck && Math.hypot(enemy.pos.x - s.pos.x, enemy.pos.y - s.pos.y) < (enemy.size ?? 40)) {
        s.struck = true;
        this.emit({ type: 'sparks', at: { ...s.pos }, count: 14, color: s.color });
        this.emit({ type: 'sfx', name: 'stoneKnock' });
        if (enemy !== this) this._hurtFoe(enemy, C.damage);
      }
      return;
    }
    const keep = Math.pow(0.01, dt), off = turnBy(s.angle, Math.atan2(enemy.pos.y - s.pos.y, enemy.pos.x - s.pos.x));
    s.vel.x *= keep; s.vel.y *= keep;
    s.angle += Math.sign(off) * Math.min(Math.abs(off), 9 * dt);
  }

  // --- the heart ---

  _strip() {
    this._tear(this._pieces);
    this._claw.off = this._claw.t;
    this._moves = [];
    this._bolts = [];
    this._voices = [];
    this._voiceT = 0;
    this._from = { ...this.pos };
    this.title = 'The Truth';
    this.hp = this.maxHp;
    this.playTrack(F.music.heart);
    this.emit({ type: 'blast', at: { ...this.pos }, radius: this.radius });
    this.emit({ type: 'shake', px: TRUTH.shatterShake });
    this._speak(F.lines.strip, 'dobbs');
    this._speak(F.lines.heart);
    this._next('heart');
  }

  _heart(dt, bounds, ctx) {
    const H = F.heart, t = this._t - H.stripTime, floor = this.maxHp * H.sliver;
    if (this._claw) this._claw.t += dt;
    this.radius = this._size * (1 + (F.regrow.size - 1) * (1 - ease(this._t / H.stripTime))); // the heart is no bigger than it was
    this._flyFleet(dt, bounds, ctx);
    if (t < 0) return;
    // It has nowhere to go, and goes there fast.
    const k = ease(t / 1.2), D = H.dart, c = { x: bounds.width / 2, y: bounds.height * F.plead.at[1] };
    const want = { x: c.x + Math.sin(t * D.xRate) * D.x, y: c.y + Math.sin(t * D.yRate + 1) * D.y };
    this.pos = { x: this._from.x + (want.x - this._from.x) * k, y: this._from.y + (want.y - this._from.y) * k };
    this._jolt = Math.max(this._jolt, 0.35 + 0.3 * Math.random());
    this.hp -= this.maxHp * (1 - H.sliver) / H.runTime * dt;
    for (const b of ctx.bullets ?? []) {
      if (b.dead || !this._near(b.pos, this.pos, H.radius, bounds)) continue;
      b.dead = true;
      this._jolt = 1;
      this.hp -= this.maxHp * H.hitPower * (b.damage ?? 1);
      this.emit({ type: 'sparks', at: { ...b.pos }, count: 8, color: TRUTH.shell.heart.color });
      this.emit({ type: 'sfx', name: 'hit' });
    }
    if (this.hp > floor) return;
    this.hp = floor;
    this._fire = [];
    this._voices = [];
    this._from  = { ...this.pos };
    this._stage = { x: bounds.width * F.plead.at[0], y: bounds.height * F.plead.at[1] };
    this._armed = false;
    this._shot  = null;
    this._line  = 0;
    this._letters = 0;
    this._rest  = 0;
    for (const b of ctx.bullets ?? []) b.dead = true;
    this.playTrack(F.music.plead);
    this._next('plead');
  }

  // --- it bargains ---

  _plead(dt, bounds, ctx) {
    const P = F.plead, lines = F.lines.plead, k = ease(this._t / F.heart.stopTime);
    this.pos = { x: this._from.x + (this._stage.x - this._from.x) * k + (Math.random() - 0.5) * P.tremble, y: this._from.y + (this._stage.y - this._from.y) * k + (Math.random() - 0.5) * P.tremble };
    this._flyFleet(dt, bounds, ctx);
    this._run([
      [P.nudgeAt, () => this._speak(F.lines.waiting, 'dobbs')],
      [P.armAt + P.nudgeEvery, () => this._speak(F.lines.nudge, 'dobbs')],
      [P.armAt + P.nudgeEvery * 2, () => this._speak(F.lines.nudge, 'dobbs')],
    ]);
    // The key has to come up first: a held trigger doesn't end this.
    if (this._t > P.armAt && !ctx.firing) this._armed = true;
    if (!this._armed) for (const b of ctx.bullets ?? []) b.dead = true;
    this._shot = null;
    for (const b of ctx.bullets ?? []) {
      if (b.dead) continue;
      const d = wrappedDelta(b.pos, this.pos, bounds), len = Math.hypot(d.x, d.y) || 1;
      if (len < F.heart.radius) { b.dead = true; this._lastWord(); return; }
      const speed = Math.hypot(b.vel.x, b.vel.y) || 1, ahead = (d.x * b.vel.x + d.y * b.vel.y) / speed, wide = Math.abs(d.x * b.vel.y - d.y * b.vel.x) / speed;
      if (ahead > 0 && wide < F.heart.radius && ahead < BULLET.maxDistance - (b.distanceTraveled ?? 0) + F.heart.radius) this._shot = { left: Math.min(this._shot?.left ?? Infinity, ahead - F.heart.radius) }; // the nearest of them
    }
    if (this._shot) { // it sees it coming, and gets as far as the shot lets it
      this._shotFrom ??= Math.max(20, this._shot.left);
      this._cut = F.lines.cut.slice(0, Math.ceil(F.lines.cut.length * clamp01(1 - this._shot.left / this._shotFrom)));
      return;
    }
    this._shotFrom = null;
    this._cut = null;
    if (this._t < P.talkAt) return;
    // Faster and faster.
    const hurry = Math.min(1, this._line / (lines.length - 1)), text = lines[Math.min(this._line, lines.length - 1)];
    const before = Math.floor(this._letters);
    if (this._letters < text.length) {
      this._letters += (P.letters[0] + (P.letters[1] - P.letters[0]) * hurry) * dt;
      if (Math.floor(this._letters / 3) !== Math.floor(before / 3)) this._jolt = Math.max(this._jolt, 0.4);
      this._rest = 0;
    } else if ((this._rest += dt) > P.rest[0] + (P.rest[1] - P.rest[0]) * hurry && this._line < lines.length - 1) {
      this._line++;
      this._letters = 0;
    }
  }

  // The player's answer.
  _lastWord() {
    this._cut  = `${F.lines.cut}-`;
    this._shot = null;
    this._voices = [];
    this.hp    = 0;
    this._blown = { ...this.pos };
    this._blasts = 0;
    this._flareT = 0;
    this._pushed = false;
    const S = F.boom.streaks;
    this._streaks = Array.from({ length: S.count }, () => ({ a: Math.random() * TAU, v: between(S.speed), color: pick(S.colors) }));
    this._burstScreen(this.pos);
    this.emit({ type: 'sfx', name: 'shellBreak' });
    this.emit({ type: 'sfx', name: 'lastLight' });
    this.emit({ type: 'sfx', name: 'implode' });
    this._next('boom');
  }

  _boom(dt, bounds, ctx) {
    const B = F.boom, t = this._t;
    if (!this._pushed) {
      this._pushed = true;
      for (const s of [ctx.target, ...this.fleet]) {
        if (!s) continue;
        const a = Math.atan2(s.pos.y - this._blown.y, s.pos.x - this._blown.x);
        s.vel = polar(a, B.push);
        if (s.style) s.reel = 0.7 + Math.random() * 0.6;
      }
    }
    if (t < B.shakes) this.emit({ type: 'shake', px: B.shake * (1 - t / B.shakes * 0.6) });
    while (this._blasts < B.blasts && t >= B.over * Math.pow(this._blasts / B.blasts, 1.7)) { // thick at first, spreading and thinning
      const k = this._blasts++ / B.blasts, a = Math.random() * TAU, r = B.spread * k * between([0.5, 1]);
      this.emit({ type: 'blast', at: { x: this._blown.x + Math.cos(a) * r, y: this._blown.y + Math.sin(a) * r }, radius: B.size[1] + (B.size[0] - B.size[1]) * k });
    }
    this._flyFleet(dt, bounds, ctx);
    if (t > B.cheerAt && (this._flareT -= dt) <= 0 && this.fleet.length) { // flares, from all over
      this._flareT = B.flareEvery;
      const s = pick(this.fleet);
      this.emit({ type: 'sparks', at: { ...s.pos }, count: 9, color: s.color });
    }
    this._run([
      [B.cheerAt, () => { this.playTrack(F.music.boom); this._speak(F.lines.cheer, 'dobbs'); }],
      [B.time, () => {
        this.pos = { ...this._blown };
        this.angle = 0;
        this._next('wreck');
      }],
    ]);
  }

  // --- what was in it ---

  _wreck(dt, bounds, ctx) {
    const R = F.recording;
    this._flyFleet(dt, bounds, ctx);
    this.pos = { x: this._blown.x + Math.sin(this._t * 0.8) * R.drift, y: this._blown.y + Math.cos(this._t * 0.6) * R.drift };
    this._run([[R.hintAt, () => this._speak(F.lines.blinking, 'dobbs')]]);
    if (!ctx.target || this._t < 0.6 || !this._near(ctx.target.pos, this.pos, R.reach, bounds)) return;
    this.emit({ type: 'sfx', name: 'childFree' });
    this._voices = [];
    this._letters = 0;
    this.playTrack(F.music.recording);
    this._next('replay');
  }

  _replay(dt, bounds, ctx) {
    const R = F.recording, said = 1 + FIRST_LINE.length / R.letters;
    this._letters = Math.min(FIRST_LINE.length, Math.max(0, this._t - 1) * R.letters);
    if (this._letters > 0 && this._letters < FIRST_LINE.length) this._jolt = Math.max(this._jolt, 0.25 + 0.25 * Math.random());
    if (this._t > R.homeAt) for (const s of this.fleet) {
      if (this._t < R.homeAt + s.leave * R.homeOver || s.gone) continue;
      s.leaving ??= [...this._holes].sort((a, b) => Math.hypot(a.x - s.pos.x, a.y - s.pos.y) - Math.hypot(b.x - s.pos.x, b.y - s.pos.y))[0];
      if (Math.hypot(s.leaving.x - s.pos.x, s.leaving.y - s.pos.y) < 26) s.gone = 1;
    }
    if (this._t > R.homeAt - R.waysOpen && !this._waysHome) { // the Queen sees them home
      this._waysHome = true;
      const { width, height } = bounds;
      this._holes = F.fleet.holes.map(([x, y]) => ({ x: x * width, y: y * height, since: this._time }));
      this.emit({ type: 'sfx', name: 'riftOpen' });
    }
    this.fleet = this.fleet.filter(s => !s.gone);
    this._flyFleet(dt, bounds, ctx);
    this._run([
      [said + R.yoursAt[0], () => this._speak(F.lines.yours[0], 'dobbs')],
      [said + R.yoursAt[1], () => this._speak(F.lines.yours[1], 'dobbs')],
      [R.homeAt - 1, () => this._speak(F.lines.home, 'original')],
      [R.endAt, () => {
        const { minCoins, maxCoins, minPlatinum, maxPlatinum, minDilithium, maxDilithium } = this;
        this.emit({ type: 'loot', at: { ...this.pos }, loot: { minCoins, maxCoins, minPlatinum, maxPlatinum, minDilithium, maxDilithium } });
        this.exitMusic = F.music.recording; // it plays on until they leave
        this.peaceful = this.freed = this.dying = true;
        this.deathTimer = 0;
      }],
    ]);
  }

  // --- drawing ---

  drawBackdrop(ctx, bounds) {
    super.drawBackdrop(ctx, bounds);
    if (!this._ending) return;
    if (this._waysHome) for (const h of this._holes) this._drawWayIn(ctx, h, (this._time - h.since) / 0.8, F.fleet.holeScale, 1);
    if (this._queen) this._drawWayIn(ctx, this._queen, this._queen.t / F.queen.holeTime, F.queen.scale, 0);
    for (const m of this._moves) this._drawMove(ctx, m);
    for (const f of this.foes) this._drawFoe(ctx, f);
  }

  // One of the Queen's holes, drawn by her.
  _drawWayIn(ctx, at, k, scale, pair) {
    if (!this._queen) return;
    const shut = this.state === 'replay' ? 1 - ease((this._t - F.recording.homeAt - F.recording.homeOver) / 1) : 1;
    const { body, hole } = this._queen, claw = this._claw;
    body.claw = { ...body.claw, hole: pair === 0 && claw ? hole : null, held: pair === 0 && claw?.held ? this : null };
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.scale(scale, scale);
    body._drawHole(ctx, pair === 0 ? hole : { ...hole, pair: 1 }, 0, 0, ease(k) * shut);
    ctx.restore();
  }

  _drawClawArm(ctx) {
    const C = this._claw, Q = F.queen;
    if (!C || this._bare) return;
    const { body, hole, x, y } = this._queen, off = C.off === undefined ? 0 : clamp01((C.t - C.off) / Q.retreatTime);
    if (off >= 1) return;
    const grip = this._ending && this.state === 'battle' ? this.pos : this._from;
    const d = { x: grip.x - x, y: grip.y - y }, full = Math.hypot(d.x, d.y) - this.radius * 0.45;
    body.claw = { hole, state: off ? 'back' : 'reach', t: 0, angle: Math.atan2(d.y, d.x), len: full / Q.scale * ease(C.t / Q.reachTime) * (1 - ease(off)), held: C.held ? this : null, flash: 0 };
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(Q.scale, Q.scale);
    body._drawClaw(ctx, 0, 0);
    ctx.restore();
  }

  _drawFoe(ctx, f) {
    if (f.state === 'gone' || (f.state === 'form' && f.t < 0)) return;
    const k = f.state === 'form' ? ease(f.t / F.foes.formTime) : 1;
    if (f.state === 'dying' && Math.floor(f.t * 24) % 2) return;
    ctx.save();
    if (f.state === 'form' && this.state === 'reform') { // the Engine is making it. (It makes no such line to the Queen)
      ctx.strokeStyle = f.color;
      ctx.globalAlpha = 0.5 * (1 - k) + 0.2 * Math.random();
      ctx.beginPath(); ctx.moveTo(this.pos.x, this.pos.y); ctx.lineTo(f.pos.x, f.pos.y); ctx.stroke();
    }
    // Its colours close in on it as it forms, and slip now and then after.
    const slip = f.state === 'form' ? (1 - k) * F.foes.slip : Math.max(0, Math.sin(this._time * 2.3 + f.seed) - 0.93) * 120;
    if (slip > 0.5) for (const [side, color] of [[-1, TRUTH.wire.left], [1, TRUTH.wire.right]]) this._drawFoeBody(ctx, f, side * slip, color, 0.5 * k);
    this._drawFoeBody(ctx, f, 0, f.flash > 0 ? BOSS.hitFlashColor : f.color, F.foes.alpha * k);
    ctx.restore();
  }

  _drawFoeBody(ctx, f, dx, color, alpha) {
    const x = f.pos.x + dx, y = f.pos.y;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    if (f.kind === 'architect') this._drawBow(ctx, x, y, color);
    else if (f.kind === 'inquisitor') {
      f.body.pos = { x, y: y + FACADE_DROP * f.size };
      const kept = f.body.color;
      f.body.color = color;
      f.body._drawFacade(ctx, f.size, alpha, this._moves.some(m => m.foe === f) ? 1 : 0.2);
      f.body.color = kept;
    } else {
      f.body.angle = f.angle;
      f.body.pos = { x, y };
      f.body.drawBody(ctx, x, y);
    }
    ctx.restore();
  }

  _drawBow(ctx, x, y, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = 2.5;
    ctx.fillStyle = DREADNOUGHT.solidFill;
    ctx.beginPath();
    BOW.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha *= 0.6;
    ctx.beginPath();
    for (const s of [-1, 1]) { // plating, running back from the mouth
      ctx.moveTo(24, 0); ctx.lineTo(150, s * 40); ctx.lineTo(760, s * 62);
      ctx.moveTo(90, s * 22); ctx.lineTo(150, s * 98);
      for (let i = 0; i < 5; i++) { const px = 190 + i * 60; ctx.moveTo(px, s * 46); ctx.lineTo(px + 12, s * (104 + i * 9)); }
    }
    ctx.stroke();
    ctx.fillStyle = DREADNOUGHT.panels.lightColor;
    for (let i = 0; i < 16; i++) for (const s of [-1, 1]) if (Math.sin(i * 7.3 + s) > -0.3) ctx.fillRect(130 + i * 26, s * (56 + (i % 3) * 12), 4, 3);
    ctx.restore();
  }

  _drawMove(ctx, m) {
    const f = m.foe, M = F.moves[m.kind], k = m.t / M.time;
    ctx.save();
    ctx.strokeStyle = f.color;
    ctx.lineWidth = 1.5;
    if (m.kind === 'whip' && m.tip) {
      ctx.beginPath();
      ctx.moveTo(f.pos.x, f.pos.y);
      ctx.quadraticCurveTo((f.pos.x + m.tip.x) / 2 + 18, (f.pos.y + m.tip.y) / 2 - 18, m.tip.x, m.tip.y);
      ctx.moveTo(m.tip.x + M.radius, m.tip.y);
      ctx.arc(m.tip.x, m.tip.y, M.radius, 0, TAU);
      ctx.stroke();
    } else if (m.kind === 'maw') { // streaks into the mouth
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = f.angle + (i / 15 - 0.5) * 1.5, r = f.size + (1 - ((m.t * 1.6 + i * 0.37) % 1)) * 260, p = polar(a, r), q = polar(a, r + 26);
        ctx.moveTo(f.pos.x + p.x, f.pos.y + p.y); ctx.lineTo(f.pos.x + q.x, f.pos.y + q.y);
      }
      ctx.stroke();
    } else if (m.kind === 'field') { // rings closing, then flying out
      const out = m.t > M.flip;
      for (let i = 0; i < M.rings; i++) {
        const p = (m.t * (out ? 1.6 : 0.8) + i / M.rings) % 1, r = f.size + (out ? p : 1 - p) * (M.reach - f.size) * 0.7;
        ctx.globalAlpha = 0.6 * (1 - r / M.reach);
        ctx.beginPath(); ctx.arc(f.pos.x, f.pos.y, r, 0, TAU); ctx.stroke();
      }
    } else if (m.kind === 'beam') {
      const d = toward(f.pos, m.at.pos);
      ctx.strokeStyle = M.color;
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(m.t * 40);
      ctx.beginPath();
      for (const w of [-9, 0, 9]) { ctx.moveTo(f.pos.x, f.pos.y); ctx.lineTo(f.pos.x + d.x + w, f.pos.y + d.y + w); }
      ctx.stroke();
    } else if (m.kind === 'toll') {
      ctx.strokeStyle = M.color;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.8 * (1 - k);
      for (const gap of [0, 22]) if (m.t * M.speed > gap) { ctx.beginPath(); ctx.arc(f.pos.x, f.pos.y, m.t * M.speed - gap, 0, TAU); ctx.stroke(); }
    }
    ctx.restore();
  }

  drawBody(ctx, x, y) {
    if (this._bare) return;
    const bare = this.state === 'plead' || (this.state === 'heart' && this._t > F.heart.stripTime);
    if (bare) { this._drawHeart(ctx, x, y, this.radius * F.heart.scale * (this.state === 'plead' ? 1 - (1 - F.plead.shrink) * ease(this._t / F.heart.stopTime) : 1)); return; }
    if (this._torn.length || this._regrowing >= 0) this._drawHeart(ctx, x, y, this.radius);
    super.drawBody(ctx, x, y);
  }

  drawOverlay(ctx, bounds) {
    super.drawOverlay(ctx, bounds);
    if (!this._ending) return;
    ctx.save();
    this._drawClawArm(ctx);
    if (this._mull) this._drawMulligan(ctx);
    ctx.strokeStyle = F.moves.shotColor;
    for (const b of this._bolts) drawAtWrappedPositions(b.pos, b.radius * 1.3, bounds, (x, y) => {
      ctx.strokeStyle = b.rock ? F.moves.whip.rock : F.moves.shotColor;
      if (b.rock) drawPolygon(ctx, b.shape, { x, y, angle: b.age * 5 });
      else { ctx.beginPath(); ctx.arc(x, y, b.radius, 0, TAU); ctx.stroke(); }
    });
    this._drawFleet(ctx);
    this._drawPlayer(ctx, bounds);
    if (this._erase < 2.2) { // it tries to wipe them away
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 6;
      ctx.globalAlpha = 1 - this._erase / 2.2;
      ctx.beginPath(); ctx.arc(this.pos.x, this.pos.y, this._erase * F.fleet.eraseSpeed, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (this.state === 'boom') this._drawBoom(ctx, bounds);
    if (this.state === 'wreck' || this.state === 'replay') this._drawRecording(ctx);
    this._drawWords(ctx, bounds);
    ctx.restore();
  }

  // The player's ship again, bolder and glowing, on top of the captains.
  _drawPlayer(ctx, bounds) {
    const P = F.player, ship = this._ship, k = this._bold;
    if (!ship || !k) return;
    const r = P.glow * (1 + P.pulse * Math.sin(this._time * P.pulseRate * TAU)), scale = 1 + (P.scale - 1) * k;
    ctx.save();
    ctx.lineJoin = 'round';
    drawAtWrappedPositions(ship.pos, r, bounds, (x, y) => {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, `rgba(${P.glowColor},${P.glowAlpha * k})`);
      glow.addColorStop(1, `rgba(${P.glowColor},0)`);
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.lineWidth = 1.5 + (P.width - 1.5) * k;
      if (ship.thrusting) { ctx.strokeStyle = SHIP.flameColor; drawPolygon(ctx, FLAME_SHAPE, { x, y, angle: ship.angle, scale }); }
      ctx.strokeStyle = P.color;
      drawPolygon(ctx, SHIP_SHAPE, { x, y, angle: ship.angle, scale, fill: P.fill });
    });
    ctx.restore();
  }

  // Hundreds of ships: one path for each colour.
  _drawFleet(ctx) {
    const paths = new Map(), flames = new Path2D(), add = (path, shape, s, scale = 1) => {
      const c = Math.cos(s.angle) * scale, n = Math.sin(s.angle) * scale;
      shape.forEach((p, i) => path[i ? 'lineTo' : 'moveTo'](s.pos.x + p.x * c - p.y * n, s.pos.y + p.x * n + p.y * c));
      path.closePath();
    };
    for (const s of this.fleet) {
      let path = paths.get(s.color);
      if (!path) paths.set(s.color, path = new Path2D());
      add(path, SHIP_SHAPE, s);
      if (s.style === 'original') add(path, SHIP_SHAPE, s, 0.5);
      if (Math.hypot(s.vel.x, s.vel.y) > 90 && (s.i + Math.floor(this._time * 20)) % 3) add(flames, FLAME_SHAPE, s);
    }
    ctx.save();
    ctx.globalAlpha = 1 - (1 - F.player.crowdAlpha) * (this._bold ?? 0);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = SHIP.flameColor;
    ctx.stroke(flames);
    for (const [color, path] of paths) { ctx.strokeStyle = color; ctx.stroke(path); }
    ctx.strokeStyle = '#fff';
    ctx.beginPath();
    for (const b of this._fire) { ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016); }
    ctx.stroke();
    ctx.font = F.fleet.tagFont;
    ctx.textAlign = 'center';
    for (const s of this.fleet) {
      if (!s.tag || s.age > F.fleet.tagTime) continue;
      ctx.globalAlpha = Math.min(1, (F.fleet.tagTime - s.age) * 2);
      ctx.fillStyle = s.color;
      ctx.fillText(s.tag, s.pos.x, s.pos.y - 18);
    }
    ctx.restore();
  }

  _drawBoom(ctx, bounds) {
    const B = F.boom, { x, y } = this._blown;
    ctx.save();
    const fire = this._t / B.fire.time;
    if (fire < 1) {
      const r = B.fire.radius * (1 - Math.pow(1 - fire, 3)), glow = ctx.createRadialGradient(x, y, 0, x, y, r + 1);
      glow.addColorStop(0, `rgba(255,255,235,${1 - fire})`);
      glow.addColorStop(0.5, `rgba(${B.fire.color},${0.7 * (1 - fire)})`);
      glow.addColorStop(1, `rgba(${B.fire.color},0)`);
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, r + 1, 0, TAU); ctx.fill();
    }
    const S = B.streaks, age = this._t / S.time;
    if (age < 1) {
      ctx.globalAlpha = 1 - age;
      ctx.lineWidth = 2;
      for (const color of S.colors) {
        ctx.strokeStyle = color;
        ctx.beginPath();
        for (const s of this._streaks) {
          if (s.color !== color) continue;
          const far = s.v * this._t * (1 - age * 0.4), near = Math.max(0, far - s.v * S.length), c = Math.cos(s.a), n = Math.sin(s.a);
          ctx.moveTo(x + c * near, y + n * near); ctx.lineTo(x + c * far, y + n * far);
        }
        ctx.stroke();
      }
    }
    ctx.strokeStyle = B.ringColor;
    for (const r of B.rings) {
      const t = this._t - r.at, far = t * r.speed;
      if (t < 0 || far > 1300) continue;
      ctx.globalAlpha = 1 - far / 1300;
      ctx.lineWidth = 10 * (1 - far / 1300) + 1;
      ctx.beginPath(); ctx.arc(x, y, far, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = Math.max(0, 1 - this._t / B.flash);
    ctx.fillStyle = '#fff';
    if (this._t < B.flash) ctx.fillRect(0, 0, bounds.width, bounds.height);
    ctx.restore();
  }

  // A little reel-to-reel, blinking. Its voice is a wave, like the heart's was.
  _drawRecording(ctx) {
    const R = F.recording, { x, y } = this.pos, s = R.size, on = Math.sin(this._time * R.blink * TAU) > 0;
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = R.color;
    ctx.lineWidth = 1.5;
    if (this.state === 'wreck' && this._t > R.hintAt) {
      const p = (this._time * 0.8) % 1;
      ctx.globalAlpha = 1 - p;
      ctx.beginPath(); ctx.arc(x, y, s + p * 44, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.translate(x, y);
    ctx.save();
    if (this.state === 'wreck') ctx.rotate(this._time * R.spin);
    ctx.strokeRect(-s, -s * 0.65, s * 2, s * 1.3);
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.arc(side * s * 0.45, 0, s * 0.3, 0, TAU);
      const a = this._time * (this.state === 'replay' ? 5 : 0);
      ctx.moveTo(side * s * 0.45, 0); ctx.lineTo(side * s * 0.45 + Math.cos(a) * s * 0.3, Math.sin(a) * s * 0.3);
      ctx.stroke();
    }
    if (on) { ctx.beginPath(); ctx.arc(s * 0.75, -s * 0.42, 2, 0, TAU); ctx.fill(); }
    ctx.restore();
    ctx.restore();
  }

  _drawWords(ctx, bounds) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = F.text.font;
    for (const t of this._texts) {
      ctx.globalAlpha = Math.min(1, (F.text.life - t.age) * 2);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y - t.age * F.text.rise);
    }
    ctx.globalAlpha = 1;
    // What the heart says, letter by letter.
    const P = F.plead, lines = F.lines.plead;
    const said = this.state === 'plead' ? this._cut ?? lines[Math.min(this._line, lines.length - 1)].slice(0, Math.floor(this._letters))
      : this.state === 'boom' && this._t < 1.4 ? this._cut : '';
    if (said) this._caption(ctx, said, bounds.width / 2, bounds.height * P.textY, P.font, this.state === 'boom' ? '#000' : P.color);
    if (this.state === 'replay') {
      const R = F.recording, y = bounds.height * P.textY;
      ctx.globalAlpha = clamp01(this._t) * (1 - clamp01((this._t - R.homeAt) / 1.5));
      this._caption(ctx, R.prefix, bounds.width / 2, y - 36, F.text.font, R.color);
      this._caption(ctx, FIRST_LINE.slice(0, Math.floor(this._letters)), bounds.width / 2, y, R.font, '#fff');
    }
    ctx.restore();
  }

  // Readable over whatever is behind it.
  _caption(ctx, text, x, y, font, color) {
    ctx.save();
    ctx.font = font;
    const w = ctx.measureText(text).width;
    if (color !== '#000') { ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(x - w / 2 - 12, y - 18, w + 24, 36); }
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }
};
