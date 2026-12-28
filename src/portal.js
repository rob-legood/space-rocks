// DO NOT OPEN. EVER.: what is behind the door. The first time it opens, the doorway holds the
// title screen with ENDLESS MODE flickering on; then a portal opens over it onto another part
// of the multiverse, where a small game of Space Rocks plays itself. From then on, in every
// run, the door is open and shows only the game. ENDLESS MODE itself isn't built (FUTURE.md).
// A mixin (withPortal): its methods run as part of Game and share its state (`this`), which
// Game._resetGame initialises. Tunables: PORTAL in config.js.

import { PORTAL, SHOP, CANVAS, WORMHOLE, COIN, HUD, ASTEROID } from './config.js';
import { drawPolygon, drawAtWrappedPositions, wrap } from './utils/canvas.js';
import { circlesOverlap, wrappedDelta } from './utils/collision.js';
import { add, scale, fromAngle, magnitude } from './utils/vector.js';
import { playDoorBuzz, playRiftOpen } from './audio.js';

const TAU     = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const between = ([a, b]) => a + Math.random() * (b - a);

// ── The small game ───────────────────────────────────────────────────────────
// A ship that hunts the nearest rock, in a field the size of the doorway. Rocks split,
// one wave follows another, and it never ends. Positions are px in the field, from its top-left corner.

export class TinyGame {
  constructor() {
    this.bounds  = { width: PORTAL.fieldW, height: PORTAL.fieldH };
    this.score   = 0;
    this.deaths  = 0;
    this.rocks   = [];
    this.bullets = [];
    this.sparks  = [];
    this._waveT  = 0;     // s until the next wave, once the field is clear
    this._launch();
    this._wave();
  }

  get centre() { return { x: this.bounds.width / 2, y: this.bounds.height / 2 }; }

  _launch() {
    this.ship = { pos: this.centre, vel: { x: 0, y: 0 }, angle: Math.random() * TAU, radius: PORTAL.shipSize,
                  thrusting: false, reload: 0, safe: PORTAL.safeTime, gone: 0 };
  }

  _wave() {
    for (let i = 0; i < PORTAL.waveRocks; i++) { // in from the left and right edges
      this._addRock(0, { x: 0, y: Math.random() * this.bounds.height });
    }
  }

  _addRock(size, pos) {
    const radius = PORTAL.rockSizes[size];
    const n = PORTAL.rockPoints;
    const shape = Array.from({ length: n }, (_, i) =>
      fromAngle((i / n) * TAU, radius * (1 + (Math.random() * 2 - 1) * ASTEROID.jaggedness)));
    this.rocks.push({ size, radius, shape, pos: { ...pos }, vel: fromAngle(Math.random() * TAU, between(PORTAL.rockSpeed)),
                      angle: 0, spin: (Math.random() * 2 - 1) * PORTAL.rockSpin });
  }

  _burst(pos) {
    for (let i = 0; i < PORTAL.sparks; i++) {
      this.sparks.push({ pos: { ...pos }, vel: fromAngle(Math.random() * TAU, between(PORTAL.sparkSpeed)), life: PORTAL.sparkLife });
    }
  }

  _move(item, dt) {
    item.pos = add(item.pos, scale(item.vel, dt));
    wrap(item.pos, this.bounds);
  }

