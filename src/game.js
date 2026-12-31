import { LOOP, CANVAS, ASTEROID, INVULN, HUD, COIN, PLATINUM, DILITHIUM, FRAGMENT, WARP, WORMHOLE, PAUSE, TITLE_MENU, SETTINGS, EXPLOSION, SHIP, BULLET, MAGNET, ENEMY, STEALTH, BOMBER, DRONE, DOPPEL, MINE, MULLIGAN, REWIND, BLACKHOLE, CIVILIAN, PLASMACLOUD, SALVAGE, BEACON, SHIELD, BOSS, ARENA, DEV_JUMP, DEV_HELP, JUICE, ARRIVAL } from './config.js';
import UPGRADES from './upgrades.json';
import { version } from '../package.json'; // shown on the title screen; Vite inlines only this field
import { getLevel, LEVELS } from './levels.js';
import { Intro } from './intro.js';
import { Ship } from './entities/ship.js';
import { Bullet } from './entities/bullet.js';
import { Asteroid } from './entities/asteroid.js';
import { Enemy } from './entities/enemy.js';
import { Drone } from './entities/drone.js';
import { Mulligan, drawHourglass } from './entities/mulligan.js';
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
import { keyHint, padInUse } from './utils/prompts.js';
import { circlesOverlap, wrappedDelta } from './utils/collision.js';
import { drawAtWrappedPositions, drawPolygon, wrap } from './utils/canvas.js';
import {
  playFire, playBang, playExplosion, playEnemyExplosion, playHit, playShieldHit, playShieldPop, playShieldBounce,
  playCoinCollect, playCargoDestroy, playEnemyFire, playStealthFire, playStealthDestroy, playDroneDestroy,
  playDoppelFire, playDoppelLearn, playBossPhase, playBugle, playWhipCrack, playRockVent, playLasso, playTetherSnap,
  playChomp, playGrind, playBelch, playGutBurst, playGulp, playGravityPull, playGravityPush, playGravityWarn,
  playImplode, playMissileLaunch, playMissileExplode, playBomberDestroy, playWarpOut, playWarpIn, playRiftOpen,
  playCivilianWarp, playCivilianDestroy, playCivilianAttach, playSalvageComplete, startSalvageHum,
  stopSalvageHum, setSalvageHumProgress, playBeaconPing, playBeaconSpring, playBeaconJackpot, playMenuNav,
  playMenuSelect, playArenaExpand, playSparkCrackle, playShellBreak, playBeamCharge, playBeamLock, playKaching,
  playCoinDrain, playDebtStamp, playDebtTick, startThrust, stopThrust,
  playRewindLock, playRewindTick, playRegrown, playMulliganOpen, playMulliganDestroy,
  playMulliganBurnout, playMulliganFizzle,
  playDryFire,
  playDoorsClose, playStoneKnock, playScreech, playBell, playHymnNote, playSermon, playOrganOpen, playEyeOpen, playWince, playOrder, playChildFree, playLastLight, playPulpitShield,
} from './audio.js';
import { withEnding } from './ending.js';
import { playMusic, stopMusic, setMusicLevel, hasTrack, musicClock, currentMusic } from './music.js';
import { withStation, LAUNCH_DOOR } from './station.js';
import { withEffects } from './effects.js';
import { withRewind } from './rewind.js';
import { withBrood, BITE_SPARES } from './brood.js';
import { withShipShield } from './ship-shield.js';
import { withHeat } from './heat.js';
import { withSave } from './save.js';
import { withTimeline } from './timeline.js';
import { withPortal } from './portal.js';
import { withSettings } from './settings.js';
import { withNightmare, menuItemY } from './nightmare.js';
import { setNightmare, hostileHp, bossHp } from './difficulty.js';
import { withWalls } from './walls.js';
import { withHull } from './hull.js';

// Sounds a boss can ask for with an { type: 'sfx', name, args? } event.
const BOSS_SOUNDS = {
  whipCrack:  playWhipCrack,
  bugle:      playBugle,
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
  doorsClose:  playDoorsClose,
  hymnNote:    playHymnNote,
  sermon:      playSermon,
  stoneKnock:  playStoneKnock,
  screech:     playScreech,
  bell:        playBell,
  gun:         () => playFire(1),
  organOpen:   playOrganOpen,
  eyeOpen:     playEyeOpen,
  order:       playOrder,
  childFree:   playChildFree,
  lastLight:   playLastLight,
  wince:       playWince,
  riftOpen:    playRiftOpen,
  warpIn:      playWarpIn,
  hit:         playHit,
  rewindLock:  playRewindLock,
  rewindTick:  playRewindTick,
  regrown:     playRegrown,
  mulliganBurnout: playMulliganBurnout,
  bounce:      playShieldBounce,
  shieldUp:    () => playPulpitShield(true),
  shieldDown:  () => playPulpitShield(false),
};

// Spawn types _placeEntry builds besides asteroid sizes (enemy and boss always go through the pending queue).
// Placed hostiles: with no spawn times they still warp in at the start (ARRIVAL.startMinTime).
const WARP_IN_TYPES = ['stealth', 'drone', 'bomber', 'doppel', 'mulligan'];
const PLACED_TYPES = ['cargo', 'salvage', 'mine', 'comet', 'blackhole', 'plasmacloud', 'beacon', 'civilian', 'stealth', 'drone', 'bomber', 'doppel', 'mulligan'];

export class Game extends withEnding(withStation(withRewind(withSettings(withNightmare(withSave(withTimeline(withPortal(withHull(withWalls(withBrood(withShipShield(withHeat(withEffects(class {})))))))))))))) {
  // opts.startLevel: begin every new game on this level (dev/testing; see main.js).
  constructor(canvas, { startLevel } = {}) {
    super();
    this._startLevel = startLevel;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.canvas.width = CANVAS.width;
    this.canvas.height = CANVAS.height;

    this.starfield = new Starfield();
    this.input = new Input();
    const pauseAway = () => { if (!this._paused && PAUSE.states.includes(this._state)) this._pause(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) pauseAway(); });
    window.addEventListener('blur', pauseAway);
    window.addEventListener('gamepaddisconnected', () => { if (padInUse()) pauseAway(); }); // flat battery
    this._loadSlot(); // _saves: the runs CONTINUE would load, or null (src/save.js)
    this._loadNightmare(); // _nightmareState: has the campaign been finished (src/nightmare.js)
    this._loadTimeline(); // _timelineTier: PAY IT BACKWARD, which outlives runs (src/timeline.js)
    this._menuIndex = 0;

    this._resetGame(); // every other per-run field gets its first value there
    this._state = 'splash';

    this._devMode = false;
    this._devHelp = false;   // Shift+H: the list of dev keys is up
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

    this._guard(() => this.input.poll({ flying: this._flying(), focused: document.hasFocus() }));

