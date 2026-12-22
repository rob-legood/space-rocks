import { MULLIGAN } from '../config.js';
import { drawAtWrappedPositions, wrap } from '../utils/canvas.js';

// The Mulligan: an armoured hourglass that gives rocks another go. No guns.
//   hunt      drifts toward the nearest rock it can regrow and, once one is in range, aims
//             for lockDelay s and locks on. Small rocks first, then medium.
//   beam      time runs backwards for the rock: it grows back into a large one. Neither the
//             rock nor the Mulligan can be hurt.
//   recharge  the sand runs back down with its armour open: the time to shoot it.
//   spent     after `charges` regrowths it burns out: no armour, cracked glass, no sand. It
//             still tries the beam now and then, which fizzles and does nothing.
// With nothing left to regrow it also hangs open, so the level can always be finished.
// The game drains takeEvents(): 'lock' | 'tick' | 'grown' | 'open' |
// 'burnout' | 'leak' | 'fizzle'.
export class Mulligan {
  constructor(x, y, {
    hp = MULLIGAN.hp, speed = MULLIGAN.speed, charges = MULLIGAN.charges,
    minCoins = 0, maxCoins = 0, minPlatinum = 0, maxPlatinum = 0, minDilithium = 0, maxDilithium = 0,
  } = {}) {
    this.pos = { x, y };
    const heading = Math.random() * Math.PI * 2;
    this.vel    = { x: Math.cos(heading) * speed, y: Math.sin(heading) * speed };
    this.speed  = speed;
    this.angle  = Math.random() * Math.PI * 2;
    this.radius = MULLIGAN.radius;
    this.hp     = hp;
    this.charges  = charges;
    this.hitFlash = 0;
    this.state    = 'hunt';
    this.t        = 0;    // s into the beam or the recharge
    this.aimT     = MULLIGAN.lockDelay; // s until it locks onto `aim`
    this.aim      = null; // rock in its sights while hunting
    this.rock     = null; // rock being regrown
    this.fizzle   = null; // { rock, t } while a burnt-out one tries its beam
    this.fizzleT  = 0;    // s until it next tries
    this.openness = 0;    // armour: 0 shut … 1 open
    this._tickT   = 0;
    this._clock   = 0;
    this._events  = [];
    Object.assign(this, { minCoins, maxCoins, minPlatinum, maxPlatinum, minDilithium, maxDilithium });
  }

  // Shots glance off (see Game._shootHostiles).
  get armoured() { return this.state === 'beam' || this.openness < 0.5; }
  // 0 … 1 through the beam.
  get progress() { return this.state === 'beam' ? Math.min(1, this.t / this.beamTime) : 0; }

  takeEvents() {
    const e = this._events;
    this._events = [];
    return e;
  }

  update(dt, bounds, asteroids) {
    this._clock += dt;
    this.angle  += (this.state === 'spent' ? MULLIGAN.spentSpin : MULLIGAN.spin) * dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);

    const targets = asteroids.filter(a => a.canRegrow);
    const wantOpen = this.state === 'recharge' || this.state === 'spent' || (this.state === 'hunt' && !targets.length);
    const step = dt / MULLIGAN.armourTime;
    this.openness = Math.max(0, Math.min(1, this.openness + (wantOpen ? step : -step)));

    if (this.state === 'hunt') this._hunt(dt, bounds, targets);
    else if (this.state === 'spent') this._spent(dt, bounds, targets);
    else if (this.state === 'beam') this._beam(dt, asteroids);
    else if (this.state === 'recharge') {
      this.t += dt;
      if (this.t >= MULLIGAN.rechargeTime) { this.state = 'hunt'; this.aimT = MULLIGAN.lockDelay; }
    }

