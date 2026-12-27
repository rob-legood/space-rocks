// THE BUBBLE (station door): a shield for the player's ship that takes a fixed number of hits.
// A mixin: its methods run as part of Game and share its state. The bubble is the same Shield
// component the rocks and hostiles wear (src/entities/shield.js), held in `ship.shield`, which
// Game._clearField empties.
//
// It never recharges in flight: it is filled at launch and whenever a lost ship is replaced.
// It doesn't make the ship any bigger to hit. A black hole's core and a plasma cloud's
// exposure kill straight through it, and inside a plasma cloud it's offline.

import { SHIP_SHIELD, HUD, REWIND, BROOD, CANVAS } from './config.js';
import { Shield } from './entities/shield.js';
import { playShieldBounce } from './audio.js';

export const withShipShield = (Base) => class extends Base {
  _shipShieldOwned() { return !!this._paidDoors.shipShield; }

  // A full bubble, if the door has been bought.
  _chargeShipShield() {
    this.ship.shield = this._shipShieldOwned()
      ? new Shield(SHIP_SHIELD.preset, { ...SHIP_SHIELD.overrides, hp: this._getUpgradeValue('shipShield') })
      : null;
  }

  _shipShieldUp() { return !!this.ship.shield?.up && !this._inPlasma; }

  // Something lethal touched the ship: the bubble takes it, or the ship is lost.
  // by: what it was. solid: the ship bounces off it. blast: it takes the whole bubble.
  _hitShip(by, { solid = false, blast = false } = {}) {
    if (this._shipGripped()) return; // a boss is moving it: nothing can touch it
    if (!this._shipShieldUp()) { this._killShip(); return; }
    this._absorbByShield(this.ship, blast ? this.ship.shield.hp : 1, by.pos);
    this._invulnTimer = Math.max(this._invulnTimer, SHIP_SHIELD.grace);
    if (solid) this._bounceShipOff(by);
  }

  // Off a round thing the ship leaves along the line between them. A boss's hull can be any
  // shape, so off that it goes back the way it came.
  _bounceShipOff(by) {
    const v = this.ship.vel, ov = by.vel ?? { x: 0, y: 0 };
    const d = this._wrappedDelta(by.pos, this.ship.pos);
    const rx = v.x - ov.x, ry = v.y - ov.y;
    const speed = Math.hypot(rx, ry);
    const back = this._bosses.includes(by) && speed > 1;
    const len = Math.hypot(d.x, d.y);
    const nx = back ? -rx / speed : len ? d.x / len : 1;
    const ny = back ? -ry / speed : len ? d.y / len : 0;
    const inbound = Math.max(0, -(rx * nx + ry * ny));
    const out = Math.max(SHIP_SHIELD.minBounce, inbound * SHIP_SHIELD.restitution);
    v.x += (inbound + out) * nx;
    v.y += (inbound + out) * ny;
    playShieldBounce();
  }

  _renderShipShield(ctx) {
    if (this._shipShieldUp()) this.ship.shield.draw(ctx, this.ship, this.bounds, this.ship.drawScale);
  }

  // Under the life icons, left of the hourglass and the child: a ring with a segment per hit.
  _renderShipShieldIcon(ctx) {
    const s = this.ship.shield;
    if (!s || this._state === 'station') return;
    const I = SHIP_SHIELD.icon;
    const beside = (this._rewindReady ? 1 : 0) + (this._broodOwned() ? 1 : 0);
    ctx.save();
    ctx.translate(CANVAS.width - HUD.iconPadding - beside * BROOD.icon.beside, HUD.iconPadding + REWIND.iconGap);
    ctx.lineWidth = I.lineWidth;
    ctx.lineCap   = 'butt';
    const gap = s.max > 1 ? I.gap : 0;
    const step = Math.PI * 2 / s.max;
    for (let i = 0; i < s.max; i++) {
      ctx.strokeStyle = i < s.hp && !this._inPlasma ? I.color : I.spentColor;
      ctx.beginPath();
      ctx.arc(0, 0, I.radius, -Math.PI / 2 + i * step + gap / 2, -Math.PI / 2 + (i + 1) * step - gap / 2);
      ctx.stroke();
    }
    ctx.restore();
  }
};
