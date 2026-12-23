import { WALLS } from '../config.js';

// Turn `o` ({ pos, vel, radius }) back at any wall that is up (bounds.walls) and that it
// is touching. Returns the contact { x, y, nx, ny } (point on the wall, inward normal),
// or null when nothing was hit. Something caught deep inside a wall as it rises is pushed
// out at WALLS.pushSpeed instead of jumping. `restitution`: share of the speed into the
// wall it keeps. `minKick`: px/s it leaves the wall with at least.
export function bounceOffWalls(o, bounds, dt, { restitution = 1, minKick = 0 } = {}) {
  const w = bounds.walls;
  if (!w) return null;
  const r = o.outerRadius ?? o.radius;
  const push = (WALLS.pushSpeed + Math.hypot(o.vel.x, o.vel.y)) * dt;
  let hit = null;
  const axis = (k, size, on) => {
    if (!on) return;
    const lo = w.inset + r;
    const hi = size - w.inset - r;
    const n = o.pos[k] < lo ? 1 : o.pos[k] > hi ? -1 : 0; // inward
    if (!n) return;
    const edge = n > 0 ? lo : hi;
    o.pos[k] += n * Math.min(Math.abs(edge - o.pos[k]), push);
    const into = -o.vel[k] * n;
    if (into > 0) {
      o.vel[k] = n * Math.max(into * restitution, minKick);
      hit = { x: o.pos.x, y: o.pos.y, nx: k === 'x' ? n : 0, ny: k === 'y' ? n : 0 };
      hit[k] = n > 0 ? w.inset : size - w.inset;
    }
  };
  axis('x', bounds.width,  w.x);
  axis('y', bounds.height, w.y);
  return hit;
}
