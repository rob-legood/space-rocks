// PAY IT BACKWARD: the station door whose tier outlives a run. Once it's bought, every new
// campaign starts with its money and with the upgrade bay already open. A mixin (withTimeline):
// its methods run as part of Game and share its state (`this`), which Game._resetGame initialises.
//
// The money arrives in a second cinematic, straight after the campaign intro: Handout, below.
// The ship falls out of one wormhole and spins toward another through a river of rocks. A
// borrowed Mulligan appears, beams the money aboard, and throws the ship the rest of the way.
// Like the intro, its choreography is a set of pure functions of time (handoutPose, layRocks),
// so it plays the same at any frame rate and can be tested. Tunables: TIMELINE in config.js.

import { TIMELINE, INTRO, CANVAS, SHIP, WORMHOLE, COIN, HUD } from './config.js';
import UPGRADES from './upgrades.json' with { type: 'json' };
import { asteroidShape } from './intro.js';
import { Ship } from './entities/ship.js';
import { Wormhole } from './entities/wormhole.js';
import { Starfield } from './entities/starfield.js';
import { drawHourglass } from './entities/mulligan.js';
import { drawPolygon } from './utils/canvas.js';
import { parseTimeline } from './utils/save-data.js';
import { keyHint } from './utils/prompts.js';
import { playMusic, stopMusic } from './music.js';
import { playWarpIn, playWarpOut, playRewindLock, playRegrown, playCoinCollect, playWhoosh } from './audio.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth  = (k) => k * k * (3 - 2 * k);
const door    = UPGRADES.doors.find(d => d.id === TIMELINE.doorId);

// ── Choreography: pure functions of cinematic time t ─────────────────────────

const pathLength = (c) => Math.hypot(c.exit.x - c.entry.x, c.exit.y - c.entry.y);
const pathDir    = (c) => ({ x: (c.exit.x - c.entry.x) / pathLength(c), y: (c.exit.y - c.entry.y) / pathLength(c) });

// The ship: a straight drift from the entry wormhole, drawn back a little, then thrown at the exit.
export function handoutPose(t, c = TIMELINE) {
  const u       = Math.max(0, Math.min(t, c.windupTime) - c.emergeTime);
  const windup  = smooth(clamp01((t - c.windupTime) / c.windupDuration));
  const fling   = clamp01((t - c.windupTime - c.windupDuration) / c.flingDuration);
  const from    = u * c.driftSpeed - windup * c.windupPull;
  const along   = from + (pathLength(c) - from) * fling ** 2;
  const dir     = pathDir(c);
  const emerged = clamp01((t - c.emergeTime) / c.emergeDuration);
  const spun    = Math.max(0, t - c.emergeTime);
  return {
    x: c.entry.x + dir.x * along,
    y: c.entry.y + dir.y * along,
    angle: Math.atan2(dir.y, dir.x) + c.spinRate * (1 - Math.exp(-c.spinDecay * spun)) / c.spinDecay + c.flingSpin * fling ** 2,
    scale: emerged * (1 - clamp01((fling - c.shrinkFrom) / (1 - c.shrinkFrom))),
  };
}

// The device keeps station beside the drifting ship, and stays put once it has thrown it.
export function devicePos(t, c = TIMELINE) {
  const { x, y } = handoutPose(Math.min(t, c.windupTime), c);
  return { x: x + c.deviceOffset.x, y: y + c.deviceOffset.y };
}

// Share of the money aboard at time t.
export const paidShare = (t, c = TIMELINE) => clamp01((t - c.beamTime) / c.beamDuration);

