import { OFFICER, BOSS, PLATINUM, CANVAS } from '../../config.js';
import { Boss, BossPart } from '../boss.js';
import { drawAtWrappedPositions, wrap } from '../../utils/canvas.js';

// L20 boss: the Acquisitions Officer, the CEO's yacht (see LEVELS.md / FUTURE.md).
//  - It flies where it faces, cruising broadside around the ship at a standoff.
//    Its hull is long: the hitbox is a capsule along its heading (overlaps()).
//  - The hostile takeover beam (the dish on the bow): it charges with an aim line,
//    then locks on. While locked it tows the ship in and drains the player's bank
//    (§) into the vault. The lock snaps if the ship gets out of breakRange or the
//    dish is shot off; the dish reboots after dish.repairTime. The tow holds the ship
//    at beam.holdDist from its centre, clear of the hull and in front of its guns.
//  - Collections: with the bank at 0 or below, what the beam drains becomes debt (the
//    bank goes negative). The beam turns red and can't be outflown; shoot the dish or
//    wait it out. It pays the debt back exactly (no interest) when it dies.
//  - Paid security: it spends the vault's budget on contractors (enemies, bombers)
//    that warp in near it. The vault shows its budget; hits on it knock § loose, and
//    destroying it spills the rest and ends the reinforcements.
//  - It leaks money: a hull hit sometimes knocks a coin loose.
//  - 66% (phases[0]): the deck guns fire spreads and the beam cycles faster.
//  - 33% (phases[1]): the liquidation. It buys as much security as it can at once,
//    dumps what's left of the vault overboard and cruises faster.
//  - Death: it pays back what it still owes the player, with interest, plus the debt.
// The game handles its { type: 'drain', amount } event by taking `amount` from the bank
// and calling deposit(paid, debt) with how much of it the bank held and how much went
// into debt. ctx.bank is the bank. Its { type: 'warpHostile' }
// event by warping the contractor in (tagged `owner: this`, so it can count them).
export class Officer extends Boss {
  constructor(x, y, opts = {}) {
    super(x, y, opts);
    const O = OFFICER;
    this.spin   = 0; // it steers instead of spinning
    this.angle  = Math.atan2(this.vel.y, this.vel.x);
    this.cruise = O.speed;
    this.vel    = { x: Math.cos(this.angle) * O.speed, y: Math.sin(this.angle) * O.speed };

    this.late        = false; // after 66%
    this.liquidating = false; // after 33%

    this.beam     = 'idle';   // 'idle' | 'charge' | 'lock'
    this.beamT    = O.beam.firstDelay;
    this._drainAcc = 0;
    this._dishDownT = 0;
    this._lockedOnce = false;

    this.budget = O.vault.start; // § in the vault
    this.owed   = 0;             // § drained from the player and not yet given back
    this.debt   = 0;             // § the player went into debt by: paid back exactly
    this.collections = false;    // this lock is booking debt
    this._debtLines  = 0;        // collections taunts shown so far
    this._popups     = [];       // { pos, text, t }: "-§N" rising off the ship
    this._bank       = 0;        // the player's bank, from ctx.bank
    this.gunTimer = O.guns.interval;
    this.buyTimer = O.security.firstDelay;
    this._orders  = [];          // { t }: contractors ordered, still warping in
    this._liveContractors = 0;

    this._clock  = 0;
    this._target = null;
    this._bounds = { width: CANVAS.width, height: CANVAS.height };

    const r = this.radius;
    const D = O.dish, V = O.vault, G = O.guns;
    this.dish  = this._mount(new Dish(this,  { id: 'dish',  offset: { x: D.x * r, y: D.y * r }, radius: D.radius, hp: D.hp, color: D.color }));
    this.vault = this._mount(new Vault(this, { id: 'vault', offset: { x: V.x * r, y: V.y * r }, radius: V.radius, hp: V.hp, color: V.color }));
    this.guns  = [-1, 1].map(side =>
      this._mount(new Gun(this, { id: 'gun', offset: { x: G.x * r, y: side * G.y * r }, radius: G.radius, hp: G.hp, color: G.color })));
  }

