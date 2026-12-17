import { DOPPEL, SHIP } from '../config.js';
import { Ship, SHIP_SHAPE, FLAME_SHAPE } from './ship.js';
import { drawPolygon, drawAtWrappedPositions } from '../utils/canvas.js';

// A printed copy of the player's ship. It flies with the player's physics (it IS a
// Ship) and starts as an ECHO: it records the player's inputs each frame and replays
// them echoDelay seconds later, firing exactly when the player fired. On its first
// hit, or after learnTime, it LEARNS and switches to a steering AI that leads its
// shots, holds a standoff distance and jukes sideways now and then.
//
// Bosses (the Original) start in AI mode, print echo copies at DOPPEL.boss.printAt
// hp fractions (the game reads and clears `prints`), and below surrenderAt stop
// firing and drift.
export class Doppel extends Ship {
  constructor(x, y, {
    hp = DOPPEL.hp,
    boss = false,
    angle = -Math.PI / 2,
    echoDelay = DOPPEL.echoDelay,
    learnTime = DOPPEL.learnTime,
    minCoins = 0, maxCoins = 0,
    minPlatinum = 0, maxPlatinum = 0,
    minDilithium = 0, maxDilithium = 0,
  } = {}) {
    super(x, y);
    this.angle     = angle;
    this.hp        = hp;
    this.maxHp     = hp;
    this.boss      = boss;
    this.mode      = boss ? 'ai' : 'echo'; // 'echo' | 'ai' | 'surrender'
    this.echoDelay = echoDelay;
    this.learnTime = learnTime;

    this.hitFlash   = 0;
    this.warpTimer  = DOPPEL.warpInDuration; // > 0 while materialising
    this.bump       = 0;                     // > 0 after an asteroid bump (blinks; no more bump damage)
    this.learnRing  = 0;                     // > 0 while the "learned" ring plays

    this._clock     = 0;
    this._queue     = [];   // recorded player inputs: { t, dt, left, right, thrust, fired }
    this._fireTimer = 0;
    this._jukeTimer = this._nextJukeDelay();
    this._juke      = 0;    // s left on the current juke
    this._jukeDir   = 1;
    this._printIndex = 0;
    this.prints     = 0;    // echo copies the game should spawn (boss only)
    this._shot      = null; // bullet fired this frame; the game takes it with takeShot()

    this.minCoins = minCoins; this.maxCoins = maxCoins;
    this.minPlatinum = minPlatinum; this.maxPlatinum = maxPlatinum;
    this.minDilithium = minDilithium; this.maxDilithium = maxDilithium;
  }

  get materialising() { return this.warpTimer > 0; }
  get vulnerable()    { return this.warpTimer <= 0; }
  get bumpable()      { return this.warpTimer <= 0 && this.bump <= 0; }

  // Knocked off an asteroid: pushed directly away from it (dx, dy point rock → doppel).
  bounceFrom(dx, dy) {
    const len = Math.hypot(dx, dy) || 1;
    this.vel.x = (dx / len) * DOPPEL.bumpSpeed;
    this.vel.y = (dy / len) * DOPPEL.bumpSpeed;
    this.bump  = DOPPEL.bumpCooldown;
  }

  // player: { left, right, thrust, fired } this frame (all false while the ship is dead).
  // target: the player's ship, or null while it's dead/warping.
  // asteroids: the AI steers around them.
  // thrustAccel, cooldown: the player's current upgrade values.
  update(dt, bounds, { player, target, thrustAccel, cooldown, asteroids = [] }) {
    this._shot = null;
    if (this.hitFlash > 0)  this.hitFlash  = Math.max(0, this.hitFlash - dt);
    if (this.bump > 0)      this.bump      = Math.max(0, this.bump - dt);
    if (this.learnRing > 0) this.learnRing = Math.max(0, this.learnRing - dt);

    // Always record, so the echo has a full buffer the moment it materialises.
    this._clock += dt;
    if (this.mode === 'echo') this._queue.push({ t: this._clock, dt, ...player });

    if (this.warpTimer > 0) {
      this.warpTimer = Math.max(0, this.warpTimer - dt);
      return;
    }

    if (this.mode === 'echo') {
      if (this._clock >= this.learnTime) { this.learn(); }
      else {
        this._replay(bounds, thrustAccel);
        return;
      }
    }

    if (this.mode === 'surrender') {
      this.angle += DOPPEL.boss.surrenderSpin * dt;
      super.update(dt, { left: false, right: false, thrust: false }, bounds, thrustAccel);
      return;
    }

    this._think(dt, bounds, target, thrustAccel, cooldown, asteroids);
  }

