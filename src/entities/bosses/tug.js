import { TUG, BOSS, CANVAS } from '../../config.js';
import { Boss, BossPart } from '../boss.js';
import { Asteroid } from '../asteroid.js';
import { wrap, drawAtWrappedPositions } from '../../utils/canvas.js';
import { wrappedDelta as delta } from '../../utils/collision.js';

// L15 boss: a gravity structure (see FUTURE.md / LEVELS.md). No guns: it fights with forces.
//  - The field breathes: PULL → VENT → PUSH → VENT (TUG.cycle). PULL draws the ship, free
//    rocks and player bullets toward the core; PUSH shoves them away.
//  - The ring: rocks that reach the ring on PULL are caught and orbit it, blocking shots.
//    PUSH throws the whole ring outward; the next PULL catches them again.
//  - The tow: once it has warped in it harpoons the nearest black hole, reels the cable in
//    and drags the hole behind it. It is immune to the hole (the hole only pulls the ship).
//  - Radiator fins (BossParts with protects) armour the core: 4 at first.
//  - 66% (phases[0]): the cable snaps and the hole drifts free (drawn in on PULL, shoved
//    on PUSH, kept clear of the core). 3 fresh fins, and the cycle speeds up.
//  - 33% (phases[1]): runaway. The fins blow off, the field sticks on PULL and grows.
//  - Trawling: with fewer than trawl.floor rocks on the field it hauls a new one in from
//    the edge, up to trawl.budget per fight, so the ring never runs dry.
//  - Death: the field collapses: every ring rock and the freed hole fall into the core.
//  - The music is a shanty as long as the cycle (music.js, tugSteps): _keepTime holds
//    the two together, so PUSH lands on the "HO!".
//  - Any contact with the hull or a fin kills the ship (the game's ship-vs-boss pass).
export class Tug extends Boss {
  constructor(x, y, opts = {}) {
    super(x, y, opts);
    this.spin = (Math.random() < 0.5 ? -1 : 1) * TUG.spin;
    const heading = Math.atan2(this.vel.y, this.vel.x);
    this.vel  = { x: Math.cos(heading) * TUG.speed, y: Math.sin(heading) * TUG.speed };

    this.mode   = 'pull'; // 'pull' | 'vent' | 'push' | 'vent2'
    this.modeT  = TUG.cycle.pull;
    this.overclocked = false; // after 66%
    this.runaway     = false; // after 33%
    this.fieldRadius = TUG.field.radius;
    this.shipPull    = TUG.field.shipPull;

    this.ring     = new Set(); // asteroids in orbit
    this.hole     = null;      // the black hole it tows (then freed)
    this.towing   = false;
    this.cableLen = 0;
    this._hooked  = false;     // has it looked for a hole yet

    this.trawlLeft  = TUG.trawl.budget;
    this.trawlTimer = TUG.trawl.interval;
    this.trawled    = [];      // { rock, t }: rocks on the tractor beam

    this._imploding = [];      // dying: rocks falling into the core
    this._clock  = 0;
    this._scroll = 0;          // px the field rings have scrolled
    this._warned = false;      // the warning tick has played this VENT
    this._target = null;       // the ship, for the PUSH kick
    this._dust   = [];         // { a, r } motes, relative to the core
    for (let i = 0; i < TUG.dust.count; i++) {
      this._dust.push({ a: Math.random() * Math.PI * 2, r: this.radius + Math.random() * (TUG.field.radius - this.radius) });
    }
    this._bounds = { width: CANVAS.width, height: CANVAS.height };
    this._addFins(TUG.fins.counts[0]);
  }

  get ringRadius() { return this.radius * TUG.ring.radius; }
  // +1 toward the core, -1 away, 0 while it vents.
  get fieldSign()  { return this.mode === 'pull' ? 1 : this.mode === 'push' ? -1 : 0; }
  // In the last warn.time s of a VENT: what comes next ('push' | 'pull'), else null.
  get warning() {
    if (this.runaway || this.dying || (this.mode !== 'vent' && this.mode !== 'vent2')) return null;
    if (this.modeT > TUG.warn.time) return null;
    return this.mode === 'vent' ? 'push' : 'pull';
  }

