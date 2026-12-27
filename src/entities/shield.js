import { SHIELD } from '../config.js';
import { drawAtWrappedPositions } from '../utils/canvas.js';

const MODES = {
  bullets: ['absorb', 'deflect'],
  onRam:   ['kill', 'bounce'],
  cloud:   ['none', 'strip'],
  blast:   ['none', 'pop'],
  look:    ['ring', 'bubble'],
};

// Why a `shield` spawn option is invalid, or null if it's fine. Shared with scripts/level-data.mjs.
export function shieldSpecError(spec) {
  if (spec === undefined || spec === null || spec === 0) return null;
  if (typeof spec === 'number') return spec > 0 ? null : `shield hp must be > 0, got ${spec}`;
  if (typeof spec === 'string') return spec in SHIELD.presets ? null : `unknown shield preset '${spec}'`;
  if (typeof spec !== 'object' || Array.isArray(spec)) return `shield must be a preset name, a number or an object`;
  const { preset, ...overrides } = spec;
  if (preset !== undefined && !(preset in SHIELD.presets)) return `unknown shield preset '${preset}'`;
  for (const [key, value] of Object.entries(overrides)) {
    if (!(key in SHIELD.defaults)) return `unknown shield option '${key}'`;
    if (MODES[key] && !MODES[key].includes(value)) return `shield ${key} must be one of ${MODES[key].join(', ')}, got '${value}'`;
  }
  return null;
}

// A damage-absorbing bubble that an asteroid or hostile can wear as `entity.shield`.
// The game updates and draws every shield centrally (Game._shieldOwners) and its damage gate
// calls absorb() before touching the owner's hp.
export class Shield {
  // The `shield` spawn option: a preset name, an hp number (in `numberPreset`), or
  // { preset, ...overrides }. Returns null for no shield (undefined, null, 0).
  static fromSpec(spec, numberPreset = SHIELD.defaultPreset) {
    const error = shieldSpecError(spec);
    if (error) throw new Error(error);
    if (!spec) return null;
    if (typeof spec === 'number') return new Shield(numberPreset, { hp: spec });
    if (typeof spec === 'string') return new Shield(spec);
    const { preset = numberPreset, ...overrides } = spec;
    return new Shield(preset, overrides);
  }

  // preset: a SHIELD.presets key. overrides: any SHIELD.defaults field, e.g. { hp: 4 }.
  constructor(preset = SHIELD.defaultPreset, overrides = {}) {
    if (!(preset in SHIELD.presets)) throw new Error(`Unknown shield preset '${preset}'`);
    const cfg = { ...SHIELD.defaults, ...SHIELD.presets[preset], ...overrides };
    this.preset = preset;
    for (const key of Object.keys(SHIELD.defaults)) this[key] = cfg[key];
    this.max          = cfg.hp;          // `hp` itself is the live value
    this.shown        = cfg.hp;          // hits left, as drawn: eases to the real number
    this.regenTimer   = 0;               // counts down from regenDelay after each hit
    this.popped       = false;           // knocked to 0: waits `respawn` seconds (forever if 0)
    this.respawnTimer = 0;
    this.flash        = 0;
    this.hitAngle     = 0;               // rad, from the owner's centre, of the last hit (the dent)
    this.ramCooldown  = 0;
    this.time         = Math.random() * 100; // animation clock, offset so bubbles don't wobble in step
  }

  get up() { return !this.popped && this.hp > 0; }

  // Takes a hit if the shield is up. `angle` (rad, from the owner's centre) places the dent.
  // Returns null if the shield is down (the hit goes to the owner), else { popped } — the
  // whole hit is absorbed: damage beyond the remaining shield hp does not spill over.
  absorb(damage, angle = 0) {
    if (!this.up) return null;
    this.hp = Math.max(0, this.hp - damage);
    this.regenTimer = this.regenDelay;
    this.flash = SHIELD.flashDuration;
    this.hitAngle = angle;
    if (this.hp > 0) return { popped: false };
    this.pop();
    return { popped: true };
  }

  // Knocks the shield out (plasma clouds and blasts do this directly). Calling it on a popped
  // shield restarts the respawn wait, so a cloud holds a shield down while the owner is inside.
  pop() {
    this.hp = 0;
    this.shown = 0;
    this.popped = true;
    this.respawnTimer = this.respawn;
  }

