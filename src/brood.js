// THE NURSERY (station door): Down in flight calls one of the L35 Queen's children, who fights
// beside the player for a while and goes home. A mixin: its methods run as part of Game and
// share its state, which Game._clearField initialises.
//
// Nothing can hurt it, and it never holds up a level. It stays close: it only goes for things
// within BROOD.range of the ship. A bite is a very short player shot (`bite: true`), so shields,
// armour, bosses and loot all treat it like one; it only passes over what the player wouldn't
// want shot (BITE_SPARES, free civilians).
//   _brood        [{ pos, vel, angle, age, wait }]  the child, while it's here
//   _broodCharge  s until it can be called again (0: ready)

import { BROOD, CHILD, HUD, SHIP, BULLET, REWIND, CANVAS } from './config.js';
import { Bullet } from './entities/bullet.js';
import { drawChild } from './entities/child.js';
import { drawAtWrappedPositions, wrap } from './utils/canvas.js';
import { playBroodCall, playBroodHome, playMenuDeny } from './audio.js';

export const BITE_SPARES = ['_salvage', '_mines'];

export const withBrood = (Base) => class extends Base {
  _broodOwned() { return !!this._paidDoors.nursery; }

  _updateBrood(dt) {
    const called = this.input.consumeDown(); // every frame, so a press can't replay later
    this._broodDeny = Math.max(0, this._broodDeny - dt);
    if (this._broodOwned()) {
      this._broodCharge = Math.max(0, this._broodCharge - dt);
      if (called && this._state === 'playing' && !this.ship.dead && !this._shipGripped()) {
        if (this._broodCharge > 0) {
          this._broodDeny = BROOD.denyTime;
          playMenuDeny();
        } else {
          this._broodCharge = this._getUpgradeValue('nursery');
          this._callBrood();
        }
      }
    }
    for (const c of this._brood) this._moveChild(c, dt);
    const staying = this._brood.filter(c => c.age < BROOD.visit);
    if (staying.length < this._brood.length) playBroodHome();
    this._brood = staying;
  }

  // A tear opens behind the ship and a child comes through it.
  _callBrood() {
    const a = this.ship.angle + Math.PI;
    const at = { x: this.ship.pos.x + Math.cos(a) * BROOD.tearFrom, y: this.ship.pos.y + Math.sin(a) * BROOD.tearFrom };
    wrap(at, this.bounds);
    if (this._hull?.stops(at.x, at.y)) Object.assign(at, this.ship.pos); // no room behind it
    this._flashes.push({ pos: { ...at }, radius: BROOD.tearRadius, age: 0 });
    this._spawnBossSparks({ at, count: BROOD.tearSparks, color: CHILD.color });
    const angle = this.ship.angle;
    this._brood.push({ pos: { ...at }, vel: { x: Math.cos(angle) * CHILD.speed, y: Math.sin(angle) * CHILD.speed },
      angle, radius: CHILD.radius, age: 0, wait: BROOD.firstBite });
    playBroodCall();
  }

  // What a child goes for: the nearest hostile it can hurt, else the nearest rock. Only
  // things close to the ship count, so it never flies off across the field.
  _broodTarget(c) {
    const near = (list) => {
      let best = null, bestD = Infinity;
      for (const o of list) {
        if (this._hull && !this._hull.sees(c.pos, o.pos)) continue; // the other side of a wall
        const d = this._wrappedDelta(c.pos, o.pos);
        const dist = Math.hypot(d.x, d.y) - o.radius;
        const s = this._wrappedDelta(this.ship.pos, o.pos);
        if (dist < bestD && Math.hypot(s.x, s.y) - o.radius < BROOD.range) { best = o; bestD = dist; }
      }
      return best;
    };
    const bosses = this._bosses.filter(b => b.vulnerable && !b.lurking && !b.freed);
    const parts = bosses.flatMap(b => b.livingParts);
    return near([
      ...this._enemies, ...this._drones, ...this._bombers, ...this._missiles,
      ...this._stealth.filter(s => (s.visibility ?? 1) > BROOD.seeStealth),
      ...this._mulligans.filter(m => !m.armoured), ...this._doppels.filter(d => d.vulnerable),
      ...(parts.length ? parts : bosses),
    ]) ?? near(this.asteroids.filter(a => !a.dying && !a.optional && !a.regrowing));
  }

  _moveChild(c, dt) {
    c.age += dt;
    c.wait = Math.max(0, c.wait - dt);
    const prey = this._broodTarget(c);
    let goal = prey?.pos;
    if (!goal) { // nothing to do: rings round the ship
      const a = c.age * BROOD.ringSpeed;
      goal = { x: this.ship.pos.x + Math.cos(a) * BROOD.ring, y: this.ship.pos.y + Math.sin(a) * BROOD.ring };
    }
    const d = this._wrappedDelta(c.pos, goal);
    const dist = Math.hypot(d.x, d.y) || 1;
    if (prey && c.wait <= 0 && dist < prey.radius + BROOD.reach) {
      this._bite(c, Math.atan2(d.y, d.x));
      c.wait = BROOD.biteEvery;
      c.vel.x = -d.x / dist * CHILD.speed; // and away, for another go
      c.vel.y = -d.y / dist * CHILD.speed;
    } else if (!prey || c.wait <= BROOD.biteEvery / 2) {
      // Steer, rather than just accelerate towards it, or they circle it and never arrive.
      const x = d.x / dist * CHILD.speed - c.vel.x;
      const y = d.y / dist * CHILD.speed - c.vel.y;
      const k = Math.min(1, CHILD.accel * dt / (Math.hypot(x, y) || 1));
      c.vel.x += x * k;
      c.vel.y += y * k;
    }
    const v = Math.hypot(c.vel.x, c.vel.y) || 1;
    if (v > CHILD.speed) { c.vel.x *= CHILD.speed / v; c.vel.y *= CHILD.speed / v; }
    c.angle = Math.atan2(c.vel.y, c.vel.x);
    c.pos.x += c.vel.x * dt;
    c.pos.y += c.vel.y * dt;
    wrap(c.pos, this.bounds);
  }

  _bite(c, angle) {
    const b = new Bullet({ angle, pos: { x: c.pos.x - Math.cos(angle) * SHIP.size, y: c.pos.y - Math.sin(angle) * SHIP.size } }, BROOD.damage);
    b.distanceTraveled = BULLET.maxDistance - BROOD.reach * 2;
    b.bite = true;
    this.bullets.push(b);
  }

  _renderBrood(ctx) {
    ctx.save();
    ctx.strokeStyle = CHILD.color;
    ctx.fillStyle = CANVAS.background;
    for (const c of this._brood) {
      const left = BROOD.visit - c.age;
      ctx.globalAlpha = left < BROOD.fade && Math.floor(left * 8) % 2 ? 0.35 : 1; // about to go home
      drawAtWrappedPositions(c.pos, CHILD.radius, this.bounds, (x, y) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(c.angle);
        drawChild(ctx, Math.min(1, 0.3 + c.age * 3));
        ctx.restore();
      });
    }
    ctx.restore();
  }

  // Under the life icons (left of the DO-OVER's hourglass): a child in a ring that fills as
  // it rests, with a down arrow once it can be called.
  _renderBroodIcon(ctx) {
    if (!this._broodOwned() || this._state === 'station') return;
    const I = BROOD.icon;
    const recharge = this._getUpgradeValue('nursery');
    const ready = this._broodCharge <= 0;
    const x = CANVAS.width - HUD.iconPadding - (this._rewindReady ? I.beside : 0);
    const y = HUD.iconPadding + REWIND.iconGap;
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = this._broodDeny > 0 ? I.denyColor : ready ? CHILD.color : I.restColor;
    ctx.fillStyle = CANVAS.background;
    ctx.save();
    ctx.rotate(-Math.PI / 2);
    drawChild(ctx, I.scale);
    ctx.beginPath();
    ctx.arc(0, 0, I.radius, 0, Math.PI * 2 * (1 - this._broodCharge / recharge));
    ctx.stroke();
    ctx.restore();
    if (ready) {
      ctx.beginPath();
      ctx.moveTo(-4, I.radius + 5);
      ctx.lineTo(0, I.radius + 9);
      ctx.lineTo(4, I.radius + 5);
      ctx.stroke();
    }
    ctx.restore();
  }
};
