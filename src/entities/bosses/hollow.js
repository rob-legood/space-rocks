import { HOLLOW, ASTEROID, CANVAS } from '../../config.js';
import { Boss } from '../boss.js';
import { Asteroid } from '../asteroid.js';
import { wrap } from '../../utils/canvas.js';

// L10 boss: the mining vessel that eats rocks (see FUTURE.md / LEVELS.md).
//  - Chase: it flies at the ship with its maw shut. Shut, it is armoured all over.
//  - Charge: with the ship close in front, it opens its maw to feed on the ship and
//    speeds up a little (charge.speed). The open maw is the weak spot.
//  - Distraction: a medium/large/massive/fragile rock within distractRadius of its hull
//    pulls it off the ship (not for appetiteDelay s after a meal, nor for a rock it spat
//    in the last distractGrace s). It hunts the rock, opens up as it closes, reels it in
//    and swallows it whole (the rock leaves the field).
//  - Feeding: it grinds the rock inside with the maw open: the weak spot, hittable only
//    within mawArc of its nose. Done, it heals and spits drones. gagDamage to the maw
//    while it feeds makes it gag: it coughs the rock up as smalls and stalls, open.
//  - Fragile rocks burst inside it: burst.damage of its max hp, shards spray from the
//    maw, and it stalls for burst.jamTime.
//  - 50% (phases[0]): a warning first: maw shut, it shakes and sparks in place for
//    vent.warn s, invulnerable (time to get clear of the maw). Then it vents rocks from
//    its hold (always one fragile) in a burst of sparks, and its maw jams open for good: bent jaws spitting sparks, suction that
//    pulls in small rocks and the ship, and a belch of small/medium (now and then
//    fragile) rocks at the ship every belch.interval s while the ship is in front.
//  - Any contact kills the ship (the game's ship-vs-boss pass). Rocks pass through its hull.
//  - On death it spills mealLoot once per rock it ate.
export class Hollow extends Boss {
  constructor(x, y, opts = {}) {
    super(x, y, opts);
    this._tumble = Math.sign(this.spin) || 1; // spin direction for the death tumble
    this.spin  = 0;                           // it steers its own heading
    this.angle = Math.atan2(this.vel.y, this.vel.x);
    this.vel   = { x: Math.cos(this.angle) * HOLLOW.speed, y: Math.sin(this.angle) * HOLLOW.speed };

    this.state    = 'chase'; // 'chase' | 'hunt' | 'feed' | 'stalled' | 'venting'
    this.stateT   = 0;       // s left in a timed state
    this.prey     = null;    // the rock it is hunting
    this.meal     = null;    // { size, shape, t, total, gag, burst } the rock inside it
    this.mawOpen  = 0;       // 0 shut → 1 open
    this.charging = false;   // maw open, coming for the ship
    this.appetite = 0;       // s until a rock can distract it again
    this.jammed   = false;   // phase 2: the maw is stuck open (and sucks, and belches)
    this.belchTimer = 0;
    this.mealsEaten = 0;
    this._sparkTimer = 0;    // jammed: s until the next spark spit from a hinge
    this._grinder = 0;       // grinder rotation
    this._clock   = 0;
    this._droneCount = 0;
    this._bounds  = { width: CANVAS.width, height: CANVAS.height }; // updated every frame
  }

  get suction() { return this.jammed; }

  update(dt, bounds, ctx = {}) {
    this._bounds = bounds;
    super.update(dt, bounds, ctx);
  }

  // --- behaviour -------------------------------------------------------------