  update(dt, bounds, ctx = {}) {
    this._bounds = bounds;
    this._clock += dt;
    super.update(dt, bounds, ctx);
    if (this.dying) this._implode(dt, bounds, ctx.asteroids ?? []);
  }

  // --- behaviour -------------------------------------------------------------

  think(dt, bounds, { target = null, asteroids = [], bullets = [], blackholes = [], music = null } = {}) {
    const F = TUG.field;
    if (this.music === BOSS.roster.tug.music) this.playTrack('bossTugHaul'); // arrived: the first heave
    this._target = target;
    for (const a of this.ring) if (a.dying || !asteroids.includes(a)) this.ring.delete(a);
    if (!this._hooked) this._hook(blackholes);
    if (this.hole && !blackholes.includes(this.hole)) { this.hole = null; this.towing = false; }

    if (this.runaway) {
      const R = TUG.runaway;
      this.mode = 'pull';
      this.shipPull    = Math.min(R.shipPullMax, this.shipPull + R.ramp * dt);
      this.fieldRadius = Math.min(R.radiusMax, this.fieldRadius + R.radiusRamp * dt);
      const grown = (this.shipPull - F.shipPull) / (R.shipPullMax - F.shipPull);
      if (grown >= R.layers[1]) this.playTrack('bossTugRunaway2');
      else if (grown >= R.layers[0]) this.playTrack('bossTugRunaway1');
    } else {
      this.modeT -= this._keepTime(dt, music?.(this.music) ?? null);
      if (this.modeT <= 0) this._nextMode();
      if (this.warning && !this._warned) {
        this._warned = true;
        this.emit({ type: 'sfx', name: 'gravityWarn', args: [this.warning === 'push'] });
      }
    }

    // A slow crawl toward the ship.
    if (target) {
      const d = delta(this.pos, target.pos, bounds);
      const len = dist(d) || 1;
      const k = Math.min(1, TUG.steer * dt);
      this.vel.x += ((d.x / len) * TUG.speed - this.vel.x) * k;
      this.vel.y += ((d.y / len) * TUG.speed - this.vel.y) * k;
    }

    const sign = this.fieldSign;
    this._scroll += sign * TUG.fieldScroll * dt;
    if (sign) {
      if (target) this._force(target, sign > 0 ? this.shipPull : -F.shipPush, dt, bounds);
      for (const b of bullets) if (!b.dead) this._force(b, sign * F.bulletBend, dt, bounds);
    }
    this._updateRocks(dt, bounds, asteroids, sign);
    this._updateHole(dt, bounds, sign);
    this._updateTrawl(dt, bounds, asteroids, target);
    this._updateDust(dt, sign);
  }

  // s into the cycle, and how long the whole cycle is.
  _cycle() {
    const C = TUG.cycle;
    const k = this.overclocked ? TUG.overclock : 1;
    const ends = { pull: C.pull, vent: C.pull + C.vent, push: C.pull + C.vent + C.push, vent2: C.pull + C.vent * 2 + C.push };
    return { at: ends[this.mode] * k - this.modeT, length: ends.vent2 * k };
  }

  // How far the cycle moves on this frame: dt, hurried or dragged a little to stay with
  // the shanty. Too far apart (the game was paused, say), and the music jumps instead.
  _keepTime(dt, clock) {
    if (!clock) return dt;
    const { at, length } = this._cycle();
    const off = clock.time - at;
    const behind = off - Math.round(off / length) * length;
    if (Math.abs(behind) > TUG.sync.jump) { clock.seek(clock.time - behind); return dt; }
    const most = TUG.sync.catchUp * dt;
    return dt + Math.max(-most, Math.min(most, behind));
  }

