// NIGHTMARE CAMPAIGN: the campaign again, harder, unlocked by finishing it. A mixin
// (withNightmare): its methods run as part of Game and share its state (`this`).
//   _nightmare       this run is one (set by _resetGame; health rules in src/difficulty.js)
//   _nightmareState  null, 'unlocked' (the scene hasn't played yet) or 'revealed'
//   _reveal          the scene, while it plays
//
// The scene: back at the title screen, a chunk of the Truth drifts in, throws the new menu item
// together a letter at a time, and leaves, mending itself. The menu can't be used until it has
// gone; Esc skips it. Its choreography is a set of pure functions of time, like the intro's.
// Tunables: NIGHTMARE in config.js.

import { CANVAS, NIGHTMARE, TITLE_MENU } from './config.js';
import { wirePoints, tracePiece } from './entities/bosses/tesseract.js';
import { playStoneKnock, playShellBreak, playGravityWarn, playMenuSelect, playSparkCrackle, playRiftOpen } from './audio.js';

const TAU     = Math.PI * 2;
const R       = NIGHTMARE.reveal;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease    = (k) => k * k * (3 - 2 * k);
const during  = (t, [from, to]) => ease(clamp01((t - from) / (to - from)));
const LABEL   = TITLE_MENU.nightmareItem.label;
const LETTERS = [...LABEL].map((ch, slot) => ({ ch, slot })).filter(({ ch }) => ch !== ' ');

// Where item i of a title menu of n sits, on the canvas.
export function menuItemY(i, n) {
  const { itemY, itemSpacing } = n >= TITLE_MENU.tight.from ? TITLE_MENU.tight : TITLE_MENU;
  return CANVAS.height / 2 + itemY + i * itemSpacing;
}

// ── Choreography: pure functions of scene time t ─────────────────────────────

export const letterLands = (n) => R.lettersAt + n * R.letterEvery + R.letterFlight;
export const mendsAt     = (n) => (n < R.pieces ? 0 : R.firstMend + (n - R.pieces) * R.mendEvery); // when piece n is home

// The chunk's middle. y: the new item's height.
export function chunkPos(t, y) {
  const at = { x: R.hover.x, y };
  if (t < R.leave[0]) {
    const k = during(t, R.arrive);
    let kick = 0; // each letter thrown knocks it back a little
    for (let n = 0; n < LETTERS.length; n++) {
      const since = t - R.lettersAt - n * R.letterEvery;
      if (since > 0) kick += R.recoil * Math.exp(-since * 9);
    }
    return { x: R.from.x + (at.x - R.from.x) * k + kick, y: R.from.y + (at.y - R.from.y) * k + bob(t) * k };
  }
  // Slowly at first, then away over the top of the title.
  const k = clamp01((t - R.leave[0]) / (R.leave[1] - R.leave[0])) ** 1.6, j = 1 - k;
  const mix = (a, via, b) => a * j * j + via * 2 * j * k + b * k * k;
  return { x: mix(at.x, R.leaveVia.x, R.leaveTo.x), y: mix(at.y, R.leaveVia.y, R.leaveTo.y) + bob(t) * j };
}

const bob = (t) => Math.sin(t * R.bobSpeed) * R.bob;

// How many of its 16 pieces are home.
export function piecesHome(t) {
  let n = 0;
  while (n < 16 && mendsAt(n) <= t) n++;
  return n;
}

// ── The scene ────────────────────────────────────────────────────────────────

export class Reveal {
  // before, after: the title menu without the new item, and with it.
  constructor(before, after) {
    this.before = before;
    this.after  = after;
    this.t      = 0;
    this.y      = menuItemY(after.indexOf(TITLE_MENU.nightmareItem), after.length);
  }

  get done() { return this.t >= R.duration; }

  update(dt) {
    const from = this.t;
    this.t += dt;
    const passed = (at) => from < at && this.t >= at;
    if (passed(R.arrive[0])) playGravityWarn();
    if (passed(R.gap[0])) playRiftOpen();
    LETTERS.forEach((_, n) => { if (passed(letterLands(n))) playStoneKnock(); });
    if (passed(R.slamAt)) playShellBreak();
    for (let n = R.pieces; n < 16; n++) if (passed(mendsAt(n)) && this.t < R.duration) playSparkCrackle();
  }