  think(dt, bounds, { target = null, asteroids = [], drones = [] } = {}) {
    const H = HOLLOW;
    this._clock += dt;
    this._droneCount = drones.length;
    this.appetite = Math.max(0, this.appetite - dt);
    if (this.prey && (this.prey.dying || !asteroids.includes(this.prey))) this.prey = null;
    this.charging = false;

    switch (this.state) {
      case 'chase': {
        const food = this.appetite <= 0 ? this._nearestFood(asteroids, bounds) : null;
        if (food) {
          this.prey  = food;
          this.state = 'hunt';
        } else {
          this.charging = !!target && this._canCharge(target, bounds);
          this._steer(dt, bounds, target?.pos ?? null, this.charging ? H.charge.speed : H.speed, H.turnRate);
        }
        break;
      }
      case 'hunt': {
        const rock = this.prey;
        if (!rock || this._edgeDistance(rock, bounds) > H.distractRadius * 2) {
          this.prey  = null;
          this.state = 'chase';
          break;
        }
        this._steer(dt, bounds, rock.pos, H.huntSpeed, H.turnRate);
        if (this.mawOpen > H.reelOpen) this._reel(rock, dt, bounds);
        if (this._inMouth(rock, bounds)) this._swallow(rock);
        break;
      }
      case 'feed': {
        this._stall(dt, bounds, target);
        const m = this.meal;
        m.t -= dt;
        if (m.t <= 0) {
          if (m.burst) this._burst(bounds);
          else this._digest(bounds);
        }
        break;
      }
      case 'stalled':
        this._stall(dt, bounds, target);
        this.stateT -= dt;
        if (this.stateT <= 0) this.state = 'chase';
        break;
      case 'venting': {
        // The 50% warning: shaking and sparking in place, then the hold blows.
        const V = HOLLOW.vent;
        this._stall(dt, bounds, null);
        this._sparkTimer -= dt;
        if (this._sparkTimer <= 0) {
          this._sparkTimer = V.warnSparkInterval;
          const a = Math.random() * Math.PI * 2;
          const at = this._local(Math.cos(a) * 0.8, Math.sin(a) * 0.7, bounds);
          this.emit({ type: 'sparks', at, count: V.warnSparks, angle: this.angle + a, spread: V.warnSparkSpread, color: HOLLOW.sparkColor });
        }
        this.stateT -= dt;
        if (this.stateT <= 0) this._vent(bounds);
        break;
      }
    }

    // The jaws: jammed open in phase 2; otherwise shut while chasing (open while it
    // charges), opening as it nears its prey, and open while it feeds or stalls.
    let want = 1;
    if (this.jammed) want = 1;
    else if (this.state === 'venting') want = 0;
    else if (this.state === 'chase') want = this.charging ? 1 : 0;
    else if (this.state === 'hunt') want = this._edgeDistance(this.prey, bounds) < H.openDistance ? 1 : 0;
    const step = H.mawOpenRate * dt;
    this.mawOpen = Math.max(0, Math.min(1, this.mawOpen + Math.max(-step, Math.min(step, want - this.mawOpen))));
    this._grinder += (this.mawOpen > 0.05 ? H.grindSpin : H.idleSpin) * dt;

    if (this.jammed) {
      this._suck(dt, bounds, target, asteroids);
      this._updateJam(dt, bounds, target);
    }
  }

  // Phase 2: the bent jaws spit sparks now and then, and it belches rocks at the ship.
  _updateJam(dt, bounds, target) {
    const J = HOLLOW.jam;
    this._sparkTimer -= dt;
    if (this._sparkTimer <= 0) {
      this._sparkTimer = J.sparkInterval[0] + Math.random() * (J.sparkInterval[1] - J.sparkInterval[0]);
      const s = Math.random() < 0.5 ? -1 : 1;
      const hinge = this._local(0.45, -0.8 * s, bounds);
      this.emit({ type: 'sparks', at: hinge, count: J.sparks, angle: this.angle - s * Math.PI / 2, spread: Math.PI, color: HOLLOW.sparkColor });
    }
    const B = HOLLOW.belch;
    this.belchTimer -= dt;
    if (this.belchTimer > 0 || this.state === 'feed' || !target) return;
    if (!this._inFront(target.pos, B.arc, bounds)) return;
    this._belch(target, bounds);
    this.belchTimer = B.interval + (Math.random() * 2 - 1) * B.jitter;
  }

  // One rock out of the maw, aimed at the ship, in a spray of sparks.
  _belch(target, bounds) {
    const B = HOLLOW.belch;
    const at = this.mouth(bounds);
    const d = delta(at, target.pos, bounds);
    const a = Math.atan2(d.y, d.x);
    const rock = new Asteroid(at.x, at.y, pickWeighted(B.sizes));
    rock.vel = { x: Math.cos(a) * B.speed, y: Math.sin(a) * B.speed };
    rock.hollowSpatAt = this._clock;
    this.emit({ type: 'spawnAsteroid', rock });
    this.emit({ type: 'sparks', at, count: B.sparks, angle: a, spread: B.sparkSpread, color: HOLLOW.sparkColor });
    this.emit({ type: 'sfx', name: 'belch' });
  }

