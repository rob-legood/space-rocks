import { ASTEROID, ARRIVAL, MULLIGAN } from '../config.js';
import { rockHp } from '../difficulty.js';
import { fromAngle } from '../utils/vector.js';
import { drawPolygon, drawAtWrappedPositions, wrap } from '../utils/canvas.js';

function buildShape(radius) {
  const n =
    ASTEROID.minVertices +
    Math.floor(Math.random() * (ASTEROID.maxVertices - ASTEROID.minVertices + 1));
  const points = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = radius * (1 + (Math.random() * 2 - 1) * ASTEROID.jaggedness);
    points.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
  }
  return points;
}

export class Asteroid {
  constructor(x, y, size = 'large') {
    this.pos = { x, y };
    const cfg = this._setSize(size);

    const speed = cfg.speedMin + Math.random() * (cfg.speedMax - cfg.speedMin);
    this.vel = fromAngle(Math.random() * Math.PI * 2, speed);

    const rotSpeed =
      ASTEROID.rotationMin +
      Math.random() * (ASTEROID.rotationMax - ASTEROID.rotationMin);
    this.rotVel = rotSpeed * (Math.random() < 0.5 ? 1 : -1);
    this.angle = Math.random() * Math.PI * 2;

    this.shape = buildShape(cfg.radius);
    // Furthest vertex: the outline pokes past the collision radius, and a shield must enclose it.
    this.outerRadius = Math.max(...this.shape.map(p => Math.hypot(p.x, p.y)));
    this.hitFlash = 0;
    this.dying = false;
    this.dyingTimer = 0;
    this.age = 0;
    this.cruise = null; // px/s to settle to, while easing down from a rift throw
    this.regrowing = null; // { from, unit } while a Mulligan runs its time backwards: can't be hurt
  }

  // Everything that follows from the size.
  _setSize(size) {
    const cfg = ASTEROID.sizes[size];
    this.size = size;
    this.radius = cfg.radius;
    this.hp = rockHp(size, cfg.hp);
    this.childType = cfg.childType ?? null;
    this.childCount = cfg.childCount ?? 0;
    this.color = cfg.color ?? null;
    this.bangSize = cfg.bangSize ?? size;
    this.optional = cfg.optional ?? false;
    this.dyingDuration = cfg.dyingDuration ?? 0;
    this.maxAge = cfg.maxAge ?? null;
    this.fuseTime = cfg.fuseTime ?? 0;
    this.minCoins     = cfg.minCoins     ?? 0;
    this.maxCoins     = cfg.maxCoins     ?? 0;
    this.minPlatinum  = cfg.minPlatinum  ?? 0;
    this.maxPlatinum  = cfg.maxPlatinum  ?? 0;
    this.minDilithium = cfg.minDilithium ?? 0;
    this.maxDilithium = cfg.maxDilithium ?? 0;
    return cfg;
  }

  // --- regrowing (src/entities/mulligan.js drives it) ---

  get canRegrow() {
    return (this.size === 'small' || this.size === 'medium') && !this.regrowing && !this.dying && !this.shield;
  }

  startRegrow() {
    this.cruise = null;
    this.regrowing = { from: this.radius, unit: buildShape(1) }; // the large rock it once was
  }

  // t: 0 … 1 of the way back to a large rock.
  regrowTo(t) {
    this.radius = this.regrowing.from + (ASTEROID.sizes.large.radius - this.regrowing.from) * t;
    this._scaleShape();
  }

  finishRegrow() {
    const cfg = this._setSize('large');
    this._scaleShape();
    this.regrowing = null;
    // It keeps going the way it was rewinding, at a large rock's pace.
    const speed = Math.hypot(this.vel.x, this.vel.y) || 1;
    const next = Math.max(cfg.speedMin, Math.min(cfg.speedMax, speed));
    this.vel = { x: -this.vel.x / speed * next, y: -this.vel.y / speed * next };
    this.rotVel = -this.rotVel;
  }

  _scaleShape() {
    this.shape = this.regrowing.unit.map(p => ({ x: p.x * this.radius, y: p.y * this.radius }));
    this.outerRadius = Math.max(...this.shape.map(p => Math.hypot(p.x, p.y)));
  }

  update(dt, bounds) {
    if (this.regrowing) { // back along its path
      const k = -MULLIGAN.rockDrift * dt;
      this.pos.x += this.vel.x * k;
      this.pos.y += this.vel.y * k;
      this.angle += this.rotVel * k;
      wrap(this.pos, bounds);
      return;
    }
    // A rock thrown out of a rift eases from its emerge speed down to its cruise speed.
    if (this.cruise != null) {
      const speed = Math.hypot(this.vel.x, this.vel.y);
      let next = this.cruise + (speed - this.cruise) * Math.pow(ARRIVAL.rift.settle, dt);
      if (next - this.cruise < 0.5) { next = this.cruise; this.cruise = null; }
      if (speed > 0) { this.vel.x *= next / speed; this.vel.y *= next / speed; }
    }
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    this.angle += this.rotVel * dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.dying) this.dyingTimer = Math.max(0, this.dyingTimer - dt);
    if (this.maxAge !== null) this.age += dt;
    wrap(this.pos, bounds);
  }

  // Counting down to blowing itself up: { elapsed, duration } in seconds, or null.
  get fuse() {
    if (this.dying) return { elapsed: this.dyingDuration - this.dyingTimer, duration: this.dyingDuration };
    if (this.maxAge === null || !this.fuseTime) return null;
    const elapsed = this.age - (this.maxAge - this.fuseTime);
    return elapsed >= 0 ? { elapsed, duration: this.fuseTime } : null;
  }

  // Whether a burning fuse is in the lit half of a blink. The blink rate climbs steadily, so
  // the blinks so far are its integral.
  get fuseLit() {
    const fuse = this.fuse;
    if (!fuse) return false;
    const { rateStart, rateEnd } = ASTEROID.fuse;
    const { elapsed, duration } = fuse;
    const blinks = rateStart * elapsed + (rateEnd - rateStart) * elapsed * elapsed / (2 * duration);
    return blinks % 1 < 0.5;
  }

  draw(ctx, bounds) {
    const wrapRadius = this.radius * (1 + ASTEROID.jaggedness);
    const fuse = this.fuse;
    const lit = this.fuseLit;
    const needsSave = this.hitFlash > 0 || fuse || this.regrowing || this.color;
    if (needsSave) {
      ctx.save();
      if (this.color) ctx.strokeStyle = this.color;
      if (this.regrowing) ctx.strokeStyle = MULLIGAN.beamColor;
      if (fuse) ctx.strokeStyle = lit ? ASTEROID.fuse.litColor : ASTEROID.fuse.dimColor;
      if (this.hitFlash > 0) ctx.strokeStyle = '#f66';
    }
    drawAtWrappedPositions(this.pos, wrapRadius, bounds, (x, y) => {
      drawPolygon(ctx, this.shape, { x, y, angle: this.angle, fill: lit ? ASTEROID.fuse.litFill : null });
    });
    if (needsSave) ctx.restore();
  }
}
