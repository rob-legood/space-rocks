// Energized walls: the edges of the world stop wrapping and everything bounces off them.
// A mixin: its methods run as part of Game. State lives in `this.bounds.walls`, null or
// { x, y, inset, sight, strays }: x = the left and right walls are up, y = the top and
// bottom ones, inset = px from the world's edge to the wall's face, hidden = not drawn, sight = the bank sight
// shows, strays = the player's own ricochets can hit them. wrap(), circlesOverlap(),
// wrappedDelta() and drawAtWrappedPositions() all read it, so an axis with walls up has
// no wrap anywhere. The L25 Inquisitor raises them (`raiseWalls` / `dropWalls` events);
// nothing here depends on her.

import { WALLS, BULLET, BOMBER, SHIP, HUD, BOSS, CANVAS } from './config.js';
import { wrap } from './utils/canvas.js';
import { bounceOffWalls } from './utils/walls.js';
import { playWallZap, playRicochet, playMissileExplode, playWallsUp, playWallsDown } from './audio.js';

export const withWalls = (Base) => class extends Base {
  _raiseWalls({ x = true, y = true, inset = WALLS.inset, sight = false, strays = false } = {}) {
    this.bounds.walls = { x, y, inset, sight, strays };
    this._addShake(WALLS.slamShake);
    playWallsUp();
  }

  // axis: 'x' (left and right), 'y' (top and bottom), or both when omitted.
  _dropWalls(axis = null) {
    const w = this.bounds.walls;
    if (!w || (axis && !w[axis])) return;
    if (axis) w[axis] = false;
    if (!axis || (!w.x && !w.y)) this.bounds.walls = null;
    this._addShake(WALLS.slamShake);
    playWallsDown();
  }

  // Runs once everything has moved this frame, before the collision passes.
  _updateWalls(dt) {
    for (const z of this._wallZaps) z.age += dt;
    this._wallZaps = this._wallZaps.filter(z => z.age < WALLS.zap.life);
    if (!this.bounds.walls) return;

    for (const list of [this.asteroids, this._enemies, this._drones, this._stealth, this._mulligans,
                        this._doppels, this._bosses, this._cargos, this._salvage, this._beacons,
                        this._mines, this._plasmaClouds, this._coins, this._platinum, this._dilithium,
                        this._brood, this._civilians.filter(c => !c.attached)]) {
      for (const o of list) {
        const hit = bounceOffWalls(o, this.bounds, dt);
        if (hit && list === this.asteroids) this._wallZap(hit);
      }
    }
    for (const bm of this._bombers) {
      if (bounceOffWalls(bm, this.bounds, dt)) bm.angle = Math.atan2(bm.vel.y, bm.vel.x); // it flies nose first
    }
    for (const c of this._comets) {
      if (!bounceOffWalls(c, this.bounds, dt)) continue;
      const len = Math.hypot(c.vel.x, c.vel.y) || 1;
      c.dir = { x: c.vel.x / len, y: c.vel.y / len }; // its trail follows
    }

    // Missiles go off against a wall.
    for (const m of this._missiles) {
      const hit = bounceOffWalls({ pos: m.pos, vel: m.vel, radius: BOMBER.missile.radius }, this.bounds, dt);
      if (!hit) continue;
      m.dead = true;
      this._wallZap(hit);
      this._spawnMissileParticles(m.pos);
      playMissileExplode();
    }
    this._missiles = this._missiles.filter(m => !m.dead);

    this._bankShots(this.bullets, dt, BULLET.maxDistance);
    this._bankShots(this._enemyBullets, dt);

    if (!this.ship.dead && !this._shipGripped()) {
      const hit = bounceOffWalls(this.ship, this.bounds, dt, WALLS.ship);
      if (hit) {
        this._wallZap(hit, WALLS.ship.sparks);
        this._addShake(WALLS.ship.shake);
        playWallZap();
      }
    }
  }

  // Bullets ricochet up to WALLS.bullet.bounces times, each with a fresh stretch of range.
  // `banked` marks one that has: it hits harder, and the player's can hit the player.
  _bankShots(list, dt, maxDistance = null) {
    const B = WALLS.bullet;
    for (const b of list) {
      const hit = bounceOffWalls(b, this.bounds, dt);
      if (!hit) continue;
      b.bounces = (b.bounces ?? 0) + 1;
      if (b.bounces > B.bounces) { b.dead = true; continue; }
      b.banked = true;
      b.age = 0;
      b.distanceTraveled = (maxDistance ?? b.maxDistance) - B.range;
      if (list === this.bullets) { b.damage *= B.damageMult; playRicochet(); }
      this._wallZap(hit);
    }
  }

  // The player's own ricochets that can hit them (not just after the bounce).
  _strayBullets() {
    if (!this.bounds.walls?.strays) return [];
    return this.bullets.filter(b => b.banked && !b.bite && !b.dead && b.age >= WALLS.bullet.armTime);
  }

  _wallZap({ x, y, nx, ny }, sparks = WALLS.zap.sparks) {
    this._wallZaps.push({ x, y, nx, ny, age: 0 });
    this._spawnBossSparks({ at: { x, y }, count: sparks, angle: Math.atan2(ny, nx), spread: Math.PI, color: WALLS.color });
  }

  // The current running along each live wall, and a flare where something just hit it.
  _renderWalls(ctx) {
    const { walls, width: w, height: h } = this.bounds;
    ctx.save();
    ctx.strokeStyle = WALLS.color;
    if (walls && !walls.hidden) {
      const i = walls.inset;
      const faces = [];
      if (walls.x) faces.push([i, i, i, h - i], [w - i, i, w - i, h - i]);
      if (walls.y) faces.push([i, i, w - i, i], [i, h - i, w - i, h - i]);
      for (const [x0, y0, x1, y1] of faces) {
        ctx.globalAlpha = WALLS.glowAlpha;
        ctx.lineWidth = WALLS.glowWidth;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        // Jagged arc, redrawn every frame.
        const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / WALLS.arcStep);
        ctx.globalAlpha = WALLS.arcAlpha;
        ctx.lineWidth = WALLS.arcWidth;
        ctx.beginPath();
        for (let k = 0; k <= n; k++) {
          const j = k === 0 || k === n ? 0 : (Math.random() * 2 - 1) * WALLS.arcJitter;
          const x = x0 + (x1 - x0) * k / n + (x0 === x1 ? j : 0);
          const y = y0 + (y1 - y0) * k / n + (y0 === y1 ? j : 0);
          if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    ctx.lineWidth = WALLS.zap.width;
    for (const z of this._wallZaps) {
      const t = z.age / WALLS.zap.life;
      const a = Math.atan2(z.ny, z.nx);
      ctx.globalAlpha = 1 - t;
      ctx.beginPath();
      ctx.arc(z.x, z.y, WALLS.zap.radius * (0.3 + 0.7 * t), a - Math.PI / 2, a + Math.PI / 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Dark plates so the §, the boss's name and the lives read over the top wall.
  _renderHudPlates(ctx) {
    if (!this.bounds.walls?.y) return;
    ctx.save();
    ctx.fillStyle = WALLS.hudPlate;
    const pad = 6;
    ctx.font = '20px "Courier New", monospace';
    const score = ctx.measureText(`${HUD.scoreSymbol} ${this._score}`).width;
    ctx.fillRect(HUD.scorePadding - pad, HUD.scorePadding - pad, score + pad * 2, 20 + pad * 2);
    if (this._bossBar) {
      const B = BOSS.bar;
      ctx.fillRect((CANVAS.width - B.width) / 2 - pad, B.nameY - pad, B.width + pad * 2, B.barY + B.height - B.nameY + pad * 2);
    }
    const lives = this._lives * HUD.iconSpacing;
    ctx.fillRect(CANVAS.width - lives - pad, HUD.iconPadding - HUD.iconSpacing / 2, lives, HUD.iconSpacing);
    ctx.restore();
  }

  // With `sight`, a dotted line shows where a shot would go, bounce included. It ends
  // on a boss, lit up when the shot would hurt it.
  _bankSightPath() {
    const S = WALLS.sight;
    const dir = { x: Math.cos(this.ship.angle), y: Math.sin(this.ship.angle) };
    const p = { pos: { x: this.ship.pos.x + dir.x * SHIP.size, y: this.ship.pos.y + dir.y * SHIP.size },
                vel: { x: dir.x, y: dir.y }, radius: BULLET.radius };
    const dots = [];
    const bosses = this._bosses.filter(b => b.vulnerable);
    let left = BULLET.maxDistance;
    let banks = 0;
    while (left > 0 && dots.length < S.maxDots) {
      p.pos.x += p.vel.x * S.step;
      p.pos.y += p.vel.y * S.step;
      left -= S.step;
      wrap(p.pos, this.bounds);
      if (bounceOffWalls(p, this.bounds, Infinity)) {
        if (++banks > WALLS.bullet.bounces) break;
        left = WALLS.bullet.range;
      }
      const boss = bosses.find(b => b.overlaps(p, this.bounds));
      if (boss) return { dots, end: { ...p.pos }, hurts: boss.exposed && !boss.armoured(p.pos) };
      dots.push({ x: p.pos.x, y: p.pos.y, banked: banks > 0 });
    }
    return { dots, end: null, hurts: false };
  }

  _renderBankSight(ctx) {
    if (!this.bounds.walls?.sight || this.ship.dead || this._state !== 'playing') return;
    const S = WALLS.sight;
    const { dots, end, hurts } = this._bankSightPath();
    ctx.save();
    for (let i = 0; i < dots.length; i++) {
      if (i % S.every) continue;
      const d = dots[i];
      ctx.fillStyle = hurts ? S.hurtColor : d.banked ? WALLS.bullet.color : S.color;
      ctx.globalAlpha = hurts ? S.hurtAlpha : S.alpha;
      ctx.beginPath();
      ctx.arc(d.x, d.y, S.dot, 0, Math.PI * 2);
      ctx.fill();
    }
    if (end) {
      ctx.strokeStyle = hurts ? S.hurtColor : S.color;
      ctx.globalAlpha = hurts ? 1 : S.alpha;
      ctx.beginPath();
      ctx.arc(end.x, end.y, S.endRadius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
};
