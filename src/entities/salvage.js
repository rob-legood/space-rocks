import { SALVAGE } from '../config.js';
import { drawAtWrappedPositions, wrap } from '../utils/canvas.js';

// Derelict hull shapes in unit coordinates (x = forward), scaled by radius.
// `hull` is the closed outline; `details` are open polylines (panel lines,
// windows, torn struts); `core` is where the data-core light sits.
const SHAPES = [
  { // Frigate with the stern blown off and one wing torn away.
    hull: [
      [1.0, 0], [0.55, -0.22], [0.1, -0.25], [-0.15, -0.75], [-0.4, -0.78], [-0.3, -0.28],
      [-0.55, -0.3], [-0.65, -0.12], [-0.5, 0], [-0.7, 0.1], [-0.55, 0.28],
      [-0.25, 0.28], [-0.1, 0.45], [0.05, 0.26], [0.55, 0.22],
    ],
    details: [
      [[0.1, -0.25], [0.1, 0.26]],
      [[0.62, -0.1], [0.75, 0], [0.62, 0.1]],
      [[-0.15, -0.75], [-0.2, -0.27]],
      [[-0.7, 0.2], [-0.92, 0.36]],
    ],
    core: [0.3, 0],
  },
  { // Freighter, cargo spine intact, engine section sheared off.
    hull: [
      [0.7, -0.35], [0.88, -0.2], [0.88, 0.2], [0.7, 0.35], [-0.3, 0.35],
      [-0.3, 0.5], [-0.72, 0.5], [-0.72, 0.22],
      [-0.86, 0.1], [-0.7, 0], [-0.9, -0.15], [-0.72, -0.28],
      [-0.72, -0.35],
    ],
    details: [
      [[0.38, -0.35], [0.38, 0.35]],
      [[0.0, -0.35], [0.0, 0.35]],
      [[0.8, -0.1], [0.8, 0.1]],
      [[0.5, -0.35], [0.6, -0.62], [0.72, -0.66]],
    ],
    core: [0.19, 0],
  },
  { // Delta-wing shuttle split down one side.
    hull: [
      [0.9, 0], [0.2, -0.35], [-0.6, -0.8], [-0.7, -0.6], [-0.5, -0.25],
      [-0.75, -0.1], [-0.55, 0.05], [-0.8, 0.2], [-0.5, 0.3],
      [-0.35, 0.48], [-0.05, 0.3], [0.2, 0.33],
    ],
    details: [
      [[0.5, -0.1], [0.68, 0], [0.5, 0.1]],
      [[0.2, 0], [-0.45, 0]],
      [[-0.35, 0.48], [-0.42, 0.62]],
    ],
    core: [-0.1, -0.15],
  },
];

// The game sets `beaming` each frame and fills `progress` (0..1) through
// tickSalvage() while the ship's salvage beam is on this wreck.
export class Salvage {
  constructor(x, y, opts = {}) {
    this.pos = { x, y };
    const speed = SALVAGE.speedMin + Math.random() * (SALVAGE.speedMax - SALVAGE.speedMin);
    const angle = Math.random() * Math.PI * 2;
    this.vel = { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed };
    this.angle = Math.random() * Math.PI * 2;
    const rotSpeed = SALVAGE.rotationMin + Math.random() * (SALVAGE.rotationMax - SALVAGE.rotationMin);
    this.rotVel = rotSpeed * (Math.random() < 0.5 ? 1 : -1);
    this.size   = SALVAGE.size;
    this.radius = SALVAGE.radius;
    this.salvageRadius = opts.salvageRadius ?? SALVAGE.salvageRadius;
    this.salvageTime   = opts.salvageTime   ?? null; // per-spawn override of the beam's SALVAGE SPEED
    this.progress = 0;
    this.beaming  = false;
    this.optional = true;
    this.message  = opts.message ?? null;
    this.shape    = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    this._blink   = Math.random();

    this.minCoins     = opts.minCoins     ?? SALVAGE.minCoins;
    this.maxCoins     = opts.maxCoins     ?? SALVAGE.maxCoins;
    this.minPlatinum  = opts.minPlatinum  ?? SALVAGE.minPlatinum;
    this.maxPlatinum  = opts.maxPlatinum  ?? SALVAGE.maxPlatinum;
    this.minDilithium = opts.minDilithium ?? SALVAGE.minDilithium;
    this.maxDilithium = opts.maxDilithium ?? SALVAGE.maxDilithium;
    this.scrap = {
      minCoins: opts.scrapMinCoins ?? SALVAGE.scrapMinCoins,
      maxCoins: opts.scrapMaxCoins ?? SALVAGE.scrapMaxCoins,
    };
  }

  // Returns true on the frame salvage completes. `beamTime`: seconds the ship's beam
  // takes to cut a wreck open (the SALVAGE SPEED upgrade), unless this spawn overrides it.
  tickSalvage(dt, beamTime) {
    if (this.beaming) this.progress += dt / (this.salvageTime ?? beamTime);
    else              this.progress -= dt / SALVAGE.drainTime;
    this.progress = Math.max(0, this.progress);
    return this.progress >= 1;
  }

  update(dt, bounds) {
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    this.angle += this.rotVel * dt;
    this._blink += dt * SALVAGE.coreBlinkHz;
    wrap(this.pos, bounds.width, bounds.height);
  }

  draw(ctx, bounds) {
    const coreOn = this.message && (this._blink % 1) < 0.5;
    const r = this.size;
    const ringR = r + SALVAGE.ringGap;
    const path = (pts) => {
      ctx.moveTo(pts[0][0] * r, pts[0][1] * r);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * r, pts[i][1] * r);
    };
    drawAtWrappedPositions(this.pos, ringR, bounds, (x, y) => {
      ctx.save();
      ctx.translate(x, y);

      if (this.progress > 0) {
        ctx.save();
        ctx.strokeStyle = SALVAGE.ringColor;
        ctx.lineWidth   = SALVAGE.ringWidth;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, this.progress));
        ctx.stroke();
        ctx.restore();
      }

      ctx.rotate(this.angle);
      ctx.lineWidth = SALVAGE.hullLineWidth;
      ctx.strokeStyle = SALVAGE.detailColor;
      ctx.beginPath();
      for (const d of this.shape.details) path(d);
      ctx.stroke();
      ctx.strokeStyle = SALVAGE.color;
      ctx.beginPath();
      path(this.shape.hull);
      ctx.closePath();
      ctx.stroke();

      if (coreOn) {
        ctx.fillStyle = SALVAGE.coreColor;
        ctx.beginPath();
        ctx.arc(this.shape.core[0] * r, this.shape.core[1] * r, SALVAGE.coreRadius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }
}