// The rocks' paths: straight lines, each passing the ship at its own moment. A rock that would
// touch the ship, the device, a wormhole or an earlier rock is laid out again, or left out.
// shapeFor(size) returns an object with `extent`, the outline's largest radius, which is merged
// into the result along with vel, t0 and t1 (when it's on screen) and at(t) → { x, y }.
export function layRocks(shapeFor, c = TIMELINE, random = Math.random) {
  const between = ([a, b]) => a + random() * (b - a);
  const dir     = pathDir(c);
  const headOn  = Math.atan2(-dir.y, -dir.x);
  const step    = 1 / 30;
  const rocks   = [];

  const fits = (r) => {
    // Rocks against rocks: closest approach of two straight lines while both are about.
    for (const o of rocks) {
      const a = Math.max(r.t0, o.t0), b = Math.min(r.t1, o.t1);
      if (a > b) continue;
      const p = r.at(a), q = o.at(a);
      const d = { x: p.x - q.x, y: p.y - q.y };
      const v = { x: r.vel.x - o.vel.x, y: r.vel.y - o.vel.y };
      const vv = v.x * v.x + v.y * v.y;
      const u = vv ? Math.max(0, Math.min(b - a, -(d.x * v.x + d.y * v.y) / vv)) : 0;
      if (Math.hypot(d.x + v.x * u, d.y + v.y * u) < r.extent + o.extent + c.rockClear) return false;
    }
    for (let t = Math.max(0, r.t0); t <= Math.min(c.duration, r.t1); t += step) {
      const p = r.at(t);
      const hits = (q, radius) => Math.hypot(p.x - q.x, p.y - q.y) < r.extent + radius + c.rockClear;
      const pose = handoutPose(t, c);
      if (t >= c.emergeTime && pose.scale > 0 && hits(pose, SHIP.size)) return false;
      if (t >= c.deviceTime && hits(devicePos(t, c), c.deviceRadius * 1.4)) return false;
      if (hits(c.entry, WORMHOLE.radius) || hits(c.exit, WORMHOLE.radius)) return false;
    }
    return true;
  };

  for (let i = 0; i < c.rocks; i++) {
    for (let n = 0; n < c.rockTries; n++) {
      const shape = shapeFor(c.rockSizes[Math.floor(random() * c.rockSizes.length)]);
      const when  = (i + random()) / c.rocks * c.duration;
      const ship  = handoutPose(Math.min(when, c.windupTime), c);
      const way   = headOn + (random() * 2 - 1) * c.rockSpread;
      const speed = between(c.rockSpeed);
      const vel   = { x: Math.cos(way) * speed, y: Math.sin(way) * speed };
      const near  = c.rockGap[0] + random() ** 3 * (c.rockGap[1] - c.rockGap[0]); // mostly close calls
      const off   = (shape.extent + SHIP.size + near) * (random() < 0.5 ? -1 : 1);
      const px    = ship.x - Math.sin(way) * off;
      const py    = ship.y + Math.cos(way) * off;
      const at    = (t) => ({ x: px + vel.x * (t - when), y: py + vel.y * (t - when) });
      // The stretch of time it spends on screen: it can only leave each axis once.
      let t0 = -Infinity, t1 = Infinity;
      for (const [p, v, size] of [[px, vel.x, CANVAS.width], [py, vel.y, CANVAS.height]]) {
        const ends = [(-shape.extent - p) / v + when, (size + shape.extent - p) / v + when];
        t0 = Math.max(t0, Math.min(...ends));
        t1 = Math.min(t1, Math.max(...ends));
      }
      const rock = { ...shape, vel, t0, t1, at };
      if (t0 < t1 && fits(rock)) { rocks.push(rock); break; }
    }
  }
  return rocks;
}

// ── The cinematic ────────────────────────────────────────────────────────────

export class Handout {
  constructor(amount) {
    this.amount    = amount;
    this.paid      = 0;     // § aboard so far
    this.t         = 0;
    this.done      = false;
    this.starfield = new Starfield();
    this.ship      = new Ship(0, 0);
    this.rocks     = layRocks(asteroidShape);
    this.entry     = new Wormhole(TIMELINE.entry.x, TIMELINE.entry.y);
    this.exit      = new Wormhole(TIMELINE.exit.x, TIMELINE.exit.y);
    this._chimed   = 0;
    playMusic('introDrama');
  }