  // Motes stream in on PULL (reappearing at the field's edge) and out on PUSH
  // (reappearing near the ring); while it vents they drift.
  _updateDust(dt, sign) {
    const D = TUG.dust;
    const inner = this.ringRadius * D.inner;
    const outer = this.fieldRadius;
    const speed = sign > 0 ? -D.pullSpeed : sign < 0 ? D.pushSpeed : D.ventSpeed;
    const swirl = D.swirl * (Math.sign(this.spin) || 1);
    for (const m of this._dust) {
      m.r += speed * dt;
      m.a += swirl * dt;
      if (m.r < inner) { m.r = outer * (0.8 + Math.random() * 0.2); m.a = Math.random() * Math.PI * 2; }
      if (m.r > outer) { m.r = inner + Math.random() * (outer - inner) * (sign < 0 ? 0.25 : 1); m.a = Math.random() * Math.PI * 2; }
    }
  }

  _nextMode() {
    const C = TUG.cycle;
    const k = this.overclocked ? TUG.overclock : 1;
    switch (this.mode) {
      case 'pull':  this.mode = 'vent';  this.modeT = C.vent * k; break;
      case 'vent':  this.mode = 'push';  this.modeT = C.push * k; this._throwRing(); this._kick(); break;
      case 'push':  this.mode = 'vent2'; this.modeT = C.vent * k; break;
      default:
        this.mode = 'pull'; this.modeT = C.pull * k;
        this.emit({ type: 'sfx', name: 'gravityPull' });
    }
    this._warned = false;
    if (this.mode === 'vent' || this.mode === 'vent2') {
      this.emit({ type: 'sparks', at: { ...this.pos }, count: TUG.ventSparks, color: TUG.ventColor });
    }
  }

  // Field strength at `len` px from the core: 1 out to the plateau, easing to 0 at the edge.
  _falloff(len) {
    const R = this.fieldRadius;
    const p = R * TUG.field.plateau;
    if (len <= p) return 1;
    if (len >= R) return 0;
    const t = 1 - (len - p) / (R - p);
    return t * t * (3 - 2 * t);
  }

  // Accelerate `obj` toward the core (accel > 0) or away, by the field's falloff.
  _force(obj, accel, dt, bounds) {
    const d = delta(obj.pos, this.pos, bounds);
    const len = dist(d);
    if (len < 1 || len > this.fieldRadius) return;
    const f = accel * this._falloff(len) * dt;
    obj.vel.x += (d.x / len) * f;
    obj.vel.y += (d.y / len) * f;
  }

  // PUSH starts: a one-off shove on the ship, so it lands as a blow, not a breeze.
  _kick() {
    const t = this._target;
    if (!t) return;
    const d = delta(this.pos, t.pos, this._bounds);
    const len = dist(d);
    if (len < 1) return;
    const k = TUG.field.pushKick * this._falloff(len);
    t.vel.x += (d.x / len) * k;
    t.vel.y += (d.y / len) * k;
  }

  // Ring rocks orbit; free rocks feel the field, and are caught at the ring on PULL.
  _updateRocks(dt, bounds, asteroids, sign) {
    const G = TUG.ring;
    const R = this.ringRadius;
    const spin = (this.runaway ? TUG.runaway.ringSpin : G.spin) * (Math.sign(this.spin) || 1);
    const blend = Math.min(1, G.grip * dt);
    for (const a of asteroids) {
      if (a.dying) continue;
      if (this.ring.has(a)) {
        const d = delta(this.pos, a.pos, bounds); // core → rock
        const r = dist(d) || 1;
        const ux = d.x / r, uy = d.y / r;
        const radial = Math.max(-G.holdMax, Math.min(G.holdMax, (R - r) * G.hold));
        const wx = this.vel.x - uy * spin * R + ux * radial;
        const wy = this.vel.y + ux * spin * R + uy * radial;
        a.vel.x += (wx - a.vel.x) * blend;
        a.vel.y += (wy - a.vel.y) * blend;
        continue;
      }
      if (!sign || !G.sizes.includes(a.size)) continue;
      const len = dist(delta(a.pos, this.pos, bounds));
      const room = this.ring.size < G.max;
      if (sign > 0 && room && len < R + G.capture) { this.ring.add(a); continue; }
      if (sign > 0 && !room) continue;
      this._force(a, sign > 0 ? TUG.field.rockPull : -TUG.field.rockPush, dt, bounds);
      const s = Math.hypot(a.vel.x, a.vel.y);
      if (s > TUG.field.rockMaxSpeed) {
        a.vel.x *= TUG.field.rockMaxSpeed / s;
        a.vel.y *= TUG.field.rockMaxSpeed / s;
      }
    }
  }

