import { CHILD } from '../config.js';

// One of the Queen's freed brood: a drone in the friendly green, on the player's side.
// Drawn at the origin, nose along +x. `k`: scale.
export function drawChild(ctx, k = 1) {
  const r = CHILD.radius * k;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(-r * 0.4, -r * 0.65);
  ctx.lineTo(-r * 0.1, 0);
  ctx.lineTo(-r * 0.4, r * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}
