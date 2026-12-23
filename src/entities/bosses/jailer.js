import { JAILER, CATHEDRAL, BOSS, CANVAS } from '../../config.js';
import { Boss } from '../boss.js';
import { Asteroid } from '../asteroid.js';
import { WallPart, drawCathedral, drawGargoyle, drawPulpit, HULL, angleDiff, ease } from './cathedral.js';
import { wrappedDelta } from '../../utils/collision.js';

// A spare boss, not in the campaign: the Jailer, the first version of the L25 Inquisitor
// (FUTURE.md, "Spare boss abilities"). Kept whole and working, so its turning shield,
// bank sight, organs, sermon fan and rings can be reused. Try it from LEVEL_ZERO.
// arena and its walls are the edges of the world: nothing wraps, everything bounces
// (src/walls.js). She is inside with the player, in her pulpit.
//  - The pulpit's shield covers its front and turns to face the ship, slower than a close
//    pass. Only a shot into her back hurts, so bank one off a wall (or fly round her).
//  - Gargoyles on the walls sing the hymn: each note of JAILER.hymn.notes lights the
//    next one up, and it fires at the ship two beats later. They can be shot off.
//  - She preaches: a telegraphed fan of shots.
//  - 66% (phases[0]): an organ opens on the left and right walls. Breaking one drops her
//    shield for a while; breaking both brings those walls down, and that way wraps again.
//  - 33% (phases[1]): the rest falls, shedding masonry rocks. No shield, no walls: she
//    gets faster and fires rings.
// The game raises and drops the walls on her `raiseWalls` / `dropWalls` events, and draws
// the cathedral with drawBackdrop() under everything else.
export class Jailer extends Boss {
  constructor(x, y, opts = {}) {
    super(x, y, opts);
    this.spin   = 0; // it steers and turns its shield instead of spinning
    this.vel    = { x: 0, y: 0 };
    this.facing = 0; // where the shield points
    this.strafe = Math.random() < 0.5 ? -1 : 1;
    this._strafeT = JAILER.move.swap;

    this.closeT  = 0;     // s since the doors began to close
    this.locked  = false; // the walls have gone up
    this.fall    = { x: null, y: null }; // s since that pair of walls came down
    this.loose   = false; // after 33%: no walls, no shield
    this.stagger = 0;     // s her shield is still down for

    this._beatT  = 0;
    this._beat   = 0;
    this._singer = 0;
    this._fanT   = JAILER.fan.interval;
    this._fanCharge = null; // s left of the tell, or null
    this._ringT  = JAILER.ring.first;
    this._ringTurn = 0;
    this._clock  = 0;
    this._lastTarget = null; // where the ship last was
    this._bounds = { width: CANVAS.width, height: CANVAS.height };

    this.gargoyles = [];
    this.organs    = [];
    for (const side of ['left', 'right', 'top', 'bottom']) {
      for (const at of JAILER.gargoyle.at) {
        const g = new Gargoyle(this, { side, at });
        this.gargoyles.push(g);
        this.parts.push(g);
      }
    }
  }

  get wallsIn()  { return ease(Math.min(1, this.closeT / CATHEDRAL.closeTime)); } // 0 → 1 as the doors close
  get shielded() { return !this.loose && this.stagger <= 0; }

  update(dt, bounds, ctx = {}) {
    this._bounds = bounds;
    this._clock += dt;
    if (!this.locked && !this.dying) {
      if (this.closeT === 0) this.emit({ type: 'sfx', name: 'doorsClose', args: [CATHEDRAL.closeTime] });
      this.closeT += dt;
      if (this.closeT >= CATHEDRAL.closeTime) {
        this.locked = true;
        this.emit({ type: 'raiseWalls', inset: CATHEDRAL.inset, sight: true, strays: true });
      }
    }
    for (const k of ['x', 'y']) if (this.fall[k] !== null) this.fall[k] += dt;
    super.update(dt, bounds, ctx);
  }

  // --- behaviour -------------------------------------------------------------

