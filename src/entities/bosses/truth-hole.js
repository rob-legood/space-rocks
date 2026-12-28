import { TRUTH, SHIP } from '../../config.js';
import { circlesOverlap, wrappedDelta } from '../../utils/collision.js';
import { drawAtWrappedPositions, drawPolygon, wrap } from '../../utils/canvas.js';

// The Truth Engine's third warp (truth.js), "You're the Black Hole": a mixin, withHole.
//   collapse  the ship falls in on itself
//   hole      the player drifts, and pulls while the fire key is held. A rock dragged through the
//             Engine cracks the screen. Whatever reaches the player is swallowed: too much at
//             once and the hole bursts, which costs a life. It empties slowly by itself.
// The Engine is too big to swallow: it shoves the hole away.
const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => { const k = clamp01(t); return k * k * (3 - 2 * k); };
const between = ([a, b]) => a + Math.random() * (b - a);

export const withHole = (Base) => class extends Base {
  _startCollapse({ target }) {
    this.hole      = null;
    this._rocks    = [];
    this._heading  = target.angle;
    this.emit({ type: 'sfx', name: 'implode' });
    this._go('collapse');
  }

  _collapse(dt, bounds, { target }) {
    const H = TRUTH.hole;
    if (!target) return;
    target.vel = { x: 0, y: 0 };
    target.thrusting = false;
    target.drawScale = 1 - ease(this._t / H.collapseTime);
    this.hole ??= { pos: { ...target.pos }, vel: { x: 0, y: 0 }, radius: H.radius, fed: 0, grace: H.grace, pulling: false, dead: 0, flash: 0 };
    if (this._t < H.collapseTime) return;
    target.drawScale = 0;
    this._shots2  = [];
    this._crushed = 0;
    this._aimT    = H.firstShot;
    this._stun    = 0;
    for (let i = 0; i < H.rocks; i++) this._addRock(bounds);
    this._say('hole');
    this._go('hole');
  }

  _addRock(bounds) {
    const H = TRUTH.hole;
    let pos = null;
    for (let i = 0; i < H.tries; i++) { // clear of both
      pos = { x: Math.random() * bounds.width, y: Math.random() * bounds.height };
      const clear = (o, gap) => { const d = wrappedDelta(pos, o.pos, bounds); return Math.hypot(d.x, d.y) > gap; };
      if (clear(this.hole, H.clear) && clear(this, H.clear)) break;
    }
    const radius = between(H.rockRadius), a = Math.random() * TAU, v = between(H.rockSpeed);
    const shape = Array.from({ length: TRUTH.rock.points }, (_, i) => {
      const r = radius * (1 + (Math.random() * 2 - 1) * TRUTH.rock.jagged), t = i / TRUTH.rock.points * TAU;
      return { x: Math.cos(t) * r, y: Math.sin(t) * r };
    });
    this._rocks.push({ pos, vel: { x: Math.cos(a) * v, y: Math.sin(a) * v }, radius, shape, angle: 0, spin: between([-1, 1]) * TRUTH.rock.spin, age: 0, aligned: false });
  }

  _hole(dt, bounds, ctx) {
    const H = TRUTH.hole, h = this.hole;
    // It starts out from the middle, and flies its usual path slowly.
    const p = this._path(this._t * H.pathSpeed, bounds), k = ease(this._t / H.pathIn);
    this.pos = { x: bounds.width / 2 + (p.x - bounds.width / 2) * k, y: bounds.height / 2 + (p.y - bounds.height / 2) * k };
    this._stun = Math.max(0, this._stun - dt);

    if (h.dead > 0) {
      h.dead -= dt;
      if (h.dead <= 0) { h.fed = 0; h.grace = H.grace; this._shove(bounds); this.emit({ type: 'sfx', name: 'warpIn' }); }
    } else this._steerHole(dt, bounds, ctx);
    h.grace = Math.max(0, h.grace - dt);
    h.flash = Math.max(0, h.flash - dt);
    h.fed   = Math.max(0, h.fed - H.drain * dt);

    this._moveRocks(dt, bounds);
    if (this.state !== 'hole') return; // that was the last crack
    this._holeShots(dt, bounds);
    if (this._rocks.length < H.rocks && (this._nextRock = (this._nextRock ?? H.rockEvery) - dt) <= 0) {
      this._nextRock = H.rockEvery;
      this._addRock(bounds);
    }
    if (ctx.target) this._follow(ctx.target);
  }

  // The game's own ship stays with the hole, unseen.
  _follow(target) {
    target.pos.x = this.hole.pos.x; target.pos.y = this.hole.pos.y;
    target.vel = { x: 0, y: 0 };
    target.angle = this._heading;
  }

  _steerHole(dt, bounds, { controls = {}, firing = false }) {
    const H = TRUTH.hole, h = this.hole;
    this._heading += ((controls.right ? 1 : 0) - (controls.left ? 1 : 0)) * SHIP.rotationSpeed * dt;
    if (controls.thrust) { h.vel.x += Math.cos(this._heading) * H.accel * dt; h.vel.y += Math.sin(this._heading) * H.accel * dt; }
    const keep = Math.pow(H.drag, dt);
    h.vel.x *= keep; h.vel.y *= keep;
    h.pos.x += h.vel.x * dt; h.pos.y += h.vel.y * dt;
    wrap(h.pos, bounds);
    if (firing && !h.pulling) this.emit({ type: 'sfx', name: 'gravityPull' });
    h.pulling = firing;
    if (!circlesOverlap(h, this, bounds)) return;
    const d = wrappedDelta(this.pos, h.pos, bounds), len = Math.hypot(d.x, d.y) || 1;
    h.vel = { x: d.x / len * H.shoveSpeed, y: d.y / len * H.shoveSpeed };
    this.emit({ type: 'sfx', name: 'bounce' });
    this._say('toobig');
  }

  // Where the pull takes something at `pos`: px/s² toward the hole, fading with distance.
  _tug(pos, bounds) {
    const H = TRUTH.hole, h = this.hole;
    if (!h.pulling || h.dead > 0) return null;
    const d = wrappedDelta(pos, h.pos, bounds), len = Math.hypot(d.x, d.y) || 1;
    if (len > H.reach) return null;
    const a = H.pull * (1 - H.fade * len / H.reach);
    return { x: d.x / len * a, y: d.y / len * a };
  }

  _moveRocks(dt, bounds) {
    const H = TRUTH.hole, h = this.hole;
    for (const r of this._rocks) {
      r.age += dt;
      const a = this._tug(r.pos, bounds);
      if (a) { r.vel.x += a.x * dt; r.vel.y += a.y * dt; }
      const speed = Math.hypot(r.vel.x, r.vel.y) || 1;
      const settle = a ? Math.min(speed, H.rockMax) : speed > H.rockSpeed[1] ? H.rockSpeed[1] + (speed - H.rockSpeed[1]) * Math.pow(H.coast, dt) : speed;
      r.vel.x *= settle / speed; r.vel.y *= settle / speed;
      r.pos.x += r.vel.x * dt; r.pos.y += r.vel.y * dt;
      wrap(r.pos, bounds);
      r.angle += r.spin * dt;
      r.aligned = h.dead <= 0 && this._between(r, bounds);

      if (h.dead <= 0 && circlesOverlap({ pos: r.pos, radius: r.radius * H.swallowAt }, h, bounds)) { r.gone = true; this._feed(1, r.pos); continue; }
      if (r.age < H.growTime || !circlesOverlap(r, { pos: this.pos, radius: this.radius * H.hitSize }, bounds)) continue;
      if (settle >= H.smashSpeed && this._stun <= 0) { r.gone = true; this._smash(r); }
      else { // too slow to hurt, or it is still reeling: off it goes
        const d = wrappedDelta(this.pos, r.pos, bounds), len = Math.hypot(d.x, d.y) || 1;
        const v = Math.max(settle * 0.6, H.rockSpeed[1]);
        r.vel = { x: d.x / len * v, y: d.y / len * v };
      }
      if (this.state !== 'hole') break;
    }
    this._rocks = this._rocks.filter(r => !r.gone);
  }

  // True when the Engine stands between a rock and the hole: pull now, and it goes through.
  _between(r, bounds) {
    const d = wrappedDelta(this.hole.pos, r.pos, bounds), e = wrappedDelta(this.hole.pos, this.pos, bounds);
    const len = Math.hypot(d.x, d.y) || 1;
    const along = (e.x * d.x + e.y * d.y) / len;
    return len < TRUTH.hole.reach && along > 0 && along < len && Math.abs(e.x * d.y - e.y * d.x) / len < this.radius * TRUTH.hole.hitSize;
  }

  _smash(r) {
    const H = TRUTH.hole, at = { ...this.pos };
    this._crushed++;
    this._stun = H.stun;
    this.hitFlash = H.stunFlash;
    this.cracks.push(...this._crackFrom(at));
    this.emit({ type: 'blast', at: { ...r.pos }, radius: TRUTH.thief.blast });
    this.emit({ type: 'sfx', name: 'shellBreak' });
    this.emit({ type: 'shake', px: TRUTH.crackShake });
    if (this._crushed < H.cracks) { this._say('smash'); return; }
    // The last one. Everything the hole was holding goes the other way.
    const left = this._rocks.filter(o => !o.gone);
    this._homing = left.map(o => ({ from: { ...o.pos }, pos: { ...o.pos }, t: 0, time: TRUTH.shatterTime + between(H.homeTime), share: H.homeDamage / left.length }));
    for (const o of left) o.gone = true;
    this._shots2 = [];
    this._wayOut = { ...this.pos };
    this._say('holeSnap');
    this._break(at);
  }

  _feed(amount, at) {
    const H = TRUTH.hole, h = this.hole;
    this.emit({ type: 'sfx', name: 'gulp' });
    this.emit({ type: 'sparks', at: { ...at }, count: 5, color: H.color });
    h.flash = 0.2;
    if (h.grace > 0) return;
    h.fed += amount;
    if (h.fed < H.limit) { if (h.fed > H.limit * H.warnAt) this._say('full'); return; }
    h.dead    = H.reformTime;
    h.pulling = false;
    this.emit({ type: 'blast', at: { ...h.pos }, radius: H.burst });
    this.emit({ type: 'shake', px: TRUTH.crackShake });
    this.emit({ type: 'loseLife' });
    this._say('burst');
  }

  // Back again, it throws off whatever has gathered round it.
  _shove(bounds) {
    for (const r of this._rocks) {
      const d = wrappedDelta(this.hole.pos, r.pos, bounds), len = Math.hypot(d.x, d.y) || 1;
      if (len < TRUTH.hole.clear) r.vel = { x: d.x / len * TRUTH.hole.shoveSpeed, y: d.y / len * TRUTH.hole.shoveSpeed };
    }
  }

  // Its shots: aimed, and the pull draws them in too.
  _holeShots(dt, bounds) {
    const H = TRUTH.hole, h = this.hole;
    if (h.dead <= 0 && (this._aimT -= dt) <= 0) {
      this._aimT = H.shotEvery;
      const d = wrappedDelta(this.pos, h.pos, bounds), aim = Math.atan2(d.y, d.x);
      for (let i = 0; i < H.shots; i++) {
        const a = aim + (i - (H.shots - 1) / 2) * H.shotSpread;
        this._shots2.push({ pos: { ...this.pos }, vel: { x: Math.cos(a) * H.shotSpeed, y: Math.sin(a) * H.shotSpeed }, radius: H.shotRadius, age: 0 });
      }
      this.emit({ type: 'sfx', name: 'gun' });
    }
    for (const b of this._shots2) {
      b.age += dt;
      const a = this._tug(b.pos, bounds);
      if (a) { b.vel.x += a.x * H.shotPull * dt; b.vel.y += a.y * H.shotPull * dt; }
      b.pos.x += b.vel.x * dt; b.pos.y += b.vel.y * dt;
      wrap(b.pos, bounds);
      if (h.dead <= 0 && circlesOverlap(b, h, bounds)) { b.age = Infinity; this._feed(H.shotFeeds, b.pos); }
    }
    this._shots2 = this._shots2.filter(b => b.age < H.shotLife);
  }

  // --- drawing ---

  // The grid sinks toward the hole, more while it pulls.
  _sink(x, y, bounds) {
    const H = TRUTH.hole, h = this.hole;
    if (!h || this.warp !== 'hole' || h.dead > 0) return { x: 0, y: 0 };
    const d = wrappedDelta({ x, y }, h.pos, bounds), len = Math.hypot(d.x, d.y) || 1;
    const k = Math.min(H.sinkMax, (h.pulling ? H.sinkPull : H.sink) / len) * Math.max(0, 1 - len / H.sinkReach) * this._warped;
    return { x: d.x * k, y: d.y * k };
  }

  _drawHole(ctx, bounds) {
    const H = TRUTH.hole, h = this.hole;
    ctx.save();
    ctx.lineWidth = 2;
    for (const r of this._rocks) {
      ctx.strokeStyle = r.aligned ? H.alignedColor : H.rockColor;
      drawAtWrappedPositions(r.pos, r.radius * 1.3, bounds, (x, y) => drawPolygon(ctx, r.shape, { x, y, angle: r.angle, scale: ease(r.age / H.growTime) }));
      if (!r.aligned) continue;
      const d = wrappedDelta(r.pos, h.pos, bounds);
      ctx.save();
      ctx.globalAlpha = H.lineAlpha;
      ctx.setLineDash(H.dash);
      ctx.beginPath();
      ctx.moveTo(r.pos.x, r.pos.y);
      ctx.lineTo(r.pos.x + d.x, r.pos.y + d.y);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = TRUTH.shotColor;
    for (const b of this._shots2) { ctx.beginPath(); ctx.arc(b.pos.x, b.pos.y, b.radius, 0, TAU); ctx.fill(); }
    if (h && h.dead <= 0) drawAtWrappedPositions(h.pos, h.pulling ? H.ringFrom : h.radius * 2, bounds, (x, y) => this._drawMouth(ctx, x, y));
    ctx.restore();
  }

  _drawMouth(ctx, x, y) {
    const H = TRUTH.hole, h = this.hole;
    const grown = this.state === 'collapse' ? ease(this._t / H.collapseTime) : 1;
    const full  = clamp01(h.fed / H.limit);
    const shake = full > H.warnAt ? (Math.random() - 0.5) * H.tremble : 0;
    const r = h.radius * grown * (1 + H.swell * full) + shake;
    const color = full > H.warnAt ? H.fullColor : H.color;
    ctx.save();
    ctx.strokeStyle = color;
    if (h.pulling) for (let i = 0; i < H.rings; i++) { // falling in
      const k = 1 - ((this._time * H.ringRate + i / H.rings) % 1);
      ctx.globalAlpha = (1 - k) * 0.5;
      ctx.beginPath();
      ctx.arc(x, y, r + (H.ringFrom - r) * k, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = h.grace > 0 && Math.floor(this._time * H.blink) % 2 ? 0.4 : 1;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.lineWidth = h.flash > 0 ? 5 : 2.5;
    ctx.stroke();
    ctx.lineWidth = 1.5; // swirling light
    for (let i = 0; i < H.arms; i++) {
      const a = this._time * H.swirl + i / H.arms * TAU;
      ctx.beginPath();
      ctx.arc(x, y, r * (1.25 + 0.15 * i), a, a + 1.6);
      ctx.stroke();
    }
    if (full > 0) { // how full it is
      ctx.strokeStyle = H.fullColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.72, -Math.PI / 2, -Math.PI / 2 + full * TAU);
      ctx.stroke();
    }
    ctx.translate(x, y); // the way it will drift
    ctx.rotate(this._heading);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(r * 2.2, 0);
    ctx.lineTo(r * 1.8, -r * 0.25);
    ctx.lineTo(r * 1.8, r * 0.25);
    ctx.fill();
    ctx.restore();
  }

  // The mark this warp leaves in the free-for-all: light still falling into the heart.
  _drawSinking(ctx, x, y, r) {
    const H = TRUTH.hole;
    ctx.save();
    ctx.strokeStyle = H.color;
    for (let i = 0; i < H.rings; i++) {
      const k = 1 - ((this._time * H.ringRate + i / H.rings) % 1);
      ctx.globalAlpha = (1 - k) * 0.7;
      ctx.beginPath();
      ctx.ellipse(x, y, r * H.markSize * k, r * H.markSize * k * 0.45, this._time * 0.8, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }
};