  // The menu, parting to make room, and the new item in the gap.
  drawMenu(ctx) {
    const t = this.t, cx = CANVAS.width / 2, k = during(t, R.gap);
    ctx.save();
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.font         = TITLE_MENU.itemFont;
    this.after.forEach((item, i) => {
      if (item === TITLE_MENU.nightmareItem) return;
      const old = menuItemY(this.before.indexOf(item), this.before.length);
      ctx.fillStyle = item.disabled ? TITLE_MENU.disabledColor : item.dimColor ?? TITLE_MENU.dimColor;
      ctx.fillText(item.label, cx, old + (menuItemY(i, this.after.length) - old) * k);
    });
    this._drawLetters(ctx, cx);
    ctx.restore();
  }

  _drawLetters(ctx, cx) {
    const t = this.t, width = ctx.measureText('M').width;
    const slam  = t - R.slamAt;
    const hit   = slam > 0 ? 1 - clamp01(slam / R.slamTime) : 0; // 1 → 0 through the slam
    const scale = 1 + (R.slamScale - 1) * hit * hit;
    ctx.save();
    ctx.translate(cx + Math.sin(t * 90) * R.slamShake * hit, this.y + Math.cos(t * 77) * R.slamShake * hit * 0.5);
    ctx.scale(scale, scale);
    ctx.shadowColor = R.letterColor;
    LETTERS.forEach(({ ch, slot }, n) => {
      const x     = (slot - (LABEL.length - 1) / 2) * width;
      const since = t - letterLands(n);
      if (since < -R.letterFlight) return;
      if (since < 0) { this._drawShard(ctx, x, n, 1 + since / R.letterFlight, cx); return; }
      const loose = slam < 0 ? R.shake : 0;
      ctx.shadowBlur = 10 + 26 * Math.max(hit, Math.exp(-since * 5));
      ctx.fillStyle  = since < 0.12 || slam >= 0 && slam < 0.1 ? R.flashColor : R.letterColor;
      ctx.fillText(ch, x + Math.sin(t * 31 + n * 2.1) * loose, Math.cos(t * 27 + n * 1.3) * loose);
      this._drawSparks(ctx, x, since, n, R.sparks);
    });
    if (slam > 0) LETTERS.forEach(({ slot }, n) => this._drawSparks(ctx, (slot - (LABEL.length - 1) / 2) * width, slam, n + 40, 4));
    ctx.restore();
  }

