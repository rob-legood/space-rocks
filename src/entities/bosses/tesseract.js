// The Truth's shape: a turning tesseract, seen flat. A piece of it is a corner with half of each
// edge that meets there, so a missing piece leaves a hole. Used by the Truth Engine (truth.js)
// and by the chunk of it that turns up on the title screen (src/nightmare.js).

import { TRUTH } from '../../config.js';

// Corner n differs from corner n ^ 1, 2, 4 and 8 along one axis each: those are its edges.
export const TESSERACT = Array.from({ length: 16 }, (_, i) => [1, 2, 4, 8].map(b => (i & b ? 1 : -1)));

export const EDGES = [];
for (let i = 0; i < 16; i++) for (const b of [1, 2, 4, 8]) if (!(i & b)) EDGES.push([i, i | b]);

// Where the 16 corners are at `time` s, round (0, 0).
export function wirePoints(time, scale) {
  const W = TRUTH.wire;
  const a = time * W.spin, b = a * 0.7;
  const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
  return TESSERACT.map(([x, y, z, w]) => {
    const x1 = x * ca - w * sa, w1 = x * sa + w * ca;
    const y1 = y * cb - z * sb, z1 = y * sb + z * cb;
    const x2 = x1 * cb - y1 * sb, y2 = x1 * sb + y1 * cb;
    const k = scale * W.size / (W.depth - w1) * W.depth / (W.depth - z1);
    return { x: x2 * k, y: y2 * k };
  });
}

// Add corner c's piece to the path, moved by (ox, oy). reach: how much of each edge it has (0.5: its half).
export function tracePiece(ctx, points, c, ox, oy, reach = 0.5) {
  const p = points[c];
  for (const b of [1, 2, 4, 8]) {
    const q = points[c ^ b];
    ctx.moveTo(ox + p.x, oy + p.y);
    ctx.lineTo(ox + p.x + (q.x - p.x) * reach, oy + p.y + (q.y - p.y) * reach);
  }
}