  // Hits (of 1 damage) it will still stop.
  get hitsLeft() { return this.up ? Math.ceil(this.hp) : 0; }

  update(dt) {
    this._tick(dt);
    const step = SHIELD.brightenRate * dt;
    this.shown += Math.max(-step, Math.min(step, this.hitsLeft - this.shown));
  }

  _tick(dt) {
    this.time += dt;
    if (this.flash > 0)       this.flash       = Math.max(0, this.flash - dt);
    if (this.ramCooldown > 0) this.ramCooldown = Math.max(0, this.ramCooldown - dt);
    if (this.popped) {
      if (this.respawn <= 0) return; // gone for good
      this.respawnTimer -= dt;
      if (this.respawnTimer > 0) return;
      this.popped = false;           // regrows from 0, fading in
      this.regenTimer = 0;
    }
    if (this.hp >= this.max) return;
    if (this.regenTimer > 0) this.regenTimer = Math.max(0, this.regenTimer - dt);
    else this.hp = Math.min(this.max, this.hp + this.regenRate * dt);
  }

  // Outer radius of the bubble around `owner`: bullets and rams meet it here. Owners whose
  // outline pokes past their collision radius (jagged asteroids) give an `outerRadius`.
  radiusFor(owner) { return (owner.outerRadius ?? owner.radius) + SHIELD.offset; }

  // `visibility` (0–1) fades the shield with its owner, e.g. a cloaked stealth.
  draw(ctx, owner, bounds, visibility = 1) {
    if (!this.up || visibility <= 0) return;
    const t   = Math.min(1, this.shown / SHIELD.brightHp);
    const lit = (key) => SHIELD.dim[key] + (SHIELD.lit[key] - SHIELD.dim[key]) * t;
    const r = this.radiusFor(owner);
    const alpha = this.flash > 0 ? SHIELD.alphaFlash : lit('alpha');

    ctx.save();
    ctx.lineWidth   = lit('lineWidth');
    ctx.shadowColor = this.color;
    ctx.shadowBlur  = lit('glow');
    const reach = r + SHIELD.lit.lineWidth + (this.look === 'bubble' ? SHIELD.bubble.wobbleAmp : 0);
    drawAtWrappedPositions(owner.pos, reach, bounds, (x, y) => {
      const glow = ctx.createRadialGradient(x, y, r * 0.5, x, y, r); // brightest at the rim
      glow.addColorStop(0, 'transparent');
      glow.addColorStop(1, this.color);
      ctx.fillStyle   = glow;
      ctx.globalAlpha = lit('fill') * visibility;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha * visibility;
      if (this.look === 'bubble') this._drawBubble(ctx, x, y, r);
      else {
        ctx.strokeStyle = this.flash > 0 ? SHIELD.flashColor : this.color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
    ctx.restore();
  }

  // Soap bubble: a wobbly rim whose colour bands drift around it, dented where it was hit.
  _drawBubble(ctx, x, y, r) {
    const B = SHIELD.bubble;
    const [hueA, hueB] = this.hues;
    const flashT = this.flash / SHIELD.flashDuration;
    const steps = B.segments;
    const start = -Math.PI / 2;
    const span  = Math.PI * 2;
    const point = (theta) => {
      let rr = r + B.wobbleAmp * Math.sin(B.wobbleLobes * theta + this.time * B.wobbleSpeed);
      if (flashT > 0) rr -= B.dentDepth * flashT * Math.max(0, Math.cos(theta - this.hitAngle)) ** B.dentWidth;
      return [x + Math.cos(theta) * rr, y + Math.sin(theta) * rr];
    };
    let prev = point(start);
    for (let i = 1; i <= steps; i++) {
      const theta = start + span * (i / steps);
      const next  = point(theta);
      const mid   = theta - span / steps / 2;
      let off = Math.abs(mid - this.hitAngle) % (Math.PI * 2);
      if (off > Math.PI) off = Math.PI * 2 - off;
      const hot = flashT > 0 && off < B.highlightArc;
      const t   = 0.5 + 0.5 * Math.sin(mid + this.time * B.hueSpeed);
      ctx.strokeStyle = hot ? SHIELD.flashColor : `hsl(${hueA + (hueB - hueA) * t}, 90%, ${this.lightness}%)`;
      ctx.beginPath();
      ctx.moveTo(prev[0], prev[1]);
      ctx.lineTo(next[0], next[1]);
      ctx.stroke();
      prev = next;
    }
  }
}
