import { CATHEDRAL, BOSS, CANVAS } from '../../config.js';
import { BossPart } from '../boss.js';

// The inside of the Inquisitor's cathedral: the walls round the arena, what is set into
// them, and the pieces of art its bosses share (inquisitor.js, jailer.js). Look: CATHEDRAL.

export const SIDES = ['top', 'right', 'bottom', 'left'];

// Under everything in play: the rose window on the floor, then the four walls.
//  shut:  0 → 1 as they slide in          gone:  { x, y } 0 → 1 as a pair falls apart
//  dark:  { side: 0 → 1 } walls gone dark and cracked
export function drawCathedral(ctx, bounds, { shut = 1, gone = { x: 0, y: 0 }, dark = {}, clock = 0, color }) {
  const C = CATHEDRAL;
  const { width: w, height: h } = bounds;
  const floor = shut * (1 - Math.max(gone.x * 0.5, gone.y));
  if (floor > 0) {
    ctx.save();
    ctx.globalAlpha = C.floorAlpha * floor;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    drawRose(ctx, w / 2, h / 2, C.floorRadius, clock * C.floorSpin);
    ctx.restore();
  }
  const at = { top: [w, 0, 0, 0], right: [h, w, 0, Math.PI / 2], bottom: [w, w, h, Math.PI], left: [h, 0, h, -Math.PI / 2] };
  for (const side of SIDES) {
    const [len, x, y, a] = at[side];
    const f = gone[side === 'top' || side === 'bottom' ? 'y' : 'x'];
    if (f >= 1) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a); // the wall runs along +x, with +y into the arena
    ctx.translate(len / 2, -(1 - shut) * C.closeFrom - f * C.fallDrift);
    ctx.rotate(f * C.fallTilt);
    ctx.globalAlpha = (0.25 + 0.75 * shut) * (1 - f);
    drawWall(ctx, len, f, dark[side] ?? 0, clock);
    ctx.restore();
  }
}

