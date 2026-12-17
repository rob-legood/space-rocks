import { WRANGLER, ASTEROID, CANVAS } from '../../config.js';
import { Boss } from '../boss.js';
import { Asteroid } from '../asteroid.js';
import { drawAtWrappedPositions, wrap } from '../../utils/canvas.js';

// L5 boss: the asteroid herder (see FUTURE.md / LEVELS.md).
//  - Herd: `herd` rocks (spawn option, default WRANGLER.herd.count) warp in with it,
//    on its far side from the ship, each tethered to an emitter sub-part; it steers
//    them at the ship. Shooting an emitter or breaking its rock frees that rock. In
//    phase 1, losing every tether makes it panic and flee.
//  - Whip: when a small rock is within reach (and the cooldown is up) the whip lashes
//    out, swings it through swingArc (the tell) and throws it at the ship's current
//    position. A thrown rock slows to normal speed after fastTime.
//  - 50% Stampede: vents stampede.count smalls and whips them out back to back; from
//    then on it makes its own small when none is in reach (up to madeRockCap live).
//  - 10% Frenzy: the same every phases[2].cooldown seconds.
//  - On death, every rock it made crumbles.
export class Wrangler extends Boss {
  constructor(x, y, opts = {}) {
    super(x, y, opts);
    this.herdSize     = opts.spawn?.herd ?? WRANGLER.herd.count;
    this.tethers      = [];    // { rock, emitter, slot }
    this._herded      = false; // herd brought in yet (first update)
    this._hadTethers  = false;
    this.panicking    = false;
    this.mode         = 0;     // WRANGLER.phases index
    this.whip         = { state: 'idle', rock: null, t: 0, reach: 0, swing: 0, angle0: 0, dir: 1, r: 0 };
    this.whipCooldown = WRANGLER.whip.firstDelay;
    this._crack       = null;  // { pos, t } burst at the last release point
    this._stampede    = [];    // rocks vented at 50%, waiting for the whip
    this._thrown      = [];    // { rock, t } rocks still at throw speed (or slowing)
    this.made         = [];    // rocks it made (live ones; pruned every frame)
    this._clock       = 0;
    this._bounds      = { width: CANVAS.width, height: CANVAS.height }; // updated every frame
  }

  // --- behaviour -------------------------------------------------------------

  think(dt, bounds, { target = null, asteroids = [] } = {}) {
    this._clock += dt;
    const alive = new Set(asteroids);
    this.made = this.made.filter(r => !this._gone(r, alive));

    this._updateTethers(dt, bounds, target, alive);
    this._move(dt, bounds, target);
    this._updateWhip(dt, bounds, target, asteroids, alive);
    this._updateThrown(dt, alive);
    if (this._crack) {
      this._crack.t -= dt;
      if (this._crack.t <= 0) this._crack = null;
    }
  }

  // Bring in the herd: rocks spread across its far side from the ship, each on a
  // tether from its own emitter. They reach the field through 'spawnAsteroid' events.
  _bringHerd(bounds, target) {
    this._herded = true;
    const H = WRANGLER.herd;
    const T = WRANGLER.tether;
    const n = this.herdSize;
    if (n <= 0) return;
    const away = target
      ? Math.atan2(-delta(this.pos, target.pos, bounds).y, -delta(this.pos, target.pos, bounds).x)
      : Math.random() * Math.PI * 2;
    const r = this.radius + H.distance;
    for (let i = 0; i < n; i++) {
      const a = away + (n > 1 ? (i / (n - 1) - 0.5) * H.arc : 0);
      const rock = new Asteroid(this.pos.x + Math.cos(a) * r, this.pos.y + Math.sin(a) * r, H.size);
      wrap(rock.pos, bounds.width, bounds.height);
      rock.vel = { x: this.vel.x, y: this.vel.y };
      rock.wranglerSpawned = true;
      this.emit({ type: 'spawnAsteroid', rock, warp: true });

      // Emitters spread over the brim's tail (boss-local: 0 = its nose).
      const ea = Math.PI + (n > 1 ? (i / (n - 1) - 0.5) * T.emitterArc : 0);
      const emitter = this.addPart({
        id: `emitter${i}`,
        offset: { x: Math.cos(ea) * this.radius * T.emitterDistance, y: Math.sin(ea) * this.radius * T.emitterDistance },
        radius: T.emitterRadius,
        hp: T.emitterHp,
        color: this.color,
      });
      this.tethers.push({ rock, emitter, slot: (i / n) * Math.PI * 2 });
    }
    this._hadTethers = true;
    this.emit({ type: 'sfx', name: 'lasso' });
  }