  // A boss-local point (× radius) in world space.
  _local(x, y, bounds) {
    const p = rotate({ x: x * this.radius, y: y * this.radius }, this.angle);
    const w = { x: this.pos.x + p.x, y: this.pos.y + p.y };
    wrap(w, bounds.width, bounds.height);
    return w;
  }

  // Turn toward `aim` (or keep the heading) and fly that way at `speed`.
  _steer(dt, bounds, aim, speed, turnRate) {
    if (aim) this._turnToward(aim, bounds, turnRate * dt);
    const k = Math.min(1, HOLLOW.steer * dt);
    this.vel.x += (Math.cos(this.angle) * speed - this.vel.x) * k;
    this.vel.y += (Math.sin(this.angle) * speed - this.vel.y) * k;
  }

  // Feeding or stalled: it drifts to a halt, slowly turning its maw toward the ship.
  _stall(dt, bounds, target, turnRate = HOLLOW.stallTurnRate) {
    const keep = Math.pow(HOLLOW.stallDrag, dt);
    this.vel.x *= keep;
    this.vel.y *= keep;
    if (target) this._turnToward(target.pos, bounds, turnRate * dt);
  }

  _stallFor(s) {
    this.state  = 'stalled';
    this.stateT = s;
  }

  _turnToward(pos, bounds, maxTurn) {
    const d = delta(this.pos, pos, bounds);
    const diff = angleDiff(Math.atan2(d.y, d.x), this.angle);
    this.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
  }

  _edible(a) {
    if (a.dying || !HOLLOW.distractSizes.includes(a.size)) return false;
    return a.hollowSpatAt === undefined || this._clock - a.hollowSpatAt >= HOLLOW.distractGrace;
  }

  // The nearest rock it would break off for, within distractRadius of its hull.
  _nearestFood(asteroids, bounds) {
    let best = null, bestD = HOLLOW.distractRadius;
    for (const a of asteroids) {
      if (!this._edible(a)) continue;
      const d = this._edgeDistance(a, bounds);
      if (d < bestD) { best = a; bestD = d; }
    }
    return best;
  }

  // px from its hull to the edge of `o`.
  _edgeDistance(o, bounds) {
    return dist(delta(this.pos, o.pos, bounds)) - this.radius - o.radius;
  }

  // The mouth point, in world space.
  mouth(bounds = this._bounds) {
    const r = this.radius * HOLLOW.mawOffset;
    const p = { x: this.pos.x + Math.cos(this.angle) * r, y: this.pos.y + Math.sin(this.angle) * r };
    wrap(p, bounds.width, bounds.height);
    return p;
  }

  _inMouth(rock, bounds) {
    return dist(delta(this.mouth(bounds), rock.pos, bounds)) < this.radius * HOLLOW.swallowReach + rock.radius * 0.5;
  }

  // Is `pos` within the full-width `arc` in front of it?
  _inFront(pos, arc, bounds) {
    const d = delta(this.pos, pos, bounds);
    return Math.abs(angleDiff(Math.atan2(d.y, d.x), this.angle)) <= arc / 2;
  }

  _canCharge(target, bounds) {
    return this._edgeDistance(target, bounds) < HOLLOW.charge.range && this._inFront(target.pos, HOLLOW.charge.arc, bounds);
  }

  // Draw the hunted rock into the open maw (damping its sideways drift).
  _reel(rock, dt, bounds) {
    if (this._edgeDistance(rock, bounds) > HOLLOW.openDistance) return;
    const d = delta(rock.pos, this.mouth(bounds), bounds);
    const len = dist(d) || 1;
    const keep = Math.pow(HOLLOW.reelDrag, dt);
    rock.vel.x = rock.vel.x * keep + (d.x / len) * HOLLOW.reelAccel * dt;
    rock.vel.y = rock.vel.y * keep + (d.y / len) * HOLLOW.reelAccel * dt;
  }

  _swallow(rock) {
    const H = HOLLOW;
    this.emit({ type: 'crumbleAsteroids', rocks: [rock], quiet: true });
    this.emit({ type: 'sfx', name: 'chomp' });
    this.prey = null;
    const base = { size: rock.size, shape: rock.shape, gag: 0 };
    if (rock.size === 'fragile') {
      this.meal = { ...base, t: H.burst.delay, total: H.burst.delay, burst: true };
    } else {
      const m = H.meals[rock.size] ?? H.meals.large;
      this.meal = { ...base, t: m.grind, total: m.grind, burst: false };
      this.emit({ type: 'sfx', name: 'grind', args: [m.grind] });
    }
    this.state = 'feed';
  }

