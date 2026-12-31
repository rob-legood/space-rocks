// Campaign intro: the captain's-log text box, a scripted cinematic (the ship is
// clipped by a rock, spins out of control past several near misses and drifts
// into a wormhole), then the SPACE ROCKS title card. Game owns one Intro while
// _state === 'intro' and starts the station when intro.phase becomes 'done'.
//
// The choreography is a set of pure functions of cinematic time (driftPos,
// shipPose, buildRails), so it plays the same at any frame rate and the unit
// tests can check that the near misses really miss. Tunables: INTRO in config.js.

import { INTRO, CANVAS, SHIP, ASTEROID, STARS } from './config.js';
import { INTRO_TEXT } from './levels.js';
import { Ship } from './entities/ship.js';
import { Asteroid } from './entities/asteroid.js';
import { Wormhole } from './entities/wormhole.js';
import { Starfield } from './entities/starfield.js';
import { dialogPrompt, drawPolygon, paginateLines, wrapText } from './utils/canvas.js';
import { playMusic, stopMusic } from './music.js';
import { keyHint } from './utils/prompts.js';
import { playBang, playHit, playWarpOut, playWhoosh, playTitleSting, playMenuSelect } from './audio.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const rand    = ([a, b]) => a + Math.random() * (b - a);

// ── Choreography: pure functions of cinematic time t ─────────────────────────

// Where the ship is with no wormhole: a straight cruise, then knocked into a drift at hitTime.
export function driftPos(t, c = INTRO) {
  const pre = Math.min(t, c.hitTime);
  const post = Math.max(0, t - c.hitTime);
  return {
    x: c.shipStart.x + c.shipVel.x * pre + c.driftVel.x * post,
    y: c.shipStart.y + c.shipVel.y * pre + c.driftVel.y * post,
  };
}

const shipVelAt = (t, c) => (t < c.hitTime ? c.shipVel : c.driftVel);

export const wormholePos = (c = INTRO) => driftPos(c.wormholeAt, c);

// Ship pose at time t: position, angle (spinning after the hit) and scale
// (shrinking into the wormhole once the pull starts).
export function shipPose(t, c = INTRO) {
  let angle = Math.atan2(c.shipVel.y, c.shipVel.x);
  if (t > c.hitTime) {
    const u = t - c.hitTime;
    angle += c.spinRate * (1 - Math.exp(-c.spinDecay * u)) / c.spinDecay;
  }
  let { x, y } = driftPos(t, c);
  let scale = 1;
  if (t > c.pullTime) {
    const p    = clamp01((t - c.pullTime) / c.pullDuration);
    const ease = 1 - (1 - p) ** 2;
    const w    = wormholePos(c);
    x += (w.x - x) * ease;
    y += (w.y - y) * ease;
    scale = 1 - p;
  }
  return { x, y, angle, scale };
}

// The rocks' rails. shapeFor(size) returns an object with `extent` (the outline's max
// radius in px), which is merged into the rail along with kind and at(t) → {x, y}.
//   clip:  touches the ship at hitTime, then bounces off.
//   close: passes the ship `gap` px clear of its outline at time t (closest approach).
//   field: crosses the background in a straight line.
export function buildRails(shapeFor, c = INTRO) {
  const rails = [];
  const shipR = SHIP.size;

  {
    const shape = shapeFor(c.clipSize);
    const hit   = driftPos(c.hitTime, c);
    const n     = { x: Math.cos(c.clipFrom), y: Math.sin(c.clipFrom) };
    const d     = shape.extent + shipR - c.clipOverlap;
    const P     = { x: hit.x + n.x * d, y: hit.y + n.y * d };
    const vn    = Math.min(0, c.clipVel.x * n.x + c.clipVel.y * n.y); // < 0: closing on the ship
    const out   = { x: c.clipVel.x - (1 + c.clipBounce) * vn * n.x,
                    y: c.clipVel.y - (1 + c.clipBounce) * vn * n.y };
    rails.push({ ...shape, kind: 'clip', at: (t) => {
      const u = t - c.hitTime;
      const v = u < 0 ? c.clipVel : out;
      return { x: P.x + v.x * u, y: P.y + v.y * u };
    } });
  }

  for (const cc of c.closeCalls) {
    const shape = shapeFor(cc.size);
    const sp    = driftPos(cc.t, c);
    // Offset perpendicular to the rock's motion relative to the ship, so t is the closest approach.
    const sv    = shipVelAt(cc.t, c);
    const rel   = { x: cc.vel.x - sv.x, y: cc.vel.y - sv.y };
    const len   = Math.hypot(rel.x, rel.y);
    const d     = (shape.extent + shipR + cc.gap) * cc.side;
    const P     = { x: sp.x - (rel.y / len) * d, y: sp.y + (rel.x / len) * d };
    rails.push({ ...shape, kind: 'close', t: cc.t, at: (t) => ({
      x: P.x + cc.vel.x * (t - cc.t),
      y: P.y + cc.vel.y * (t - cc.t),
    }) });
  }

  for (const f of c.fieldRocks) {
    const shape = shapeFor(f.size);
    rails.push({ ...shape, kind: 'field', at: (t) => ({
      x: f.from.x + f.vel.x * (t - f.t0),
      y: f.from.y + f.vel.y * (t - f.t0),
    }) });
  }
  return rails;
}