  update(dt) {
    for (const r of this.rocks) { this._move(r, dt); r.angle += r.spin * dt; }
    for (const list of [this.bullets, this.sparks]) {
      for (const b of list) { this._move(b, dt); b.life -= dt; }
    }
    this._updateShip(dt);

    for (const b of this.bullets) {
      const rock = this.rocks.find((r) => circlesOverlap(b, r, this.bounds));
      if (!rock) continue;
      b.life = 0;
      this.rocks.splice(this.rocks.indexOf(rock), 1);
      this.score += PORTAL.rockScore[rock.size];
      this._burst(rock.pos);
      if (rock.size < PORTAL.rockSizes.length - 1) for (let i = 0; i < 2; i++) this._addRock(rock.size + 1, rock.pos);
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
    this.sparks  = this.sparks.filter((s) => s.life > 0);

    if (this.rocks.length) { this._waveT = PORTAL.waveDelay; return; }
    this._waveT -= dt;
    if (this._waveT <= 0) this._wave();
  }

  _updateShip(dt) {
    const s = this.ship;
    if (s.gone > 0) {
      s.gone -= dt;
      if (s.gone <= 0) this._launch();
      return;
    }
    s.reload -= dt;
    s.safe   -= dt;
    s.thrusting = false;

    let target = null, gap = Infinity;
    for (const r of this.rocks) {
      const d = wrappedDelta(s.pos, r.pos, this.bounds);
      const clear = magnitude(d) - r.radius;
      if (clear < gap) { gap = clear; target = { d, r }; }
    }
    if (target) {
      const flight = magnitude(target.d) / PORTAL.bulletSpeed; // lead the shot
      const aim = add(target.d, scale(target.r.vel, flight));
      const turn = Math.atan2(aim.y, aim.x) - s.angle;
      const off = Math.atan2(Math.sin(turn), Math.cos(turn));
      s.angle += Math.max(-PORTAL.turnRate * dt, Math.min(PORTAL.turnRate * dt, off));
      const aimed = Math.abs(off) < PORTAL.aimWithin;
      if (aimed && gap < PORTAL.fireRange && s.reload <= 0) {
        s.reload = PORTAL.reload;
        const pos = add(s.pos, fromAngle(s.angle, s.radius));
        wrap(pos, this.bounds);
        this.bullets.push({ pos, vel: fromAngle(s.angle, PORTAL.bulletSpeed),
                            radius: PORTAL.bulletRadius, life: PORTAL.bulletLife });
      }
      s.thrusting = aimed && gap > PORTAL.chaseBeyond;
    }
    if (s.thrusting) s.vel = add(s.vel, fromAngle(s.angle, PORTAL.thrust * dt));
    s.vel = scale(s.vel, Math.pow(PORTAL.drag, dt));
    this._move(s, dt);

    if (s.safe <= 0 && this.rocks.some((r) => circlesOverlap(s, r, this.bounds))) {
      this._burst(s.pos);
      this.deaths += 1;
      s.gone = PORTAL.respawn;
    }
  }

  // Around (0, 0), the middle of the field.
  draw(ctx) {
    const { width, height } = this.bounds;
    ctx.save();
    ctx.translate(-width / 2, -height / 2);
    ctx.lineWidth   = 1;
    ctx.strokeStyle = PORTAL.rockColor;
    for (const r of this.rocks) {
      drawAtWrappedPositions(r.pos, r.radius * (1 + ASTEROID.jaggedness), this.bounds, (x, y) =>
        drawPolygon(ctx, r.shape, { x, y, angle: r.angle }));
    }
    ctx.fillStyle = CANVAS.stroke;
    for (const b of this.bullets) ctx.fillRect(b.pos.x - 0.75, b.pos.y - 0.75, 1.5, 1.5);
    for (const s of this.sparks) {
      ctx.globalAlpha = clamp01(s.life / PORTAL.sparkLife);
      ctx.fillRect(s.pos.x - 0.5, s.pos.y - 0.5, 1, 1);
    }
    ctx.globalAlpha = 1;

    const s = this.ship;
    const blink = s.safe > 0 && Math.floor(s.safe * PORTAL.blinkRate) % 2 === 1;
    if (s.gone <= 0 && !blink) {
      const k = s.radius;
      const hull = [{ x: k * 1.3, y: 0 }, { x: -k, y: k * 0.8 }, { x: -k * 0.5, y: 0 }, { x: -k, y: -k * 0.8 }];
      const flame = [{ x: -k * 0.8, y: k * 0.35 }, { x: -k * 2, y: 0 }, { x: -k * 0.8, y: -k * 0.35 }];
      drawAtWrappedPositions(s.pos, k * 2, this.bounds, (x, y) => {
        ctx.strokeStyle = CANVAS.stroke;
        drawPolygon(ctx, hull, { x, y, angle: s.angle });
        if (!s.thrusting) return;
        ctx.strokeStyle = PORTAL.flameColor;
        drawPolygon(ctx, flame, { x, y, angle: s.angle });
      });
    }
    ctx.font         = PORTAL.scoreFont;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle    = COIN.color;
    ctx.fillText(`${HUD.scoreSymbol} ${this.score}`, width / 2, PORTAL.scoreY);
    ctx.restore();
  }
}

// ── The doorway ──────────────────────────────────────────────────────────────

// How lit ENDLESS MODE is, t s after the door was opened: dark, a halogen flicker, then on.
export function endlessGlow(t) {
  let at = PORTAL.flickerTime;
  if (t < at) return 0;
  for (const [d, level] of SHOP.flickerPattern) {
    at += d;
    if (t < at) return level;
  }
  return 1;
}

// The portal's edge: a rounded box that ripples. `size` 0–1 is how far it has opened.
function tracePortal(ctx, w, h, size, t, inset = 0) {
  const { rimPower, rimRipple } = PORTAL;
  const round = (v) => Math.sign(v) * Math.abs(v) ** (2 / rimPower);
  ctx.beginPath();
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * TAU;
    const ripple = rimRipple * (Math.sin(a * 3 + t * 2.3 + inset) + Math.sin(a * 5 - t * 3.1)) / 2;
    ctx.lineTo(round(Math.cos(a)) * (w / 2 - rimRipple - inset + ripple) * size,
               round(Math.sin(a)) * (h / 2 - rimRipple - inset + ripple) * size);
  }
  ctx.closePath();
}

