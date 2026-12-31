import { bossHp } from '../../difficulty.js';
import { INQUISITOR, CATHEDRAL, BOSS, CANVAS, ASTEROID } from '../../config.js';
import { Boss, BossPart } from '../boss.js';
import { Asteroid } from '../asteroid.js';
import { WallPart, SIDES, drawCathedral, drawGargoyle, drawPulpit, drawRose, angleDiff, ease } from './cathedral.js';
import { drawAtWrappedPositions, wrap } from '../../utils/canvas.js';
import { wrappedDelta } from '../../utils/collision.js';

// L25 boss: the Inquisitor, whose flagship is a cathedral (see LEVELS.md / FUTURE.md).
// The fight runs through `act`:
//  'arrive'   the cathedral appears, small and far off, its doors shut. Nothing is
//             dangerous.
//  'beam'     the doors open and it grows until it fills the screen, as its tractor beam
//             reels in the ship (`gripping`: the game hands over the
//             controls and nothing can kill it) and every rock near the doors.
//  'swallow'  the doors shut over the screen and open again on the nave.
//  'inside'   the edges of the world are its walls (src/walls.js): everything bounces.
//             Gargoyles sing the hymn, a note a shot. They break by gunfire, by rocks
//             bouncing into them, and by a purple rock going off nearby. She keeps
//             swallowing rocks, which come in through a door that glows first.
//  'sick'     the last gargoyle is gone: the place heaves, then throws the ship out.
//  'outside'  the cathedral has burst into pieces and she is out in her pulpit. Gargoyles
//             that broke off it have woken (Flyer): some carry the pieces back to her, and
//             the rest dive at the ship. Shoot a carrier and it drops its piece. A docked
//             tower shoots, the bell throws the ship back, the rose window sweeps a beam,
//             and the rest are armour. A piece the player breaks, loose or docked, is gone
//             for good. With no pieces left she is `bare`, flees, and can be hurt.
// Her hp bar is the whole fight: gargoyles are its first half, pieces most of the second.
export class Inquisitor extends Boss {
  constructor(x, y, opts = {}) {
    super(x, y, { ...opts, size: INQUISITOR.facade.startRadius });
    this.spin   = 0;
    this.vel    = { x: 0, y: 0 };
    this.act    = 'arrive';
    this.actT   = 0;      // s in this act
    this.gripping = false;
    this._grip  = null;   // { from, d, angle } while the ship is being dragged
    this._placed = false;
    this._clock = 0;
    this._cover = 0;      // 0..1: how far the doors are shut over the screen
    this._white = 0;      // 0..1: the flash as the ship is thrown out
    this._cue   = null;   // { t, ship } while the ship is pointed out after that
    this._bounds = { width: CANVAS.width, height: CANVAS.height };

    // Inside
    this.belly     = [];  // rocks swallowed and not yet let in
    this.gargoyles = [];
    this.dark      = {};  // side → 0..1 once its gargoyles are gone
    this.door      = null; // { side, t, rock } while one is glowing or open
    this._doorT    = INQUISITOR.door.first;
    this._swallowed = 0;
    this._purples  = [];  // purple rocks in the nave last frame: { rock, pos }
    this._beat = 0; this._beatT = INQUISITOR.hymn.first; this._singer = 0;
    this._clockwork = null; // the music's clock this frame (musicClock), or null
    this._tollBar = null;   // the bar the bell would toll in if it swung now
    this._fall = null;    // s since the walls came down

    // Outside
    this.loose   = [];    // pieces adrift: Asteroids with a `piece` kind
    this.lost    = 0;     // pieces broken
    this.rebuilt = false;
    this.bare    = false;
    this.facing  = Math.PI / 2;
    this.strafe  = Math.random() < 0.5 ? -1 : 1;
    this._wakeT  = INQUISITOR.flyer.first;
    this._stunT  = 0;     // s she and her flyers are stunned for (the bell broke)
    this.tollT   = INQUISITOR.toll.first;
    this.tolling = null;  // s into the bell's swing, or null
    this.waves   = [];    // rings of sound: { pos, r, hit }
    this.sweepT  = INQUISITOR.sweep.first;
    this.ray     = null;  // the rose window's beam: { t, lit, mid, dir }
    this._said   = new Set(); // taunts shown once
    this._shotT  = INQUISITOR.shot.interval;
    this._shotCharge = null;
    this._orbit  = 0;
  }

  // Touching her does nothing until she is out in the open.
  get harmless() { return this.act !== 'outside'; }
  get total()    { return INQUISITOR.pieces.kinds.length; }
  get docked()   { return this.act === 'outside' ? this.parts.filter(p => !p.dead && p instanceof Docked) : []; }

  _go(act) { this.act = act; this.actT = 0; }

  update(dt, bounds, ctx = {}) {
    this._bounds = bounds;
    this._clock += dt;
    if (!this._placed) this._place(bounds, ctx.target);
    if (this._fall !== null) this._fall += dt;
    super.update(dt, bounds, ctx);
  }

  // Across the upper field, as far from the ship as it can be.
  _place(bounds, target) {
    this._placed = true;
    const y = bounds.height * INQUISITOR.facade.at;
    const spots = [0.25, 0.5, 0.75].map(k => ({ x: bounds.width * k, y }));
    const from = target?.pos ?? spots[1];
    spots.sort((a, b) => Math.hypot(b.x - from.x, b.y - from.y) - Math.hypot(a.x - from.x, a.y - from.y));
    this.pos.x = spots[0].x;
    this.pos.y = spots[0].y;
  }

  think(dt, bounds, { target = null, asteroids = [], bullets = [], music = null } = {}) {
    this.actT += dt;
    this._clockwork = music?.(this.music) ?? null;
    switch (this.act) {
      case 'arrive':  this._arrive(target, bounds); break;
      case 'beam':    this._beam(dt, bounds, target, asteroids); break;
      case 'swallow': this._swallow(target, bounds, asteroids); break;
      case 'inside':  this._inside(dt, bounds, target, asteroids); break;
      case 'sick':    this._sick(target, bounds, asteroids); break;
      case 'outside': this._outside(dt, bounds, target, asteroids, bullets); break;
    }
    this._white = Math.max(0, this._white - dt / INQUISITOR.eject.flash);
    if (this._cue && ((this._cue.t += dt) >= INQUISITOR.eject.cue.time || !target)) this._cue = null;
  }

  // --- swallowed ---------------------------------------------------------------

  // How far the cathedral has grown, 0 → 1. Its doorway stays at `pos`.
  get grown() {
    if (this.act === 'arrive') return 0;
    return this.act === 'beam' ? Math.min(1, this.actT / INQUISITOR.beam.time) : 1;
  }

  _arrive(target, bounds) {
    if (this.actT < INQUISITOR.facade.holdTime || !target) return;
    this._go('beam');
    this.playTrack('bossInquisitorBeam');
    this._seize(target, this.pos, bounds);
    this.emit({ type: 'sfx', name: 'beamLock' });
    this.emit({ type: 'sfx', name: 'beamCharge' });
  }

  // Take the ship's controls and drag it to `to`.
  _seize(target, to, bounds) {
    this.gripping = true;
    this._grip = { from: { ...target.pos }, d: wrappedDelta(target.pos, to, bounds), angle: target.angle ?? 0 };
  }

  // k: 0 → 1 along the way; it spins and shrinks (to `scale`) as it goes.
  _drag(target, k, scale) {
    const g = this._grip;
    target.pos.x = g.from.x + g.d.x * k * k;
    target.pos.y = g.from.y + g.d.y * k * k;
    wrap(target.pos, this._bounds);
    target.vel.x = target.vel.y = 0;
    target.angle = g.angle + k * k * INQUISITOR.beam.spins * Math.PI * 2;
    target.drawScale = 1 - (1 - scale) * k * k;
  }

