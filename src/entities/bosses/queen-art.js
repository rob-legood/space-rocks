import { QUEEN, BOSS } from '../../config.js';

// Her mouth, from radius r in: two rows of hooked fangs, uneven like a deep-sea fish's, a
// ring of small teeth turning in the throat, and drool. shut: 0 none → 1 they meet.
export function drawMaw(ctx, r, shut, clock, color, { drool = false } = {}) {
  if (shut <= 0 || r <= 1) return;
  const { teeth: n, toothColor, boneColor } = QUEEN.mouth;
  const uneven = (i) => 0.5 + 0.5 * Math.sin(i * 12.9 + 4); // the same every frame
  const tips = [];
  const row = (count, reach, turn, width, hook, fill) => {
    const half = Math.PI / count;
    for (let i = 0; i < count; i++) {
      const a = i * half * 2 + turn;
      const long = 0.5 + 0.5 * uneven(i + count);
      const len = r * (1 - Math.min(1, reach * (shut > 0.6 ? long + (1 - long) * (shut - 0.6) / 0.4 : long)));
      const tip = a + hook * (1 - len / r);
      const p = (ang, d) => [Math.cos(ang) * d, Math.sin(ang) * d];
      const mid = (r + len) / 2;
      ctx.beginPath();
      ctx.moveTo(...p(a - half * width, r));
      ctx.quadraticCurveTo(...p(a - half * width * 0.55, mid), ...p(tip, len));
      ctx.quadraticCurveTo(...p(a + half * width * 0.95, mid), ...p(a + half * width, r));
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.stroke();
      if (fill) tips.push(p(tip, len));
    }
  };
  ctx.save();
  const alpha = ctx.globalAlpha;
  ctx.strokeStyle = color;
  ctx.lineJoin = 'round';
  // The throat.
  ctx.globalAlpha = alpha * 0.6;
  ctx.lineWidth = 1;
  const throat = r * 0.4 * (1 - shut * 0.7);
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = i / 24 * Math.PI * 2 - clock * 1.5;
    const d = throat * (i % 2 ? 0.6 : 1);
    if (i) ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    else ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.stroke();
  // The back row, then the front one over it.
  ctx.globalAlpha = alpha * 0.55;
  row(n + 4, shut * 0.95, 0.2 - clock * 0.15, 0.7, -0.5, null);
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = color === BOSS.hitFlashColor ? color : boneColor;
  row(n, shut, 0, 0.6, 0.75, toothColor);
  ctx.strokeStyle = color;
  // Gums.
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = i / 60 * Math.PI * 2;
    const d = r * (1 + 0.03 * Math.sin(a * n + clock * 4));
    if (i) ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    else ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.stroke();
  if (drool) {
    ctx.globalAlpha = alpha * 0.45;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < n; i += 3) { // strands sagging between the fangs
      const [a, b] = [tips[i], tips[(i + 2) % n]];
      const sway = 0.65 + 0.1 * Math.sin(clock * 3 + i);
      ctx.moveTo(...a);
      ctx.quadraticCurveTo((a[0] + b[0]) / 2 * sway, (a[1] + b[1]) / 2 * sway + r * 0.08, ...b);
    }
    ctx.stroke();
  }
  ctx.restore();
}