  // PUSH: the whole ring flies outward.
  _throwRing() {
    const G = TUG.ring;
    const R = this.ringRadius;
    const dir = Math.sign(this.spin) || 1;
    for (const a of this.ring) {
      const d = delta(this.pos, a.pos, this._bounds);
      const r = dist(d) || 1;
      const ux = d.x / r, uy = d.y / r;
      const t = G.spin * R * G.throwTangential * dir;
      a.vel.x = this.vel.x + ux * G.throwSpeed - uy * t;
      a.vel.y = this.vel.y + uy * G.throwSpeed + ux * t;
    }
    this.ring.clear();
    this.emit({ type: 'sfx', name: 'gravityPush' });
  }

  // Harpoon the nearest black hole no other Tug has.
  _hook(blackholes) {
    this._hooked = true;
    let best = null, bestD = Infinity;
    for (const h of blackholes) {
      if (h.tuggedBy) continue;
      const d = dist(delta(this.pos, h.pos, this._bounds));
      if (d < bestD) { best = h; bestD = d; }
    }
    if (!best) return;
    best.tuggedBy = this;
    this.hole     = best;
    this.towing   = true;
    this.cableLen = bestD;
    this.emit({ type: 'sfx', name: 'lasso' });
  }

  _updateHole(dt, bounds, sign) {
    const h = this.hole;
    if (!h) return;
    const H = TUG.hole;
    const d = delta(h.pos, this.pos, bounds); // hole → tug
    const len = dist(d) || 1;
    const ux = d.x / len, uy = d.y / len;
    const minD = this.radius * H.minDist;
    let ax = 0, ay = 0, keep, maxSpeed = H.maxSpeed;
    if (len < minD) { ax -= ux * H.keepOut; ay -= uy * H.keepOut; }
    if (this.towing) {
      const T = TUG.tow;
      this.cableLen = Math.max(T.length, this.cableLen - T.reelSpeed * dt);
      if (len > this.cableLen) {
        const pull = T.stiffness * (len - this.cableLen);
        ax += ux * pull;
        ay += uy * pull;
      }
      keep = T.drag;
      maxSpeed = Infinity;
    } else {
      if (sign > 0 && len >= minD) { ax += ux * H.pullAccel; ay += uy * H.pullAccel; }
      if (sign < 0 && len < this.fieldRadius) {
        const f = H.pushAccel * this._falloff(len);
        ax -= ux * f;
        ay -= uy * f;
      }
      keep = H.drag;
    }
    h.vel.x = (h.vel.x + ax * dt) * Math.pow(keep, dt);
    h.vel.y = (h.vel.y + ay * dt) * Math.pow(keep, dt);
    const s = Math.hypot(h.vel.x, h.vel.y);
    if (s > maxSpeed) { h.vel.x *= maxSpeed / s; h.vel.y *= maxSpeed / s; }
    h.pos.x += h.vel.x * dt;
    h.pos.y += h.vel.y * dt;
    wrap(h.pos, bounds);
  }

