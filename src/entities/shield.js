import { SHIELD } from '../config.js';
import { drawAtWrappedPositions } from '../utils/canvas.js';

// A damage-absorbing bubble that any entity can wear as `entity.shield`.
// The owner calls update(dt) from its own update and draw(ctx, owner, bounds) after drawing itself;
// the game's damage gate calls absorb() before touching the owner's hp.
export class Shield {
  // preset: a SHIELD.presets key. overrides: any SHIELD.defaults field, e.g. { hp: 4 }.
  constructor(preset = 'enemy', overrides = {}) {
    if (!(preset in SHIELD.presets)) throw new Error(`Unknown shield preset '${preset}'`);
    const cfg = { ...SHIELD.defaults, ...SHIELD.presets[preset], ...overrides };
    this.preset     = preset;
    this.max        = cfg.hp;
    this.hp         = cfg.hp;
    this.regenDelay = cfg.regenDelay;
    this.regenRate  = cfg.regenRate;
    this.color      = cfg.color;
    this.regenTimer = 0; // counts down from regenDelay after each hit
    this.flash      = 0;
  }

  get up() { return this.hp > 0; }

  // Takes a hit if the shield is up. Returns true if it absorbed the damage
  // (the whole hit: damage beyond the remaining shield hp does not spill into the owner).
  absorb(damage) {
    if (!this.up) return false;
    this.hp = Math.max(0, this.hp - damage);
    this.regenTimer = this.regenDelay;
    this.flash = SHIELD.flashDuration;
    return true;
  }

  update(dt) {
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt);
    if (this.hp >= this.max) return;
    if (this.regenTimer > 0) this.regenTimer = Math.max(0, this.regenTimer - dt);
    else this.hp = Math.min(this.max, this.hp + this.regenRate * dt);
  }

  draw(ctx, owner, bounds) {
    if (!this.up) return;
    const fraction = this.hp / this.max;
    const r = owner.radius + SHIELD.offset;
    const alpha = this.flash > 0      ? SHIELD.alphaFlash
                : this.regenTimer > 0 ? SHIELD.alphaWaiting
                : SHIELD.alphaMin + fraction * SHIELD.alphaRange;

    ctx.save();
    ctx.strokeStyle = this.flash > 0 ? SHIELD.flashColor : this.color;
    ctx.lineWidth   = SHIELD.lineWidth;
    ctx.globalAlpha = alpha;
    ctx.shadowColor = this.color;
    ctx.shadowBlur  = SHIELD.glowBlur;
    // The arc shrinks clockwise from 12 o'clock as the shield loses hp.
    drawAtWrappedPositions(owner.pos, r + SHIELD.lineWidth, bounds, (x, y) => {
      ctx.beginPath();
      ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + fraction * Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();
  }
}
