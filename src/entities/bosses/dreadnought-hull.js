import { DREADNOUGHT as D } from '../../config.js';

// The Architect's ship as a place: its walls, doors, presses, lasers and trams, and how to draw
// it all. The boss (dreadnought.js) runs the fight; src/hull.js (a Game mixin) bounces things
// off the walls and moves the camera. Positions are world px and never move, except that the
// whole ship is drawn `offset` px to the right while it slides into view.

const SOLIDS = [[...D.upperWall, ...D.upperOuter], [...D.lowerWall, ...D.lowerOuter], ...D.islands];
const ROOM = [...D.upperWall, ...[...D.lowerWall].reverse()];          // the route, mouth to exit
const BREACH = D.doors.breach;
const ESCAPE = ROOM.filter(([x, y]) => x > BREACH.x - 10 && y >= BREACH.y || y > 4360); // the part nobody can see yet
const toSegs = (pts) => pts.map((p, i) => {
  const q = pts[(i + 1) % pts.length];
  return { ax: p[0], ay: p[1], bx: q[0], by: q[1] };
});
const SEGS = SOLIDS.flatMap(toSegs);

function inPoly(pts, x, y) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export const inWall = (x, y) => SOLIDS.some(p => inPoly(p, x, y));

const cross = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
const segsCross = (a, b, s) =>
  (cross(a.x, a.y, b.x, b.y, s.ax, s.ay) > 0) !== (cross(a.x, a.y, b.x, b.y, s.bx, s.by) > 0) &&
  (cross(s.ax, s.ay, s.bx, s.by, a.x, a.y) > 0) !== (cross(s.ax, s.ay, s.bx, s.by, b.x, b.y) > 0);

// The escape route's legs, with how far along it each one starts.
const LEGS = [];
for (let i = 0, s = 0; i < D.escape.path.length - 1; i++) {
  const [ax, ay] = D.escape.path[i], [bx, by] = D.escape.path[i + 1];
  const len = Math.hypot(bx - ax, by - ay);
  LEGS.push({ ax, ay, ux: (bx - ax) / len, uy: (by - ay) / len, len, s });
  s += len;
}
// How far along it a point is. In the reactor that's just the distance from the core.
export function escapeProgress({ x, y }) {
  if (x < BREACH.x && y < 4400) return Math.hypot(x - D.core.x, y - D.core.y);
  let best = 0, bestD = Infinity;
  for (const l of LEGS.slice(1)) {
    const k = Math.max(0, Math.min(l.len, (x - l.ax) * l.ux + (y - l.ay) * l.uy));
    const d = Math.hypot(x - l.ax - l.ux * k, y - l.ay - l.uy * k);
    if (d < bestD) { bestD = d; best = l.s + k; }
  }
  return best;
}
// Which stretch of tunnel that is, from 0 (the reactor counts as part of the first).
export const escapeStretch = (s) => Math.max(0, LEGS.findLastIndex(l => l.s <= s) - 1);
// The point `s` px along it, `off` px to the side.
export function escapePoint(s, off = 0) {
  const l = LEGS.findLast(q => q.s <= s) ?? LEGS[0];
  const k = s - l.s;
  return { x: l.ax + l.ux * k - l.uy * off, y: l.ay + l.uy * k + l.ux * off };
}

const touchesRect = (o, r) => {
  const dx = o.pos.x - Math.max(r.x, Math.min(r.x + r.w, o.pos.x));
  const dy = o.pos.y - Math.max(r.y, Math.min(r.y + r.h, o.pos.y));
  return dx * dx + dy * dy < o.radius * o.radius;
};

export class DreadnoughtHull {
  constructor() {
    this.offset = 0;
    this.clock  = 0;
    this.checkpoint = 0;
    this.doors  = Object.fromEntries(Object.entries(D.doors).map(([id, d]) => [id, { ...d, id, shown: d.open ? 1 : 0 }])); // shown: 0 shut → 1 open
    this.trams  = [];     // { x, lane }
    this.tramTimer = D.tram.interval;
    this.tramLane  = 0;
    this.tramsOn   = false;
    this.powered   = true; // false once the reactor goes: every hazard stops
    this.blasts = [];     // { x, y, r, age }
    this.fire   = null;   // px along the escape route the fire has reached, once the reactor has gone
    this.bombs  = [];     // { x, y, t } blasts coming through the walls ahead
    this.broken = null;   // s since it came apart
    this._pieces = null;
    this._decor  = null;
    this.events = [];     // sounds: { name, at }
  }

