// Weapon heat: every shot warms the cannon, and at the HEAT SINK door's limit it overheats and
// goes offline until it has cooled all the way down, at the COOLANT door's rate. A mixin: its
// methods run as part of Game and share its state.
//   _heat        shots' worth of heat in the cannon
//   _overheated  true while it is offline, cooling

import { HEAT } from './config.js';
import { playOverheat, playCooled } from './audio.js';

export const withHeat = (Base) => class extends Base {
  _clearHeat() {
    this._heat       = 0;
    this._overheated = false;
  }

  // One shot fired. The last one it can take still goes out.
  _heatShot() {
    this._heat += 1;
    if (this._heat < this._getUpgradeValue('heatSink')) return;
    this._overheated = true;
    this._spawnBossSparks({ at: { ...this.ship.pos }, count: HEAT.sparks, color: HEAT.hotColor });
    playOverheat();
  }

  // It cools after a short pause in firing, or at once when it has overheated.
  _coolWeapons(dt) {
    if (!this._overheated && this._fireTimer < HEAT.coolDelay) return;
    this._heat = Math.max(0, this._heat - this._getUpgradeValue('coolant') * dt);
    if (this._overheated && this._heat <= 0) {
      this._overheated = false;
      playCooled();
    }
  }

  // A small bar under the ship once the cannon is warm. It flashes while offline.
  _renderHeat(ctx) {
    const share = Math.min(1, this._heat / this._getUpgradeValue('heatSink'));
    if (this._inPlasma || (!this._overheated && share < HEAT.showFrom)) return; // the plasma label sits there
    const B = HEAT.bar;
    const x = this.ship.pos.x - B.width / 2;
    const y = this.ship.pos.y + B.offset;
    ctx.save();
    ctx.fillStyle = B.backColor;
    ctx.fillRect(x, y, B.width, B.height);
    ctx.fillStyle = this._overheated || share >= HEAT.hotFrom ? HEAT.hotColor : HEAT.warmColor;
    ctx.fillRect(x, y, B.width * share, B.height);
    if (this._overheated) {
      const cycle = this._heat / this._getUpgradeValue('coolant') * HEAT.flashHz; // runs off the time left
      ctx.globalAlpha  = cycle % 1 < 0.5 ? 1 : 0.45;
      ctx.font         = B.font;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(HEAT.label, this.ship.pos.x, y + B.height + B.labelGap);
    }
    ctx.restore();
  }
};