    const k = this.state === 'beam' ? MULLIGAN.beamDrift : 1; // it all but stops to concentrate
    this.pos.x += this.vel.x * k * dt;
    this.pos.y += this.vel.y * k * dt;
    wrap(this.pos, bounds.width, bounds.height);
  }

  _nearest(list, bounds) {
    let best = null, bestD = Infinity;
    for (const a of list) {
      const d = delta(this.pos, a.pos, bounds);
      const len = Math.hypot(d.x, d.y);
      if (len < bestD) { best = a; bestD = len; }
    }
    return { rock: best, dist: bestD };
  }

  _spent(dt, bounds, targets) {
    const before = this.t;
    this.t += dt;
    if (before < MULLIGAN.drainTime) { // leaking
      this._tickT -= dt;
      if (this._tickT <= 0) { this._tickT += MULLIGAN.leakTime; this._events.push('leak'); }
      this.fizzleT = MULLIGAN.fizzleEvery / 2;
      return;
    }
    if (this.fizzle) {
      this.fizzle.t += dt;
      if (this.fizzle.t >= MULLIGAN.fizzleTime) this.fizzle = null;
      return;
    }
    this.fizzleT -= dt;
    if (this.fizzleT > 0) return;
    this.fizzleT = MULLIGAN.fizzleEvery;
    const { rock, dist } = this._nearest(targets, bounds);
    if (dist > MULLIGAN.range) return;
    this.fizzle = { rock, t: 0 };
    this._events.push('fizzle');
  }

  _hunt(dt, bounds, targets) {
    const small = this._nearest(targets.filter(a => a.size === 'small'), bounds);
    const any   = this._nearest(targets, bounds);
    const pick  = small.dist <= MULLIGAN.range ? small : any;
    if (pick.rock) { // drift that way
      const d = delta(this.pos, pick.rock.pos, bounds);
      const len = pick.dist || 1;
      const k = Math.min(1, MULLIGAN.steer * dt);
      this.vel.x += (d.x / len * this.speed - this.vel.x) * k;
      this.vel.y += (d.y / len * this.speed - this.vel.y) * k;
    }
    this.aim = pick.dist <= MULLIGAN.range ? pick.rock : null;
    if (!this.aim) { this.aimT = MULLIGAN.lockDelay; return; }
    this.aimT -= dt;
    if (this.aimT > 0) return;
    this.rock     = this.aim;
    this.aim      = null;
    this.beamTime = MULLIGAN.growTime[this.rock.size];
    this.rock.startRegrow();
    this.state  = 'beam';
    this.t      = 0;
    this._tickT = 0;
    this._events.push('lock');
  }

  _beam(dt, asteroids) {
    if (!asteroids.includes(this.rock)) { this._endBeam(); return; } // something else removed it
    this.t += dt;
    this.rock.regrowTo(this.progress);
    this._tickT -= dt;
    if (this._tickT <= 0) { this._tickT += MULLIGAN.tickTime; this._events.push('tick'); }
    if (this.progress < 1) return;
    this.rock.finishRegrow();
    this._events.push('grown');
    this.charges -= 1;
    this._endBeam();
  }

  _endBeam() {
    this.rock  = null;
    this.t     = 0;
    if (this.charges > 0) {
      this.state = 'recharge';
      this._events.push('open');
    } else {
      this.state    = 'spent';
      this.openness = 1; // the armour is gone
      const way = this.vel.x || this.vel.y ? Math.atan2(this.vel.y, this.vel.x) : this.angle;
      this.vel = { x: Math.cos(way) * MULLIGAN.spentSpeed, y: Math.sin(way) * MULLIGAN.spentSpeed };
      this._tickT   = 0;
      this._events.push('burnout');
    }
  }

  // Share of the sand in the top bulb: it runs up while time runs backwards, then back down.
  get _sandUp() {
    if (this.state === 'beam')     return this.progress;
    if (this.state === 'recharge') return 1 - this.t / MULLIGAN.rechargeTime;
    return 0;
  }

  // Share of its sand that hasn't leaked away.
  get _sandLeft() {
    return this.state === 'spent' ? Math.max(0, 1 - this.t / MULLIGAN.drainTime) : 1;
  }

  // Armour plates as segments offset from pos, for the burnout's debris.
  plates() {
    const c = Math.cos(this.angle), s = Math.sin(this.angle);
    return [-1, 1].flatMap((side) => {
      const pts = plate(side, 0.72).map(([x, y]) => ({ x: (x * c - y * s) * this.radius, y: (x * s + y * c) * this.radius }));
      return pts.slice(1).map((p, i) => [pts[i], p]);
    });
  }

  // Outline segments as offsets from pos, for the death explosion's debris.
  outline() {
    const c = Math.cos(this.angle), s = Math.sin(this.angle);
    const pts = GLASS.map(([x, y]) => ({ x: (x * c - y * s) * this.radius, y: (x * s + y * c) * this.radius }));
    return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
  }

  draw(ctx, bounds) {
    const M = MULLIGAN;
    const r = this.radius;
    const spent = this.state === 'spent';
    const color = this.hitFlash > 0 ? M.hitColor : spent ? M.spentColor : this.openness >= 0.5 ? M.openColor : M.color;
    ctx.save();
    this._drawBeam(ctx, bounds);
    drawAtWrappedPositions(this.pos, r * 1.6, bounds, (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(this.angle);
      if (this.state === 'beam') { ctx.shadowColor = M.beamColor; ctx.shadowBlur = 14; }
      drawHourglass(ctx, r, { color, sandColor: M.sandColor, up: this._sandUp, fill: this._sandLeft, cracked: spent });
      if (spent) { ctx.restore(); return; } // no armour left
      // Armour: a plate on each side, shut against the glass, sliding out and fading as it opens.
      ctx.strokeStyle = M.armourColor;
      ctx.lineWidth   = 3;
      ctx.globalAlpha = 1 - this.openness * 0.75;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        plate(side, 0.72 + this.openness * 0.45).forEach(([px, py], i) => (i ? ctx.lineTo(px * r, py * r) : ctx.moveTo(px * r, py * r)));
        ctx.stroke();
      }
      ctx.restore();
    });
    ctx.restore();
  }

  // Burnt out: a jagged stutter of beam that falls well short of the rock.
  _drawFizzle(ctx, bounds) {
    const M = MULLIGAN;
    const { rock, t } = this.fizzle;
    if (Math.random() < 0.35) return; // flicker
    const d = delta(this.pos, rock.pos, bounds);
    const len = Math.hypot(d.x, d.y) || 1;
    const reach = M.fizzleReach * (1 - t / M.fizzleTime);
    const pts = Array.from({ length: 7 }, (_, i) => {
      const f = reach * i / 6, w = i ? (Math.random() * 2 - 1) * M.beamWidth : 0;
      return [d.x * f - d.y / len * w, d.y * f + d.x / len * w];
    });
    ctx.save();
    ctx.strokeStyle = M.beamColor;
    ctx.globalAlpha = 0.7;
    drawAtWrappedPositions(this.pos, len * reach + M.beamWidth, bounds, (x, y) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(x + px, y + py) : ctx.moveTo(x, y)));
      ctx.stroke();
    });
    ctx.restore();
  }

  // Aiming: a faint dotted line. Locked: a rippling double beam, and a clock face around
  // the rock with its hands running backwards.
  _drawBeam(ctx, bounds) {
    const M = MULLIGAN;
    if (this.fizzle) this._drawFizzle(ctx, bounds);
    const rock = this.rock ?? this.aim;
    if (!rock) return;
    const d = delta(this.pos, rock.pos, bounds);
    const len = Math.hypot(d.x, d.y) || 1;
    const nx = -d.y / len, ny = d.x / len;
    ctx.save();
    ctx.strokeStyle = M.beamColor;
    drawAtWrappedPositions(this.pos, len + rock.radius + M.clockGap, bounds, (x, y) => {
      if (!this.rock) {
        ctx.globalAlpha = 0.35;
        ctx.setLineDash([2, 8]);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + d.x, y + d.y);
        ctx.stroke();
        ctx.setLineDash([]);
        return;
      }
      ctx.globalAlpha = 0.8;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        for (let i = 0; i <= M.beamSegments; i++) {
          const f = i / M.beamSegments;
          const w = side * Math.sin(f * M.beamWaves * Math.PI * 2 + this._clock * M.beamRipple) * M.beamWidth * Math.sin(f * Math.PI);
          const px = x + d.x * f + nx * w, py = y + d.y * f + ny * w;
          if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
      const cx = x + d.x, cy = y + d.y;
      const R = rock.radius + M.clockGap;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        ctx.moveTo(cx + Math.cos(a) * (R - 5), cy + Math.sin(a) * (R - 5));
        ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      }
      for (const [reach, rate] of [[0.85, 1], [0.55, 1 / 12]]) {
        const a = -this._clock * M.clockSpeed * rate - Math.PI / 2;
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * R * reach, cy + Math.sin(a) * R * reach);
      }
      ctx.stroke();
    });
    ctx.restore();
  }
}