  // --- What moves ---------------------------------------------------------------

  update(dt, ship) {
    this.clock += dt;
    for (const d of Object.values(this.doors)) {
      d.shown = Math.max(0, Math.min(1, d.shown + (d.open ? 1 : -1) * dt / D.doorTime));
    }
    for (const b of this.blasts) b.age += dt;
    this.blasts = this.blasts.filter(b => b.age < D.finale.blastLife);
    if (this.broken !== null) this.broken += dt;
    if (ship) {
      D.checkpoints.forEach((c, i) => {
        if (i > this.checkpoint && Math.hypot(ship.pos.x - c.x, ship.pos.y - c.y) < c.r) this.checkpoint = i;
      });
    }
    if (!this.powered) return;

    const T = D.tram;
    this.tramsOn = !!ship && ship.pos.x > T.x0 - 60 && ship.pos.x < T.x1 && ship.pos.y > T.top;
    if (this.tramsOn || this.tramTimer < T.warn) {
      const before = this.tramTimer;
      this.tramTimer -= dt;
      if (before >= T.warn && this.tramTimer < T.warn) {
        this.tramLane = Math.floor(Math.random() * T.lanes.length);
        this.events.push({ name: 'gravityWarn' });
      }
      if (this.tramTimer <= 0) {
        this.tramTimer += T.interval;
        this.trams.push({ x: T.x1, lane: this.tramLane });
      }
    }
    for (const t of this.trams) t.x -= T.speed * dt;
    this.trams = this.trams.filter(t => t.x + T.length > T.x0);

    if (ship) {
      for (const p of D.press.list) {
        const was = this._pressPhase(p, this.clock - dt), is = this._pressPhase(p, this.clock);
        if (was !== 'hold' && is === 'hold' && Math.hypot(ship.pos.x - D.press.x0, ship.pos.y - p.y) < D.press.hearing) this.events.push({ name: 'stoneKnock' });
      }
    }
  }

  _pressTime(p, clock) {
    const P = D.press;
    const cycle = P.open + P.warn + P.slam + P.hold + P.retract;
    return ((clock + p.at * cycle) % cycle + cycle) % cycle;
  }
  _pressPhase(p, clock = this.clock) {
    let t = this._pressTime(p, clock);
    for (const k of ['open', 'warn', 'slam', 'hold']) { if (t < D.press[k]) return k; t -= D.press[k]; }
    return 'retract';
  }
  // How far across each half reaches: P.rest (open) → 1 (shut).
  _pressReach(p) {
    const P = D.press;
    const phase = this._pressPhase(p);
    if (!this.powered || phase === 'open' || phase === 'warn') return P.rest;
    const t = this._pressTime(p, this.clock) - P.open - P.warn;
    if (phase === 'slam') return P.rest + (1 - P.rest) * (t / P.slam) ** 2;
    if (phase === 'hold') return 1;
    return 1 - (1 - P.rest) * (t - P.slam - P.hold) / P.retract;
  }
  _pressRects(p) {
    const P = D.press;
    const w = (P.x1 - P.x0) / 2 * this._pressReach(p);
    return [{ x: P.x0, y: p.y - P.height / 2, w, h: P.height }, { x: P.x1 - w, y: p.y - P.height / 2, w, h: P.height }];
  }
  _doorRects(d) {
    if (d.w > d.h) {
      const w = d.w / 2 * (1 - d.shown);
      return w < 1 ? [] : [{ x: d.x, y: d.y, w, h: d.h }, { x: d.x + d.w - w, y: d.y, w, h: d.h }];
    }
    const h = d.h / 2 * (1 - d.shown);
    return h < 1 ? [] : [{ x: d.x, y: d.y, w: d.w, h }, { x: d.x, y: d.y + d.h - h, w: d.w, h }];
  }
  _tramRect(t) {
    const T = D.tram;
    const x = Math.max(T.x0, t.x), end = Math.min(T.x1, t.x + T.length);
    return { x, y: T.lanes[t.lane] - T.height / 2, w: Math.max(0, end - x), h: T.height };
  }
  // 'on' | 'warn' | 'off'
  laserState(i) {
    const L = D.laser;
    if (!this.powered) return 'off';
    const t = (this.clock + i * L.stagger) % (L.on + L.off);
    return t < L.on ? 'on' : t > L.on + L.off - L.warn ? 'warn' : 'off';
  }