  _updateTethers(dt, bounds, target, alive) {
    const T = WRANGLER.tether;
    const before = this.tethers.length;
    this.tethers = this.tethers.filter(t => !t.emitter.dead && !this._gone(t.rock, alive));
    // A cut tether leaves its emitter as scrap: it can't be re-used.
    if (this.tethers.length < before) this.emit({ type: 'sfx', name: 'tetherSnap' });
    if (this.mode === 0 && this._hadTethers && this.tethers.length === 0 && !this.panicking) {
      this.panicking = true;
      this.emit({ type: 'taunt', text: WRANGLER.panicTaunt });
    }

    for (const { rock, slot } of this.tethers) {
      const v = rock.vel;
      if (target) {
        const aim = { x: target.pos.x + Math.cos(slot) * T.spread, y: target.pos.y + Math.sin(slot) * T.spread };
        const d = delta(rock.pos, aim, bounds);
        const len = dist(d) || 1;
        v.x += (d.x / len) * T.accel * dt;
        v.y += (d.y / len) * T.accel * dt;
      }
      const home = delta(rock.pos, this.pos, bounds);
      const homeLen = dist(home) || 1;
      if (homeLen > T.leash) {
        v.x += (home.x / homeLen) * T.leashAccel * dt;
        v.y += (home.y / homeLen) * T.leashAccel * dt;
      }
      const speed = Math.hypot(v.x, v.y);
      if (speed > T.maxSpeed) {
        v.x *= T.maxSpeed / speed;
        v.y *= T.maxSpeed / speed;
      }
    }
  }

  // Circle the ship at a standoff (or flee it in a panic), easing toward that velocity.
  _move(dt, bounds, target) {
    const W = WRANGLER;
    let want = { x: this.vel.x, y: this.vel.y };
    if (target) {
      const d = delta(this.pos, target.pos, bounds);
      const len = dist(d) || 1;
      const ux = d.x / len, uy = d.y / len;
      if (this.panicking) {
        want = { x: -ux * W.panicSpeed, y: -uy * W.panicSpeed };
      } else {
        const radial = len > W.standoff ? 1 : -1;
        const tang = W.orbit * this._orbitDir();
        want = {
          x: (ux * radial * (1 - W.orbit) - uy * tang) * W.speed,
          y: (uy * radial * (1 - W.orbit) + ux * tang) * W.speed,
        };
      }
    }
    const k = Math.min(1, W.steer * dt);
    this.vel.x += (want.x - this.vel.x) * k;
    this.vel.y += (want.y - this.vel.y) * k;
  }

  _orbitDir() {
    return this.spin >= 0 ? 1 : -1;
  }

