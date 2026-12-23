// Distances in the toroidal world. bounds: { width, height, walls? }. walls: { x, y, inset }
// while the edges are energized (src/walls.js): an axis with its walls up doesn't wrap, so
// nothing reaches across that edge.

// Shortest offset from a to b.
export function wrappedDelta(a, b, bounds) {
  let x = b.x - a.x;
  let y = b.y - a.y;
  if (!bounds.walls?.x) {
    if (x >  bounds.width  / 2) x -= bounds.width;
    else if (x < -bounds.width  / 2) x += bounds.width;
  }
  if (!bounds.walls?.y) {
    if (y >  bounds.height / 2) y -= bounds.height;
    else if (y < -bounds.height / 2) y += bounds.height;
  }
  return { x, y };
}

export function circlesOverlap(a, b, bounds) {
  const { x, y } = wrappedDelta(a.pos, b.pos, bounds);
  const rSum = a.radius + b.radius;
  return x * x + y * y < rSum * rSum;
}