  think(dt, bounds, { target = null } = {}) {
    const I = JAILER;
    if (target) this._lastTarget = { ...target.pos };
    if (this.stagger > 0) {
      this.stagger = Math.max(0, this.stagger - dt);
      if (this.stagger === 0 && !this.loose) this.emit({ type: 'sfx', name: 'shieldUp' });
    }
    const d = target ? wrappedDelta(this.pos, target.pos, bounds) : null;
    if (d) {
      const step = (this.stagger > 0 ? I.shield.staggerTurn : I.shield.turnRate) * dt;
      this.facing += Math.max(-step, Math.min(step, angleDiff(Math.atan2(d.y, d.x), this.facing)));
    }
    this._steer(dt, bounds, d);
    if (!this.locked) return;
    this._sing(dt, bounds, target);
    if (this.stagger > 0) { this._fanCharge = null; return; }
    if (this.loose) this._updateRing(dt, target);
    this._updateFan(dt, target);
  }

  // Keep a standoff, strafing round the ship, and stay off the walls.
  _steer(dt, bounds, d) {
    const M = JAILER.move;
    this._strafeT -= dt;
    if (this._strafeT <= 0) { this._strafeT = M.swap; this.strafe = -this.strafe; }
    let wx = 0, wy = 0;
    if (d && this.stagger <= 0) {
      const len = Math.hypot(d.x, d.y) || 1;
      const nx = d.x / len, ny = d.y / len;
      const close = Math.max(-1, Math.min(1, (len - M.standoff) / M.band));
      wx = nx * close - ny * this.strafe * M.strafe;
      wy = ny * close + nx * this.strafe * M.strafe;
      const w = Math.hypot(wx, wy) || 1;
      if (w > 1) { wx /= w; wy /= w; }
    }
    const walls = bounds.walls;
    const lean = (p, size) => {
      const lo = walls.inset + M.wallMargin, hi = size - lo;
      return p < lo ? (lo - p) / M.wallMargin : p > hi ? (hi - p) / M.wallMargin : 0;
    };
    if (walls?.x) wx += lean(this.pos.x, bounds.width)  * M.wallPush;
    if (walls?.y) wy += lean(this.pos.y, bounds.height) * M.wallPush;
    const speed = this.loose ? M.looseSpeed : M.speed;
    const k = Math.min(1, M.steer * dt);
    this.vel.x += (wx * speed - this.vel.x) * k;
    this.vel.y += (wy * speed - this.vel.y) * k;
  }

  // The hymn: a note a beat, each sung by the next gargoyle in turn.
  _sing(dt, bounds, target) {
    const H = JAILER.hymn;
    for (const g of this.gargoyles) {
      if (g.dead || g.charge === null) continue;
      g.charge -= dt;
      if (g.charge > 0) continue;
      g.charge = null;
      if (!target) continue;
      const m = g.mouth();
      const d = wrappedDelta(m, target.pos, bounds);
      this._shoot(Math.atan2(d.y, d.x), m, H.shotSpeed, JAILER.gargoyle.shotColor);
      this.emit({ type: 'sfx', name: 'hymnNote', args: [g.note] });
    }
    this._beatT -= dt;
    if (this._beatT > 0) return;
    this._beatT += H.beat;
    const note = H.notes[this._beat++ % H.notes.length];
    const choir = this.gargoyles.filter(g => !g.dead && g.charge === null);
    if (note === null || !choir.length || !target) return;
    const g = choir[this._singer++ % choir.length];
    g.note = note;
    g.charge = H.beat * H.tellBeats;
  }

  _updateFan(dt, target) {
    const F = JAILER.fan;
    if (this._fanCharge !== null) {
      this._fanCharge -= dt;
      if (this._fanCharge > 0) return;
      this._fanCharge = null;
      const n = this.phase > 0 ? F.lateShots : F.shots;
      for (let i = 0; i < n; i++) {
        const a = this.facing + (i - (n - 1) / 2) * F.gap;
        this._shoot(a, this._rim(a), F.speed, F.color);
      }
      return;
    }
    this._fanT -= dt;
    if (this._fanT > 0 || !target) return;
    this._fanT = F.interval;
    this._fanCharge = F.tell;
    this.emit({ type: 'sfx', name: 'sermon' });
  }