  // skip: Esc this frame. The money arrives either way.
  update(dt, { skip = false } = {}) {
    if (this.done) return;
    const T = TIMELINE;
    const prev = this.t;
    const t = (this.t += dt);
    const crossed = (when) => prev < when && t >= when;

    if (crossed(T.emergeTime)) playWarpIn();
    if (crossed(T.deviceTime)) playRegrown();
    if (crossed(T.beamTime))   playRewindLock();
    if (crossed(T.windupTime)) playRewindLock();
    if (crossed(T.windupTime + T.windupDuration)) playWhoosh();
    if (crossed(T.windupTime + T.windupDuration + T.flingDuration * T.shrinkFrom)) playWarpOut();

    const share = paidShare(t);
    this.paid = Math.floor(this.amount * share);
    const chimes = Math.floor(share * T.chimes);
    if (chimes > this._chimed) {
      this._chimed = chimes;
      playCoinCollect(1 + 0.6 * share);
    }
    this.entry.update(dt);
    this.exit.update(dt);

    if (skip || t >= T.duration) {
      this.paid = this.amount;
      this.done = true;
      stopMusic();
    }
  }

  render(ctx) {
    const T = TIMELINE;
    const t = this.t;
    const openness = (open, close) =>
      Math.min(clamp01((t - open) / T.openDuration), 1 - clamp01((t - close) / T.closeDuration));

    ctx.save();
    ctx.fillStyle = CANVAS.background;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    this.starfield.draw(ctx);
    ctx.strokeStyle = CANVAS.stroke;
    ctx.lineWidth   = CANVAS.lineWidth;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';

    this.entry.draw(ctx, openness(T.entryOpen, T.entryClose));
    this.exit.draw(ctx, openness(T.exitOpen, T.exitClose));
    for (const r of this.rocks) {
      if (t < r.t0 || t > r.t1) continue;
      drawPolygon(ctx, r.shape, { ...r.at(t), angle: r.angle0 + r.rotVel * t });
    }

    const pose = handoutPose(t);
    this._renderBeam(ctx, pose);
    if (pose.scale > 0.01) {
      this.ship.pos   = { x: pose.x, y: pose.y };
      this.ship.angle = pose.angle;
      ctx.save();
      ctx.translate(pose.x, pose.y);
      ctx.scale(pose.scale, pose.scale);
      ctx.translate(-pose.x, -pose.y);
      this.ship.draw(ctx);
      ctx.restore();
    }
    this._renderDevice(ctx);
    this._renderAmount(ctx, pose);

    const fade = clamp01((t - T.fadeTime) / T.fadeDuration);
    if (fade > 0) {
      ctx.fillStyle = `rgba(0,0,0,${fade})`;
      ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    }
    ctx.font         = '13px "Courier New", monospace';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle    = 'rgba(255,255,255,0.3)';
    ctx.fillText(keyHint(INTRO.skipHint), CANVAS.width / 2, CANVAS.height - 30);
    ctx.restore();
  }