  _release(target) {
    this.gripping = false;
    this._grip = null;
    if (target) target.drawScale = 1;
  }

  _beam(dt, bounds, target, asteroids) {
    const B = INQUISITOR.beam;
    const k = Math.min(1, this.actT / B.time);
    this._drag(target, k, B.shrink);
    this.emit({ type: 'shake', px: B.shake * k });
    const eaten = [];
    for (const rock of asteroids) {
      const d = wrappedDelta(rock.pos, this.pos, bounds);
      const len = Math.hypot(d.x, d.y) || 1;
      if (len < B.gulp) { eaten.push(rock); continue; }
      rock.cruise = null;
      const s = Math.min(1, B.rockSteer * dt);
      rock.vel.x += (d.x / len * B.rockSpeed - rock.vel.x) * s;
      rock.vel.y += (d.y / len * B.rockSpeed - rock.vel.y) * s;
    }
    if (eaten.length) this._eat(eaten);
    if (k >= 1) { this._go('swallow'); this.emit({ type: 'sfx', name: 'doorsClose', args: [INQUISITOR.swallow.shut] }); }
  }

  _eat(rocks) {
    this.belly.push(...rocks);
    this.emit({ type: 'crumbleAsteroids', rocks, quiet: true });
    this.emit({ type: 'sfx', name: 'gulp' });
  }

  _swallow(target, bounds, asteroids) {
    const W = INQUISITOR.swallow;
    const open = W.shut + W.dark;
    this._cover = this.actT < W.shut ? ease(this.actT / W.shut)
      : this.actT < open ? 1 : 1 - ease(Math.min(1, (this.actT - open) / W.open));
    if (this.actT >= W.shut && !this.gargoyles.length) {
      this.playTrack('silence');
      this._enter(target, bounds, asteroids);
    }
    if (this.actT >= open) this.playTrack('bossInquisitorChoir');
    if (this.actT < open + W.open) return;
    this._cover = 0;
    this._release(target);
    this._go('inside');
  }

  // Behind the shut doors: swap the field for the nave.
  _enter(target, bounds, asteroids) {
    if (asteroids.length) this._eat([...asteroids]);
    this.pos = { x: bounds.width / 2, y: bounds.height / 2 };
    for (const side of SIDES) {
      this.dark[side] = 0;
      for (const at of INQUISITOR.gargoyle.at) this.gargoyles.push(new Gargoyle(this, { side, at }));
    }
    this.parts = [...this.gargoyles];
    this.emit({ type: 'raiseWalls', inset: CATHEDRAL.inset });
    target.pos.x = bounds.width / 2;
    target.pos.y = bounds.height - INQUISITOR.swallow.shipFrom;
    target.vel.x = target.vel.y = 0;
    target.angle = -Math.PI / 2;
    target.drawScale = 1;
    this.emit({ type: 'protectShip', time: INQUISITOR.swallow.dark + INQUISITOR.swallow.open + INQUISITOR.swallow.grace });
    this.emit({ type: 'taunt', text: BOSS.roster.inquisitor.inside });
  }

  // --- inside ------------------------------------------------------------------

  _inside(dt, bounds, target, asteroids) {
    for (const side of SIDES) {
      if (this._choir(side).length === 0) this.dark[side] = Math.min(1, this.dark[side] + dt / INQUISITOR.gargoyle.darkTime);
    }
    this._sing(dt, bounds, target);
    this._doorman(dt, bounds, target, asteroids);
    this._watchPurples(asteroids);
    this._rocksVsGargoyles(asteroids);
    if (this._choir().length === 0) {
      this._go('sick');
      this.playTrack('silence');
      this.door = null;
      this.emit({ type: 'protectShip', time: INQUISITOR.eject.heave });
      this.emit({ type: 'taunt', text: BOSS.roster.inquisitor.sick });
      this.emit({ type: 'sfx', name: 'grind' });
    }
  }

  _choir(side = null) { return this.gargoyles.filter(g => !g.dead && (!side || g.side === side)); }

  // 0 with every gargoyle standing → 1 with one left: the fewer there are, the faster she
  // swallows rocks.
  get hunger() { return 1 - Math.max(0, this._choir().length - 1) / Math.max(1, this.gargoyles.length - 1); }

  // The hymn: a note a beat, each sung by the next gargoyle in turn. The ones left cover
  // for the ones that are gone. The track playing is the hymn without its tune, so they
  // keep to its beat; with no sound they keep their own.
  _sing(frame, bounds, target) {
    const H = INQUISITOR.hymn;
    const music = this._clockwork;
    let dt = frame;
    if (music) { // hurry or drag a little until the beats line up
      const late = music.time / H.beat - (1 - this._beatT / H.beat);
      const off = (late - Math.round(late)) * H.beat; // s behind the music
      dt += Math.max(-H.catchUp * frame, Math.min(H.catchUp * frame, off));
    }
    for (const g of this._choir()) {
      if (g.charge === null) continue;
      g.charge -= dt;
      if (g.charge > 0) continue;
      g.charge = null;
      if (!target) continue;
      const m = g.mouth();
      const d = wrappedDelta(m, target.pos, bounds);
      this.fire(Math.atan2(d.y, d.x), { from: m, speed: H.shotSpeed, color: INQUISITOR.gargoyle.shotColor });
      this.emit({ type: 'sfx', name: 'hymnNote', args: [g.note] });
    }
    this._beatT -= dt;
    if (this._beatT > 0) return;
    this._beatT += H.beat;
    if (music) this._beat = Math.round(music.time / H.beat);
    const note = H.notes[(this._beat++ + H.tellBeats) % H.notes.length]; // the one due when it fires
    const living = this._choir();
    const ready = living.filter(g => g.charge === null);
    if (note === null || !target || !ready.length || living.length - ready.length >= H.maxVoices) return;
    const g = ready[this._singer++ % ready.length];
    g.note = note;
    g.charge = H.beat * H.tellBeats;
  }

  // Swallowed rocks come in one at a time: the door glows, opens, and in it drifts.
  _doorman(dt, bounds, target, asteroids) {
    const D = INQUISITOR.door;
    if (this.door) {
      const door = this.door;
      door.t += dt;
      if (door.rock && door.t >= door.glow) {
        const rock = door.rock;
        door.rock = null;
        const p = doorAt(door.side, bounds);
        const a = p.angle + (Math.random() - 0.5) * D.spread;
        rock.pos = { x: p.x, y: p.y };
        rock.vel = { x: Math.cos(a) * D.speed, y: Math.sin(a) * D.speed };
        this.emit({ type: 'spawnAsteroid', rock });
        this.emit({ type: 'sfx', name: 'gulp' });
      }
      if (door.t >= door.glow + D.open) this.door = null;
      return;
    }
    const faster = (from, to) => from + (to - from) * this.hunger;
    this._doorT = Math.min(this._doorT - dt, faster(D.interval, D.lastInterval)); // a loss is felt at once
    if (this._doorT > 0 || !target || asteroids.length >= Math.round(faster(D.maxRocks, D.lastMaxRocks)) || this._swallowed >= D.budget) return;
    this._doorT = faster(D.interval, D.lastInterval);
    const sides = SIDES.filter(s => { const p = doorAt(s, bounds); return Math.hypot(p.x - target.pos.x, p.y - target.pos.y) > D.clear; });
    const n = ++this._swallowed;
    let rock;
    if (n % D.purpleEvery === 0) {
      rock = new Asteroid(0, 0, 'fragile');
      rock.childCount = D.purpleShards; // a full burst would fill the nave
    } else {
      rock = this.belly.shift() ?? new Asteroid(0, 0, D.size);
    }
    this.door = { side: sides[Math.floor(Math.random() * sides.length)], t: 0, rock, glow: faster(D.glow, D.lastGlow) };
    this.emit({ type: 'sfx', name: 'gravityWarn' });
  }