// One wall, centred on x = 0: masonry courses, buttresses and stained-glass lancets.
// f > 0: falling, its bays drifting apart.
function drawWall(ctx, len, f, dark, clock) {
  const C = CATHEDRAL;
  const d = CATHEDRAL.inset;
  const bays = Math.round(len / C.bay);
  const bw = len / bays;
  ctx.strokeStyle = C.stoneColor;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < bays; i++) {
    const out = i - (bays - 1) / 2;
    ctx.save();
    ctx.translate(out * bw * (1 + f * C.fallSpread), f * C.fallDrift * 0.4 * Math.sin(i * 2.4));
    ctx.rotate(f * Math.sin(i * 1.7) * C.fallTwist);
    ctx.fillStyle = C.stoneFill;
    ctx.fillRect(-bw / 2, 0, bw, d);
    ctx.beginPath();
    ctx.moveTo(-bw / 2, d); ctx.lineTo(bw / 2, d);          // the face
    ctx.moveTo(-bw / 2, d * 0.22); ctx.lineTo(bw / 2, d * 0.22);
    ctx.moveTo(-bw / 2, 0); ctx.lineTo(-bw / 2, d);          // buttress
    ctx.moveTo(-bw / 2 + 6, d * 0.22); ctx.lineTo(-bw / 2 + 6, d);
    ctx.moveTo(bw / 2 - 6, d * 0.22); ctx.lineTo(bw / 2 - 6, d);
    ctx.stroke();
    // A pair of pointed windows, their tips toward the outside.
    for (const s of [-1, 1]) {
      const cx = s * bw * 0.19;
      const hw = bw * 0.12;
      ctx.beginPath();
      ctx.moveTo(cx - hw, d * 0.88);
      ctx.lineTo(cx - hw, d * 0.6);
      ctx.quadraticCurveTo(cx - hw, d * 0.4, cx, d * 0.3);
      ctx.quadraticCurveTo(cx + hw, d * 0.4, cx + hw, d * 0.6);
      ctx.lineTo(cx + hw, d * 0.88);
      ctx.closePath();
      ctx.save();
      ctx.fillStyle = C.glass[(i * 2 + (s > 0 ? 1 : 0)) % C.glass.length];
      ctx.globalAlpha *= C.glassAlpha * (1 - dark * C.darkGlass) * (0.8 + 0.2 * Math.sin(clock * 2 + i * 1.3 + s));
      ctx.fill();
      ctx.restore();
      ctx.stroke();
    }
    if (dark > 0) { // cracks across the bay
      ctx.save();
      ctx.strokeStyle = C.crackColor;
      ctx.globalAlpha *= dark;
      ctx.beginPath();
      ctx.moveTo(-bw * 0.4, d);
      ctx.lineTo(-bw * 0.1 * Math.sin(i * 3.1), d * 0.6);
      ctx.lineTo(bw * 0.15, d * 0.45);
      ctx.lineTo(bw * 0.3 * Math.cos(i * 2.3), 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
}

// Something set into a wall: it stays put whatever the pulpit does. Touching one is safe
// (`harmless`): the wall already throws the ship back.
export class WallPart extends BossPart {
  constructor(boss, { side, at, ...opts }) {
    super(boss, opts);
    this.side = side;
    this.at   = at;
    this.harmless = true;
    this.vel  = { x: 0, y: 0 };
    this.angle = { left: 0, right: Math.PI, top: Math.PI / 2, bottom: -Math.PI / 2 }[side]; // into the arena
  }

  place(boss, bounds) {
    if (!bounds) return;
    const { width: w, height: h } = bounds;
    const d = CATHEDRAL.inset + this.standOff;
    // Rides in with its wall.
    const slide = (1 - (boss.wallsIn ?? 1)) * CATHEDRAL.closeFrom;
    const k = d - slide;
    this.pos.x = { left: k, right: w - k }[this.side] ?? w * this.at;
    this.pos.y = { top: k, bottom: h - k }[this.side] ?? h * this.at;
  }

  get standOff() { return 0; }

  draw(ctx) {
    ctx.save();
    ctx.strokeStyle = this.hitFlash > 0 ? BOSS.hitFlashColor : this.color;
    ctx.translate(this.pos.x, this.pos.y); // never wraps: it's part of the edge
    ctx.rotate(this.angle);
    this.drawShape(ctx, this.radius);
    ctx.restore();
  }
}

// A horned head seen from above, snout into the arena (+x). charge: null, or 0 → 1 as it
// lights up to fire. look: { eyeColor, shotColor }.
export function drawGargoyle(ctx, r, charge, look) {
  ctx.fillStyle = CANVAS.background;
  ctx.beginPath();
  GARGOYLE.forEach((p, i) => (i ? ctx.lineTo(p.x * r, p.y * r) : ctx.moveTo(p.x * r, p.y * r)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const t = charge ?? 0;
  ctx.fillStyle = charge === null ? look.eyeColor : look.shotColor;
  ctx.globalAlpha *= charge === null ? 0.5 : 1;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.arc(r * 0.2, s * r * 0.3, 1.5 + 1.5 * t, 0, Math.PI * 2); ctx.fill();
  }
  if (t > 0) { ctx.beginPath(); ctx.arc(r * 1.05, 0, 1 + 5 * t, 0, Math.PI * 2); ctx.fill(); }
}

const GARGOYLE = [
  { x: 1.0, y: 0.15 }, { x: 0.45, y: 0.4 }, { x: 0.35, y: 0.95 }, { x: -0.1, y: 0.55 }, { x: -0.7, y: 0.7 },
  { x: -0.7, y: -0.7 }, { x: -0.1, y: -0.55 }, { x: 0.35, y: -0.95 }, { x: 0.45, y: -0.4 }, { x: 1.0, y: -0.15 },
];

// A rose window: rings, and petals between them.
export function drawRose(ctx, x, y, R, turn) {
  const n = 12;
  for (const k of [1, 0.94, 0.4, 0.14]) { ctx.beginPath(); ctx.arc(x, y, R * k, 0, Math.PI * 2); ctx.stroke(); }
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * R * 0.14, y + Math.sin(a) * R * 0.14);
    ctx.lineTo(x + Math.cos(a) * R * 0.4, y + Math.sin(a) * R * 0.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * R * 0.76, y + Math.sin(a) * R * 0.76, R * 0.17, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function ease(t) { return t * t * (3 - 2 * t); }

export function angleDiff(a, b) {
  const d = a - b;
  return Math.atan2(Math.sin(d), Math.cos(d));
}

// The pulpit, × radius, nose (+x) at the ship: a spired prow with a round back.
export const HULL = [
  { x: 1.0, y: 0 }, { x: 0.45, y: 0.22 }, { x: 0.35, y: 0.5 }, { x: 0.6, y: 0.62 }, { x: 0.1, y: 0.75 },
  { x: -0.45, y: 0.8 }, { x: -0.85, y: 0.5 }, { x: -0.95, y: 0 }, { x: -0.85, y: -0.5 }, { x: -0.45, y: -0.8 },
  { x: 0.1, y: -0.75 }, { x: 0.6, y: -0.62 }, { x: 0.35, y: -0.5 }, { x: 0.45, y: -0.22 },
];

// Her pulpit, with the rose window in its back. Stroke colour is set.
// charge: null, or 0 → 1 as a shot builds at the spire.
export function drawPulpit(ctx, x, y, r, { facing, clock, flash = false, charge = null, chargeColor }) {
  const W = CATHEDRAL.window;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(facing);
  const path = (pts) => {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x * r, p.y * r) : ctx.moveTo(p.x * r, p.y * r)));
  };
  path(HULL);
  ctx.closePath();
  ctx.fillStyle = CANVAS.background;
  ctx.fill();
  ctx.stroke();
  // Ribs from the spire back to the window.
  for (const s of [-1, 1]) {
    path([{ x: 0.95, y: 0 }, { x: 0.1, y: s * 0.32 }, { x: -0.35, y: s * 0.6 }]);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(-0.42 * r, 0);
  ctx.strokeStyle = flash ? BOSS.hitFlashColor : W.color;
  ctx.fillStyle = W.color;
  const wr = W.radius * r;
  ctx.save();
  ctx.globalAlpha *= 0.3 * (0.65 + 0.35 * Math.sin(clock * W.pulse));
  ctx.beginPath(); ctx.arc(0, 0, wr, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, wr, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + clock * W.spin;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * wr, Math.sin(a) * wr); ctx.stroke();
  }
  ctx.restore();
  if (charge !== null) {
    ctx.fillStyle = chargeColor;
    ctx.globalAlpha *= 0.3 + 0.7 * charge;
    ctx.beginPath(); ctx.arc(r, 0, 2 + 6 * charge, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