    // Split a long frame into short updates, so fast things can't pass through each other.
    const steps = Math.max(1, Math.ceil(dt / LOOP.maxStep));
    this._guard(() => { for (let i = 0; i < steps; i++) this.update(dt / steps); });
    this._guard(() => this.render());
  }

  // The ship is on screen and no menu or panel is: what a controller's B button and stick do depends on it.
  _flying() {
    return !this._paused && !this._devHelp && !this._jumpPicker
      && ['playing', 'levelcomplete', 'entering', 'exiting'].includes(this._state);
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
    const item = this._titleItems()[this._menuIndex];
    if (item.action === 'continue') {
      this._continueRun();
    } else if (item.action === 'continueNightmare') {
      this._continueRun(true);
    } else if (item.action === 'campaign' || item.action === 'nightmare') {
      this._resetGame(undefined, { nightmare: item.action === 'nightmare' });
      // The intro plays when the campaign starts on level 1 (not for ?level=N in dev).
      if (this._level === 1) { this._takeHeadStart(); this._startIntro(); }
      else this._startStation();
    } else if (item.action === 'settings') {
      this._openSettings();
    }
  }

  // Step the title menu selection by dir (±1), skipping disabled items.
  _stepMenu(dir) {
    const items = this._titleItems();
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
      if (this._headStart) this._startHandout();
      else this._startStation();
    }
  }

  _updateSplash(dt, pausePressed) {
    if (this._updateReveal(dt, pausePressed)) return; // the menu can't be used yet
    if (this._settings) { this._updateSettings(pausePressed); return; }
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

    if (this._reveal) this._reveal.drawMenu(ctx);
    else if (!this._settings) this._titleItems().forEach(({ label, disabled, action, color, dimColor }, i, items) => {
      const y = menuItemY(i, items.length);
      const selected = i === this._menuIndex;
      ctx.fillStyle = disabled ? TITLE_MENU.disabledColor
                    : selected ? color ?? CANVAS.stroke : dimColor ?? TITLE_MENU.dimColor;
      ctx.fillText(label, cx, y);
      if (selected) {
        const w = ctx.measureText(label).width;
        ctx.fillText('>', cx - w / 2 - 20, y);
      }
      if (action === 'continue' || action === 'continueNightmare') {
        const { level, score, lives } = this._slot(action === 'continueNightmare');
        ctx.save();
        ctx.font = TITLE_MENU.savedFont;
        ctx.fillStyle = TITLE_MENU.savedColor;
        ctx.fillText(`LEVEL ${level}  ·  § ${score}  ·  ${lives} ${lives === 1 ? 'LIFE' : 'LIVES'}`, cx, y + TITLE_MENU.savedY);
        ctx.restore();
      }
    });

    ctx.font = TITLE_MENU.hintFont;
    ctx.fillStyle = TITLE_MENU.hintColor;
    if (!this._reveal) ctx.fillText(keyHint(this._settings ? SETTINGS.hint : TITLE_MENU.hint), cx, CANVAS.height + TITLE_MENU.hintY);

    ctx.font = TITLE_MENU.versionFont;
    ctx.fillStyle = TITLE_MENU.versionColor;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`v${version}`, CANVAS.width - TITLE_MENU.versionPad, CANVAS.height - TITLE_MENU.versionPad);
    this._renderDevTag(ctx);
    if (this._devMode) this._renderDevUnlocks(ctx);
    if (this._settings) this._renderSettings(ctx);
    if (this._reveal) this._reveal.drawChunk(ctx);
    ctx.restore();
  }

  // Dev mode, title screen: the doors this browser remembers from earlier runs.
  _renderDevUnlocks(ctx) {
    const kept = [];
    if (this._timelineTier !== null) kept.push(`PAY IT BACKWARD LEVEL ${this._timelineTier + 1}`);
    if (this._portalOpened) kept.push('DO NOT OPEN. EVER.');
    if (this._nightmareState) kept.push('NIGHTMARE');
    ctx.save();
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'top';
    ctx.font         = HUD.devTagFont;
    ctx.fillStyle    = HUD.devTagColor;
    ctx.fillText(kept.length ? `UNLOCKED: ${kept.join(', ')}  (SHIFT+U CLEARS)` : 'NO UNLOCKS FROM EARLIER RUNS',
      CANVAS.width / 2, HUD.scorePadding + HUD.devLineGap);
    ctx.restore();
  }

  // A boss is moving the ship itself: no controls, no guns, no dying (the Inquisitor's beam).
  _shipGripped() { return this._bosses.some(b => b.gripping && !b.dying); }

  // gripped: a boss that has the ship is taking the life itself ('loseLife'). It keeps the
  // ship, so there's no warping out, unless that was the last life.
  _killShip({ gripped = false } = {}) {
    if (this._shipGripped() && !gripped) return;
    if (this._bosses.some(b => b.sparesShip)) return; // the end of the Truth Engine's fight
    stopThrust();
    stopSalvageHum();
    this._wasThrusting = false;
    this._lives -= 1;
    if (this._lives <= 0) {
      stopMusic();
      playExplosion();
      this._clearField({ keepBackdrop: true });
      this._fragments = Ship.explode(this.ship, FRAGMENT);
      this._particles = this._spawnParticles(this.ship);
      this.ship.radius = SHIP.size * 0.7;
      this.ship.dead = true;
      if (this._rewindReady && this._snapshot) this._startRewind(); // the DO-OVER door (src/rewind.js)
      else this._state = 'gameover';
    } else if (gripped) {
      playExplosion();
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
    if (this._hull) return this._hull.respawn(); // the last checkpoint inside the Architect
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

  // Empty the field: every hostile, hazard, pickup and effect, and the banners that go with
  // them. The one place per-level state is initialised, for a new game, a new level and GAME
  // OVER, so add new state arrays here. keepBackdrop: GAME OVER leaves the rocks, black holes
  // and plasma clouds drifting behind the text, seen through the same camera.
  _clearField({ keepBackdrop = false } = {}) {
    if (!keepBackdrop) {
      this.asteroids     = [];
      this._blackholes   = [];
      this._plasmaClouds = [];
      this._arena        = null; // boss arena pull-back: { t } once the world has grown (see _expandArena)
      this.bounds        = { width: CANVAS.width, height: CANVAS.height };
      this._hull         = null; // the Architect's ship while the player is inside it (src/hull.js)
      this._hullBoss     = null;
      this._hullCam      = null; // { x, y, zoom }: the camera that follows the ship there
      this._shake        = 0;    // px of rock-break screen shake, decaying (JUICE.shake)
      this._shakeT       = 0;    // shake clock (freezes while paused)
    }
    this.ship.drawScale      = 1;
    this.ship.shield         = null; // the player's bubble (src/ship-shield.js), filled at launch
    this._clearHeat();               // the cannon's (src/heat.js)
    this.bounds.walls        = null; // energized walls (src/walls.js)
    this._wallZaps           = [];   // flares where something hit one
    // Hostiles and what they fire
    this._enemies            = [];
    this._enemyBullets       = [];
    this._drones             = [];
    this._stealth            = [];
    this._bombers            = [];
    this._missiles           = [];
    this._doppels            = [];
    this._mulligans          = [];
    this._bosses             = [];
    this._brood              = []; // the Queen's child, fighting for the player (src/brood.js)
    this._broodCharge        = 0;  // s until one can be called
    this._broodDeny          = 0;  // s the icon shows it can't be, yet
    this._exitAt             = null; // where a freed boss left: the exit opens there
    this._exitMusic          = null; // ... and the tune it left playing, if not the victory one
    this._exitWormhole       = null; // the way out: open once the level is clear, or early (_checkExit)
    this._bossBar            = null; // HP bar state (see _updateBossBar)
    this._bossMessage        = null; // { text, prefix, timer } boss taunt banner
    this._pendingEnemySpawns = [];
    this._arrivals           = []; // delayed spawns foreshadowing their arrival (rift / flare)
    // Everything else in play
    this.bullets             = [];
    this._cargos             = [];
    this._salvage            = [];
    this._salvageMessage     = null; // { text, timer } data-core banner
    this._beacons            = [];
    this._civilians          = [];
    this._mines              = [];
    this._shockwaves         = [];
    this._comets             = [];
    this._cometTrail         = [];
    this._inPlasma           = false;
    this._plasmaExposure     = 0;
    // Pickups
    this._coins              = [];
    this._platinum           = [];
    this._dilithium          = [];
    this._coinChain          = 0;    // pickups chained so far (JUICE.coinChain)
    this._coinChainTimer     = 0;    // s left to extend the chain
    // Effects (src/effects.js)
    this._fragments          = []; // the ship's hull, on GAME OVER
    this._particles          = []; // ... and its explosion
    this._platinumParticles  = [];
    this._hitParticles       = [];
    this._splinterParticles  = [];
    this._stealthFragments   = [];
    this._bomberFragments    = [];
    this._debris             = []; // hostile death: spinning hull segments
    this._flashes            = []; // hostile death: brief white flash rings
    this._slowMo             = 0;  // real s left of the boss-death slow-mo
    this._hitStop            = 0;  // real s of hit-stop left (JUICE.hitStop)
  }

  // level: where the new game starts. Defaults to 1 (or ?level=N in dev);
  // the Shift+0 dev shortcut passes 0 for the LEVEL_ZERO sandbox.
  // nightmare: a run of NIGHTMARE CAMPAIGN.
  _resetGame(level = this._startLevel ?? 1, { nightmare = false } = {}) {
    this._nightmare = nightmare;
    setNightmare(nightmare); // src/difficulty.js: health, wherever things are built
    this._reveal = null;     // the scene that adds it to the title menu (src/nightmare.js)
    stopThrust();
    stopSalvageHum();
    stopMusic();
    this._wasThrusting = false;
    this._ending = null; // the end of the campaign (src/ending.js)
    this._intro = null; // campaign intro while _state === 'intro' (src/intro.js)
    this.ship = new Ship(CANVAS.width / 2, CANVAS.height / 2);
    this._clearField();
    this._paused              = false; // pause overlay (see PAUSE); the state underneath is frozen
    this._pauseIndex          = 0;
    this._saveConfirm         = false; // SAVE & QUIT is asking before replacing another run's save
    this._saveFailed          = false; // ... or the browser wouldn't store it
    this._fromSave            = false; // continued from the save, which goes at the next launch
    this._settings            = null; // the title screen's SETTINGS while open (src/settings.js)
    this._jumpPicker          = null;
    this._devHelp             = false;
    this.ship.radius = SHIP.size * 0.7;
    this._score        = level === 0 ? HUD.sandboxStartBucks : 0;
    this._lives       = HUD.lives;
    this._warpPhase     = 'none'; // 'none' | 'out' | 'in'
    this._warpTimer     = 0;
    this._invulnTimer   = INVULN.invulnDuration;
    this._level         = level;
    this.asteroids = this._spawnInitialAsteroids(this._level);
    this._enterTimer    = 0;
    this._exitTimer     = 0;
    this._exitFrom      = { x: 0, y: 0 }; // ship position when it touched the exit wormhole
    this._exitDelta     = { x: 0, y: 0 }; // wrapped offset from there to the wormhole centre
    this._entryWormhole = null;
    this._earlyExitTold = false; // Dobbs has explained the WORMHOLE EARPLUGS' early exit this run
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
    this._shopMessage      = null; // { text, timer } 'insufficient funds' banner
    this._roomIntro        = null; // { door, age, leaving } the room-intro window, or null
    this._roomIntroQueue   = [];   // doors opened together, waiting their turn in the window
    this._revealedDoors    = {};   // door id → true once shown named (and opened, unless pay-to-open)
    this._paidDoors        = {};   // door id → true once a pay-to-open door is bought open
    this._upgradeState     = {};   // upgrade id → current tier index
    this._rewindReady      = false; // DO-OVER: a rewind is charged
    this._rewindsUsed      = 0;    // rewinds used this run (raises the price)
    this._snapshot         = null; // { level, score, lives } at launch: where a rewind goes back to
    this._tape             = null; // the recording a rewind plays back (src/rewind.js)
    this._rewind           = null; // { phase, t, glitched } while _state === 'rewind'
    this._headStart        = false; // began with money from an earlier timeline (src/timeline.js)
    this._portalRoom       = null; // what is behind DO NOT OPEN. EVER. (src/portal.js); new at each station
    this._handout          = null; // the cinematic that delivers it, while _state === 'timeline'
    this._lifePurchases    = 0;    // extra lives bought this run (raises the price)
    this._fireTimer        = 999;  // time since last shot; 999 allows immediate first shot
    this._fireBuffer       = 0;    // s left on a buffered fire tap (BULLET.fireBuffer)
    this._revealDoors(false); // ?level=N: doors unlocked by earlier levels start revealed
    this._openBasicDoors();
    this._syncTimeline();
    this._syncPortal();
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
    return this._exitOpen() &&
      this._exitWormhole.age >= WORMHOLE.magnetDelay && this._getUpgradeValue('wormholeMagnet');
  }

  // Where the WORMHOLE MAGNET is drawing the pickups: the exit wormhole, or a boss that is
  // passing itself off as one (it keeps them: boss.swallow). Null while it's off.
  _pickupHole() {
    if (this._wormholeMagnetOn()) return this._exitWormhole;
    const fake = this._bosses.find(b => b.lurking && b.lure?.age >= WORMHOLE.magnetDelay);
    return fake && this._getUpgradeValue('wormholeMagnet') ? fake.lure : null;
  }

  // Steer `item` toward `target` when it is within `radius` (shortest toroidal path),
  // faster as it closes in.
  _pullToward(item, target, radius, baseSpeed, dt) {
    const { x: dx, y: dy } = this._wrappedDelta(item.pos, target);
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
    if (def.locked !== undefined && !this._paidDoors[id]) return def.locked; // opening the door is the first upgrade
    return def.levels[tier];
  }

  // ── Pause ──────────────────────────────────────────────────────────────────
  _pause() {
    this._paused     = true;
    this._pauseIndex = 0;
    this._saveConfirm = false;
    this._saveFailed  = false;
    this._dropPresses();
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
    const items = this._pauseItems();
    const n = items.length;
    const before = this._pauseIndex;
    if (this.input.consumeUp())   { this._pauseIndex = (this._pauseIndex - 1 + n) % n; playMenuNav(); }
    if (this.input.consumeDown()) { this._pauseIndex = (this._pauseIndex + 1) % n;     playMenuNav(); }
    if (this._pauseIndex !== before) this._saveConfirm = this._saveFailed = false;
    if (!this.input.consumeFire()) return;
    if (items[this._pauseIndex] === 'RESUME') {
      this._resume();
    } else {
      if (items[this._pauseIndex] === 'SAVE & QUIT') {
        if (!this._saveAndQuit()) return;
        const action = this._nightmare ? 'continueNightmare' : 'continue';
        this._menuIndex = this._titleItems().findIndex((i) => i.action === action);
      }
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
    const items = this._pauseItems();
    items.forEach((label, i) => {
      const selected = i === this._pauseIndex;
      ctx.fillStyle = selected ? PAUSE.itemColor : PAUSE.itemDimColor;
      ctx.fillText(selected ? `> ${label} <` : label, cx, cy + PAUSE.itemY + i * PAUSE.itemSpacing);
    });
    // Hint sits under the menu (the bottom line belongs to the screen underneath).
    ctx.font      = PAUSE.hintFont;
    ctx.fillStyle = PAUSE.hintColor;
    const lastY = cy + PAUSE.itemY + (items.length - 1) * PAUSE.itemSpacing;
    ctx.fillText(keyHint(PAUSE.hint), cx, lastY + PAUSE.hintGap);
    ctx.fillStyle = PAUSE.noteColor;
    ctx.fillText(keyHint(this._pauseNote()), cx, lastY + PAUSE.noteGap);
    ctx.restore();
  }

  // A menu opening over the flight: a thrust from before it isn't an Up press in it.
  _dropPresses() {
    this.input.consumeUp();
    this.input.consumeDown();
    this.input.consumeFire();
  }

  // ── Dev: Shift+J JUMP TO picker ─────────────────────────────────────────────
  // Modal over any state (and over the pause menu). Mid-run the jump keeps score,
  // lives and upgrades; from the title, intro or game over it starts a fresh run.
  _openJumpPicker() {
    const keepRun = !this._ending && !['splash', 'intro', 'timeline', 'gameover'].includes(this._state);
    const level   = keepRun ? Math.min(this._level + 1, LEVELS.length) : 1;
    this._jumpPicker = { level, keepRun };
    this._hushForDevPanel();
  }

  _closeJumpPicker() {
    this._jumpPicker = null;
    this._endDevPanel();
  }

  // A dev panel (the picker, the key list) freezes whatever is under it.
  _hushForDevPanel() {
    this._dropPresses();
    stopThrust();
    stopSalvageHum();
    this._wasThrusting = false;
    setMusicLevel(DEV_JUMP.musicLevel);
    playMenuNav();
  }

  _endDevPanel() {
    this._fireBuffer = 0;
    setMusicLevel(this._paused ? PAUSE.musicLevel : 1);
  }

  // Shift+H opens and closes the list of dev keys, over anything but the picker.
  _toggleDevHelp() {
    this._devHelp = !this._devHelp;
    if (this._devHelp) this._hushForDevPanel();
    else { this._endDevPanel(); playMenuNav(); }
  }

  _updateDevHelp(pausePressed) {
    this._dropPresses();
    if (pausePressed) this._toggleDevHelp();
  }

  _renderDevHelp(ctx) {
    const H = DEV_HELP;
    const J = DEV_JUMP;
    const height = H.titleHeight + H.keys.length * H.rowHeight + H.hintHeight;
    const cx  = CANVAS.width / 2;
    const x   = cx - H.panelWidth / 2;
    const top = (CANVAS.height - height) / 2;
    ctx.save();
    ctx.fillStyle = J.dimColor;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.fillStyle   = J.panelFill;
    ctx.strokeStyle = J.panelStroke;
    ctx.lineWidth   = CANVAS.lineWidth;
    ctx.fillRect(x, top, H.panelWidth, height);
    ctx.strokeRect(x, top, H.panelWidth, height);
    ctx.textBaseline = 'middle';
    ctx.textAlign    = 'center';
    ctx.font      = J.titleFont;
    ctx.fillStyle = J.titleColor;
    ctx.fillText(H.title, cx, top + H.titleHeight / 2);
    ctx.font      = J.hintFont;
    ctx.fillStyle = J.hintColor;
    ctx.fillText(keyHint(H.hint), cx, top + height - H.hintHeight / 2);
    ctx.textAlign = 'left';
    ctx.font      = H.rowFont;
    H.keys.forEach(({ key, does }, i) => {
      const y = top + H.titleHeight + (i + 0.5) * H.rowHeight;
      ctx.fillStyle = H.keyColor;
      ctx.fillText(key, x + H.pad, y);
      ctx.fillStyle = H.doesColor;
      ctx.fillText(does, x + H.pad + H.keyWidth, y);
    });
    ctx.restore();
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
      // Doors from the levels skipped are lit on arrival, as with ?level=N. (Level 0 is the sandbox, with them all.)
      if (this._level > 0) this._revealDoors(false);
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
    ctx.fillText(keyHint(J.hint), cx, cy + J.hintY);
    ctx.restore();
  }

  _startEntering() {
    stopThrust();
    stopSalvageHum();
    this._spendSave();
    this._takeSnapshot();
    this._chargeShipShield();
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

  // storytext: shown at the station instead of the level's own (after a rewind).
  _advanceLevel(storytext) {
    this._level++;
    this._fireBuffer = 0;
    this.starfield = new Starfield();
    this._clearField();
    this.ship.radius = SHIP.size * 0.7;
    this._warpPhase           = 'none';
    this._warpTimer           = 0;
    this.asteroids            = this._spawnInitialAsteroids(this._level);
    this._startStation(storytext);
  }

  // True when nothing stands between the player and the exit but rocks (or nothing at all):
  // everything else is dead, and only rocks are still to arrive. Anything that isn't a rock
  // jams the exit. `waits(p)` picks out pending spawns that are themselves waiting for this.
  _onlyRocksLeft(waits) {
    const rock = (type) => type === 'shielded' || type in ASTEROID.sizes;
    return !this._hostileCount() && !this._missiles.length && !this._mines.length && !this._comets.length && !this._beacons.length &&
      this._pendingEnemySpawns.every(p => waits(p) || rock(p.type)) &&
      this._arrivals.every(a => a.landed || a.kind === 'rift');
  }

  // Opens the exit when the level is clear or, with the WORMHOLE EARPLUGS, once only rocks
  // are left. The level is still being played then: rocks, black holes and clouds stay as
  // dangerous as ever until the player leaves or breaks the last rock.
  _checkExit() {
    if (this._state !== 'playing' || !this._onlyRocksLeft(p => p.lure)) return;
    const clear = this.asteroids.every(a => a.optional) &&
      this._pendingEnemySpawns.every(p => p.lure) && this._arrivals.every(a => a.landed);
    if (!this._exitWormhole) {
      if (!clear && !this._getUpgradeValue('earplugs')) return;
      if (this._springTrap()) return;
      this._exitWormhole = this._spawnExitWormhole();
      playMusic(this._exitMusic ?? 'victory');
      if (!clear && !this._earlyExitTold && !this._bossMessage) {
        this._earlyExitTold = true;
        this._bossMessage = { prefix: WORMHOLE.earlyPrefix, text: WORMHOLE.earlyMessage, timer: BOSS.banner.messageDuration };
      }
    }
    if (clear) this._state = 'levelcomplete';
  }

  // The player can fly into the exit wormhole now.
  _exitOpen() {
    return !!this._exitWormhole && (this._state === 'playing' || this._state === 'levelcomplete');
  }

  // Nothing left to shoot, but more to come: skip the wait. Every timer moves by the same amount,
  // so what follows keeps its spacing. Wrecks count as something to do: cutting one open takes
  // peace and quiet. Once the exit is open the player can leave, so there's no hurry.
  _hurryNextWave() {
    if (this._exitWormhole || this._salvage.length || !this.asteroids.every(a => a.optional)) return;
    if (!this._onlyRocksLeft(() => true) || this._arrivals.some(a => !a.landed)) return;
    const next = Math.min(...this._pendingEnemySpawns.map(p => p.timer)); // Infinity: a boss waiting for its cue
    if (next <= ARRIVAL.nextWave || next === Infinity) return;
    for (const p of this._pendingEnemySpawns) p.timer -= next - ARRIVAL.nextWave;
  }

  // Only rocks are left, and a boss with `last` was waiting for that: it now warps in like any other.
  _callLast() {
    if (this._state !== 'playing' || !this._pendingEnemySpawns.some(p => p.last)) return;
    if (!this._onlyRocksLeft(p => p.last)) return;
    this._pendingEnemySpawns = this._pendingEnemySpawns.map(p => {
      if (!p.last) return p;
      const { minSpawnTime: min = BOSS.minSpawnTime, maxSpawnTime: max = BOSS.maxSpawnTime } = p;
      return { ...p, last: false, timer: min + Math.random() * (max - min) };
    });
  }

  // The exit is about to open, but a boss with `lure` was waiting for that: it turns up where
  // the exit would, looking like it, and the level goes on.
  _springTrap() {
    const trap = this._pendingEnemySpawns.find(p => p.lure);
    if (!trap) return false;
    this._pendingEnemySpawns = this._pendingEnemySpawns.filter(p => p !== trap);
    const { x, y } = this._spawnExitWormhole().pos;
    this._spawnHostile('boss', x, y, trap);
    return true;
  }

  // A short flight from the ship, and clear of any black hole.
  _spawnExitWormhole() {
    const distance = (from, to) => {
      const d = this._wrappedDelta(from, to);
      return Math.hypot(d.x, d.y);
    };
    const tooClose = (at) => distance(this.ship.pos, at) < WORMHOLE.safeDistance;
    if (this._exitAt && !tooClose(this._exitAt)) return new Wormhole(this._exitAt.x, this._exitAt.y);
    let at, tries = 0, good;
    do {
      at = { x: Math.random() * this.bounds.width, y: Math.random() * this.bounds.height };
      good = distance(this.ship.pos, at) <= WORMHOLE.nearDistance &&
        this._blackholes.every(bh => distance(bh.pos, at) >= WORMHOLE.holeClearance);
    } while (tooClose(at) || (!good && ++tries < WORMHOLE.placeTries));
    return new Wormhole(at.x, at.y);
  }

  _updateEntering(dt) {
    this.input.consumeFire(); // drain so Space pressed during animation doesn't queue a shot
    this.input.consumeDown();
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
      this._renderShipShield(ctx);
      ctx.restore();
    }

    this._renderHUD(ctx);
  }

  _updateExiting(dt) {
    this.input.consumeDown();
    this._exitTimer += dt;
    this._exitWormhole.update(dt);
    for (const a of this.asteroids) a.update(dt, this.bounds); // left behind by an early exit
    const t    = Math.min(this._exitTimer / WORMHOLE.exitDuration, 1);
    const pull = 1 - Math.pow(1 - t, WORMHOLE.exitPullPower);
    this.ship.pos.x = this._exitFrom.x + this._exitDelta.x * pull;
    this.ship.pos.y = this._exitFrom.y + this._exitDelta.y * pull;
    wrap(this.ship.pos, this.bounds);
    if (this._exitTimer >= WORMHOLE.exitDuration) {
      if (this._level === LEVELS.length) this._startEnding(); // src/ending.js
      else this._advanceLevel();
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

    const t = Math.min(this._exitTimer / WORMHOLE.exitDuration, 1);

    // Rocks left behind by an early exit fade as the ship goes.
    if (this.asteroids.length) {
      ctx.save();
      ctx.globalAlpha = 1 - t;
      for (const a of this.asteroids) a.draw(ctx, this.bounds);
      this._drawShields(ctx, this.asteroids.filter(a => a.shield));
      ctx.restore();
    }

    // Wormhole first so the ship renders on top and visibly shrinks into it.
    this._exitWormhole.draw(ctx, 1);

    const shipScale = 1 - t;
    if (shipScale > 0.01) {
      const { x, y } = this.ship.pos;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(shipScale, shipScale);
      ctx.translate(-x, -y);
      this.ship.draw(ctx);
      this._renderShipShield(ctx);
      ctx.restore();
    }
    ctx.restore(); // world camera

    this._renderHUD(ctx);
  }

  // The scene behind GAME OVER: rocks drift on, the ship's wreck flies apart.
  _updateWreck(dt) {
    for (const a of this.asteroids) a.update(dt, this.bounds);
    for (const bh of this._blackholes) bh.update(dt);
    for (const pc of this._plasmaClouds) pc.update(dt, this.bounds);

    for (const f of this._fragments) {
      f.pos.x += f.vel.x * dt;
      f.pos.y += f.vel.y * dt;
      f.angle += f.rotVel * dt;
      f.age += dt;
      wrap(f.pos, this.bounds);
    }
    // Fragments persist until the game-over screen is dismissed.

    for (const p of this._particles) {
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.age += dt;
    }
    this._particles = this._particles.filter((p) => p.age < p.maxAge);
  }

  _updateGameOver(dt) {
    this._updateWreck(dt);
    this.input.consumeUp();
    this.input.consumeDown();
    if (this.input.consumeFire()) {
      this._resetGame();
      this._state = 'splash';
    }
  }

  _renderWreck(ctx) {
    ctx.fillStyle = CANVAS.background;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.save(); // world camera (boss arena)
    this.starfield.draw(ctx, this._starZoom());
    this._applyCamera(ctx);
    this._renderHull(ctx);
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
  }

  _renderGameOver(ctx) {
    this._renderWreck(ctx);
    ctx.save();
    const cx = CANVAS.width / 2;
    const cy = CANVAS.height / 2;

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
    ctx.fillText(keyHint('PRESS SPACE/ENTER TO CONTINUE'), cx, cy + 40);

    ctx.restore();
  }

  _renderHUD(ctx) {
    this._renderHudPlates(ctx);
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

    if (this._rewindReady && this._state !== 'station') { // there, the door says so
      ctx.save();
      ctx.translate(CANVAS.width - HUD.iconPadding, HUD.iconPadding + REWIND.iconGap);
      drawHourglass(ctx, REWIND.iconSize, { color: REWIND.iconColor, sandColor: REWIND.iconSand, lineWidth: 1.2 });
      ctx.restore();
    }

    this._renderBroodIcon(ctx);
    this._renderShipShieldIcon(ctx);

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

    // Below the boss HP bar while one is up.
    this._renderDevTag(ctx, this._bossBar ? BOSS.bar.barY + BOSS.bar.height + BOSS.bar.devTagGap : HUD.scorePadding);

    ctx.restore();
    this._renderBossBar(ctx);
    if (this._salvageMessage) this._renderBanner(ctx, this._salvageMessage, SALVAGE);
    if (this._bossMessage) this._renderBanner(ctx, this._bossMessage, { ...BOSS.banner, messagePrefix: this._bossMessage.prefix });
  }

  // The sign that dev mode is on (F2): in the HUD and on the title screen.
  _renderDevTag(ctx, y = HUD.scorePadding) {
    if (!this._devMode) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = HUD.devTagFont;
    ctx.fillStyle = HUD.devTagColor;
    ctx.fillText(this._state === 'splash' ? `[DEV]  ${DEV_HELP.tagHint}` : '[DEV]', CANVAS.width / 2, y);
    ctx.restore();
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
    const ship = { x: CANVAS.width / 2, y: CANVAS.height / 2 };
    const canvas = { width: CANVAS.width, height: CANVAS.height };
    const lvl = getLevel(level);
    for (let entry of lvl.spawn) {
      if (entry.nightmare && !this._nightmare) continue;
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
          // `lure`, `last`: it waits for the field to be cleared instead (_springTrap, _callLast).
          const timer = entry.lure || entry.last ? Infinity : minT + Math.random() * (maxT - minT);
          this._pendingEnemySpawns.push({ ...entry, type: 'boss', timer });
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
        entry.type === 'bomber' || entry.type === 'doppel' || entry.type === 'mulligan') {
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
          wrap(rock.pos, this.bounds);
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
    if (h && entry.quarry) h.quarry = entry.quarry; // a drone after something other than the ship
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
          hp:           hostileHp(entry.hp ?? 1),
          size:         entry.size         ?? undefined,
          ...loot,
        });
        this._enemies.push(e);
        return e;
      }
      case 'stealth': {
        const s = new Stealth(x, y, {
          hp:           hostileHp(entry.hp ?? STEALTH.hp),
          speed:        entry.speed        ?? 60,
          shotInterval: entry.shotInterval ?? STEALTH.shotInterval,
          ...loot,
        });
        this._stealth.push(s);
        return s;
      }
      case 'drone': {
        const d = new Drone(x, y, {
          hp:       hostileHp(entry.hp ?? DRONE.hp),
          speed:    entry.speed    ?? DRONE.speed,
          accel:    entry.accel    ?? DRONE.accel,
          turnRate: entry.turnRate ?? DRONE.turnRate,
          ...loot,
        });
        d.leashed = this._level > DRONE.leashedAfter;
        this._drones.push(d);
        return d;
      }
      case 'bomber': {
        const b = new Bomber(x, y, {
          hp:           hostileHp(entry.hp ?? BOMBER.hp),
          speed:        entry.speed        ?? BOMBER.speed,
          shotInterval: entry.shotInterval ?? BOMBER.shotInterval,
          ...loot,
        });
        this._bombers.push(b);
        return b;
      }
      case 'mulligan': {
        const m = new Mulligan(x, y, { hp: hostileHp(entry.hp ?? MULLIGAN.hp), speed: entry.speed, charges: entry.charges, ...loot });
        this._mulligans.push(m);
        if (entry.message) this._bossMessage = { prefix: MULLIGAN.messagePrefix, text: entry.message, timer: BOSS.banner.messageDuration };
        return m;
      }
      case 'doppel': {
        // Copies fly the player's profile: they start facing the way the player faces.
        const d = new Doppel(x, y, {
          hp:        hostileHp(entry.hp ?? DOPPEL.hp),
          echoDelay: entry.echoDelay ?? DOPPEL.echoDelay,
          learnTime: entry.learnTime ?? DOPPEL.learnTime,
          angle:     this.ship.angle,
          ...this._lootOpts({ ...DOPPEL, ...entry }),
        });
        this._doppels.push(d);
        return d;
      }
      case 'boss': {
        const b = createBoss(entry.name, x, y, {
          title:        this._bossTitle(entry),
          hp:           bossHp(entry.hp ?? BOSS.hp),
          size:         entry.size         ?? BOSS.size,
          speed:        entry.speed        ?? BOSS.speed,
          shotInterval: entry.shotInterval ?? BOSS.shotInterval,
          spawn:        entry, // boss-specific options (e.g. the Wrangler's `herd`)
          ...loot,
        });
        this._bosses.push(b);
        if (b.lurking) { playMusic(this._combatMusic()); return b; } // it has its reasons (the Queen's false exit)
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
    for (const list of [this.asteroids, this._enemies, this._drones, this._stealth, this._bombers, this._doppels, this._mulligans]) {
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
        if (this._shockwaves.some(sw => this._inShockwave(sw, o))) {
          s.pop();
          this._popShieldEffects(o);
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
          wrap(b.pos, this.bounds);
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
      wrap(this.ship.pos, this.bounds);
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
    this._shiftWorld(dx, dy);
    this.bounds = { width: w, height: h };
    this._arena = { t: 0 };
    playArenaExpand(ARENA.zoomDuration);
  }

  // Move everything in play, except what's in `skip`.
  _shiftWorld(dx, dy, skip = []) {
    const moved = new Set(skip.map(o => o.pos)); // a pos object shared by two lists moves once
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
  }

  // World → screen camera: { zoom, cx, cy } (world point at screen centre), or null at 1:1.
  _camera() {
    if (this._hull) return this._hullCamera();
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
      if (text) this._bossMessage = { prefix: ev.prefix ?? boss.title.toUpperCase(), text, timer: BOSS.banner.messageDuration };
    };
    switch (ev.type) {
      case 'phase':
        banner(ev.taunt);
        playBossPhase();
        playMusic(this._combatMusic());
        break;
      case 'music': // it has moved on to another track (boss.music), or wants `track` as it dies
        playMusic(ev.track ?? this._combatMusic());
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
      case 'playerShot': // the player's own shot, from an earlier flight (the Truth Engine)
        this.bullets.push(new Bullet(ev.from));
        playFire(1);
        break;
      case 'loseLife':
        this._killShip({ gripped: true });
        break;
      case 'coolGun':
        this._clearHeat();
        break;
      case 'fireMissile':
        this._missiles.push(ev.missile);
        playMissileLaunch();
        break;
      case 'dismissHostiles': {
        // They warp out: no loot, no explosion (Maxim's fleet deserting).
        const gone = new Set(ev.hostiles);
        for (const h of gone) this._flashes.push({ pos: { ...h.pos }, radius: h.radius * EXPLOSION.flashRadius, age: 0 });
        for (const key of ['_enemies', '_stealth', '_bombers', '_drones', '_doppels']) this[key] = this[key].filter(h => !gone.has(h));
        this._arrivals = this._arrivals.filter(a => a.landed || a.entry?.owner !== boss);
        break;
      }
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
      case 'raiseWalls':
        this._raiseWalls({ inset: ev.inset, sight: ev.sight, strays: ev.strays });
        break;
      case 'breakAsteroid':
        if (this.asteroids.includes(ev.rock)) this.splitAsteroid(ev.rock);
        break;
      case 'shake':
        this._shake = Math.max(this._shake, Math.min(JUICE.shake.max, ev.px));
        break;
      case 'protectShip':
        this._invulnTimer = Math.max(this._invulnTimer, ev.time);
        break;
      case 'expandArena':
        if (!this._arena) this._expandArena();
        break;
      case 'enterHull':
        this._enterHull(boss);
        break;
      case 'hullBlown':
        this._hullBlown();
        break;
      case 'leaveHull':
        this._leaveHull();
        break;
      case 'dropWalls':
        this._dropWalls(ev.axis);
        break;
      case 'removeBlackhole':
        // Crushed into a dying boss's core (the Tug): gone with a flash.
        this._blackholes = this._blackholes.filter(bh => bh !== ev.hole);
        this._flashes.push({ pos: { x: ev.hole.pos.x, y: ev.hole.pos.y }, radius: BLACKHOLE.glowRadius, age: 0 });
        break;
    }
  }

  // What the HP bar follows: a boss, or its barTarget (the Original's printer).
  _bossBarTarget() {
    const boss = this._bosses.find(b => !b.lurking && !b.freed && !b.hidesBar);
    return boss?.barTarget ?? boss ?? null;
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
      bar.low    = t.lowMark ?? null; // the furthest it has been beaten down, for a boss that heals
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
    const marks = this._devMode ? [...bar.marks] : [];
    if (bar.low != null) marks.push(bar.low);
    for (const m of marks) {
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
    if (this._devSkipHull()) return;
    const t = this._bossBarTarget();
    if (!t) return;
    const dmg = Math.max(1, Math.ceil(t.maxHp * BOSS.devDamage));
    t.hit(dmg, { force: true });
  }

  _hostileAlive(h) {
    return this._enemies.includes(h) || this._drones.includes(h) ||
           this._stealth.includes(h) || this._bombers.includes(h) ||
           this._doppels.includes(h) || this._mulligans.includes(h) ||
           this._bosses.includes(h);
  }

  // Live hostiles of every kind: drives the 'enemy' / 'playing' music switch.
  _hostileCount() {
    return this._enemies.length + this._drones.length + this._stealth.length +
           this._bombers.length + this._doppels.length + this._mulligans.length +
           this._bosses.length;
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
        wrap(p, this.bounds);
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

  // Shortest toroidal offset from a to b.
  _wrappedDelta(a, b) {
    return wrappedDelta(a, b, this.bounds);
  }

  // --- Collision passes shared by several kinds of thing ------------------------

  // Player bullets vs a list of plain-hp hostiles: each bullet damages the first it touches,
  // or glances off while that one is `armoured`.
  _shootHostiles(list, hitFlashDuration) {
    for (const b of this.bullets) {
      if (b.dead) continue;
      const h = list.find(h => circlesOverlap(b, h, this.bounds));
      if (!h) continue;
      b.dead = true;
      if (h.armoured) this._clink(b.pos);
      else this._damage(h, b.damage, b.pos, hitFlashDuration);
    }
  }

  // Its last regrowth: the armour blows off and the sand bursts out, leaving a husk.
  _burnOutMulligan(m) {
    this._spawnDebris(m, m.plates(), MULLIGAN.armourColor);
    this._spawnBossSparks({ at: m.pos, count: MULLIGAN.burstSparks, color: MULLIGAN.sandColor });
    this._flashes.push({ pos: { ...m.pos }, radius: m.radius * EXPLOSION.flashRadius, age: 0 });
    playMulliganBurnout();
  }

  // A shot glancing off something that can't be hurt.
  _clink(at) {
    this._spawnHitParticles(at);
    playShieldHit();
  }

  // Remove the dead from this[key], calling onDeath for each. Returns true if that emptied it.
  _reap(key, onDeath, isDead = (h) => h.hp <= 0) {
    const before = this[key].length;
    this[key] = this[key].filter((h) => {
      if (!isDead(h)) return true;
      onDeath(h);
      return false;
    });
    return before > 0 && this[key].length === 0;
  }

  // Player bullets vs things one hit destroys: removes each from this[key] after onHit.
  _shootTargets(key, onHit) {
    const hit = new Set();
    for (const b of this.bullets) {
      if (b.dead || (b.bite && BITE_SPARES.includes(key))) continue;
      const t = this[key].find(t => !hit.has(t) && circlesOverlap(b, t, this.bounds));
      if (!t) continue;
      b.dead = true;
      hit.add(t);
      onHit(t);
    }
    if (hit.size > 0) this[key] = this[key].filter(t => !hit.has(t));
  }

  // Free civilians touched by anything in `list` lose a life: they warp away, or die on the
  // last one. spend: what hit them is used up (bullets).
  _strikeCivilians(list, { spend = false, touches = (o, c) => circlesOverlap(o, c, this.bounds) } = {}) {
    for (const c of this._civilians) {
      if (c.attached || c.warpPhase !== 'none') continue;
      const o = list.find(o => !o.dead && touches(o, c));
      if (!o) continue;
      if (spend) o.dead = true;
      if (c.hit()) { this._spawnCivilianExplosion(c.pos); playCivilianDestroy(); }
      else playCivilianWarp();
    }
    this._civilians = this._civilians.filter(c => !c.dead);
  }

  // True while a mine's shockwave ring is sweeping over `o`.
  _inShockwave(sw, o) {
    const d = this._wrappedDelta(sw.pos, o.pos);
    return Math.abs(Math.hypot(d.x, d.y) - sw.radius) <= MINE.shockwaveKillBand + o.radius;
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

  _updateDevTools() {
    if (this.input.consumeDevToggle()) this._devMode = !this._devMode;

    const devX = this.input.consumeDevWormhole();
    const devG = this.input.consumeDevCoin();
    const devT = this.input.consumeDevBucks();
    const devZero = this.input.consumeDevSandbox();
    const devK = this.input.consumeDevBoss();
    const devJ = this.input.consumeDevJump();
    const devU = this.input.consumeDevUnlocks();
    const devH = this.input.consumeDevHelp();
    const devN = this.input.consumeDevNightmare();

    // Shift+0 on the splash screen: new game in the LEVEL_ZERO dev sandbox.
    // Works without F2 so testing a new entity is one key press away.
    if (devZero && this._state === 'splash' && !this._devHelp) {
      playMenuSelect();
      this._resetGame(0);
      this._startStation();
      return;
    }

    if (!this._devMode) {
      if (this._jumpPicker) this._closeJumpPicker(); // F2 turned off with a panel up
      if (this._devHelp) this._toggleDevHelp();
      return;
    }

    if (devH && !this._jumpPicker) { this._toggleDevHelp(); return; }
    if (this._devHelp) return; // modal, like the picker
    if (devJ && !this._jumpPicker) { this._openJumpPicker(); return; }
    if (this._jumpPicker) return; // the picker is modal

    if (devG) this._score += 1;
    if (devT) this._score += 1000;
    // Only on the title screen: a run in progress has the doors open and would store them again.
    if (devU && this._state === 'splash') { this._clearTimeline(); this._clearPortal(); this._clearNightmare(); playMenuSelect(); }
    if (devN && this._state === 'splash' && !this._settings) this._replayReveal();
    if (devK && this._state === 'playing' && !this._paused) this._devDamageBoss();

    if (devX && this._state === 'playing' && !this._paused) {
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
    if (this._devHelp) { this._updateDevHelp(pausePressed); return; }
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

    if (this._state === 'splash')   { this._updateSplash(dt, pausePressed); return; }
    if (this._state === 'intro')    { this._updateIntro(dt, pausePressed); return; }
    if (this._state === 'ending')   { this._updateEnding(dt);    return; }
    if (this._state === 'timeline') { this._updateHandout(dt, pausePressed); return; }
    if (this._state === 'gameover') { this._updateGameOver(dt);  return; }
    if (this._state === 'station')  { this._updateStation(dt, leftPressed, rightPressed); return; }
    if (this._state === 'entering') { this._updateEntering(dt);  return; }
    if (this._state === 'exiting')  { this._updateExiting(dt);   return; }
    if (this._state === 'rewind')   { this._updateRewind(dt);    return; }
    this._tickTape(dt);

    // Boss-death slow-mo: the game runs at slowMoScale, easing back to full speed.
    if (this._slowMo > 0) {
      const D = BOSS.death;
      const t = this._slowMo / D.slowMoDuration; // 1 → 0
      this._slowMo = Math.max(0, this._slowMo - dt);
      dt *= D.slowMoScale + (1 - D.slowMoScale) * (1 - t);
    }

    // A boss that sets the pace of time (the Truth Engine).
    for (const b of this._bosses) if (b.timeFlow) dt *= b.timeFlow(dt, this.input, this.ship);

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
    this._coolWeapons(dt);
    const held = this._bosses.some(b => b.holdsFire); // nobody shoots just now (the Truth Engine's plea)
    if (this.input.consumeFire() && !held) {
      this._fireBuffer = BULLET.fireBuffer;
      if (this._overheated && !this.ship.dead) playDryFire();
    } else this._fireBuffer = Math.max(0, this._fireBuffer - dt);
    const cooldown = this._getUpgradeValue('rechargeCooldown');
    const wantFire = this.input.fire || this._fireBuffer > 0;
    let playerFired = false; // echo doppels replay this
    const gripped = this._shipGripped();
    if (!this.ship.dead && !gripped && !held && wantFire && this._fireTimer >= cooldown && !this._inPlasma && !this._overheated) {
      playerFired = true;
      this.bullets.push(new Bullet(this.ship));
      playFire(this._firePitch(cooldown));
      // Carry at most one frame of overshoot so held fire keeps an even cadence.
      this._fireTimer  = Math.min(this._fireTimer - cooldown, dt);
      this._fireBuffer = 0;
      if (!this._bosses.some(b => b.freeFire)) this._heatShot();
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
        this._chargeShipShield();
        this._clearHeat();
      }
    } else if (gripped) {
      this.ship.thrusting = false;
      if (this._wasThrusting) stopThrust();
      this._wasThrusting = false;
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
    this._ageParticles('_cometTrail', dt);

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
        const { x: dx, y: dy } = wrappedDelta(this.ship.pos, bh.pos, this.bounds);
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
      this._hurryNextWave();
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

    // Update enemies and collect any shots they fire. A hostile whose boss is commanding it
    // (Admiral Maxim's fleet) is moved and fired by the boss instead.
    const commanded = (h) => {
      if (!h.owner?.commanding) return false;
      h.hitFlash = Math.max(0, h.hitFlash - dt);
      return true;
    };
    for (const e of this._enemies) {
      if (commanded(e)) continue;
      e.update(dt, this.bounds);
      const shot = e.tryFire();
      if (shot) { this._enemyBullets.push(shot); playEnemyFire(); }
    }

    for (const d of this._drones) d.update(dt, this.bounds, (d.quarry ?? this.ship).pos); // the Original's printer sends some after him

    // Update stealth enemies; collect shots fired on uncloak.
    for (const s of this._stealth) {
      if (commanded(s)) continue;
      s.update(dt, this.bounds);
      const shot = s.tryFire();
      if (shot) { this._enemyBullets.push(shot); playStealthFire(); }
    }

    this._ageDebris('_stealthFragments', STEALTH.fragMaxAge, dt);

    // Mulligans: hunt, regrow a rock, recharge.
    for (const m of this._mulligans) {
      m.update(dt, this.bounds, this.asteroids);
      for (const ev of m.takeEvents()) {
        if (ev === 'lock') playRewindLock();
        else if (ev === 'tick') playRewindTick(m.progress);
        else if (ev === 'grown') playRegrown();
        else if (ev === 'open') playMulliganOpen();
        else if (ev === 'burnout') this._burnOutMulligan(m);
        else if (ev === 'leak') this._spawnBossSparks({ at: m.pos, count: 1, color: MULLIGAN.sandColor });
        else if (ev === 'fizzle') {
          this._spawnBossSparks({ at: m.pos, count: MULLIGAN.fizzleSparks, color: MULLIGAN.beamColor });
          playMulliganFizzle();
        }
      }
    }

    // Bombers: update + fire missiles.
    for (const bm of this._bombers) {
      if (commanded(bm)) continue;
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
          aim:    alive ? this.input.aim : null,
          thrust: alive && this.input.thrust,
          fired:  playerFired,
        },
        target:      alive && this._warpPhase === 'none' ? this.ship : null,
        thrustAccel: this._getUpgradeValue('thrustAccel'),
        cooldown,
        asteroids:   this.asteroids,
      };
      for (const d of this._doppels) {
        d.update(dt, this.bounds, doppelCtx);
        const shot = d.takeShot();
        if (shot) { this._enemyBullets.push(shot); playDoppelFire(); }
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
        stealth:    this._stealth,
        doppels:    this._doppels,
        missiles:   this._missiles,
        enemyBullets: this._enemyBullets,
        bank:       this._score,
        bullets:    this.bullets,
        blackholes: this._blackholes,
        music:      musicClock,
        shipSafe:   this._invulnTimer > 0,
        fired:      playerFired, // the Original copies it
        firing:     this.input.fire, // the key is held
        controls:   this.input, // left, right, thrust: the Truth Engine's rocks are steered with them
        thrustAccel: this._getUpgradeValue('thrustAccel'), // and flies with the player's upgrades
        cooldown,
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
      const { x: dx, y: dy } = wrappedDelta(m.pos, this.ship.pos, this.bounds);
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
      wrap(m.pos, this.bounds);
      if (m.age >= BOMBER.missile.maxAge) {
        m.dead = true;
        this._spawnMissileParticles(m.pos);
        playMissileExplode();
      }
    }
    this._missiles = this._missiles.filter(m => !m.dead);

    this._ageDebris('_bomberFragments', BOMBER.fragMaxAge, dt);

    // Update enemy bullets.
    for (const b of this._enemyBullets) {
      b.age += dt;
      const dx = b.vel.x * dt;
      const dy = b.vel.y * dt;
      b.distanceTraveled += Math.hypot(dx, dy);
      b.pos.x += dx;
      b.pos.y += dy;
      wrap(b.pos, this.bounds);
      if (b.age >= b.maxAge || b.distanceTraveled >= b.maxDistance) b.dead = true;
    }
    this._enemyBullets = this._enemyBullets.filter(b => !b.dead);

    // Energized walls: whatever reached one bounces off it.
    this._updateBrood(dt);
    this._updateWalls(dt);
    this._updateHull(dt);
    this.bullets = this.bullets.filter(b => !b.dead);
    this._enemyBullets = this._enemyBullets.filter(b => !b.dead);

    // Enemy bullets vs free civilians.
    this._strikeCivilians(this._enemyBullets, { spend: true });
    this._enemyBullets = this._enemyBullets.filter(b => !b.dead);

    // Shields: tick, get stripped by clouds and blasts, then catch bullets at their rim.
    const shieldOwners = this._shieldOwners();
    this._updateShields(dt, shieldOwners);
    this._bulletsVsShields(shieldOwners);
    this.ship.shield?.update(dt);

    // Bullets vs asteroids: accumulate damage per asteroid so two bullets in one frame
    // don't double-split, but do stack damage.
    const asteroidHits = new Map(); // asteroid → { damage, impactPos }
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const a of this.asteroids) {
        if (a.dying) continue; // immune while death countdown is running
        if (circlesOverlap(b, a, this.bounds)) {
          b.dead = true;
          if (a.regrowing) { this._clink(b.pos); break; }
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
    this._strikeCivilians(this.bullets.filter(b => !b.bite), { spend: true });

    // Tiny asteroids at the end of their fuse burst and drop a coin. A whole cluster goes in the
    // same frame, so they share one bang.
    const agedOut = this.asteroids.filter(a => a.maxAge !== null && a.age >= a.maxAge);
    for (const a of agedOut) {
      this.asteroids = this.asteroids.filter(x => x !== a);
      this._spawnRockDust(a);
      this._spawnRockShatter(a);
      this._spawnResources(a.pos, a);
    }
    if (agedOut.length) playBang(agedOut[0].bangSize);

    // Player bullets vs plain-hp hostiles: hit them, then blow up the dead ones and drop their
    // loot. Each is true when its kind has just been wiped out (for the music, below). Stealth
    // ships can be hit while cloaked; the flash reveals them.
    this._shootHostiles(this._enemies, ENEMY.hitFlashDuration);
    const enemiesGone = this._reap('_enemies', (e) => {
      this._explodeHostile(e, { segments: e.outline(), color: ENEMY.color });
      this._spawnResources(e.pos, e);
    });
    this._shootHostiles(this._drones, DRONE.hitFlashDuration);
    const dronesGone = this._reap('_drones', (d) => {
      this._spawnDroneParticles(d.pos);
      this._explodeHostile(d);
      this._spawnResources(d.pos, d);
      playDroneDestroy();
    });
    this._shootHostiles(this._stealth, STEALTH.hitFlashDuration);
    const stealthGone = this._reap('_stealth', (s) => {
      this._spawnStealthFragments(s);
      this._explodeHostile(s);
      this._spawnResources(s.pos, s);
      playStealthDestroy();
    });
    this._shootHostiles(this._bombers, BOMBER.hitFlashDuration);
    const bomberGone = this._reap('_bombers', (bm) => {
      this._missiles = this._missiles.filter(m => m.bomberId !== bm.id);
      this._spawnBomberFragments(bm);
      this._explodeHostile(bm, { sound: false }); // playBomberDestroy is already a big boom
      this._spawnResources(bm.pos, bm);
      playBomberDestroy();
    });

    this._shootHostiles(this._mulligans, MULLIGAN.hitFlashDuration);
    const mulliganGone = this._reap('_mulligans', (m) => {
      this._explodeHostile(m, { segments: m.outline(), color: MULLIGAN.color });
      this._spawnBossSparks({ at: m.pos, count: 40, color: MULLIGAN.sandColor }); // the sand
      this._spawnResources(m.pos, m);
      playMulliganDestroy();
    });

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
    const doppelGone = this._reap('_doppels', (d) => {
      // It explodes the same way you would.
      this._explodeHostile(d, { segments: d.outline(), color: DOPPEL.color, sound: false });
      this._spawnResources(d.pos, d);
      playExplosion();
    });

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
    const bossGone = this._reap('_bosses', (boss) => {
      if (boss.peaceful) { this._exitAt = { ...boss.pos }; this._exitMusic = boss.exitMusic ?? null; return; } // freed, not killed (the Queen)
      this._explodeHostile(boss, { segments: boss.outline(), color: boss.color, sound: false });
      playExplosion();
      this._spawnResources(boss.pos, boss);
      for (let i = 0; i < (BOSS.roster[boss.name]?.salvage ?? 0); i++) {
        this._salvage.push(new Salvage(boss.pos.x, boss.pos.y));
      }
      this._slowMo = BOSS.death.slowMoDuration;
    }, (boss) => boss.finished);

    // Player bullets vs missiles.
    this._shootTargets('_missiles', (m) => {
      this._spawnMissileParticles(m.pos);
      playMissileExplode();
    });

    if ((enemiesGone || dronesGone || stealthGone || bomberGone || mulliganGone || doppelGone || bossGone) &&
        this._hostileCount() === 0) playMusic(this._exitMusic ?? 'playing');
    else if (bossGone && currentMusic() === 'silence') playMusic(this._combatMusic()); // it died quietly

    // Pickup magnet: steer nearby coins, platinum and dilithium toward the ship, or, once
    // the level is clear and the WORMHOLE MAGNET is installed, all of them into the wormhole.
    const wormholeMagnet = this._pickupHole();
    if (wormholeMagnet || !this.ship.dead) {
      const reach = Math.hypot(this.bounds.width, this.bounds.height); // the whole field
      for (const list of [this._coins, this._platinum, this._dilithium]) {
        for (const item of list) {
          if (wormholeMagnet) this._pullToward(item, wormholeMagnet.pos, reach, WORMHOLE.magnetSpeed, dt);
          else this._applyMagnet(item, dt);
        }
      }
    }

    // Pickups: move, spin, wrap, age.
    for (const list of [this._coins, this._platinum, this._dilithium]) {
      for (const item of list) {
        item.pos.x    += item.vel.x * dt;
        item.pos.y    += item.vel.y * dt;
        item.rotAngle += item.rotVel * dt;
        item.age      += dt;
        wrap(item.pos, this.bounds);
      }
    }

    // Coins, platinum and dilithium are shot-proof: bullets pass through all pickups.
    // Bullets vs cargo: destroys the crate and drops loot; bullet is spent.
    this._shootTargets('_cargos', (cargo) => {
      this._spawnSplinterParticles(cargo.pos);
      this._spawnResources(cargo.pos, cargo);
      playCargoDestroy();
    });

    // Bullets vs salvage: shooting a wreck scraps it for a few coins; loot and data core are lost.
    this._shootTargets('_salvage', (s) => {
      this._spawnSplinterParticles(s.pos);
      this._spawnResources(s.pos, s.scrap);
      playCargoDestroy();
    });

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

    // Bullets vs mines (each sets off its shockwave) and comets (no loot; the trail persists).
    this._shootTargets('_mines', (mine) => this._triggerMine(mine));
    this._shootTargets('_comets', () => playBang('small'));

    this.bullets = this.bullets.filter((b) => !b.dead);

    // Expire and collect pickups (by the ship, or by the wormhole magnet).
    const banked = (item) => (!this.ship.dead && circlesOverlap(this.ship, item, this.bounds)) ||
      (wormholeMagnet && circlesOverlap(wormholeMagnet, item, this.bounds));
    const thief = this._bosses.find(b => b.lurking && b.lure === wormholeMagnet);
    for (const [key, maxAge, value] of [
      ['_coins', COIN.maxAge, COIN.value], ['_platinum', PLATINUM.maxAge, PLATINUM.value], ['_dilithium', DILITHIUM.maxAge, DILITHIUM.value],
    ]) {
      this[key] = this[key].filter((item) => {
        if (item.age >= maxAge && !wormholeMagnet) return false;
        if (!banked(item)) return true;
        if (thief && !circlesOverlap(this.ship, item, this.bounds)) { thief.swallow(key.slice(1)); this._collectChime(); return false; }
        this._score += value;
        this._collectChime();
        return false;
      });
    }

    for (const key of ['_platinumParticles', '_splinterParticles', '_hitParticles']) this._ageParticles(key, dt);

    // Hostile death debris and flash rings.
    this._ageDebris('_debris', EXPLOSION.debrisMaxAge, dt);
    for (const f of this._flashes) f.age += dt;
    this._flashes = this._flashes.filter(f => f.age < EXPLOSION.flashDuration);

    // Ship vs bouncy shields first, so a bounce keeps the ship off the body.
    this._shipVsShields(this._shieldOwners());

    // Ship vs everything solid or shot at it: skip while dead or invulnerable.
    const touching = (list) => list.find(o => circlesOverlap(this.ship, o, this.bounds));
    if (!this.ship.dead && this._invulnTimer <= 0) {
      const hit =
        touching(this.asteroids) ??
        touching(this._salvage) ?? // a wreck's hull is solid, and survives the ram
        touching(this._enemyBullets) ??
        touching(this._strayBullets()) ?? // their own ricochets
        touching(this._enemies) ??
        touching(this._drones) ??
        touching(this._stealth) ?? // even while cloaked
        touching(this._missiles) ??
        touching(this._bombers) ??
        touching(this._mulligans) ??
        touching(this._doppels.filter(d => !d.materialising)) ??
        // Boss hulls and their sub-parts (not while materialising or dying).
        this._bosses.find(boss => boss.vulnerable && !boss.harmless &&
          (boss.overlaps(this.ship, this.bounds) || boss.strikes?.(this.ship, this.bounds) || touching(boss.parts.filter(p => !p.dead && !p.harmless))));
      if (hit) {
        // A shot or missile is spent on the ship; anything else is solid.
        const shot = [this._enemyBullets, this._missiles, this.bullets].some(list => list.includes(hit));
        this._enemyBullets = this._enemyBullets.filter(b => b !== hit);
        this._missiles     = this._missiles.filter(m => m !== hit);
        this.bullets       = this.bullets.filter(b => b !== hit);
        this._hitShip(hit, { solid: !shot });
      }
    }

    // Asteroids vs free civilians.
    this._strikeCivilians(this.asteroids);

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

    // Ship vs comets, their trails, and shockwaves (as the ring front sweeps over it): all lethal.
    if (!this.ship.dead && this._invulnTimer <= 0) {
      const wave  = this._shockwaves.find(sw => this._inShockwave(sw, this.ship));
      const comet = touching(this._comets);
      const by    = wave ?? comet ?? touching(this._cometTrail);
      if (by) this._hitShip(by, { blast: !!wave, solid: by === comet });
    }

    this._shockwaves = this._shockwaves.filter(sw => !sw.dead);

    // Shockwaves and comets vs free civilians.
    this._strikeCivilians(this._shockwaves, { touches: (sw, c) => this._inShockwave(sw, c) });
    this._strikeCivilians(this._comets);

    this._callLast();

    // Level complete: every required rock, hostile, boss, missile, mine, comet and beacon is gone.
    // With the WORMHOLE EARPLUGS the exit opens before that, once only rocks are left.
    this._checkExit();

    // Exit wormhole: player navigates to it to trigger the exit animation.
    if (this._exitOpen()) {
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
    if (this._devHelp) this._renderDevHelp(this.ctx);
  }

  _renderScene() {
    const { ctx } = this;

    if (this._state === 'splash')   { this._renderSplash(ctx);   return; }
    if (this._state === 'intro')    { this._intro.render(ctx);   return; }
    if (this._state === 'ending')   { this._renderEnding(ctx);   return; }
    if (this._state === 'timeline') { this._renderHandout(ctx);  return; }
    if (this._state === 'gameover') { this._renderGameOver(ctx); return; }
    if (this._state === 'station')  { this._renderStation(ctx);  return; }
    if (this._state === 'entering') { this._renderEntering(ctx); return; }
    if (this._state === 'exiting')  { this._renderExiting(ctx);  return; }
    if (this._state === 'rewind')   { this._renderRewind(ctx);   return; }

    ctx.fillStyle = CANVAS.background;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

    ctx.save(); // shake + world camera (boss arena); restored before the HUD
    this._applyShake(ctx);
    this.starfield.draw(ctx, this._starZoom());
    this._applyCamera(ctx);
    this._renderHull(ctx);
    for (const b of this._bosses) b.drawBackdrop?.(ctx, this.bounds); // the Inquisitor's cathedral
    this._renderWalls(ctx);
    this._renderBankSight(ctx);
    for (const pc of this._plasmaClouds) pc.draw(ctx, this.bounds);

    ctx.strokeStyle = CANVAS.stroke;
    ctx.lineWidth = CANVAS.lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (!this.ship.dead) {
      const hidden =
        this._invulnTimer > 0 && // blinks in real time, so it never sticks on hidden while a boss holds time still
        Math.floor(this._shakeT / INVULN.blinkInterval) % 2 !== 0;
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
      this._renderHeat(ctx);
      if (this._inPlasma) {
        ctx.save();
        ctx.fillStyle    = plasmaWarn ? PLASMACLOUD.warnColor : PLASMACLOUD.arcColor;
        ctx.font         = '11px "Courier New", monospace';
        ctx.textAlign    = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(
          plasmaWarn ? 'PLASMA CRITICAL' : this.ship.shield?.up ? 'WEAPONS + SHIELD OFFLINE' : 'WEAPONS OFFLINE',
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
    for (const m of this._mulligans) m.draw(ctx, this.bounds);
    for (const d of this._doppels) d.draw(ctx, this.bounds);
    for (const b of this._bosses) b.draw(ctx, this.bounds);
    this._renderBrood(ctx);
    this._drawShields(ctx, this._shieldOwners());
    if (!this.ship.dead) this._renderShipShield(ctx);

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

    if (this._exitOpen()) {
      this._exitWormhole.draw(ctx, 1);
    }

    for (const b of this._bosses) b.drawOverlay?.(ctx, this.bounds);
    this._renderHullMarker(ctx);
    ctx.restore(); // world camera
    this._renderHUD(ctx);
    this._captureTape();
  }
}