  // Fewer than trawl.floor rocks left: haul one in from the edge of the field.
  _updateTrawl(dt, bounds, asteroids, target) {
    const T = TUG.trawl;
    this.trawled = this.trawled.filter(t => (t.t -= dt) > 0 && !this.ring.has(t.rock) && asteroids.includes(t.rock));
    if (this.trawlLeft <= 0) return;
    this.trawlTimer = Math.max(0, this.trawlTimer - dt);
    if (this.trawlTimer > 0) return;
    const count = asteroids.filter(a => !a.dying && a.size !== 'tiny').length;
    if (count >= T.floor) return;

    let at = null;
    for (let i = 0; i < 12 && !at; i++) {
      const p = edgePoint(bounds);
      if (!target || dist(delta(p, target.pos, bounds)) >= T.minShipDist) at = p;
    }
    at ??= edgePoint(bounds);
    const rock = new Asteroid(at.x, at.y, pickWeighted(T.sizes));
    const d = delta(at, this.pos, bounds);
    const len = dist(d) || 1;
    rock.vel = { x: (d.x / len) * T.speed, y: (d.y / len) * T.speed };
    this.emit({ type: 'spawnAsteroid', rock, warp: true });
    this.emit({ type: 'sfx', name: 'lasso' });
    this.trawled.push({ rock, t: T.beamTime });
    this.trawlLeft--;
    this.trawlTimer = T.interval;
  }