  // Done grinding: heal and spit drones.
  _digest(bounds) {
    const m = HOLLOW.meals[this.meal.size] ?? HOLLOW.meals.large;
    this.hp = Math.min(this.maxHp, this.hp + m.heal);
    const room = Math.max(0, HOLLOW.droneCap - this._droneCount);
    const n = Math.min(m.drones, room);
    const at = this.mouth(bounds);
    for (let i = 0; i < n; i++) this.emit({ type: 'spawnHostile', kind: 'drone', at: { ...at }, entry: HOLLOW.drone });
    this._droneCount += n;
    if (n) this.emit({ type: 'sfx', name: 'vent' });
    this.mealsEaten++;
    this.meal = null;
    this.state = 'chase';
    this.appetite = HOLLOW.appetiteDelay;
  }

  // A fragile rock bursts inside it.
  _burst(bounds) {
    const B = HOLLOW.burst;
    this.meal = null;
    this.mealsEaten++;
    this._stallFor(B.jamTime);
    this.appetite = B.jamTime + HOLLOW.appetiteDelay;
    this.emit({ type: 'blast', at: this.mouth(bounds), radius: this.radius * B.blastScale });
    this.emit({ type: 'taunt', text: B.taunt });
    this.emit({ type: 'sfx', name: 'burst' });
    this._spit('small', B.shards, B.shardSpeed, B.shardSpread, bounds);
    this.hit(Math.ceil(this.maxHp * B.damage), { force: true });
  }

  // Too much damage to the maw while it feeds: it coughs the rock up as smalls.
  _gag() {
    const m = HOLLOW.meals[this.meal.size] ?? HOLLOW.meals.large;
    this.meal = null;
    this._stallFor(HOLLOW.gagStall);
    this.appetite = HOLLOW.gagStall + HOLLOW.appetiteDelay;
    this._spit('small', m.spit, HOLLOW.spitSpeed, HOLLOW.spitSpread, this._bounds);
    this.emit({ type: 'sfx', name: 'vent' });
  }

  // Rocks out of the maw, fanned across `spread` around its heading. The suction leaves
  // them alone for a moment so it doesn't swallow them straight back.
  _spit(size, count, speed, spread, bounds) {
    const at = this.mouth(bounds);
    const rocks = [];
    for (let i = 0; i < count; i++) {
      const a = this.angle + (count > 1 ? (i / (count - 1) - 0.5) * spread : 0) + (Math.random() - 0.5) * HOLLOW.spitJitter;
      const rock = new Asteroid(at.x, at.y, size);
      rock.vel = { x: Math.cos(a) * speed + this.vel.x, y: Math.sin(a) * speed + this.vel.y };
      rock.hollowSpatAt = this._clock;
      rocks.push(rock);
      this.emit({ type: 'spawnAsteroid', rock });
    }
    return rocks;
  }

  // Phase 2: the open maw pulls small rocks (swallowing them) and the ship.
  _suck(dt, bounds, target, asteroids) {
    const S = HOLLOW.suction;
    const mouth = this.mouth(bounds);
    const reach = this.radius * HOLLOW.swallowReach;
    const gulped = [];
    for (const a of asteroids) {
      if (!S.sizes.includes(a.size) || a.dying) continue;
      if (a.hollowSpatAt !== undefined && this._clock - a.hollowSpatAt < S.spatGrace) continue;
      const d = delta(a.pos, mouth, bounds);
      const len = dist(d);
      if (len < reach) { gulped.push(a); continue; }
      if (len > S.range || !this._inFront(a.pos, S.arc, bounds)) continue;
      const f = S.rockAccel * (0.3 + 0.7 * (1 - len / S.range)) * dt;
      a.vel.x += (d.x / len) * f;
      a.vel.y += (d.y / len) * f;
    }
    if (gulped.length) {
      this.emit({ type: 'crumbleAsteroids', rocks: gulped, quiet: true });
      this.emit({ type: 'sfx', name: 'gulp' });
    }
    if (target && this._inFront(target.pos, S.arc, bounds)) {
      const d = delta(target.pos, mouth, bounds);
      const len = dist(d);
      if (len > 0 && len < S.range) {
        const f = S.shipAccel * (1 - len / S.range) * dt;
        target.vel.x += (d.x / len) * f;
        target.vel.y += (d.y / len) * f;
      }
    }
  }

  // --- hooks -------------------------------------------------------------------