  _updateWhip(dt, bounds, target, asteroids, alive) {
    const W = WRANGLER.whip;
    const w = this.whip;
    if (w.rock && this._gone(w.rock, alive)) this._resetWhip(); // shot mid-swing
    this._stampede = this._stampede.filter(r => !this._gone(r, alive));

    if (w.state === 'idle') {
      this.whipCooldown -= dt;
      if (!target || this.whipCooldown > 0) return;
      const stampede = this._stampede.shift();
      let rock = stampede ?? this._smallInReach(asteroids, bounds);
      if (!rock && WRANGLER.phases[this.mode].produce && this.made.length < WRANGLER.madeRockCap) {
        rock = this._vent(1, bounds)[0];
      }
      if (!rock) return;
      const S = WRANGLER.stampede;
      w.rock  = rock;
      w.state = 'reach';
      w.t     = 0;
      w.reach = stampede ? S.reachTime : W.reachTime;
      w.swing = stampede ? S.swingTime : WRANGLER.phases[this.mode].swingTime;
      return;
    }

    w.t += dt;
    if (w.state === 'reach') {
      if (w.t < w.reach) return;
      // Grab: hold the rock at its distance (within reach) and swing it toward the ship.
      const d = delta(this.pos, w.rock.pos, bounds);
      const minR = this.radius + w.rock.radius + 6;
      w.r      = Math.max(minR, Math.min(dist(d), this.radius + W.range));
      w.angle0 = Math.atan2(d.y, d.x);
      const toShip = target ? delta(this.pos, target.pos, bounds) : d;
      w.dir    = angleDiff(Math.atan2(toShip.y, toShip.x), w.angle0) >= 0 ? 1 : -1;
      w.state  = 'swing';
      w.t      = 0;
      this._placeSwung(0, bounds);
      return;
    }

    // Swinging: the rock rides an accelerating arc around the hull, then flies.
    const k = Math.min(1, w.t / w.swing);
    this._placeSwung(k, bounds);
    if (k < 1) return;
    const rock = w.rock;
    const aim = target ? delta(rock.pos, target.pos, bounds) : { x: rock.vel.x, y: rock.vel.y };
    const len = dist(aim) || 1;
    rock.vel.x = (aim.x / len) * W.throwSpeed;
    rock.vel.y = (aim.y / len) * W.throwSpeed;
    this._thrown.push({ rock, t: W.fastTime });
    this._crack = { pos: { x: rock.pos.x, y: rock.pos.y }, t: W.crackDuration };
    this.emit({ type: 'sfx', name: 'whipCrack' });
    this._resetWhip();
    this.whipCooldown = this._stampede.length ? WRANGLER.stampede.gap : WRANGLER.phases[this.mode].cooldown;
  }

  // Put the swung rock at fraction k of its arc, moving tangentially.
  _placeSwung(k, bounds) {
    const W = WRANGLER.whip;
    const w = this.whip;
    const theta = w.angle0 + w.dir * W.swingArc * k * k; // eases in: wind-up, then snap
    w.rock.pos.x = this.pos.x + Math.cos(theta) * w.r;
    w.rock.pos.y = this.pos.y + Math.sin(theta) * w.r;
    wrap(w.rock.pos, bounds.width, bounds.height);
    const omega = w.dir * W.swingArc * 2 * Math.max(k, 0.1) / w.swing;
    w.rock.vel.x = -Math.sin(theta) * omega * w.r + this.vel.x;
    w.rock.vel.y =  Math.cos(theta) * omega * w.r + this.vel.y;
  }

  _resetWhip() {
    Object.assign(this.whip, { state: 'idle', rock: null, t: 0 });
  }

  // The nearest small rock within reach that isn't already flying from a throw.
  _smallInReach(asteroids, bounds) {
    const reach = this.radius + WRANGLER.whip.range;
    const busy = new Set(this._thrown.map(t => t.rock));
    let best = null, bestD = Infinity;
    for (const a of asteroids) {
      if (a.size !== 'small' || a.dying || busy.has(a)) continue;
      const d = dist(delta(this.pos, a.pos, bounds)) - a.radius;
      if (d < reach && d < bestD) { best = a; bestD = d; }
    }
    return best;
  }

  _updateThrown(dt, alive) {
    const W = WRANGLER.whip;
    this._thrown = this._thrown.filter(th => {
      if (!alive.has(th.rock) || th.rock === this.whip.rock) return false;
      th.t -= dt;
      if (th.t > 0) return true;
      const v = th.rock.vel;
      const s = Math.hypot(v.x, v.y) || 1;
      const next = s + (W.slowSpeed - s) * Math.min(1, dt / W.slowTime);
      v.x *= next / s;
      v.y *= next / s;
      return Math.abs(next - W.slowSpeed) > 1;
    });
  }

  // Destroyed (or crumbled): not in the field any more. A rock it spawned counts as
  // alive until it has first shown up in the field, since its 'spawnAsteroid' event
  // may not have been handled yet (e.g. a rock vented by onPhase during a hit).
  _gone(rock, alive) {
    if (alive.has(rock)) {
      rock.wranglerInField = true;
      return false;
    }
    return !rock.wranglerSpawned || rock.wranglerInField === true;
  }