  // The borrowed Mulligan: no armour, gold instead of blue, its sand running out as it pays.
  _renderDevice(ctx) {
    const T = TIMELINE;
    const t = this.t;
    const thrown = T.windupTime + T.windupDuration;
    const here   = clamp01((t - T.deviceTime) / T.deviceFade);
    const alpha  = here * (1 - clamp01((t - thrown - T.deviceLinger) / T.deviceFade));
    if (alpha <= 0) return;
    const { x, y } = devicePos(t);
    ctx.save();
    ctx.translate(x, y);
    if (here < 1) { // a ring closes on it as it appears
      ctx.save();
      ctx.strokeStyle = T.deviceGlow;
      ctx.globalAlpha = here * 0.7;
      ctx.beginPath();
      ctx.arc(0, 0, T.deviceRadius + T.deviceRing * (1 - here), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const flicker = here < 1 ? 0.6 + 0.4 * Math.sin(t * 50) : 1;
    ctx.globalAlpha = alpha * flicker;
    ctx.rotate(t * T.deviceSpin);
    ctx.shadowColor = T.deviceGlow;
    ctx.shadowBlur  = 14;
    drawHourglass(ctx, T.deviceRadius, { color: T.deviceColor, sandColor: T.deviceSand, up: 1 - paidShare(t) });
    ctx.restore();
  }

  // The rippling double beam and the coins crossing it. It holds on through the windup.
  _renderBeam(ctx, pose) {
    const T = TIMELINE;
    const t = this.t;
    const thrown = T.windupTime + T.windupDuration;
    if (t < T.beamTime || t >= thrown) return;
    const from = devicePos(t);
    const dx = pose.x - from.x, dy = pose.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    ctx.save();
    ctx.strokeStyle = T.beamColor;
    ctx.globalAlpha = Math.min(0.8, (t - T.beamTime) * 4);
    ctx.lineWidth   = t >= T.windupTime ? 3 : CANVAS.lineWidth;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const f = i / 24;
        const w = side * Math.sin(f * Math.PI * 6 - t * 14) * T.beamWidth * Math.sin(f * Math.PI);
        ctx.lineTo(from.x + dx * f - dy / len * w, from.y + dy * f + dx / len * w);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle   = COIN.color;
    for (let i = 0; i < T.coins; i++) {
      // Spread over the beam so that the last one lands as the counter stops.
      const f = (t - T.beamTime - (i / (T.coins - 1)) * (T.beamDuration - T.coinFlight)) / T.coinFlight;
      if (f <= 0 || f >= 1) continue;
      ctx.beginPath();
      ctx.arc(from.x + dx * f, from.y + dy * f, T.coinRadius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // The running total over the ship, beside the § counter in the corner.
  _renderAmount(ctx, pose) {
    const T = TIMELINE;
    if (this.t < T.beamTime || this.t >= T.windupTime + T.windupDuration) return;
    ctx.save();
    ctx.font         = T.amountFont;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle    = COIN.color;
    ctx.fillText(`+${HUD.scoreSymbol}${this.paid}`, pose.x, pose.y + T.amountY);
    ctx.restore();
  }
}

// ── The Game's side of it ────────────────────────────────────────────────────

export const withTimeline = (Base) => class extends Base {
  // _timelineTier: the door's tier in every timeline, or null if it was never bought. It stays
  // in memory too, so it still works for this visit if the browser blocks storage.
  _loadTimeline() {
    let text = null;
    try { text = localStorage.getItem(TIMELINE.key); } catch { /* storage is blocked */ }
    this._timelineTier = parseTimeline(text, door.levels.length) ?? this._timelineTier ?? null;
  }

  // Give this run the stored tier, or store the run's if it's higher: the door never goes
  // down. Not in the dev sandbox, whose purchases don't count.
  _syncTimeline() {
    if (this._level === 0) return;
    this._loadTimeline(); // another tab may have bought more
    const mine = this._paidDoors[door.id] ? this._upgradeState[door.id] ?? 0 : -1;
    const tier = Math.max(mine, this._timelineTier ?? -1);
    if (tier < 0) return;
    this._paidDoors[door.id]    = true;
    this._upgradeState[door.id] = tier;
    if (tier === this._timelineTier) return;
    this._timelineTier = tier;
    try {
      localStorage.setItem(TIMELINE.key, JSON.stringify({ v: TIMELINE.version, tier }));
    } catch { /* storage is blocked */ }
  }

  // RESET CAMPAIGN and the dev key Shift+U: forget it, as in a browser that has never bought it.
  _clearTimeline() {
    this._timelineTier = null;
    try { localStorage.removeItem(TIMELINE.key); } catch { /* storage is blocked */ }
  }

  // A new campaign on level 1, once the door has ever been bought: the bay is already open,
  // with level 2's doors in it to buy. PAY IT BACKWARD itself stays bought (_syncTimeline). The money follows in the cinematic.
  _takeHeadStart() {
    if (this._timelineTier === null) return;
    this._headStart = true;
    this._revealDoors(false);
  }

  _startHandout() {
    this._handout = new Handout(this._getUpgradeValue(door.id));
    this._state   = 'timeline';
  }

  // Esc skips it, and the money arrives all the same.
  _updateHandout(dt, pausePressed) {
    this.input.consumeFire();
    this.input.consumeUp();
    this.input.consumeDown();
    this._handout.update(dt, { skip: pausePressed });
    this._score = this._handout.paid;
    if (!this._handout.done) return;
    this._handout = null;
    this._startStation();
  }

  _renderHandout(ctx) {
    this._handout.render(ctx);
    this._renderHUD(ctx);
  }
};
