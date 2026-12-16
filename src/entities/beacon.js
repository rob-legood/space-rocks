import { BEACON, HUD, PLATINUM, DILITHIUM } from '../config.js';
import { drawAtWrappedPositions, wrap } from '../utils/canvas.js';

// Fake distress beacon. Life cycle, driven by game.js:
//   'idle'      — pulsing cyan; tickHail() fills `progress` while the ship is in range
//   'springing' — red; `markers` show where the wave will land; springTimer counts down
//   'ambush'    — the wave is live (`members`); the jackpot drains with `elapsed`
//   'done'      — wave cleared and jackpot paid; game.js removes it
export class Beacon {
  constructor(x, y, opts = {}) {
    this.pos = { x, y };
    const angle = Math.random() * Math.PI * 2;
    const speed = opts.speed ?? BEACON.speed;
    this.vel = { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed };
    this.radius        = BEACON.radius;
    this.triggerRadius = opts.triggerRadius ?? BEACON.triggerRadius;
    this.hailTime      = opts.hailTime      ?? BEACON.hailTime;
    this.wave          = opts.wave          ?? [];
    this.jackpot = {
      coins:     opts.jackpotCoins     ?? BEACON.jackpotCoins,
      platinum:  opts.jackpotPlatinum  ?? BEACON.jackpotPlatinum,
      dilithium: opts.jackpotDilithium ?? BEACON.jackpotDilithium,
      drainTime: opts.jackpotDrainTime ?? BEACON.jackpotDrainTime,
      floor:     opts.jackpotFloor     ?? BEACON.jackpotFloor,
    };
    this.state       = 'idle';
    this.progress    = 0;   // hail bar, 0..1
    this.springTimer = 0;
    this.markers     = [];  // [{ x, y }] wave landing points
    this.members     = [];  // live wave entities
    this.elapsed     = 0;   // seconds since the wave landed
    this._pulse      = Math.random();
    this._pingTimer  = 0;
    this._blink      = 0;
  }

  get sprung() { return this.state !== 'idle'; }

  // Idle only. Returns 'sprung' on the frame the bar fills, 'ping' when a hail
  // beep is due (faster as the bar fills), otherwise null.
  tickHail(dt, inRange) {
    if (inRange) this.progress += dt / this.hailTime;
    else         this.progress -= dt / BEACON.hailDrainTime;
    this.progress = Math.max(0, Math.min(1, this.progress));
    if (this.progress >= 1) return 'sprung';
    if (!inRange) { this._pingTimer = 0; return null; }
    this._pingTimer -= dt;
    if (this._pingTimer <= 0) {
      this._pingTimer = BEACON.pingInterval + (BEACON.pingIntervalMin - BEACON.pingInterval) * this.progress;
      return 'ping';
    }
    return null;
  }

  spring(markers) {
    this.state       = 'springing';
    this.springTimer = BEACON.springTime;
    this.markers     = markers;
    this.vel         = { x: 0, y: 0 }; // hold still so the markers stay meaningful
  }

  // Fraction of the jackpot still on offer (1 → floor over drainTime).
  jackpotFraction() {
    const t = Math.min(1, this.elapsed / this.jackpot.drainTime);
    return 1 - (1 - this.jackpot.floor) * t;
  }

  // Current payout, in the min/max shape _spawnResources() expects.
  jackpotLoot() {
    const f = this.jackpotFraction();
    const coins     = Math.round(this.jackpot.coins     * f);
    const platinum  = Math.round(this.jackpot.platinum  * f);
    const dilithium = Math.round(this.jackpot.dilithium * f);
    return {
      minCoins: coins, maxCoins: coins,
      minPlatinum: platinum, maxPlatinum: platinum,
      minDilithium: dilithium, maxDilithium: dilithium,
    };
  }

  update(dt, bounds) {
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    wrap(this.pos, bounds.width, bounds.height);
    const hz = this.sprung ? BEACON.pulseHzMax
      : BEACON.pulseHz + (BEACON.pulseHzMax - BEACON.pulseHz) * this.progress;
    this._pulse += dt * hz;
    this._blink += dt * BEACON.markerBlinkHz;
    if (this.state === 'ambush') this.elapsed += dt;
  }

