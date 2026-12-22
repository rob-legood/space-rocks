// Particles, debris and other eye candy. A mixin: its methods run as part of Game and push
// into its effect arrays, which Game._clearField initialises.

import { CANVAS, PLATINUM, PARTICLE, EXPLOSION, SHIP, HIT_SPARK, STEALTH, BOMBER, DRONE, CARGO, COMET, CIVILIAN, SALVAGE, BOSS, ROCK_BREAK } from './config.js';
import { drawAtWrappedPositions, wrap } from './utils/canvas.js';
import { playEnemyExplosion } from './audio.js';

export const withEffects = (Base) => class extends Base {
  _spawnParticles(ship) {
    const { pos, vel } = ship;
    return Array.from({ length: PARTICLE.count }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = PARTICLE.minSpeed + Math.random() * (PARTICLE.maxSpeed - PARTICLE.minSpeed);
      const lifespan = PARTICLE.minAge + Math.random() * (PARTICLE.maxAge - PARTICLE.minAge);
      return {
        pos:     { x: pos.x, y: pos.y },
        vel:     { x: vel.x + Math.cos(angle) * speed, y: vel.y + Math.sin(angle) * speed },
        age:     0,
        maxAge:  lifespan,
        radius:  PARTICLE.minRadius + Math.random() * (PARTICLE.maxRadius - PARTICLE.minRadius),
        color:   PARTICLE.colors[Math.floor(Math.random() * PARTICLE.colors.length)],
      };
    });
  }

  // Hostile death explosion: a fiery particle burst (like the ship's), a white
  // flash ring, optional hull debris from `segments` (offset pairs from h.pos,
  // e.g. h.outline()) in `color`, and a boom. Scales with h.radius (see EXPLOSION).
  _explodeHostile(h, { segments = null, color = CANVAS.stroke, sound = true } = {}) {
    const E = EXPLOSION;
    const scale = Math.max(E.minScale, Math.min(E.maxScale, h.radius / E.sizeRef));
    const vel = h.vel ?? { x: 0, y: 0 };
    const speedK = Math.sqrt(scale);
    const count = Math.round(E.particleCount * scale);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (E.particleMinSpeed + Math.random() * (E.particleMaxSpeed - E.particleMinSpeed)) * speedK;
      this._hitParticles.push({
        pos:    { x: h.pos.x, y: h.pos.y },
        vel:    { x: vel.x * 0.5 + Math.cos(angle) * speed, y: vel.y * 0.5 + Math.sin(angle) * speed },
        age:    0,
        maxAge: E.particleMinAge + Math.random() * (E.particleMaxAge - E.particleMinAge),
        radius: E.particleMinRadius + Math.random() * (E.particleMaxRadius - E.particleMinRadius),
        color:  E.colors[Math.floor(Math.random() * E.colors.length)],
      });
    }
    this._flashes.push({ pos: { x: h.pos.x, y: h.pos.y }, radius: h.radius * E.flashRadius, age: 0 });
    if (segments) this._spawnDebris(h, segments, color);
    if (sound) playEnemyExplosion(scale);
  }

  // Outline segments (offsets from h.pos) breaking off and tumbling away.
  _spawnDebris(h, segments, color) {
    const E = EXPLOSION;
    const vel = h.vel ?? { x: 0, y: 0 };
    for (const [a, b] of segments) {
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2;
      const out = Math.atan2(cy, cx) + (Math.random() - 0.5);
      const speed = E.debrisMinSpeed + Math.random() * (E.debrisMaxSpeed - E.debrisMinSpeed);
      this._debris.push({
        pos:    { x: h.pos.x + cx, y: h.pos.y + cy },
        vel:    { x: vel.x * 0.5 + Math.cos(out) * speed, y: vel.y * 0.5 + Math.sin(out) * speed },
        a:      { x: a.x - cx, y: a.y - cy },
        b:      { x: b.x - cx, y: b.y - cy },
        angle:  0,
        rotVel: (Math.random() - 0.5) * 2 * E.debrisRotSpeed,
        age:    0,
        color,
      });
    }
  }

  // Every rock break: a dust puff from across the rock's body, in its colours.
  _spawnRockDust(a) {
    const R = ROCK_BREAK;
    const colors = a.color ? [a.color, a.color, R.dustColors[1]] : R.dustColors;
    const count = Math.round(a.radius * R.dustPerRadius);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * a.radius * 0.8;
      const speed = R.dustMinSpeed + Math.random() * (R.dustMaxSpeed - R.dustMinSpeed);
      this._splinterParticles.push({
        pos:    { x: a.pos.x + Math.cos(angle) * r, y: a.pos.y + Math.sin(angle) * r },
        vel:    { x: a.vel.x * R.carry + Math.cos(angle) * speed, y: a.vel.y * R.carry + Math.sin(angle) * speed },
        age:    0,
        maxAge: R.dustMinAge + Math.random() * (R.dustMaxAge - R.dustMinAge),
        radius: R.dustMinRadius + Math.random() * (R.dustMaxRadius - R.dustMinRadius),
        color:  colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }

  // A final break (no children): bright sparks, and the outline shatters into spinning shards.
  _spawnRockShatter(a) {
    const R = ROCK_BREAK;
    const sparks = Math.max(4, Math.round(R.sparkCount * Math.min(1, a.radius / R.sparkRefRadius)));
    for (let i = 0; i < sparks; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = R.sparkMinSpeed + Math.random() * (R.sparkMaxSpeed - R.sparkMinSpeed);
      this._hitParticles.push({
        pos:    { x: a.pos.x, y: a.pos.y },
        vel:    { x: a.vel.x * R.carry + Math.cos(angle) * speed, y: a.vel.y * R.carry + Math.sin(angle) * speed },
        age:    0,
        maxAge: R.sparkMinAge + Math.random() * (R.sparkMaxAge - R.sparkMinAge),
        radius: R.sparkMinRadius + Math.random() * (R.sparkMaxRadius - R.sparkMinRadius),
        color:  R.sparkColors[Math.floor(Math.random() * R.sparkColors.length)],
      });
    }
    const cos = Math.cos(a.angle);
    const sin = Math.sin(a.angle);
    const pts = a.shape.map(p => ({ x: p.x * cos - p.y * sin, y: p.x * sin + p.y * cos }));
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % pts.length];
      const cx = (p.x + q.x) / 2;
      const cy = (p.y + q.y) / 2;
      const out = Math.atan2(cy, cx) + (Math.random() - 0.5) * 0.6;
      const speed = R.shardMinSpeed + Math.random() * (R.shardMaxSpeed - R.shardMinSpeed);
      this._debris.push({
        pos:    { x: a.pos.x + cx, y: a.pos.y + cy },
        vel:    { x: a.vel.x * R.carry + Math.cos(out) * speed, y: a.vel.y * R.carry + Math.sin(out) * speed },
        a:      { x: p.x - cx, y: p.y - cy },
        b:      { x: q.x - cx, y: q.y - cy },
        angle:  0,
        rotVel: (Math.random() - 0.5) * 2 * R.shardRotSpeed,
        age:    0,
        maxAge: R.shardMaxAge * (0.7 + Math.random() * 0.3),
        color:  a.color ?? CANVAS.stroke,
      });
    }
  }

  _spawnPlatinumParticles(pos) {
    for (let i = 0; i < PLATINUM.sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = PLATINUM.sparkMinSpeed + Math.random() * (PLATINUM.sparkMaxSpeed - PLATINUM.sparkMinSpeed);
      this._platinumParticles.push({
        pos:    { x: pos.x, y: pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: PLATINUM.sparkMinAge + Math.random() * (PLATINUM.sparkMaxAge - PLATINUM.sparkMinAge),
        radius: 1 + Math.random() * 1.5,
        color:  PLATINUM.color,
      });
    }
  }

  _spawnDroneParticles(pos) {
    for (let i = 0; i < DRONE.sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = DRONE.sparkMinSpeed + Math.random() * (DRONE.sparkMaxSpeed - DRONE.sparkMinSpeed);
      this._hitParticles.push({
        pos:    { x: pos.x, y: pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: DRONE.sparkMinAge + Math.random() * (DRONE.sparkMaxAge - DRONE.sparkMinAge),
        radius: DRONE.sparkMinRadius + Math.random() * (DRONE.sparkMaxRadius - DRONE.sparkMinRadius),
        color:  DRONE.sparkColor,
      });
    }
  }

  _spawnStealthFragments(s) {
    const r   = s.radius;
    const cos = Math.cos(s.angle);
    const sin = Math.sin(s.angle);
    const rot = (x, y) => ({ x: cos * x - sin * y, y: sin * x + cos * y });

    // Elongated diamond vertices in world-offset space (matching draw shape).
    const verts = [
      rot( r * 1.4,  0),
      rot( 0,        r * 0.55),
      rot(-r * 0.9,  0),
      rot( 0,       -r * 0.55),
    ];

    for (let i = 0; i < 4; i++) {
      const a   = verts[i];
      const b   = verts[(i + 1) % 4];
      const mx  = (a.x + b.x) / 2;
      const my  = (a.y + b.y) / 2;
      const md  = Math.hypot(mx, my);
      const outDir = md > 0 ? Math.atan2(my, mx) : i * Math.PI / 2;
      const speed  = STEALTH.fragMinSpeed + Math.random() * (STEALTH.fragMaxSpeed - STEALTH.fragMinSpeed);
      this._stealthFragments.push({
        points: [{ x: a.x - mx, y: a.y - my }, { x: b.x - mx, y: b.y - my }],
        pos:    { x: s.pos.x + mx, y: s.pos.y + my },
        vel:    { x: s.vel.x + Math.cos(outDir) * speed, y: s.vel.y + Math.sin(outDir) * speed },
        angle:  0,
        rotVel: (Math.random() - 0.5) * 2 * STEALTH.fragRotSpeed,
        age:    0,
      });
    }

    // A few purple sparks to punctuate the break-up.
    for (let i = 0; i < STEALTH.sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = STEALTH.sparkMinSpeed + Math.random() * (STEALTH.sparkMaxSpeed - STEALTH.sparkMinSpeed);
      this._hitParticles.push({
        pos:    { x: s.pos.x, y: s.pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: STEALTH.sparkMinAge + Math.random() * (STEALTH.sparkMaxAge - STEALTH.sparkMinAge),
        radius: 1.5 + Math.random() * 2,
        color:  STEALTH.sparkColor,
      });
    }
  }

  _spawnMissileParticles(pos) {
    for (let i = 0; i < BOMBER.missile.sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = BOMBER.missile.sparkMinSpeed + Math.random() * (BOMBER.missile.sparkMaxSpeed - BOMBER.missile.sparkMinSpeed);
      this._hitParticles.push({
        pos:    { x: pos.x, y: pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: BOMBER.missile.sparkMinAge + Math.random() * (BOMBER.missile.sparkMaxAge - BOMBER.missile.sparkMinAge),
        radius: 1 + Math.random() * 1.5,
        color:  BOMBER.missile.sparkColor,
      });
    }
  }

  _spawnBomberFragments(bm) {
    const r   = bm.radius;
    const cos = Math.cos(bm.angle);
    const sin = Math.sin(bm.angle);
    const rot = (x, y) => ({ x: cos * x - sin * y, y: sin * x + cos * y });

    const localVerts = [
      [r,         0        ],
      [0,         r        ],
      [-r * 0.5,  r * 0.6  ],
      [-r * 0.7,  0        ],
      [-r * 0.5, -r * 0.6  ],
      [0,        -r        ],
    ];
    const verts = localVerts.map(([x, y]) => rot(x, y));

    for (let i = 0; i < 6; i++) {
      const a  = verts[i];
      const b  = verts[(i + 1) % 6];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const md = Math.hypot(mx, my);
      const outDir = md > 0 ? Math.atan2(my, mx) : i * Math.PI / 3;
      const speed  = BOMBER.fragMinSpeed + Math.random() * (BOMBER.fragMaxSpeed - BOMBER.fragMinSpeed);
      this._bomberFragments.push({
        points: [{ x: a.x - mx, y: a.y - my }, { x: b.x - mx, y: b.y - my }],
        pos:    { x: bm.pos.x + mx, y: bm.pos.y + my },
        vel:    { x: bm.vel.x + Math.cos(outDir) * speed, y: bm.vel.y + Math.sin(outDir) * speed },
        angle:  0,
        rotVel: (Math.random() - 0.5) * 2 * BOMBER.fragRotSpeed,
        age:    0,
      });
    }

    for (let i = 0; i < BOMBER.sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = BOMBER.sparkMinSpeed + Math.random() * (BOMBER.sparkMaxSpeed - BOMBER.sparkMinSpeed);
      this._hitParticles.push({
        pos:    { x: bm.pos.x, y: bm.pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: BOMBER.sparkMinAge + Math.random() * (BOMBER.sparkMaxAge - BOMBER.sparkMinAge),
        radius: 2 + Math.random() * 3,
        color:  BOMBER.sparkColors[Math.floor(Math.random() * BOMBER.sparkColors.length)],
      });
    }
  }

  // A boss's { type: 'sparks', at, count, angle?, spread?, color? } event: sparks fanned
  // across `spread` rad around `angle` (all round when no angle is given).
  _spawnBossSparks({ at, count, angle = 0, spread = Math.PI * 2, color }) {
    const S = BOSS.sparks;
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const speed = S.minSpeed + Math.random() * (S.maxSpeed - S.minSpeed);
      this._hitParticles.push({
        pos:    { x: at.x, y: at.y },
        vel:    { x: Math.cos(a) * speed, y: Math.sin(a) * speed },
        age:    0,
        maxAge: S.minAge + Math.random() * (S.maxAge - S.minAge),
        radius: S.minRadius + Math.random() * (S.maxRadius - S.minRadius),
        color:  color ?? S.color,
      });
    }
  }

  _spawnHitParticles(pos) {
    for (let i = 0; i < HIT_SPARK.count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = HIT_SPARK.minSpeed + Math.random() * (HIT_SPARK.maxSpeed - HIT_SPARK.minSpeed);
      this._hitParticles.push({
        pos:    { x: pos.x, y: pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: HIT_SPARK.minAge + Math.random() * (HIT_SPARK.maxAge - HIT_SPARK.minAge),
        radius: HIT_SPARK.minRadius + Math.random() * (HIT_SPARK.maxRadius - HIT_SPARK.minRadius),
        color:  HIT_SPARK.color,
      });
    }
  }

  _spawnCivilianExplosion(pos) {
    for (let i = 0; i < CIVILIAN.sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = CIVILIAN.sparkMinSpeed + Math.random() * (CIVILIAN.sparkMaxSpeed - CIVILIAN.sparkMinSpeed);
      this._hitParticles.push({
        pos:    { x: pos.x, y: pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: CIVILIAN.sparkMinAge + Math.random() * (CIVILIAN.sparkMaxAge - CIVILIAN.sparkMinAge),
        radius: 1.5 + Math.random() * 2,
        color:  CIVILIAN.sparkColor,
      });
    }
  }

  _spawnSplinterParticles(pos) {
    for (let i = 0; i < CARGO.splinterCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = CARGO.splinterMinSpeed + Math.random() * (CARGO.splinterMaxSpeed - CARGO.splinterMinSpeed);
      this._splinterParticles.push({
        pos:    { x: pos.x, y: pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: CARGO.splinterMinAge + Math.random() * (CARGO.splinterMaxAge - CARGO.splinterMinAge),
        radius: 1 + Math.random() * 2,
        color:  CARGO.splinterColors[Math.floor(Math.random() * CARGO.splinterColors.length)],
      });
    }
  }

  _spawnSalvageSparks(s, dt) {
    const { impact } = this._salvageBeamEnds(s);
    const count = Math.floor(SALVAGE.sparkRate * dt + Math.random());
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = SALVAGE.sparkMinSpeed + Math.random() * (SALVAGE.sparkMaxSpeed - SALVAGE.sparkMinSpeed);
      this._splinterParticles.push({
        pos:    { x: impact.x, y: impact.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: SALVAGE.sparkMinAge + Math.random() * (SALVAGE.sparkMaxAge - SALVAGE.sparkMinAge),
        radius: 0.6 + Math.random() * 1.2,
        color:  SALVAGE.sparkColors[Math.floor(Math.random() * SALVAGE.sparkColors.length)],
      });
    }
  }

  // Beam endpoints: the ship's nose and the near side of the wreck's hull,
  // both in the ship's frame (the target may sit across a wrap edge).
  _salvageBeamEnds(s) {
    const nose = {
      x: this.ship.pos.x + Math.cos(this.ship.angle) * SHIP.size,
      y: this.ship.pos.y + Math.sin(this.ship.angle) * SHIP.size,
    };
    const d = this._wrappedDelta(nose, s.pos);
    const len = Math.hypot(d.x, d.y) || 1;
    const back = Math.min(len, s.radius * 0.5);
    return { nose, impact: { x: nose.x + d.x - (d.x / len) * back, y: nose.y + d.y - (d.y / len) * back } };
  }

  // Crackling beam from the ship's nose to the wreck: a straight bright core,
  // a jittered outer arc re-rolled every frame, and a glow at the impact point.
  _renderSalvageBeam(ctx) {
    const s = this._salvage.find(w => w.beaming);
    if (!s || this.ship.dead) return;
    const { nose, impact } = this._salvageBeamEnds(s);
    const dx = impact.x - nose.x;
    const dy = impact.y - nose.y;
    const len = Math.hypot(dx, dy) || 1;
    const px = -dy / len;
    const py =  dx / len;
    const flicker = 0.65 + 0.35 * Math.abs(Math.sin(performance.now() / 1000 * SALVAGE.beamFlickerHz * Math.PI));
    drawAtWrappedPositions(nose, len, this.bounds, (x, y) => {
      ctx.save();
      ctx.globalAlpha = flicker;
      ctx.lineWidth   = SALVAGE.beamWidth;
      ctx.strokeStyle = SALVAGE.beamColor;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let i = 1; i < SALVAGE.beamSegments; i++) {
        const t = i / SALVAGE.beamSegments;
        const j = (Math.random() * 2 - 1) * SALVAGE.beamJitter;
        ctx.lineTo(x + dx * t + px * j, y + dy * t + py * j);
      }
      ctx.lineTo(x + dx, y + dy);
      ctx.stroke();
      ctx.lineWidth   = 1;
      ctx.strokeStyle = SALVAGE.beamCoreColor;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
      ctx.stroke();
      ctx.fillStyle = SALVAGE.beamCoreColor;
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, SALVAGE.beamImpactRadius * flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  _spawnCometTrail(comet, dt) {
    const count = Math.floor(COMET.trailRate * dt + Math.random());
    for (let i = 0; i < count; i++) {
      const perp = (Math.random() * 2 - 1) * COMET.trailSpread;
      this._cometTrail.push({
        pos: {
          x: comet.pos.x + (-comet.dir.y) * perp,
          y: comet.pos.y + ( comet.dir.x) * perp,
        },
        vel: {
          x: -comet.dir.x * COMET.trailSpeed + (Math.random() - 0.5) * 10,
          y: -comet.dir.y * COMET.trailSpeed + (Math.random() - 0.5) * 10,
        },
        age:    0,
        maxAge: COMET.trailMinAge + Math.random() * (COMET.trailMaxAge - COMET.trailMinAge),
        radius: COMET.trailRadius,
        color:  COMET.trailColors[Math.floor(Math.random() * COMET.trailColors.length)],
      });
    }
  }

  // Particles: drift and expire (each carries its own maxAge).
  _ageParticles(key, dt) {
    for (const p of this[key]) {
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.age   += dt;
    }
    this[key] = this[key].filter(p => p.age < p.maxAge);
  }

  // Hull fragments and debris: drift, spin, wrap and expire at their own maxAge, or `maxAge`.
  _ageDebris(key, maxAge, dt) {
    for (const f of this[key]) {
      f.pos.x += f.vel.x * dt;
      f.pos.y += f.vel.y * dt;
      f.angle += f.rotVel * dt;
      f.age   += dt;
      wrap(f.pos, this.bounds.width, this.bounds.height);
    }
    this[key] = this[key].filter(f => f.age < (f.maxAge ?? maxAge));
  }
};