  // After 33%: rings with their gaps turned a little each time.
  _updateRing(dt, target) {
    const R = JAILER.ring;
    this._ringT -= dt;
    if (this._ringT > 0 || !target) return;
    this._ringT = R.interval;
    this._ringTurn += Math.PI / R.shots;
    for (let i = 0; i < R.shots; i++) {
      const a = this._ringTurn + (i / R.shots) * Math.PI * 2;
      this._shoot(a, this._rim(a), R.speed, R.color);
    }
    this.emit({ type: 'sfx', name: 'hymnNote', args: [JAILER.hymn.notes[0]] });
  }

  _rim(a) {
    return { x: this.pos.x + Math.cos(a) * this.radius, y: this.pos.y + Math.sin(a) * this.radius };
  }

  _shoot(angle, from, speed, color) {
    this.fire(angle, { from, speed, color });
  }

  // --- damage ------------------------------------------------------------------

  // Is the world point `at` on the side the shield covers?
  _covered(at) {
    const d = wrappedDelta(this.pos, at, this._bounds);
    return Math.abs(angleDiff(Math.atan2(d.y, d.x), this.facing)) < JAILER.shield.halfArc;
  }

  // The shield stands out from the hull in front of her; her back is bare hull.
  overlaps(obj, bounds) {
    const d = wrappedDelta(this.pos, obj.pos, bounds);
    const reach = (this.shielded && this._covered(obj.pos) ? this.radius * JAILER.shield.scale : this.radius) + obj.radius;
    return d.x * d.x + d.y * d.y < reach * reach;
  }

  armoured(at) { return this.shielded && at !== null && this._covered(at); }

  onPhase(index) {
    if (index === 0) {
      for (const side of ['left', 'right']) {
        const o = new Organ(this, { side, at: 0.5 });
        this.organs.push(o);
        this.parts.push(o);
        o.place(this, this._bounds);
      }
      this.emit({ type: 'sfx', name: 'organOpen' });
    } else {
      this._breakLoose();
    }
  }

  onPartDestroyed(part) {
    if (part.id === 'gargoyle') {
      this.emit({ type: 'loot', at: { ...part.pos }, loot: JAILER.gargoyle.loot });
      return;
    }
    this.stagger = JAILER.shield.staggerTime;
    this.emit({ type: 'sfx', name: 'shieldDown' });
    this.emit({ type: 'sparks', at: { ...this.pos }, count: JAILER.shield.breakSparks, color: JAILER.shield.color });
    const both = this.organs.every(o => o.dead);
    const text = BOSS.roster.jailer[both ? 'organs' : 'organ'];
    if (text) this.emit({ type: 'taunt', text });
    if (both) {
      this._razeParts(['left', 'right']);
      this._drop('x');
    }
  }