  // A letter on its way: a splinter of the chunk, spinning, drawn round the item's middle.
  _drawShard(ctx, x, n, k, cx) {
    const from = chunkPos(R.lettersAt + n * R.letterEvery, this.y);
    const fx = from.x - cx, fy = from.y - this.y;
    const side = n % 2 ? 1 : -1;
    const at = (q) => ({ x: fx + (x - fx) * q, y: fy * (1 - q) + Math.sin(q * Math.PI) * R.letterArc * side * (0.5 + (n * 0.37) % 0.5) });
    const e = k * k * (2 - k), p = at(e);
    ctx.save();
    ctx.strokeStyle = R.letterColor;
    ctx.shadowBlur  = 12;
    ctx.lineWidth   = CANVAS.lineWidth;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) { const q = at(Math.max(0, e - i * 0.03)); ctx.lineTo(q.x, q.y); }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.translate(p.x, p.y);
    ctx.rotate(k * R.letterSpin * side);
    ctx.fillStyle = R.color;
    ctx.beginPath();
    ctx.moveTo(10, 0); ctx.lineTo(-7, 5); ctx.lineTo(-4, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawSparks(ctx, x, since, seed, count) {
    if (since > R.sparkTime) return;
    const k = since / R.sparkTime;
    ctx.save();
    ctx.shadowBlur  = 0;
    ctx.fillStyle   = R.heartColor;
    ctx.globalAlpha = 1 - k;
    for (let i = 0; i < count; i++) {
      const a = (seed * 1.7 + i * 2.4) % TAU, d = R.sparkSpeed * (0.4 + (seed * 0.31 + i * 0.47) % 0.9) * since;
      ctx.fillRect(x + Math.cos(a) * d - 1, Math.sin(a) * d - 1, 2, 2);
    }
    ctx.restore();
  }

  // The chunk: the pieces it has left round its heart, and the ones coming back to it.
  drawChunk(ctx) {
    const t = this.t, { x, y } = chunkPos(t, this.y), size = R.hover.size;
    if (x > CANVAS.width + size * 2) return;
    const points = wirePoints(t, size);
    const W = [[-2, '#f36', 0.6], [2, '#3ef', 0.6], [0, R.color, 1]]; // its colours slip apart, as in the fight
    ctx.save();
    ctx.lineCap = 'round';
    const home = piecesHome(t);
    const r = size * 0.3 * (0.6 + 0.4 * home / 16) * (1 + 0.15 * Math.max(0, Math.sin(t * 8)) ** 6);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 2);
    glow.addColorStop(0, R.heartGlow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, r * 2, 0, TAU); ctx.fill();
    ctx.strokeStyle = R.heartColor;
    ctx.lineWidth   = 2;
    ctx.beginPath();
    for (let i = 0; i <= 30; i++) {
      const u = i / 15 - 1;
      ctx.lineTo(x + u * r, y + (Math.sin(u * 9 + t * 9) * 0.6 + Math.sin(u * 17 - t * 15) * 0.4) * (1 - u * u) * r * 0.7);
    }
    ctx.stroke();
    for (const [dx, color, alpha] of W) {
      for (let n = 0; n < 16; n++) {
        const since = t - mendsAt(n);
        if (since < -R.mendTime) break;
        const far = since < 0 ? ease(-since / R.mendTime) : 0; // 1: just turned up, 0: home
        const p = points[n], len = Math.hypot(p.x, p.y) || 1, out = far * size * R.mendFrom;
        const lit = n >= R.pieces && since >= 0 && since < R.mendFlash;
        ctx.globalAlpha = alpha * (1 - far);
        ctx.strokeStyle = lit ? R.heartColor : color;
        ctx.lineWidth   = lit ? 4 : CANVAS.lineWidth;
        ctx.beginPath();
        tracePiece(ctx, points, n, x + dx + p.x / len * out, y + p.y / len * out, 0.5 - 0.12 * far);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

// ── The Game's side of it ────────────────────────────────────────────────────

export const withNightmare = (Base) => class extends Base {
  // It stays in memory too, so it still works for this visit if the browser blocks storage.
  _loadNightmare() {
    let stored = null;
    try { stored = localStorage.getItem(NIGHTMARE.key); } catch { /* storage is blocked */ }
    this._nightmareState = ['unlocked', 'revealed'].includes(stored) ? stored : this._nightmareState ?? null;
  }

  _storeNightmare(state) {
    this._nightmareState = state;
    try { localStorage.setItem(NIGHTMARE.key, state); } catch { /* storage is blocked */ }
  }

  // The campaign has been finished.
  _unlockNightmare() {
    if (!this._nightmareState) this._storeNightmare('unlocked');
  }

  // RESET CAMPAIGN and the dev key Shift+U.
  _clearNightmare() {
    this._nightmareState = null;
    this._reveal = null;
    try { localStorage.removeItem(NIGHTMARE.key); } catch { /* storage is blocked */ }
  }

  // Dev (Shift+N): the scene again.
  _replayReveal() {
    this._storeNightmare('unlocked');
    this._reveal = null;
  }

  // On the title screen. Returns true while the scene has it.
  _updateReveal(dt, skip) {
    if (this._nightmareState !== 'unlocked') return false;
    this.input.consumeUp();
    this.input.consumeDown();
    this.input.consumeFire();
    if (!this._reveal) {
      const before = this._titleItems();
      const after  = [...before];
      after.splice(after.indexOf(TITLE_MENU.items[1]), 0, TITLE_MENU.nightmareItem);
      this._reveal = new Reveal(before, after);
    }
    this._reveal.update(dt);
    if (!skip && !this._reveal.done) return true;
    if (skip) playMenuSelect();
    this._reveal = null;
    this._storeNightmare('revealed');
    this._menuIndex = this._titleItems().indexOf(TITLE_MENU.nightmareItem);
    return true;
  }
};
