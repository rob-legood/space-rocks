import { PLASMACLOUD } from '../config.js';
import { wrap, drawAtWrappedPositions } from '../utils/canvas.js';
import { fromAngle } from '../utils/vector.js';

// Drifting, shape-shifting environmental cloud. Indestructible — bullets
// pass straight through. Boundary is a circle deformed by a sum of travelling
// sine waves so the silhouette continuously morphs; inner lobes orbit and
// swell to make the body churn, and short electric arcs crackle inside.
export class PlasmaCloud {
  constructor(x, y, opts = {}) {
    this.pos    = { x, y };
    this.size   = opts.size  ?? PLASMACLOUD.size;
    const speed = opts.speed ?? PLASMACLOUD.speed;
    this.vel    = fromAngle(Math.random() * Math.PI * 2, speed);
    this.radius = this.size;
    this.age    = 0;

    // Integer frequencies keep the boundary closed at θ = 0 / 2π.
    this._waves = [];
    for (let i = 0; i < PLASMACLOUD.harmonics; i++) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      this._waves.push({
        freq:  2 + i,
        amp:   PLASMACLOUD.harmonicAmp * (0.5 + Math.random() * 0.5),
        phase: Math.random() * Math.PI * 2,
        speed: dir * (PLASMACLOUD.morphSpeedMin +
               Math.random() * (PLASMACLOUD.morphSpeedMax - PLASMACLOUD.morphSpeedMin)),
      });
    }

    this._blobs = [];
    for (let i = 0; i < PLASMACLOUD.blobCount; i++) {
      this._blobs.push({
        angle:    Math.random() * Math.PI * 2,
        orbit:    Math.random() * PLASMACLOUD.blobOrbitMax,
        angSpeed: (Math.random() * 2 - 1) * PLASMACLOUD.blobOrbitSpeed,
        radius:   PLASMACLOUD.blobRadiusMin +
                  Math.random() * (PLASMACLOUD.blobRadiusMax - PLASMACLOUD.blobRadiusMin),
        phase:    Math.random() * Math.PI * 2,
        color:    PLASMACLOUD.blobColors[i % PLASMACLOUD.blobColors.length],
      });
    }

    this._arcs     = [];
    this._arcTimer = Math.random() * PLASMACLOUD.arcInterval;
  }

  // Boundary radius at angle θ for the current moment.
  _edgeRadius(theta) {
    let r = 1;
    for (const w of this._waves) {
      r += w.amp * Math.sin(w.freq * theta + w.phase + w.speed * this.age);
    }
    return this.size * r;
  }

  // True if point p lies inside the current (morphed) boundary, measured
  // toroidally so the test matches the wrapped rendering.
  contains(p, bounds) {
    let dx = p.x - this.pos.x;
    let dy = p.y - this.pos.y;
    if (dx >  bounds.width  / 2) dx -= bounds.width;
    if (dx < -bounds.width  / 2) dx += bounds.width;
    if (dy >  bounds.height / 2) dy -= bounds.height;
    if (dy < -bounds.height / 2) dy += bounds.height;
    return Math.hypot(dx, dy) < this._edgeRadius(Math.atan2(dy, dx));
  }

  _spawnArc() {
    // Random walk between two interior points, stored in local space.
    const a0  = Math.random() * Math.PI * 2;
    const a1  = a0 + Math.PI * (0.5 + Math.random());
    const r0  = this.size * (0.2 + Math.random() * 0.5);
    const r1  = this.size * (0.2 + Math.random() * 0.5);
    const p0  = fromAngle(a0, r0);
    const p1  = fromAngle(a1, r1);
    const jit = this.size * 0.15;
    const pts = [];
    for (let i = 0; i <= PLASMACLOUD.arcSegments; i++) {
      const t   = i / PLASMACLOUD.arcSegments;
      const end = i === 0 || i === PLASMACLOUD.arcSegments;
      pts.push({
        x: p0.x + (p1.x - p0.x) * t + (end ? 0 : (Math.random() * 2 - 1) * jit),
        y: p0.y + (p1.y - p0.y) * t + (end ? 0 : (Math.random() * 2 - 1) * jit),
      });
    }
    this._arcs.push({ pts, age: 0 });
  }

  update(dt, bounds) {
    this.age   += dt;
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    wrap(this.pos, bounds.width, bounds.height);

    for (const b of this._blobs) b.angle += b.angSpeed * dt;

    for (const a of this._arcs) a.age += dt;
    this._arcs = this._arcs.filter(a => a.age < PLASMACLOUD.arcLifetime);
    this._arcTimer -= dt;
    if (this._arcTimer <= 0) {
      this._spawnArc();
      this._arcTimer = PLASMACLOUD.arcInterval * (0.4 + Math.random() * 1.2);
    }
  }

  draw(ctx, bounds) {
    const maxExtent = this.size * (1 + PLASMACLOUD.harmonicAmp * PLASMACLOUD.harmonics);
    drawAtWrappedPositions(this.pos, maxExtent, bounds, (x, y) => this._drawAt(ctx, x, y));
  }

  _drawAt(ctx, x, y) {
    ctx.save();

    // Morphing boundary path — used for the fill, the clip, and the edge stroke.
    const n    = PLASMACLOUD.outlinePoints;
    const path = new Path2D();
    for (let i = 0; i < n; i++) {
      const theta = (i / n) * Math.PI * 2;
      const r     = this._edgeRadius(theta);
      const px    = x + Math.cos(theta) * r;
      const py    = y + Math.sin(theta) * r;
      if (i === 0) path.moveTo(px, py);
      else         path.lineTo(px, py);
    }
    path.closePath();

    ctx.fillStyle = PLASMACLOUD.fillColor;
    ctx.fill(path);

    // Inner lobes, additively blended and clipped to the boundary so the
    // churn never pokes outside the silhouette.
    ctx.save();
    ctx.clip(path);
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this._blobs) {
      const bx    = x + Math.cos(b.angle) * b.orbit * this.size;
      const by    = y + Math.sin(b.angle) * b.orbit * this.size;
      const swell = 1 + 0.25 * Math.sin(this.age * PLASMACLOUD.blobPulseFreq + b.phase);
      const br    = b.radius * this.size * swell;
      const grd   = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      grd.addColorStop(0, b.color);
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crackling arcs.
    ctx.strokeStyle = PLASMACLOUD.arcColor;
    ctx.lineWidth   = 1;
    for (const a of this._arcs) {
      ctx.globalAlpha = 1 - a.age / PLASMACLOUD.arcLifetime;
      ctx.beginPath();
      a.pts.forEach((p, i) => {
        if (i === 0) ctx.moveTo(x + p.x, y + p.y);
        else         ctx.lineTo(x + p.x, y + p.y);
      });
      ctx.stroke();
    }
    ctx.restore();

    // Soft shimmering edge.
    ctx.strokeStyle = PLASMACLOUD.edgeColor;
    ctx.lineWidth   = 1.5;
    ctx.globalAlpha = 0.6 + 0.3 * Math.sin(this.age * 2.3);
    ctx.stroke(path);

    ctx.restore();
  }
}