  // Echo: replay every recorded frame that is now echoDelay old, with its own dt.
  _replay(bounds, thrustAccel) {
    const due = this._clock - this.echoDelay;
    while (this._queue.length && this._queue[0].t <= due) {
      const f = this._queue.shift();
      super.update(f.dt, f, bounds, thrustAccel);
      if (f.fired) this._fire(0);
    }
  }

  // AI: steer with the same left/right/thrust controls the player has.
  _think(dt, bounds, target, thrustAccel, cooldown, asteroids) {
    const boss = this.boss ? DOPPEL.boss : null;
    let left = false, right = false, thrust = false;
    this._fireTimer += dt;

    if (target) {
      // Toroidal delta to the player, then lead it by the bullet's flight time.
      let dx = target.pos.x - this.pos.x;
      let dy = target.pos.y - this.pos.y;
      if (dx >  bounds.width  / 2) dx -= bounds.width;
      else if (dx < -bounds.width  / 2) dx += bounds.width;
      if (dy >  bounds.height / 2) dy -= bounds.height;
      else if (dy < -bounds.height / 2) dy += bounds.height;
      const dist = Math.hypot(dx, dy);
      const t = dist / DOPPEL.bullet.speed;
      const aim = Math.atan2(dy + target.vel.y * t, dx + target.vel.x * t);

      this._jukeTimer -= dt;
      if (this._juke > 0) this._juke = Math.max(0, this._juke - dt);
      else if (this._jukeTimer <= 0) {
        this._juke      = DOPPEL.jukeDuration;
        this._jukeDir   = Math.random() < 0.5 ? -1 : 1;
        this._jukeTimer = this._nextJukeDelay();
      }

      // Priorities: steer clear of rocks, back off when too close, juke, else attack.
      const rock = this._nearestRock(bounds, asteroids);
      let heading, go;
      if (rock) {
        heading = Math.atan2(rock.dy, rock.dx);
        go = true;
      } else if (dist < DOPPEL.closeDistance) {
        heading = aim + Math.PI + this._jukeDir * Math.PI / 4;
        go = true;
      } else if (this._juke > 0) {
        heading = aim + this._jukeDir * Math.PI / 2;
        go = true;
      } else {
        heading = aim;
        go = dist > DOPPEL.standoff;
      }
      const turn = angleDiff(heading, this.angle);
      const deadband = SHIP.rotationSpeed * dt;
      left   = turn < -deadband;
      right  = turn >  deadband;
      thrust = go && Math.abs(turn) < DOPPEL.thrustCone;

      const rate = cooldown * (boss ? boss.cooldownMult : DOPPEL.cooldownMult);
      if (this._juke <= 0 && dist < DOPPEL.fireRange &&
          Math.abs(angleDiff(aim, this.angle)) < DOPPEL.fireCone && this._fireTimer >= rate) {
        this._fireTimer = 0;
        this._fire(boss ? boss.aimError : DOPPEL.aimError);
      }
    }

    const accel = thrustAccel * (boss ? boss.thrustMult : DOPPEL.thrustMult);
    super.update(dt, { left, right, thrust }, bounds, accel);
  }

  // The closest asteroid whose edge is within avoidMargin, as a delta pointing
  // rock → doppel (the escape direction), or null.
  _nearestRock(bounds, asteroids) {
    let best = null, bestGap = DOPPEL.avoidMargin;
    for (const a of asteroids) {
      let dx = this.pos.x - a.pos.x;
      let dy = this.pos.y - a.pos.y;
      if (dx >  bounds.width  / 2) dx -= bounds.width;
      else if (dx < -bounds.width  / 2) dx += bounds.width;
      if (dy >  bounds.height / 2) dy -= bounds.height;
      else if (dy < -bounds.height / 2) dy += bounds.height;
      const gap = Math.hypot(dx, dy) - a.radius - this.radius;
      if (gap < bestGap) { bestGap = gap; best = { dx, dy }; }
    }
    return best;
  }