export class PortalRoom {
  constructor() {
    this.game    = new TinyGame();
    this.t       = 0;
    this.revealT = null; // s since the door was first opened, or null once that show is over
  }

  update(dt) {
    this.t += dt;
    this.game.update(dt);
    if (this.revealT === null) return;
    const before = this.revealT;
    this.revealT += dt;
    if (before < PORTAL.flickerTime && this.revealT >= PORTAL.flickerTime) {
      playDoorBuzz(SHOP.flickerPattern, SHOP.flickerRise, SHOP.flickerHold, SHOP.flickerFade);
    }
    if (before < PORTAL.portalTime && this.revealT >= PORTAL.portalTime) playRiftOpen();
    if (this.revealT >= PORTAL.portalTime + PORTAL.portalDuration) this.revealT = null;
  }

  // The caller clips to the doorway.
  draw(ctx, { x, y, w, h }) {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.fillStyle = CANVAS.background;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    let size = 1;
    if (this.revealT !== null) {
      this._drawTitle(ctx, h);
      const k = clamp01((this.revealT - PORTAL.portalTime) / PORTAL.portalDuration);
      size = k * k * (3 - 2 * k);
    }
    if (size > 0) this._drawPortal(ctx, w, h, size);
    ctx.restore();
  }

  _drawTitle(ctx, h) {
    const glow = endlessGlow(this.revealT);
    ctx.save();
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    for (const { text, y, font, color, endless } of PORTAL.title) {
      ctx.font      = font;
      ctx.fillStyle = color;
      ctx.fillText(text, 0, y * h);
      if (!endless || !glow) continue;
      ctx.save();
      ctx.globalAlpha = glow;
      ctx.fillStyle   = CANVAS.stroke;
      ctx.shadowColor = WORMHOLE.innerColor;
      ctx.shadowBlur  = PORTAL.glowBlur;
      ctx.fillText(`> ${text} <`, 0, y * h);
      ctx.restore();
    }
    ctx.restore();
  }

  _drawPortal(ctx, w, h, size) {
    ctx.save();
    tracePortal(ctx, w, h, size, this.t);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = PORTAL.spaceColor;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.scale(size, size);
    this.game.draw(ctx);
    ctx.restore();
    ctx.lineWidth = 1.5;
    ctx.shadowBlur = PORTAL.glowBlur;
    for (const [color, inset] of [[WORMHOLE.innerColor, 0], [WORMHOLE.outerColor, 2]]) {
      tracePortal(ctx, w, h, size, this.t, inset);
      ctx.strokeStyle = ctx.shadowColor = color;
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ── The Game's side of it ────────────────────────────────────────────────────

export const withPortal = (Base) => class extends Base {
  // Once opened, the door is open in every run. _portalOpened keeps that in memory too, so it
  // still works for this visit if the browser blocks storage. The dev sandbox doesn't count.
  _syncPortal() {
    if (this._level === 0) return;
    try { this._portalOpened ||= localStorage.getItem(PORTAL.key) === PORTAL.stored; } catch { /* storage is blocked */ }
    if (this._paidDoors[PORTAL.doorId] && !this._portalOpened) {
      this._portalOpened = true;
      try { localStorage.setItem(PORTAL.key, PORTAL.stored); } catch { /* storage is blocked */ }
    }
    if (this._portalOpened) this._paidDoors[PORTAL.doorId] = true;
  }

  // RESET CAMPAIGN and the dev key Shift+U: forget it, as in a browser that has never opened it.
  _clearPortal() {
    this._portalOpened = false;
    try { localStorage.removeItem(PORTAL.key); } catch { /* storage is blocked */ }
  }

  // Bought open for the first time ever: the title screen comes before the portal.
  _openPortal() {
    this._portalRoom.revealT = 0;
    this._syncPortal();
  }

  // The room's intro text waits for the portal, so it doesn't give the show away.
  _updatePortal(dt, door) {
    const before = this._portalRoom.revealT;
    this._portalRoom.update(dt);
    if (before !== null && before < PORTAL.portalTime && this._portalRoom.revealT >= PORTAL.portalTime) this._showRoomIntro(door);
  }
};
