// Inside the Architect's ship (prototype): a world bigger than the screen, with walls in it.
// A mixin: its methods run as part of Game. State lives in `this._hull`, null or the boss's
// DreadnoughtHull, and `this._hullCam`, the camera that follows the ship while it's up.
// The boss starts it with an 'enterHull' event and ends it with 'leaveHull', which cuts the
// world back to an ordinary boss arena round the player.

import { DREADNOUGHT as D, ARENA, CANVAS, SHIP_SHIELD } from './config.js';
import { playStoneKnock, playMissileExplode, playShieldBounce } from './audio.js';

export const withHull = (Base) => class extends Base {
  _enterHull(boss) {
    const { width, height } = D.world;
    this._shiftWorld(0, D.startY - this.bounds.height / 2, [boss]);
    this.bounds = { width, height, walls: { x: true, y: true, inset: 0, hidden: true } };
    this._hull = boss.hull;
    this._hullBoss = boss;
    this.ship.vel = { x: 0, y: 0 };
    this._hullCam = { x: ARENA.scale * CANVAS.width / 2, y: D.startY, zoom: D.camera.outside };
  }

  // Back to a boss arena, with the player in the middle of it and nothing else left.
  _leaveHull() {
    const w = Math.round(CANVAS.width * ARENA.scale), h = Math.round(CANVAS.height * ARENA.scale);
    this._shiftWorld(w / 2 - this.ship.pos.x, h / 2 - this.ship.pos.y);
    this.bounds = { width: w, height: h, walls: null };
    const inside = ({ pos }) => pos.x >= 0 && pos.x <= w && pos.y >= 0 && pos.y <= h;
    for (const key of ['asteroids', '_coins', '_platinum', '_dilithium', '_cargos', '_salvage', '_civilians', '_debris', '_enemies', '_drones']) {
      this[key] = this[key].filter(inside);
    }
    this._hull = null;
    this._hullBoss = null;
    this._hullCam = null;
  }

  // The reactor has gone: everyone who worked here goes with it.
  _hullBlown() {
    for (const h of [...this._drones, ...this._enemies]) this._explodeHostile(h, { sound: false });
    this._drones = [];
    this._enemies = [];
    this._arrivals = [];
    this._enemyBullets = [];
    this._missiles = [];
  }

  // Once everything has moved: walls turn things back and stop shots. Then the camera.
  _updateHull(dt) {
    const hull = this._hull;
    if (!hull) return;
    if (hull.offset === 0 && hull.broken === null) {
      if (!this.ship.dead && !this._shipGripped()) {
        const hit = hull.collide(this.ship, D.wall);
        if (hit) this._shipHitsHull(hit);
      }
      for (const list of [this.asteroids, this._enemies, this._drones, this._stealth, this._bombers, this._doppels,
                          this._mulligans, this._cargos, this._salvage, this._mines, this._coins, this._platinum,
                          this._dilithium, this._brood, this._civilians.filter(c => !c.attached)]) {
        for (const o of list) hull.collide(o, { restitution: 0.6 });
      }
      for (const m of this._missiles) {
        if (!hull.stops(m.pos.x, m.pos.y)) continue;
        m.dead = true;
        this._spawnMissileParticles(m.pos);
        playMissileExplode();
      }
      this._missiles = this._missiles.filter(m => !m.dead);
      for (const list of [this.bullets, this._enemyBullets]) {
        for (const b of list) {
          // A part sits half in its wall, so a shot that has reached one is left for it.
          if (b.dead || !hull.stops(b.pos.x, b.pos.y)) continue;
          if (list === this.bullets && this._hullBoss.parts.some(p => !p.dead && Math.hypot(p.pos.x - b.pos.x, p.pos.y - b.pos.y) < p.radius + b.radius)) continue;
          b.dead = true;
          this._spawnBossSparks({ at: b.pos, count: 2, color: D.color });
        }
      }
    }
    this._moveHullCam(dt);
  }

  // A wall kills the ship. A bubble takes it instead, and the ship is thrown clear.
  _shipHitsHull(hit) {
    this._spawnBossSparks({ at: hit, count: D.wall.sparks, angle: Math.atan2(hit.ny, hit.nx), spread: Math.PI, color: D.color });
    if (this._invulnTimer > 0) { playStoneKnock(); return; }
    const saved = this._shipShieldUp();
    this._hitShip({ pos: { x: hit.x, y: hit.y } });
    if (!saved) return;
    const v = this.ship.vel;
    const out = v.x * hit.nx + v.y * hit.ny;
    const kick = Math.max(0, SHIP_SHIELD.minBounce - out);
    v.x += hit.nx * kick;
    v.y += hit.ny * kick;
    playShieldBounce();
  }

  _moveHullCam(dt) {
    const C = D.camera, cam = this._hullCam, boss = this._hullBoss;
    const { width, height } = D.world;
    const ship = this.ship;
    const inCore = boss.act === 'core';
    const wantZoom = inCore ? C.reactor : ship.pos.x > C.insideX && ship.pos.y < D.escape.exitY ? C.inside : C.outside;
    cam.zoom += (wantZoom - cam.zoom) * (1 - Math.exp(-C.zoomRate * dt));
    let x = ship.pos.x + ship.vel.x * C.lead, y = ship.pos.y + ship.vel.y * C.lead;
    x += C.ahead * Math.max(0, Math.min(1, (C.bowX - ship.pos.x) / C.ahead)); // the bow stays in view
    if (inCore) { x = D.core.x + (x - D.core.x) * 0.5; y = D.core.y + (y - D.core.y) * 0.6; }
    const halfW = CANVAS.width / 2 / cam.zoom, halfH = CANVAS.height / 2 / cam.zoom;
    x = Math.max(halfW, Math.min(width - halfW, x));
    y = Math.max(halfH, Math.min(height - halfH, y));
    const k = 1 - Math.exp(-C.follow * dt);
    cam.x += (x - cam.x) * k;
    cam.y += (y - cam.y) * k;
  }

  // The camera for _camera(): following the ship, or pulled out to watch the end.
  _hullCamera() {
    const cam = this._hullCam, w = this._hullBoss.whole;
    if (!w) return { zoom: cam.zoom, cx: cam.x, cy: cam.y };
    // From one view to another in even steps of scale, the pan kept in step so it reads as one move.
    const blend = (a, b, t) => {
      const zoom = a.zoom * Math.pow(b.zoom / a.zoom, t);
      const k = (1 / zoom - 1 / a.zoom) / (1 / b.zoom - 1 / a.zoom);
      return { zoom, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    };
    const out = blend(D.finale.near, D.finale.far, this._hullBoss.far);
    const { zoom, x, y } = blend(cam, out, w);
    return { zoom, cx: x, cy: y };
  }

  _renderHull(ctx) {
    if (!this._hull) return;
    const { zoom, cx, cy } = this._camera();
    const w = CANVAS.width / 2 / zoom, h = CANVAS.height / 2 / zoom;
    this._hull.draw(ctx, zoom, { x0: cx - w, y0: cy - h, x1: cx + w, y1: cy + h });
  }

  // From far away the ship is a dot: ring it.
  _renderHullMarker(ctx) {
    if (!this._hull || this._hullBoss.whole < 0.3) return;
    const M = D.marker, zoom = this._camera().zoom;
    ctx.save();
    ctx.translate(this.ship.pos.x, this.ship.pos.y);
    ctx.scale(1 / zoom, 1 / zoom);
    ctx.globalAlpha = Math.min(1, (this._hullBoss.whole - 0.3) * 2);
    ctx.strokeStyle = ctx.fillStyle = M.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, M.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
    ctx.font = `${M.font}px "Courier New", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('YOU', 0, M.radius + 6);
    ctx.restore();
  }

  // Dev (Shift+K before the reactor): on to the next checkpoint.
  _devSkipHull() {
    if (!this._hull || this._hullBoss.act !== 'inside') return false;
    const hull = this._hull;
    hull.checkpoint = Math.min(D.lastSkip, hull.checkpoint + 1);
    this.ship.pos = hull.respawn();
    this.ship.vel = { x: 0, y: 0 };
    this._invulnTimer = Math.max(this._invulnTimer, 1.5);
    if (hull.checkpoint > 1) hull.doors.hangar.open = true;
    if (hull.checkpoint > 5) this._hullBoss.skipBarracks();
    return true;
  }
};