  _mount(part) {
    this.parts.push(part);
    part.place(this);
    return part;
  }

  // The ship's end of the beam, while it's charging or locked.
  get beamTarget() { return this.beam !== 'idle' ? this._target : null; }

  update(dt, bounds, ctx = {}) {
    this._bounds = bounds;
    this._clock += dt;
    super.update(dt, bounds, ctx);
    for (const p of this._popups) { p.t += dt; p.pos.y -= OFFICER.beam.popup.rise * dt; }
    this._popups = this._popups.filter(p => p.t < OFFICER.beam.popup.life);
  }

  // A capsule along its heading: the long hull, not its bounding circle.
  overlaps(obj, bounds) {
    const d = delta(this.pos, obj.pos, bounds);
    const c = Math.cos(this.angle), s = Math.sin(this.angle);
    const along  = d.x * c + d.y * s;
    const across = -d.x * s + d.y * c;
    const spine = this.radius * OFFICER.hullSpine;
    const off = along - Math.max(-spine, Math.min(spine, along));
    const reach = this.radius * OFFICER.hullBeam + obj.radius;
    return off * off + across * across < reach * reach;
  }

  // --- behaviour -------------------------------------------------------------

  think(dt, bounds, { target = null, enemies = [], bombers = [], bank = 0 } = {}) {
    this._target = target;
    this._bank = bank;
    this._liveContractors = enemies.filter(h => h.owner === this).length +
                            bombers.filter(h => h.owner === this).length;
    this._steer(dt, bounds, target);
    this._updateDish(dt);
    this._updateBeam(dt, bounds, target);
    this._updateGuns(dt, bounds, target);
    this._updateSecurity(dt, bounds, target);
  }

  // Far: head for the ship. Close: veer away. In the band: cruise broadside.
  _steer(dt, bounds, target) {
    const O = OFFICER;
    let want = this.angle;
    if (target) {
      const d = delta(this.pos, target.pos, bounds);
      const len = dist(d);
      const toward = Math.atan2(d.y, d.x);
      if (len > O.standoff + O.standoffBand) want = toward;
      else if (len < O.standoff - O.standoffBand) want = toward + Math.PI;
      else {
        const a = toward + Math.PI / 2, b = toward - Math.PI / 2;
        want = Math.abs(angleDiff(a, this.angle)) < Math.abs(angleDiff(b, this.angle)) ? a : b;
      }
    }
    const step = O.turnRate * dt;
    this.angle += Math.max(-step, Math.min(step, angleDiff(want, this.angle)));
    const k = Math.min(1, O.steer * dt);
    this.vel.x += (Math.cos(this.angle) * this.cruise - this.vel.x) * k;
    this.vel.y += (Math.sin(this.angle) * this.cruise - this.vel.y) * k;
  }

  // A shot-off dish reboots after repairTime.
  _updateDish(dt) {
    if (!this.dish.dead) return;
    this._dishDownT -= dt;
    if (this._dishDownT > 0) return;
    this.dish.dead = false;
    this.dish.hp = this.dish.maxHp;
    this.emit({ type: 'sfx', name: 'beamCharge' });
  }