  draw(ctx, bounds) {
    const color = this.sprung ? BEACON.trapColor : BEACON.color;
    const s = BEACON.size;
    drawAtWrappedPositions(this.pos, this.triggerRadius, bounds, (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = color;
      ctx.fillStyle   = color;

      // Trigger radius: faint dashed circle while idle.
      if (this.state === 'idle') {
        ctx.save();
        ctx.globalAlpha = BEACON.triggerRingAlpha;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, this.triggerRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Expanding pulse rings.
      if (this.state !== 'ambush') {
        for (let i = 0; i < BEACON.pulseRings; i++) {
          const t = (this._pulse + i / BEACON.pulseRings) % 1;
          ctx.save();
          ctx.globalAlpha = 0.6 * (1 - t);
          ctx.beginPath();
          ctx.arc(0, 0, s + t * BEACON.pulseMaxRadius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Hail progress arc.
      if (this.state === 'idle' && this.progress > 0) {
        ctx.save();
        ctx.lineWidth = BEACON.hailRingWidth;
        ctx.beginPath();
        ctx.arc(0, 0, s + BEACON.hailRingGap, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.progress);
        ctx.stroke();
        ctx.restore();
      }

      // Body: diamond with an antenna mast and a blinking tip.
      ctx.save();
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.6, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.6, 0);
      ctx.closePath();
      ctx.moveTo(-s * 0.6, 0);
      ctx.lineTo(s * 0.6, 0);
      ctx.moveTo(0, -s);
      ctx.lineTo(0, -s - BEACON.antennaLength);
      ctx.stroke();
      if ((this._pulse % 1) < 0.5) {
        ctx.beginPath();
        ctx.arc(0, -s - BEACON.antennaLength, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();
    });

    // Jackpot readout: drawn once (not wrapped) and kept fully on screen.
    if (this.state === 'ambush') this._drawJackpot(ctx, bounds);

    // Telegraph markers where the wave will land.
    if (this.state === 'springing') {
      const r = BEACON.markerRadius;
      const alpha = (this._blink % 1) < 0.5 ? 1 : BEACON.markerDimAlpha;
      for (const m of this.markers) {
        drawAtWrappedPositions(m, r, bounds, (x, y) => {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = BEACON.trapColor;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.moveTo(x - r * 0.5, y - r * 0.5);
          ctx.lineTo(x + r * 0.5, y + r * 0.5);
          ctx.moveTo(x + r * 0.5, y - r * 0.5);
          ctx.lineTo(x - r * 0.5, y + r * 0.5);
          ctx.stroke();
          ctx.restore();
        });
      }
    }
  }

  // Jackpot readout above the beacon, or below it when the beacon hugs the top
  // edge; clamped horizontally so the text never wraps across the screen.
  _drawJackpot(ctx, bounds) {
    const f = this.jackpotFraction();
    const loot = this.jackpotLoot();
    const w = BEACON.jackpotBarWidth;
    const m = BEACON.jackpotEdgeMargin;
    const above = this.pos.y - BEACON.jackpotOffset;
    const y = above > m ? above : this.pos.y + BEACON.jackpotOffset + BEACON.jackpotBarGap;
    const x = Math.max(m + w / 2, Math.min(bounds.width - m - w / 2, this.pos.x));
    ctx.save();
    ctx.translate(x, 0);
    ctx.font         = BEACON.jackpotFont;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle    = BEACON.jackpotColor;
    ctx.strokeStyle  = BEACON.jackpotColor;
    const worth = loot.minCoins + loot.minPlatinum * PLATINUM.value + loot.minDilithium * DILITHIUM.value;
    ctx.fillText(`JACKPOT ${HUD.scoreSymbol}${worth}`, 0, y);
    const by = y + BEACON.jackpotBarGap;
    ctx.lineWidth = 1;
    ctx.strokeRect(-w / 2, by, w, BEACON.jackpotBarHeight);
    ctx.fillRect(-w / 2, by, w * f, BEACON.jackpotBarHeight);
    ctx.restore();
  }
}