// One side's armour plate (side -1 or 1) in units of the radius, `out` from the middle.
function plate(side, out) {
  const x = side * out, lip = side * (out - 0.22);
  return [[lip, -0.82], [x, -0.5], [x, 0.5], [lip, 0.82]];
}

// Cracks in a burnt-out one's glass, one in each bulb, in units of the radius.
const CRACKS = [
  [[-0.6, -0.75], [-0.25, -0.6], [-0.32, -0.42], [0.1, -0.35], [0.22, -0.18]],
  [[0.57, 0.6], [0.2, 0.5], [0.25, 0.7], [-0.15, 0.62], [-0.3, 0.9]],
];

// Glass outline in units of the radius: two bulbs meeting at a narrow neck.
const GLASS = [
  [-0.62, -0.9], [0.62, -0.9], [0.55, -0.45], [0.08, 0], [0.55, 0.45],
  [0.62, 0.9], [-0.62, 0.9], [-0.55, 0.45], [-0.08, 0], [-0.55, -0.45],
];

// An hourglass centred on the origin, `r` px from its middle to its caps. up: the share of
// the sand in the top bulb. fill: how much sand is left in all. Also the HUD's "rewind ready" icon.
export function drawHourglass(ctx, r, { color, sandColor, up = 0, fill = 1, cracked = false, lineWidth = 1.5 }) {
  ctx.save();
  ctx.fillStyle = sandColor;
  for (const [dir, share] of [[-1, up * fill], [1, (1 - up) * fill]]) {
    if (share <= 0.02) continue;
    // Top sand rests on the neck; bottom sand rests on the cap.
    const h  = 0.8 * share;
    const y0 = dir < 0 ? -0.06 : 0.86;
    const y1 = y0 - h * (dir < 0 ? 0.95 : 0.9);
    const w  = (y) => 0.06 + 0.46 * Math.min(1, Math.abs(y) / 0.5);
    ctx.beginPath();
    ctx.moveTo(-w(y0) * r, y0 * r);
    if (Math.min(y0, y1) < dir * 0.45 && Math.max(y0, y1) > dir * 0.45) ctx.lineTo(-w(0.45) * r, dir * 0.45 * r);
    ctx.lineTo(-w(y1) * r, y1 * r);
    ctx.lineTo(w(y1) * r, y1 * r);
    if (Math.min(y0, y1) < dir * 0.45 && Math.max(y0, y1) > dir * 0.45) ctx.lineTo(w(0.45) * r, dir * 0.45 * r);
    ctx.lineTo(w(y0) * r, y0 * r);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth   = lineWidth;
  ctx.beginPath();
  GLASS.forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
  ctx.closePath();
  for (const y of [-0.98, 0.98]) { // caps
    ctx.moveTo(-0.78 * r, y * r);
    ctx.lineTo(0.78 * r, y * r);
  }
  if (cracked) for (const line of CRACKS) line.forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
  ctx.stroke();
  ctx.restore();
}

// Shortest toroidal offset from a to b.
function delta(a, b, bounds) {
  let x = b.x - a.x, y = b.y - a.y;
  if (x >  bounds.width  / 2) x -= bounds.width;
  else if (x < -bounds.width  / 2) x += bounds.width;
  if (y >  bounds.height / 2) y -= bounds.height;
  else if (y < -bounds.height / 2) y += bounds.height;
  return { x, y };
}