  _updateBeam(dt, bounds, target) {
    const B = OFFICER.beam;
    if (this.dish.dead) return;
    const reach = target ? dist(delta(this.dish.pos, target.pos, bounds)) : Infinity;
    switch (this.beam) {
      case 'idle':
        this.beamT -= dt;
        if (this.beamT <= 0 && reach <= B.range) {
          this.beam = 'charge';
          this.beamT = B.charge;
          this.emit({ type: 'sfx', name: 'beamCharge' });
        }
        break;
      case 'charge':
        this.beamT -= dt;
        if (!target) { this._endBeam(false, 1); break; }
        if (this.beamT > 0) break;
        if (reach > B.range) { this._endBeam(false, 1); break; }
        this.beam = 'lock';
        this.beamT = B.duration;
        this.emit({ type: 'sfx', name: 'beamLock' });
        if (!this._lockedOnce) {
          this._lockedOnce = true;
          const text = BOSS.roster.officer?.lock;
          if (text) this.emit({ type: 'taunt', text });
        }
        break;
      case 'lock': {
        this.beamT -= dt;
        if (!this.collections && this._bank <= 0) this._startCollections();
        if (!target || (!this.collections && reach > B.breakRange)) { this._endBeam(true); break; }
        if (this.beamT <= 0) { this._endBeam(false); break; }
        this._tow(dt, bounds, target);
        this._drainAcc += B.drainRate * dt;
        const n = Math.floor(this._drainAcc);
        if (n > 0) {
          this._drainAcc -= n;
          this.emit({ type: 'drain', amount: n });
        }
        break;
      }
    }
  }

  // snap: the lock was broken (sound). cooldown: override the next wait.
  _endBeam(snap, cooldown = null) {
    const B = OFFICER.beam;
    if (snap && this.beam === 'lock') this.emit({ type: 'sfx', name: 'tetherSnap' });
    this.beam = 'idle';
    this.beamT = cooldown ?? (this.late ? B.lateCooldown : B.cooldown);
    this._drainAcc = 0;
    this.collections = false;
  }

  // The bank ran dry mid-lock (or was already): the lock turns into collections.
  _startCollections() {
    this.collections = true;
    this.beamT += OFFICER.beam.debtExtend;
    this.emit({ type: 'sfx', name: 'debtStamp' });
    const lines = BOSS.roster.officer?.debt ?? [];
    if (this._debtLines < lines.length) this.emit({ type: 'taunt', text: lines[this._debtLines++] });
  }

  // Reel the ship in toward holdDist from the yacht's centre and hold it there. In
  // collections a spring beyond holdDist grows with distance, so no thrust escapes it.
  _tow(dt, bounds, target) {
    const B = OFFICER.beam;
    const d = delta(target.pos, this.pos, bounds); // ship → yacht
    const len = dist(d) || 1;
    const over = len - B.holdDist;
    let a = B.pull * Math.max(-1, Math.min(1, over / B.holdSoft));
    if (this.collections && over > 0) a = Math.min(1, over / B.holdSoft) * B.debtPull + B.debtSpring * over;
    target.vel.x += (d.x / len) * a * dt;
    target.vel.y += (d.y / len) * a * dt;
  }

  // The game took `paid` § from the bank for the beam, and booked `debt` § of debt.
  deposit(paid, debt = 0) {
    this.owed += paid;
    if (!this.vault.dead) this.budget += paid;
    if (debt > 0) {
      this.debt += debt;
      if (this._target) this._popups.push({ pos: { ...this._target.pos }, text: `-§${debt}`, t: 0 });
    }
  }

  _updateGuns(dt, bounds, target) {
    const G = OFFICER.guns;
    this.gunTimer -= dt;
    if (this.gunTimer > 0) return;
    this.gunTimer = this.late ? G.lateInterval : G.interval;
    if (!target) return;
    const n = this.late ? G.lateSpread : 1;
    for (const gun of this.guns) {
      if (gun.dead) continue;
      const d = delta(gun.pos, target.pos, bounds);
      if (dist(d) > G.range) continue;
      const aim = Math.atan2(d.y, d.x);
      for (let i = 0; i < n; i++) {
        this.fire(aim + (i - (n - 1) / 2) * G.spreadArc, { from: gun.pos, speed: G.bulletSpeed, color: G.bulletColor });
      }
    }
  }

  _updateSecurity(dt, bounds, target) {
    const S = OFFICER.security;
    for (const o of this._orders) o.t -= dt;
    this._orders = this._orders.filter(o => o.t > 0);
    this.buyTimer -= dt;
    if (this.vault.dead || this.buyTimer > 0) return;
    if (this._buy(bounds, target)) this.buyTimer = S.interval;
  }

