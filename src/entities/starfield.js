import { STARS, CANVAS } from '../config.js';

export class Starfield {
  constructor() {
    this.stars = Array.from({ length: STARS.count }, () => ({
      x: Math.random() * CANVAS.width,
      y: Math.random() * CANVAS.height,
      r: STARS.minRadius + Math.random() * (STARS.maxRadius - STARS.minRadius),
    }));
  }

  // zoom < 1 pulls the field back around the screen centre (the boss arena camera).
  // The pattern tiles, so the edges fill in as it shrinks.
  draw(ctx, zoom = 1) {
    const W = CANVAS.width, H = CANVAS.height;
    const tiles = zoom === 1 ? [0] : [-1, 0, 1];
    ctx.fillStyle = `rgba(255,255,255,${STARS.alpha})`;
    for (const { x, y, r } of this.stars) {
      for (const tx of tiles) {
        for (const ty of tiles) {
          const sx = W / 2 + (x + tx * W - W / 2) * zoom;
          const sy = H / 2 + (y + ty * H - H / 2) * zoom;
          if (sx < -r || sx > W + r || sy < -r || sy > H + r) continue;
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}