  _addFins(n) {
    const F = TUG.fins;
    const base = Math.random() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const a = base + (i / n) * Math.PI * 2;
      const r = this.radius * F.offset;
      const fin = new Fin(this, {
        id: 'fin', offset: { x: Math.cos(a) * r, y: Math.sin(a) * r },
        radius: F.radius, hp: F.hp, protects: true, color: F.color,
      }, a);
      this.parts.push(fin);
      fin.place(this, this._bounds);
    }
  }

  // --- hooks -------------------------------------------------------------------

  onPhase(index) {
    if (index === 0) {
      this._release();
      this.overclocked = true;
      this.modeT *= TUG.overclock; // the rest of this stage too, as the music speeds up
      this._blowFins(); // normally all broken already (the core is armoured while one stands)
      this._addFins(TUG.fins.counts[1]);
    } else if (index === 1) {
      this._release();
      this.runaway = true;
      this.mode = 'pull';
      this.emit({ type: 'sfx', name: 'gravityPull' });
      this._blowFins();
    }
  }

  _blowFins() {
    for (const p of this.livingParts) {
      p.dead = true;
      this.emit({ type: 'partDestroyed', part: p });
      this.emit({ type: 'sparks', at: { ...p.pos }, count: TUG.runaway.finSparks, color: TUG.sparkColor });
    }
  }

  // The cable snaps: the hole drifts free.
  _release() {
    if (!this.towing || !this.hole) return;
    this.towing = false;
    const d = delta(this.pos, this.hole.pos, this._bounds);
    const mid = { x: this.pos.x + d.x / 2, y: this.pos.y + d.y / 2 };
    wrap(mid, this._bounds);
    this.emit({ type: 'sparks', at: mid, count: TUG.tow.snapSparks, color: TUG.sparkColor });
    this.emit({ type: 'sfx', name: 'tetherSnap' });
  }

  // The field collapses: ring rocks and the hole fall into the core.
  onDeath() {
    this._imploding = [...this.ring];
    this.ring.clear();
    this.trawled = [];
    this.towing = false;
    if (this.hole) this.hole.inert = true;
    this.emit({ type: 'music', track: 'silence' });
    this.emit({ type: 'sfx', name: 'implode' });
  }

  _implode(dt, bounds, asteroids) {
    const I = TUG.implode;
    const reach = this.radius * I.reach;
    const last = this.deathTimer <= 0;
    const fall = (o) => {
      const d = delta(o.pos, this.pos, bounds);
      const len = dist(d);
      if (last || len < reach) return true;
      o.vel.x = this.vel.x + (d.x / len) * I.speed;
      o.vel.y = this.vel.y + (d.y / len) * I.speed;
      return false;
    };
    const crushed = [];
    this._imploding = this._imploding.filter(a => {
      if (a.dying || !asteroids.includes(a)) return false;
      if (!fall(a)) return true;
      crushed.push(a);
      return false;
    });
    if (crushed.length) {
      this.emit({ type: 'crumbleAsteroids', rocks: crushed });
      for (let i = 0; i < crushed.length; i++) this.emit({ type: 'loot', at: { ...this.pos }, loot: I.loot });
    }
    const h = this.hole;
    if (h) {
      if (fall(h)) {
        this.emit({ type: 'removeBlackhole', hole: h });
        this.hole = null;
      } else {
        h.pos.x += h.vel.x * dt;
        h.pos.y += h.vel.y * dt;
        wrap(h.pos, bounds);
      }
    }
  }

  // --- drawing -----------------------------------------------------------------

  draw(ctx, bounds) {
    if (!this.materialising && !this.dying) this._drawField(ctx, bounds);
    this._drawLines(ctx, bounds);
    super.draw(ctx, bounds);
  }

  // Rings scrolling inward on PULL, outward (dashed) on PUSH, still while it vents, plus
  // dust streaks flowing the same way. Violet pulls, orange pushes. In the warning, the
  // rings flicker in the colour of what's coming.
  _drawField(ctx, bounds) {
    const n = TUG.fieldRings;
    const inner = this.ringRadius;
    const span = this.fieldRadius - inner;
    if (span <= 0) return;
    const gap = span / n;
    const off = ((this._scroll % gap) + gap) % gap;
    const warn = this.warning;
    const flicker = warn && Math.sin(this._clock * TUG.warn.rate * Math.PI * 2) > 0;
    const look = warn ?? this.mode;
    const color = look === 'pull' ? TUG.pullColor : look === 'push' ? TUG.pushColor : TUG.fieldColor;
    const strength = this.fieldSign ? 1 : warn ? (flicker ? TUG.warn.boost : 0.2) : 0.35;
    const D = TUG.dust;
    const sign = this.fieldSign;
    const speed = sign > 0 ? D.pullSpeed : sign < 0 ? D.pushSpeed : D.ventSpeed;
    const streak = Math.max(D.minLength, speed * D.length) * (sign > 0 ? 1 : -1); // trails behind the motion
    const dustAlpha = sign ? D.alpha : D.ventAlpha;
    ctx.save();
    ctx.strokeStyle = color;
    drawAtWrappedPositions(this.pos, this.fieldRadius, bounds, (x, y) => {
      ctx.setLineDash(look === 'push' ? TUG.fieldDash : []);
      for (let i = 0; i < n; i++) {
        const r = inner + off + i * gap;
        ctx.globalAlpha = TUG.fieldAlpha * strength * (1 - (r - inner) / span);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.beginPath();
      for (const m of this._dust) {
        if (m.r > this.fieldRadius) continue;
        const c = Math.cos(m.a), s = Math.sin(m.a);
        ctx.moveTo(x + c * m.r, y + s * m.r);
        ctx.lineTo(x + c * (m.r + streak), y + s * (m.r + streak));
      }
      ctx.globalAlpha = dustAlpha;
      ctx.stroke();
    });
    ctx.restore();
  }

  // The tow cable and the trawl beams.
  _drawLines(ctx, bounds) {
    const lines = [];
    if (this.towing && this.hole) {
      lines.push({ to: this.hole.pos, color: TUG.tow.cableColor, dash: TUG.tow.cableDash, width: 1.5, from: this.radius * TUG.hullRadius });
    }
    for (const t of this.trawled) lines.push({ to: t.rock.pos, color: TUG.trawl.beamColor, dash: [], width: 2, from: this.radius * TUG.hullRadius });
    if (!lines.length) return;
    ctx.save();
    for (const l of lines) {
      const d = delta(this.pos, l.to, bounds);
      const len = dist(d) || 1;
      const ux = d.x / len, uy = d.y / len;
      ctx.strokeStyle = l.color;
      ctx.lineWidth = l.width;
      ctx.setLineDash(l.dash);
      drawAtWrappedPositions(this.pos, len + this.radius, bounds, (x, y) => {
        ctx.beginPath();
        ctx.moveTo(x + ux * l.from, y + uy * l.from);
        ctx.lineTo(x + d.x, y + d.y);
        ctx.stroke();
      });
    }
    ctx.restore();
  }

  // A ring-shaped generator: outer hull, spokes, an inner housing and the core.
  // Armoured, the core is shuttered; exposed, it glows. Stroke colour is set.
  drawBody(ctx, x, y) {
    const r = this.radius;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.angle);
    circle(ctx, r * TUG.hullRadius);
    circle(ctx, r * TUG.hullRadius * 0.92);
    circle(ctx, r * TUG.housing);
    ctx.beginPath();
    for (let i = 0; i < TUG.spokes; i++) {
      const a = (i / TUG.spokes) * Math.PI * 2;
      ctx.moveTo(Math.cos(a) * r * TUG.housing, Math.sin(a) * r * TUG.housing);
      ctx.lineTo(Math.cos(a) * r * TUG.hullRadius * 0.92, Math.sin(a) * r * TUG.hullRadius * 0.92);
    }
    ctx.stroke();

    // The core: breathing in on PULL, out on PUSH; shuttered while armoured.
    const exposed = this.exposed;
    const venting = this.mode === 'vent' || this.mode === 'vent2';
    const beat = this.runaway ? Math.sin(this._clock * 8) * TUG.runawayBeat
               : this.fieldSign * TUG.coreBeat * Math.sin(this._clock * 4);
    const cr = r * TUG.coreRadius * (1 + beat);
    ctx.save();
    const warn = this.warning;
    const flash = warn && Math.sin(this._clock * TUG.warn.rate * Math.PI * 2) > 0;
    ctx.strokeStyle = flash ? (warn === 'push' ? TUG.pushColor : TUG.pullColor)
                    : venting ? TUG.ventColor : exposed ? TUG.coreColor : TUG.armourColor;
    circle(ctx, cr);
    if (exposed && !this.dying) {
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(this._clock * 10);
      circle(ctx, cr * 0.55);
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = TUG.coreColor;
      ctx.beginPath();
      ctx.arc(0, 0, cr, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI;
        ctx.moveTo(Math.cos(a) * cr, Math.sin(a) * cr);
        ctx.lineTo(-Math.cos(a) * cr, -Math.sin(a) * cr);
      }
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }

  outline() {
    const r = this.radius * TUG.hullRadius;
    const n = 10;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = this.angle + (i / n) * Math.PI * 2;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
  }
}