  _fire(spread) {
    const a = this.angle + (Math.random() * 2 - 1) * spread;
    const { speed, maxDistance, maxAge, radius } = DOPPEL.bullet;
    this._shot = {
      pos: { x: this.pos.x + Math.cos(this.angle) * SHIP.size, y: this.pos.y + Math.sin(this.angle) * SHIP.size },
      vel: { x: Math.cos(a) * speed, y: Math.sin(a) * speed },
      age: 0,
      distanceTraveled: 0,
      radius, maxDistance, maxAge,
      color: this.boss ? DOPPEL.boss.color : DOPPEL.color,
      dead: false,
    };
  }

  takeShot() {
    const s = this._shot;
    this._shot = null;
    return s;
  }

  _nextJukeDelay() {
    return DOPPEL.jukeMinInterval + Math.random() * (DOPPEL.jukeMaxInterval - DOPPEL.jukeMinInterval);
  }

  // Echo → AI. Returns true if it changed mode (the game plays a sound).
  learn() {
    if (this.mode !== 'echo') return false;
    this.mode      = 'ai';
    this._queue    = [];
    this.learnRing = DOPPEL.learnRingDuration;
    return true;
  }

  // Apply damage. Returns { dead, learned } so the game can pick effects.
  hit(damage) {
    this.hp -= damage;
    this.hitFlash = DOPPEL.hitFlashDuration;
    const learned = this.hp > 0 && this.learn();
    if (this.boss && this.hp > 0) {
      const frac = this.hp / this.maxHp;
      const b = DOPPEL.boss;
      while (this._printIndex < b.printAt.length && frac <= b.printAt[this._printIndex]) {
        this.prints += b.printCount;
        this._printIndex++;
      }
      if (frac <= b.surrenderAt) this.mode = 'surrender';
    }
    return { dead: this.hp <= 0, learned };
  }

  // Hull segments as offsets from pos, for the death explosion's debris.
  outline() {
    const cos = Math.cos(this.angle), sin = Math.sin(this.angle);
    const pts = SHIP_SHAPE.map(({ x, y }) => ({ x: cos * x - sin * y, y: sin * x + cos * y }));
    return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
  }

  draw(ctx, bounds) {
    const color = this.hitFlash > 0 ? DOPPEL.hitFlashColor
                : this.boss ? DOPPEL.boss.color : DOPPEL.color;
    const echo = this.mode === 'echo';
    const blinkOff = this.bump > 0 && Math.floor(this.bump * DOPPEL.blinkRate) % 2 === 1;
    const warpT = this.warpTimer / DOPPEL.warpInDuration; // 1 → 0 while materialising
    const extent = Math.max(SHIP.size * 1.2, DOPPEL.warpRingRadius, DOPPEL.learnRingRadius);

    ctx.save();
    ctx.strokeStyle = color;
    drawAtWrappedPositions(this.pos, extent, bounds, (x, y) => {
      // Materialising: a ring collapses onto the ship as it fades in.
      if (warpT > 0) {
        ctx.save();
        ctx.globalAlpha = 1 - warpT * 0.5;
        ctx.beginPath();
        ctx.arc(x, y, SHIP.size + DOPPEL.warpRingRadius * warpT, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      // Learned: a ring bursts outward once.
      if (this.learnRing > 0) {
        const t = 1 - this.learnRing / DOPPEL.learnRingDuration;
        ctx.save();
        ctx.globalAlpha = 1 - t;
        ctx.beginPath();
        ctx.arc(x, y, SHIP.size + (DOPPEL.learnRingRadius - SHIP.size) * t, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (blinkOff) return;

      ctx.save();
      ctx.globalAlpha = (echo ? DOPPEL.echoAlpha : 1) * (1 - warpT);
      if (echo) ctx.setLineDash(DOPPEL.echoDash);
      const tf = { x, y, angle: this.angle };
      if (this.thrusting && Math.random() > 0.3) {
        ctx.save();
        ctx.strokeStyle = SHIP.flameColor;
        drawPolygon(ctx, FLAME_SHAPE, tf);
        ctx.restore();
      }
      drawPolygon(ctx, SHIP_SHAPE, tf);
      if (this.boss) drawPolygon(ctx, SHIP_SHAPE, { ...tf, scale: DOPPEL.boss.innerScale });
      ctx.restore();
    });
    ctx.restore();
  }
}

// Signed shortest difference a − b, in [−π, π].
function angleDiff(a, b) {
  let d = a - b;
  while (d >  Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