  // --- Touching it --------------------------------------------------------------

  _movingRects() {
    return [...Object.values(this.doors).flatMap(d => this._doorRects(d)), ...D.press.list.flatMap(p => this._pressRects(p))];
  }

  // Push `o` ({ pos, vel, radius }) out of whatever wall it's in and turn it back.
  // Returns the hardest contact { x, y, nx, ny, speed }, or null.
  collide(o, { restitution = 1, minKick = 0 } = {}) {
    let hit = null;
    const r = o.outerRadius ?? o.radius;
    const push = (px, py, nx, ny, depth) => {
      o.pos.x += nx * depth;
      o.pos.y += ny * depth;
      const into = -(o.vel.x * nx + o.vel.y * ny);
      if (into <= 0) return;
      const out = Math.max(into * restitution, minKick);
      o.vel.x += nx * (into + out);
      o.vel.y += ny * (into + out);
      if (!hit || into > hit.speed) hit = { x: px, y: py, nx, ny, speed: into };
    };
    for (const s of SEGS) {
      if (o.pos.x < Math.min(s.ax, s.bx) - r || o.pos.x > Math.max(s.ax, s.bx) + r ||
          o.pos.y < Math.min(s.ay, s.by) - r || o.pos.y > Math.max(s.ay, s.by) + r) continue;
      const dx = s.bx - s.ax, dy = s.by - s.ay;
      const k = Math.max(0, Math.min(1, ((o.pos.x - s.ax) * dx + (o.pos.y - s.ay) * dy) / (dx * dx + dy * dy)));
      const px = s.ax + dx * k, py = s.ay + dy * k;
      const d = Math.hypot(o.pos.x - px, o.pos.y - py);
      if (d >= r || d === 0) continue;
      push(px, py, (o.pos.x - px) / d, (o.pos.y - py) / d, r - d);
    }
    for (const b of this._movingRects()) {
      if (!touchesRect({ pos: o.pos, radius: r }, b)) continue;
      const px = Math.max(b.x, Math.min(b.x + b.w, o.pos.x)), py = Math.max(b.y, Math.min(b.y + b.h, o.pos.y));
      const d = Math.hypot(o.pos.x - px, o.pos.y - py);
      if (d > 0) { push(px, py, (o.pos.x - px) / d, (o.pos.y - py) / d, r - d); continue; }
      // Its centre is inside: out through the nearest open face (up or down for a press, sideways for a door).
      const flat = b.h > b.w ? [o.pos.x < b.x + b.w / 2 ? -1 : 1, 0] : [0, o.pos.y < b.y + b.h / 2 ? -1 : 1];
      const depth = flat[0] ? (flat[0] < 0 ? o.pos.x - b.x : b.x + b.w - o.pos.x) : (flat[1] < 0 ? o.pos.y - b.y : b.y + b.h - o.pos.y);
      push(o.pos.x, o.pos.y, flat[0], flat[1], depth + r);
    }
    return hit;
  }

  // Would a shot at (x, y) have hit something solid?
  stops(x, y) {
    const at = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    return inWall(x, y) || this._movingRects().some(at) || this.trams.some(t => at(this._tramRect(t)));
  }

  // Clear line from a to b? (Walls and shut doors block it.)
  sees(a, b) {
    if (SEGS.some(s => segsCross(a, b, s))) return false;
    return !Object.values(this.doors).some(d => d.shown < 0.5 && segsCross(a, b, d.w > d.h
      ? { ax: d.x, ay: d.y + d.h / 2, bx: d.x + d.w, by: d.y + d.h / 2 }
      : { ax: d.x + d.w / 2, ay: d.y, bx: d.x + d.w / 2, by: d.y + d.h }));
  }