  // A purple rock that is gone since last frame went off: its blast cracks statues.
  _watchPurples(asteroids) {
    const P = INQUISITOR.purple;
    const here = new Set(asteroids);
    for (const { rock, pos } of this._purples) {
      if (here.has(rock)) continue;
      this.emit({ type: 'sfx', name: 'burst' });
      this.emit({ type: 'sparks', at: pos, count: P.sparks, color: ASTEROID.sizes.fragile.color });
      this.emit({ type: 'shake', px: P.shake });
      for (const g of this._choir()) {
        if (Math.hypot(g.pos.x - pos.x, g.pos.y - pos.y) <= P.reach) this.hitPart(g, P.damage);
      }
    }
    this._purples = asteroids.filter(a => a.size === 'fragile').map(rock => ({ rock, pos: { ...rock.pos } }));
  }

  // A rock that bounces into a gargoyle cracks it: the bigger, the harder.
  _rocksVsGargoyles(asteroids) {
    for (const g of this._choir()) {
      for (const rock of asteroids) {
        const dx = rock.pos.x - g.pos.x, dy = rock.pos.y - g.pos.y;
        const len = Math.hypot(dx, dy) || 1;
        if (len >= rock.radius + g.radius) continue;
        const nx = dx / len, ny = dy / len;
        const into = -(rock.vel.x * nx + rock.vel.y * ny);
        if (into <= 0) continue; // already on its way out
        rock.vel.x += 2 * into * nx;
        rock.vel.y += 2 * into * ny;
        const at = { x: g.pos.x + nx * g.radius, y: g.pos.y + ny * g.radius };
        this.emit({ type: 'sparks', at, count: 8, color: g.color });
        this.emit({ type: 'sfx', name: 'stoneKnock' });
        this.hitPart(g, INQUISITOR.gargoyle.rockDamage[rock.size] ?? 1);
        if (rock.size === 'fragile') this.emit({ type: 'breakAsteroid', rock }); // and its blast follows
        if (g.dead) break;
      }
    }
  }

  // --- thrown out ----------------------------------------------------------------

  _sick(target, bounds, asteroids) {
    const E = INQUISITOR.eject;
    for (const side of SIDES) this.dark[side] = 1;
    this.emit({ type: 'shake', px: E.shake * Math.min(1, this.actT / E.heave) });
    if (!this.gripping) {
      if (this.actT < E.heave || !target) return;
      this._seize(target, { x: bounds.width / 2, y: bounds.height }, bounds); // the front doors
      this.actT = E.heave;
      this.emit({ type: 'sfx', name: 'belch' });
      return;
    }
    const k = Math.min(1, (this.actT - E.heave) / E.time);
    this._drag(target, k, 1);
    if (k >= 1) this._burst(target, bounds, asteroids);
  }

