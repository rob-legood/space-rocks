// Reusable canvas helpers. Each entity calls drawPolygon with its local-space
// shape; the helper handles translation/rotation. This keeps entity files
// focused on game logic rather than ctx bookkeeping.

import { DIALOG } from '../config.js';
import { keyHint } from './prompts.js';

export function drawPolygon(ctx, points, { x, y, angle = 0, scale = 1, fill = null } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (scale !== 1) ctx.scale(scale, scale);

  ctx.beginPath();
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.stroke();

  ctx.restore();
}

// Draw an entity at its position and at any mirror positions needed so it
// smoothly slides through screen edges. radius is the max extent of the shape
// from its centre (used as the threshold for generating ghost copies). An axis with
// its walls up (bounds.walls) doesn't wrap, so it gets no ghosts.
export function drawAtWrappedPositions(pos, radius, bounds, drawFn) {
  const xs = [pos.x];
  if (!bounds.walls?.x) {
    if (pos.x - radius < 0)             xs.push(pos.x + bounds.width);
    if (pos.x + radius > bounds.width)  xs.push(pos.x - bounds.width);
  }

  const ys = [pos.y];
  if (!bounds.walls?.y) {
    if (pos.y - radius < 0)             ys.push(pos.y + bounds.height);
    if (pos.y + radius > bounds.height) ys.push(pos.y - bounds.height);
  }

  for (const x of xs) {
    for (const y of ys) {
      drawFn(x, y);
    }
  }
}

// Toroidal screen wrap — mutates pos in place. An axis with its walls up (bounds.walls)
// doesn't wrap: bounceOffWalls turns things back there instead.
export function wrap(pos, bounds) {
  const { width, height, walls } = bounds;
  if (!walls?.x) {
    if (pos.x < 0) pos.x += width;
    else if (pos.x > width) pos.x -= width;
  }
  if (!walls?.y) {
    if (pos.y < 0) pos.y += height;
    else if (pos.y > height) pos.y -= height;
  }
}

// Word-wrap text to maxWidth using the ctx's current font. '\n' starts a new
// paragraph line (story text uses '\n\n', which leaves a blank line between).
export function wrapText(ctx, text, maxWidth) {
  const lines = [];
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(' ');
    let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    lines.push(line);
  }
  return lines;
}

// Split wrapText's lines into pages of at most maxLines. A page breaks between
// paragraphs ('' lines) when the next paragraph won't fit; only a paragraph too
// long for a page of its own is split mid-way. Pages never start or end blank.
export function paginateLines(lines, maxLines) {
  const limit = Math.max(1, maxLines);
  const paras = [];
  let cur = [];
  for (const line of lines) {
    if (line === '') { if (cur.length) paras.push(cur); cur = []; }
    else cur.push(line);
  }
  if (cur.length) paras.push(cur);

  const pages = [];
  let page = [];
  for (let para of paras) {
    const gap = page.length ? 1 : 0;
    if (page.length + gap + para.length > limit && page.length) {
      pages.push(page);
      page = [];
    } else if (gap) {
      page.push('');
    }
    while (para.length > limit) {
      pages.push(para.slice(0, limit));
      para = para.slice(limit);
    }
    page.push(...para);
  }
  if (page.length || !pages.length) pages.push(page);
  return pages;
}

// The prompt under a paged dialog box, for page (0-based) of pages.
export function dialogPrompt(page, pages) {
  const fill = (t) => keyHint(t).replace('{page}', page + 1).replace('{pages}', pages);
  if (pages <= 1) return keyHint(DIALOG.promptLast);
  return fill(page < pages - 1 ? DIALOG.promptNext : DIALOG.promptPaged);
}