  // The machinery that kills: a tram, a press as it slams, a live laser.
  strikes(ship) {
    if (this.fire !== null && escapeProgress(ship.pos) < this.fire) return true;
    const B = D.escape.bomb;
    if (this.bombs.some(b => b.t > B.warn && Math.hypot(b.x - ship.pos.x, b.y - ship.pos.y) < B.radius + ship.radius)) return true;
    if (!this.powered) return false;
    const L = D.laser;
    return this.trams.some(t => touchesRect(ship, this._tramRect(t))) ||
      D.press.list.some(p => this._pressPhase(p) === 'slam' && this._pressRects(p).some(r => touchesRect(ship, r))) ||
      (ship.pos.y > L.y0 && ship.pos.y < L.y1 && L.x.some((x, i) => this.laserState(i) === 'on' && Math.abs(ship.pos.x - x) < L.width / 2 + ship.radius));
  }

  respawn() {
    const { x, y } = D.checkpoints[this.checkpoint];
    return { x, y };
  }

  // --- The end ------------------------------------------------------------------

  blast(x, y, r) { this.blasts.push({ x, y, r, age: 0 }); }

  // A random point of the ship, in the stretch the camera sees at the end (far: 0 → 1, see Dreadnought.far).
  randomPoint(far) {
    const F = D.finale;
    const [x, y, w, h] = F.near.area.map((v, i) => v + (F.far.area[i] - v) * far);
    let p;
    for (let i = 0; i < 20; i++) {
      p = { x: x + Math.random() * w, y: y + Math.random() * h };
      if (inWall(p.x, p.y) || inPoly(ROOM, p.x, p.y)) break;
    }
    return p;
  }

  breakUp(from) {
    this.broken = 0;
    this._pieces = SEGS.flatMap((s) => {
      const n = Math.max(1, Math.round(Math.hypot(s.bx - s.ax, s.by - s.ay) / D.finale.piece));
      return Array.from({ length: n }, (_, i) => {
        const at = (k) => [s.ax + (s.bx - s.ax) * k, s.ay + (s.by - s.ay) * k];
        const [ax, ay] = at(i / n), [bx, by] = at((i + 1) / n);
        const x = (ax + bx) / 2, y = (ay + by) / 2;
        const a = Math.atan2(y - from.y, x - from.x) + (Math.random() - 0.5) * 1.4;
        const v = D.finale.drift * (0.4 + Math.random() * 1.6);
        return { x, y, dx: (bx - ax) / 2, dy: (by - ay) / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, spin: (Math.random() * 2 - 1) * D.finale.spin };
      });
    });
  }

  // --- Drawing ------------------------------------------------------------------