// A radiator fin: a slatted plate on the hull's rim, pointing outward.
class Fin extends BossPart {
  constructor(boss, opts, angle) {
    super(boss, opts);
    this.finAngle = angle;
  }

  draw(ctx, bounds, warpT = 0) {
    const r = this.radius;
    const a = this.finAngle + this.boss.angle;
    const slats = TUG.fins.slats;
    ctx.save();
    ctx.strokeStyle = this.hitFlash > 0 ? BOSS.hitFlashColor : this.color;
    ctx.globalAlpha = 1 - warpT;
    drawAtWrappedPositions(this.pos, r * 1.5, bounds, (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.strokeRect(-r * 0.9, -r * 0.7, r * 1.8, r * 1.4);
      ctx.beginPath();
      // One slat per hp left: the fin visibly sheds them as it's shot.
      const shown = Math.ceil(slats * this.hp / this.maxHp);
      for (let i = 1; i <= shown; i++) {
        const sx = -r * 0.9 + (i * r * 1.8) / (slats + 1);
        ctx.moveTo(sx, -r * 0.7);
        ctx.lineTo(sx, r * 0.7);
      }
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }
}

function circle(ctx, r) {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
}

// A random point on the world's border.
function edgePoint(bounds) {
  const t = Math.random();
  switch (Math.floor(Math.random() * 4)) {
    case 0:  return { x: t * bounds.width, y: 0 };
    case 1:  return { x: t * bounds.width, y: bounds.height };
    case 2:  return { x: 0, y: t * bounds.height };
    default: return { x: bounds.width, y: t * bounds.height };
  }
}

function dist(d) {
  return Math.hypot(d.x, d.y);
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