  // Shut, it's armoured all over; open, only the maw (its front) can be hurt.
  armoured(at) {
    if (this.state === 'venting' || this.mawOpen < HOLLOW.vulnerableAt) return true;
    return at ? !this._inFront(at, HOLLOW.mawArc, this._bounds) : false;
  }

  onHit(damage) {
    if (this.state === 'feed' && this.meal && !this.meal.burst) {
      this.meal.gag += damage;
      if (this.meal.gag >= HOLLOW.gagDamage) this._gag();
    }
  }

  // 50%: vent the hold out of the maw (always one fragile rock), then suction from now on.
  // 50%: the warning (maw shut, shaking and sparking, invulnerable), then the vent.
  onPhase(index) {
    if (index !== 0) return;
    const V = HOLLOW.vent;
    this.meal   = null;
    this.prey   = null;
    this.state  = 'venting';
    this.stateT = V.warn;
    this._sparkTimer = 0;
    this.emit({ type: 'sfx', name: 'sparks', args: [V.warn] });
  }

  // The hold blows: rocks out of the maw (always one fragile) in a burst of sparks, and
  // the maw jams open for good.
  _vent(bounds) {
    const V = HOLLOW.vent;
    this.jammed = true;
    this.belchTimer = V.stall + HOLLOW.belch.firstDelay;
    this._stallFor(V.stall);
    this.appetite = Math.max(this.appetite, V.stall + HOLLOW.appetiteDelay * 2);
    const n = V.sizes.length;
    const at = this.mouth(bounds);
    for (let i = 0; i < n; i++) {
      const a = this.angle + (n > 1 ? (i / (n - 1) - 0.5) * V.spread : 0);
      const rock = new Asteroid(at.x, at.y, V.sizes[i]);
      rock.vel = { x: Math.cos(a) * V.speed, y: Math.sin(a) * V.speed };
      rock.hollowSpatAt = this._clock;
      this.emit({ type: 'spawnAsteroid', rock });
    }
    this.emit({ type: 'sparks', at, count: V.sparks, angle: this.angle, spread: V.sparkSpread, color: HOLLOW.sparkColor });
    this.emit({ type: 'sfx', name: 'shellBreak' });
    this.emit({ type: 'sfx', name: 'vent' });
  }

  // The hull splits and spills what it ate: one loot burst per meal.
  onDeath() {
    this.spin  = this._tumble; // only its sign matters while dying
    this.meal  = null;
    this.prey  = null;
    for (let i = 0; i < this.mealsEaten; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * this.radius * HOLLOW.mealLootSpread;
      this.emit({ type: 'loot', at: { x: this.pos.x + Math.cos(a) * r, y: this.pos.y + Math.sin(a) * r }, loot: HOLLOW.mealLoot });
    }
  }

  // --- drawing -----------------------------------------------------------------