  // Make `count` small rocks at the hull edge, drifting outward. They reach the
  // field through 'spawnAsteroid' events.
  _vent(count, bounds) {
    const room = Math.max(0, WRANGLER.madeRockCap - this.made.length);
    const rocks = [];
    const base = Math.random() * Math.PI * 2;
    for (let i = 0; i < Math.min(count, room); i++) {
      const a = base + (i / count) * Math.PI * 2;
      const r = this.radius + ASTEROID.sizes.small.radius + 4;
      const rock = new Asteroid(this.pos.x + Math.cos(a) * r, this.pos.y + Math.sin(a) * r, 'small');
      wrap(rock.pos, bounds.width, bounds.height);
      rock.vel = { x: Math.cos(a) * WRANGLER.ventSpeed + this.vel.x, y: Math.sin(a) * WRANGLER.ventSpeed + this.vel.y };
      Object.assign(rock, WRANGLER.madeRockLoot);
      rock.wranglerSpawned = true;
      this.made.push(rock);
      this.emit({ type: 'spawnAsteroid', rock });
      rocks.push(rock);
    }
    if (rocks.length) this.emit({ type: 'sfx', name: 'vent' });
    return rocks;
  }

  // --- hooks -------------------------------------------------------------------

  onHit() {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * this.radius * 0.7;
    this.emit({ type: 'shed', at: { x: this.pos.x + Math.cos(a) * r, y: this.pos.y + Math.sin(a) * r } });
  }

  onPhase(index) {
    this.mode = Math.min(index + 1, WRANGLER.phases.length - 1);
    this.panicking = false;
    this.emit({ type: 'loot', at: { x: this.pos.x, y: this.pos.y }, loot: WRANGLER.phaseLoot });
    if (index === 0) {
      // Stampede: vent the herd and whip it out, back to back.
      this._stampede.push(...this._vent(WRANGLER.stampede.count, this._bounds));
      this._resetWhip(); // a rock mid-swing is dropped: the stampede comes first
      this.whipCooldown = WRANGLER.stampede.delay;
    } else {
      this.whipCooldown = Math.min(this.whipCooldown, WRANGLER.phases[this.mode].cooldown);
    }
  }

  onDeath() {
    // Drop everything: the swung rock flies off, tethers snap, thrown rocks slow down,
    // and every rock it made crumbles.
    this._resetWhip();
    this.tethers = [];
    for (const { rock } of this._thrown) {
      const s = Math.hypot(rock.vel.x, rock.vel.y) || 1;
      rock.vel.x *= WRANGLER.whip.slowSpeed / s;
      rock.vel.y *= WRANGLER.whip.slowSpeed / s;
    }
    this._thrown = [];
    this._stampede = [];
    if (this.made.length) this.emit({ type: 'crumbleAsteroids', rocks: [...this.made] });
    this.made = [];
  }

  update(dt, bounds, ctx = {}) {
    this._bounds = bounds;
    if (!this._herded) this._bringHerd(bounds, ctx.target ?? null); // arrives with it, during warp-in
    super.update(dt, bounds, ctx);
  }

  // --- drawing -----------------------------------------------------------------

  draw(ctx, bounds) {
    if (!this.materialising && !this.dying) this._drawLines(ctx, bounds);
    super.draw(ctx, bounds);
  }