  get _securityMax() {
    return this.liquidating ? OFFICER.security.lateMax : OFFICER.security.max;
  }

  // Order one contractor it can afford, if it's under its limit. Returns true if it did.
  _buy(bounds, target) {
    const S = OFFICER.security;
    if (this._liveContractors + this._orders.length >= this._securityMax) return false;
    const item = pickWeighted(S.menu.filter(m => m.cost <= this.budget));
    if (!item) return false;
    this.budget -= item.cost;

    let at = null;
    for (let i = 0; i < 12 && !at; i++) {
      const a = Math.random() * Math.PI * 2;
      const p = { x: this.pos.x + Math.cos(a) * S.orderDist, y: this.pos.y + Math.sin(a) * S.orderDist };
      wrap(p, bounds.width, bounds.height);
      if (!target || dist(delta(p, target.pos, bounds)) >= S.minShipDist) at = p;
    }
    if (!at) {
      // Every spot near the yacht is too close: send it in from the far side.
      const away = target ? Math.atan2(this.pos.y - target.pos.y, this.pos.x - target.pos.x) : 0;
      at = { x: this.pos.x + Math.cos(away) * S.orderDist, y: this.pos.y + Math.sin(away) * S.orderDist };
      wrap(at, bounds.width, bounds.height);
    }
    this.emit({ type: 'warpHostile', kind: item.kind, at, entry: { ...item.entry, owner: this } });
    this.emit({ type: 'sfx', name: 'kaching' });
    this.emit({ type: 'sparks', at: { ...this.vault.pos }, count: OFFICER.security.buySparks, color: OFFICER.vault.color });
    this._orders.push({ t: S.landTime });
    return true;
  }

  // § leave the vault as loot at `at` (a hit on it, its destruction, the liquidation).
  // They come off what it owes the player first.
  _spill(n, at) {
    n = Math.min(n, this.budget);
    if (n <= 0) return;
    this.budget -= n;
    this.owed = Math.max(0, this.owed - n);
    this.emit({ type: 'loot', at: { ...at }, loot: payout(n) });
  }

  // --- hooks -------------------------------------------------------------------

  onHit() {
    if (Math.random() >= OFFICER.leakChance) return;
    // A coin knocked loose somewhere along the hull. Free money: not from the vault.
    const t = (Math.random() * 2 - 1) * this.radius * OFFICER.hullSpine;
    const at = { x: this.pos.x + Math.cos(this.angle) * t, y: this.pos.y + Math.sin(this.angle) * t };
    wrap(at, this._bounds.width, this._bounds.height);
    this.emit({ type: 'loot', at, loot: { minCoins: 1, maxCoins: 1 } });
  }

  hitPart(part, damage) {
    const r = super.hitPart(part, damage);
    if (part === this.vault && !r.destroyed && !part.dead && this.vulnerable) {
      this._spill(OFFICER.vault.spillPerHit, part.pos);
    }
    return r;
  }

  onPartDestroyed(part) {
    if (part === this.dish) {
      this._endBeam(true);
      this._dishDownT = OFFICER.dish.repairTime;
    } else if (part === this.vault) {
      this._spill(this.budget, part.pos);
      this.emit({ type: 'sfx', name: 'kaching' });
      const text = BOSS.roster.officer?.vault;
      if (text) this.emit({ type: 'taunt', text });
    }
  }

  onPhase(index) {
    if (index === 0) {
      this.late = true;
    } else if (index === 1) {
      this.late = true;
      this.liquidating = true;
      this.cruise = OFFICER.lateSpeed;
      if (!this.vault.dead) {
        while (this._buy(this._bounds, this._target)) { /* everything must go */ }
        this._spill(this.budget, this.vault.pos);
        this.buyTimer = OFFICER.security.interval;
      }
    }
  }