// A real asteroid outline for a rail: the Asteroid entity's random shape and spin.
export function asteroidShape(size) {
  const a = new Asteroid(0, 0, size);
  const extent = Math.max(...a.shape.map((p) => Math.hypot(p.x, p.y)));
  return { extent, shape: a.shape, angle0: a.angle, rotVel: a.rotVel, color: a.color };
}

// Worst-case outline radius of a size (for tests): radius plus full jaggedness.
export const maxExtent = (size) => ASTEROID.sizes[size].radius * (1 + ASTEROID.jaggedness);

// ── The intro ────────────────────────────────────────────────────────────────

export class Intro {
  constructor() {
    this.phase      = 'text'; // 'text' | 'cinematic' | 'title' | 'done'
    this.page       = 0;      // captain's-log page showing
    this.pages      = 1;      // its page count, set by _renderTextBox
    this.t          = 0;      // cinematic time
    this.titleT     = 0;
    this.starfield  = new Starfield();
    this.starOffset = 0;
    this.ship       = new Ship(0, 0);
    this.rails      = buildRails(asteroidShape);
    this.wormhole   = null;
    this.particles  = [];
    this.shake      = 0;
    this.flash      = 0;
    this._smokeAccum   = 0;
    this._sputterOn    = false;
    this._sputterTimer = 0;
    playMusic('introCalm');
  }

  // fire: Space this frame (dismisses the text box). skip: Esc this frame (ends the intro).
  update(dt, { fire = false, skip = false } = {}) {
    if (this.phase === 'done') return;
    if (skip) {
      stopMusic();
      this.phase = 'done';
      return;
    }
    this.starOffset += INTRO.starDrift * dt;

    if (this.phase === 'text') {
      if (fire) {
        playMenuSelect();
        // SPACE turns the page; on the last page the cinematic starts.
        if (++this.page >= this.pages) {
          playMusic('introDrama');
          this.phase = 'cinematic';
        }
      }
      return;
    }
    if (this.phase === 'cinematic') { this._updateCinematic(dt); return; }

    this.titleT += dt;
    if (this.titleT >= INTRO.titleFadeIn + INTRO.titleHold + INTRO.titleFadeOut) this.phase = 'done';
  }

  _updateCinematic(dt) {
    const prev = this.t;
    const t    = (this.t += dt);
    const crossed = (when) => prev < when && t >= when;

    if (crossed(INTRO.hitTime)) this._onHit();
    for (const cc of INTRO.closeCalls) if (crossed(cc.t - INTRO.whooshLead)) playWhoosh();
    if (crossed(INTRO.pullTime)) playWarpOut();

    if (t >= INTRO.wormholeOpen) {
      if (!this.wormhole) {
        const w = wormholePos();
        this.wormhole = new Wormhole(w.x, w.y);
      }
      this.wormhole.update(dt);
    }

    this.shake *= Math.pow(INTRO.shakeDecay, dt);
    this.flash  = Math.max(0, this.flash - dt);

    const pose = shipPose(t);
    if (t < INTRO.hitTime) {
      this.ship.thrusting = true;
    } else if (t < INTRO.pullTime) {
      this._updateDamage(dt, pose);
    } else {
      this.ship.thrusting = false;
    }

    const drag = Math.pow(INTRO.particleDrag, dt);
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= drag;
      p.vy *= drag;
      p.age += dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.maxAge);