  // 33%: whatever still stands comes down, and she fights on in the open.
  _breakLoose() {
    this.loose = true;
    this.stagger = 0;
    this.emit({ type: 'sfx', name: 'shieldDown' });
    this._razeParts();
    this._drop('x');
    this._drop('y');
    const M = JAILER.masonry;
    const { width: w, height: h } = this._bounds;
    const spots = [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88]];
    // From the corners furthest from the player.
    const from = this._lastTarget ?? this.pos;
    spots.map(([fx, fy]) => ({ x: w * fx, y: h * fy }))
      .sort((a, b) => Math.hypot(b.x - from.x, b.y - from.y) - Math.hypot(a.x - from.x, a.y - from.y))
      .slice(0, M.rocks)
      .forEach((p) => {
        const rock = new Asteroid(p.x, p.y, M.size);
        const a = Math.atan2(h / 2 - p.y, w / 2 - p.x) + (Math.random() - 0.5) * M.spread;
        rock.vel = { x: Math.cos(a) * M.speed, y: Math.sin(a) * M.speed };
        this.emit({ type: 'spawnAsteroid', rock, warp: true });
      });
  }

  _drop(axis) {
    if (this.fall[axis] !== null) return;
    this.fall[axis] = 0;
    this.emit({ type: 'dropWalls', axis });
  }

  // The gargoyles and organs go down with their walls (`sides`, or every one).
  _razeParts(sides = null) {
    for (const p of this.parts) {
      if (p.dead || (sides && !sides.includes(p.side))) continue;
      p.dead = true;
      this.emit({ type: 'partDestroyed', part: p });
    }
  }

  onDeath() {
    this._drop('x');
    this._drop('y');
  }

  // --- drawing -----------------------------------------------------------------

  outline() {
    const pts = HULL.map(p => rotate({ x: p.x * this.radius, y: p.y * this.radius }, this.facing));
    return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
  }

  drawBody(ctx, x, y) {
    const I = JAILER;
    const r = this.radius;
    drawPulpit(ctx, x, y, r, {
      facing: this.facing, clock: this._clock, flash: this.hitFlash > 0,
      charge: this._fanCharge === null ? null : 1 - this._fanCharge / I.fan.tell, chargeColor: I.fan.color,
    });
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.facing);
    // The shield: flickers as it comes back.
    const S = I.shield;
    const back = this.stagger > 0 && this.stagger < S.warn && Math.floor(this.stagger * S.flicker) % 2 === 0;
    if (!this.dying && (this.shielded || back)) {
      ctx.strokeStyle = S.color;
      for (const [k, w, a] of [[S.scale, S.width, 0.9], [S.scale - 0.12, 1, 0.45]]) {
        ctx.save();
        ctx.lineWidth = w;
        ctx.globalAlpha *= a * (back ? 0.4 : 1);
        ctx.beginPath(); ctx.arc(0, 0, r * k, -S.halfArc, S.halfArc); ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  drawBackdrop(ctx, bounds) {
    const gone = (k) => (this.fall[k] === null ? 0 : Math.min(1, this.fall[k] / CATHEDRAL.fallTime));
    drawCathedral(ctx, bounds, { shut: this.wallsIn, gone: { x: gone('x'), y: gone('y') }, clock: this._clock, color: this.color });
  }
}

class Gargoyle extends WallPart {
  constructor(boss, spot) {
    const G = JAILER.gargoyle;
    super(boss, { ...spot, id: 'gargoyle', radius: G.radius, hp: G.hp, color: G.color });
    this.charge = null; // s until it fires, or null
    this.note   = 0;
  }

  get standOff() { return this.radius * 0.35; }

  mouth() {
    return { x: this.pos.x + Math.cos(this.angle) * this.radius, y: this.pos.y + Math.sin(this.angle) * this.radius };
  }

  drawShape(ctx, r) {
    const J = JAILER;
    const t = this.charge === null ? null : 1 - this.charge / (J.hymn.beat * J.hymn.tellBeats);
    drawGargoyle(ctx, r, t, J.gargoyle);
  }
}

class Organ extends WallPart {
  constructor(boss, spot) {
    const O = JAILER.organ;
    super(boss, { ...spot, id: 'organ', radius: O.radius, hp: O.hp, color: O.color });
  }

  // A rank of pipes, tallest in the middle, blowing into the arena.
  drawShape(ctx, r) {
    const O = JAILER.organ;
    const n = O.pipes;
    const pw = (r * 2) / n;
    ctx.fillStyle = CANVAS.background;
    ctx.fillRect(-r * 0.6, -r, r * 0.9, r * 2);
    for (let i = 0; i < n; i++) {
      const y = -r + i * pw;
      const long = r * (0.45 + 0.55 * (1 - Math.abs(i - (n - 1) / 2) / ((n - 1) / 2)));
      ctx.strokeRect(-r * 0.6, y + 1, long + r * 0.6, pw - 2);
    }
    const k = this.hp / this.maxHp;
    ctx.save();
    ctx.fillStyle = O.color;
    ctx.globalAlpha *= 0.2 + 0.25 * Math.abs(Math.sin(this.boss._clock * O.pulse));
    ctx.fillRect(-r * 0.6, -r * k, r * 0.6, r * 2 * k); // its bellows: empties as it breaks
    ctx.restore();
  }
}

function rotate({ x, y }, a) {
  const cos = Math.cos(a), sin = Math.sin(a);
  return { x: cos * x - sin * y, y: sin * x + cos * y };
}