  _build() {
    const path = (loops) => {
      const p = new Path2D();
      for (const pts of loops) { pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); }
      return p;
    };
    this._solid  = path(SOLIDS);
    this._room   = path([ROOM]);
    this._escape = path([ESCAPE]);
    const P = D.panels;
    const [ax, ay, aw, ah] = P.area;
    const spot = () => ({ x: ax + Math.random() * aw, y: ay + Math.random() * ah });
    const chunks = new Map(); // 'i,j' → { rects, lights }
    const chunk = ({ x, y }) => {
      const key = `${Math.floor(x / P.chunk)},${Math.floor(y / P.chunk)}`;
      if (!chunks.has(key)) chunks.set(key, { rects: new Path2D(), lights: [] });
      return chunks.get(key);
    };
    for (let i = 0; i < P.count; i++) {
      const at = spot();
      const size = () => P.minSize + Math.random() ** 2 * (P.maxSize - P.minSize);
      const w = size(), h = size() * 0.6;
      const clear = [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2], [w / 2, 0], [w / 2, h], [0, h / 2], [w, h / 2]].every(([a, b]) => inWall(at.x + a, at.y + b));
      if (!clear) continue;
      const { rects } = chunk(at);
      rects.rect(at.x, at.y, w, h);
      if (Math.random() < 0.5) { rects.moveTo(at.x + 6, at.y + h / 2); rects.lineTo(at.x + w - 6, at.y + h / 2); }
    }
    for (let i = 0; i < P.lights; i++) { const at = spot(); if (inWall(at.x, at.y)) chunk(at).lights.push(at); }
    this._decor = chunks;
  }

  // view: { x0, y0, x1, y1 }, the part of the world on screen.
  draw(ctx, zoom, view) {
    if (!this._decor) this._build();
    const line = Math.max(D.lineWidth, D.minLine / zoom);
    ctx.save();
    ctx.translate(this.offset, 0);
    ctx.lineJoin = 'round';
    if (this.broken !== null) this._drawPieces(ctx, line);
    else {
      ctx.fillStyle = D.roomFill;
      ctx.fill(this._room);
      this._drawDeck(ctx, zoom, view);
      this._drawHazards(ctx);
      if (this.fire !== null) this._drawFire(ctx);
      ctx.fillStyle = D.solidFill;
      ctx.fill(this._solid);
      this._drawPlating(ctx, zoom, view);
      for (const p of D.press.list) this._drawPress(ctx, p);
      for (const d of Object.values(this.doors)) if (!d.hidden) this._drawDoor(ctx, d);
      ctx.strokeStyle = D.color;
      ctx.lineWidth = line;
      ctx.stroke(this._solid);
      for (const [x, y, h] of D.engines) {
        if (x > view.x1) continue;
        ctx.beginPath();
        ctx.moveTo(x, y + h * 0.15); ctx.lineTo(x + h * 0.3, y); ctx.lineTo(x + h * 0.3, y + h); ctx.lineTo(x, y + h * 0.85);
        ctx.stroke();
        ctx.save();
        ctx.fillStyle = '#6cf';
        ctx.globalAlpha = 0.3 + 0.12 * Math.sin(this.clock * 11 + y);
        ctx.beginPath(); ctx.moveTo(x + h * 0.3, y + h * 0.1); ctx.lineTo(x + h * 0.85, y + h / 2); ctx.lineTo(x + h * 0.3, y + h * 0.9); ctx.fill();
        ctx.restore();
      }
      if (this.doors.breach.shown < 1) {
        // The way out isn't there yet, as far as anyone can see.
        ctx.fillStyle = ctx.strokeStyle = D.solidFill;
        ctx.lineWidth = line * 3;
        ctx.fill(this._escape);
        ctx.stroke(this._escape);
        ctx.strokeStyle = D.color;
        ctx.lineWidth = line;
        ctx.beginPath(); ctx.moveTo(11150, 3350); ctx.lineTo(11150, 4050); ctx.stroke();
      }
    }
    this._drawBombs(ctx);
    for (const b of this.blasts) {
      const t = b.age / D.finale.blastLife;
      ctx.save();
      ctx.globalAlpha = (1 - t) ** 1.5;
      ctx.fillStyle = t < 0.25 ? '#fff' : t < 0.55 ? '#fd6' : '#f62';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * (0.3 + 0.7 * Math.sqrt(t)), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  _drawPlating(ctx, zoom, view) {
    const P = D.panels;
    ctx.save();
    ctx.lineWidth = Math.max(1.2, 0.5 / zoom);
    ctx.strokeStyle = D.color;
    ctx.fillStyle = P.lightColor;
    const size = Math.max(3, 1.1 / zoom);
    const x0 = Math.floor((view.x0 - this.offset - P.maxSize) / P.chunk), x1 = Math.floor((view.x1 - this.offset) / P.chunk);
    const y0 = Math.floor((view.y0 - P.maxSize) / P.chunk), y1 = Math.floor(view.y1 / P.chunk);
    for (let i = x0; i <= x1; i++) {
      for (let j = y0; j <= y1; j++) {
        const c = this._decor.get(`${i},${j}`);
        if (!c) continue;
        ctx.globalAlpha = P.alpha;
        ctx.stroke(c.rects);
        ctx.globalAlpha = 0.6;
        for (const l of c.lights) ctx.fillRect(l.x, l.y, size, size);
      }
    }
    ctx.restore();
  }

  // Fire filling the route behind its front, flickering.
  _drawFire(ctx) {
    const flick = (k) => 0.88 + 0.12 * Math.sin(this.clock * 17 + k * 2.1);
    ctx.save();
    ctx.clip(this._room);
    for (const [color, back, grow, alpha] of [['#a20', 0, 1.15, 0.75], ['#f62', 60, 1, 0.8], ['#fd6', 170, 0.75, 0.75]]) {
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      const reach = this.fire - back;
      if (reach <= 0) continue;
      ctx.beginPath();
      ctx.arc(D.core.x, D.core.y, Math.min(reach, 900) * flick(0), 0, Math.PI * 2);
      // Its edge sits just behind the line that kills.
      for (let s = reach - 235, k = 1; s > 700 && k < 60; s -= 110, k++) {
        const p = escapePoint(s, Math.sin(this.clock * 9 + k * 1.7) * 60);
        const r = 210 * grow * flick(k);
        ctx.moveTo(p.x + r, p.y);
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    ctx.restore();
  }

  _drawBombs(ctx) {
    const B = D.escape.bomb;
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = D.escapeColor;
    ctx.lineWidth = 2.5;
    for (const b of this.bombs) {
      const k = Math.min(1, b.t / B.warn);
      ctx.globalAlpha = 0.12 + 0.2 * k;
      ctx.beginPath(); ctx.arc(b.x, b.y, B.radius * k, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(b.t * 14));
      ctx.beginPath(); ctx.arc(b.x, b.y, B.radius, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  _drawPieces(ctx, line) {
    const t = this.broken;
    const alpha = Math.max(0, 1 - t / D.finale.fade);
    if (!alpha) return;
    ctx.save();
    ctx.strokeStyle = D.color;
    ctx.lineWidth = line;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (const p of this._pieces) {
      const c = Math.cos(p.spin * t), s = Math.sin(p.spin * t);
      const x = p.x + p.vx * t, y = p.y + p.vy * t;
      const dx = p.dx * c - p.dy * s, dy = p.dx * s + p.dy * c;
      ctx.moveTo(x - dx, y - dy); ctx.lineTo(x + dx, y + dy);
    }
    ctx.stroke();
    ctx.restore();
  }

  _drawDeck(ctx, zoom, view) {
    if (zoom < 0.4) return; // too far out to see
    ctx.save();
    ctx.clip(this._room);
    ctx.strokeStyle = D.color;
    ctx.globalAlpha = D.floorAlpha;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = Math.ceil(view.x0 / D.floorStep) * D.floorStep; x < view.x1; x += D.floorStep) { ctx.moveTo(x, view.y0); ctx.lineTo(x, view.y1); }
    for (let y = Math.ceil(view.y0 / D.floorStep) * D.floorStep; y < view.y1; y += D.floorStep) { ctx.moveTo(view.x0, y); ctx.lineTo(view.x1, y); }
    ctx.stroke();
    ctx.restore();

    const A = D.arrow;
    ctx.save();
    const fleeing = this.doors.breach.shown === 1;
    ctx.strokeStyle = fleeing ? D.escapeColor : D.color;
    ctx.lineWidth = 3;
    for (const [x, y, a] of fleeing ? D.escapeArrows : D.arrows) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a * Math.PI);
      for (let i = 0; i < A.count; i++) {
        ctx.globalAlpha = A.alpha * (0.35 + 0.65 * Math.max(0, Math.sin(this.clock * A.rate * 2 - i * 0.9)));
        const cx = (i - (A.count - 1) / 2) * A.gap;
        ctx.beginPath();
        ctx.moveTo(cx - A.size / 2, -A.size); ctx.lineTo(cx + A.size / 2, 0); ctx.lineTo(cx - A.size / 2, A.size);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  _drawHazards(ctx) {
    const T = D.tram, L = D.laser;
    ctx.save();
    // Tram lanes: rails, and lamps that run toward you before one leaves.
    ctx.strokeStyle = T.color;
    T.lanes.forEach((y, i) => {
      const warned = this.powered && this.tramTimer < T.warn && this.tramLane === i;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.18;
      ctx.beginPath();
      for (const o of [-40, 40]) { ctx.moveTo(T.x0, y + o); ctx.lineTo(T.x1, y + o); }
      ctx.stroke();
      if (!warned) return;
      ctx.fillStyle = T.color;
      for (let x = T.x1; x > T.x0; x -= 70) {
        ctx.globalAlpha = 0.15 + 0.75 * Math.max(0, Math.sin(this.clock * 14 + x / 70));
        ctx.beginPath(); ctx.moveTo(x - 12, y); ctx.lineTo(x + 8, y - 10); ctx.lineTo(x + 8, y + 10); ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.rect(T.x0, T.lanes[0] - T.height, T.x1 - T.x0, T.lanes[1] - T.lanes[0] + T.height * 2);
    ctx.save();
    ctx.clip();
    for (const t of this.trams) this._drawTram(ctx, t.x, T.lanes[t.lane]);
    ctx.restore();

    L.x.forEach((x, i) => {
      const state = this.laserState(i);
      ctx.strokeStyle = L.color;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 9, L.y0, 18, 10);
      ctx.strokeRect(x - 9, L.y1 - 10, 18, 10);
      if (state === 'off') return;
      const live = state === 'on';
      if (live) {
        ctx.globalAlpha = 0.25; ctx.lineWidth = L.width * 2.4;
        ctx.beginPath(); ctx.moveTo(x, L.y0 + 10); ctx.lineTo(x, L.y1 - 10); ctx.stroke();
      }
      ctx.globalAlpha = live ? 1 : 0.35 + 0.3 * Math.sin(this.clock * 40);
      ctx.lineWidth = live ? L.width * 0.5 : 1;
      if (!live) ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.moveTo(x, L.y0 + 10); ctx.lineTo(x, L.y1 - 10); ctx.stroke();
      ctx.setLineDash([]);
    });
    ctx.restore();
  }

  _drawTram(ctx, x, y) {
    const T = D.tram, h = T.height / 2, w = T.length;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#ffdf90'; // headlights
    ctx.globalAlpha = 0.12;
    ctx.beginPath(); ctx.moveTo(8, -h * 0.5); ctx.lineTo(-190, -h * 1.1); ctx.lineTo(-190, h * 1.1); ctx.lineTo(8, h * 0.5); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#1a1004';
    ctx.strokeStyle = T.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.55); ctx.lineTo(26, -h); ctx.lineTo(w, -h); ctx.lineTo(w, h); ctx.lineTo(26, h); ctx.lineTo(0, h * 0.55);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) { const bx = 44 + i * 55; ctx.rect(bx, -h + 18, 42, h * 2 - 36); }
    ctx.stroke();
    ctx.fillStyle = '#ffdf90';
    ctx.fillRect(4, -h * 0.45, 7, 9); ctx.fillRect(4, h * 0.45 - 9, 7, 9);
    ctx.restore();
  }

  _drawPress(ctx, p) {
    const P = D.press;
    const warn = this.powered && this._pressPhase(p) === 'warn';
    const jitter = warn ? Math.sin(this.clock * 70) * 3 : 0;
    ctx.save();
    ctx.strokeStyle = warn && Math.sin(this.clock * 30) > 0 ? '#fff' : P.color;
    ctx.fillStyle = '#1a1004';
    ctx.lineWidth = 2.5;
    this._pressRects(p).forEach((r, side) => {
      const x = r.x + jitter * (side ? -1 : 1);
      ctx.fillRect(x, r.y, r.w, r.h);
      ctx.strokeRect(x, r.y, r.w, r.h);
      ctx.beginPath(); // hazard stripes on its face
      const face = side ? x : x + r.w;
      const dir = side ? 1 : -1;
      for (let k = 0; k < 3; k++) { ctx.moveTo(face, r.y + k * 24 + 2); ctx.lineTo(face + dir * Math.min(18, r.w), r.y + k * 24 + 20); }
      ctx.stroke();
    });
    ctx.restore();
  }

  _drawDoor(ctx, d) {
    ctx.save();
    ctx.strokeStyle = d.open ? D.color : D.lock.color;
    ctx.fillStyle = '#14140a';
    ctx.lineWidth = 2.5;
    for (const r of this._doorRects(d)) {
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + r.w, r.y + r.h); ctx.moveTo(r.x + r.w, r.y); ctx.lineTo(r.x, r.y + r.h); ctx.stroke();
    }
    ctx.restore();
  }
}
