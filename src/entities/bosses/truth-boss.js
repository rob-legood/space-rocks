import { TRUTH, SHIP, BOSS } from '../../config.js';
import { circlesOverlap, wrappedDelta } from '../../utils/collision.js';
import { drawAtWrappedPositions, wrap } from '../../utils/canvas.js';

// The Truth Engine's false victory and what comes after it (truth.js): a mixin, withBossSwap.
//   fake   it blows up, and the field is quiet. Then the explosion runs backwards
//   take   one last swap: the player is drawn into it
//   boss   "You're the Boss": the player is the Engine, health bar and all. The ships that come
//          are the player's own earlier flights, along the same routes and firing when the player
//          fired, but aimed at the player. They fly to the end of the recording and back again.
//          Each comes back until its lives are gone. An empty bar costs the player a life
//   alone  the last of them is gone. The player has the ship back. (The Queen and the lost
//          captains belong here; until they're built, the Engine leaves and the exit opens.)
const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => { const k = clamp01(t); return k * k * (3 - 2 * k); };
const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export const withBossSwap = (Base) => class extends Base {
  _bossSay(key, prefix = TRUTH.coachPrefix) { this.emit({ type: 'taunt', prefix, text: TRUTH.boss.lines[key] }); }

  // --- the false victory ---

  _startFake() {
    if (this._rec?.length) this._keepRun();
    this._finale   = true;
    this._blasts   = 0;
    this._beats    = 0;
    this.lowMark   = null;
    this._homing   = [];
    this.emit({ type: 'taunt', text: this.defeatTaunt });
    this._go('fake');
  }

  get _hidden()  { return this.state === 'fake' && this._t >= TRUTH.boss.blowAt && this._t < TRUTH.boss.backAt; }
  get hidesBar() { return this._hidden; }

  _fake(dt, bounds, ctx) {
    const B = TRUTH.boss, t = this._t;
    if (this._blasts === 0) for (const b of ctx.enemyBullets ?? []) b.dead = true;
    while (t < B.blowAt && t >= this._blasts * BOSS.death.blastInterval) {
      this._blasts++;
      const a = Math.random() * TAU, r = Math.random() * this.radius;
      this.emit({ type: 'blast', at: { x: this.pos.x + Math.cos(a) * r, y: this.pos.y + Math.sin(a) * r }, radius: this.radius * BOSS.death.blastScale });
    }
    const beats = [
      [B.blowAt, () => {
        this.emit({ type: 'blast', at: { ...this.pos }, radius: this.radius * 1.5 });
        this.emit({ type: 'shake', px: TRUTH.shatterShake });
        this.emit({ type: 'sfx', name: 'lastLight' });
        this._blownAt = { ...this.pos };
      }],
      [B.cheerAt, () => this._bossSay('cheer')],
      [B.backAt, () => {
        this.emit({ type: 'sfx', name: 'implode' });
        this.emit({ type: 'taunt', text: B.lines.back });
      }],
    ];
    while (this._beats < beats.length && t >= beats[this._beats][0]) beats[this._beats++][1]();
    if (t >= B.backAt) {
      const k = ease((t - B.backAt) / B.backTime);
      this.hp  = this.maxHp * k;
      this.pos = { x: this._blownAt.x + (bounds.width / 2 - this._blownAt.x) * k, y: this._blownAt.y + (bounds.height / 2 - this._blownAt.y) * k };
      if (k >= 1 && ctx.target) this._startTake(ctx);
    }
  }

  // --- the swap ---

  _startTake({ target }) {
    this._finale  = true;
    this._heading = target.angle;
    this._from    = { ...target.pos };
    this.emit({ type: 'sfx', name: 'riftOpen' });
    this.emit({ type: 'taunt', text: TRUTH.boss.lines.take });
    this._go('take');
  }

  _take(dt, bounds, { target }) {
    const B = TRUTH.boss;
    if (!target) return;
    const k = ease(this._t / B.takeTime), d = wrappedDelta(this._from, this.pos, bounds);
    target.pos.x = this._from.x + d.x * k; target.pos.y = this._from.y + d.y * k;
    wrap(target.pos, bounds);
    target.vel = { x: 0, y: 0 };
    target.thrusting = false;
    target.drawScale = 1 - k;
    if (this._t < B.takeTime) return;
    target.drawScale = 0;
    this._title = this.title;
    this.title  = B.title;
    this.hp = this.maxHp = B.hp;
    this.selfVel  = { x: 0, y: 0 };
    this._shots2  = []; // theirs
    this._volleys = []; // the player's
    this._reload  = 0;
    this._down    = 0;
    this._grace   = B.grace;
    while (this.ghosts.length < B.minSelves) this.ghosts.push(cannedRun(this.ghosts.length, bounds)); // Level 0, starting here
    this.selves = this.ghosts.slice(-B.maxSelves).map((g, i) => self(g, i));
    this.ghosts = [];
    this._bossSay('start');
    this._go('boss');
  }

  // --- you're the boss ---

  _boss(dt, bounds, ctx) {
    const B = TRUTH.boss;
    this._grace = Math.max(0, this._grace - dt);
    if (this._down > 0) {
      this._down -= dt;
      this.hp = this.maxHp * clamp01(1 - this._down / B.downTime);
      if (this._down <= 0) { this.hp = this.maxHp; this._grace = B.grace; }
    } else this._flyBoss(dt, bounds, ctx);
    for (const s of this.selves) this._flySelf(s, dt, bounds);
    this._bossShots(dt, bounds);
    if (ctx.target) {
      ctx.target.pos.x = this.pos.x; ctx.target.pos.y = this.pos.y;
      ctx.target.vel = { x: 0, y: 0 };
      ctx.target.angle = this._heading;
    }
    if (!this.selves.some(s => s.lives > 0)) this._startAlone(bounds, ctx);
  }

  _flyBoss(dt, bounds, { controls = {}, firing = false }) {
    const B = TRUTH.boss, v = this.selfVel;
    this._heading += ((controls.right ? 1 : 0) - (controls.left ? 1 : 0)) * SHIP.rotationSpeed * dt;
    const dir = { x: Math.cos(this._heading), y: Math.sin(this._heading) };
    if (controls.thrust) { v.x += dir.x * B.accel * dt; v.y += dir.y * B.accel * dt; }
    const speed = Math.hypot(v.x, v.y) || 1;
    const keep = Math.pow(B.drag, dt) * Math.min(1, B.maxSpeed / speed);
    v.x *= keep; v.y *= keep;
    this.pos.x += v.x * dt; this.pos.y += v.y * dt;
    wrap(this.pos, bounds);
    this._reload = Math.max(0, this._reload - dt);
    if (!firing || this._reload > 0) return;
    this._reload = B.reload;
    for (let i = 0; i < B.fan; i++) {
      const a = this._heading + (i / (B.fan - 1) - 0.5) * B.spread;
      this._volleys.push({ pos: { x: this.pos.x + Math.cos(a) * this.radius * 0.6, y: this.pos.y + Math.sin(a) * this.radius * 0.6 }, vel: { x: Math.cos(a) * B.shotSpeed, y: Math.sin(a) * B.shotSpeed }, radius: B.shotRadius, age: 0 });
    }
    this.emit({ type: 'sfx', name: 'sermon' });
  }

  _flySelf(s, dt, bounds) {
    const B = TRUTH.boss;
    if (s.lives <= 0) return;
    s.t += s.dir * dt; // there and back, along the flight as it was flown
    if (s.t >= s.end) { s.t = s.end; s.dir = -1; } else if (s.t <= 0) { s.t = 0; s.dir = 1; }
    const f = s.rec[Math.round(s.t / s.end * (s.rec.length - 1))];
    s.pos.x = f.x; s.pos.y = f.y;
    s.thrusting = f.thrust;
    s.reload = Math.max(0, s.reload - dt);
    s.quiet += dt;
    if (s.gone > 0) { s.gone -= dt; if (s.gone <= 0) { s.safe = B.selfSafe; this.emit({ type: 'sfx', name: 'warpIn' }); } return; }
    s.safe = Math.max(0, s.safe - dt);

    const d = wrappedDelta(s.pos, this.pos, bounds), len = Math.hypot(d.x, d.y) || 1;
    const lead = len / B.selfShotSpeed * B.lead;
    const off = turnTo(s.angle, Math.atan2(d.y + this.selfVel.y * lead, d.x + this.selfVel.x * lead));
    s.angle += Math.sign(off) * Math.min(Math.abs(off), B.selfTurn * dt);
    // It fires when the player did, and now and then in any case.
    const pulled = s.shots.some(at => Math.abs(at - s.t) <= dt);
    if ((pulled || s.quiet > B.selfQuiet) && s.reload <= 0 && Math.abs(off) < B.selfAim && this._down <= 0) {
      s.reload = B.selfReload;
      s.quiet  = 0;
      this._shots2.push({ pos: { x: s.pos.x + Math.cos(s.angle) * SHIP.size, y: s.pos.y + Math.sin(s.angle) * SHIP.size }, vel: { x: Math.cos(s.angle) * B.selfShotSpeed, y: Math.sin(s.angle) * B.selfShotSpeed }, radius: B.selfShotRadius, age: 0 });
      this.emit({ type: 'sfx', name: 'gun' });
    }
    if (s.safe <= 0 && this._down <= 0 && len < this.radius * B.body + s.radius) this._killSelf(s);
  }

  _bossShots(dt, bounds) {
    const B = TRUTH.boss, body = { pos: this.pos, radius: this.radius * B.body };
    for (const b of [...this._shots2, ...this._volleys]) {
      b.age += dt;
      b.pos.x += b.vel.x * dt; b.pos.y += b.vel.y * dt;
      wrap(b.pos, bounds);
    }
    for (const b of this._shots2) {
      if (this._down > 0 || !circlesOverlap(b, body, bounds)) continue;
      b.age = Infinity;
      this.emit({ type: 'sparks', at: { ...b.pos }, count: 3, color: TRUTH.shell.heart.color });
      if (this._grace > 0) continue;
      this.emit({ type: 'sfx', name: 'hit' });
      this._jolt = 1;
      this.hp -= 1;
      if (this.hp <= 0) this._bossDown();
    }
    for (const b of this._volleys) {
      const s = this.selves.find(o => o.lives > 0 && o.gone <= 0 && o.safe <= 0 && circlesOverlap(b, o, bounds));
      if (s) { b.age = Infinity; this._killSelf(s); }
    }
    this._shots2  = this._shots2.filter(b => b.age < B.shotLife);
    this._volleys = this._volleys.filter(b => b.age < B.shotLife);
  }

  _bossDown() {
    this.hp    = 0;
    this._down = TRUTH.boss.downTime;
    this.selfVel = { x: 0, y: 0 };
    this.emit({ type: 'blast', at: { ...this.pos }, radius: this.radius });
    this.emit({ type: 'shake', px: TRUTH.shatterShake });
    this.emit({ type: 'loseLife' });
    this._bossSay('down');
  }

  _killSelf(s) {
    const B = TRUTH.boss;
    s.lives--;
    s.gone = B.selfGone;
    this.emit({ type: 'blast', at: { ...s.pos }, radius: TRUTH.thief.blast });
    if (s.lives > 0) return;
    this.emit({ type: 'sparks', at: { ...s.pos }, count: TRUTH.open.ghostSparks, color: s.color });
    this.emit({ type: 'shake', px: TRUTH.crackShake });
    const left = this.selves.filter(o => o.lives > 0).length;
    this._bossSay(['last', 'second', 'first'][Math.min(left, 2)], B.selfPrefix);
  }

  // --- alone ---

  _startAlone(bounds) {
    this._volleys = [];
    this._shots2  = [];
    this._beats   = 0;
    this._from    = { ...this.pos };
    this.title    = this._title;
    this.hp       = this.maxHp;
    this._go('alone');
  }

  _alone(dt, bounds, { target }) {
    const B = TRUTH.boss, t = this._t, c = { x: bounds.width / 2, y: bounds.height * B.aloneY };
    const k = ease(t / B.returnTime);
    this.pos = { x: this._from.x + (c.x - this._from.x) * k, y: this._from.y + (c.y - this._from.y) * k };
    if (target && !this._returned) {
      target.pos.x = bounds.width / 2; target.pos.y = bounds.height * B.shipY;
      target.angle = -Math.PI / 2;
      target.vel   = { x: 0, y: 0 };
      target.drawScale = k;
      if (k >= 1) { target.drawScale = 1; this._returned = true; this.emit({ type: 'protectShip', time: TRUTH.open.grace }); }
    }
    const beats = [[B.silence, () => this._bossSay('silence')], [B.gloatAt, () => this.emit({ type: 'taunt', text: B.lines.gloat })]];
    while (this._beats < beats.length && t >= beats[this._beats][0]) beats[this._beats++][1]();
    if (t < B.leaveAt) return;
    // The end of the prototype.
    const { minCoins, maxCoins, minPlatinum, maxPlatinum, minDilithium, maxDilithium } = this;
    this.emit({ type: 'loot', at: { ...this.pos }, loot: { minCoins, maxCoins, minPlatinum, maxPlatinum, minDilithium, maxDilithium } });
    this.peaceful = this.freed = this.dying = true;
    this.deathTimer = 0;
  }

  // --- drawing ---

  // How far out shell piece n is, 0 … 1 (more while it flies back together). Null: not decided here.
  _finaleAdrift(n) {
    const B = TRUTH.boss;
    if (this.state === 'fake') return this._t < B.backAt ? 1 : B.backFrom * (1 - ease((this._t - B.backAt) / B.backTime));
    if (this.state === 'boss') return ease((n + 1 - this.hp / this.maxHp * this._pieces) / 1.5); // it comes apart as the bar empties
    return null;
  }

  _drawBossFight(ctx, bounds) {
    const B = TRUTH.boss;
    ctx.save();
    for (const s of this.selves) {
      if (s.lives <= 0 || s.gone > 0 || (s.safe > 0 && Math.floor(s.safe * B.blink) % 2)) continue;
      this._drawShip(ctx, bounds, s, s.color, 1);
      ctx.fillStyle = s.color; // lives left
      for (let i = 0; i < s.lives; i++) { ctx.beginPath(); ctx.arc(s.pos.x + (i - (s.lives - 1) / 2) * 8, s.pos.y + 24, 2, 0, TAU); ctx.fill(); }
    }
    ctx.fillStyle = '#fff';
    for (const b of this._shots2) { ctx.beginPath(); ctx.arc(b.pos.x, b.pos.y, b.radius, 0, TAU); ctx.fill(); }
    ctx.fillStyle = TRUTH.shotColor;
    for (const b of this._volleys) { ctx.beginPath(); ctx.arc(b.pos.x, b.pos.y, b.radius, 0, TAU); ctx.fill(); }
    if (this._down <= 0) drawAtWrappedPositions(this.pos, this.radius * 1.6, bounds, (x, y) => { // the way it points
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(this._heading);
      ctx.fillStyle = ctx.strokeStyle = TRUTH.rock.color;
      ctx.beginPath();
      ctx.moveTo(this.radius * 1.5, 0);
      ctx.lineTo(this.radius * 1.2, -11);
      ctx.lineTo(this.radius * 1.2, 11);
      ctx.closePath();
      if (this._reload <= 0) ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }
};

// A past self, from one of the free-for-all's recordings.
function self(ghost, i) {
  const rec = ghost.rec.filter(f => f.alive);
  return { rec, shots: ghost.shots.map(s => s.t), end: rec.at(-1).t, t: 0, dir: 1, color: ghost.color,
           pos: { x: rec[0].x, y: rec[0].y }, angle: rec[0].angle, radius: TRUTH.thief.radius, thrusting: false,
           lives: TRUTH.boss.selfLives, gone: 0, safe: TRUTH.boss.selfSafe, reload: 1 + i * 0.3, quiet: 0 };
}

// A made-up flight, for trying this without playing the rounds before it: a loose orbit.
function cannedRun(i, bounds) {
  const C = TRUTH.boss.canned, rec = [], shots = [];
  for (let t = 0; t <= TRUTH.open.time; t += C.step) {
    const a = i * TAU / 3 + (i % 2 ? -1 : 1) * t * C.turn, r = C.radius + C.sway * Math.sin(t * 1.3 + i * 2);
    rec.push({ t, x: bounds.width / 2 + Math.cos(a) * r * 1.35, y: bounds.height / 2 + Math.sin(a) * r, angle: a + Math.PI, thrust: Math.sin(t * 3 + i) > 0, alive: true });
  }
  for (let t = 1; t < TRUTH.open.time; t += C.fireEvery) if (Math.sin(t * 1.1 + i) > -0.4) shots.push({ t });
  return { rec, shots, color: TRUTH.ghostColors[i % TRUTH.ghostColors.length] };
}
