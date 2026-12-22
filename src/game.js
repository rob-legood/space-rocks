import { LOOP, CANVAS, ASTEROID, INVULN, HUD, COIN, PLATINUM, DILITHIUM, FRAGMENT, PARTICLE, WARP, WORMHOLE, STATION, SHOP, PAUSE, TITLE_MENU, EXPLOSION, SHIP, BULLET, MAGNET, HIT_SPARK, ENEMY, STEALTH, BOMBER, DRONE, DOPPEL, CARGO, MINE, COMET, BLACKHOLE, CIVILIAN, PLASMACLOUD, SALVAGE, BEACON, SHIELD, ROOM_INTRO, BOSS, ARENA, DEV_JUMP, JUICE, ROCK_BREAK, ARRIVAL } from './config.js';
import UPGRADES from './upgrades.json';
import { version } from '../package.json'; // shown on the title screen; Vite inlines only this field
import { getLevel, LEVELS } from './levels.js';
import { Intro } from './intro.js';
import { Ship } from './entities/ship.js';
import { Bullet } from './entities/bullet.js';
import { Asteroid } from './entities/asteroid.js';
import { Enemy } from './entities/enemy.js';
import { Drone } from './entities/drone.js';
import { Stealth } from './entities/stealth.js';
import { Doppel } from './entities/doppel.js';
import { createBoss } from './entities/bosses/index.js';
import { Bomber } from './entities/bomber.js';
import { Cargo } from './entities/cargo.js';
import { Salvage } from './entities/salvage.js';
import { Beacon } from './entities/beacon.js';
import { Mine } from './entities/mine.js';
import { Comet } from './entities/comet.js';
import { Blackhole } from './entities/blackhole.js';
import { PlasmaCloud } from './entities/plasmacloud.js';
import { Civilian } from './entities/civilian.js';
import { Shield } from './entities/shield.js';
import { Wormhole } from './entities/wormhole.js';
import { Starfield } from './entities/starfield.js';
import { Input } from './input.js';
import { circlesOverlap } from './utils/collision.js';
import { dialogPrompt, drawAtWrappedPositions, drawPolygon, paginateLines, wrap, wrapText } from './utils/canvas.js';
import {
  playFire, playBang, playExplosion, playEnemyExplosion, playHit, playShieldHit, playShieldPop, playShieldBounce,
  playCoinCollect, playCoinDestroy, playCargoDestroy, playEnemyFire,
  playStealthFire, playStealthDestroy, playDroneDestroy,
  playDoppelFire, playDoppelLearn, playBossPhase,
  playWhipCrack, playRockVent, playLasso, playTetherSnap,
  playChomp, playGrind, playBelch, playGutBurst, playGulp, playGravityPull, playGravityPush, playGravityWarn, playImplode,
  playMissileLaunch, playMissileExplode, playBomberDestroy,
  playWarpOut, playWarpIn, playRiftOpen,
  playCivilianWarp, playCivilianDestroy, playCivilianAttach, playSalvageComplete,
  startSalvageHum, stopSalvageHum, setSalvageHumProgress,
  playBeaconPing, playBeaconSpring, playBeaconJackpot,
  playMenuNav, playMenuSelect, playMenuDeny, playDoorOpen, playDoorBuzz, playBayRumble, playArenaExpand, playSparkCrackle, playShellBreak,
  playBeamCharge, playBeamLock, playKaching, playCoinDrain, playDebtStamp, playDebtTick,
  startThrust, stopThrust,
} from './audio.js';
import { playMusic, stopMusic, setMusicLevel, hasTrack } from './music.js';

// Sounds a boss can ask for with an { type: 'sfx', name, args? } event.
const BOSS_SOUNDS = {
  whipCrack:  playWhipCrack,
  vent:       playRockVent,
  lasso:      playLasso,
  tetherSnap: playTetherSnap,
  sparks:     playSparkCrackle,
  shellBreak: playShellBreak,
  chomp:       playChomp,
  grind:       playGrind,
  belch:       playBelch,
  burst:       playGutBurst,
  gulp:        playGulp,
  gravityPull: playGravityPull,
  gravityPush: playGravityPush,
  gravityWarn: playGravityWarn,
  implode:     playImplode,
  beamCharge:  playBeamCharge,
  beamLock:    playBeamLock,
  kaching:     playKaching,
  debtStamp:   playDebtStamp,
};

// Spawn types _placeEntry builds besides asteroid sizes (enemy and boss always go through the pending queue).
// Placed hostiles: with no spawn times they still warp in at the start (ARRIVAL.startMinTime).
const WARP_IN_TYPES = ['stealth', 'drone', 'bomber', 'doppel'];
const PLACED_TYPES = ['cargo', 'salvage', 'mine', 'comet', 'blackhole', 'plasmacloud', 'beacon', 'civilian', 'stealth', 'drone', 'bomber', 'doppel'];
const LAUNCH_DOOR = -1; // _doorIndex when the dock pane (LAUNCH) is selected, above the door grid

export class Game {
  // opts.startLevel: begin every new game on this level (dev/testing; see main.js).
  constructor(canvas, { startLevel } = {}) {
    this._startLevel = startLevel;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.canvas.width = CANVAS.width;
    this.canvas.height = CANVAS.height;

    this.bounds = { width: CANVAS.width, height: CANVAS.height };
    this.starfield = new Starfield();
    this.input = new Input();
    const pauseAway = () => { if (!this._paused && PAUSE.states.includes(this._state)) this._pause(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) pauseAway(); });
    window.addEventListener('blur', pauseAway);
    this.ship = new Ship(CANVAS.width / 2, CANVAS.height / 2);
    this.bullets = [];
    this._fragments = [];
    this._particles = [];
    this._coins            = [];
    this._coinParticles    = [];
    this._platinum         = [];
    this._platinumParticles= [];
    this._dilithium        = [];
    this._hitParticles  = [];
    this._enemies             = [];
    this._enemyBullets        = [];
    this._pendingEnemySpawns  = [];
    this._arrivals            = []; // delayed spawns foreshadowing their arrival (rift / flare)
    this._drones              = [];
    this._stealth             = [];
    this._stealthFragments    = [];
    this._debris              = []; // hostile death: spinning hull segments
    this._flashes             = []; // hostile death: brief white flash rings
    this._bombers             = [];
    this._missiles            = [];
    this._bomberFragments     = [];
    this._doppels             = [];
    this._bosses              = [];
    this._bossBar             = null; // HP bar state (see _updateBossBar)
    this._bossMessage         = null; // { text, prefix, timer } boss taunt banner
    this._slowMo              = 0;    // real s left of the boss-death slow-mo
    this._arena               = null; // boss arena pull-back: { t } once the world has grown (see _expandArena)
    this._shake               = 0;    // px of rock-break screen shake, decaying (JUICE.shake)
    this._shakeT              = 0;    // shake clock (freezes while paused)
    this._hitStop             = 0;    // real s of hit-stop left (JUICE.hitStop)
    this._coinChain           = 0;    // pickups chained so far (JUICE.coinChain)
    this._coinChainTimer      = 0;    // s left to extend the chain
    this._cargos              = [];
    this._splinterParticles   = [];
    this._mines               = [];
    this._shockwaves          = [];
    this._comets              = [];
    this._cometTrail          = [];
    this._blackholes          = [];
    this._plasmaClouds        = [];
    this._inPlasma            = false;
    this._plasmaExposure      = 0;
    this._civilians           = [];
    this._salvage             = [];
    this._beacons             = [];
    this._salvageMessage      = null; // { text, timer } data-core banner
    this._shopMessage         = null; // { text, timer } station 'insufficient funds' banner
    this._roomIntro           = null; // { door, age, leaving } the room-intro window, or null
    this._roomIntroQueue      = [];   // doors opened together, waiting their turn in the window
    this._paused              = false; // pause overlay (see PAUSE); the state underneath is frozen
    this._pauseIndex          = 0;
    this._score        = 0;
    this._lives       = HUD.lives;
    this._warpPhase   = 'none'; // 'none' | 'out' | 'in'
    this._warpTimer   = 0;
    this._invulnTimer   = INVULN.invulnDuration;
    this._wasThrusting  = false;
    this._state     = 'splash';
    this._menuIndex = 0;
    this._intro     = null; // campaign intro while _state === 'intro' (src/intro.js)
    this._level         = this._startLevel ?? 1;
    this.asteroids = this._spawnInitialAsteroids(this._level);
    this._enterTimer    = 0;
    this._exitTimer     = 0;
    this._exitFrom      = { x: 0, y: 0 }; // ship position when it touched the exit wormhole
    this._exitDelta     = { x: 0, y: 0 }; // wrapped offset from there to the wormhole centre
    this._entryWormhole = null;
    this._exitWormhole  = null;

    this._stationPhase     = 'docking';
    this._stationTimer     = 0;
    this._storyOpen        = false; // story window up (it opens on arrival, over the docking animation)
    this._storyPage        = 0;     // page of the story window showing
    this._storyPages       = 1;     // its page count, set by _renderStoryPanel
    this._doorIndex        = LAUNCH_DOOR; // selected: the dock pane (LAUNCH) or a door's grid slot
    this._doorCol          = 0;    // grid column to return to when moving down from LAUNCH
    this._doorConfirm      = null; // id of a locked door waiting for a second SPACE to buy it open
    this._doorAnims        = {};   // door id → s since it started opening (negative = stagger wait)
    this._doorFlickers     = {};   // door id → s since its power-on flicker started (negative = stagger wait)
    this._bayOpenT         = null; // s since the bay blast door started opening, or null when not opening
    this._revealedDoors    = {};   // door id → true once shown named (and opened, unless pay-to-open)
    this._paidDoors        = {};   // door id → true once a pay-to-open door is bought open
    this._upgradeState     = {};   // upgrade id → current tier index
    this._lifePurchases    = 0;    // extra lives bought this run (raises the price)
    this._fireTimer        = 999; // time since last shot; 999 allows immediate first shot
    this._fireBuffer       = 0;   // s left on a buffered fire tap (BULLET.fireBuffer)

    this._devMode = false;
    this._jumpPicker = null; // Shift+J dev picker: { level, keepRun } while open