  // A blocky mining hull, nose at +x: an open-fronted throat holding a toothed grinder,
  // two armoured jaws hinged at its front corners, a bridge and exhaust stacks.
  // Stroke colour is set (hull colour, or the hit flash).
  drawBody(ctx, x, y) {
    const H = HOLLOW;
    const r = this.radius;
    const k = this.mawOpen;
    let jx = 0, jy = 0;
    if (this.state === 'venting' && !this.dying) {
      const s = H.vent.shake * (0.4 + 0.6 * (1 - this.stateT / H.vent.warn));
      jx = (Math.random() * 2 - 1) * s;
      jy = (Math.random() * 2 - 1) * s;
    }
    ctx.save();
    ctx.translate(x + jx, y + jy);
    ctx.rotate(this.angle);
    ctx.scale(r, r);
    ctx.lineWidth = 1 / r;

    // Hull: open at the throat (x = 0.45, |y| < 0.45).
    path(ctx, HULL, false);
    line(ctx, 0.45, -0.8, 0.45, -0.45);
    line(ctx, 0.45, 0.8, 0.45, 0.45);
    // Bridge and exhaust stacks.
    path(ctx, [[-0.4, -0.22], [-0.1, -0.22], [-0.1, 0.22], [-0.4, 0.22]], true);
    for (const s of [-1, 1]) path(ctx, [[-0.9, s * 0.42], [-1.02, s * 0.42], [-1.02, s * 0.2], [-0.9, s * 0.2]], false);
    // Hazard stripes along the flanks.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const x0 = -0.62 + i * 0.22;
        line(ctx, x0, s * 0.8, x0 + 0.12, s * 0.62);
      }
      line(ctx, -0.7, s * 0.62, 0.3, s * 0.62);
    }

    // The rock inside it: shrinking as it's ground down, shaking.
    if (this.meal) {
      const m = this.meal;
      const left = m.burst ? 1 : Math.max(0.15, m.t / m.total);
      ctx.save();
      ctx.translate(0.12 + (Math.random() - 0.5) * 0.03, (Math.random() - 0.5) * 0.03);
      ctx.rotate(this._clock * 2);
      const sc = left * H.mealScale / rockShapeRadius(m.shape);
      ctx.scale(sc, sc);
      ctx.lineWidth = 1 / (r * sc);
      if (m.burst) ctx.strokeStyle = ASTEROID.sizes.fragile.color;
      path(ctx, m.shape.map(p => [p.x, p.y]), true);
      ctx.restore();
    }

    // Grinder: teeth ringing the throat, spinning; a glowing core while it can be hurt.
    ctx.save();
    ctx.translate(H.grinderX, 0);
    ctx.strokeStyle = H.teethColor;
    ctx.globalAlpha = 0.3 + 0.7 * k;
    const g = H.grinderRadius;
    ctx.beginPath();
    for (let i = 0; i < H.teeth; i++) {
      const a = this._grinder + (i / H.teeth) * Math.PI * 2;
      const w = Math.PI / H.teeth;
      ctx.moveTo(Math.cos(a - w) * g * 0.7, Math.sin(a - w) * g * 0.7);
      ctx.lineTo(Math.cos(a) * g, Math.sin(a) * g);
      ctx.lineTo(Math.cos(a + w) * g * 0.7, Math.sin(a + w) * g * 0.7);
    }
    ctx.stroke();
    if (k >= H.vulnerableAt && !this.dying) {
      ctx.strokeStyle = H.mawColor;
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(this._clock * 10);
      ctx.beginPath();
      ctx.arc(0, 0, g * 0.45, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Jaws: hinged at the hull's front corners, swinging out as the maw opens.
    // Jammed (phase 2), they hang open at bent, uneven angles.
    for (const s of [-1, 1]) {
      const open = this.jammed ? H.jam.jawAngles[s < 0 ? 0 : 1] : H.jawOpenAngle * k;
      const pts = JAW.map(([px, py]) => rotateAbout([px, py * s], [0.45, -0.8 * s], -s * open));
      path(ctx, pts, true);
      // Teeth along the jaw's inner edge.
      const a = pts[3], b = pts[2];
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const px = a[0] + (b[0] - a[0]) * t, py = a[1] + (b[1] - a[1]) * t;
        const off = i % 2 ? 0.06 * s : 0;
        if (i === 0) ctx.moveTo(px, py + off); else ctx.lineTo(px, py + off);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  outline() {
    const r = this.radius;
    const pts = [...HULL, [1.0, -0.05], [1.0, 0.05]].map(([px, py]) => rotate({ x: px * r, y: py * r }, this.angle));
    return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
  }
}

// Hull outline (× radius, nose at +x), from the top front corner round the back.
const HULL = [[0.45, -0.8], [-0.55, -0.8], [-0.9, -0.5], [-0.9, 0.5], [-0.55, 0.8], [0.45, 0.8]];
// The upper jaw, closed (the lower one mirrors it): hinge, outer edge, tip, inner edge.
const JAW = [[0.45, -0.8], [0.85, -0.55], [1.0, -0.06], [0.5, -0.06], [0.45, -0.45]];

function rockShapeRadius(shape) {
  return Math.max(...shape.map(p => Math.hypot(p.x, p.y))) || 1;
}

function path(ctx, pts, close) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (close) ctx.closePath();
  ctx.stroke();
}

function line(ctx, x0, y0, x1, y1) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function rotateAbout([x, y], [cx, cy], a) {
  const cos = Math.cos(a), sin = Math.sin(a);
  const dx = x - cx, dy = y - cy;
  return [cx + cos * dx - sin * dy, cy + sin * dx + cos * dy];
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

// A key of `weights` ({ key: weight }), chosen at random in proportion.
function pickWeighted(weights) {
  const entries = Object.entries(weights);
  let r = Math.random() * entries.reduce((sum, [, w]) => sum + w, 0);
  for (const [key, w] of entries) {
    r -= w;
    if (r <= 0) return key;
  }
  return entries[entries.length - 1][0];
}