  // Tethers and the whip, in boss-relative coordinates so they cross the wrap edges.
  _drawLines(ctx, bounds) {
    const T = WRANGLER.tether;
    const W = WRANGLER.whip;
    const extent = this.radius + T.leash + 80;
    const tethers = this.tethers.map(({ rock, emitter }) => ({
      from: delta(this.pos, emitter.pos, bounds),
      to:   delta(this.pos, rock.pos, bounds),
    }));
    const w = this.whip;
    const hand = rotate({ x: this.radius * W.anchor, y: 0 }, this.angle);
    let tip = null;
    if (w.state !== 'idle' && w.rock) {
      const rockD = delta(this.pos, w.rock.pos, bounds);
      const k = w.state === 'reach' ? Math.min(1, w.t / w.reach) : 1;
      tip = { x: hand.x + (rockD.x - hand.x) * k, y: hand.y + (rockD.y - hand.y) * k };
    }
    const crack = this._crack ? { d: delta(this.pos, this._crack.pos, bounds), k: this._crack.t / W.crackDuration } : null;

    ctx.save();
    drawAtWrappedPositions(this.pos, extent, bounds, (x, y) => {
      // Tethers: dashed, pulsing lines.
      ctx.save();
      ctx.strokeStyle = T.color;
      ctx.globalAlpha = T.alpha * (0.75 + 0.25 * Math.sin(this._clock * T.pulseRate * Math.PI * 2));
      ctx.setLineDash(T.dash);
      ctx.lineDashOffset = -this._clock * 20;
      for (const t of tethers) {
        ctx.beginPath();
        ctx.moveTo(x + t.from.x, y + t.from.y);
        ctx.lineTo(x + t.to.x, y + t.to.y);
        ctx.stroke();
      }
      ctx.restore();

      // Whip: a rippling segmented line from the hand to the tip.
      if (tip) {
        ctx.save();
        ctx.strokeStyle = W.color;
        ctx.fillStyle = W.color;
        const dx = tip.x - hand.x, dy = tip.y - hand.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        ctx.beginPath();
        for (let i = 0; i <= W.segments; i++) {
          const s = i / W.segments;
          const off = Math.sin(s * Math.PI) * Math.sin(this._clock * W.waveRate + s * 6) * W.wave;
          const px = x + hand.x + dx * s + nx * off;
          const py = y + hand.y + dy * s + ny * off;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + hand.x, y + hand.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Crack: a star burst at the release point.
      if (crack) {
        ctx.save();
        ctx.strokeStyle = W.color;
        ctx.globalAlpha = crack.k;
        const r = W.crackRadius * (1.5 - crack.k * 0.5);
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ctx.moveTo(x + crack.d.x + Math.cos(a) * r * 0.4, y + crack.d.y + Math.sin(a) * r * 0.4);
          ctx.lineTo(x + crack.d.x + Math.cos(a) * r, y + crack.d.y + Math.sin(a) * r);
        }
        ctx.stroke();
        ctx.restore();
      }
    });
    ctx.restore();
  }

  // A stetson from above: brim, crown with a crease, and a hat band. Panic makes it shake.
  drawBody(ctx, x, y) {
    const W = WRANGLER;
    const r = this.radius;
    const shake = this.panicking ? Math.sin(this._clock * 60) * 2 : 0;
    ctx.save();
    ctx.translate(x + shake, y);
    ctx.rotate(this.angle);
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * W.brimSquash, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, r * W.bandWidth, r * W.bandWidth * W.brimSquash, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, r * W.crownWidth, r * W.crownHeight, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * W.crownWidth * 0.7, 0);
    ctx.lineTo(r * W.crownWidth * 0.7, 0);
    ctx.stroke();
    ctx.restore();
  }

  outline() {
    const n = 12;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push(rotate({ x: Math.cos(a) * this.radius, y: Math.sin(a) * this.radius * WRANGLER.brimSquash }, this.angle));
    }
    return pts.map((p, i) => [p, pts[(i + 1) % n]]);
  }
}

// Shortest toroidal offset from a to b.
function delta(a, b, bounds) {
  let dx = b.x - a.x, dy = b.y - a.y;
  if (dx >  bounds.width  / 2) dx -= bounds.width;
  else if (dx < -bounds.width  / 2) dx += bounds.width;
  if (dy >  bounds.height / 2) dy -= bounds.height;
  else if (dy < -bounds.height / 2) dy += bounds.height;
  return { x: dx, y: dy };
}

function dist(d) {
  return Math.hypot(d.x, d.y);
}

function rotate({ x, y }, a) {
  const cos = Math.cos(a), sin = Math.sin(a);
  return { x: cos * x - sin * y, y: sin * x + cos * y };
}

function angleDiff(a, b) {
  let d = a - b;
  while (d >  Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