    if (t >= INTRO.duration) {
      stopMusic();
      playTitleSting();
      this.phase = 'title';
    }
  }

  // Engines sputter (with a spit of sparks each time they catch) and the hull trails smoke.
  _updateDamage(dt, pose) {
    this._sputterTimer -= dt;
    if (this._sputterTimer <= 0) {
      this._sputterOn    = !this._sputterOn;
      this._sputterTimer = rand(this._sputterOn ? INTRO.sputterOn : INTRO.sputterOff);
      if (this._sputterOn) {
        const sx = pose.x - Math.cos(pose.angle) * SHIP.size * 0.6;
        const sy = pose.y - Math.sin(pose.angle) * SHIP.size * 0.6;
        this._burst(sx, sy, 5, pose.angle + Math.PI, 0.8);
      }
    }
    this.ship.thrusting = this._sputterOn;

    this._smokeAccum += INTRO.smokeRate * dt;
    while (this._smokeAccum >= 1) {
      this._smokeAccum -= 1;
      const a = Math.random() * Math.PI * 2;
      const s = 8 + Math.random() * 20;
      this.particles.push({
        x: pose.x, y: pose.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        age: 0, maxAge: rand(INTRO.smokeAge), r: 1.5, grow: 5, color: INTRO.smokeColor,
      });
    }
  }

  _onHit() {
    playBang('medium');
    playHit();
    this.shake = INTRO.shakeAmount;
    this.flash = INTRO.flashDuration;
    const pose = shipPose(INTRO.hitTime);
    const x = pose.x + Math.cos(INTRO.clipFrom) * SHIP.size * 0.8;
    const y = pose.y + Math.sin(INTRO.clipFrom) * SHIP.size * 0.8;
    this._burst(x, y, INTRO.sparkCount);
  }

  // Sparks from (x, y): all round, or within ±spread rad of dir.
  _burst(x, y, count, dir = 0, spread = Math.PI) {
    for (let i = 0; i < count; i++) {
      const a = dir + (Math.random() * 2 - 1) * spread;
      const s = rand(INTRO.sparkSpeed);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        age: 0, maxAge: rand(INTRO.sparkAge), r: 1 + Math.random() * 1.5, grow: 0,
        color: INTRO.sparkColors[Math.floor(Math.random() * INTRO.sparkColors.length)],
      });
    }
  }

  // ── Rendering ──────────────────────────────────────────────────────────────

  render(ctx) {
    ctx.save();
    ctx.fillStyle = CANVAS.background;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

    if (this.phase === 'title' || this.phase === 'done') {
      this._renderTitle(ctx);
      ctx.restore();
      return;
    }

    if (this.shake > 0.3) {
      ctx.translate((Math.random() * 2 - 1) * this.shake, (Math.random() * 2 - 1) * this.shake);
    }
    this._renderStars(ctx);

    if (this.phase === 'text') this._renderTextBox(ctx);
    else this._renderCinematic(ctx);

    ctx.font         = '13px "Courier New", monospace';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle    = 'rgba(255,255,255,0.3)';
    ctx.fillText(keyHint(INTRO.skipHint), CANVAS.width / 2, CANVAS.height - 30);
    ctx.restore();
  }

  _renderStars(ctx) {
    const w = CANVAS.width;
    const sf = this.starfield;
    // Starfield.draw with a horizontal scroll: cruising through the warp lanes.
    ctx.save();
    ctx.fillStyle = `rgba(255,255,255,${STARS.alpha})`;
    for (const { x, y, r } of sf.stars) {
      ctx.beginPath();
      ctx.arc((((x - this.starOffset) % w) + w) % w, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderTextBox(ctx) {
    const pw     = INTRO.panelW;
    const innerW = pw - 44;
    const lineH  = 22;

    ctx.save();
    ctx.font = '15px "Courier New", monospace';
    const pages = paginateLines(wrapText(ctx, INTRO_TEXT.storytext, innerW), INTRO.maxLines);
    this.pages  = pages.length;
    const page  = Math.min(this.page, pages.length - 1);
    // Sized to the longest page, so the box holds still as the pages turn.
    const ph = 26 + 20 + 32 + 18 + Math.max(...pages.map((p) => p.length)) * lineH + 54;
    const px = (CANVAS.width - pw) / 2;
    const py = Math.max(16, (CANVAS.height - ph) / 2 - 24); // clear of the skip hint

    ctx.fillStyle   = 'rgba(0,8,18,0.92)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = INTRO.borderColor;
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(px, py, pw, ph);

    const innerX = px + 22;
    let curY = py + 26;
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'top';
    ctx.font         = '12px "Courier New", monospace';
    ctx.fillStyle    = INTRO.borderColor;
    ctx.fillText(INTRO.headerLabel, innerX, curY);
    curY += 20;

    ctx.font      = 'bold 20px "Courier New", monospace';
    ctx.fillStyle = CANVAS.stroke;
    ctx.fillText(INTRO_TEXT.title, innerX, curY);
    curY += 32;

    ctx.strokeStyle = 'rgba(68,170,255,0.25)';
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.moveTo(innerX, curY);
    ctx.lineTo(px + pw - 22, curY);
    ctx.stroke();
    curY += 18;

    ctx.font      = '15px "Courier New", monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    for (const line of pages[page]) {
      ctx.fillText(line, innerX, curY);
      curY += lineH;
    }

    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'bottom';
    ctx.font         = '14px "Courier New", monospace';
    ctx.fillStyle    = blink ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.2)';
    ctx.fillText(dialogPrompt(page, pages.length), px + pw / 2, py + ph - 14);
    ctx.restore();
  }

  _renderCinematic(ctx) {
    const t = this.t;
    ctx.save();
    ctx.strokeStyle = CANVAS.stroke;
    ctx.lineWidth   = CANVAS.lineWidth;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';

    if (this.wormhole) {
      const open  = clamp01((t - INTRO.wormholeOpen) / INTRO.openDuration);
      const close = 1 - clamp01((t - INTRO.closeTime) / INTRO.closeDuration);
      this.wormhole.draw(ctx, Math.min(open, close));
    }

    for (const r of this.rails) {
      const { x, y } = r.at(t);
      if (x < -r.extent || x > CANVAS.width + r.extent || y < -r.extent || y > CANVAS.height + r.extent) continue;
      ctx.save();
      if (r.color) ctx.strokeStyle = r.color;
      drawPolygon(ctx, r.shape, { x, y, angle: r.angle0 + r.rotVel * t });
      ctx.restore();
    }

    for (const p of this.particles) {
      ctx.globalAlpha = 1 - p.age / p.maxAge;
      ctx.fillStyle   = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + p.grow * (p.age / p.maxAge), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const pose = shipPose(t);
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

    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${INTRO.flashAlpha * this.flash / INTRO.flashDuration})`;
      ctx.fillRect(-20, -20, CANVAS.width + 40, CANVAS.height + 40);
    }
    const fade = clamp01((t - INTRO.fadeTime) / INTRO.fadeDuration);
    if (fade > 0) {
      ctx.fillStyle = `rgba(0,0,0,${fade})`;
      ctx.fillRect(-20, -20, CANVAS.width + 40, CANVAS.height + 40);
    }
    ctx.restore();
  }

  _renderTitle(ctx) {
    const { titleFadeIn: fin, titleHold: hold, titleFadeOut: fout } = INTRO;
    const tt    = this.titleT;
    const alpha = tt < fin ? tt / fin : tt < fin + hold ? 1 : clamp01(1 - (tt - fin - hold) / fout);
    ctx.save();
    ctx.globalAlpha  = alpha;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.font         = INTRO.titleFont;
    ctx.shadowColor  = INTRO.titleGlow;
    ctx.shadowBlur   = 24;
    ctx.fillStyle    = INTRO.titleColor;
    ctx.fillText(INTRO.titleText, CANVAS.width / 2, CANVAS.height / 2);
    ctx.restore();
  }
}