  // Pays back what it still owes, with interest.
  onDeath() {
    this.spin = Math.random() < 0.5 ? -1 : 1; // the death tumble's direction
    this._endBeam(false);
    const total = Math.ceil(this.owed * OFFICER.interest) + this.debt;
    this.owed = 0;
    this.debt = 0;
    if (total > 0) this.emit({ type: 'loot', at: { ...this.pos }, loot: payout(total) });
  }

  // --- drawing -----------------------------------------------------------------

  draw(ctx, bounds) {
    if (!this.materialising && !this.dying) this._drawBeam(ctx, bounds);
    super.draw(ctx, bounds);
    this._drawPopups(ctx, bounds);
  }

  _drawPopups(ctx, bounds) {
    if (!this._popups.length) return;
    const P = OFFICER.beam.popup;
    ctx.save();
    ctx.fillStyle = OFFICER.beam.debtColor;
    ctx.font = P.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of this._popups) {
      ctx.globalAlpha = 1 - p.t / P.life;
      drawAtWrappedPositions(p.pos, 20, bounds, (x, y) => ctx.fillText(p.text, x, y));
    }
    ctx.restore();
  }

  // Charging: a flickering dashed aim line. Locked: a tractor cone, widening toward
  // the ship, with coins flowing up it into the yacht.
  _drawBeam(ctx, bounds) {
    const t = this.beamTarget;
    if (!t || this.dish.dead) return;
    const B = OFFICER.beam;
    const from = this.dish.pos;
    const d = delta(from, t.pos, bounds);
    const len = dist(d) || 1;
    const ux = d.x / len, uy = d.y / len;
    const nx = -uy, ny = ux;
    const color = this.collections ? B.debtColor : B.color;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    drawAtWrappedPositions(from, len + B.width, bounds, (x, y) => {
      if (this.beam === 'charge') {
        ctx.globalAlpha = 0.35 + 0.45 * (Math.sin(this._clock * 30) > 0 ? 1 : 0);
        ctx.setLineDash(B.chargeDash);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + d.x, y + d.y);
        ctx.stroke();
        ctx.setLineDash([]);
        return;
      }
      const w = B.width;
      ctx.globalAlpha = B.alpha * 0.25;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + d.x + nx * w, y + d.y + ny * w);
      ctx.lineTo(x + d.x - nx * w, y + d.y - ny * w);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = B.alpha;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + d.x + nx * w, y + d.y + ny * w);
      ctx.moveTo(x, y);
      ctx.lineTo(x + d.x - nx * w, y + d.y - ny * w);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (this.collections) {
        // IOU slips sliding down the beam onto the ship.
        const [sw, sh] = B.slipSize;
        const ang = Math.atan2(d.y, d.x);
        for (let i = 0; i < B.glyphs; i++) {
          const f = (this._clock * B.glyphSpeed + i / B.glyphs) % 1; // 0 at the dish → 1 at the ship
          ctx.save();
          ctx.translate(x + d.x * f, y + d.y * f);
          ctx.rotate(ang + Math.sin(this._clock * 5 + i) * 0.4);
          ctx.strokeRect(-sw / 2, -sh / 2, sw, sh);
          ctx.beginPath();
          ctx.moveTo(-sw / 2 + 2, 0);
          ctx.lineTo(sw / 2 - 2, 0);
          ctx.stroke();
          ctx.restore();
        }
        return;
      }
      // Coins riding the beam home, spinning as they go.
      for (let i = 0; i < B.glyphs; i++) {
        const f = 1 - ((this._clock * B.glyphSpeed + i / B.glyphs) % 1); // 1 at the ship → 0 at the dish
        const gx = x + d.x * f, gy = y + d.y * f;
        const flip = Math.abs(Math.cos(this._clock * 6 + i));
        ctx.beginPath();
        ctx.ellipse(gx, gy, Math.max(0.5, B.glyphRadius * flip), B.glyphRadius, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
    ctx.restore();
  }

  // The yacht, bow along +x: hull, deck line, superstructure and bridge, lit windows,
  // the logo (a handshake on fire) and the engines. Stroke colour is set.
  drawBody(ctx, x, y) {
    const O = OFFICER;
    const r = this.radius;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.angle);
    ctx.scale(r, r);
    ctx.lineWidth = ctx.lineWidth / r;

    poly(ctx, HULL);
    poly(ctx, DECK);
    rect(ctx, -0.3, -0.15, 0.6, 0.3);   // superstructure
    rect(ctx, -0.1, -0.09, 0.32, 0.18); // bridge
    ctx.beginPath();                    // windscreen
    ctx.moveTo(0.17, -0.09);
    ctx.lineTo(0.22, 0);
    ctx.lineTo(0.17, 0.09);
    ctx.stroke();

    // Windows along both sides of the superstructure; the odd one flickers.
    ctx.save();
    ctx.strokeStyle = O.windowColor;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      if (Math.sin(this._clock * 1.7 + i * 2.3) > 0.85) continue;
      const wx = -0.26 + i * 0.08;
      for (const side of [-1, 1]) {
        ctx.moveTo(wx, side * 0.12);
        ctx.lineTo(wx + 0.04, side * 0.12);
      }
    }
    ctx.stroke();
    ctx.restore();

    // The logo: a handshake (two clasped strokes) on fire.
    ctx.save();
    ctx.translate(-0.2, 0);
    ctx.beginPath();
    ctx.moveTo(-0.05, 0.03); ctx.lineTo(0.01, -0.01);
    ctx.moveTo(0.05, 0.03);  ctx.lineTo(-0.01, -0.01);
    ctx.stroke();
    ctx.strokeStyle = O.flameColor;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const fx = -0.03 + i * 0.03;
      const h = 0.05 + 0.025 * Math.sin(this._clock * 9 + i * 2);
      ctx.moveTo(fx - 0.012, -0.015);
      ctx.lineTo(fx, -0.015 - h);
      ctx.lineTo(fx + 0.012, -0.015);
    }
    ctx.stroke();
    ctx.restore();

    // Engines: two flickering plumes off the stern.
    if (!this.dying) {
      ctx.save();
      ctx.strokeStyle = O.flameColor;
      ctx.beginPath();
      for (const side of [-1, 1]) {
        const len = 0.1 + 0.05 * Math.sin(this._clock * 23 + side);
        ctx.moveTo(-0.86, side * 0.12 - 0.04);
        ctx.lineTo(-0.86 - len, side * 0.12);
        ctx.lineTo(-0.86, side * 0.12 + 0.04);
      }
      ctx.stroke();
      ctx.restore();
    }

    // The dish's empty mount while it reboots.
    if (this.dish.dead && !this.dying) {
      ctx.save();
      ctx.strokeStyle = O.armourColor;
      ctx.globalAlpha = Math.sin(this._clock * 8) > 0 ? 1 : 0.4;
      ctx.beginPath();
      ctx.arc(O.dish.x, O.dish.y, (O.dish.radius * 0.5) / r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  outline() {
    const c = Math.cos(this.angle), s = Math.sin(this.angle);
    const pts = HULL.map(([px, py]) => ({
      x: (px * c - py * s) * this.radius,
      y: (px * s + py * c) * this.radius,
    }));
    return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
  }
}

// Hull and deck outlines, × r, bow along +x.
const HULL = [[1, 0], [0.6, -0.3], [-0.72, -0.3], [-0.86, -0.18], [-0.86, 0.18], [-0.72, 0.3], [0.6, 0.3]];
const DECK = [[0.82, 0], [0.5, -0.22], [-0.66, -0.22], [-0.66, 0.22], [0.5, 0.22]];

// The takeover dish: a bowl that turns to face the ship, glowing while it charges or holds.
class Dish extends BossPart {
  draw(ctx, bounds, warpT = 0) {
    const boss = this.boss;
    const r = this.radius;
    const d = boss._target ? delta(this.pos, boss._target.pos, bounds) : null;
    const face = d ? Math.atan2(d.y, d.x) : boss.angle;
    const live = boss.beam !== 'idle';
    ctx.save();
    ctx.strokeStyle = this.hitFlash > 0 ? BOSS.hitFlashColor : this.color;
    ctx.globalAlpha = 1 - warpT;
    drawAtWrappedPositions(this.pos, r * 1.5, bounds, (x, y) => {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, r, face - 1.1, face + 1.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(face) * r * 1.3, y + Math.sin(face) * r * 1.3);
      ctx.stroke();
      if (live) {
        ctx.globalAlpha = (1 - warpT) * (0.3 + 0.3 * Math.sin(boss._clock * 20));
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();
  }
}

// The vault: a strongbox with a dial, its budget counter printed upright over it.
class Vault extends BossPart {
  draw(ctx, bounds, warpT = 0) {
    const V = OFFICER.vault;
    const boss = this.boss;
    const r = this.radius;
    ctx.save();
    ctx.strokeStyle = this.hitFlash > 0 ? BOSS.hitFlashColor : this.color;
    ctx.globalAlpha = 1 - warpT;
    drawAtWrappedPositions(this.pos, r * 1.6, bounds, (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(boss.angle);
      ctx.strokeRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
      ctx.restore();
      ctx.save();
      ctx.fillStyle = V.textColor;
      ctx.font = V.font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`§${boss.budget}`, x, y);
      ctx.restore();
    });
    ctx.restore();
  }
}

// A deck gun: a turret ring and a barrel that tracks the ship.
class Gun extends BossPart {
  draw(ctx, bounds, warpT = 0) {
    const boss = this.boss;
    const r = this.radius;
    const t = boss._target;
    const d = t ? delta(this.pos, t.pos, bounds) : null;
    const aim = d ? Math.atan2(d.y, d.x) : boss.angle;
    ctx.save();
    ctx.strokeStyle = this.hitFlash > 0 ? BOSS.hitFlashColor : this.color;
    ctx.globalAlpha = 1 - warpT;
    drawAtWrappedPositions(this.pos, r * 2, bounds, (x, y) => {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(aim) * r * 0.7, y + Math.sin(aim) * r * 0.7);
      ctx.lineTo(x + Math.cos(aim) * r * 1.6, y + Math.sin(aim) * r * 1.6);
      ctx.stroke();
    });
    ctx.restore();
  }
}

// Loot worth exactly `n` §: coins, with enough of it as platinum to keep the coin
// count at or under payoutMaxCoins.
function payout(n) {
  const plat = Math.max(0, Math.ceil((n - OFFICER.payoutMaxCoins) / PLATINUM.value));
  const coins = n - plat * PLATINUM.value;
  return { minCoins: coins, maxCoins: coins, minPlatinum: plat, maxPlatinum: plat };
}

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.stroke();
}

function rect(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.stroke();
}

// An item from `items` ({ weight }), chosen at random in proportion; null if empty.
function pickWeighted(items) {
  if (!items.length) return null;
  let r = Math.random() * items.reduce((sum, m) => sum + m.weight, 0);
  for (const m of items) {
    r -= m.weight;
    if (r <= 0) return m;
  }
  return items[items.length - 1];
}

function angleDiff(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

// Shortest toroidal offset from a to b.
function delta(a, b, bounds) {
  let dx = b.x - a.x, dy = b.y - a.y;
  if (dx >  bounds.width  / 2) dx -= bounds.width;
  else if (dx < -bounds.width  / 2) dx += bounds.width;
  if (dy >  bounds.height / 2) dy -= bounds.height;
  else if (dy < -bounds.height / 2) dy += bounds.height;
  return { x: dx, y: dy };
}

function dist(d) {
  return Math.hypot(d.x, d.y);
}