    this.lastTime = 0;
    this._loggedErrors = new Set(); // messages _guard has already logged
    this._loop = this._loop.bind(this);
  }

  start() {
    requestAnimationFrame((t) => {
      this.lastTime = t;
      requestAnimationFrame(this._loop);
    });
  }

  _loop(time) {
    requestAnimationFrame(this._loop); // first, so an error below can't stop the loop

    // Clamp dt so a tab-out doesn't teleport entities across the screen.
    const dt = Math.min((time - this.lastTime) / 1000, LOOP.maxFrame);
    this.lastTime = time;

    // Split a long frame into short updates, so fast things can't pass through each other.
    const steps = Math.max(1, Math.ceil(dt / LOOP.maxStep));
    this._guard(() => { for (let i = 0; i < steps; i++) this.update(dt / steps); });
    this._guard(() => this.render());
  }

  // Run part of a frame. An error costs that part of the frame, not the game; each
  // distinct one is logged once, so a repeating error doesn't flood the console.
  _guard(fn) {
    try {
      fn();
    } catch (e) {
      this.canvas.width = CANVAS.width; // resets the context: drops any unmatched ctx.save()
      const key = String(e);
      if (this._loggedErrors.has(key)) return;
      this._loggedErrors.add(key);
      console.error(e);
    }
  }

  _selectMenuItem() {
    const item = TITLE_MENU.items[this._menuIndex];
    if (item.action === 'campaign') {
      this._resetGame();
      // The intro plays when the campaign starts on level 1 (not for ?level=N in dev).
      if (this._level === 1) this._startIntro();
      else this._startStation();
    } else if (item.action === 'about') {
      window.location.href = TITLE_MENU.aboutUrl;
    }
  }

  // Step the title menu selection by dir (±1), skipping disabled items.
  _stepMenu(dir) {
    const items = TITLE_MENU.items;
    let i = this._menuIndex;
    do {
      i = (i + dir + items.length) % items.length;
    } while (items[i].disabled && i !== this._menuIndex);
    this._menuIndex = i;
  }

  _startIntro() {
    this._intro = new Intro();
    this._state = 'intro';
  }

  // Space dismisses the text box; Esc (the pause key) skips the whole intro.
  _updateIntro(dt, pausePressed) {
    const fire = this.input.consumeFire();
    this.input.consumeUp();
    this.input.consumeDown();
    this._intro.update(dt, { fire, skip: pausePressed });
    if (this._intro.phase === 'done') {
      this._intro = null;
      this._startStation();
    }
  }

  _updateSplash() {
    const up   = this.input.consumeUp();
    const down = this.input.consumeDown();
    if (up || down) {
      this._stepMenu(up ? -1 : 1);
      playMenuNav();
    }
    if (this.input.consumeFire()) {
      playMenuSelect();
      this._selectMenuItem();
    }
  }

  _renderSplash(ctx) {
    ctx.save();
    const cx = CANVAS.width / 2;
    const cy = CANVAS.height / 2;

    ctx.fillStyle = CANVAS.background;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

    this.starfield.draw(ctx);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = CANVAS.stroke;
    ctx.font = 'bold 64px "Courier New", monospace';
    ctx.fillText('SPACE ROCKS', cx, cy - 110);

    ctx.font = TITLE_MENU.itemFont;

    TITLE_MENU.items.forEach(({ label, disabled }, i) => {
      const y = cy + TITLE_MENU.itemY + i * TITLE_MENU.itemSpacing;
      const selected = i === this._menuIndex;
      ctx.fillStyle = disabled ? TITLE_MENU.disabledColor
                    : selected ? CANVAS.stroke : TITLE_MENU.dimColor;
      ctx.fillText(label, cx, y);
      if (selected) {
        const w = ctx.measureText(label).width;
        ctx.fillText('>', cx - w / 2 - 20, y);
      }
    });

    ctx.font = '13px "Courier New", monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillText('↑ ↓  NAVIGATE     SPACE/ENTER  SELECT', cx, CANVAS.height - 30);

    ctx.font = TITLE_MENU.versionFont;
    ctx.fillStyle = TITLE_MENU.versionColor;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`v${version}`, CANVAS.width - TITLE_MENU.versionPad, CANVAS.height - TITLE_MENU.versionPad);
    ctx.restore();
  }

  _spawnParticles(ship) {
    const { pos, vel } = ship;
    return Array.from({ length: PARTICLE.count }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = PARTICLE.minSpeed + Math.random() * (PARTICLE.maxSpeed - PARTICLE.minSpeed);
      const lifespan = PARTICLE.minAge + Math.random() * (PARTICLE.maxAge - PARTICLE.minAge);
      return {
        pos:     { x: pos.x, y: pos.y },
        vel:     { x: vel.x + Math.cos(angle) * speed, y: vel.y + Math.sin(angle) * speed },
        age:     0,
        maxAge:  lifespan,
        radius:  PARTICLE.minRadius + Math.random() * (PARTICLE.maxRadius - PARTICLE.minRadius),
        color:   PARTICLE.colors[Math.floor(Math.random() * PARTICLE.colors.length)],
      };
    });
  }

  _killShip() {
    stopThrust();
    stopSalvageHum();
    this._wasThrusting = false;
    this._lives -= 1;
    if (this._lives <= 0) {
      stopMusic();
      playExplosion();
      this._fragments = Ship.explode(this.ship, FRAGMENT);
      this._particles = this._spawnParticles(this.ship);
      this.bullets               = [];
      this._coins                = [];
      this._coinParticles        = [];
      this._platinum             = [];
      this._platinumParticles    = [];
      this._dilithium            = [];
      this._hitParticles         = [];
      this._mines                = [];
      this._shockwaves           = [];
      this._comets               = [];
      this._cometTrail           = [];
      this._drones               = [];
      this._stealth              = [];
      this._stealthFragments     = [];
      this._debris               = [];
      this._flashes              = [];
      this._bombers              = [];
      this._missiles             = [];
      this._bomberFragments      = [];
      this._doppels              = [];
      this._bosses               = [];
      this._bossBar              = null;
      this._bossMessage          = null;
      this._slowMo               = 0;
      this._civilians            = [];
      this.ship.radius = SHIP.size * 0.7;
      this.ship.dead = true;
      this._state = 'gameover';
    } else {
      playWarpOut();
      this.ship.dead = true;
      this._warpPhase = 'out';
      this._warpTimer = 0;
    }
  }

  // A random spot at least WARP.holeClearance from every black hole, or the furthest
  // from one of those tried if holes crowd the field.
  _randomRespawnPos() {
    const m = WARP.inMargin;
    let best = null;
    let bestDist = -1;
    for (let i = 0; i < WARP.placeTries && bestDist < WARP.holeClearance; i++) {
      const p = {
        x: m + Math.random() * (this.bounds.width  - 2 * m),
        y: m + Math.random() * (this.bounds.height - 2 * m),
      };
      const dist = Math.min(Infinity, ...this._blackholes.map((bh) => {
        const d = this._wrappedDelta(p, bh.pos);
        return Math.hypot(d.x, d.y);
      }));
      if (dist > bestDist) { best = p; bestDist = dist; }
    }
    return best;
  }

  // level: where the new game starts. Defaults to 1 (or ?level=N in dev);
  // the Shift+0 dev shortcut passes 0 for the LEVEL_ZERO sandbox.
  _resetGame(level = this._startLevel ?? 1) {
    stopThrust();
    stopSalvageHum();
    stopMusic();
    this._wasThrusting = false;
    this._intro = null;
    this.ship = new Ship(CANVAS.width / 2, CANVAS.height / 2);
    this.bullets = [];
    this._fragments = [];
    this._particles = [];
    this._coins            = [];
    this._coinParticles    = [];
    this._platinum         = [];
    this._platinumParticles= [];
    this._dilithium        = [];
    this._hitParticles  = [];
    this._enemies             = [];
    this._enemyBullets        = [];
    this._pendingEnemySpawns  = [];
    this._arrivals            = []; // delayed spawns foreshadowing their arrival (rift / flare)
    this._drones              = [];
    this._stealth             = [];
    this._stealthFragments    = [];
    this._debris              = []; // hostile death: spinning hull segments
    this._flashes             = []; // hostile death: brief white flash rings
    this._bombers             = [];
    this._missiles            = [];
    this._bomberFragments     = [];
    this._doppels             = [];
    this._bosses              = [];
    this._bossBar             = null; // HP bar state (see _updateBossBar)
    this._bossMessage         = null; // { text, prefix, timer } boss taunt banner
    this._slowMo              = 0;    // real s left of the boss-death slow-mo
    this._arena               = null; // boss arena pull-back: { t } once the world has grown (see _expandArena)
    this._shake               = 0;    // px of rock-break screen shake, decaying (JUICE.shake)
    this._shakeT              = 0;    // shake clock (freezes while paused)
    this._hitStop             = 0;    // real s of hit-stop left (JUICE.hitStop)
    this._coinChain           = 0;    // pickups chained so far (JUICE.coinChain)
    this._coinChainTimer      = 0;    // s left to extend the chain
    this.bounds               = { width: CANVAS.width, height: CANVAS.height };
    this._cargos              = [];
    this._splinterParticles   = [];
    this._mines               = [];
    this._shockwaves          = [];
    this._comets              = [];
    this._cometTrail          = [];
    this._blackholes          = [];
    this._plasmaClouds        = [];
    this._inPlasma            = false;
    this._plasmaExposure      = 0;
    this._civilians           = [];
    this._salvage             = [];
    this._beacons             = [];
    this._salvageMessage      = null; // { text, timer } data-core banner
    this._shopMessage         = null; // { text, timer } station 'insufficient funds' banner
    this._roomIntro           = null; // { door, age, leaving } the room-intro window, or null
    this._roomIntroQueue      = [];   // doors opened together, waiting their turn in the window
    this._paused              = false; // pause overlay (see PAUSE); the state underneath is frozen
    this._pauseIndex          = 0;
    this._jumpPicker          = null;
    this.ship.radius = SHIP.size * 0.7;
    this._score        = level === 0 ? HUD.sandboxStartBucks : 0;
    this._lives       = HUD.lives;
    this._warpPhase     = 'none';
    this._warpTimer     = 0;
    this._invulnTimer   = INVULN.invulnDuration;
    this._level         = level;
    this.asteroids = this._spawnInitialAsteroids(this._level);
    this._enterTimer    = 0;
    this._exitTimer     = 0;
    this._exitFrom      = { x: 0, y: 0 }; // ship position when it touched the exit wormhole
    this._exitDelta     = { x: 0, y: 0 }; // wrapped offset from there to the wormhole centre
    this._entryWormhole = null;
    this._exitWormhole  = null;
    this._stationPhase     = 'docking';
    this._stationTimer     = 0;
    this._storyOpen        = false;
    this._storyPage        = 0;
    this._storyPages       = 1;
    this._doorIndex        = LAUNCH_DOOR;
    this._doorCol          = 0;
    this._doorConfirm      = null;
    this._doorAnims        = {};
    this._doorFlickers     = {};
    this._bayOpenT         = null;
    this._revealedDoors    = {};
    this._paidDoors        = {};
    this._upgradeState     = {};
    this._lifePurchases    = 0;
    this._fireTimer        = 999;
    this._fireBuffer       = 0;
    this._revealDoors(false); // ?level=N: doors unlocked by earlier levels start open
  }

  _startStation() {
    stopThrust();
    stopSalvageHum();
    playMusic('station');
    this._wasThrusting    = false;
    this._stationPhase    = 'docking';
    this._stationTimer    = 0;
    this._storyOpen       = !!getLevel(this._level).storytext;
    this._storyPage       = 0;
    this._storyPages      = 1;
    this._doorIndex       = LAUNCH_DOOR;
    this._doorConfirm     = null;
    this._doorAnims       = {};
    this._doorFlickers    = {};
    this._bayOpenT        = null;
    this._shopMessage     = null;
    this._roomIntro       = null;
    this._roomIntroQueue  = [];
    this.ship.vel  = { x: 0, y: 0 };
    this.ship.dead = false;
    this._state    = 'station';
  }

  // Blend a pickup's velocity toward the ship when it is within the magnet's
  // radius (shortest toroidal path). Pull speeds up as the pickup closes in.
  // Does nothing until the MAGNET door is bought open at the station.
  _applyMagnet(item, dt) {
    if (!this._paidDoors.magnetRadius) return;
    this._pullToward(item, this.ship.pos, this._getUpgradeValue('magnetRadius'), MAGNET.speed, dt);
  }

  // True while the WORMHOLE MAGNET (bought at the station) is drawing every pickup into the
  // open exit wormhole, which banks them. It starts once the wormhole has finished opening.
  _wormholeMagnetOn() {
    return this._state === 'levelcomplete' && !!this._exitWormhole &&
      this._exitWormhole.age >= WORMHOLE.magnetDelay && this._getUpgradeValue('wormholeMagnet');
  }

  // Steer `item` toward `target` when it is within `radius` (shortest toroidal path),
  // faster as it closes in.
  _pullToward(item, target, radius, baseSpeed, dt) {
    let dx = target.x - item.pos.x;
    let dy = target.y - item.pos.y;
    const w = this.bounds.width, h = this.bounds.height;
    if (dx >  w / 2) dx -= w; else if (dx < -w / 2) dx += w;
    if (dy >  h / 2) dy -= h; else if (dy < -h / 2) dy += h;
    const dist = Math.hypot(dx, dy);
    if (dist >= radius || dist < 1e-3) return;
    const closeness = 1 - dist / radius;
    const speed     = baseSpeed * (1 + (MAGNET.boost - 1) * closeness);
    const keep      = Math.pow(MAGNET.grip, dt);
    item.vel.x = item.vel.x * keep + (dx / dist) * speed * (1 - keep);
    item.vel.y = item.vel.y * keep + (dy / dist) * speed * (1 - keep);
  }

  _getUpgradeValue(id) {
    const def  = UPGRADES.doors.find(u => u.id === id);
    const tier = this._upgradeState[id] ?? 0;
    if (def.type === 'single') return !!this._paidDoors[id]; // owned once bought open
    return def.levels[tier];
  }

  // ── Station upgrade doors ─────────────────────────────────────────────────
  // A LAUNCH door over a SHOP.cols × SHOP.rows grid. Each door names its grid `slot`
  // (upgrades.json); empty slots are ?????? placeholders. See UPGRADE.md.
  _doorAt(slot) {
    return UPGRADES.doors.find(d => d.slot === slot) ?? null;
  }

  // A door becomes available once its unlockLevel is cleared: at the station before the next level.
  _isDoorAvailable(door) {
    return !!door && this._level > door.unlockLevel;
  }

  _isDoorOpen(door) {
    return !!door && !!this._revealedDoors[door.id] && (!door.unlockCost || !!this._paidDoors[door.id]);
  }

  // Name every door that has become available. When `animate`, each one powers on with a
  // halogen flicker (staggered in grid order) and free doors then slide open; otherwise
  // they simply appear (open if free). Pay-to-open doors show their price.
  _revealDoors(animate) {
    let delay = 0;
    let flickerDelay = 0;
    const newDoors = UPGRADES.doors
      .filter(door => !this._revealedDoors[door.id] && this._isDoorAvailable(door))
      .sort((a, b) => a.slot - b.slot);
    // The first doors ever: the bay blast door rumbles open, and they light up after it.
    if (animate && newDoors.length && this._bayClosed()) {
      this._bayOpenT = 0;
      flickerDelay = SHOP.bayOpenDuration + SHOP.bayBeat;
      playBayRumble(SHOP.bayOpenDuration);
    }
    for (const door of newDoors) {
      this._revealedDoors[door.id] = true;
      if (!animate) continue;
      this._doorFlickers[door.id] = -flickerDelay;
      if (!door.unlockCost) {
        // Panels part once the light is on, and no sooner than the open stagger.
        this._doorAnims[door.id] = -Math.max(delay, flickerDelay + this._flickerLitTime());
        delay += SHOP.openStagger;
        this._queueRoomIntro(door);
      }
      flickerDelay += SHOP.flickerStagger;
    }
    if (delay > 0) playDoorOpen();
  }

  // The bay blast door is (at least partly) in the way: no door has been revealed yet,
  // or it's still sliding open.
  _bayClosed() {
    return this._bayOpenT !== null || !UPGRADES.doors.some(d => this._revealedDoors[d.id]);
  }

  // How far the bay blast door is open, 0–1 (eased), or null once it's out of the way.
  _bayOpenness() {
    if (this._bayOpenT === null) return this._bayClosed() ? 0 : null;
    const k = Math.min(1, this._bayOpenT / SHOP.bayOpenDuration);
    return k * k * (3 - 2 * k); // smoothstep: heavy to start, heavy to stop
  }

  // s from the start of a door's flicker until it reaches full glow.
  _flickerLitTime() {
    return SHOP.flickerPattern.reduce((sum, [d]) => sum + d, 0) + SHOP.flickerRise;
  }

  // A door's power-on flicker at this moment: { lit, glow }, or null when it isn't
  // flickering. lit false: the light is off and the door draws as ??????. glow 0–1 is
  // the white halo drawn over the door.
  _doorFlicker(door) {
    const t = door && this._doorFlickers[door.id];
    if (t === undefined || t === null) return null;
    if (t < 0) return { lit: false, glow: 0 };
    let at = 0;
    for (const [d, level] of SHOP.flickerPattern) {
      at += d;
      if (t < at) return { lit: level > 0, glow: level };
    }
    const lastLevel = SHOP.flickerPattern[SHOP.flickerPattern.length - 1][1];
    if (t < at + SHOP.flickerRise) {
      const k = (t - at) / SHOP.flickerRise;
      return { lit: true, glow: lastLevel + (1 - lastLevel) * k };
    }
    at += SHOP.flickerRise + SHOP.flickerHold;
    if (t < at) return { lit: true, glow: 1 };
    const k = Math.min(1, (t - at) / SHOP.flickerFade);
    return { lit: true, glow: (1 - k) * (1 - k) }; // eases out
  }

  // What SPACE on an open door buys, as the door shows it: `level` is where it stands now
  // (line 2) and `next` what `cost` buys (line 3). next is null when there's nothing left
  // to buy, and `done` says what line 3 shows instead. The actual stat values stay hidden.
  _doorOffer(door) {
    if (door.type === 'life') {
      const level = `${this._lives} ${this._lives === 1 ? door.item : door.items}`;
      if (this._lives >= SHOP.maxLives) return { level, next: null, done: `MAX ${door.items.toUpperCase()}` };
      return { level, next: `+1 ${door.item}`, cost: SHOP.lifeBaseCost + SHOP.lifeCostStep * this._lifePurchases };
    }
    const tier = this._upgradeState[door.id] ?? 0;
    // A single purchase is bought by opening its door, so an open one is always owned.
    if (door.type === 'single') return { level: SHOP.ownedText, next: null, done: SHOP.ownedLabel };
    const level = `${SHOP.levelWord} ${tier + 1}`; // tier 0 (the free default) is Level 1
    if (tier >= door.levels.length - 1) return { level, next: null, done: SHOP.maxLabel };
    return { level, next: `${SHOP.levelWord} ${tier + 2}`, cost: door.costs[tier + 1] };
  }

  // Arrow keys move between doors (?????? ones too); up from the top row reaches LAUNCH.
  _updateDoors(left, right) {
    const { cols, rows } = SHOP;
    const up   = this.input.consumeUp();
    const down = this.input.consumeDown();
    const fire = this.input.consumeFire();
    const before = this._doorIndex;
    if (this._doorIndex === LAUNCH_DOOR) {
      if (down && !this._bayClosed()) this._doorIndex = this._doorCol; // the sealed bay blocks the grid
    } else {
      let r = Math.floor(this._doorIndex / cols);
      let c = this._doorIndex % cols;
      if (left)  c = (c - 1 + cols) % cols;
      if (right) c = (c + 1) % cols;
      if (down && r < rows - 1) r += 1;
      if (up) r -= 1;
      if (r < 0) {
        this._doorCol   = c;
        this._doorIndex = LAUNCH_DOOR;
      } else {
        this._doorIndex = r * cols + c;
      }
    }
    if (this._doorIndex !== before) {
      this._doorConfirm = null;
      playMenuNav();
    }
    if (!fire) return;
    if (this._doorIndex === LAUNCH_DOOR) {
      playMenuSelect();
      this._stationPhase   = 'launching';
      this._stationTimer   = 0;
      this._roomIntro      = null;
      this._roomIntroQueue = [];
      return;
    }
    this._selectDoor(this._doorAt(this._doorIndex));
  }

  _selectDoor(door) {
    if (!door || !this._revealedDoors[door.id]) {
      this._setShopMessage(SHOP.notAvailable);
      playMenuDeny();
      return;
    }
    if (!this._isDoorOpen(door)) {
      // Pay-to-open: the first SPACE asks, the second buys.
      if (this._doorConfirm !== door.id) {
        this._doorConfirm = door.id;
        this._shopMessage = null;
        playMenuNav();
        return;
      }
      this._doorConfirm = null;
      if (this._spend(door.name, door.unlockCost)) {
        this._paidDoors[door.id] = true;
        this._doorAnims[door.id] = 0;
        playDoorOpen();
        this._showRoomIntro(door);
      }
      return;
    }
    const offer = this._doorOffer(door);
    if (offer.next === null) { playMenuDeny(); return; }
    if (!this._spend(door.name, offer.cost)) return;
    if (door.type === 'life') {
      this._lives += 1;
      this._lifePurchases += 1;
    } else {
      this._upgradeState[door.id] = (this._upgradeState[door.id] ?? 0) + 1;
    }
  }

  // Pays `cost` if the player can afford it; otherwise shows how much is missing.
  _spend(name, cost) {
    if (this._score >= cost) {
      this._score -= cost;
      playMenuSelect();
      return true;
    }
    const sym = HUD.scoreSymbol;
    this._setShopMessage(`${name} COSTS ${sym}${cost}. YOU NEED ${sym}${cost - this._score} MORE.`);
    playMenuDeny();
    return false;
  }

  // ── Room intro window ─────────────────────────────────────────────────────
  // A door bought open replaces whatever intro is showing; doors that open together on
  // arrival take turns. See ROOM_INTRO in config.js.
  _showRoomIntro(door) {
    if (!door.intro) return;
    this._roomIntro = { door, age: 0, leaving: 0 };
  }

  _queueRoomIntro(door) {
    if (!door.intro) return;
    if (this._roomIntro) this._roomIntroQueue.push(door);
    else this._showRoomIntro(door);
  }

  // Stays while the cursor is on its door and until the reading time is up, then fades out.
  // Coming back to the door while it fades brings it back.
  _updateRoomIntro(dt) {
    const intro = this._roomIntro;
    if (!intro) return;
    intro.age += dt;
    const readFor  = ROOM_INTRO.minTime + intro.door.intro.length * ROOM_INTRO.perChar;
    const watching = this._doorAt(this._doorIndex) === intro.door;
    if (intro.age < readFor || watching) { intro.leaving = 0; return; }
    intro.leaving += dt;
    if (intro.leaving < ROOM_INTRO.fadeOut) return;
    this._roomIntro = null;
    const next = this._roomIntroQueue.shift();
    if (next) this._showRoomIntro(next);
  }

  // 0–1: how much of the window is showing (the title block shows through the rest).
  _roomIntroAlpha() {
    const intro = this._roomIntro;
    if (!intro) return 0;
    return Math.min(1, intro.age / ROOM_INTRO.fadeIn) * (1 - intro.leaving / ROOM_INTRO.fadeOut);
  }

  _renderRoomIntro(ctx, alpha) {
    const R = ROOM_INTRO;
    const { door } = this._roomIntro;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle   = R.bg;
    ctx.fillRect(R.x, R.y, R.w, R.h);
    ctx.strokeStyle = R.border;
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(R.x, R.y, R.w, R.h);

    const innerX = R.x + R.pad;
    const innerW = R.w - R.pad * 2;
    let   curY   = R.y + R.pad - 4;
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'top';
    ctx.font         = R.headerFont;
    ctx.fillStyle    = R.headerColor;
    ctx.fillText(R.header.replace('{name}', door.name), innerX, curY);
    curY += 20;
    ctx.strokeStyle = R.ruleColor;
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.moveTo(innerX, curY);
    ctx.lineTo(innerX + innerW, curY);
    ctx.stroke();
    curY += 10;

    // Shrink the font until the text fits, as the story panel does.
    const bottom = R.y + R.h - R.pad + 4;
    let size = R.fontSize;
    let lines, lineHeight;
    do {
      ctx.font   = `${size}px "Courier New", monospace`;
      lineHeight = Math.round(size * R.lineHeight);
      lines      = wrapText(ctx, door.intro, innerW);
    } while (curY + lines.length * lineHeight > bottom && --size >= R.fontMin);
    ctx.fillStyle = R.textColor;
    for (const line of lines) {
      ctx.fillText(line, innerX, curY);
      curY += lineHeight;
    }
    ctx.restore();
  }

  _setShopMessage(text) {
    this._shopMessage = { text, timer: SHOP.messageDuration };
  }

  _doorRect(slot) {
    const { cols, doorW, doorH, gapX, rowPitch, gridY } = SHOP;
    const x0 = (CANVAS.width - (cols * doorW + (cols - 1) * gapX)) / 2;
    return {
      x: x0 + (slot % cols) * (doorW + gapX),
      y: gridY + Math.floor(slot / cols) * rowPitch,
      w: doorW,
      h: doorH,
    };
  }

  _renderDoors(ctx) {
    const docked = this._stationPhase === 'docked';
    const { cols, rows } = SHOP;

    for (let slot = 0; slot < cols * rows; slot++) {
      this._drawDoor(ctx, slot, docked && this._doorIndex === slot);
    }

    const bay = this._bayOpenness();
    if (bay !== null) this._drawBayDoor(ctx, bay);

    if (docked) this._renderDoorStatus(ctx);
  }

  _drawDoor(ctx, slot, selected) {
    const door     = this._doorAt(slot);
    const flicker  = this._doorFlicker(door);
    // A door mid-flicker with its light off still looks unavailable.
    const revealed = !!door && !!this._revealedDoors[door.id] && !(flicker && !flicker.lit);
    const open     = revealed && this._isDoorOpen(door);
    const { x, y, w, h } = this._doorRect(slot);

    let openness = 0;
    if (open) {
      const t = this._doorAnims[door.id];
      const k = t === undefined ? 1 : Math.max(0, Math.min(1, t / SHOP.openDuration));
      openness = k * k * (3 - 2 * k); // smoothstep: panels ease out of and into the frame
    }

    const color = !revealed ? SHOP.hiddenColor
      : !open ? SHOP.lockedColor
      : STATION.borderColor;

    ctx.save();
    if (open && openness > 0) {
      // Interior, revealed between the parting panels.
      const gap = (w / 2) * openness;
      ctx.beginPath();
      ctx.rect(x + w / 2 - gap, y, gap * 2, h);
      ctx.clip();
      const offer = this._doorOffer(door);
      const cx = x + w / 2;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.font      = SHOP.doorFont;
      ctx.fillStyle = SHOP.nameColor;
      ctx.fillText(door.stat, cx, y + h * 0.2);
      ctx.font      = SHOP.labelFont;
      ctx.fillStyle = SHOP.levelColor;
      ctx.fillText(offer.level, cx, y + h * 0.5);
      ctx.font = SHOP.costFont;
      if (offer.next === null) {
        ctx.fillStyle = SHOP.maxColor;
        ctx.fillText(offer.done, cx, y + h * 0.8);
      } else {
        ctx.fillStyle = this._score >= offer.cost ? COIN.color : SHOP.poorColor;
        ctx.fillText(`${HUD.scoreSymbol}${offer.cost} → ${offer.next}`, cx, y + h * 0.8);
      }
    }
    ctx.restore();

    this._drawDoorFrame(ctx, x, y, w, h, openness, selected ? SHOP.selectColor : color, selected, !(revealed && !open));

    // Pay-to-open doors: padlock and price on the closed panels.
    if (revealed && !open) {
      const cx = x + w / 2;
      ctx.save();
      ctx.strokeStyle = SHOP.lockedColor;
      ctx.fillStyle   = '#000';
      ctx.lineWidth   = 1.5;
      const ly = y + h * 0.3; // top of the padlock body
      ctx.beginPath();
      ctx.arc(cx, ly, 5, Math.PI, 0);
      ctx.stroke();
      ctx.fillRect(cx - 8, ly, 16, 11);
      ctx.strokeRect(cx - 8, ly, 16, 11);
      ctx.font         = SHOP.costFont;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      const label = `${HUD.scoreSymbol}${door.unlockCost}`;
      const tw    = ctx.measureText(label).width;
      ctx.fillRect(cx - tw / 2 - 3, y + h * 0.75 - 9, tw + 6, 18);
      ctx.fillStyle = this._score >= door.unlockCost ? SHOP.lockedColor : SHOP.poorColor;
      ctx.fillText(label, cx, y + h * 0.75);
      ctx.restore();
    }

    // Name plate under the door.
    ctx.save();
    ctx.font         = SHOP.labelFont;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle    = selected ? SHOP.selectColor : revealed ? color : SHOP.hiddenColor;
    ctx.fillText(revealed ? door.name : SHOP.placeholder, x + w / 2, y + h + SHOP.labelGap);
    ctx.restore();

    if (flicker && flicker.glow > 0) this._drawDoorGlow(ctx, door, x, y, w, h, color, flicker.glow);
  }

  // The bay blast door over the whole grid, `openness` 0 (sealed) → 1: the top half
  // slides up and the bottom half down, clipped to the bay so they vanish into its frame.
  _drawBayDoor(ctx, openness) {
    const first = this._doorRect(0);
    const last  = this._doorRect(SHOP.cols * SHOP.rows - 1);
    const pad = SHOP.bayPad;
    const X = first.x - pad;
    const Y = first.y - pad;
    const W = last.x + last.w + pad - X;
    const H = last.y + last.h + SHOP.labelGap + pad - Y;
    const half = H / 2;
    const slide = half * openness;

    // Shudder while it grinds open, dying away as it slows.
    let jy = 0;
    if (this._bayOpenT !== null) {
      const t = this._bayOpenT;
      jy = SHOP.bayJitter * (1 - openness) * (Math.sin(t * 73) + Math.sin(t * 41)) / 2;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(X, Y, W, H);
    ctx.clip();
    this._drawBayHalf(ctx, X, Y - slide + jy, W, half, true);
    this._drawBayHalf(ctx, X, Y + half + slide + jy, W, half, false);
    ctx.restore();
  }

  // One half of the bay blast door. `top`: the hazard band and label sit on its lower
  // (seam) edge; otherwise on its upper edge.
  _drawBayHalf(ctx, x, y, w, h, top) {
    const band = SHOP.bayStripeBand;
    const seamY = top ? y + h - band : y;  // top edge of the hazard band
    ctx.save();
    ctx.fillStyle = SHOP.bayFill;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = SHOP.bayColor;
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

    // Panelling: four bays of plating, a rib across the middle of the half.
    ctx.lineWidth = 1;
    ctx.beginPath();
    const inner = top ? { y0: y + 8, y1: seamY - 6 } : { y0: seamY + band + 6, y1: y + h - 8 };
    for (let i = 1; i < 4; i++) {
      const px = x + (w * i) / 4;
      ctx.moveTo(px, inner.y0);
      ctx.lineTo(px, inner.y1);
    }
    const midY = (inner.y0 + inner.y1) / 2;
    ctx.moveTo(x + 8, midY);
    ctx.lineTo(x + w - 8, midY);
    ctx.stroke();

    // Rivets along the outer edges.
    ctx.fillStyle = SHOP.bayColor;
    for (let rx = x + 14; rx < x + w - 8; rx += 36) {
      for (const ry of [inner.y0 - 3, inner.y1 + 3]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Hazard stripes on the seam edge.
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, seamY, w, band);
    ctx.clip();
    ctx.strokeStyle = SHOP.bayStripeColor;
    ctx.lineWidth   = 5;
    ctx.beginPath();
    for (let sx = x - band; sx < x + w + band; sx += 14) {
      ctx.moveTo(sx, seamY + band);
      ctx.lineTo(sx + band, seamY);
    }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = SHOP.bayColor;
    ctx.strokeRect(x, seamY, w, band);

    // Stencilled label: the bay's name above the seam, its status below.
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    const cx = x + w / 2;
    if (top) {
      ctx.font      = SHOP.bayLabelFont;
      const ty = (midY + inner.y1) / 2;
      const tw = ctx.measureText(SHOP.bayLabel).width;
      ctx.fillStyle = SHOP.bayFill;
      ctx.fillRect(cx - tw / 2 - 10, ty - 18, tw + 20, 36);
      ctx.fillStyle = SHOP.bayLabelColor;
      ctx.fillText(SHOP.bayLabel, cx, ty);
    } else {
      ctx.font = SHOP.baySubFont;
      const ty = (inner.y0 + midY) / 2;
      const label = `[ ${SHOP.baySubLabel} ]`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = SHOP.bayFill;
      ctx.fillRect(cx - tw / 2 - 8, ty - 11, tw + 16, 22);
      ctx.fillStyle = SHOP.baySubColor;
      ctx.fillText(label, cx, ty);
    }
    ctx.restore();
  }

  // The power-on glow over a door: a colour wash inside the frame, then the frame and
  // name plate redrawn white with a halo in the door's own colour, all at `glow` 0–1.
  _drawDoorGlow(ctx, door, x, y, w, h, color, glow) {
    ctx.save();
    ctx.globalAlpha = glow * SHOP.flickerWash;
    ctx.fillStyle   = color;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = glow;
    ctx.shadowColor = color;
    ctx.shadowBlur  = SHOP.flickerBlur * glow;
    ctx.strokeStyle = SHOP.flickerColor;
    ctx.lineWidth   = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.font         = SHOP.labelFont;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle    = SHOP.flickerColor;
    ctx.fillText(door.name, x + w / 2, y + h + SHOP.labelGap);
    ctx.restore();
  }

  // A cargo door: an outer frame and two panels that slide into the sides as
  // `openness` goes 0 → 1. The selected door gets a heavier frame and corner brackets.
  // `chevrons` is off for locked doors, whose padlock sits on the seam.
  _drawDoorFrame(ctx, x, y, w, h, openness, color, selected, chevrons = true) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth   = selected ? 2 : 1.5;
    ctx.strokeRect(x, y, w, h);

    const pw = (w / 2) * (1 - openness);
    if (pw > 0.5) {
      ctx.strokeStyle = selected ? color : SHOP.panelColor;
      ctx.lineWidth   = 1;
      for (const [px, dir] of [[x, 1], [x + w - pw, -1]]) {
        ctx.strokeRect(px + 2, y + 2, pw - 2, h - 4);
        // Ribs, and a chevron pointing at the seam.
        ctx.beginPath();
        for (const fy of [0.3, 0.7]) {
          ctx.moveTo(px + 6, y + h * fy);
          ctx.lineTo(px + pw - 4, y + h * fy);
        }
        const tip = dir > 0 ? px + pw - 6 : px + 6;
        if (chevrons && pw > 14) {
          ctx.moveTo(tip - dir * 5, y + h / 2 - 5);
          ctx.lineTo(tip, y + h / 2);
          ctx.lineTo(tip - dir * 5, y + h / 2 + 5);
        }
        ctx.stroke();
      }
    }

    if (selected) {
      const b = 6, o = 4;
      ctx.strokeStyle = color;
      ctx.lineWidth   = 2;
      ctx.beginPath();
      for (const [cx, cy, sx, sy] of [[x - o, y - o, 1, 1], [x + w + o, y - o, -1, 1],
                                       [x - o, y + h + o, 1, -1], [x + w + o, y + h + o, -1, -1]]) {
        ctx.moveTo(cx + sx * b, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + sy * b);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Bottom line: the pay-to-open prompt, else a message, else the key hint.
  _renderDoorStatus(ctx) {
    ctx.save();
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'bottom';
    const confirm = this._doorConfirm && UPGRADES.doors.find(d => d.id === this._doorConfirm);
    if (confirm) {
      ctx.font      = SHOP.messageFont;
      ctx.fillStyle = SHOP.lockedColor;
      const what = confirm.type === 'single' ? `BUY ${confirm.name}` : `UNLOCK ${confirm.name} UPGRADES`;
      ctx.fillText(`${what} FOR ${HUD.scoreSymbol}${confirm.unlockCost}?  SPACE/ENTER TO CONFIRM - ESC TO CANCEL`,
        CANVAS.width / 2, SHOP.statusY);
    } else if (this._shopMessage) {
      const { timer } = this._shopMessage;
      ctx.globalAlpha = Math.max(0, Math.min(1, (SHOP.messageDuration - timer) / SHOP.messageFade, timer / SHOP.messageFade));
      ctx.font      = SHOP.messageFont;
      ctx.fillStyle = SHOP.messageColor;
      ctx.fillText(this._shopMessage.text, CANVAS.width / 2, SHOP.statusY);
    } else {
      ctx.font      = SHOP.hintFont;
      ctx.fillStyle = SHOP.hintColor;
      ctx.fillText(SHOP.hint, CANVAS.width / 2, SHOP.statusY);
    }
    ctx.restore();
  }

  // ── Pause ──────────────────────────────────────────────────────────────────
  _pause() {
    this._paused     = true;
    this._pauseIndex = 0;
    stopThrust();
    stopSalvageHum();
    this._wasThrusting = false; // thrust sound restarts on resume if still held
    setMusicLevel(PAUSE.musicLevel);
    playMenuNav();
  }

  _resume() {
    this._paused     = false;
    this._fireBuffer = 0;
    setMusicLevel(1);
    playMenuSelect();
  }

  _updatePause(pausePressed) {
    if (pausePressed) { this._resume(); return; }
    const n = PAUSE.items.length;
    if (this.input.consumeUp())   { this._pauseIndex = (this._pauseIndex - 1 + n) % n; playMenuNav(); }
    if (this.input.consumeDown()) { this._pauseIndex = (this._pauseIndex + 1) % n;     playMenuNav(); }
    if (!this.input.consumeFire()) return;
    if (PAUSE.items[this._pauseIndex] === 'RESUME') {
      this._resume();
    } else {
      playMenuSelect();
      setMusicLevel(1);
      this._resetGame();      // clears _paused and stops music
      this._state = 'splash';
    }
  }

  _renderPause(ctx) {
    const cx = CANVAS.width / 2;
    const cy = CANVAS.height / 2;
    ctx.save();
    ctx.fillStyle = PAUSE.dimColor;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.font      = PAUSE.titleFont;
    ctx.fillStyle = PAUSE.titleColor;
    ctx.fillText('PAUSED', cx, cy + PAUSE.titleY);
    ctx.font = PAUSE.itemFont;
    PAUSE.items.forEach((label, i) => {
      const selected = i === this._pauseIndex;
      ctx.fillStyle = selected ? PAUSE.itemColor : PAUSE.itemDimColor;
      ctx.fillText(selected ? `> ${label} <` : label, cx, cy + PAUSE.itemY + i * PAUSE.itemSpacing);
    });
    // Hint sits under the menu (the bottom line belongs to the screen underneath).
    ctx.font      = PAUSE.hintFont;
    ctx.fillStyle = PAUSE.hintColor;
    ctx.fillText(PAUSE.hint, cx, cy + PAUSE.itemY + (PAUSE.items.length - 1) * PAUSE.itemSpacing + PAUSE.hintGap);
    ctx.restore();
  }

  // ── Dev: Shift+J JUMP TO picker ─────────────────────────────────────────────
  // Modal over any state (and over the pause menu). Mid-run the jump keeps score,
  // lives and upgrades; from the title, intro or game over it starts a fresh run.
  _openJumpPicker() {
    const keepRun = !['splash', 'intro', 'gameover'].includes(this._state);
    const level   = keepRun ? Math.min(this._level + 1, LEVELS.length) : 1;
    this._jumpPicker = { level, keepRun };
    stopThrust();
    stopSalvageHum();
    this._wasThrusting = false;
    setMusicLevel(DEV_JUMP.musicLevel);
    playMenuNav();
  }

  _closeJumpPicker() {
    this._jumpPicker = null;
    this._fireBuffer = 0;
    setMusicLevel(this._paused ? PAUSE.musicLevel : 1);
  }

  _updateJumpPicker(pausePressed, leftPressed, rightPressed) {
    const up   = this.input.consumeUp();
    const down = this.input.consumeDown();
    const fire = this.input.consumeFire();
    if (pausePressed) { this._closeJumpPicker(); playMenuNav(); return; }
    const n = LEVELS.length;
    const p = this._jumpPicker;
    const before = p.level;
    if (up)   p.level = p.level % n + 1;           // wraps 50 → 1
    if (down) p.level = (p.level + n - 2) % n + 1; // wraps 1 → 50
    if (rightPressed) p.level = Math.min(n, p.level + DEV_JUMP.bigStep);
    if (leftPressed)  p.level = Math.max(1, p.level - DEV_JUMP.bigStep);
    if (p.level !== before) playMenuNav();
    if (fire) this._jumpToLevel(p.level, p.keepRun);
  }

  _jumpToLevel(level, keepRun) {
    playMenuSelect();
    this._closeJumpPicker();
    this._paused = false;
    setMusicLevel(1);
    if (keepRun) {
      // _advanceLevel clears the field, spawns the level and docks at the station.
      this._level = level - 1;
      this._advanceLevel();
    } else {
      this._resetGame(level);
      this._startStation();
    }
  }

  _renderJumpPicker(ctx) {
    const J  = DEV_JUMP;
    const p  = this._jumpPicker;
    const cx = CANVAS.width / 2;
    const cy = CANVAS.height / 2;
    ctx.save();
    ctx.fillStyle = J.dimColor;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.fillStyle   = J.panelFill;
    ctx.strokeStyle = J.panelStroke;
    ctx.lineWidth   = CANVAS.lineWidth;
    ctx.fillRect(cx - J.panelWidth / 2, cy + J.panelTop, J.panelWidth, J.panelHeight);
    ctx.strokeRect(cx - J.panelWidth / 2, cy + J.panelTop, J.panelWidth, J.panelHeight);
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.font      = J.titleFont;
    ctx.fillStyle = J.titleColor;
    ctx.fillText('JUMP TO LEVEL', cx, cy + J.titleY);
    ctx.font      = J.levelFont;
    ctx.fillStyle = J.levelColor;
    ctx.fillText(String(p.level), cx, cy + J.levelY);
    ctx.fillStyle = J.arrowColor;
    ctx.fillText('◄', cx - J.arrowGap, cy + J.levelY);
    ctx.fillText('►', cx + J.arrowGap, cy + J.levelY);
    ctx.font      = J.nameFont;
    ctx.fillStyle = J.nameColor;
    ctx.fillText(getLevel(p.level).title.replace(/^Level \d+:\s*/, ''), cx, cy + J.nameY);
    ctx.font      = J.noteFont;
    ctx.fillStyle = J.noteColor;
    ctx.fillText(p.keepRun ? J.noteKeep : J.noteFresh, cx, cy + J.noteY);
    ctx.font      = J.hintFont;
    ctx.fillStyle = J.hintColor;
    ctx.fillText(J.hint, cx, cy + J.hintY);
    ctx.restore();
  }

  _startEntering() {
    stopThrust();
    stopSalvageHum();
    this._wasThrusting    = false;
    this._enterTimer      = 0;
    this._enterSoundFired = false;
    this._entryWormhole   = new Wormhole(CANVAS.width / 2, CANVAS.height / 2);
    this.ship.pos   = { x: CANVAS.width / 2, y: CANVAS.height / 2 };
    this.ship.vel   = { x: 0, y: 0 };
    this.ship.angle = -Math.PI / 2;
    this.ship.dead  = false;
    this._state     = 'entering';
  }

  _advanceLevel() {
    this._level++;
    this._fireBuffer = 0;
    this.starfield = new Starfield();
    this.bullets              = [];
    this._coins               = [];
    this._coinParticles       = [];
    this._platinum            = [];
    this._platinumParticles   = [];
    this._dilithium           = [];
    this._hitParticles        = [];
    this._fragments           = [];
    this._particles           = [];
    this._enemies             = [];
    this._enemyBullets        = [];
    this._arrivals            = []; // delayed spawns foreshadowing their arrival (rift / flare)
    this._drones              = [];
    this._stealth             = [];
    this._stealthFragments    = [];
    this._debris              = []; // hostile death: spinning hull segments
    this._flashes             = []; // hostile death: brief white flash rings
    this._bombers             = [];
    this._missiles            = [];
    this._bomberFragments     = [];
    this._doppels             = [];
    this._bosses              = [];
    this._bossBar             = null;
    this._bossMessage         = null;
    this._slowMo              = 0;
    this._arena               = null;
    this._shake               = 0;    // px of rock-break screen shake, decaying (JUICE.shake)
    this._shakeT              = 0;    // shake clock (freezes while paused)
    this._hitStop             = 0;    // real s of hit-stop left (JUICE.hitStop)
    this._coinChain           = 0;    // pickups chained so far (JUICE.coinChain)
    this._coinChainTimer      = 0;    // s left to extend the chain
    this.bounds               = { width: CANVAS.width, height: CANVAS.height };
    this._splinterParticles   = [];
    this._mines               = [];
    this._shockwaves          = [];
    this._comets              = [];
    this._cometTrail          = [];
    this._blackholes          = [];
    this._plasmaClouds        = [];
    this._inPlasma            = false;
    this._plasmaExposure      = 0;
    this._civilians           = [];
    this._salvage             = [];
    this._beacons             = [];
    this._salvageMessage      = null; // { text, timer } data-core banner
    this._shopMessage         = null; // { text, timer } station 'insufficient funds' banner
    this._roomIntro           = null; // { door, age, leaving } the room-intro window, or null
    this._roomIntroQueue      = [];   // doors opened together, waiting their turn in the window
    this.ship.radius = SHIP.size * 0.7;
    this._warpPhase           = 'none';
    this._warpTimer           = 0;
    this._exitWormhole        = null;
    this.asteroids            = this._spawnInitialAsteroids(this._level);
    this._startStation();
  }

  _spawnExitWormhole() {
    let x, y;
    do {
      x = Math.random() * this.bounds.width;
      y = Math.random() * this.bounds.height;
    } while (Math.hypot(x - this.ship.pos.x, y - this.ship.pos.y) < WORMHOLE.safeDistance);
    return new Wormhole(x, y);
  }

  _updateEntering(dt) {
    this.input.consumeFire(); // drain so Space pressed during animation doesn't queue a shot
    this._enterTimer += dt;
    if (!this._enterSoundFired && this._enterTimer >= WORMHOLE.enterDuration * 0.4) {
      playWarpIn();
      this._enterSoundFired = true;
    }
    this._entryWormhole.update(dt);
    for (const a of this.asteroids) a.update(dt, this.bounds);
    for (const bh of this._blackholes) bh.update(dt);
    for (const pc of this._plasmaClouds) pc.update(dt, this.bounds);
    for (const c of this._cargos) c.update(dt, this.bounds);
    for (const s of this._salvage) s.update(dt, this.bounds);
    for (const b of this._beacons) b.update(dt, this.bounds);
    for (const c of this._civilians) c.update(dt, this.bounds);
    if (this._enterTimer >= WORMHOLE.enterDuration) {
      this._entryWormhole = null;
      this._invulnTimer   = INVULN.invulnDuration;
      this._state         = 'playing';
      playMusic(this._hostileCount() > 0 ? this._combatMusic() : 'playing');
    }
  }

  _renderEntering(ctx) {
    ctx.fillStyle = CANVAS.background;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    this.starfield.draw(ctx);

    ctx.strokeStyle = CANVAS.stroke;
    ctx.lineWidth   = CANVAS.lineWidth;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';

    for (const pc of this._plasmaClouds) pc.draw(ctx, this.bounds);

    for (const bh of this._blackholes) bh.draw(ctx, this.bounds);
    for (const a of this.asteroids) a.draw(ctx, this.bounds);
    this._drawShields(ctx, this.asteroids.filter(a => a.shield));
    for (const s of this._salvage) s.draw(ctx, this.bounds);
    for (const b of this._beacons) b.draw(ctx, this.bounds);
    for (const c of this._cargos) c.draw(ctx, this.bounds);
    for (const c of this._civilians) if (!c.attached) c.draw(ctx, this.bounds);

    const openFactor = Math.min(this._enterTimer / WORMHOLE.enterDuration, 1);

    // Wormhole drawn first; ship emerges through it on top.
    this._entryWormhole.draw(ctx, openFactor);

    // Ship grows out of the wormhole in the second half of the animation.
    const shipScale = Math.max(0, (openFactor - 0.4) / 0.6);
    if (shipScale > 0.01) {
      const { x, y } = this.ship.pos;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(shipScale, shipScale);
      ctx.translate(-x, -y);
      this.ship.draw(ctx);
      ctx.restore();
    }

    this._renderHUD(ctx);
  }

  _updateExiting(dt) {
    this._exitTimer += dt;
    this._exitWormhole.update(dt);
    const t    = Math.min(this._exitTimer / WORMHOLE.exitDuration, 1);
    const pull = 1 - Math.pow(1 - t, WORMHOLE.exitPullPower);
    this.ship.pos.x = this._exitFrom.x + this._exitDelta.x * pull;
    this.ship.pos.y = this._exitFrom.y + this._exitDelta.y * pull;
    wrap(this.ship.pos, this.bounds.width, this.bounds.height);
    if (this._exitTimer >= WORMHOLE.exitDuration) {
      this._advanceLevel();
    }
  }

  _renderExiting(ctx) {
    ctx.fillStyle = CANVAS.background;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.save(); // world camera (boss arena zooms back in here)
    this.starfield.draw(ctx, this._starZoom());
    this._applyCamera(ctx);

    ctx.strokeStyle = CANVAS.stroke;
    ctx.lineWidth   = CANVAS.lineWidth;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';

    // Wormhole first so the ship renders on top and visibly shrinks into it.
    this._exitWormhole.draw(ctx, 1);

    const t = Math.min(this._exitTimer / WORMHOLE.exitDuration, 1);
    const shipScale = 1 - t;
    if (shipScale > 0.01) {
      const { x, y } = this.ship.pos;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(shipScale, shipScale);
      ctx.translate(-x, -y);
      this.ship.draw(ctx);
      ctx.restore();
    }
    ctx.restore(); // world camera

    this._renderHUD(ctx);
  }

  _updateGameOver(dt) {
    for (const a of this.asteroids) a.update(dt, this.bounds);
    for (const bh of this._blackholes) bh.update(dt);
    for (const pc of this._plasmaClouds) pc.update(dt, this.bounds);

    for (const f of this._fragments) {
      f.pos.x += f.vel.x * dt;
      f.pos.y += f.vel.y * dt;
      f.angle += f.rotVel * dt;
      f.age += dt;
      wrap(f.pos, this.bounds.width, this.bounds.height);
    }
    // Fragments persist until the game-over screen is dismissed.

    for (const p of this._particles) {
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.age += dt;
    }
    this._particles = this._particles.filter((p) => p.age < p.maxAge);

    this.input.consumeUp();
    this.input.consumeDown();
    if (this.input.consumeFire()) {
      this._resetGame();
      this._state = 'splash';
    }
  }

  _renderGameOver(ctx) {
    ctx.save();
    const cx = CANVAS.width / 2;
    const cy = CANVAS.height / 2;

    // Live scene
    ctx.fillStyle = CANVAS.background;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.save(); // world camera (boss arena)
    this.starfield.draw(ctx, this._starZoom());
    this._applyCamera(ctx);
    ctx.strokeStyle = CANVAS.stroke;
    ctx.lineWidth = CANVAS.lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const pc of this._plasmaClouds) pc.draw(ctx, this.bounds);

    for (const bh of this._blackholes) bh.draw(ctx, this.bounds);
    for (const a of this.asteroids) a.draw(ctx, this.bounds);
    this._drawShields(ctx, this.asteroids.filter(a => a.shield));

    for (const f of this._fragments) {
      const cos = Math.cos(f.angle);
      const sin = Math.sin(f.angle);
      const toWorld = ({ x, y }) => ({
        x: f.pos.x + cos * x - sin * y,
        y: f.pos.y + sin * x + cos * y,
      });
      drawAtWrappedPositions(f.pos, 20, this.bounds, (wx, wy) => {
        const dx = wx - f.pos.x;
        const dy = wy - f.pos.y;
        const a0 = toWorld(f.points[0]);
        const a1 = toWorld(f.points[1]);
        ctx.beginPath();
        ctx.moveTo(a0.x + dx, a0.y + dy);
        ctx.lineTo(a1.x + dx, a1.y + dy);
        ctx.stroke();
      });
    }

    for (const p of this._particles) {
      ctx.globalAlpha = (1 - p.age / p.maxAge) ** 1.5;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore(); // world camera

    // Dim overlay so text reads clearly
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

    // Floating text
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = CANVAS.stroke;
    ctx.font = 'bold 64px "Courier New", monospace';
    ctx.fillText('GAME OVER', cx, cy - 40);

    ctx.font = '20px "Courier New", monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('PRESS SPACE/ENTER TO CONTINUE', cx, cy + 40);

    ctx.restore();
  }

  _renderHUD(ctx) {
    ctx.save();
    ctx.strokeStyle = CANVAS.stroke;
    ctx.lineWidth = CANVAS.lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const displayLives = this._lives + (this._warpPhase === 'out' ? 1 : 0);
    for (let i = 0; i < displayLives; i++) {
      const x = CANVAS.width - HUD.iconPadding - i * HUD.iconSpacing;
      Ship.drawIcon(ctx, x, HUD.iconPadding, HUD.iconScale);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '20px "Courier New", monospace';
    ctx.fillStyle = this._score < 0 ? HUD.debtColor : COIN.color;
    ctx.fillText(`${HUD.scoreSymbol} ${this._score}`, HUD.scorePadding, HUD.scorePadding);

    const attachedCount = this._civilians ? this._civilians.filter(c => c.attached).length : 0;
    if (attachedCount > 0) {
      ctx.fillStyle = CIVILIAN.color;
      ctx.fillText(`+ ${attachedCount}`, HUD.scorePadding, HUD.scorePadding + 26);
    }

    if (this._devMode) {
      ctx.textAlign = 'center';
      ctx.font = '13px "Courier New", monospace';
      ctx.fillStyle = '#0f0';
      // Below the boss HP bar while one is up.
      const devY = this._bossBar ? BOSS.bar.barY + BOSS.bar.height + BOSS.bar.devTagGap : HUD.scorePadding;
      ctx.fillText('[DEV]', CANVAS.width / 2, devY);
    }

    ctx.restore();
    this._renderBossBar(ctx);
    if (this._salvageMessage) this._renderBanner(ctx, this._salvageMessage, SALVAGE);
    if (this._bossMessage) this._renderBanner(ctx, this._bossMessage, { ...BOSS.banner, messagePrefix: this._bossMessage.prefix });
  }

  // Data-core banner: prefix line plus the word-wrapped message, bottom centre, fading in and out.
  // Bottom-of-screen message banner: a [ PREFIX ] line over word-wrapped text,
  // fading in and out. `style` is a config block with the message* keys (SALVAGE, SHOP).
  _renderBanner(ctx, { text, timer }, style) {
    const elapsed = style.messageDuration - timer;
    const alpha = Math.max(0, Math.min(1, elapsed / style.messageFade, timer / style.messageFade));
    ctx.save();
    ctx.globalAlpha  = alpha;
    ctx.font         = style.messageFont;
    ctx.fillStyle    = style.messageColor;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'bottom';
    const lines = [];
    let line = '';
    for (const word of text.split(' ')) {
      const test = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(test).width > style.messageMaxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    lines.unshift(`[ ${style.messagePrefix} ]`);
    const cx = CANVAS.width / 2;
    let y = CANVAS.height - style.messageBottom - (lines.length - 1) * style.messageLineHeight;
    for (const l of lines) {
      ctx.fillText(l, cx, y);
      y += style.messageLineHeight;
    }
    ctx.restore();
  }

  _spawnInitialAsteroids(level) {
    const asteroids = [];
    this._pendingEnemySpawns = [];
    this._arrivals = [];
    this._cargos = [];
    this._salvage = [];
    this._beacons = [];
    const ship = { x: CANVAS.width / 2, y: CANVAS.height / 2 };
    const canvas = { width: CANVAS.width, height: CANVAS.height };
    const lvl = getLevel(level);
    for (let entry of lvl.spawn) {
      // 'shielded' is an asteroid (`size`, default large) in the hollow soap-bubble shield.
      if (entry.type === 'shielded') {
        entry = { ...entry, type: entry.size ?? 'large', shield: entry.shield ?? 'hollow' };
      }
      if (entry.type === 'enemy') {
        const minT = entry.minSpawnTime ?? 5;
        const maxT = entry.maxSpawnTime ?? 10;
        for (let i = 0; i < (entry.count ?? 1); i++) {
          this._pendingEnemySpawns.push({
            type:         'enemy',
            timer:        minT + Math.random() * (maxT - minT),
            speed:        entry.speed        ?? 60,
            shotInterval: entry.shotInterval ?? 1,
            hp:           entry.hp           ?? 1,
            size:         entry.size         ?? undefined,
            shield:       entry.shield,
            minCoins:     entry.minCoins     ?? 0,
            maxCoins:     entry.maxCoins     ?? 0,
            minPlatinum:  entry.minPlatinum  ?? 0,
            maxPlatinum:  entry.maxPlatinum  ?? 0,
            minDilithium: entry.minDilithium ?? 0,
            maxDilithium: entry.maxDilithium ?? 0,
          });
        }
      } else if (entry.type === 'boss') {
        // Bosses warp in after a delay, like the timed enemies (spawn options pass through).
        const minT = entry.minSpawnTime ?? BOSS.minSpawnTime;
        const maxT = entry.maxSpawnTime ?? BOSS.maxSpawnTime;
        for (let i = 0; i < (entry.count ?? 1); i++) {
          this._pendingEnemySpawns.push({ ...entry, type: 'boss', timer: minT + Math.random() * (maxT - minT) });
        }
      } else if (!ASTEROID.sizes[entry.type] && !PLACED_TYPES.includes(entry.type)) {
        // Planned spawn types that aren't built yet (see the levels.js header)
        // are skipped so the rest of the level still loads.
        console.warn(`Level ${level}: spawn type '${entry.type}' is not implemented yet; skipping ${entry.count ?? 1}.`);
      } else if (entry.minSpawnTime !== undefined || entry.maxSpawnTime !== undefined ||
                 WARP_IN_TYPES.includes(entry.type)) {
        // Delayed: waits in the queue, then foreshadows its arrival (_startArrival).
        // A hostile with no spawn times warps in just after the level starts.
        const untimed = entry.minSpawnTime === undefined && entry.maxSpawnTime === undefined;
        const minT = untimed ? ARRIVAL.startMinTime : entry.minSpawnTime ?? Math.min(ARRIVAL.defaultMinTime, entry.maxSpawnTime);
        const maxT = untimed ? ARRIVAL.startMaxTime : entry.maxSpawnTime ?? Math.max(minT, ARRIVAL.defaultMaxTime);
        for (const one of this._splitEntry(entry)) {
          this._pendingEnemySpawns.push({ ...one, timer: minT + Math.random() * (maxT - minT) });
        }
      } else {
        for (const one of this._splitEntry(entry)) {
          const { x, y } = this._randomSpawnPos(ship, this._spawnSafeRadius(one.type), canvas);
          const made = this._placeEntry(one, x, y);
          if (made instanceof Asteroid) asteroids.push(made);
        }
      }
    }
    return asteroids;
  }

  // One entry per instance (count 1). A salvage group's `message` goes to one wreck
  // (its data core); the rest carry none.
  _splitEntry(entry) {
    const count = entry.count ?? 1;
    const coreIndex = Math.floor(Math.random() * count);
    return Array.from({ length: count }, (_, i) => ({
      ...entry,
      count: 1,
      ...(entry.type === 'salvage' ? { message: i === coreIndex ? entry.message : null } : {}),
    }));
  }

  // How far from the ship a type may land (plasma clouds start anywhere; beacons keep their trigger clear).
  _spawnSafeRadius(type) {
    if (type === 'plasmacloud') return 0;
    if (type === 'beacon') return ASTEROID.safeRadius + BEACON.triggerRadius;
    return ASTEROID.safeRadius;
  }

  _randomSpawnPos(from, safe, bounds = this.bounds) {
    let x, y;
    do {
      x = Math.random() * bounds.width;
      y = Math.random() * bounds.height;
    } while (Math.hypot(x - from.x, y - from.y) < safe);
    return { x, y };
  }

  // Build one instance of a spawn entry at (x, y) and add it to its array. A rock is
  // returned but not added: the caller owns where it goes (the field, or a rift).
  _placeEntry(entry, x, y) {
    if (ASTEROID.sizes[entry.type]) {
      const a = new Asteroid(x, y, entry.type);
      a.shield = Shield.fromSpec(entry.shield); // children of a split never inherit it
      return a;
    }
    if (entry.type === 'cargo') {
      const c = new Cargo(x, y, entry);
      this._cargos.push(c);
      return c;
    }
    if (entry.type === 'salvage') {
      const s = new Salvage(x, y, entry);
      this._salvage.push(s);
      return s;
    }
    if (entry.type === 'mine') {
      const m = new Mine(x, y, { shockwaveRadius: entry.shockwaveRadius, shockwaveSpeed: entry.shockwaveSpeed });
      this._mines.push(m);
      return m;
    }
    if (entry.type === 'comet') {
      const c = new Comet(x, y);
      this._comets.push(c);
      return c;
    }
    if (entry.type === 'blackhole') {
      const b = new Blackhole(x, y);
      this._blackholes.push(b);
      return b;
    }
    if (entry.type === 'plasmacloud') {
      const p = new PlasmaCloud(x, y, { size: entry.size, speed: entry.speed });
      this._plasmaClouds.push(p);
      return p;
    }
    if (entry.type === 'beacon') {
      const b = new Beacon(x, y, entry);
      this._beacons.push(b);
      return b;
    }
    if (entry.type === 'civilian') {
      const c = new Civilian(x, y, { reward: entry.reward ?? CIVILIAN.reward });
      this._civilians.push(c);
      return c;
    }
    if (entry.type === 'enemy' || entry.type === 'stealth' || entry.type === 'drone' ||
        entry.type === 'bomber' || entry.type === 'doppel') {
      return this._spawnHostile(entry.type, x, y, entry);
    }
    console.warn(`Spawn type '${entry.type}' can't be placed; skipping.`);
    return null;
  }

  // ---- Delayed arrivals --------------------------------------------------
  // A pending spawn whose timer runs out foreshadows itself before it lands. Rocks tear
  // in through a rift and are thrown out of it already moving (harmless and unshootable
  // until clear: they live in the arrival, not in this.asteroids). Everything else gets a
  // warp flare that charges on the spot, then the entity lands there.

  // Seconds of warning before a pending spawn lands: its timer starts the effect this early.
  _arrivalLead(p) {
    if (p.type === 'boss') return 0;
    return ASTEROID.sizes[p.type] ? ARRIVAL.rift.openTime : ARRIVAL.flare.time;
  }

  _startArrival(p) {
    if (!ASTEROID.sizes[p.type]) {
      const safe = Math.max(ASTEROID.safeRadius, this._spawnSafeRadius(p.type));
      this._arrivals.push({ kind: 'flare', pos: this._randomSpawnPos(this.ship.pos, safe), entry: p, t: 0, landed: false });
      return;
    }
    const R = ARRIVAL.rift;
    const rock = this._placeEntry(p, 0, 0);
    const reach = rock.outerRadius;
    const pos = this._randomSpawnPos(this.ship.pos, Math.min(ASTEROID.safeRadius + reach, ARRIVAL.safeMax));
    // Thrown any way but straight at the ship.
    const toShip = Math.atan2(this.ship.pos.y - pos.y, this.ship.pos.x - pos.x);
    let angle;
    do angle = Math.random() * Math.PI * 2;
    while (Math.abs(Math.atan2(Math.sin(angle - toShip), Math.cos(angle - toShip))) < Math.PI / 4);
    const cruise = Math.hypot(rock.vel.x, rock.vel.y);
    this._arrivals.push({
      kind: 'rift', pos, angle, rock, reach, cruise,
      speed:  Math.max(R.emergeSpeed, cruise),
      phase:  'open', t: 0, travel: 0, sealT: 0, sparks: 0, landed: false,
      jag:    Array.from({ length: (R.points + 1) * 2 }, () => ({ j: Math.random() * 2 - 1, ph: Math.random() * Math.PI * 2 })),
    });
    playRiftOpen();
  }

  _updateArrivals(dt) {
    for (const a of this._arrivals) {
      a.t += dt;
      if (a.kind === 'flare') {
        if (a.t >= ARRIVAL.flare.time) {
          this._placeEntry(a.entry, a.pos.x, a.pos.y);
          this._flashes.push({ pos: { x: a.pos.x, y: a.pos.y }, radius: ARRIVAL.flare.flashRadius, age: 0 });
          playWarpIn();
          a.landed = true;
          a.dead = true;
        }
        continue;
      }
      const R = ARRIVAL.rift;
      if (a.phase === 'open') {
        if (a.t >= R.openTime) a.phase = 'emerge';
      } else if (a.phase === 'emerge') {
        a.travel += a.speed * dt;
        a.rock.angle += a.rock.rotVel * dt;
        if (a.travel >= a.reach * 2) {
          const rock = a.rock;
          rock.pos = { x: a.pos.x + Math.cos(a.angle) * (a.travel - a.reach), y: a.pos.y + Math.sin(a.angle) * (a.travel - a.reach) };
          wrap(rock.pos, this.bounds.width, this.bounds.height);
          // Clear of the rift: it turns solid, unless the ship sits where it would land.
          if (this.ship.dead || !circlesOverlap(rock, this.ship, this.bounds)) {
            rock.vel = { x: Math.cos(a.angle) * a.speed, y: Math.sin(a.angle) * a.speed };
            if (a.speed > a.cruise) rock.cruise = a.cruise;
            this.asteroids.push(rock);
            a.landed = true;
            a.phase = 'seal';
          }
        }
      } else {
        a.sealT += dt;
        if (a.sealT >= R.sealTime) a.dead = true;
      }
      if (a.phase !== 'seal') this._spawnRiftSparks(a, dt);
    }
    this._arrivals = this._arrivals.filter(a => !a.dead);
  }

  // Rift geometry right now: half-length and half-width (px), and an alpha.
  _riftShape(a) {
    const R = ARRIVAL.rift;
    const halfLen = a.reach * R.lengthScale / 2;
    const width   = Math.min(a.reach * R.widthScale, R.maxWidth);
    if (a.phase === 'open') {
      const k = Math.min(a.t / R.openTime, 1);
      const grow  = 1 - (1 - k) ** 3;
      const widen = Math.max(0, (k - 0.75) / 0.25);
      return { len: halfLen * grow, w: R.openWidth + (width - R.openWidth) * widen, alpha: 1 };
    }
    if (a.phase === 'emerge') return { len: halfLen, w: width, alpha: 1 };
    const s = Math.min(a.sealT / R.sealTime, 1);
    return { len: halfLen * (1 - s * 0.6), w: width * (1 - s), alpha: 1 - s };
  }

  _spawnRiftSparks(a, dt) {
    const R = ARRIVAL.rift;
    const { len } = this._riftShape(a);
    a.sparks += R.sparkRate * dt;
    while (a.sparks >= 1) {
      a.sparks--;
      const u = (Math.random() * 2 - 1) * len;
      const dir = Math.random() * Math.PI * 2;
      const speed = R.sparkSpeed[0] + Math.random() * (R.sparkSpeed[1] - R.sparkSpeed[0]);
      this._hitParticles.push({
        pos:    { x: a.pos.x - Math.sin(a.angle) * u, y: a.pos.y + Math.cos(a.angle) * u },
        vel:    { x: Math.cos(dir) * speed, y: Math.sin(dir) * speed },
        age:    0,
        maxAge: R.sparkAge[0] + Math.random() * (R.sparkAge[1] - R.sparkAge[0]),
        radius: R.sparkRadius,
        color:  R.color,
      });
    }
  }

  _renderArrivals(ctx) {
    for (const a of this._arrivals) {
      if (a.kind === 'flare') this._renderFlare(ctx, a);
      else this._renderRift(ctx, a);
    }
  }

  _renderRift(ctx, a) {
    const R = ARRIVAL.rift;
    const { len, w, alpha } = this._riftShape(a);
    const n = R.points;
    // Lens-shaped tear across the rock's path (local +x = the way the rock is thrown).
    const edge = (side) => {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const u = -1 + (2 * i) / n;
        const { j, ph } = a.jag[side * (n + 1) + i];
        const flicker = 0.6 + 0.4 * Math.sin(a.t * R.flickerHz + ph);
        const h = (w * Math.sqrt(1 - u * u) + w * R.jag * j * flicker) * (side ? -1 : 1);
        pts.push({ x: h, y: u * len });
      }
      return pts;
    };
    const right = edge(0);
    const left  = edge(1).reverse();
    drawAtWrappedPositions(a.pos, len + a.reach * 2, this.bounds, (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a.angle);
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      [...right, ...left].forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = R.fill;
      ctx.fill();
      ctx.strokeStyle = R.glowColor;
      ctx.lineWidth = R.glowWidth;
      ctx.stroke();
      ctx.strokeStyle = R.color;
      ctx.lineWidth = CANVAS.lineWidth;
      ctx.stroke();
      if (a.phase === 'emerge') {
        // Only the part of the rock that has come through the rift shows.
        const big = a.reach * 4;
        ctx.beginPath();
        ctx.rect(0, -big, big, big * 2);
        ctx.clip();
        ctx.globalAlpha = R.ghostAlpha + (1 - R.ghostAlpha) * Math.min(a.travel / (a.reach * 2), 1);
        ctx.strokeStyle = a.rock.color ?? CANVAS.stroke;
        drawPolygon(ctx, a.rock.shape, { x: a.travel - a.reach, y: 0, angle: a.rock.angle - a.angle });
      }
      ctx.restore();
    });
  }

  _renderFlare(ctx, a) {
    const F = ARRIVAL.flare;
    const k = Math.min(a.t / F.time, 1);
    drawAtWrappedPositions(a.pos, F.radius, this.bounds, (x, y) => {
      ctx.save();
      ctx.strokeStyle = F.color;
      ctx.fillStyle   = F.color;
      ctx.lineWidth   = CANVAS.lineWidth;
      // Rings contract onto the landing point, brighter as it charges.
      for (let i = 0; i < F.rings; i++) {
        const f = (k * 2 + i / F.rings) % 1;
        ctx.globalAlpha = f * (0.3 + 0.7 * k);
        ctx.beginPath();
        ctx.arc(x, y, F.radius * (1 - f), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = k;
      ctx.beginPath();
      ctx.arc(x, y, F.coreRadius * k, 0, Math.PI * 2);
      ctx.fill();
      const g = F.radius * 0.3 * k; // glint
      ctx.beginPath();
      ctx.moveTo(x - g, y); ctx.lineTo(x + g, y);
      ctx.moveTo(x, y - g); ctx.lineTo(x, y + g);
      ctx.stroke();
      ctx.restore();
    });
  }

  _lootOpts(src) {
    return {
      minCoins:     src.minCoins     ?? 0,
      maxCoins:     src.maxCoins     ?? 0,
      minPlatinum:  src.minPlatinum  ?? 0,
      maxPlatinum:  src.maxPlatinum  ?? 0,
      minDilithium: src.minDilithium ?? 0,
      maxDilithium: src.maxDilithium ?? 0,
    };
  }

  // Build a hostile from a spawn entry, add it to its array and return it.
  // Shared by level spawns, timed enemy spawns and beacon waves (BEACON.waveTypes).
  // Builds a hostile into its array and dresses it in the entry's `shield`, if any.
  _spawnHostile(type, x, y, entry) {
    const h = this._buildHostile(type, x, y, entry);
    if (h && entry.owner) h.owner = entry.owner; // bought by a boss (the Officer's contractors)
    if (h) h.shield = Shield.fromSpec(entry.shield, type === 'enemy' ? ENEMY.shieldPreset : SHIELD.defaultPreset);
    return h;
  }

  _buildHostile(type, x, y, entry) {
    const loot = this._lootOpts(entry);
    switch (type) {
      case 'enemy': {
        const e = new Enemy(x, y, {
          speed:        entry.speed        ?? 60,
          shotInterval: entry.shotInterval ?? 1,
          hp:           entry.hp           ?? 1,
          size:         entry.size         ?? undefined,
          ...loot,
        });
        this._enemies.push(e);
        return e;
      }
      case 'stealth': {
        const s = new Stealth(x, y, {
          hp:           entry.hp           ?? STEALTH.hp,
          speed:        entry.speed        ?? 60,
          shotInterval: entry.shotInterval ?? STEALTH.shotInterval,
          ...loot,
        });
        this._stealth.push(s);
        return s;
      }
      case 'drone': {
        const d = new Drone(x, y, {
          hp:       entry.hp       ?? DRONE.hp,
          speed:    entry.speed    ?? DRONE.speed,
          accel:    entry.accel    ?? DRONE.accel,
          turnRate: entry.turnRate ?? DRONE.turnRate,
          ...loot,
        });
        this._drones.push(d);
        return d;
      }
      case 'bomber': {
        const b = new Bomber(x, y, {
          hp:           entry.hp           ?? BOMBER.hp,
          speed:        entry.speed        ?? BOMBER.speed,
          shotInterval: entry.shotInterval ?? BOMBER.shotInterval,
          ...loot,
        });
        this._bombers.push(b);
        return b;
      }
      case 'doppel': {
        // Copies fly the player's profile: they start facing the way the player faces.
        const d = new Doppel(x, y, {
          hp:        entry.hp        ?? (entry.boss ? DOPPEL.boss.hp : DOPPEL.hp),
          boss:      entry.boss      ?? false,
          echoDelay: entry.echoDelay ?? DOPPEL.echoDelay,
          learnTime: entry.learnTime ?? DOPPEL.learnTime,
          angle:     this.ship.angle,
          ...this._lootOpts({ ...DOPPEL, ...entry }),
        });
        if (d.boss) d.title = this._bossTitle(entry);
        this._doppels.push(d);
        return d;
      }
      case 'boss': {
        const b = createBoss(entry.name, x, y, {
          title:        this._bossTitle(entry),
          hp:           entry.hp           ?? BOSS.hp,
          size:         entry.size         ?? BOSS.size,
          speed:        entry.speed        ?? BOSS.speed,
          shotInterval: entry.shotInterval ?? BOSS.shotInterval,
          spawn:        entry, // boss-specific options (e.g. the Wrangler's `herd`)
          ...loot,
        });
        this._bosses.push(b);
        this._bossMessage = { prefix: b.title.toUpperCase(), text: b.arrivalTaunt ?? BOSS.banner.arrivalDefault, timer: BOSS.banner.messageDuration };
        playWarpIn();
        playMusic(this._combatMusic());
        return b;
      }
      default:
        console.warn(`Spawn type '${type}' can't be spawned as a hostile; skipping.`);
        return null;
    }
  }

  // Damage a doppel: hit spark and sound, or the "learned" chirp when an echo wakes up.
  // Damage gate, part 1: a shield, if the target wears one, takes the hit first.
  // Returns true if it did (the caller then leaves the target's hp alone).
  _absorbByShield(target, damage, at) {
    const shield = target.shield;
    if (!shield?.up) return false;
    const d = this._wrappedDelta(target.pos, at);
    const { popped } = shield.absorb(damage, Math.atan2(d.y, d.x));
    if (popped) this._popShieldEffects(target);
    else {
      this._spawnHitParticles(at);
      playShieldHit();
    }
    return true;
  }

  _popShieldEffects(owner) {
    const s = owner.shield;
    const P = SHIELD.pop;
    const r = s.radiusFor(owner);
    for (let i = 0; i < P.count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = P.minSpeed + Math.random() * (P.maxSpeed - P.minSpeed);
      const hue   = s.hues[0] + Math.random() * (s.hues[1] - s.hues[0]);
      this._hitParticles.push({
        pos:    { x: owner.pos.x + Math.cos(angle) * r, y: owner.pos.y + Math.sin(angle) * r },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: P.minAge + Math.random() * (P.maxAge - P.minAge),
        radius: P.radius,
        color:  s.look === 'bubble' ? `hsl(${hue}, 90%, ${s.lightness}%)` : s.color,
      });
    }
    playShieldPop();
  }

  // Everything wearing a shield (popped ones included: they still tick toward respawning).
  _shieldOwners() {
    const owners = [];
    for (const list of [this.asteroids, this._enemies, this._drones, this._stealth, this._bombers, this._doppels]) {
      for (const o of list) if (o.shield) owners.push(o);
    }
    for (const b of this._bosses) {
      if (b.shield) owners.push(b);
      for (const p of b.parts) if (p.shield && !p.dead) owners.push(p);
    }
    return owners;
  }

  // Shield timers, plus the hazards that strip shields: plasma clouds (cloud: 'strip') and
  // mine shockwaves sweeping over them (blast: 'pop').
  _updateShields(dt, owners) {
    for (const o of owners) {
      const s = o.shield;
      s.update(dt);
      if (s.cloud === 'strip' && this._plasmaClouds.some(pc => pc.contains(o.pos, this.bounds))) {
        if (s.up) this._popShieldEffects(o);
        s.pop(); // also holds a popped shield down while it stays inside
      }
      if (s.blast === 'pop' && s.up) {
        for (const sw of this._shockwaves) {
          const d = this._wrappedDelta(sw.pos, o.pos);
          if (Math.abs(Math.hypot(d.x, d.y) - sw.radius) <= MINE.shockwaveKillBand + o.radius) {
            s.pop();
            this._popShieldEffects(o);
            break;
          }
        }
      }
    }
  }

  // Player bullets meet a shield at its rim, before any body pass sees them: absorbed
  // (bullet spent) or deflected (bullet bounces off). Either way the shield takes the damage.
  _bulletsVsShields(owners) {
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const o of owners) {
        const s = o.shield;
        if (!s.up || o.vulnerable === false) continue;
        const r = s.radiusFor(o);
        if (!circlesOverlap(b, { pos: o.pos, radius: r }, this.bounds)) continue;
        const d = this._wrappedDelta(o.pos, b.pos);
        const len = Math.hypot(d.x, d.y) || 1;
        const nx = d.x / len, ny = d.y / len;
        if (s.bullets === 'deflect') {
          const dot = b.vel.x * nx + b.vel.y * ny;
          if (dot >= 0) continue; // already heading out (bounced last frame)
          this._absorbByShield(o, b.damage, b.pos);
          b.vel.x -= 2 * dot * nx;
          b.vel.y -= 2 * dot * ny;
          b.pos.x = o.pos.x + nx * (r + b.radius + 1);
          b.pos.y = o.pos.y + ny * (r + b.radius + 1);
          wrap(b.pos, this.bounds.width, this.bounds.height);
        } else {
          b.dead = true;
          this._absorbByShield(o, b.damage, b.pos);
        }
        break;
      }
    }
  }

  // onRam: 'bounce' shields push the ship back off the bubble instead of letting it reach
  // the body, at a cost of SHIELD.ram.damage shield hp. Harmless, so it ignores invulnerability.
  _shipVsShields(owners) {
    if (this.ship.dead) return;
    const R = SHIELD.ram;
    for (const o of owners) {
      const s = o.shield;
      if (!s.up || s.onRam !== 'bounce' || s.ramCooldown > 0 || o.materialising) continue;
      const r = s.radiusFor(o);
      if (!circlesOverlap(this.ship, { pos: o.pos, radius: r }, this.bounds)) continue;
      const d = this._wrappedDelta(o.pos, this.ship.pos);
      const len = Math.hypot(d.x, d.y);
      const nx = len ? d.x / len : 1, ny = len ? d.y / len : 0;
      const v = this.ship.vel, ov = o.vel ?? { x: 0, y: 0 };
      const inbound = (v.x - ov.x) * nx + (v.y - ov.y) * ny;
      if (inbound < 0) {
        v.x -= (1 + R.restitution) * inbound * nx;
        v.y -= (1 + R.restitution) * inbound * ny;
      }
      const outward = (v.x - ov.x) * nx + (v.y - ov.y) * ny;
      if (outward < R.minSpeed) {
        v.x += (R.minSpeed - outward) * nx;
        v.y += (R.minSpeed - outward) * ny;
      }
      this.ship.pos.x = o.pos.x + nx * (r + this.ship.radius + 1);
      this.ship.pos.y = o.pos.y + ny * (r + this.ship.radius + 1);
      wrap(this.ship.pos, this.bounds.width, this.bounds.height);
      s.ramCooldown = R.cooldown;
      playShieldBounce();
      this._absorbByShield(o, R.damage, this.ship.pos);
    }
  }

  _drawShields(ctx, owners) {
    for (const o of owners) o.shield.draw(ctx, o, this.bounds, o.visibility ?? 1);
  }

  // Damage gate for hostiles with plain hp: shield first, then hp, with a hit flash and
  // sparks if it survives. Removing the dead (hp <= 0) is left to each type's own pass.
  _damage(target, damage, at, hitFlashDuration) {
    if (this._absorbByShield(target, damage, at)) return;
    target.hp -= damage;
    if (target.hp > 0) {
      target.hitFlash = hitFlashDuration;
      this._spawnHitParticles(at);
      playHit();
    }
  }

  _hitDoppel(d, damage, at) {
    if (this._absorbByShield(d, damage, at)) return;
    const { dead, learned } = d.hit(damage);
    if (dead) return;
    this._spawnHitParticles(at);
    if (learned) playDoppelLearn();
    else playHit();
  }

  // --- Boss arena: bigger world + camera pull-back ------------------------------

  // Grow the world to ARENA.scale × the canvas and move everything in it to the middle,
  // so at zoom 1 the camera shows exactly what was on screen; the zoom then eases out.
  _expandArena() {
    const w  = Math.round(CANVAS.width  * ARENA.scale);
    const h  = Math.round(CANVAS.height * ARENA.scale);
    const dx = (w - this.bounds.width)  / 2;
    const dy = (h - this.bounds.height) / 2;
    const moved = new Set(); // a pos object shared by two lists moves once
    const shift = (o) => {
      const p = o?.pos;
      if (!p || typeof p.x !== 'number' || moved.has(p)) return;
      moved.add(p);
      p.x += dx;
      p.y += dy;
    };
    shift(this.ship);
    shift(this._exitWormhole);
    for (const v of Object.values(this)) if (Array.isArray(v)) v.forEach(shift);
    this.bounds = { width: w, height: h };
    this._arena = { t: 0 };
    playArenaExpand(ARENA.zoomDuration);
  }

  // World → screen camera: { zoom, cx, cy } (world point at screen centre), or null at 1:1.
  _camera() {
    if (!this._arena) return null;
    const ease = (t) => t * t * (3 - 2 * t);
    const p    = ease(Math.min(this._arena.t / ARENA.zoomDuration, 1));
    // Grow the visible width linearly, so the pull-back reads as steady.
    const zoom = 1 / (1 + (ARENA.scale - 1) * p);
    const cx   = this.bounds.width / 2;
    const cy   = this.bounds.height / 2;
    if (this._state === 'exiting' && ARENA.exitZoomIn && this._exitWormhole) {
      // Back in on the wormhole as the ship is pulled through.
      const q = ease(Math.min(this._exitTimer / WORMHOLE.exitDuration, 1));
      const { x, y } = this._exitWormhole.pos;
      return { zoom: zoom + (1 - zoom) * q, cx: cx + (x - cx) * q, cy: cy + (y - cy) * q };
    }
    return { zoom, cx, cy };
  }

  // Apply the camera to ctx (callers save/restore around the world pass).
  _applyCamera(ctx) {
    const cam = this._camera();
    if (!cam || cam.zoom === 1 && cam.cx === CANVAS.width / 2 && cam.cy === CANVAS.height / 2) return;
    ctx.translate(CANVAS.width / 2, CANVAS.height / 2);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.cx, -cam.cy);
  }

  // The starfield follows ARENA.starParallax of the camera zoom, so the pull-back reads.
  _starZoom() {
    const cam = this._camera();
    return cam ? 1 - (1 - cam.zoom) * ARENA.starParallax : 1;
  }

  // Screen shake: the arena pull-back (a rumble that builds with it, then a jolt as it
  // lands) plus rock-break shake (JUICE.shake). Both are seeded by clocks that only run
  // in update, so they freeze while paused.
  _applyShake(ctx) {
    let ox = 0;
    let oy = 0;
    if (this._arena) {
      const S = ARENA.shake;
      const t = this._arena.t;
      const D = ARENA.zoomDuration;
      const amp = t < D
        ? S.rumble * (t / D) ** 2
        : S.impact * Math.max(0, 1 - (t - D) / S.impactTime) ** 2;
      if (amp > 0) {
        ox += amp * (Math.sin(t * 97.3) + Math.sin(t * 41.9)) / 2;
        oy += amp * (Math.sin(t * 83.1 + 1.7) + Math.sin(t * 57.7 + 0.4)) / 2;
      }
    }
    if (this._shake > 0) {
      const t = this._shakeT;
      ox += this._shake * (Math.sin(t * 89.1) + Math.sin(t * 61.3 + 0.9)) / 2;
      oy += this._shake * (Math.sin(t * 79.7 + 2.3) + Math.sin(t * 47.9 + 1.1)) / 2;
    }
    if (ox || oy) ctx.translate(ox, oy);
  }

  // Adds rock-break screen shake, capped at JUICE.shake.max.
  _addShake(px) {
    this._shake = Math.min(JUICE.shake.max, this._shake + px);
  }

  // The shot's pitch: a little random jitter, more of it the faster the gun fires, so
  // held fire doesn't drone on one note.
  _firePitch(cooldown) {
    const F = JUICE.fire;
    const k = Math.max(0, Math.min(1, (F.slowCooldown - cooldown) / (F.slowCooldown - F.fastCooldown)));
    const jitter = F.minJitter + (F.maxJitter - F.minJitter) * k;
    return 1 + (Math.random() * 2 - 1) * jitter;
  }

  // A pickup chime that climbs JUICE.coinChain.step semitones per pickup while they
  // keep coming within the chain window.
  _collectChime() {
    const C = JUICE.coinChain;
    this._coinChain = this._coinChainTimer > 0 ? Math.min(C.maxSteps, this._coinChain + 1) : 0;
    this._coinChainTimer = C.window;
    playCoinCollect(Math.pow(2, (this._coinChain * C.step) / 12));
  }

  // --- Bosses (shared framework; see src/entities/boss.js) ---------------------

  // Display name: the entry's `title`, else the roster's, else the level title
  // after "Level N: " (e.g. "The Wrangler").
  _bossTitle(entry) {
    const levelTitle = getLevel(this._level)?.title?.replace(/^Level \d+:\s*/, '');
    return entry.title ?? BOSS.roster[entry.name]?.title ?? levelTitle ?? 'Boss';
  }

  // Music while hostiles are up: the live boss's track (its phase may have changed
  // it), or 'enemy' when there's no boss or its track isn't written yet.
  _combatMusic() {
    const track = this._bosses.find(b => !b.dying)?.music;
    return track && hasTrack(track) ? track : 'enemy';
  }

  // Damage gate for a boss body: shield first, then armour (a protecting part
  // still standing: the bullet clinks off), then hp and phases.
  _hitBoss(boss, damage, at) {
    if (this._absorbByShield(boss, damage, at)) return;
    const { dead, blocked } = boss.hit(damage, { at });
    if (dead) return; // the death sequence takes it from here
    this._spawnHitParticles(at);
    if (blocked) playShieldHit();
    else playHit();
  }

  _hitBossPart(boss, part, damage, at) {
    if (this._absorbByShield(part, damage, at)) return;
    const { destroyed } = boss.hitPart(part, damage);
    if (!destroyed) { this._spawnHitParticles(at); playHit(); }
  }

  // What the boss's update and hits queued: taunts, phase stings, part and death blasts.
  _onBossEvent(boss, ev) {
    const banner = (text) => {
      if (text) this._bossMessage = { prefix: boss.title.toUpperCase(), text, timer: BOSS.banner.messageDuration };
    };
    switch (ev.type) {
      case 'phase':
        banner(ev.taunt);
        playBossPhase();
        playMusic(this._combatMusic());
        break;
      case 'partDestroyed':
        this._explodeHostile(ev.part, { segments: ev.part.outline(), color: ev.part.color });
        break;
      case 'dying':
        banner(ev.taunt);
        if (boss.shield?.up) this._popShieldEffects(boss);
        boss.shield = null;
        playEnemyExplosion(2);
        break;
      case 'blast':
        this._explodeHostile({ pos: ev.at, radius: ev.radius, vel: boss.vel }, { sound: false });
        playBang('large');
        break;
      case 'taunt':
        banner(ev.text);
        break;
      case 'sfx':
        BOSS_SOUNDS[ev.name]?.(...(ev.args ?? []));
        break;
      case 'spawnAsteroid':
        this.asteroids.push(ev.rock);
        // warp: it arrives with a flash ring (e.g. the Wrangler's herd).
        if (ev.warp) this._flashes.push({ pos: { x: ev.rock.pos.x, y: ev.rock.pos.y }, radius: ev.rock.radius * EXPLOSION.flashRadius, age: 0 });
        break;
      case 'crumbleAsteroids': {
        // quiet: swallowed whole (the Hollow), so no splinters and no sound.
        const gone = new Set(ev.rocks);
        if (!ev.quiet) for (const a of this.asteroids) if (gone.has(a)) this._spawnSplinterParticles(a.pos);
        this.asteroids = this.asteroids.filter(a => !gone.has(a));
        if (gone.size && !ev.quiet) playRockVent();
        break;
      }
      case 'spawnHostile':
        this._spawnHostile(ev.kind, ev.at.x, ev.at.y, ev.entry ?? {});
        break;
      case 'warpHostile':
        // Warped in after the flare, like a delayed level spawn (the Officer's contractors).
        this._arrivals.push({ kind: 'flare', pos: { ...ev.at }, entry: { ...ev.entry, type: ev.kind }, t: 0, landed: false });
        break;
      case 'drain': {
        // A takeover beam takes § from the bank. What the bank doesn't hold becomes
        // debt: the bank goes negative, and coins collected later pay it off.
        const paid = Math.max(0, Math.min(ev.amount, this._score));
        const debt = ev.amount - paid;
        this._score -= ev.amount;
        boss.deposit?.(paid, debt);
        if (debt > 0) playDebtTick();
        else if (paid > 0) playCoinDrain();
        break;
      }
      case 'shed':
        this._spawnPlatinumParticles(ev.at);
        break;
      case 'sparks':
        this._spawnBossSparks(ev);
        break;
      case 'loot':
        this._spawnResources(ev.at, ev.loot);
        break;
      case 'removeBlackhole':
        // Crushed into a dying boss's core (the Tug): gone with a flash.
        this._blackholes = this._blackholes.filter(bh => bh !== ev.hole);
        this._flashes.push({ pos: { x: ev.hole.pos.x, y: ev.hole.pos.y }, radius: BLACKHOLE.glowRadius, age: 0 });
        break;
    }
  }

  // The boss the HP bar follows: a framework boss, else the doppel Original.
  _bossBarTarget() {
    return this._bosses[0] ?? this._doppels.find(d => d.boss) ?? null;
  }

  // HP bar: fades in and fills on arrival, a white chip trails each loss, fades out
  // after the boss is gone.
  _updateBossBar(dt) {
    const B = BOSS.bar;
    const t = this._bossBarTarget();
    if (t) {
      if (this._bossBar?.target !== t) {
        this._bossBar = { target: t, alpha: 0, fill: 0, frac: 1, chip: 1, chipHold: 0 };
      }
      const bar = this._bossBar;
      bar.title  = (t.title ?? 'Boss').toUpperCase();
      bar.color  = t.bossColor ?? BOSS.color;
      bar.marks  = t.phaseMarks ?? [];
      bar.shield = t.shield ? { frac: t.shield.hp / t.shield.max, up: t.shield.up } : null;
      bar.alpha  = Math.min(1, bar.alpha + dt / B.fade);
      bar.fill   = Math.min(1, bar.fill + dt / B.fillInDuration);
      const frac = Math.max(0, t.hp) / t.maxHp;
      if (frac < bar.frac) bar.chipHold = B.chipDelay;
      bar.frac = frac;
    } else if (this._bossBar) {
      const bar = this._bossBar;
      bar.frac = 0;
      bar.alpha -= dt / B.fade;
      if (bar.alpha <= 0) { this._bossBar = null; return; }
    } else {
      return;
    }
    const bar = this._bossBar;
    if (bar.chipHold > 0) bar.chipHold = Math.max(0, bar.chipHold - dt);
    else bar.chip = Math.max(bar.frac, bar.chip - B.chipRate * dt);
  }

  _renderBossBar(ctx) {
    const bar = this._bossBar;
    if (!bar) return;
    const B = BOSS.bar;
    const x = (CANVAS.width - B.width) / 2;
    const y = B.barY;
    const shown = Math.min(bar.frac, bar.fill); // fills up on arrival
    ctx.save();
    ctx.globalAlpha = Math.max(0, bar.alpha);
    ctx.font = B.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = bar.color;
    ctx.fillText(bar.title, CANVAS.width / 2, B.nameY);
    ctx.fillStyle = B.backColor;
    ctx.fillRect(x, y, B.width, B.height);
    if (bar.chip > shown) {
      ctx.fillStyle = B.chipColor;
      ctx.fillRect(x + B.width * shown, y, B.width * (Math.min(bar.chip, bar.fill) - shown), B.height);
    }
    ctx.fillStyle = bar.color;
    ctx.fillRect(x, y, B.width * shown, B.height);
    if (bar.shield?.up) {
      ctx.fillStyle = B.shieldColor;
      ctx.fillRect(x, y - B.shieldHeight - 1, B.width * bar.shield.frac, B.shieldHeight);
    }
    ctx.strokeStyle = B.tickColor;
    ctx.lineWidth = 1;
    // Phase thresholds: a debugging aid, shown only in dev mode (F2).
    for (const m of this._devMode ? bar.marks : []) {
      const tx = Math.round(x + B.width * m) + 0.5;
      ctx.beginPath();
      ctx.moveTo(tx, y - B.tickHeight);
      ctx.lineTo(tx, y + B.height + B.tickHeight);
      ctx.stroke();
    }
    ctx.restore();
  }

  // F2 + Shift+K: knock BOSS.devDamage of max hp off the boss (ignores shields and armour).
  _devDamageBoss() {
    const t = this._bossBarTarget();
    if (!t) return;
    const dmg = Math.max(1, Math.ceil(t.maxHp * BOSS.devDamage));
    t.hit(dmg, { force: true }); // Doppel.hit ignores the options
  }

  _hostileAlive(h) {
    return this._enemies.includes(h) || this._drones.includes(h) ||
           this._stealth.includes(h) || this._bombers.includes(h) ||
           this._doppels.includes(h) || this._bosses.includes(h);
  }

  // Live hostiles of every kind: drives the 'enemy' / 'playing' music switch.
  _hostileCount() {
    return this._enemies.length + this._drones.length + this._stealth.length +
           this._bombers.length + this._doppels.length + this._bosses.length;
  }

  // Landing points for a beacon's wave: evenly spaced on a ring around it,
  // nudged round the ring when a point would land on top of the ship.
  _beaconMarkers(b) {
    const n = b.wave.reduce((sum, e) => sum + (e.count ?? 1), 0);
    const markers = [];
    const base = Math.random() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      let angle = base + (i / n) * Math.PI * 2;
      let p;
      for (let tries = 0; tries < 16; tries++) {
        p = {
          x: b.pos.x + Math.cos(angle) * BEACON.waveRadius,
          y: b.pos.y + Math.sin(angle) * BEACON.waveRadius,
        };
        wrap(p, this.bounds.width, this.bounds.height);
        const d = this._wrappedDelta(this.ship.pos, p);
        if (Math.hypot(d.x, d.y) >= BEACON.waveMinShipDist) break;
        angle += 0.4;
      }
      markers.push(p);
    }
    return markers;
  }

  // Beacons: hail while the ship is in range → telegraph → wave lands → jackpot
  // drains until the wave is cleared, then pays out at the beacon.
  _updateBeacons(dt) {
    for (const b of this._beacons) {
      if (b.state === 'idle') {
        let inRange = false;
        if (!this.ship.dead) {
          const d = this._wrappedDelta(this.ship.pos, b.pos);
          inRange = Math.hypot(d.x, d.y) < b.triggerRadius;
        }
        const r = b.tickHail(dt, inRange);
        if (r === 'ping') playBeaconPing(b.progress);
        if (r === 'sprung') { b.spring(this._beaconMarkers(b)); playBeaconSpring(); }
      } else if (b.state === 'springing') {
        b.springTimer -= dt;
        if (b.springTimer <= 0) {
          const hadEnemies = this._hostileCount() > 0;
          let k = 0;
          for (const entry of b.wave) {
            for (let i = 0; i < (entry.count ?? 1); i++) {
              const m = b.markers[k++];
              const h = this._spawnHostile(entry.type, m.x, m.y, entry);
              if (h) b.members.push(h);
            }
          }
          b.markers = [];
          b.state = 'ambush';
          playWarpIn();
          if (!hadEnemies && b.members.length > 0) playMusic(this._combatMusic());
        }
      } else if (b.state === 'ambush') {
        b.members = b.members.filter(h => this._hostileAlive(h));
        if (b.members.length === 0) {
          this._spawnResources(b.pos, b.jackpotLoot());
          playBeaconJackpot();
          b.state = 'done';
        }
      }
    }
    this._beacons = this._beacons.filter(b => b.state !== 'done');
  }

  // Hostile death explosion: a fiery particle burst (like the ship's), a white
  // flash ring, optional hull debris from `segments` (offset pairs from h.pos,
  // e.g. h.outline()) in `color`, and a boom. Scales with h.radius (see EXPLOSION).
  _explodeHostile(h, { segments = null, color = CANVAS.stroke, sound = true } = {}) {
    const E = EXPLOSION;
    const scale = Math.max(E.minScale, Math.min(E.maxScale, h.radius / E.sizeRef));
    const vel = h.vel ?? { x: 0, y: 0 };
    const speedK = Math.sqrt(scale);
    const count = Math.round(E.particleCount * scale);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (E.particleMinSpeed + Math.random() * (E.particleMaxSpeed - E.particleMinSpeed)) * speedK;
      this._hitParticles.push({
        pos:    { x: h.pos.x, y: h.pos.y },
        vel:    { x: vel.x * 0.5 + Math.cos(angle) * speed, y: vel.y * 0.5 + Math.sin(angle) * speed },
        age:    0,
        maxAge: E.particleMinAge + Math.random() * (E.particleMaxAge - E.particleMinAge),
        radius: E.particleMinRadius + Math.random() * (E.particleMaxRadius - E.particleMinRadius),
        color:  E.colors[Math.floor(Math.random() * E.colors.length)],
      });
    }
    this._flashes.push({ pos: { x: h.pos.x, y: h.pos.y }, radius: h.radius * E.flashRadius, age: 0 });
    for (const [a, b] of segments ?? []) {
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2;
      const out = Math.atan2(cy, cx) + (Math.random() - 0.5);
      const speed = E.debrisMinSpeed + Math.random() * (E.debrisMaxSpeed - E.debrisMinSpeed);
      this._debris.push({
        pos:    { x: h.pos.x + cx, y: h.pos.y + cy },
        vel:    { x: vel.x * 0.5 + Math.cos(out) * speed, y: vel.y * 0.5 + Math.sin(out) * speed },
        a:      { x: a.x - cx, y: a.y - cy },
        b:      { x: b.x - cx, y: b.y - cy },
        angle:  0,
        rotVel: (Math.random() - 0.5) * 2 * E.debrisRotSpeed,
        age:    0,
        color,
      });
    }
    if (sound) playEnemyExplosion(scale);
  }

  splitAsteroid(asteroid) {
    playBang(asteroid.bangSize);
    this._addShake(JUICE.shake.rock[asteroid.bangSize] ?? 0);
    this._hitStop = Math.max(this._hitStop, JUICE.hitStop.sizes[asteroid.bangSize] ?? 0);
    this._spawnRockDust(asteroid);
    this.asteroids = this.asteroids.filter((a) => a !== asteroid);
    if (asteroid.childType && asteroid.childCount > 0) {
      for (let i = 0; i < asteroid.childCount; i++) {
        this.asteroids.push(new Asteroid(asteroid.pos.x, asteroid.pos.y, asteroid.childType));
      }
    } else {
      this._spawnRockShatter(asteroid);
      this._spawnResources(asteroid.pos, asteroid);
    }
  }

  // Every rock break: a dust puff from across the rock's body, in its colours.
  _spawnRockDust(a) {
    const R = ROCK_BREAK;
    const colors = a.color ? [a.color, a.color, R.dustColors[1]] : R.dustColors;
    const count = Math.round(a.radius * R.dustPerRadius);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * a.radius * 0.8;
      const speed = R.dustMinSpeed + Math.random() * (R.dustMaxSpeed - R.dustMinSpeed);
      this._splinterParticles.push({
        pos:    { x: a.pos.x + Math.cos(angle) * r, y: a.pos.y + Math.sin(angle) * r },
        vel:    { x: a.vel.x * R.carry + Math.cos(angle) * speed, y: a.vel.y * R.carry + Math.sin(angle) * speed },
        age:    0,
        maxAge: R.dustMinAge + Math.random() * (R.dustMaxAge - R.dustMinAge),
        radius: R.dustMinRadius + Math.random() * (R.dustMaxRadius - R.dustMinRadius),
        color:  colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }

  // A final break (no children): bright sparks, and the outline shatters into spinning shards.
  _spawnRockShatter(a) {
    const R = ROCK_BREAK;
    const sparks = Math.max(4, Math.round(R.sparkCount * Math.min(1, a.radius / R.sparkRefRadius)));
    for (let i = 0; i < sparks; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = R.sparkMinSpeed + Math.random() * (R.sparkMaxSpeed - R.sparkMinSpeed);
      this._hitParticles.push({
        pos:    { x: a.pos.x, y: a.pos.y },
        vel:    { x: a.vel.x * R.carry + Math.cos(angle) * speed, y: a.vel.y * R.carry + Math.sin(angle) * speed },
        age:    0,
        maxAge: R.sparkMinAge + Math.random() * (R.sparkMaxAge - R.sparkMinAge),
        radius: R.sparkMinRadius + Math.random() * (R.sparkMaxRadius - R.sparkMinRadius),
        color:  R.sparkColors[Math.floor(Math.random() * R.sparkColors.length)],
      });
    }
    const cos = Math.cos(a.angle);
    const sin = Math.sin(a.angle);
    const pts = a.shape.map(p => ({ x: p.x * cos - p.y * sin, y: p.x * sin + p.y * cos }));
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % pts.length];
      const cx = (p.x + q.x) / 2;
      const cy = (p.y + q.y) / 2;
      const out = Math.atan2(cy, cx) + (Math.random() - 0.5) * 0.6;
      const speed = R.shardMinSpeed + Math.random() * (R.shardMaxSpeed - R.shardMinSpeed);
      this._debris.push({
        pos:    { x: a.pos.x + cx, y: a.pos.y + cy },
        vel:    { x: a.vel.x * R.carry + Math.cos(out) * speed, y: a.vel.y * R.carry + Math.sin(out) * speed },
        a:      { x: p.x - cx, y: p.y - cy },
        b:      { x: q.x - cx, y: q.y - cy },
        angle:  0,
        rotVel: (Math.random() - 0.5) * 2 * R.shardRotSpeed,
        age:    0,
        maxAge: R.shardMaxAge * (0.7 + Math.random() * 0.3),
        color:  a.color ?? CANVAS.stroke,
      });
    }
  }

  _spawnCoins(pos, count = null) {
    count = count ?? (COIN.minCount + Math.floor(Math.random() * (COIN.maxCount - COIN.minCount + 1)));
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = COIN.minSpeed + Math.random() * (COIN.maxSpeed - COIN.minSpeed);
      this._coins.push({
        pos:      { x: pos.x, y: pos.y },
        vel:      { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        rotAngle: Math.random() * Math.PI * 2,
        rotVel:   COIN.rotSpeed * (Math.random() < 0.5 ? 1 : -1),
        age:      0,
        radius:   COIN.radius,
      });
    }
  }

  _spawnCoinParticles(pos) {
    for (let i = 0; i < COIN.sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = COIN.sparkMinSpeed + Math.random() * (COIN.sparkMaxSpeed - COIN.sparkMinSpeed);
      this._coinParticles.push({
        pos:    { x: pos.x, y: pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: COIN.sparkMinAge + Math.random() * (COIN.sparkMaxAge - COIN.sparkMinAge),
        radius: 1 + Math.random() * 1.5,
        color:  COIN.color,
      });
    }
  }

  _spawnResources(pos, cfg) {
    const coins = (cfg.minCoins ?? 0) + Math.floor(Math.random() * ((cfg.maxCoins ?? 0) - (cfg.minCoins ?? 0) + 1));
    if (coins > 0) this._spawnCoins(pos, coins);
    const plat = (cfg.minPlatinum ?? 0) + Math.floor(Math.random() * ((cfg.maxPlatinum ?? 0) - (cfg.minPlatinum ?? 0) + 1));
    if (plat > 0) this._spawnPlatinum(pos, plat);
    const dil = (cfg.minDilithium ?? 0) + Math.floor(Math.random() * ((cfg.maxDilithium ?? 0) - (cfg.minDilithium ?? 0) + 1));
    if (dil > 0) this._spawnDilithium(pos, dil);
  }

  _spawnPlatinum(pos, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = PLATINUM.minSpeed + Math.random() * (PLATINUM.maxSpeed - PLATINUM.minSpeed);
      this._platinum.push({
        pos:      { x: pos.x, y: pos.y },
        vel:      { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        rotAngle: Math.random() * Math.PI * 2,
        rotVel:   PLATINUM.rotSpeed * (Math.random() < 0.5 ? 1 : -1),
        age:      0,
        radius:   PLATINUM.radius,
      });
    }
  }

  _spawnDilithium(pos, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = DILITHIUM.minSpeed + Math.random() * (DILITHIUM.maxSpeed - DILITHIUM.minSpeed);
      this._dilithium.push({
        pos:      { x: pos.x, y: pos.y },
        vel:      { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        rotAngle: Math.random() * Math.PI * 2,
        rotVel:   DILITHIUM.rotSpeed * (Math.random() < 0.5 ? 1 : -1),
        age:      0,
        radius:   DILITHIUM.radius,
      });
    }
  }

  _spawnPlatinumParticles(pos) {
    for (let i = 0; i < PLATINUM.sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = PLATINUM.sparkMinSpeed + Math.random() * (PLATINUM.sparkMaxSpeed - PLATINUM.sparkMinSpeed);
      this._platinumParticles.push({
        pos:    { x: pos.x, y: pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: PLATINUM.sparkMinAge + Math.random() * (PLATINUM.sparkMaxAge - PLATINUM.sparkMinAge),
        radius: 1 + Math.random() * 1.5,
        color:  PLATINUM.color,
      });
    }
  }

  _spawnDroneParticles(pos) {
    for (let i = 0; i < DRONE.sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = DRONE.sparkMinSpeed + Math.random() * (DRONE.sparkMaxSpeed - DRONE.sparkMinSpeed);
      this._hitParticles.push({
        pos:    { x: pos.x, y: pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: DRONE.sparkMinAge + Math.random() * (DRONE.sparkMaxAge - DRONE.sparkMinAge),
        radius: DRONE.sparkMinRadius + Math.random() * (DRONE.sparkMaxRadius - DRONE.sparkMinRadius),
        color:  DRONE.sparkColor,
      });
    }
  }

  _spawnStealthFragments(s) {
    const r   = s.radius;
    const cos = Math.cos(s.angle);
    const sin = Math.sin(s.angle);
    const rot = (x, y) => ({ x: cos * x - sin * y, y: sin * x + cos * y });

    // Elongated diamond vertices in world-offset space (matching draw shape).
    const verts = [
      rot( r * 1.4,  0),
      rot( 0,        r * 0.55),
      rot(-r * 0.9,  0),
      rot( 0,       -r * 0.55),
    ];

    for (let i = 0; i < 4; i++) {
      const a   = verts[i];
      const b   = verts[(i + 1) % 4];
      const mx  = (a.x + b.x) / 2;
      const my  = (a.y + b.y) / 2;
      const md  = Math.hypot(mx, my);
      const outDir = md > 0 ? Math.atan2(my, mx) : i * Math.PI / 2;
      const speed  = STEALTH.fragMinSpeed + Math.random() * (STEALTH.fragMaxSpeed - STEALTH.fragMinSpeed);
      this._stealthFragments.push({
        points: [{ x: a.x - mx, y: a.y - my }, { x: b.x - mx, y: b.y - my }],
        pos:    { x: s.pos.x + mx, y: s.pos.y + my },
        vel:    { x: s.vel.x + Math.cos(outDir) * speed, y: s.vel.y + Math.sin(outDir) * speed },
        angle:  0,
        rotVel: (Math.random() - 0.5) * 2 * STEALTH.fragRotSpeed,
        age:    0,
      });
    }

    // A few purple sparks to punctuate the break-up.
    for (let i = 0; i < STEALTH.sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = STEALTH.sparkMinSpeed + Math.random() * (STEALTH.sparkMaxSpeed - STEALTH.sparkMinSpeed);
      this._hitParticles.push({
        pos:    { x: s.pos.x, y: s.pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: STEALTH.sparkMinAge + Math.random() * (STEALTH.sparkMaxAge - STEALTH.sparkMinAge),
        radius: 1.5 + Math.random() * 2,
        color:  STEALTH.sparkColor,
      });
    }
  }

  _spawnMissileParticles(pos) {
    for (let i = 0; i < BOMBER.missile.sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = BOMBER.missile.sparkMinSpeed + Math.random() * (BOMBER.missile.sparkMaxSpeed - BOMBER.missile.sparkMinSpeed);
      this._hitParticles.push({
        pos:    { x: pos.x, y: pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: BOMBER.missile.sparkMinAge + Math.random() * (BOMBER.missile.sparkMaxAge - BOMBER.missile.sparkMinAge),
        radius: 1 + Math.random() * 1.5,
        color:  BOMBER.missile.sparkColor,
      });
    }
  }

  _spawnBomberFragments(bm) {
    const r   = bm.radius;
    const cos = Math.cos(bm.angle);
    const sin = Math.sin(bm.angle);
    const rot = (x, y) => ({ x: cos * x - sin * y, y: sin * x + cos * y });

    const localVerts = [
      [r,         0        ],
      [0,         r        ],
      [-r * 0.5,  r * 0.6  ],
      [-r * 0.7,  0        ],
      [-r * 0.5, -r * 0.6  ],
      [0,        -r        ],
    ];
    const verts = localVerts.map(([x, y]) => rot(x, y));

    for (let i = 0; i < 6; i++) {
      const a  = verts[i];
      const b  = verts[(i + 1) % 6];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const md = Math.hypot(mx, my);
      const outDir = md > 0 ? Math.atan2(my, mx) : i * Math.PI / 3;
      const speed  = BOMBER.fragMinSpeed + Math.random() * (BOMBER.fragMaxSpeed - BOMBER.fragMinSpeed);
      this._bomberFragments.push({
        points: [{ x: a.x - mx, y: a.y - my }, { x: b.x - mx, y: b.y - my }],
        pos:    { x: bm.pos.x + mx, y: bm.pos.y + my },
        vel:    { x: bm.vel.x + Math.cos(outDir) * speed, y: bm.vel.y + Math.sin(outDir) * speed },
        angle:  0,
        rotVel: (Math.random() - 0.5) * 2 * BOMBER.fragRotSpeed,
        age:    0,
      });
    }

    for (let i = 0; i < BOMBER.sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = BOMBER.sparkMinSpeed + Math.random() * (BOMBER.sparkMaxSpeed - BOMBER.sparkMinSpeed);
      this._hitParticles.push({
        pos:    { x: bm.pos.x, y: bm.pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: BOMBER.sparkMinAge + Math.random() * (BOMBER.sparkMaxAge - BOMBER.sparkMinAge),
        radius: 2 + Math.random() * 3,
        color:  BOMBER.sparkColors[Math.floor(Math.random() * BOMBER.sparkColors.length)],
      });
    }
  }

  // A boss's { type: 'sparks', at, count, angle?, spread?, color? } event: sparks fanned
  // across `spread` rad around `angle` (all round when no angle is given).
  _spawnBossSparks({ at, count, angle = 0, spread = Math.PI * 2, color }) {
    const S = BOSS.sparks;
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const speed = S.minSpeed + Math.random() * (S.maxSpeed - S.minSpeed);
      this._hitParticles.push({
        pos:    { x: at.x, y: at.y },
        vel:    { x: Math.cos(a) * speed, y: Math.sin(a) * speed },
        age:    0,
        maxAge: S.minAge + Math.random() * (S.maxAge - S.minAge),
        radius: S.minRadius + Math.random() * (S.maxRadius - S.minRadius),
        color:  color ?? S.color,
      });
    }
  }

  _spawnHitParticles(pos) {
    for (let i = 0; i < HIT_SPARK.count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = HIT_SPARK.minSpeed + Math.random() * (HIT_SPARK.maxSpeed - HIT_SPARK.minSpeed);
      this._hitParticles.push({
        pos:    { x: pos.x, y: pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: HIT_SPARK.minAge + Math.random() * (HIT_SPARK.maxAge - HIT_SPARK.minAge),
        radius: HIT_SPARK.minRadius + Math.random() * (HIT_SPARK.maxRadius - HIT_SPARK.minRadius),
        color:  HIT_SPARK.color,
      });
    }
  }

  _spawnCivilianExplosion(pos) {
    for (let i = 0; i < CIVILIAN.sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = CIVILIAN.sparkMinSpeed + Math.random() * (CIVILIAN.sparkMaxSpeed - CIVILIAN.sparkMinSpeed);
      this._hitParticles.push({
        pos:    { x: pos.x, y: pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: CIVILIAN.sparkMinAge + Math.random() * (CIVILIAN.sparkMaxAge - CIVILIAN.sparkMinAge),
        radius: 1.5 + Math.random() * 2,
        color:  CIVILIAN.sparkColor,
      });
    }
  }

  _spawnSplinterParticles(pos) {
    for (let i = 0; i < CARGO.splinterCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = CARGO.splinterMinSpeed + Math.random() * (CARGO.splinterMaxSpeed - CARGO.splinterMinSpeed);
      this._splinterParticles.push({
        pos:    { x: pos.x, y: pos.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: CARGO.splinterMinAge + Math.random() * (CARGO.splinterMaxAge - CARGO.splinterMinAge),
        radius: 1 + Math.random() * 2,
        color:  CARGO.splinterColors[Math.floor(Math.random() * CARGO.splinterColors.length)],
      });
    }
  }

  // Shortest toroidal offset from a to b.
  _wrappedDelta(a, b) {
    let x = b.x - a.x;
    let y = b.y - a.y;
    if (x >  this.bounds.width  / 2) x -= this.bounds.width;
    if (x < -this.bounds.width  / 2) x += this.bounds.width;
    if (y >  this.bounds.height / 2) y -= this.bounds.height;
    if (y < -this.bounds.height / 2) y += this.bounds.height;
    return { x, y };
  }

  // Beam endpoints: the ship's nose and the near side of the wreck's hull,
  // both in the ship's frame (the target may sit across a wrap edge).
  _salvageBeamEnds(s) {
    const nose = {
      x: this.ship.pos.x + Math.cos(this.ship.angle) * SHIP.size,
      y: this.ship.pos.y + Math.sin(this.ship.angle) * SHIP.size,
    };
    const d = this._wrappedDelta(nose, s.pos);
    const len = Math.hypot(d.x, d.y) || 1;
    const back = Math.min(len, s.radius * 0.5);
    return { nose, impact: { x: nose.x + d.x - (d.x / len) * back, y: nose.y + d.y - (d.y / len) * back } };
  }

  _spawnSalvageSparks(s, dt) {
    const { impact } = this._salvageBeamEnds(s);
    const count = Math.floor(SALVAGE.sparkRate * dt + Math.random());
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = SALVAGE.sparkMinSpeed + Math.random() * (SALVAGE.sparkMaxSpeed - SALVAGE.sparkMinSpeed);
      this._splinterParticles.push({
        pos:    { x: impact.x, y: impact.y },
        vel:    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        age:    0,
        maxAge: SALVAGE.sparkMinAge + Math.random() * (SALVAGE.sparkMaxAge - SALVAGE.sparkMinAge),
        radius: 0.6 + Math.random() * 1.2,
        color:  SALVAGE.sparkColors[Math.floor(Math.random() * SALVAGE.sparkColors.length)],
      });
    }
  }

  // Crackling beam from the ship's nose to the wreck: a straight bright core,
  // a jittered outer arc re-rolled every frame, and a glow at the impact point.
  _renderSalvageBeam(ctx) {
    const s = this._salvage.find(w => w.beaming);
    if (!s || this.ship.dead) return;
    const { nose, impact } = this._salvageBeamEnds(s);
    const dx = impact.x - nose.x;
    const dy = impact.y - nose.y;
    const len = Math.hypot(dx, dy) || 1;
    const px = -dy / len;
    const py =  dx / len;
    const flicker = 0.65 + 0.35 * Math.abs(Math.sin(performance.now() / 1000 * SALVAGE.beamFlickerHz * Math.PI));
    drawAtWrappedPositions(nose, len, this.bounds, (x, y) => {
      ctx.save();
      ctx.globalAlpha = flicker;
      ctx.lineWidth   = SALVAGE.beamWidth;
      ctx.strokeStyle = SALVAGE.beamColor;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let i = 1; i < SALVAGE.beamSegments; i++) {
        const t = i / SALVAGE.beamSegments;
        const j = (Math.random() * 2 - 1) * SALVAGE.beamJitter;
        ctx.lineTo(x + dx * t + px * j, y + dy * t + py * j);
      }
      ctx.lineTo(x + dx, y + dy);
      ctx.stroke();
      ctx.lineWidth   = 1;
      ctx.strokeStyle = SALVAGE.beamCoreColor;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
      ctx.stroke();
      ctx.fillStyle = SALVAGE.beamCoreColor;
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, SALVAGE.beamImpactRadius * flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  _spawnCometTrail(comet, dt) {
    const count = Math.floor(COMET.trailRate * dt + Math.random());
    for (let i = 0; i < count; i++) {
      const perp = (Math.random() * 2 - 1) * COMET.trailSpread;
      this._cometTrail.push({
        pos: {
          x: comet.pos.x + (-comet.dir.y) * perp,
          y: comet.pos.y + ( comet.dir.x) * perp,
        },
        vel: {
          x: -comet.dir.x * COMET.trailSpeed + (Math.random() - 0.5) * 10,
          y: -comet.dir.y * COMET.trailSpeed + (Math.random() - 0.5) * 10,
        },
        age:    0,
        maxAge: COMET.trailMinAge + Math.random() * (COMET.trailMaxAge - COMET.trailMinAge),
        radius: COMET.trailRadius,
        color:  COMET.trailColors[Math.floor(Math.random() * COMET.trailColors.length)],
      });
    }
  }

  _triggerMine(mine) {
    this._shockwaves.push({
      pos:         { x: mine.pos.x, y: mine.pos.y },
      radius:      0,
      maxRadius:   mine.shockwaveRadius,
      expandSpeed: mine.shockwaveSpeed,
      dead:        false,
    });
    playBang('large');
  }

  _updateStation(dt, left, right) {
    for (const id in this._doorAnims) {
      this._doorAnims[id] += dt;
      if (this._doorAnims[id] >= SHOP.openDuration) delete this._doorAnims[id];
    }
    if (this._bayOpenT !== null) {
      this._bayOpenT += dt;
      if (this._bayOpenT >= SHOP.bayOpenDuration) this._bayOpenT = null;
    }
    const flickerEnd = this._flickerLitTime() + SHOP.flickerHold + SHOP.flickerFade;
    for (const id in this._doorFlickers) {
      const before = this._doorFlickers[id];
      this._doorFlickers[id] += dt;
      // Its stagger wait just ended: the ballast buzz follows the flicker from here.
      if (before <= 0 && this._doorFlickers[id] > 0) {
        playDoorBuzz(SHOP.flickerPattern, SHOP.flickerRise, SHOP.flickerHold, SHOP.flickerFade);
      }
      if (this._doorFlickers[id] >= flickerEnd) delete this._doorFlickers[id];
    }
    if (this._shopMessage) {
      this._shopMessage.timer -= dt;
      if (this._shopMessage.timer <= 0) this._shopMessage = null;
    }
    this._updateRoomIntro(dt);
    // The story window is up from arrival; SPACE closes it, even mid-docking.
    // If docking finishes first, the station waits in 'storytext' until it's closed.
    if (this._stationPhase === 'docking' || this._stationPhase === 'storytext') {
      this.input.consumeUp();
      this.input.consumeDown();
      if (this.input.consumeFire() && this._storyOpen) {
        playMenuSelect();
        // SPACE turns the page; on the last page it closes the window.
        if (++this._storyPage >= this._storyPages) this._storyOpen = false;
      }
      if (this._stationPhase === 'docking') {
        this._stationTimer += dt;
        if (this._stationTimer < STATION.dockDuration) return;
        this._stationTimer = 0;
        this._stationPhase = 'storytext';
      }
      if (!this._storyOpen) {
        this._stationPhase = 'docked';
        this._revealDoors(true);
      }
      return;
    }

    if (this._stationPhase === 'docked') {
      this._updateDoors(left, right);
      return;
    }

    if (this._stationPhase === 'launching') {
      this.input.consumeFire();
      this.input.consumeUp();
      this.input.consumeDown();
      this._stationTimer += dt;
      if (this._stationTimer >= STATION.launchDuration) {
        this._startEntering();
      }
    }
  }

  // Returns ship state {x, y, angle, scale} in pane-local coordinates.
  _getStationShipState() {
    const { dockX, dockY, entryX, entryY, exitX, exitY, dockDuration } = STATION;
    const t = this._stationTimer;

    if (this._stationPhase === 'docking') {
      const p    = Math.min(t / dockDuration, 1);
      const ease = 1 - (1 - p) ** 2; // ease-out quad
      return {
        x: entryX + (dockX - entryX) * ease,
        y: entryY + (dockY - entryY) * ease,
        angle: Math.PI,
        scale: 1,
      };
    }

    if (this._stationPhase === 'docked' ||
        this._stationPhase === 'storytext') {
      return { x: dockX, y: dockY, angle: Math.PI, scale: 1 };
    }

    if (this._stationPhase === 'launching') {
      // Rotate nose from left (π) through up to right (2π≡0) over first 0.4s.
      const angleT = Math.min(t / 0.4, 1);
      const angle  = Math.PI + Math.PI * angleT;

      // Move from dock to exit wormhole over [0.3, 1.1].
      let x = dockX, y = dockY;
      if (t > 0.3) {
        const mt   = Math.min((t - 0.3) / 0.8, 1);
        const ease = mt * mt; // ease-in
        x = dockX + (exitX - dockX) * ease;
        y = dockY + (exitY - dockY) * ease;
      }

      // Shrink into wormhole over [0.9, 1.5].
      const scale = t > 0.9 ? Math.max(0, 1 - (t - 0.9) / 0.6) : 1;

      return { x, y, angle, scale };
    }

    return { x: dockX, y: dockY, angle: Math.PI, scale: 0 };
  }

  _drawPaneWormhole(ctx, cx, cy, openFactor, age) {
    if (openFactor <= 0) return;
    const r   = STATION.wormholeR * openFactor;
    const rot = age * WORMHOLE.rotSpeed;

    ctx.save();
    ctx.translate(cx, cy);

    for (let i = 0; i < 3; i++) {
      const a = rot + (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, a, a + Math.PI * 0.55);
      ctx.strokeStyle = WORMHOLE.outerColor;
      ctx.lineWidth   = 1.5;
      ctx.stroke();
    }
    for (let i = 0; i < 2; i++) {
      const a = -rot * 1.4 + i * Math.PI;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.58, a, a + Math.PI * 0.7);
      ctx.strokeStyle = WORMHOLE.innerColor;
      ctx.lineWidth   = 1;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = '#000014';
    ctx.fill();

    ctx.restore();
  }

  // Incoming transmission: full width under the dock pane, up from arrival (over the docking animation).
  // The level title stays in the title block beside the pane.
  _renderStoryPanel(ctx) {
    const text   = getLevel(this._level).storytext;
    const panelX = STATION.storyMargin;
    const panelY = STATION.storyY;
    const panelW = CANVAS.width - STATION.storyMargin * 2;
    const panelH = CANVAS.height - panelY - STATION.storyMargin;

    ctx.save();
    ctx.fillStyle   = 'rgba(0,8,18,0.92)';
    ctx.fillRect(panelX, panelY, panelW, panelH);
    ctx.strokeStyle = STATION.borderColor;
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(panelX, panelY, panelW, panelH);

    const innerX = panelX + 22;
    const innerW = panelW - 44;
    let   curY   = panelY + 18;

    ctx.textAlign    = 'left';
    ctx.textBaseline = 'top';
    ctx.font         = '12px "Courier New", monospace';
    ctx.fillStyle    = STATION.borderColor;
    ctx.fillText('INCOMING TRANSMISSION', innerX, curY);
    curY += 22;

    ctx.strokeStyle = 'rgba(68,170,255,0.25)';
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.moveTo(innerX, curY);
    ctx.lineTo(panelX + panelW - 22, curY);
    ctx.stroke();
    curY += 14;

    // Story text (wrapped, supports \n paragraphs), split into pages that fit above the prompt.
    const textBottom = panelY + panelH - 40;
    const size       = STATION.storyFontSize;
    const lineHeight = Math.round(size * STATION.storyLineHeight);
    ctx.font = `${size}px "Courier New", monospace`;
    const pages = paginateLines(wrapText(ctx, text, innerW), Math.floor((textBottom - curY) / lineHeight));
    this._storyPages = pages.length;
    const page = Math.min(this._storyPage, pages.length - 1);
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    for (const line of pages[page]) {
      ctx.fillText(line, innerX, curY);
      curY += lineHeight;
    }

    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'bottom';
    ctx.font         = '14px "Courier New", monospace';
    ctx.fillStyle    = blink ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.2)';
    ctx.fillText(dialogPrompt(page, pages.length), panelX + panelW / 2, panelY + panelH - 14);
    ctx.restore();
  }

  _renderStation(ctx) {
    ctx.save();

    ctx.fillStyle = CANVAS.background;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    this.starfield.draw(ctx);

    const { x: px, y: py, w: pw, h: ph } = STATION.pane;

    // Pane background + border (drawn outside clip so border isn't cropped).
    ctx.fillStyle = 'rgba(0,8,18,0.92)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = STATION.borderColor;
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(px, py, pw, ph);

    // --- Pane contents (clipped) ---
    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py, pw, ph);
    ctx.clip();

    ctx.strokeStyle = CANVAS.stroke;
    ctx.lineWidth   = CANVAS.lineWidth;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';

    // Space station structure
    const sx = px + STATION.stationX;
    const sy = py + STATION.stationY;
    const r  = STATION.hubRadius;

    // Hub hexagon
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a  = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const vx = sx + r * Math.cos(a);
      const vy = sy + r * Math.sin(a);
      if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.stroke();

    // Left solar panel arm + panel
    ctx.beginPath();
    ctx.moveTo(sx - r, sy);
    ctx.lineTo(sx - r - STATION.panelLen, sy);
    ctx.stroke();
    const lpx = sx - r - STATION.panelLen;
    ctx.beginPath();
    ctx.moveTo(lpx, sy - STATION.panelW);
    ctx.lineTo(lpx, sy + STATION.panelW);
    ctx.stroke();

    // Right dock arm
    const armTipX = px + STATION.dockX - 14;
    ctx.beginPath();
    ctx.moveTo(sx + r, sy);
    ctx.lineTo(armTipX, sy);
    ctx.stroke();

    // Dock bracket (opens right, toward ship)
    ctx.beginPath();
    ctx.moveTo(armTipX, sy - 8);
    ctx.lineTo(armTipX, sy + 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(armTipX, sy - 8);
    ctx.lineTo(armTipX + 6, sy - 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(armTipX, sy + 8);
    ctx.lineTo(armTipX + 6, sy + 8);
    ctx.stroke();

    // Wormholes
    const t = this._stationTimer;
    if (this._stationPhase === 'docking') {
      this._drawPaneWormhole(ctx, px + STATION.entryX, py + STATION.entryY, Math.min(t / 0.3, 1), t);
    } else if (this._stationPhase === 'launching') {
      this._drawPaneWormhole(ctx, px + STATION.exitX, py + STATION.exitY, Math.min(t / 0.35, 1), t);
    }

    // Ship
    const { x: shipPX, y: shipPY, angle: shipAngle, scale: shipScale } = this._getStationShipState();
    if (shipScale > 0.01) {
      const cx = px + shipPX;
      const cy = py + shipPY;
      ctx.save();
      ctx.strokeStyle = CANVAS.stroke;
      ctx.lineWidth   = CANVAS.lineWidth;
      ctx.lineCap     = 'round';
      ctx.lineJoin    = 'round';
      ctx.translate(cx, cy);
      ctx.scale(shipScale, shipScale);
      ctx.translate(-cx, -cy);
      Ship.drawAt(ctx, cx, cy, shipAngle);
      ctx.restore();
    }

    ctx.restore(); // end pane clip

    // The pane is the LAUNCH button: highlighted while selected, LAUNCH greys out otherwise.
    if (this._stationPhase === 'docked' || this._stationPhase === 'launching') {
      const launchSel = this._doorIndex === LAUNCH_DOOR;
      if (launchSel) this._drawDoorFrame(ctx, px, py, pw, ph, 1, SHOP.selectColor, true);
      ctx.save();
      ctx.font         = SHOP.launchFont;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle    = launchSel ? SHOP.selectColor : SHOP.launchDim;
      ctx.fillText('LAUNCH', px + pw / 2, py + ph - SHOP.launchY);
      ctx.restore();
    }

    if (this._storyOpen) this._renderStoryPanel(ctx);

    const introAlpha = this._roomIntroAlpha();
    if (introAlpha < 1) {
      const titleX = (px + pw + CANVAS.width) / 2;
      const titleY = py + ph / 2;
      ctx.save();
      ctx.globalAlpha  = 1 - introAlpha;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.font         = STATION.headingFont;
      ctx.fillStyle    = STATION.borderColor;
      ctx.fillText('SPACE STATION', titleX, titleY + STATION.headingY);
      ctx.font      = STATION.levelFont;
      ctx.fillStyle = STATION.levelColor;
      ctx.fillText(`LEVEL ${this._level}`, titleX, titleY + STATION.levelY);
      // Level name: the headline. Shrink the font until it fits beside the pane.
      const name = getLevel(this._level).title.replace(/^Level \d+:\s*/, '');
      let size = STATION.levelNameSize;
      do {
        ctx.font = STATION.levelNameFont.replace('{size}', size);
      } while (ctx.measureText(name).width > STATION.levelNameMaxWidth && --size > STATION.levelNameMin);
      ctx.fillStyle = STATION.levelNameColor;
      ctx.fillText(name, titleX, titleY + STATION.levelNameY);
      ctx.restore();
    }
    if (introAlpha > 0) this._renderRoomIntro(ctx, introAlpha);

    // Upgrade doors (hidden behind the story panel)
    if (!this._storyOpen) this._renderDoors(ctx);

    this._renderHUD(ctx);
    ctx.restore();
  }

  _updateDevTools() {
    if (this.input.consumeDevToggle()) this._devMode = !this._devMode;

    const devW = this.input.consumeDevWormhole();
    const devG = this.input.consumeDevCoin();
    const devT = this.input.consumeDevBucks();
    const devZero = this.input.consumeDevSandbox();
    const devK = this.input.consumeDevBoss();
    const devJ = this.input.consumeDevJump();

    // Shift+0 on the splash screen: new game in the LEVEL_ZERO dev sandbox.
    // Works without F2 so testing a new entity is one key press away.
    if (devZero && this._state === 'splash') {
      playMenuSelect();
      this._resetGame(0);
      this._startStation();
      return;
    }

    if (!this._devMode) {
      if (this._jumpPicker) this._closeJumpPicker(); // F2 turned off with the picker up
      return;
    }

    if (devJ && !this._jumpPicker) { this._openJumpPicker(); return; }
    if (this._jumpPicker) return; // the picker is modal

    if (devG) this._score += 1;
    if (devT) this._score += 1000;
    if (devK && this._state === 'playing' && !this._paused) this._devDamageBoss();

    if (devW && this._state === 'playing' && !this._paused) {
      this.asteroids    = [];
      this._arrivals    = this._arrivals.filter(a => a.landed);
      this._pendingEnemySpawns = this._pendingEnemySpawns.filter(p => !ASTEROID.sizes[p.type]);
      this._state       = 'levelcomplete';
      this._exitWormhole = this._spawnExitWormhole();
      playMusic('victory');
    }
  }

  update(dt) {
    this._updateDevTools();

    // Esc / P and the left/right presses (station door navigation): consumed every
    // frame so a press can't replay later.
    const pausePressed = this.input.consumePause();
    const leftPressed  = this.input.consumeLeft();
    const rightPressed = this.input.consumeRight();
    if (this._jumpPicker) { this._updateJumpPicker(pausePressed, leftPressed, rightPressed); return; }
    if (this._paused) { this._updatePause(pausePressed); return; }
    // At the station, Esc cancels a pending door unlock instead of pausing.
    if (pausePressed && this._state === 'station' && this._doorConfirm) {
      this._doorConfirm = null;
      playMenuNav();
      return;
    }
    if (pausePressed && PAUSE.states.includes(this._state)) { this._pause(); return; }

    // Rock-break screen shake decays in real time, in every state, so none lingers.
    this._shakeT += dt;
    this._shake = this._shake < 0.2 ? 0 : this._shake * Math.pow(JUICE.shake.decay, dt);

    if (this._state === 'splash')   { this._updateSplash();      return; }
    if (this._state === 'intro')    { this._updateIntro(dt, pausePressed); return; }
    if (this._state === 'gameover') { this._updateGameOver(dt);  return; }
    if (this._state === 'station')  { this._updateStation(dt, leftPressed, rightPressed); return; }
    if (this._state === 'entering') { this._updateEntering(dt);  return; }
    if (this._state === 'exiting')  { this._updateExiting(dt);   return; }

    // Boss-death slow-mo: the game runs at slowMoScale, easing back to full speed.
    if (this._slowMo > 0) {
      const D = BOSS.death;
      const t = this._slowMo / D.slowMoDuration; // 1 → 0
      this._slowMo = Math.max(0, this._slowMo - dt);
      dt *= D.slowMoScale + (1 - D.slowMoScale) * (1 - t);
    }

    // Hit-stop after a big rock break: the world all but freezes for a beat.
    if (this._hitStop > 0) {
      this._hitStop = Math.max(0, this._hitStop - dt);
      dt *= JUICE.hitStop.scale;
    }
    this._coinChainTimer = Math.max(0, this._coinChainTimer - dt);

    // Hold Space to auto-fire at the RECHARGE SPEED rate. A tap during the cooldown
    // is buffered for BULLET.fireBuffer seconds so it isn't lost. The one-shot press
    // is consumed every frame so it can't replay later.
    this._fireTimer += dt;
    if (this.input.consumeFire()) this._fireBuffer = BULLET.fireBuffer;
    else this._fireBuffer = Math.max(0, this._fireBuffer - dt);
    const cooldown = this._getUpgradeValue('rechargeCooldown');
    const wantFire = this.input.fire || this._fireBuffer > 0;
    let playerFired = false; // echo doppels replay this
    if (!this.ship.dead && wantFire && this._fireTimer >= cooldown && !this._inPlasma) {
      playerFired = true;
      this.bullets.push(new Bullet(this.ship));
      playFire(this._firePitch(cooldown));
      // Carry at most one frame of overshoot so held fire keeps an even cadence.
      this._fireTimer  = Math.min(this._fireTimer - cooldown, dt);
      this._fireBuffer = 0;
    }

    if (this.ship.dead) {
      this._warpTimer += dt;
      if (this._warpPhase === 'out' && this._warpTimer >= WARP.outDuration) {
        this._warpPhase = 'in';
        this._warpTimer = 0;
        this.ship.pos   = this._randomRespawnPos();
        this.ship.vel   = { x: 0, y: 0 };
        this.ship.angle = -Math.PI / 2;
        playWarpIn();
      } else if (this._warpPhase === 'in' && this._warpTimer >= WARP.inDuration) {
        this._warpPhase   = 'none';
        this._warpTimer   = 0;
        this.ship.dead    = false;
        this._invulnTimer = INVULN.invulnDuration;
      }
    } else {
      this.ship.update(dt, this.input, this.bounds, this._getUpgradeValue('thrustAccel'));
      const nowThrusting = this.ship.thrusting;
      if (nowThrusting && !this._wasThrusting) startThrust();
      else if (!nowThrusting && this._wasThrusting) stopThrust();
      this._wasThrusting = nowThrusting;
    }

    if (this._invulnTimer > 0) {
      this._invulnTimer = Math.max(0, this._invulnTimer - dt);
    }

    for (const b of this.bullets) b.update(dt, this.bounds);
    for (const a of this.asteroids) a.update(dt, this.bounds);
    for (const c of this._cargos) c.update(dt, this.bounds);
    for (const s of this._salvage) s.update(dt, this.bounds);
    for (const b of this._beacons) b.update(dt, this.bounds);
    for (const c of this._civilians) c.update(dt, this.bounds);
    for (const c of this._civilians.filter(c => c.attached)) c.orbitAngle += CIVILIAN.orbitSpeed * dt;
    for (const m of this._mines) m.update(dt, this.bounds);

    for (const c of this._comets) {
      c.update(dt, this.bounds);
      this._spawnCometTrail(c, dt);
    }
    for (const p of this._cometTrail) {
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.age   += dt;
    }
    this._cometTrail = this._cometTrail.filter(p => p.age < p.maxAge);

    // Plasma clouds drift and morph; indestructible. While the ship is inside
    // one its weapons are offline, and continuous exposure past killTime
    // destroys it. Exposure doesn't build during invuln, so a respawn that
    // lands in a cloud isn't an instant re-death.
    for (const pc of this._plasmaClouds) pc.update(dt, this.bounds);
    this._inPlasma = !this.ship.dead && this._state === 'playing' &&
      this._plasmaClouds.some(pc => pc.contains(this.ship.pos, this.bounds));
    if (this._inPlasma && this._invulnTimer <= 0) {
      this._plasmaExposure += dt;
      if (this._plasmaExposure >= PLASMACLOUD.killTime) {
        this._plasmaExposure = 0;
        this._inPlasma       = false;
        this._killShip();
      }
    } else if (!this._inPlasma) {
      this._plasmaExposure = 0;
    }

    // Update black holes and apply gravity pull to the ship. An invulnerable ship feels
    // neither the pull nor the kill, so it can fly clear of a hole that drifts onto it.
    for (const bh of this._blackholes) {
      bh.update(dt);
      if (!this.ship.dead && this._invulnTimer <= 0 && !bh.inert && this._state === 'playing') {
        let dx = bh.pos.x - this.ship.pos.x;
        let dy = bh.pos.y - this.ship.pos.y;
        if (dx >  this.bounds.width  / 2) dx -= this.bounds.width;
        if (dx < -this.bounds.width  / 2) dx += this.bounds.width;
        if (dy >  this.bounds.height / 2) dy -= this.bounds.height;
        if (dy < -this.bounds.height / 2) dy += this.bounds.height;
        const rawDist = Math.hypot(dx, dy);
        if (rawDist < BLACKHOLE.killRadius) {
          this._killShip();
        } else {
          const dist  = Math.max(rawDist, BLACKHOLE.pullMinDist);
          const force = BLACKHOLE.pullStrength / (dist * dist);
          this.ship.vel.x += (dx / rawDist) * force * dt;
          this.ship.vel.y += (dy / rawDist) * force * dt;
        }
      }
    }

    // Expand shockwaves; mark done when they reach max radius.
    for (const sw of this._shockwaves) {
      sw.radius += sw.expandSpeed * dt;
      if (sw.radius >= sw.maxRadius) sw.dead = true;
    }

    // Boss arena: the field pulls back zoomLead s before the first boss warps in.
    if (this._arena) this._arena.t += dt;
    else if (this._state === 'playing' &&
             this._pendingEnemySpawns.some(p => p.type === 'boss' && p.timer <= ARENA.zoomLead)) {
      this._expandArena();
    }

    // Tick pending spawns (only while level is still active). Each starts its arrival
    // effect _arrivalLead s early, so it lands when its timer runs out.
    const hadEnemies = this._hostileCount() > 0;
    if (this._state === 'playing') {
      const ready = [];
      // A boss waits for the arena pull-back to land before it warps in. Anything else
      // waits while the camera is mid pull-back: its spot is picked in the grown world,
      // which may still be off camera, so its flare or rift would play unseen.
      const zooming = !this._arena || this._arena.t < ARENA.zoomDuration;
      const pullingBack = this._arena && this._arena.t < ARENA.zoomDuration;
      for (const p of this._pendingEnemySpawns) {
        p.timer -= dt;
        const held = p.type === 'boss' ? zooming : pullingBack;
        if (p.timer <= this._arrivalLead(p) && !held) ready.push(p);
      }
      this._pendingEnemySpawns = this._pendingEnemySpawns.filter(p => !ready.includes(p));
      for (const p of ready) {
        if (p.type !== 'boss') { this._startArrival(p); continue; }
        // A boss lands clear of the ship by its own radius too (capped, so it always fits).
        const safe = Math.min(ASTEROID.safeRadius + (p.size ?? BOSS.size), BOSS.spawnSafeMax);
        const { x, y } = this._randomSpawnPos(this.ship.pos, safe);
        this._spawnHostile('boss', x, y, p);
      }
    }
    this._updateArrivals(dt);
    if (this._state === 'playing' && !hadEnemies && this._hostileCount() > 0) playMusic(this._combatMusic());

    // Update enemies and collect any shots they fire.
    for (const e of this._enemies) {
      e.update(dt, this.bounds);
      const shot = e.tryFire();
      if (shot) { this._enemyBullets.push(shot); playEnemyFire(); }
    }

    for (const d of this._drones) d.update(dt, this.bounds, this.ship.pos);

    // Update stealth enemies; collect shots fired on uncloak.
    for (const s of this._stealth) {
      s.update(dt, this.bounds);
      const shot = s.tryFire();
      if (shot) { this._enemyBullets.push(shot); playStealthFire(); }
    }

    // Stealth death fragments: drift, spin, age out.
    for (const f of this._stealthFragments) {
      f.pos.x += f.vel.x * dt;
      f.pos.y += f.vel.y * dt;
      f.angle += f.rotVel * dt;
      f.age   += dt;
      wrap(f.pos, this.bounds.width, this.bounds.height);
    }
    this._stealthFragments = this._stealthFragments.filter(f => f.age < STEALTH.fragMaxAge);

    // Bombers: update + fire missiles.
    for (const bm of this._bombers) {
      bm.update(dt, this.bounds);
      const m = bm.tryFire(this.ship.pos, this.bounds);
      if (m) { this._missiles.push(m); playMissileLaunch(); }
    }

    // Doppels: echoes replay the player's inputs from echoDelay ago; learned ones
    // steer themselves. Both use the player's current thrust and recharge upgrades.
    {
      const alive = !this.ship.dead;
      const doppelCtx = {
        player: {
          left:   alive && this.input.left,
          right:  alive && this.input.right,
          thrust: alive && this.input.thrust,
          fired:  playerFired,
        },
        target:      alive && this._warpPhase === 'none' ? this.ship : null,
        thrustAccel: this._getUpgradeValue('thrustAccel'),
        cooldown,
        asteroids:   this.asteroids,
      };
      const printed = [];
      for (const d of this._doppels) {
        d.update(dt, this.bounds, doppelCtx);
        const shot = d.takeShot();
        if (shot) { this._enemyBullets.push(shot); playDoppelFire(); }
        if (d.prints > 0) { printed.push([d, d.prints]); d.prints = 0; }
      }
      // The Original prints echo copies of you around itself.
      for (const [d, n] of printed) {
        const base = Math.random() * Math.PI * 2;
        for (let i = 0; i < n; i++) {
          const a = base + (i / n) * Math.PI * 2;
          const p = { x: d.pos.x + Math.cos(a) * DOPPEL.boss.printOffset,
                      y: d.pos.y + Math.sin(a) * DOPPEL.boss.printOffset };
          wrap(p, this.bounds.width, this.bounds.height);
          this._spawnHostile('doppel', p.x, p.y, { hp: DOPPEL.boss.printHp, minCoins: 0, maxCoins: 0, minPlatinum: 0, maxPlatinum: 0 });
        }
        playWarpIn();
      }
    }

    // Bosses: behaviour, shots, then the events they queued (phases, death blasts).
    {
      const bossCtx = {
        target:     !this.ship.dead && this._warpPhase === 'none' ? this.ship : null,
        asteroids:  this.asteroids,
        drones:     this._drones,
        enemies:    this._enemies,
        bombers:    this._bombers,
        bank:       this._score,
        bullets:    this.bullets,
        blackholes: this._blackholes,
      };
      for (const boss of this._bosses) {
        boss.update(dt, this.bounds, bossCtx);
        const shots = boss.takeShots();
        if (shots.length) { this._enemyBullets.push(...shots); playEnemyFire(); }
        for (const ev of boss.takeEvents()) this._onBossEvent(boss, ev);
      }
      this._updateBossBar(dt);
      if (this._bossMessage) {
        this._bossMessage.timer -= dt;
        if (this._bossMessage.timer <= 0) this._bossMessage = null;
      }
    }

    // Missiles: home toward ship, age out.
    for (const m of this._missiles) {
      if (m.dead) continue;
      let dx = this.ship.pos.x - m.pos.x;
      let dy = this.ship.pos.y - m.pos.y;
      if (dx >  this.bounds.width  / 2) dx -= this.bounds.width;
      else if (dx < -this.bounds.width  / 2) dx += this.bounds.width;
      if (dy >  this.bounds.height / 2) dy -= this.bounds.height;
      else if (dy < -this.bounds.height / 2) dy += this.bounds.height;
      const targetAngle = Math.atan2(dy, dx);
      let diff = targetAngle - m.angle;
      while (diff >  Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      m.angle += Math.sign(diff) * Math.min(Math.abs(diff), BOMBER.missile.turnRate * dt);
      m.vel.x += Math.cos(m.angle) * BOMBER.missile.accel * dt;
      m.vel.y += Math.sin(m.angle) * BOMBER.missile.accel * dt;
      const spd = Math.hypot(m.vel.x, m.vel.y);
      if (spd > BOMBER.missile.speed) {
        m.vel.x = m.vel.x / spd * BOMBER.missile.speed;
        m.vel.y = m.vel.y / spd * BOMBER.missile.speed;
      }
      m.pos.x += m.vel.x * dt;
      m.pos.y += m.vel.y * dt;
      m.age   += dt;
      wrap(m.pos, this.bounds.width, this.bounds.height);
      if (m.age >= BOMBER.missile.maxAge) {
        m.dead = true;
        this._spawnMissileParticles(m.pos);
        playMissileExplode();
      }
    }
    this._missiles = this._missiles.filter(m => !m.dead);

    // Bomber death fragments: drift, spin, age out.
    for (const f of this._bomberFragments) {
      f.pos.x += f.vel.x * dt;
      f.pos.y += f.vel.y * dt;
      f.angle += f.rotVel * dt;
      f.age   += dt;
      wrap(f.pos, this.bounds.width, this.bounds.height);
    }
    this._bomberFragments = this._bomberFragments.filter(f => f.age < BOMBER.fragMaxAge);

    // Update enemy bullets.
    for (const b of this._enemyBullets) {
      b.age += dt;
      const dx = b.vel.x * dt;
      const dy = b.vel.y * dt;
      b.distanceTraveled += Math.hypot(dx, dy);
      b.pos.x += dx;
      b.pos.y += dy;
      wrap(b.pos, this.bounds.width, this.bounds.height);
      if (b.age >= b.maxAge || b.distanceTraveled >= b.maxDistance) b.dead = true;
    }
    this._enemyBullets = this._enemyBullets.filter(b => !b.dead);

    // Enemy bullets vs free civilians.
    for (const b of this._enemyBullets) {
      if (b.dead) continue;
      for (const c of this._civilians) {
        if (c.attached || c.warpPhase !== 'none') continue;
        if (circlesOverlap(b, c, this.bounds)) {
          b.dead = true;
          if (c.hit()) { this._spawnCivilianExplosion(c.pos); playCivilianDestroy(); }
          else playCivilianWarp();
          break;
        }
      }
    }
    this._enemyBullets = this._enemyBullets.filter(b => !b.dead);
    this._civilians    = this._civilians.filter(c => !c.dead);

    // Shields: tick, get stripped by clouds and blasts, then catch bullets at their rim.
    const shieldOwners = this._shieldOwners();
    this._updateShields(dt, shieldOwners);
    this._bulletsVsShields(shieldOwners);

    // Bullets vs asteroids: accumulate damage per asteroid so two bullets in one frame
    // don't double-split, but do stack damage.
    const asteroidHits = new Map(); // asteroid → { damage, impactPos }
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const a of this.asteroids) {
        if (a.dying) continue; // immune while death countdown is running
        if (circlesOverlap(b, a, this.bounds)) {
          b.dead = true;
          if (!asteroidHits.has(a)) {
            asteroidHits.set(a, { damage: 0, impactPos: { x: b.pos.x, y: b.pos.y } });
          }
          asteroidHits.get(a).damage += b.damage;
          break;
        }
      }
    }
    for (const [a, { damage, impactPos }] of asteroidHits) {
      if (this._absorbByShield(a, damage, impactPos)) continue;
      a.hp -= damage;
      if (a.hp <= 0) {
        if (a.dyingDuration > 0) {
          a.dying = true;
          a.dyingTimer = a.dyingDuration;
        } else {
          this.splitAsteroid(a);
        }
      } else {
        a.hitFlash = ASTEROID.hitFlashDuration;
        this._spawnHitParticles(impactPos);
        playHit();
      }
    }

    // Dying asteroids whose countdown has elapsed now explode.
    for (const a of this.asteroids.filter(x => x.dying && x.dyingTimer <= 0)) {
      this.splitAsteroid(a);
    }

    // Player bullets vs free civilians.
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const c of this._civilians) {
        if (c.attached || c.warpPhase !== 'none') continue;
        if (circlesOverlap(b, c, this.bounds)) {
          b.dead = true;
          if (c.hit()) { this._spawnCivilianExplosion(c.pos); playCivilianDestroy(); }
          else playCivilianWarp();
          break;
        }
      }
    }
    this._civilians = this._civilians.filter(c => !c.dead);

    // Tiny asteroids that reached their natural lifespan expire and drop a coin.
    const agedOut = this.asteroids.filter(a => a.maxAge !== null && a.age >= a.maxAge);
    for (const a of agedOut) {
      this.asteroids = this.asteroids.filter(x => x !== a);
      this._spawnResources(a.pos, a);
    }

    // Player bullets vs enemies.
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const e of this._enemies) {
        if (circlesOverlap(b, e, this.bounds)) {
          b.dead = true;
          this._damage(e, b.damage, b.pos, ENEMY.hitFlashDuration);
          break;
        }
      }
    }
    // Remove killed enemies and drop coins.
    const enemyCountBefore = this._enemies.length;
    this._enemies = this._enemies.filter(e => {
      if (e.hp <= 0) {
        this._explodeHostile(e, { segments: e.outline(), color: ENEMY.color });
        this._spawnResources(e.pos, e);
        return false;
      }
      return true;
    });
    const enemiesGone = enemyCountBefore > 0 && this._enemies.length === 0;

    // Player bullets vs drones.
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const d of this._drones) {
        if (circlesOverlap(b, d, this.bounds)) {
          b.dead = true;
          this._damage(d, b.damage, b.pos, DRONE.hitFlashDuration);
          break;
        }
      }
    }
    // Remove killed drones, spawn destruction effect, and drop loot.
    const droneCountBefore = this._drones.length;
    this._drones = this._drones.filter(d => {
      if (d.hp <= 0) {
        this._spawnDroneParticles(d.pos);
        this._explodeHostile(d);
        this._spawnResources(d.pos, d);
        playDroneDestroy();
        return false;
      }
      return true;
    });
    const dronesGone = droneCountBefore > 0 && this._drones.length === 0;

    // Player bullets vs stealth (hit while cloaked counts; flash reveals them).
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const s of this._stealth) {
        if (circlesOverlap(b, s, this.bounds)) {
          b.dead = true;
          this._damage(s, b.damage, b.pos, STEALTH.hitFlashDuration);
          break;
        }
      }
    }
    const stealthCountBefore = this._stealth.length;
    this._stealth = this._stealth.filter(s => {
      if (s.hp <= 0) {
        this._spawnStealthFragments(s);
        this._explodeHostile(s);
        this._spawnResources(s.pos, s);
        playStealthDestroy();
        return false;
      }
      return true;
    });
    const stealthGone = stealthCountBefore > 0 && this._stealth.length === 0;

    // Player bullets vs bombers.
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const bm of this._bombers) {
        if (circlesOverlap(b, bm, this.bounds)) {
          b.dead = true;
          this._damage(bm, b.damage, b.pos, BOMBER.hitFlashDuration);
          break;
        }
      }
    }
    const bomberCountBefore = this._bombers.length;
    this._bombers = this._bombers.filter(bm => {
      if (bm.hp <= 0) {
        this._missiles = this._missiles.filter(m => m.bomberId !== bm.id);
        this._spawnBomberFragments(bm);
        this._explodeHostile(bm, { sound: false }); // playBomberDestroy is already a big boom
        this._spawnResources(bm.pos, bm);
        playBomberDestroy();
        return false;
      }
      return true;
    });
    const bomberGone = bomberCountBefore > 0 && this._bombers.length === 0;

    // Player bullets vs doppels (immune only while materialising).
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const d of this._doppels) {
        if (d.vulnerable && circlesOverlap(b, d, this.bounds)) {
          b.dead = true;
          this._hitDoppel(d, b.damage, b.pos);
          break;
        }
      }
    }
    // Doppels vs asteroids: they fly into rocks the way you would (the echo can be baited).
    for (const d of this._doppels) {
      if (!d.bumpable || d.hp <= 0) continue;
      for (const a of this.asteroids) {
        if (circlesOverlap(a, d, this.bounds)) {
          const away = this._wrappedDelta(a.pos, d.pos);
          d.bounceFrom(away.x, away.y);
          this._hitDoppel(d, 1, d.pos);
          break;
        }
      }
    }
    const doppelCountBefore = this._doppels.length;
    this._doppels = this._doppels.filter(d => {
      if (d.hp <= 0) {
        // It explodes the same way you would.
        this._explodeHostile(d, { segments: d.outline(), color: d.boss ? DOPPEL.boss.color : DOPPEL.color, sound: false });
        this._spawnResources(d.pos, d);
        playExplosion();
        return false;
      }
      return true;
    });
    const doppelGone = doppelCountBefore > 0 && this._doppels.length === 0;

    // Player bullets vs bosses: sub-parts first (they sit on the hull), then the body.
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const boss of this._bosses) {
        if (!boss.vulnerable) continue;
        const part = boss.parts.find(p => !p.dead && circlesOverlap(b, p, this.bounds));
        if (part) { b.dead = true; this._hitBossPart(boss, part, b.damage, b.pos); break; }
        if (boss.overlaps(b, this.bounds)) { b.dead = true; this._hitBoss(boss, b.damage, b.pos); break; }
      }
    }
    for (const boss of this._bosses) {
      for (const ev of boss.takeEvents()) this._onBossEvent(boss, ev);
    }
    // A boss whose death sequence has run: final explosion, slow-mo beat, loot burst.
    const bossCountBefore = this._bosses.length;
    this._bosses = this._bosses.filter(boss => {
      if (!boss.finished) return true;
      this._explodeHostile(boss, { segments: boss.outline(), color: boss.color, sound: false });
      playExplosion();
      this._spawnResources(boss.pos, boss);
      for (let i = 0; i < (BOSS.roster[boss.name]?.salvage ?? 0); i++) {
        this._salvage.push(new Salvage(boss.pos.x, boss.pos.y));
      }
      this._slowMo = BOSS.death.slowMoDuration;
      return false;
    });
    const bossGone = bossCountBefore > 0 && this._bosses.length === 0;

    // Player bullets vs missiles.
    const deadMissiles = new Set();
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const m of this._missiles) {
        if (!deadMissiles.has(m) && circlesOverlap(b, m, this.bounds)) {
          b.dead = true;
          deadMissiles.add(m);
          this._spawnMissileParticles(m.pos);
          playMissileExplode();
          break;
        }
      }
    }
    this._missiles = this._missiles.filter(m => !deadMissiles.has(m));

    if ((enemiesGone || dronesGone || stealthGone || bomberGone || doppelGone || bossGone) &&
        this._hostileCount() === 0) playMusic('playing');

    // Pickup magnet: steer nearby coins, platinum and dilithium toward the ship, or, once
    // the level is clear and the WORMHOLE MAGNET is installed, all of them into the wormhole.
    const wormholeMagnet = this._wormholeMagnetOn();
    if (wormholeMagnet || !this.ship.dead) {
      const reach = Math.hypot(this.bounds.width, this.bounds.height); // the whole field
      for (const list of [this._coins, this._platinum, this._dilithium]) {
        for (const item of list) {
          if (wormholeMagnet) this._pullToward(item, this._exitWormhole.pos, reach, WORMHOLE.magnetSpeed, dt);
          else this._applyMagnet(item, dt);
        }
      }
    }

    // Coins: move, spin, wrap, age.
    for (const c of this._coins) {
      c.pos.x    += c.vel.x * dt;
      c.pos.y    += c.vel.y * dt;
      c.rotAngle += c.rotVel * dt;
      c.age      += dt;
      wrap(c.pos, this.bounds.width, this.bounds.height);
    }

    // Platinum: move, spin, wrap, age.
    for (const p of this._platinum) {
      p.pos.x    += p.vel.x * dt;
      p.pos.y    += p.vel.y * dt;
      p.rotAngle += p.rotVel * dt;
      p.age      += dt;
      wrap(p.pos, this.bounds.width, this.bounds.height);
    }

    // Dilithium: move, spin, wrap, age.
    for (const d of this._dilithium) {
      d.pos.x    += d.vel.x * dt;
      d.pos.y    += d.vel.y * dt;
      d.rotAngle += d.rotVel * dt;
      d.age      += dt;
      wrap(d.pos, this.bounds.width, this.bounds.height);
    }

    // Coins, platinum and dilithium are shot-proof: bullets pass through all pickups.
    // Bullets vs cargo: destroys the crate and drops loot; bullet is spent.
    const deadCargos = new Set();
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const cargo of this._cargos) {
        if (!deadCargos.has(cargo) && circlesOverlap(b, cargo, this.bounds)) {
          b.dead = true;
          deadCargos.add(cargo);
          this._spawnSplinterParticles(cargo.pos);
          this._spawnResources(cargo.pos, cargo);
          playCargoDestroy();
          break;
        }
      }
    }
    this._cargos = this._cargos.filter(c => !deadCargos.has(c));

    // Bullets vs salvage: shooting a wreck scraps it for a few coins; loot and data core are lost.
    const scrapped = new Set();
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const s of this._salvage) {
        if (!scrapped.has(s) && circlesOverlap(b, s, this.bounds)) {
          b.dead = true;
          scrapped.add(s);
          this._spawnSplinterParticles(s.pos);
          this._spawnResources(s.pos, s.scrap);
          playCargoDestroy();
          break;
        }
      }
    }
    if (scrapped.size > 0) this._salvage = this._salvage.filter(s => !scrapped.has(s));

    // Salvage beam: once the SALVAGE BEAM door is bought open, the live ship locks onto the
    // nearest wreck within its salvageRadius. That wreck's ring fills and throws sparks;
    // every other wreck's ring drains.
    let beamTarget = null;
    let beamDist = Infinity;
    if (!this.ship.dead && this._paidDoors.salvageSpeed) {
      for (const s of this._salvage) {
        const d = this._wrappedDelta(this.ship.pos, s.pos);
        const dist = Math.hypot(d.x, d.y);
        if (dist < s.salvageRadius && dist < beamDist) { beamTarget = s; beamDist = dist; }
      }
    }
    if (beamTarget) {
      startSalvageHum();
      setSalvageHumProgress(beamTarget.progress);
    } else {
      stopSalvageHum();
    }
    const salvaged = new Set();
    for (const s of this._salvage) {
      s.beaming = s === beamTarget;
      if (s.beaming) this._spawnSalvageSparks(s, dt);
      if (s.tickSalvage(dt, this._getUpgradeValue('salvageSpeed'))) {
        salvaged.add(s);
        this._spawnResources(s.pos, s);
        if (s.message) this._salvageMessage = { text: s.message, timer: SALVAGE.messageDuration };
        playSalvageComplete();
      }
    }
    if (salvaged.size > 0) this._salvage = this._salvage.filter(s => !salvaged.has(s));

    if (this._state === 'playing') this._updateBeacons(dt);
    if (this._salvageMessage) {
      this._salvageMessage.timer -= dt;
      if (this._salvageMessage.timer <= 0) this._salvageMessage = null;
    }

    // Bullets vs mines: trigger shockwave, spent bullet.
    const triggeredMines = new Set();
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const mine of this._mines) {
        if (!triggeredMines.has(mine) && circlesOverlap(b, mine, this.bounds)) {
          b.dead = true;
          triggeredMines.add(mine);
          break;
        }
      }
    }
    for (const mine of triggeredMines) this._triggerMine(mine);
    this._mines = this._mines.filter(m => !triggeredMines.has(m));

    // Bullets vs comets: destroy comet, no loot, trail persists.
    const deadComets = new Set();
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const c of this._comets) {
        if (!deadComets.has(c) && circlesOverlap(b, c, this.bounds)) {
          b.dead = true;
          deadComets.add(c);
          playBang('small');
          break;
        }
      }
    }
    this._comets = this._comets.filter(c => !deadComets.has(c));

    this.bullets = this.bullets.filter((b) => !b.dead);

    // Expire and collect coins (by the ship, or by the wormhole magnet).
    const banked = (item) => (!this.ship.dead && circlesOverlap(this.ship, item, this.bounds)) ||
      (wormholeMagnet && circlesOverlap(this._exitWormhole, item, this.bounds));
    this._coins = this._coins.filter((c) => {
      if (c.age >= COIN.maxAge && !wormholeMagnet) return false;
      if (banked(c)) {
        this._score += 1;
        this._collectChime();
        return false;
      }
      return true;
    });

    // Expire and collect platinum.
    this._platinum = this._platinum.filter((p) => {
      if (p.age >= PLATINUM.maxAge && !wormholeMagnet) return false;
      if (banked(p)) {
        this._score += PLATINUM.value;
        this._collectChime();
        return false;
      }
      return true;
    });

    // Expire and collect dilithium.
    this._dilithium = this._dilithium.filter((d) => {
      if (d.age >= DILITHIUM.maxAge && !wormholeMagnet) return false;
      if (banked(d)) {
        this._score += DILITHIUM.value;
        this._collectChime();
        return false;
      }
      return true;
    });

    // Coin particles: move and expire.
    for (const p of this._coinParticles) {
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.age   += dt;
    }
    this._coinParticles = this._coinParticles.filter((p) => p.age < p.maxAge);

    // Platinum particles: move and expire.
    for (const p of this._platinumParticles) {
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.age   += dt;
    }
    this._platinumParticles = this._platinumParticles.filter((p) => p.age < p.maxAge);

    // Splinter particles: move and expire.
    for (const p of this._splinterParticles) {
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.age   += dt;
    }
    this._splinterParticles = this._splinterParticles.filter((p) => p.age < p.maxAge);

    // Hit spark particles: move and expire.
    for (const p of this._hitParticles) {
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.age   += dt;
    }
    this._hitParticles = this._hitParticles.filter((p) => p.age < p.maxAge);

    // Hostile death debris and flash rings.
    for (const d of this._debris) {
      d.pos.x += d.vel.x * dt;
      d.pos.y += d.vel.y * dt;
      d.angle += d.rotVel * dt;
      d.age   += dt;
      wrap(d.pos, this.bounds.width, this.bounds.height);
    }
    this._debris = this._debris.filter(d => d.age < (d.maxAge ?? EXPLOSION.debrisMaxAge));
    for (const f of this._flashes) f.age += dt;
    this._flashes = this._flashes.filter(f => f.age < EXPLOSION.flashDuration);

    // Ship vs bouncy shields first, so a bounce keeps the ship off the body.
    this._shipVsShields(this._shieldOwners());

    // Ship vs asteroids: skip while dead or invulnerable.
    if (!this.ship.dead && this._invulnTimer <= 0) {
      for (const a of this.asteroids) {
        if (circlesOverlap(this.ship, a, this.bounds)) {
          this._killShip();
          break;
        }
      }
      // Ship vs salvage wrecks: the hull is solid; ramming it costs a life. The wreck survives.
      if (!this.ship.dead) {
        for (const w of this._salvage) {
          if (circlesOverlap(this.ship, w, this.bounds)) {
            this._killShip();
            break;
          }
        }
      }
      // Enemy bullets vs ship.
      if (!this.ship.dead) {
        for (const b of this._enemyBullets) {
          if (circlesOverlap(b, this.ship, this.bounds)) {
            b.dead = true;
            this._killShip();
            break;
          }
        }
        this._enemyBullets = this._enemyBullets.filter(b => !b.dead);
      }
      // Ship vs enemies.
      if (!this.ship.dead) {
        for (const e of this._enemies) {
          if (circlesOverlap(this.ship, e, this.bounds)) {
            this._killShip();
            break;
          }
        }
      }
      // Ship vs drones: drone rams the ship.
      if (!this.ship.dead) {
        for (const d of this._drones) {
          if (circlesOverlap(this.ship, d, this.bounds)) {
            this._killShip();
            break;
          }
        }
      }
      // Ship vs stealth (collides even while cloaked).
      if (!this.ship.dead) {
        for (const s of this._stealth) {
          if (circlesOverlap(this.ship, s, this.bounds)) {
            this._killShip();
            break;
          }
        }
      }
      // Ship vs missiles.
      if (!this.ship.dead) {
        for (const m of this._missiles) {
          if (circlesOverlap(this.ship, m, this.bounds)) {
            m.dead = true;
            this._killShip();
            break;
          }
        }
        this._missiles = this._missiles.filter(m => !m.dead);
      }
      // Ship vs bomber body.
      if (!this.ship.dead) {
        for (const bm of this._bombers) {
          if (circlesOverlap(this.ship, bm, this.bounds)) {
            this._killShip();
            break;
          }
        }
      }
      // Ship vs doppel: a collision with yourself (not while it's still materialising).
      if (!this.ship.dead) {
        for (const d of this._doppels) {
          if (!d.materialising && circlesOverlap(this.ship, d, this.bounds)) {
            this._killShip();
            break;
          }
        }
      }
      // Ship vs boss hull and its sub-parts (not while materialising or dying).
      if (!this.ship.dead) {
        for (const boss of this._bosses) {
          if (!boss.vulnerable) continue;
          if (boss.overlaps(this.ship, this.bounds) ||
              boss.parts.some(p => !p.dead && circlesOverlap(this.ship, p, this.bounds))) {
            this._killShip();
            break;
          }
        }
      }
    }

    // Asteroids vs free civilians.
    for (const c of this._civilians) {
      if (c.attached || c.warpPhase !== 'none') continue;
      for (const a of this.asteroids) {
        if (circlesOverlap(a, c, this.bounds)) {
          if (c.hit()) { this._spawnCivilianExplosion(c.pos); playCivilianDestroy(); }
          else playCivilianWarp();
          break;
        }
      }
    }
    this._civilians = this._civilians.filter(c => !c.dead);

    // Ship vs free civilians: attach on contact (no invuln restriction — rescuing is safe).
    if (!this.ship.dead && this._warpPhase === 'none') {
      for (const c of this._civilians) {
        if (c.attached || c.warpPhase !== 'none') continue;
        if (circlesOverlap(this.ship, c, this.bounds)) {
          c.attached = true;
          c.orbitAngle = Math.random() * Math.PI * 2;
          this.ship.radius += CIVILIAN.attachedRadiusBonus;
          playCivilianAttach();
        }
      }
    }

    // Ship vs cargo: crate destroyed, no loot, ship unharmed.
    if (!this.ship.dead) {
      const hitCargos = new Set();
      for (const cargo of this._cargos) {
        if (circlesOverlap(this.ship, cargo, this.bounds)) {
          hitCargos.add(cargo);
          this._spawnSplinterParticles(cargo.pos);
          playCargoDestroy();
        }
      }
      if (hitCargos.size > 0) this._cargos = this._cargos.filter(c => !hitCargos.has(c));
    }

    // Ship vs mines (only when not dead / invuln): trigger shockwave, ship killed by the wave.
    if (!this.ship.dead && this._invulnTimer <= 0) {
      const hitMines = new Set();
      for (const mine of this._mines) {
        if (circlesOverlap(this.ship, mine, this.bounds)) hitMines.add(mine);
      }
      for (const mine of hitMines) this._triggerMine(mine);
      this._mines = this._mines.filter(m => !hitMines.has(m));
    }

    // Ship vs comets and comet trail: both lethal.
    if (!this.ship.dead && this._invulnTimer <= 0) {
      for (const c of this._comets) {
        if (circlesOverlap(this.ship, c, this.bounds)) {
          this._killShip();
          break;
        }
      }
    }
    if (!this.ship.dead && this._invulnTimer <= 0) {
      for (const p of this._cometTrail) {
        if (circlesOverlap(this.ship, p, this.bounds)) {
          this._killShip();
          break;
        }
      }
    }

    // Ship vs shockwaves: killed when the ring front sweeps over the ship.
    if (!this.ship.dead && this._invulnTimer <= 0) {
      for (const sw of this._shockwaves) {
        let dx = Math.abs(sw.pos.x - this.ship.pos.x);
        let dy = Math.abs(sw.pos.y - this.ship.pos.y);
        if (dx > this.bounds.width  / 2) dx = this.bounds.width  - dx;
        if (dy > this.bounds.height / 2) dy = this.bounds.height - dy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (Math.abs(dist - sw.radius) <= MINE.shockwaveKillBand + this.ship.radius) {
          this._killShip();
          break;
        }
      }
    }

    this._shockwaves = this._shockwaves.filter(sw => !sw.dead);

    // Shockwaves vs free civilians.
    for (const c of this._civilians) {
      if (c.attached || c.warpPhase !== 'none') continue;
      for (const sw of this._shockwaves) {
        let dx = Math.abs(sw.pos.x - c.pos.x);
        let dy = Math.abs(sw.pos.y - c.pos.y);
        if (dx > this.bounds.width  / 2) dx = this.bounds.width  - dx;
        if (dy > this.bounds.height / 2) dy = this.bounds.height - dy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (Math.abs(dist - sw.radius) <= MINE.shockwaveKillBand + c.radius) {
          if (c.hit()) { this._spawnCivilianExplosion(c.pos); playCivilianDestroy(); }
          else playCivilianWarp();
          break;
        }
      }
    }
    this._civilians = this._civilians.filter(c => !c.dead);

    // Comets vs free civilians.
    for (const c of this._civilians) {
      if (c.attached || c.warpPhase !== 'none') continue;
      for (const comet of this._comets) {
        if (circlesOverlap(comet, c, this.bounds)) {
          if (c.hit()) { this._spawnCivilianExplosion(c.pos); playCivilianDestroy(); }
          else playCivilianWarp();
          break;
        }
      }
    }
    this._civilians = this._civilians.filter(c => !c.dead);

    // Level complete: all required asteroids, enemies, drones, stealth, bombers, doppels, bosses (death sequence finished), mines and comets cleared, and every beacon sprung and its wave beaten.
    if (this._state === 'playing' &&
        this.asteroids.filter(a => !a.optional).length === 0 &&
        this._enemies.length === 0 &&
        this._pendingEnemySpawns.length === 0 &&
        this._arrivals.every(a => a.landed) &&
        this._drones.length === 0 &&
        this._stealth.length === 0 &&
        this._bombers.length === 0 &&
        this._doppels.length === 0 &&
        this._bosses.length === 0 &&
        this._missiles.length === 0 &&
        this._mines.length === 0 &&
        this._comets.length === 0 &&
        this._beacons.length === 0) {
      this._state = 'levelcomplete';
      this._exitWormhole = this._spawnExitWormhole();
      playMusic('victory');
    }

    // Exit wormhole: player navigates to it to trigger the exit animation.
    if (this._state === 'levelcomplete' && this._exitWormhole) {
      this._exitWormhole.update(dt);
      if (!this.ship.dead && circlesOverlap(this.ship, this._exitWormhole, this.bounds)) {
        this.ship.vel = { x: 0, y: 0 };
        this._exitTimer = 0;
        // The ship slides from where it touched the rim to the wormhole centre
        // (the short way across a wrap edge) while it shrinks.
        this._exitFrom  = { x: this.ship.pos.x, y: this.ship.pos.y };
        this._exitDelta = this._wrappedDelta(this.ship.pos, this._exitWormhole.pos);
        this._state = 'exiting';
        for (const c of this._civilians.filter(c => c.attached)) {
          this._score += c.reward;
        }
        this._civilians = this._civilians.filter(c => !c.attached);
        this.ship.radius = SHIP.size * 0.7;
        playWarpOut();
        stopThrust();
        stopSalvageHum();
        this._wasThrusting = false;
      }
    }
  }

  render() {
    this._renderScene();
    if (this._paused) this._renderPause(this.ctx);
    if (this._jumpPicker) this._renderJumpPicker(this.ctx);
  }

  _renderScene() {
    const { ctx } = this;

    if (this._state === 'splash')   { this._renderSplash(ctx);   return; }
    if (this._state === 'intro')    { this._intro.render(ctx);   return; }
    if (this._state === 'gameover') { this._renderGameOver(ctx); return; }
    if (this._state === 'station')  { this._renderStation(ctx);  return; }
    if (this._state === 'entering') { this._renderEntering(ctx); return; }
    if (this._state === 'exiting')  { this._renderExiting(ctx);  return; }

    ctx.fillStyle = CANVAS.background;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

    ctx.save(); // shake + world camera (boss arena); restored before the HUD
    this._applyShake(ctx);
    this.starfield.draw(ctx, this._starZoom());
    this._applyCamera(ctx);
    for (const pc of this._plasmaClouds) pc.draw(ctx, this.bounds);

    ctx.strokeStyle = CANVAS.stroke;
    ctx.lineWidth = CANVAS.lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (!this.ship.dead) {
      const hidden =
        this._invulnTimer > 0 &&
        Math.floor((INVULN.invulnDuration - this._invulnTimer) / INVULN.blinkInterval) % 2 !== 0;
      const plasmaWarn = this._plasmaExposure >= PLASMACLOUD.warnTime;
      // 0 at warning start → 1 at death; drives flash rate and countdown ring.
      const warnT = plasmaWarn
        ? (this._plasmaExposure - PLASMACLOUD.warnTime) / (PLASMACLOUD.killTime - PLASMACLOUD.warnTime)
        : 0;
      if (!hidden) {
        const flashHz = PLASMACLOUD.warnFlashMin + (PLASMACLOUD.warnFlashMax - PLASMACLOUD.warnFlashMin) * warnT;
        ctx.save();
        if (plasmaWarn && Math.floor(this._plasmaExposure * flashHz * 2) % 2 === 0) {
          ctx.strokeStyle = PLASMACLOUD.warnColor;
        }
        this.ship.draw(ctx);
        ctx.restore();
        for (const c of this._civilians.filter(c => c.attached)) {
          const ox = this.ship.pos.x + Math.cos(c.orbitAngle) * CIVILIAN.orbitRadius;
          const oy = this.ship.pos.y + Math.sin(c.orbitAngle) * CIVILIAN.orbitRadius;
          ctx.save();
          ctx.strokeStyle = 'rgba(68,255,136,0.35)';
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 4]);
          ctx.beginPath();
          ctx.moveTo(this.ship.pos.x, this.ship.pos.y);
          ctx.lineTo(ox, oy);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
          c.drawAt(ctx, ox, oy);
        }
      }
      if (this._inPlasma) {
        ctx.save();
        ctx.fillStyle    = plasmaWarn ? PLASMACLOUD.warnColor : PLASMACLOUD.arcColor;
        ctx.font         = '11px "Courier New", monospace';
        ctx.textAlign    = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(
          plasmaWarn ? 'PLASMA CRITICAL' : 'WEAPONS OFFLINE',
          this.ship.pos.x, this.ship.pos.y + PLASMACLOUD.labelOffset,
        );
        if (plasmaWarn) {
          // Countdown ring shrinks from full circle to nothing at death.
          ctx.strokeStyle = PLASMACLOUD.warnColor;
          ctx.lineWidth   = 2;
          ctx.beginPath();
          ctx.arc(
            this.ship.pos.x, this.ship.pos.y,
            SHIP.size + 14,
            -Math.PI / 2,
            -Math.PI / 2 + (1 - warnT) * Math.PI * 2,
          );
          ctx.stroke();
        }
        ctx.restore();
      }
    } else if (this._warpPhase !== 'none') {
      const dur = this._warpPhase === 'out' ? WARP.outDuration : WARP.inDuration;
      const t   = Math.min(this._warpTimer / dur, 1);
      // Warp-out: ship shrinks (1→0); warp-in: ship grows (0→1).
      const shipScale = this._warpPhase === 'out' ? 1 - t : t;

      // Ship hull + attached civilians, all scaled around the ship centre.
      if (shipScale > 0.01) {
        ctx.save();
        ctx.translate(this.ship.pos.x, this.ship.pos.y);
        ctx.scale(shipScale, shipScale);
        ctx.translate(-this.ship.pos.x, -this.ship.pos.y);
        this.ship.draw(ctx);
        for (const c of this._civilians.filter(c => c.attached)) {
          const ox = this.ship.pos.x + Math.cos(c.orbitAngle) * CIVILIAN.orbitRadius;
          const oy = this.ship.pos.y + Math.sin(c.orbitAngle) * CIVILIAN.orbitRadius;
          c.drawAt(ctx, ox, oy);
        }
        ctx.restore();
      }

      // Expanding cyan ring that fades out — same pattern for both phases.
      ctx.save();
      ctx.strokeStyle = WARP.color;
      ctx.lineWidth   = 2;
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.beginPath();
      ctx.arc(this.ship.pos.x, this.ship.pos.y, WARP.ringMaxRadius * t, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = (1 - t) * 0.5;
      ctx.beginPath();
      ctx.arc(this.ship.pos.x, this.ship.pos.y, WARP.ringMaxRadius * 0.55 * t, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Comet trail particles drawn before entities so the head renders on top.
    for (const p of this._cometTrail) {
      ctx.globalAlpha = (1 - p.age / p.maxAge) ** 0.8;
      ctx.fillStyle   = p.color;
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    this._renderArrivals(ctx);
    for (const a of this.asteroids) a.draw(ctx, this.bounds);
    for (const s of this._salvage) s.draw(ctx, this.bounds);
    this._renderSalvageBeam(ctx);
    for (const b of this._beacons) b.draw(ctx, this.bounds);
    for (const c of this._cargos) c.draw(ctx, this.bounds);
    for (const c of this._civilians) {
      if (!c.attached) c.draw(ctx, this.bounds);
    }
    for (const e of this._enemies) e.draw(ctx, this.bounds);
    for (const d of this._drones) d.draw(ctx, this.bounds);
    for (const s of this._stealth) s.draw(ctx, this.bounds);
    for (const bm of this._bombers) bm.draw(ctx, this.bounds);
    for (const d of this._doppels) d.draw(ctx, this.bounds);
    for (const b of this._bosses) b.draw(ctx, this.bounds);
    this._drawShields(ctx, this._shieldOwners());

    // Hostile death: flash rings, then hull debris fading out.
    ctx.save();
    ctx.strokeStyle = CANVAS.stroke;
    for (const f of this._flashes) {
      const t = f.age / EXPLOSION.flashDuration;
      ctx.globalAlpha = 1 - t;
      ctx.lineWidth = 2;
      drawAtWrappedPositions(f.pos, f.radius, this.bounds, (x, y) => {
        ctx.beginPath();
        ctx.arc(x, y, f.radius * (0.4 + 0.6 * t), 0, Math.PI * 2);
        ctx.stroke();
      });
    }
    ctx.lineWidth = CANVAS.lineWidth;
    for (const d of this._debris) {
      ctx.globalAlpha = (1 - d.age / (d.maxAge ?? EXPLOSION.debrisMaxAge)) ** 1.5;
      ctx.strokeStyle = d.color;
      const cos = Math.cos(d.angle);
      const sin = Math.sin(d.angle);
      drawAtWrappedPositions(d.pos, 30, this.bounds, (x, y) => {
        ctx.beginPath();
        ctx.moveTo(x + cos * d.a.x - sin * d.a.y, y + sin * d.a.x + cos * d.a.y);
        ctx.lineTo(x + cos * d.b.x - sin * d.b.y, y + sin * d.b.x + cos * d.b.y);
        ctx.stroke();
      });
    }
    ctx.restore();

    // Stealth death fragments — purple, fading out.
    ctx.save();
    ctx.strokeStyle = STEALTH.color;
    for (const f of this._stealthFragments) {
      ctx.globalAlpha = (1 - f.age / STEALTH.fragMaxAge) ** 1.5;
      const cos = Math.cos(f.angle);
      const sin = Math.sin(f.angle);
      const toWorld = ({ x, y }) => ({
        x: f.pos.x + cos * x - sin * y,
        y: f.pos.y + sin * x + cos * y,
      });
      drawAtWrappedPositions(f.pos, 20, this.bounds, (wx, wy) => {
        const dx = wx - f.pos.x;
        const dy = wy - f.pos.y;
        const a0 = toWorld(f.points[0]);
        const a1 = toWorld(f.points[1]);
        ctx.beginPath();
        ctx.moveTo(a0.x + dx, a0.y + dy);
        ctx.lineTo(a1.x + dx, a1.y + dy);
        ctx.stroke();
      });
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Bomber death fragments — orange, fading out.
    ctx.save();
    ctx.strokeStyle = BOMBER.color;
    for (const f of this._bomberFragments) {
      ctx.globalAlpha = (1 - f.age / BOMBER.fragMaxAge) ** 1.5;
      const cos = Math.cos(f.angle);
      const sin = Math.sin(f.angle);
      const toWorld = ({ x, y }) => ({
        x: f.pos.x + cos * x - sin * y,
        y: f.pos.y + sin * x + cos * y,
      });
      drawAtWrappedPositions(f.pos, BOMBER.radius, this.bounds, (wx, wy) => {
        const dx = wx - f.pos.x;
        const dy = wy - f.pos.y;
        const a0 = toWorld(f.points[0]);
        const a1 = toWorld(f.points[1]);
        ctx.beginPath();
        ctx.moveTo(a0.x + dx, a0.y + dy);
        ctx.lineTo(a1.x + dx, a1.y + dy);
        ctx.stroke();
      });
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Missiles — small yellow filled arrowhead.
    ctx.save();
    ctx.fillStyle = BOMBER.missile.color;
    for (const m of this._missiles) {
      const r   = BOMBER.missile.radius;
      const cos = Math.cos(m.angle);
      const sin = Math.sin(m.angle);
      ctx.beginPath();
      ctx.moveTo(m.pos.x + cos * r * 2.5,                      m.pos.y + sin * r * 2.5);
      ctx.lineTo(m.pos.x - cos * r * 1.5 - sin * r * 2,        m.pos.y - sin * r * 1.5 + cos * r * 2);
      ctx.lineTo(m.pos.x - cos * r * 1.5 + sin * r * 2,        m.pos.y - sin * r * 1.5 - cos * r * 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();


    for (const bh of this._blackholes) bh.draw(ctx, this.bounds);
    for (const m of this._mines) m.draw(ctx, this.bounds);
    for (const c of this._comets) c.draw(ctx);

    ctx.fillStyle = CANVAS.stroke;
    for (const b of this.bullets) b.draw(ctx);

    // Enemy bullets: red unless the shooter set its own colour (doppels).
    for (const b of this._enemyBullets) {
      ctx.fillStyle = b.color ?? ENEMY.color;
      ctx.beginPath();
      ctx.arc(b.pos.x, b.pos.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const c of this._coins) {
      let alpha = 1;
      if (c.age >= COIN.pulseFast) {
        alpha = 0.5 + 0.5 * Math.sin(c.age * COIN.pulseFastFreq);
      } else if (c.age >= COIN.pulseStart) {
        alpha = 0.5 + 0.5 * Math.sin(c.age * COIN.pulseSlowFreq);
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(c.pos.x, c.pos.y);
      ctx.scale(Math.abs(Math.cos(c.rotAngle)), 1);
      ctx.fillStyle = COIN.color;
      ctx.beginPath();
      ctx.arc(0, 0, COIN.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COIN.shine;
      ctx.beginPath();
      ctx.arc(0, 0, COIN.radius * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const p of this._coinParticles) {
      ctx.globalAlpha = (1 - p.age / p.maxAge) ** 1.5;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Platinum: silver spinning coin.
    for (const p of this._platinum) {
      let alpha = 1;
      if (p.age >= PLATINUM.pulseFast) {
        alpha = 0.5 + 0.5 * Math.sin(p.age * PLATINUM.pulseFastFreq);
      } else if (p.age >= PLATINUM.pulseStart) {
        alpha = 0.5 + 0.5 * Math.sin(p.age * PLATINUM.pulseSlowFreq);
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.pos.x, p.pos.y);
      ctx.scale(Math.abs(Math.cos(p.rotAngle)), 1);
      ctx.fillStyle = PLATINUM.color;
      ctx.beginPath();
      ctx.arc(0, 0, PLATINUM.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PLATINUM.shine;
      ctx.beginPath();
      ctx.arc(0, 0, PLATINUM.radius * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const p of this._platinumParticles) {
      ctx.globalAlpha = (1 - p.age / p.maxAge) ** 1.5;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dilithium: cyan diamond crystal.
    for (const d of this._dilithium) {
      let alpha = 1;
      if (d.age >= DILITHIUM.pulseFast) {
        alpha = 0.5 + 0.5 * Math.sin(d.age * DILITHIUM.pulseFastFreq);
      } else if (d.age >= DILITHIUM.pulseStart) {
        alpha = 0.5 + 0.5 * Math.sin(d.age * DILITHIUM.pulseSlowFreq);
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(d.pos.x, d.pos.y);
      ctx.rotate(d.rotAngle);
      const r = DILITHIUM.radius;
      ctx.fillStyle = DILITHIUM.color;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.6, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = DILITHIUM.shine;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.5);
      ctx.lineTo(r * 0.3, 0);
      ctx.lineTo(0, r * 0.5);
      ctx.lineTo(-r * 0.3, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    for (const p of this._hitParticles) {
      ctx.globalAlpha = (1 - p.age / p.maxAge) ** 1.5;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const p of this._splinterParticles) {
      ctx.globalAlpha = (1 - p.age / p.maxAge) ** 1.5;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Shockwaves: expanding ring with fading glow.
    for (const sw of this._shockwaves) {
      const t = sw.radius / sw.maxRadius;
      const alpha = 1 - t;
      drawAtWrappedPositions(sw.pos, sw.radius, this.bounds, (wx, wy) => {
        ctx.save();
        ctx.globalAlpha = alpha * 0.35;
        ctx.strokeStyle = MINE.shockwaveColor;
        ctx.lineWidth   = 10;
        ctx.beginPath();
        ctx.arc(wx, wy, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth   = 2;
        ctx.beginPath();
        ctx.arc(wx, wy, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });
    }

    if (this._state === 'levelcomplete' && this._exitWormhole) {
      this._exitWormhole.draw(ctx, 1);
    }

    ctx.restore(); // world camera
    this._renderHUD(ctx);
  }
}