  // The cathedral comes apart around her, and the ship is out in the open again.
  _burst(target, bounds, asteroids) {
    const E = INQUISITOR.eject, P = INQUISITOR.pieces;
    this._white = 1;
    this._fall  = 0;
    this.emit({ type: 'dropWalls' });
    // The rocks still in the nave are pulverised, and pay out.
    if (asteroids.length) this.emit({ type: 'crumbleAsteroids', rocks: [...asteroids] });
    for (const rock of asteroids) this.emit({ type: 'loot', at: { ...rock.pos }, loot: P.rockLoot });
    this.belly = [];
    this._purples = [];

    this._release(target);
    target.pos.x = bounds.width / 2;
    target.pos.y = bounds.height * E.shipAt;
    target.vel.x = 0;
    target.vel.y = E.speed;
    target.angle = -Math.PI / 2;
    this.emit({ type: 'protectShip', time: E.grace });
    this._cue = { t: 0, ship: target };

    this.parts  = [];
    this.radius = INQUISITOR.pulpit.radius;
    this.pos    = { x: bounds.width / 2, y: bounds.height * INQUISITOR.pulpit.at };
    this._go('outside');
    P.kinds.forEach((kind, i) => {
      const a = ((i + 0.5) / P.kinds.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const rock = buildPiece(kind, this.pos.x + Math.cos(a) * P.from, this.pos.y + Math.sin(a) * P.from);
      const speed = P.minSpeed + Math.random() * (P.maxSpeed - P.minSpeed);
      rock.vel = { x: Math.cos(a) * speed, y: Math.sin(a) * speed };
      rock.cruise = P.cruise;
      if (P.kept.includes(i)) { // she never let go of these
        const part = new Docked(this, kind, rock.hp);
        part.turn = a;
        this.parts.push(part);
        return;
      }
      this.loose.push(rock);
      this.emit({ type: 'spawnAsteroid', rock });
    });
    for (let i = 0; i < INQUISITOR.flyer.start; i++) this._wakeOne((i / INQUISITOR.flyer.start) * Math.PI * 2);
    this._tally();
    this.phase = 1;
    const p = this.phases[0];
    this.music = 'bossInquisitorChase';
    this.emit({ type: 'phase', index: 0, taunt: p?.taunt ?? null });
    this.emit({ type: 'blast', at: { ...this.pos }, radius: P.blast });
  }

  // --- outside -------------------------------------------------------------------

  _outside(dt, bounds, target, asteroids, bullets) {
    this._stunT = Math.max(0, this._stunT - dt);
    const d = target ? wrappedDelta(this.pos, target.pos, bounds) : null;
    if (d) this.facing += angleDiff(Math.atan2(d.y, d.x), this.facing) * Math.min(1, INQUISITOR.pulpit.turn * dt);
    this._fly(dt, d);

    // Loose pieces the player has broken.
    const here = new Set(asteroids);
    for (const c of this.loose.filter(c => !here.has(c))) {
      this.loose = this.loose.filter(x => x !== c);
      this._pieceLost(c.piece);
    }
    if (this._stunT <= 0) {
      this._wake(dt);
      this._flock(dt, bounds, target);
      this._powers(dt, bounds, target);
    }
    this._updateWaves(dt, bounds, target, bullets);
    this._turnRing(dt);
    this._gunnery(dt, bounds, target);
  }

  _fly(dt, d) {
    const M = INQUISITOR.pulpit;
    let wx = 0, wy = 0;
    if (d && this._stunT <= 0) {
      const len = Math.hypot(d.x, d.y) || 1;
      const nx = d.x / len, ny = d.y / len;
      const close = this.bare ? -1 : Math.max(-1, Math.min(1, (len - M.standoff) / M.band)); // bare: she runs
      const side = M.strafe * this.strafe;
      wx = nx * close - ny * side;
      wy = ny * close + nx * side;
      const w = Math.max(1, Math.hypot(wx, wy));
      wx /= w; wy /= w;
    }
    const speed = this.bare ? M.bareSpeed : this.rebuilt ? M.rebuiltSpeed : M.speed;
    const k = Math.min(1, M.steer * dt);
    this.vel.x += (wx * speed - this.vel.x) * k;
    this.vel.y += (wy * speed - this.vel.y) * k;
  }

  // --- the flyers: gargoyles that broke off the wreck and woke up ---

  get flyers()   { return this.parts.filter(p => !p.dead && p instanceof Flyer); }
  get _carried() { return this.flyers.map(f => f.piece).filter(Boolean); }

  // She wakes another whenever there's room, until enough of the cathedral is gone.
  _wake(dt) {
    const Y = INQUISITOR.flyer;
    this._wakeT -= dt;
    if (this._wakeT > 0 || this.bare || this.lost >= Y.wakeUntil || this.flyers.length >= Y.max) return;
    this._wakeT = Y.wakeEvery;
    this._wakeOne(Math.random() * Math.PI * 2);
  }

  _wakeOne(a) {
    const f = new Flyer(this, { x: this.pos.x + Math.cos(a) * this.radius, y: this.pos.y + Math.sin(a) * this.radius }, a);
    this.parts.push(f);
    this.emit({ type: 'sparks', at: { ...f.pos }, count: 10, color: f.color });
    this.emit({ type: 'sfx', name: 'stoneKnock' });
  }

  // Each fetches a piece while there are carriers to spare; the rest go for the ship.
  _flock(dt, bounds, target) {
    const Y = INQUISITOR.flyer;
    const late = this.lost >= Y.lateAt;
    for (const f of this.flyers) {
      f.t += dt;
      f.clock += dt;
      switch (f.state) {
        case 'wake':
          f.vel.x = Math.cos(f.angle) * Y.wakeSpeed;
          f.vel.y = Math.sin(f.angle) * Y.wakeSpeed;
          if (f.t >= Y.wakeTime) f.go('hunt');
          break;
        case 'fetch':
          if (!this.loose.includes(f.piece)) { f.piece = null; f.go('hunt'); break; }
          if (this._head(f, f.piece.pos, Y.speed, dt, bounds) < Y.grab) {
            f.piece.cruise = null;
            f.go('carry');
            this.emit({ type: 'sfx', name: 'lasso' });
          }
          break;
        case 'carry': {
          const c = f.piece;
          if (!this.loose.includes(c)) { f.piece = null; f.go('hunt'); break; }
          const gap = this._head(f, this.pos, Y.carrySpeed, dt, bounds);
          // The piece hangs just behind it.
          const back = { x: f.pos.x - Math.cos(f.angle) * Y.hang, y: f.pos.y - Math.sin(f.angle) * Y.hang };
          wrap(back, bounds);
          const d = wrappedDelta(c.pos, back, bounds);
          c.vel.x = d.x * Y.tow + f.vel.x;
          c.vel.y = d.y * Y.tow + f.vel.y;
          if (gap <= this._ringRadius() + Y.drop) { f.piece = null; f.go('hunt'); this._dock(c); }
          break;
        }
        case 'hunt': {
          if (this._assign(f, late, bounds)) break;
          if (!target) { this._circle(f, this.pos, dt, bounds); break; }
          this._circle(f, target.pos, dt, bounds);
          const diving = this.flyers.filter(o => o.state === 'aim' || o.state === 'dive').length;
          const d = wrappedDelta(f.pos, target.pos, bounds);
          if (f.t >= Y.diveEvery && diving < (late ? Y.lateDivers : Y.divers) && Math.hypot(d.x, d.y) < Y.diveFrom) {
            f.go('aim');
            this.emit({ type: 'sfx', name: 'screech' });
          }
          break;
        }
        case 'aim': { // hangs there, eyes blazing, turning to face the ship
          const k = Math.pow(Y.aimDrag, dt);
          f.vel.x *= k; f.vel.y *= k;
          if (!target) { f.go('hunt'); break; }
          const d = wrappedDelta(f.pos, target.pos, bounds);
          f.angle = Math.atan2(d.y, d.x);
          if (f.t >= Y.aimTime) f.go('dive');
          break;
        }
        case 'dive': // straight, at where the ship was
          f.vel.x = Math.cos(f.angle) * Y.diveSpeed;
          f.vel.y = Math.sin(f.angle) * Y.diveSpeed;
          if (f.t >= Y.diveTime) f.go('hunt');
          break;
      }
      f.pos.x += f.vel.x * dt;
      f.pos.y += f.vel.y * dt;
      wrap(f.pos, bounds);
    }
  }

  // Send a hunting flyer after a loose piece, if there's one going and too few carriers.
  // The bell and the rose window are worth a longer trip.
  _assign(f, late, bounds) {
    const Y = INQUISITOR.flyer;
    const taken = this._carried;
    if (taken.length >= (late ? Y.lateCarriers : Y.carriers)) return false;
    const cost = (c) => { const d = wrappedDelta(f.pos, c.pos, bounds); return Math.hypot(d.x, d.y) * (c.piece === 'bell' || c.piece === 'rose' ? Y.prize : 1); };
    const best = this.loose.filter(c => !taken.includes(c)).sort((a, b) => cost(a) - cost(b))[0];
    if (!best) return false;
    f.piece = best;
    f.go('fetch');
    return true;
  }

  // Steer a flyer toward `to` at `speed`, nose first. Returns the distance left.
  _head(f, to, speed, dt, bounds) {
    const d = wrappedDelta(f.pos, to, bounds);
    const len = Math.hypot(d.x, d.y) || 1;
    this._bank(f, d.x / len * speed, d.y / len * speed, dt);
    return len;
  }

  // Wheel round a point at a distance, waiting for its turn.
  _circle(f, at, dt, bounds) {
    const Y = INQUISITOR.flyer;
    const d = wrappedDelta(f.pos, at, bounds);
    const len = Math.hypot(d.x, d.y) || 1;
    const close = Math.max(-1, Math.min(1, (len - Y.wheel) / 80));
    const nx = d.x / len, ny = d.y / len;
    this._bank(f, (nx * close - ny * f.side) * Y.speed, (ny * close + nx * f.side) * Y.speed, dt);
  }

  _bank(f, vx, vy, dt) {
    const k = Math.min(1, INQUISITOR.flyer.steer * dt);
    f.vel.x += (vx - f.vel.x) * k;
    f.vel.y += (vy - f.vel.y) * k;
    f.angle = Math.atan2(f.vel.y, f.vel.x);
  }

  // --- what a docked bell and rose window do ---

  _powers(dt, bounds, target) {
    const pace = this.rebuilt ? INQUISITOR.rebuilt.pace : 1;
    const T = INQUISITOR.toll, W = INQUISITOR.sweep;
    const has = (kind) => this.docked.find(p => p.kind === kind);

    // The bell: it swings, then a ring of sound throws the ship back and eats its shots.
    const bell = has('bell');
    if (!bell) { this.tollT = T.first; this.tolling = null; this._tollBar = null; }
    else if (this.tolling !== null) {
      this.tolling += dt;
      if (this.tolling >= T.tell) {
        this.tolling = null;
        this.tollT = T.interval * pace;
        this.waves.push({ pos: { ...bell.pos }, r: 0, hit: false });
        this.emit({ type: 'sfx', name: 'bell', args: [T.pitch] });
        this.emit({ type: 'shake', px: T.shake });
        this._sayOnce('toll');
      }
    } else {
      this.tollT -= dt;
      if (this._onTheBar(T.tell) && target) this.tolling = 0;
    }

    // The rose window: a wedge lights up around the ship, then a beam sweeps across it.
    const rose = has('rose');
    if (!rose) { this.sweepT = W.first; this.ray = null; }
    else if (this.ray) {
      this.ray.t += dt;
      if (this.ray.t >= W.tell && !this.ray.lit) { this.ray.lit = true; this.emit({ type: 'sfx', name: 'beamLock' }); }
      if (this.ray.t >= W.tell + W.time) { this.ray = null; this.sweepT = W.interval * pace; }
    } else if ((this.sweepT -= dt) <= 0 && target) {
      const d = wrappedDelta(rose.pos, target.pos, bounds);
      if (Math.hypot(d.x, d.y) < W.length + W.margin) {
        this.ray = { t: 0, lit: false, mid: Math.atan2(d.y, d.x), dir: Math.random() < 0.5 ? -1 : 1 };
        this.emit({ type: 'sfx', name: 'beamCharge' });
        this._sayOnce('sweep');
      }
    }
  }

  // Is the toll due? With music it waits for the swing that ends on the first beat of a
  // bar, looking from half a bar early so the wait averages out.
  _onTheBar(tell) {
    const music = this._clockwork;
    if (!music) { this._tollBar = null; return this.tollT <= 0; }
    const bar = Math.floor((music.time + tell) / music.bar);
    const turned = this._tollBar !== null && bar !== this._tollBar;
    this._tollBar = bar;
    return turned && this.tollT <= music.bar / 2;
  }

  // Rings of sound already out keep going, whatever happens to the bell.
  _updateWaves(dt, bounds, target, bullets) {
    const T = INQUISITOR.toll;
    for (const w of this.waves) {
      const from = w.r;
      w.r += T.speed * dt;
      for (const b of bullets) {
        const d = wrappedDelta(w.pos, b.pos, bounds);
        const len = Math.hypot(d.x, d.y);
        if (len >= from - T.width && len <= w.r) b.dead = true;
      }
      if (w.hit || !target) continue;
      const d = wrappedDelta(w.pos, target.pos, bounds);
      const len = Math.hypot(d.x, d.y) || 1;
      if (len > w.r || len > T.reach) continue;
      w.hit = true;
      target.vel.x += (d.x / len) * T.shove;
      target.vel.y += (d.y / len) * T.shove;
    }
    this.waves = this.waves.filter(w => w.r < T.reach);
  }

  get rayAngle() {
    const W = INQUISITOR.sweep;
    const k = Math.max(0, Math.min(1, (this.ray.t - W.tell) / W.time));
    return this.ray.mid + this.ray.dir * (k - 0.5) * W.arc;
  }

  // The lit beam on the ship? (The game asks; it kills like a shot.)
  strikes(obj, bounds) {
    if (!this.ray?.lit || this.dying) return false;
    const rose = this.docked.find(p => p.kind === 'rose');
    if (!rose) return false;
    const d = wrappedDelta(rose.pos, obj.pos, bounds);
    const c = Math.cos(this.rayAngle), n = Math.sin(this.rayAngle);
    const along = d.x * c + d.y * n;
    return along > 0 && along < INQUISITOR.sweep.length && Math.abs(-d.x * n + d.y * c) < INQUISITOR.sweep.width + obj.radius;
  }

  _sayOnce(key) {
    if (this._said.has(key)) return;
    this._said.add(key);
    this.emit({ type: 'taunt', text: BOSS.roster.inquisitor[key] });
  }

  _dock(c) {
    this.loose = this.loose.filter(x => x !== c);
    this.emit({ type: 'crumbleAsteroids', rocks: [c], quiet: true });
    const part = new Docked(this, c.piece, c.hp);
    this.parts.push(part);
    this.emit({ type: 'sfx', name: 'stoneKnock' });
    this._turnRing(0);
    if (this.rebuilt || this.loose.length || this.docked.length < INQUISITOR.rebuilt.min) return;
    // Everything that is left is back on: tougher and faster for the rest of the fight.
    this.rebuilt = true;
    for (const p of this.docked) p.hp = p.maxHp = p.maxHp + bossHp(INQUISITOR.rebuilt.hp);
    this.emit({ type: 'taunt', text: BOSS.roster.inquisitor.rebuilt });
    this.emit({ type: 'sfx', name: 'organOpen' });
  }

  _ringRadius() { return this.radius + INQUISITOR.dock.gap + this.docked.length * INQUISITOR.dock.perPiece; }

  // Docked pieces circle her, evenly spread.
  _turnRing(dt) {
    this._orbit += INQUISITOR.dock.spin * dt;
    const ring = this.docked;
    const r = this._ringRadius();
    ring.forEach((p, i) => {
      p.slot = this._orbit + (i / ring.length) * Math.PI * 2;
      // Ease round to its slot, so the ring closes up smoothly.
      p.turn = p.turn === null ? p.slot : p.turn + angleDiff(p.slot, p.turn) * Math.min(1, INQUISITOR.dock.settle * dt);
      p.offset = { x: Math.cos(p.turn) * r, y: Math.sin(p.turn) * r };
    });
  }

  _gunnery(dt, bounds, target) {
    const S = INQUISITOR.shot, T = INQUISITOR.tower;
    if (this._stunT > 0) return;
    const pace = this.rebuilt ? INQUISITOR.rebuilt.pace : 1;
    if (this._shotCharge !== null) {
      this._shotCharge -= dt;
      if (this._shotCharge <= 0) {
        this._shotCharge = null;
        if (target) this.fire(this.facing, { speed: S.speed, color: S.color, from: { x: this.pos.x + Math.cos(this.facing) * this.radius, y: this.pos.y + Math.sin(this.facing) * this.radius } });
      }
    } else if ((this._shotT -= dt) <= 0) {
      this._shotT = S.interval * pace;
      this._shotCharge = S.tell;
    }
    for (const p of this.docked) {
      if (p.kind !== 'tower') continue;
      p.gunT -= dt;
      if (p.gunT > 0 || !target) continue;
      p.gunT = T.interval * pace * (0.8 + Math.random() * 0.4);
      const d = wrappedDelta(p.pos, target.pos, bounds);
      this.fire(Math.atan2(d.y, d.x), { from: p.pos, speed: T.speed, color: T.color });
    }
  }

  // A piece broken for good, loose or docked.
  _pieceLost(kind) {
    this.lost++;
    if (kind === 'bell') { // its last note: she and her flyers are stone while it rings
      this._stunT = INQUISITOR.bell.stun;
      this.ray = null;
      this._dropPieces();
      this.emit({ type: 'sfx', name: 'bell', args: [INQUISITOR.toll.pitch] });
      this.emit({ type: 'shake', px: INQUISITOR.bell.shake });
      this.emit({ type: 'taunt', text: BOSS.roster.inquisitor.bell });
    }
    this._tally();
    if (this.lost < this.total || this.bare) return;
    this.bare = true;
    this.playTrack('bossInquisitorBare');
    this._stunT = 0;
    this._razeFlyers(); // nothing left to hold them up
    this.emit({ type: 'taunt', text: BOSS.roster.inquisitor.bare });
    this.emit({ type: 'sfx', name: 'shieldDown' });
  }

  // Whatever the flyers (or one of them) are carrying drifts free again.
  _dropPieces(flyers = this.flyers) {
    for (const f of flyers) {
      if (f.piece && f.state === 'carry') f.piece.cruise = INQUISITOR.pieces.cruise;
      f.piece = null;
      f.go('hunt');
    }
  }

  _razeFlyers() {
    for (const f of this.flyers) {
      f.dead = true;
      this.emit({ type: 'partDestroyed', part: f });
    }
  }

  // --- damage --------------------------------------------------------------------

  // hp stands for what is left of the whole fight.
  _tally() {
    const half = this.maxHp / 2;
    if (this.act === 'outside') {
      const bare = bossHp(INQUISITOR.pulpit.hp);
      this.hp = bare + (half - bare) * (this.total - this.lost) / this.total;
    } else if (this.gargoyles.length) {
      const max = this.gargoyles.reduce((n, g) => n + g.maxHp, 0);
      this.hp = half + half * this.gargoyles.reduce((n, g) => n + g.hp, 0) / max;
    }
  }

  overlaps(obj, bounds) {
    if (this.act === 'inside' || this.act === 'sick' || (this.act === 'swallow' && this.gargoyles.length)) return false; // she's all around
    const d = wrappedDelta(this.pos, obj.pos, bounds);
    return d.x * d.x + d.y * d.y < (this.radius + obj.radius) ** 2;
  }

  // Only the bare pulpit takes damage.
  hit(damage, opts = {}) {
    if (this.bare) return super.hit(damage, opts);
    if (!this.vulnerable) return { dead: false, blocked: true };
    if (opts.force) this._devBreakOne();
    return { dead: false, blocked: true };
  }

  // F2 + Shift+K: a gargoyle or a piece at a time.
  _devBreakOne() {
    const part = this.act === 'outside' ? this.docked[0] : this.livingParts[0];
    if (part) this.hitPart(part, part.hp);
    else if (this.act === 'outside' && this.loose.length) this.emit({ type: 'breakAsteroid', rock: this.loose[0] });
  }

  hitPart(part, damage) {
    const r = super.hitPart(part, damage);
    if (this.act !== 'outside') this._tally();
    return r;
  }

  onPartDestroyed(part) {
    this.emit({ type: 'loot', at: { ...part.pos }, loot: part.loot });
    if (part instanceof Docked) { this._pieceLost(part.kind); return; }
    if (part instanceof Flyer) { this._dropPieces([part]); return; }
    if (this._choir(part.side).length) return;
    // That wall has fallen silent.
    this.emit({ type: 'shake', px: INQUISITOR.gargoyle.wallShake });
    this.emit({ type: 'sfx', name: 'shellBreak' });
    const quiet = SIDES.filter(s => !this._choir(s).length).length;
    if (quiet < SIDES.length) this.playTrack(`bossInquisitorChoir${quiet}`); // each adds a layer
    const line = BOSS.roster.inquisitor.walls[quiet - 1];
    if (line) this.emit({ type: 'taunt', text: line });
  }

  onDeath() {
    if (this.loose.length) this.emit({ type: 'crumbleAsteroids', rocks: this.loose });
    this.loose = [];
    this.ray   = null;
    this.waves = [];
  }

  // --- drawing -------------------------------------------------------------------

  outline() { return super.outline(); }

  // Outside only: before that she is the scenery (drawBackdrop).
  draw(ctx, bounds) {
    if (this.act === 'outside') {
      this._drawPowers(ctx, bounds);
      super.draw(ctx, bounds);
    } else {
      for (const p of this.parts) if (!p.dead) p.draw(ctx, bounds);
    }
  }

  drawBody(ctx, x, y) {
    const S = INQUISITOR.shot;
    const jitter = this._stunT > 0 ? Math.sin(this._clock * 70) * INQUISITOR.pulpit.stunJitter : 0;
    drawPulpit(ctx, x + jitter, y, this.radius, {
      facing: this.facing, clock: this._clock, flash: this.hitFlash > 0,
      charge: this._shotCharge === null ? null : 1 - this._shotCharge / S.tell, chargeColor: S.color,
    });
    if (this.bare || this.dying) return;
    // While a stone stands, so does she: the bubble that shrugs shots off.
    ctx.save();
    ctx.strokeStyle = INQUISITOR.pulpit.wardColor;
    ctx.globalAlpha *= 0.35 + 0.25 * Math.sin(this._clock * 4);
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(x, y, this.radius + 5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // The rose window's wedge and beam, and the bell's rings.
  _drawPowers(ctx, bounds) {
    const T = INQUISITOR.toll, W = INQUISITOR.sweep;
    const rose = this.docked.find(p => p.kind === 'rose');
    ctx.save();
    if (this.ray && rose) {
      const a0 = this.ray.mid - W.arc / 2, a1 = this.ray.mid + W.arc / 2;
      ctx.strokeStyle = ctx.fillStyle = W.color;
      drawAtWrappedPositions(rose.pos, W.length, bounds, (x, y) => {
        ctx.globalAlpha = this.ray.lit ? 0.07 : 0.06 + 0.1 * Math.abs(Math.sin(this.ray.t * 9));
        ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, W.length, a0, a1); ctx.closePath(); ctx.fill();
        const a = this.rayAngle;
        for (const [w, alpha] of this.ray.lit ? [[W.width * 2, 0.35], [W.width * 0.7, 1]] : [[1, 0.7]]) {
          ctx.globalAlpha = alpha;
          ctx.lineWidth = w;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * W.length, y + Math.sin(a) * W.length); ctx.stroke();
        }
      });
    }
    ctx.strokeStyle = T.color;
    for (const w of this.waves) {
      drawAtWrappedPositions(w.pos, w.r, bounds, (x, y) => {
        for (const [gap, width] of [[0, 3], [10, 1.5], [20, 1]]) {
          if (w.r <= gap) continue;
          ctx.globalAlpha = (1 - w.r / T.reach) * 0.9;
          ctx.lineWidth = width;
          ctx.beginPath(); ctx.arc(x, y, w.r - gap, 0, Math.PI * 2); ctx.stroke();
        }
      });
    }
    ctx.restore();
  }

  // Under everything in play: the cathedral from outside, or the nave.
  drawBackdrop(ctx, bounds) {
    if (this.act === 'outside') {
      const f = this._fall / CATHEDRAL.fallTime;
      if (f < 1) drawCathedral(ctx, bounds, { gone: { x: f, y: f }, dark: this.dark, clock: this._clock, color: this.color });
      return;
    }
    if (!this.gargoyles.length) {
      this._drawGrowing(ctx);
      this._drawBeam(ctx);
      return;
    }
    ctx.save();
    if (this.act === 'sick') { // the whole nave heaves
      const E = INQUISITOR.eject;
      const s = 1 + Math.sin(this.actT * E.heaveRate) * E.heaveScale * Math.min(1, this.actT / E.heave);
      ctx.translate(bounds.width / 2, bounds.height / 2);
      ctx.scale(s, 2 - s);
      ctx.translate(-bounds.width / 2, -bounds.height / 2);
    }
    drawCathedral(ctx, bounds, { dark: this.dark, clock: this._clock, color: this.color });
    ctx.restore();
    if (this.door) this._drawDoor(ctx, doorAt(this.door.side, bounds), this.door.t, this.door.glow);
    if (this.act === 'sick' && this.gripping) this._drawDoor(ctx, doorAt('bottom', bounds), 1, 1);
  }

  _drawDoor(ctx, p, t, glowTime) {
    const D = INQUISITOR.door;
    const glow = Math.min(1, t / glowTime);
    const open = t < glowTime ? 0 : Math.min(1, (t - glowTime) / 0.15);
    const depth = CATHEDRAL.inset + 4;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = open ? '#000' : CATHEDRAL.stoneFill;
    ctx.fillRect(0, -D.width / 2, depth, D.width);
    ctx.strokeStyle = D.color;
    ctx.fillStyle = D.color;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * D.blink));
    ctx.strokeRect(0, -D.width / 2, depth, D.width);
    for (const s of [-1, 1]) { // the two leaves, drawing apart
      const w = D.width / 2 * (1 - open);
      if (w > 1) ctx.strokeRect(0, s > 0 ? D.width / 2 - w : -D.width / 2, depth, w);
    }
    // Light spilling into the nave.
    ctx.globalAlpha = 0.16 * glow;
    ctx.beginPath();
    ctx.moveTo(depth, -D.width / 2); ctx.lineTo(depth + D.spill, -D.width);
    ctx.lineTo(depth + D.spill, D.width); ctx.lineTo(depth, D.width / 2);
    ctx.fill();
    ctx.restore();
  }

  // The cathedral seen from outside: small at first, then rushing up, its doors swinging
  // open as the beam takes hold.
  _drawGrowing(ctx) {
    const F = INQUISITOR.facade;
    const k = this.grown;
    const size = F.startRadius + (F.radius - F.startRadius) * k * k;
    this._drawFacade(ctx, size, 1 - this.warpTimer / BOSS.warpInDuration, ease(Math.min(1, k / F.doorsOpen)));
  }

  // Rings closing in on the ship, and arrows pointing at it: here is where you came out.
  _drawCue(ctx, bounds) {
    const C = INQUISITOR.eject.cue;
    const { t, ship } = this._cue;
    const fade = Math.min(1, (C.time - t) / C.fade);
    ctx.save();
    ctx.strokeStyle = C.color;
    ctx.lineWidth = 2;
    drawAtWrappedPositions(ship.pos, C.radius, bounds, (x, y) => {
      for (let i = 0; i < C.rings; i++) {
        const k = (t * C.rate + i / C.rings) % 1;
        ctx.globalAlpha = fade * k;
        ctx.beginPath(); ctx.arc(x, y, C.near + (C.radius - C.near) * (1 - k), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = fade;
      const r = C.near + C.bob * Math.abs(Math.sin(t * C.rate * Math.PI));
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((i + 0.5) * Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(r + 12, -9); ctx.lineTo(r, 0); ctx.lineTo(r + 12, 9); ctx.stroke();
        ctx.restore();
      }
    });
    ctx.restore();
  }

  // The flagship head on, its doorway at `pos`: two spired towers, the rose window and the
  // great doors. r: its size, open: 0 → 1 for the doors.
  _drawFacade(ctx, r, alpha, open) {
    ctx.save();
    ctx.translate(this.pos.x, this.pos.y - FACADE_DOOR * r);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = this.color;
    ctx.fillStyle = CATHEDRAL.stoneFill;
    ctx.lineWidth = 2;
    const path = (pts, fill = true) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px * r, py * r) : ctx.moveTo(px * r, py * r)));
      if (fill) { ctx.closePath(); ctx.fill(); }
      ctx.stroke();
    };
    for (const s of [-1, 1]) { // flying buttresses, then the towers
      path([[s * 0.62, 0.0], [s * 0.95, 0.35], [s * 0.95, 0.75], [s * 0.85, 0.75], [s * 0.85, 0.42], [s * 0.62, 0.2]]);
      path([[s * 0.34, 0.75], [s * 0.34, -0.42], [s * 0.38, -0.42], [s * 0.49, -1], [s * 0.6, -0.42], [s * 0.64, -0.42], [s * 0.64, 0.75]]);
      path([[s * 0.34, -0.05], [s * 0.64, -0.05]], false);
      path([[s * 0.34, 0.35], [s * 0.64, 0.35]], false);
      path([[s * 0.64, -0.36], [s * 0.76, -0.4], [s * 0.72, -0.3], [s * 0.64, -0.28]]); // a gargoyle
    }
    path([[-0.34, 0.75], [-0.34, -0.3], [0, -0.68], [0.34, -0.3], [0.34, 0.75]]); // the nave's gable
    ctx.save();
    ctx.lineWidth = 1;
    CATHEDRAL.glass.slice(0, 2).forEach((c, i) => [-1, 1].forEach((s) => { // lancets in the towers
      ctx.fillStyle = c;
      ctx.save(); ctx.globalAlpha *= 0.45;
      ctx.fillRect((s * 0.49 - 0.04) * r, (i ? 0.05 : -0.32) * r, 0.08 * r, 0.2 * r);
      ctx.restore();
    }));
    ctx.fillStyle = this.color;
    ctx.save(); ctx.globalAlpha *= 0.2; ctx.beginPath(); ctx.arc(0, -0.14 * r, 0.24 * r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    drawRose(ctx, 0, -0.14 * r, 0.24 * r, this._clock * 0.3);
    ctx.restore();
    // The doors: a pointed arch, its leaves swinging open on the glow inside.
    const arch = () => {
      ctx.beginPath();
      ctx.moveTo(-0.2 * r, 0.75 * r);
      ctx.lineTo(-0.2 * r, 0.42 * r);
      ctx.quadraticCurveTo(-0.18 * r, 0.24 * r, 0, 0.16 * r);
      ctx.quadraticCurveTo(0.18 * r, 0.24 * r, 0.2 * r, 0.42 * r);
      ctx.lineTo(0.2 * r, 0.75 * r);
    };
    arch();
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.save();
    ctx.globalAlpha *= 0.55 * open;
    ctx.fillStyle = INQUISITOR.beam.color;
    arch(); ctx.fill();
    ctx.restore();
    arch(); ctx.stroke();
    const leaf = 0.2 * (1 - open);
    if (leaf > 0.01) for (const s of [-1, 1]) path([[s * 0.2, 0.75], [s * 0.2, 0.42], [s * (0.2 - leaf), 0.3], [s * (0.2 - leaf), 0.75]]);
    ctx.restore();
  }

  // The tractor beam, from the doors to the ship, with rings running up it.
  _drawBeam(ctx) {
    if (!this._grip) return;
    const B = INQUISITOR.beam;
    const g = this._grip;
    const k = this.act === 'beam' ? Math.min(1, this.actT / B.time) : 1;
    const len = Math.hypot(g.d.x, g.d.y) * (1 - k * k);
    if (len < 4) return;
    ctx.save();
    ctx.translate(this.pos.x, this.pos.y);
    ctx.rotate(Math.atan2(-g.d.y, -g.d.x));
    ctx.fillStyle = ctx.strokeStyle = B.color;
    ctx.globalAlpha = B.alpha + 0.05 * Math.sin(this._clock * 20);
    ctx.beginPath();
    ctx.moveTo(0, -B.nearWidth); ctx.lineTo(len, -B.farWidth); ctx.lineTo(len, B.farWidth); ctx.lineTo(0, B.nearWidth);
    ctx.fill();
    ctx.lineWidth = 1.5;
    for (let i = 0; i < B.rings; i++) {
      const t = 1 - ((this._clock * B.ringRate + i / B.rings) % 1);
      const w = B.nearWidth + (B.farWidth - B.nearWidth) * t;
      ctx.globalAlpha = 0.6 * (1 - t) + 0.15;
      ctx.beginPath(); ctx.ellipse(len * t, 0, w * 0.3, w, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // Over everything in play: the great doors shutting, and the flash of being thrown out.
  drawOverlay(ctx, bounds) {
    const { width: w, height: h } = bounds;
    if (this._cover > 0) {
      const W = INQUISITOR.swallow;
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.translate(w / 2 + s * (1 - this._cover) * w / 2, 0);
        ctx.scale(s, 1); // each leaf runs from the middle outward
        ctx.fillStyle = CATHEDRAL.stoneFill;
        ctx.fillRect(0, 0, w / 2 + 20, h);
        ctx.strokeStyle = CATHEDRAL.stoneColor;
        ctx.lineWidth = 3;
        ctx.strokeRect(0, -10, w / 2 + 20, h + 20);
        ctx.lineWidth = 2;
        for (let y = h / W.bands / 2; y < h; y += h / W.bands) { // iron bands and studs
          ctx.strokeRect(0, y - 12, w / 2 + 20, 24);
          for (let x = 30; x < w / 2; x += 60) { ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.stroke(); }
        }
        ctx.strokeStyle = this.color;
        ctx.beginPath(); ctx.arc(36, h / 2, 16, 0, Math.PI * 2); ctx.stroke(); // the ring handle
        ctx.restore();
      }
    }
    if (this._white > 0) {
      ctx.save();
      ctx.globalAlpha = this._white;
      ctx.fillStyle = '#fff';
      ctx.fillRect(-20, -20, w + 40, h + 40);
      ctx.restore();
    }
    if (this._cue) this._drawCue(ctx, bounds);
  }
}

const FACADE_DOOR = 0.5; // the doorway's centre below the middle, × radius

// A piece's outline, filled, at the origin with its top up. Colours are set.
function drawPiece(ctx, kind, r) {
  ctx.beginPath();
  PIECES[kind].forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

// The middle of a wall, at the world's edge, and the way into the arena from there.
function doorAt(side, { width: w, height: h }) {
  return {
    top:    { x: w / 2, y: 0,     angle: Math.PI / 2 },
    bottom: { x: w / 2, y: h,     angle: -Math.PI / 2 },
    left:   { x: 0,     y: h / 2, angle: 0 },
    right:  { x: w,     y: h / 2, angle: Math.PI },
  }[side];
}

class Gargoyle extends WallPart {
  constructor(boss, spot) {
    const G = INQUISITOR.gargoyle;
    super(boss, { ...spot, id: 'gargoyle', radius: G.radius, hp: G.hp, color: G.color });
    this.loot   = G.loot;
    this.charge = null; // s until it fires, or null
    this.note   = 0;
  }

  get standOff() { return this.radius * 0.35; }

  mouth() {
    return { x: this.pos.x + Math.cos(this.angle) * this.radius, y: this.pos.y + Math.sin(this.angle) * this.radius };
  }

  drawShape(ctx, r) {
    const H = INQUISITOR.hymn;
    drawGargoyle(ctx, r, this.charge === null ? null : 1 - this.charge / (H.beat * H.tellBeats), INQUISITOR.gargoyle);
    // Cracks as it wears down.
    const hurt = 1 - this.hp / this.maxHp;
    ctx.lineWidth = 1;
    CRACKS.forEach((c, i) => {
      if (hurt <= i / CRACKS.length) return;
      ctx.beginPath();
      c.forEach(([x, y], j) => (j ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
      ctx.stroke();
    });
  }
}

const CRACKS = [[[-0.7, 0.2], [-0.2, 0.05], [0.1, 0.25]], [[0.3, -0.6], [0, -0.3], [-0.3, -0.35]], [[-0.6, -0.4], [-0.1, 0], [0.5, 0.05]]];

// A piece of the cathedral, adrift: a rock with its own outline. It breaks clean away.
function buildPiece(kind, x, y) {
  const P = INQUISITOR.pieces;
  const look = P[kind];
  const rock = new Asteroid(x, y, 'medium');
  rock.piece = kind;
  rock.radius = P.radius;
  rock.shape = PIECES[kind].map(([px, py]) => ({ x: px * P.radius, y: py * P.radius }));
  rock.outerRadius = Math.max(...rock.shape.map(p => Math.hypot(p.x, p.y)));
  rock.color = look.color;
  rock.hp = bossHp(look.hp); // docked again, it is a part of her
  rock.childType = null;
  rock.childCount = 0;
  Object.assign(rock, look.loot);
  return rock;
}

// A piece back in place: it circles her, soaking up shots, and a tower shoots.
class Docked extends BossPart {
  constructor(boss, kind, hp) {
    const P = INQUISITOR.pieces;
    super(boss, { id: 'piece', radius: P.radius, hp: P[kind].hp, color: P[kind].color });
    this.hp   = Math.min(hp, this.maxHp); // it keeps the damage it had
    this.kind = kind;
    this.loot = P[kind].loot;
    this.turn = null; // its angle round her
    this.gunT = INQUISITOR.tower.interval * (0.5 + Math.random() * 0.5);
  }

  outline() {
    const pts = PIECES[this.kind].map(([x, y]) => ({ x: x * this.radius, y: y * this.radius }));
    return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
  }

  draw(ctx, bounds) {
    ctx.save();
    ctx.strokeStyle = this.hitFlash > 0 ? BOSS.hitFlashColor : this.color;
    ctx.fillStyle = CANVAS.background;
    drawAtWrappedPositions(this.pos, this.radius * 1.4, bounds, (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((this.turn ?? 0) + Math.PI / 2); // tops outward
      if (this.kind === 'bell' && this.boss.tolling !== null) ctx.rotate(Math.sin(this.boss.tolling * 14) * 0.45);
      drawPiece(ctx, this.kind, this.radius);
      if (this.kind === 'bell' && this.boss.tolling !== null) { // swinging, about to toll
        const t = this.boss.tolling / INQUISITOR.toll.tell;
        ctx.globalAlpha = 0.3 + 0.7 * t;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, this.radius * (2.4 - 1.2 * t), 0, Math.PI * 2); ctx.stroke();
      }
      if (this.kind === 'tower') { // about to fire
        ctx.fillStyle = INQUISITOR.tower.color;
        ctx.globalAlpha = Math.max(0.15, 1 - this.gunT / INQUISITOR.tower.tell);
        ctx.beginPath(); ctx.arc(0, -this.radius * 0.1, 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });
    ctx.restore();
  }
}

// A gargoyle off the wreck, awake and flying. The Inquisitor steers it (_flock):
// 'wake' → 'hunt' (wheeling round the ship) → 'fetch' → 'carry', or 'aim' → 'dive'.
class Flyer extends BossPart {
  constructor(boss, pos, angle) {
    const Y = INQUISITOR.flyer;
    super(boss, { id: 'flyer', radius: Y.radius, hp: Y.hp, color: Y.color });
    this.pos   = { ...pos };
    this.vel   = { x: 0, y: 0 };
    this.angle = angle;
    this.loot  = Y.loot;
    this.piece = null; // the loose piece it is after or carrying
    this.side  = Math.random() < 0.5 ? -1 : 1; // which way it wheels
    this.clock = Math.random() * 10;
    this.go('wake');
  }

  get harmless() { return this.state === 'wake'; }
  // The base constructor sets this as a plain field; it follows the state here.
  set harmless(_v) {}

  go(state) { this.state = state; this.t = 0; }

  place() {} // it flies itself

  outline() {
    return [[-0.7, -0.7], [1, 0], [-0.7, 0.7]].map(([x, y], i, a) => {
      const [nx, ny] = a[(i + 1) % a.length];
      return [{ x: x * this.radius, y: y * this.radius }, { x: nx * this.radius, y: ny * this.radius }];
    });
  }

  draw(ctx, bounds) {
    const Y = INQUISITOR.flyer;
    const r = this.radius;
    const stone = this.boss._stunT > 0;
    const aim = this.state === 'aim' ? this.t / Y.aimTime : this.state === 'dive' ? 1 : null;
    // Wings: beating as it flies, swept back in a dive, still when stunned.
    const beat = this.state === 'dive' ? -0.9 : stone ? 0 : Math.sin(this.clock * (this.state === 'carry' ? 16 : 10)) * 0.5;
    ctx.save();
    ctx.strokeStyle = this.hitFlash > 0 ? BOSS.hitFlashColor : stone ? CATHEDRAL.stoneColor : aim !== null ? Y.diveColor : this.color;
    drawAtWrappedPositions(this.pos, r * 2.4, bounds, (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(this.angle);
      ctx.fillStyle = CANVAS.background;
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.scale(1, s);
        ctx.rotate(beat * 0.6);
        ctx.beginPath();
        ctx.moveTo(r * 0.1, r * 0.4);
        ctx.lineTo(r * 0.35, r * 1.5); ctx.lineTo(-r * 0.3, r * 2.2);
        ctx.lineTo(-r * 0.35, r * 1.45); ctx.lineTo(-r * 0.8, r * 1.4); ctx.lineTo(-r * 0.55, r * 0.5);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      drawGargoyle(ctx, r * 0.8, aim, INQUISITOR.gargoyle);
      ctx.restore();
    });
    ctx.restore();
  }
}

// Outlines, × radius, tops up (-y).
const PIECES = {
  tower: [[-0.45, 1.0], [-0.45, -0.3], [-0.6, -0.3], [0, -1.35], [0.6, -0.3], [0.45, -0.3], [0.45, 1.0]],
  wall:  [[-1.0, 0.7], [-1.0, -0.4], [-0.6, -0.4], [-0.6, -0.7], [-0.2, -0.7], [-0.2, -0.4], [0.2, -0.4], [0.2, -0.7], [0.6, -0.7], [0.6, -0.4], [1.0, -0.4], [0.85, 0.7]],
  doors: [[-0.7, 0.9], [-0.7, -0.2], [-0.45, -0.7], [0, -1.0], [0.45, -0.7], [0.7, -0.2], [0.7, 0.9], [0.06, 0.9], [0.06, -0.6], [-0.06, -0.6], [-0.06, 0.9]],
  rose:  Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2, k = i % 2 ? 0.75 : 1; return [Math.cos(a) * k, Math.sin(a) * k]; }),
  bell:  [[-0.2, -0.9], [0.2, -0.9], [0.5, -0.5], [0.6, 0.3], [0.95, 0.7], [0.2, 0.7], [0.15, 0.95], [-0.15, 0.95], [-0.2, 0.7], [-0.95, 0.7], [-0.6, 0.3], [-0.5, -0.5]],
};
