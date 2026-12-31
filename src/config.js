// All tunables live here. Adjust freely — this is your "feel" dial.

export const CANVAS = {
  width: 800,
  height: 600,
  background: '#000',
  stroke: '#fff',
  lineWidth: 1.5,
};

export const LOOP = {
  maxFrame: 1 / 30, // s: a longer frame (a tab-out, a hitch) is cut to this, so nothing teleports
  maxStep:  1 / 90, // s: a frame is split into updates no longer than this. At 1/90 the fastest closing
                    // pair (a bullet meeting a tiny rock, 860 px/s) moves < 10 px, less than their 14 px overlap
};

// Controllers (Gamepad API, src/input.js). Buttons are indices in the browser's "standard" layout,
// named here as on an Xbox pad. Each action is on while any of its buttons is down.
export const GAMEPAD = {
  buttons: {
    fire:   [0],       // A: fire, select, continue
    thrust: [4, 5, 6, 7], // any shoulder button: LB, RB, LT, RT
    child:  [3],       // Y: call one of the Queen's children (so does D-pad down)
    back:   [1],       // B: Esc, except in flight, where it's too close to A
    pause:  [9],       // Start / Menu
    up:     [12],      // D-pad: the arrow keys
    down:   [13],
    left:   [14],
    right:  [15],
  },
  pressAt: 0.3,        // how far a trigger is pulled (0..1) when it counts as down
  // Left stick: the ship turns to face where it points. It counts once tilted `on` (0..1), until
  // it's back under `off`.
  stick: { on: 0.4, off: 0.3 },
  aimSlack: 0.05,      // rad: a ship this close to where the stick points isn't turning (the Truth Engine's still time)
  // Keys named on screen → buttons, while a controller is in use. Longest first.
  prompts: [['SPACE/ENTER', 'A'], ['SPACE', 'A'], ['ESC', 'B']],
};

export const WORMHOLE = {
  radius:          30,   // collision and visual radius in px
  enterDuration:   1.0,  // seconds for the entry animation
  exitDuration:    0.7,  // seconds for the exit shrink animation
  exitPullPower:   2,    // ease-out exponent for the ship's slide into the wormhole centre (1 = linear)
  rotSpeed:        2.2,  // rad/s — ring rotation rate
  safeDistance:    100,  // min px from ship when exit wormhole spawns
  nearDistance:    260,  // ... and max px, so leaving is never a trek
  holeClearance:   180,  // min px from a black hole, which still pulls while an early exit is open
  placeTries:      300,  // random spots tried before giving up on nearDistance and holeClearance
  // WORMHOLE EARPLUGS upgrade (single purchase): the exit opens once only rocks are left.
  // Ensign Dobbs explains it the first time in a run.
  earlyPrefix:     'ENSIGN DOBBS',
  earlyMessage:    'Only rocks left, and the wormhole can\'t hear them. The exit is open. Stay and mine, or go home.',
  // WORMHOLE MAGNET upgrade (single purchase): once the level is clear, every coin,
  // platinum and dilithium on the field is drawn into the exit wormhole and banked.
  magnetDelay:     0.6,  // s after the wormhole appears before the pull starts
  magnetSpeed:     300,  // px/s pull at the far edge (MAGNET.boost speeds it up as it closes)
  outerColor:      '#4af',
  innerColor:      '#a4f',
  particleRate:    10,   // particles spawned per second
  particleMinSpeed: 25,  // px/s outward
  particleMaxSpeed: 85,  // px/s outward
  particleMinAge:   0.4, // seconds
  particleMaxAge:   1.0, // seconds
};

export const WARP = {
  outDuration:    0.40,   // seconds for warp-out shrink
  inDuration:     0.35,   // seconds for warp-in expand
  ringMaxRadius:  60,     // px — ring expands to this radius
  color:          '#4cf', // bright cyan
  inMargin:       100,    // min px from each canvas edge for random arrival
  holeClearance:  180,    // min px from a black hole for the ship's arrival (base thrust can't escape within ~70)
  placeTries:     40,     // random spots tried before settling for the one furthest from a hole
};

export const FRAGMENT = {
  minSpeed: 60,   // px/s minimum fragment velocity
  maxSpeed: 150,  // px/s maximum fragment velocity
  rotSpeed: 3.5,  // max angular velocity rad/s
  maxAge:   1.8,  // seconds before fragment disappears
};

export const PARTICLE = {
  count:    55,
  minSpeed: 60,
  maxSpeed: 260,
  minAge:   0.4,  // shortest a particle can live
  maxAge:   1.1,  // longest a particle can live
  minRadius: 1,
  maxRadius: 3,
  colors: ['#f22', '#f50', '#f80', '#fb0', '#ff0'],
};

// Hostile death explosion (enemy ships, drones, stealth, bombers): a fiery particle
// burst like the ship's, plus spinning hull debris and a boom. Everything scales
// with the hostile's radius relative to sizeRef, so bosses go off much bigger.
export const EXPLOSION = {
  sizeRef:          12,    // radius (px) that gives scale 1 (a standard enemy)
  minScale:         0.7,
  maxScale:         3.0,   // cap for bosses
  particleCount:    32,    // at scale 1
  particleMinSpeed: 50,    // px/s at scale 1 (multiplied by sqrt(scale))
  particleMaxSpeed: 220,
  particleMinAge:   0.35,
  particleMaxAge:   0.9,
  particleMinRadius: 1,
  particleMaxRadius: 2.8,
  colors:           ['#fff', '#ff0', '#fb0', '#f80', '#f50', '#f22'],
  debrisMinSpeed:   50,    // px/s hull debris
  debrisMaxSpeed:   130,
  debrisRotSpeed:   5,     // max rad/s
  debrisMaxAge:     1.2,   // seconds to fade out
  flashRadius:      2.2,   // × hostile radius: brief white flash ring
  flashDuration:    0.18,
};

export const HUD = {
  devTagFont:  '13px "Courier New", monospace', // the [DEV] tag (F2)
  devLineGap:    18,  // px from the [DEV] tag to the line under it on the title screen
  devTagColor: '#0f0',
  lives:        3,    // starting lives
  iconScale:    0.7,  // ship icon size relative to SHIP.size
  iconSpacing:  28,   // px between icon centres
  iconPadding:  20,   // px from canvas right/top edges
  scorePadding: 16,   // px from canvas left/top edges
  scoreSymbol:  '§',  // space bucks currency glyph
  debtColor:    '#f44', // the § counter while the bank is negative (the Officer's debt)
  sandboxStartBucks: 10000, // starting § for a new game on Level 0 (dev sandbox)
};

export const COIN = {
  value:         1,     // §
  minCount:      1,
  maxCount:      3,
  radius:        6,     // px — also used as collision radius
  minSpeed:      30,    // px/s
  maxSpeed:      90,    // px/s
  rotSpeed:      4.5,   // rad/s spin rate
  maxAge:        15,    // seconds before disappearing
  pulseStart:    10,    // seconds — slow pulse begins
  pulseFast:     13,    // seconds — fast pulse begins
  pulseSlowFreq: 10,    // rad/s oscillation rate (slow)
  pulseFastFreq: 26,    // rad/s oscillation rate (fast)
  color:         '#fbb500', // bright gold face
  shine:         '#7a4d00', // darker inner circle
};

// Pickup magnet: once the MAGNET door is bought open at the station, coins, platinum
// and dilithium inside the pull radius of the live ship are steered toward it.
// The radius is the `magnetRadius` upgrade in upgrades.json.
export const MAGNET = {
  speed:  420,  // px/s — pull speed at the edge of the range
  boost:  2.0,  // pull speed multiplier at point blank (scales up linearly as it closes)
  grip:   0.001, // velocity blend toward the pull per second (lower = snappier turn)
};

export const PLATINUM = {
  radius:        6,
  minSpeed:      30,    maxSpeed:      90,
  rotSpeed:      4.5,
  maxAge:        15,
  pulseStart:    10,    pulseFast:     13,
  pulseSlowFreq: 10,    pulseFastFreq: 26,
  sparkCount:    8,
  sparkMinSpeed: 40,    sparkMaxSpeed: 120,
  sparkMinAge:   0.25,  sparkMaxAge:   0.55,
  color:  '#e8e8e8',   // silver face
  shine:  '#909090',   // darker inner
  value:  5,
};

export const DILITHIUM = {
  radius:        8,
  minSpeed:      20,    maxSpeed:      60,
  rotSpeed:      1.8,
  maxAge:        20,
  pulseStart:    12,    pulseFast:     17,
  pulseSlowFreq: 6,     pulseFastFreq: 16,
  color:  '#00ffee',   // cyan crystal face
  shine:  '#007060',   // darker teal inner
  value:  50,
};

export const CARGO = {
  radius:           4,    // collision + visual half-size of the crate square
  speedMin:         15,    // px/s drift
  speedMax:         40,
  rotationMin:      0.1,   // rad/s
  rotationMax:      0.4,
  hitFlashDuration: 0.12,  // seconds the flash tint lasts
  splinterCount:    14,
  splinterMinSpeed: 50,    // px/s
  splinterMaxSpeed: 140,
  splinterMinAge:   0.2,   // seconds
  splinterMaxAge:   0.6,
  color:  '#c8a060',       // warm wood tone
  splinterColors: ['#8b5a2b', '#c68642', '#d4a96a', '#6b3a1f', '#a07040'],
  minCoins:     2,
  maxCoins:     6,
  minPlatinum:  0,
  maxPlatinum:  0,
  minDilithium: 0,
  maxDilithium: 0,
};

export const SALVAGE = {
  // Drifting derelict ship. Stay within salvageRadius and the ship fires a salvage
  // beam that cuts it open, filling the progress ring; when full it drops its loot
  // (plus the data-core message, if it carries one). Only the nearest wreck in range is beamed.
  // The beam needs the SALVAGE BEAM door bought open at the station (upgrades.json
  // `salvageSpeed`, whose tiers set the seconds of beaming to complete); until then the
  // only option is to shoot it, which scraps it: a few coins, no loot, no message. Always optional.
  size:             24,    // hull drawing scale (px per shape unit)
  radius:           15,    // collision radius vs bullets and the ship (the hulls are narrow)
  speedMin:         6,     // px/s drift
  speedMax:         18,
  rotationMin:      0.05,  // rad/s
  rotationMax:      0.2,
  salvageRadius:    80,    // px, ship centre to wreck centre, for the beam to lock on
  drainTime:        1.5,   // seconds for a full ring to drain once the ship leaves
  color:            '#8fa3b8', // steel grey hull
  hullLineWidth:    1.5,
  detailColor:      '#5a6a7a', // panel lines, windows, scorch marks
  ringColor:        '#6cf',    // progress arc
  ringWidth:        3,
  ringGap:          9,     // px between hull radius and the progress ring
  // Salvage beam from the ship nose to the wreck while in range.
  beamColor:        '#6cf',
  beamCoreColor:    '#e8fbff',
  beamWidth:        2,
  beamSegments:     9,     // jagged segments in the crackling outer beam
  beamJitter:       4,     // px max sideways offset per segment
  beamFlickerHz:    18,    // alpha flicker rate
  beamImpactRadius: 4,     // glow dot where the beam meets the hull
  sparkRate:        60,    // sparks per second at the impact point
  sparkMinSpeed:    30,    // px/s
  sparkMaxSpeed:    110,
  sparkMinAge:      0.15,  // seconds
  sparkMaxAge:      0.45,
  sparkColors:      ['#fff', '#cff', '#6cf', '#fd8'],
  coreColor:        '#0ff',    // blinking light on wrecks carrying a data core
  coreRadius:       2.5,
  coreBlinkHz:      1.5,
  // Loot on a completed salvage (per-spawn overridable: minCoins, maxCoins, ...).
  minCoins:         8,
  maxCoins:         14,
  minPlatinum:      1,
  maxPlatinum:      2,
  minDilithium:     0,
  maxDilithium:     0,
  // Loot when shot instead (per-spawn overridable: scrapMinCoins, scrapMaxCoins).
  scrapMinCoins:    1,
  scrapMaxCoins:    2,
  // Data-core message banner, shown at the bottom of the screen.
  messagePrefix:    'DATA CORE RECOVERED',
  messageDuration:  7,     // seconds on screen (including fades)
  messageFade:      0.6,   // seconds of fade in / fade out
  messageColor:     '#0ff',
  messageFont:      '14px "Courier New", monospace',
  messageLineHeight: 18,
  messageMaxWidth:  560,   // px before wrapping
  messageBottom:    24,    // px from the bottom edge to the last line
};

export const BEACON = {
  // Fake distress beacon: a lure. Hover within triggerRadius and the hail bar fills;
  // when full the beacon turns red, marks spawn points around itself for springTime,
  // then the per-spawn `wave` warps in. A jackpot appears the moment the wave lands
  // and drains while it lives: clear the wave fast to bank more. Must be triggered
  // (and its wave cleared) to finish the level. Bullets and the ship pass through it.
  size:             12,    // diamond half-height (px)
  radius:           12,    // nominal radius (wrapped drawing / placement)
  speed:            8,     // px/s drift
  triggerRadius:    110,   // px, ship centre to beacon centre, for hailing
  hailTime:         2.0,   // seconds inside triggerRadius to spring the trap
  hailDrainTime:    1.2,   // seconds for a full hail bar to drain once the ship leaves
  springTime:       1.4,   // seconds of telegraph (red beacon + spawn markers) before the wave lands
  waveRadius:       190,   // px from the beacon where wave members appear
  waveMinShipDist:  140,   // px: wave members never land closer than this to the ship
  waveTypes:        ['enemy', 'drone', 'bomber', 'stealth'], // spawn types allowed in `wave`
  // Jackpot (per-spawn overridable: jackpotCoins, jackpotPlatinum, jackpotDilithium, jackpotDrainTime, jackpotFloor)
  jackpotCoins:     40,    // full value when the wave lands
  jackpotPlatinum:  4,
  jackpotDilithium: 0,
  jackpotDrainTime: 25,    // seconds to drain from full to the floor
  jackpotFloor:     0.25,  // fraction still paid however slow you are
  // Look
  color:            '#4ef',    // friendly cyan while idle / hailing
  trapColor:        '#f43',    // red once sprung
  pulseHz:          0.8,       // idle ring pulses per second (speeds up with hail progress)
  pulseHzMax:       4,
  pulseRings:       2,         // concentric expanding rings
  pulseMaxRadius:   60,        // px, how far a pulse ring expands
  antennaLength:    10,        // px mast above the diamond
  triggerRingAlpha: 0.15,      // faint dashed circle showing triggerRadius
  hailRingGap:      8,         // px between the diamond and the hail progress arc
  hailRingWidth:    3,
  markerRadius:     16,        // spawn-point telegraph circle
  markerBlinkHz:    8,
  markerDimAlpha:   0.35,      // marker alpha on the off-beat of its blink
  pingInterval:     0.5,       // seconds between hail beeps at 0 progress …
  pingIntervalMin:  0.08,      // … shrinking to this at full progress
  // Jackpot readout above the beacon
  jackpotColor:     '#fd4',
  jackpotFont:      'bold 14px "Courier New", monospace',
  jackpotOffset:    34,        // px above the beacon centre
  jackpotBarWidth:  70,
  jackpotBarHeight: 4,
  jackpotBarGap:    6,         // px between text baseline and bar
  jackpotEdgeMargin: 20,       // px the readout keeps from the screen edges
};

export const COMET = {
  radius:       8,        // visual + collision radius px
  speedMin:     320,      // px/s
  speedMax:     420,      // px/s
  headColor:    '#8df',   // cyan-blue glow halo colour
  trailRate:    60,       // trail particles spawned per second
  trailRadius:  4,        // px — collision radius of each trail particle
  trailSpeed:   25,       // px/s — trail drifts backward at this speed
  trailSpread:  5,        // px — perpendicular spread from comet centre
  trailMinAge:  0.5,      // seconds a trail particle lives
  trailMaxAge:  1.4,      // seconds
  trailColors:  ['#cff', '#9cf', '#fff', '#ffc', '#ff8', '#f80'],
};

export const MINE = {
  radius:             5,    // visual + collision radius px
  speedMin:           3,     // px/s drift
  speedMax:           10,    // px/s drift
  spikeCount:         8,
  spikeLength:        2,     // px
  color:              '#f80',
  shockwaveMaxRadius: 160,   // px — default max expansion radius
  shockwaveSpeed:     220,   // px/s — default expansion rate
  shockwaveKillBand:  12,    // px — ring half-width for kill detection
  shockwaveColor:     '#f84',
};

// The Mulligan (src/entities/mulligan.js): an armoured hourglass that regrows small and
// medium rocks into large ones.
export const MULLIGAN = {
  radius:       17,    // px, collision; also half the glass's height. A device, not a ship
  hp:           10,
  speed:        22,    // px/s drift, toward the nearest rock it can regrow
  steer:        0.5,   // per s: how quickly its drift turns
  spin:         0.35,  // rad/s: a slow tumble
  range:        280,   // px: how far the beam reaches
  lockDelay:    0.9,   // s it aims before the beam locks on
  growTime:     { small: 3.0, medium: 1.8 }, // s in the beam to become a large rock
  beamDrift:    0.25,  // share of its drift it keeps while beaming
  rockDrift:    0.4,   // the rock moves backwards along its path at this share of its speed
  rechargeTime: 5.0,   // s with its armour open
  armourTime:   0.3,   // s for the armour to open or shut
  charges:      5,     // regrowths before it burns out (each makes a rock worth ~4× as much)
  tickTime:     0.25,  // s between the beam's ticks
  hitFlashDuration: 0.12,
  color:        '#9fd8e8',
  openColor:    '#fd8',
  hitColor:     '#f66',
  armourColor:  '#7c93a8',
  sandColor:    '#fc6',
  // Burnt out: the armour blows off, the glass cracks, the sand runs out, and it tumbles on
  // as a grey husk that now and then tries the beam and fails.
  spentColor:   '#8a8f96',
  spentSpin:    1.1,   // rad/s
  spentSpeed:   75,    // px/s: the burst kicks it off across the field, still deadly to touch
  burstSparks:  50,    // sand thrown out as it goes
  drainTime:    2.5,   // s for the rest of the sand to leak away
  leakTime:     0.05,  // s between leaked grains
  fizzleEvery:  3.5,   // s between failed tries at the beam
  fizzleTime:   0.6,   // s each lasts
  fizzleReach:  0.4,   // share of the way to the rock it gets
  fizzleSparks: 8,
  beamColor:    '#7fe',
  beamWidth:    7,     // px the beam ripples either side
  beamWaves:    3,
  beamSegments: 24,
  beamRipple:   14,    // rad/s
  clockGap:     10,    // px from the rock to the clock face around it
  clockSpeed:   9,     // rad/s, the long hand, backwards
  messagePrefix: 'ENSIGN DOBBS', // banner for the spawn entry's `message`
};

// The DO-OVER door's rewind (src/rewind.js). Prices are in upgrades.json.
export const REWIND = {
  minLives:   3,     // lives after a rewind: what the level started with, but at least this
  priceStep:  150,   // § added per recharge past the end of the door's price list
  // Recording: the last `seconds` of play, `fps` small copies of the screen a second.
  seconds:    8,
  fps:        12,
  scale:      0.5,   // of the canvas; the blur suits worn-out tape
  // Phases, in s
  overTime:   2.2,   // GAME OVER, up to where the tape starts
  slamTime:   0.18,  // the text slamming in, from slamScale
  slamScale:  4,
  glitchTime: 0.8,   // the end of overTime, coming apart
  tapeTime:   3.0,   // the recording played backwards
  suckTime:   0.4,   // the text sucked back into the screen
  suckTurn:   1.2,   // rad it turns as it goes
  offTime:    0.5,   // the picture collapsing
  // Look
  text:       'GAME OVER',
  textFont:   'bold 64px "Courier New", monospace',
  scramble:   0.3,   // chance per letter, at full glitch
  scrambleChars: '#%&@$?/\\<>=+*',
  jump:       14,    // px
  split:      12,    // px between the colour fringes
  fringeA:    '#f24',
  fringeB:    '#2df',
  ghost:      5,     // px
  tears:      7,     // displaced bands per frame
  tearHeight: 26,    // px
  tearShift:  26,    // px
  barHeight:  46,    // px, the rolling noise bar
  barSpeed:   520,   // px/s
  barSpecks:  40,
  label:      '◄◄ REWIND',
  labelFont:  'bold 24px "Courier New", monospace',
  labelColor: '#fff',
  labelPad:   28,
  // "Rewind ready" hourglass under the life icons
  iconSize:   8,
  iconGap:    28,    // px below the life icons
  iconColor:  '#9fd8e8',
  iconSand:   '#fc6',
};

export const BLACKHOLE = {
  radius:            26,       // visual event-horizon radius px
  killRadius:        10,       // ship destroyed within this px from center
  pullStrength:      1200000,  // F = pullStrength / dist^2  (px/s² * px²)
  pullMinDist:       50,       // distance clamp to prevent infinite force
  diskParticles:     60,       // accretion disk particle count
  diskRadiusMin:     32,       // inner edge of accretion disk px
  diskRadiusMax:     80,       // outer edge of accretion disk px
  particleInwardMin: 4,        // px/s minimum inward spiral speed
  particleInwardMax: 14,       // px/s maximum inward spiral speed
  orbitSpeedBase:    120,      // orbit speed = base / dist (rad/s)
  ringPulseFreq:     4,        // event-horizon ring pulse rate rad/s
  glowRadius:        130,      // radius of outer ambient glow px
  coreGlowColor:     'rgba(100,0,180,0.4)',
  outerGlowColor:    'rgba(200,60,0,0.12)',
  ringColor:         '#9030e0',
  particleColors:    ['#ff6600', '#ff9933', '#ffcc44', '#dd44ff', '#9922ee', '#ff3377'],
};

export const PLASMACLOUD = {
  size:           110,      // px — default base radius (override per spawn with `size`)
  speed:          18,       // px/s — default drift speed (override per spawn with `speed`)
  outlinePoints:  48,       // vertices in the morphing outer boundary
  harmonics:      4,        // number of sine waves summed to deform the boundary
  harmonicAmp:    0.09,     // max radius deformation per harmonic (fraction of size)
  morphSpeedMin:  0.3,      // rad/s — slowest boundary wave travel
  morphSpeedMax:  0.9,      // rad/s — fastest boundary wave travel
  blobCount:      7,        // inner glowing lobes that orbit and swell
  blobOrbitMax:   0.55,     // max lobe orbit distance (fraction of size)
  blobRadiusMin:  0.35,     // lobe radius range (fraction of size)
  blobRadiusMax:  0.6,
  blobOrbitSpeed: 0.35,     // rad/s — max lobe orbit speed (random sign)
  blobPulseFreq:  1.2,      // rad/s — lobe swell rate
  arcInterval:    0.35,     // s — average time between crackling arcs
  arcLifetime:    0.12,     // s — how long each arc flickers
  arcSegments:    6,        // jagged segments per arc
  edgeColor:      'rgba(200,120,255,0.55)',
  fillColor:      'rgba(120,40,200,0.10)',
  blobColors:     ['rgba(190,70,255,0.22)', 'rgba(255,60,200,0.18)', 'rgba(90,120,255,0.20)'],
  arcColor:       '#e8c8ff',
  killTime:       3,        // s — continuous exposure inside a cloud that destroys the ship
  warnTime:       1,        // s — exposure at which the warning (flash + countdown ring) begins
  warnColor:      '#ff44cc',
  warnFlashMin:   4,        // Hz — ship flash rate when the warning starts
  warnFlashMax:   14,       // Hz — flash rate just before death
  labelOffset:    30,       // px below ship centre for the status label
};

export const STARS = {
  count:     80,
  minRadius: 0.5,   // px — smallest pinprick
  maxRadius: 1.5,   // px — largest star
  alpha:     0.35,  // opacity (0–1)
};

export const INVULN = {
  invulnDuration: 2.0,  // seconds of invulnerability granted on respawn
  blinkInterval:  0.1,  // seconds per blink toggle while invulnerable
};

export const ASTEROID = {
  sizes: {
    massive:   { radius: 90, speedMin: 15,  speedMax: 35,  hp: 5, childType: 'large',  childCount: 2,  minCoins: 0, maxCoins: 0, minPlatinum: 0, maxPlatinum: 0, minDilithium: 0, maxDilithium: 0 },
    large:     { radius: 50, speedMin: 30,  speedMax: 60,  hp: 3, childType: 'medium', childCount: 2,  minCoins: 0, maxCoins: 0, minPlatinum: 0, maxPlatinum: 0, minDilithium: 0, maxDilithium: 0 },
    medium:    { radius: 25, speedMin: 50,  speedMax: 90,  hp: 2, childType: 'small',  childCount: 2,  minCoins: 0, maxCoins: 0, minPlatinum: 0, maxPlatinum: 0, minDilithium: 0, maxDilithium: 0 },
    small:     { radius: 12, speedMin: 70,  speedMax: 130, hp: 1, childType: null,     childCount: 0,  minCoins: 1, maxCoins: 3, minPlatinum: 0, maxPlatinum: 0, minDilithium: 0, maxDilithium: 0 },
    fragile:   { radius: 38, speedMin: 45,  speedMax: 85,  hp: 1, childType: 'small',  childCount: 10, minCoins: 0, maxCoins: 0, minPlatinum: 0, maxPlatinum: 0, minDilithium: 0, maxDilithium: 0, color: '#c8a0f0', bangSize: 'large' },
    dangerous: { radius: 14, speedMin: 70,  speedMax: 130, hp: 1, childType: 'tiny',   childCount: 12, minCoins: 0, maxCoins: 0, minPlatinum: 0, maxPlatinum: 0, minDilithium: 0, maxDilithium: 0, color: '#f33',    bangSize: 'large', optional: true, dyingDuration: 2.0 },
    tiny:      { radius: 5,  speedMin: 200, speedMax: 340, hp: 1, childType: null,     childCount: 0,  minCoins: 1, maxCoins: 1, minPlatinum: 0, maxPlatinum: 0, minDilithium: 0, maxDilithium: 0, color: '#f33',    maxAge: 5.0, fuseTime: 2.0, bangSize: 'small' },
  },
  minVertices:        8,
  maxVertices:        12,
  jaggedness:         0.35,  // ±35% radius jitter per vertex
  rotationMin:        0.3,   // rad/s
  rotationMax:        0.8,   // rad/s
  safeRadius:         150,   // min distance from ship start position
  hitFlashDuration:   0.12,  // seconds the red-hit tint lasts
  // The countdown before a rock blows itself up: a shot dangerous rock (dyingDuration) and the
  // end of a tiny's life (fuseTime). It blinks between lit and unlit, faster and faster.
  fuse: {
    rateStart: 1.5,          // blinks per second as it starts
    rateEnd:   10,           // … and just before it blows
    litColor:  '#ff5050',
    litFill:   'rgba(255,30,30,0.75)',
    dimColor:  '#7a1818',
  },
};

// Delayed arrivals: any spawn entry with minSpawnTime/maxSpawnTime waits that long, then
// foreshadows its arrival. Rocks tear in through a RIFT (someone is sending them); every
// other type (bosses excepted: they have the arena pull-back) gets a warp FLARE.
export const ARRIVAL = {
  defaultMinTime: 5,     // s, when an entry gives only maxSpawnTime (enemy entries keep 5–10)
  defaultMaxTime: 10,
  // Hostiles a level places at the start (no spawn times) warp in through a flare
  // over this window instead of being there already.
  startMinTime:   0.5,   // s
  startMaxTime:   2.0,   // s
  nextWave:       2.5,   // s: with the field empty, the next arrival lands no later than this
  safeMax:        260,   // px: cap on the ship → rift distance (safeRadius + the rock's reach; the field is 800×600)
  rift: {
    openTime:     1.3,   // s the rift grows before the rock starts to emerge
    sealTime:     0.5,   // s it takes to close once the rock is out
    lengthScale:  2.3,   // × the rock's outer radius: full rift length
    widthScale:   0.22,  // × outer radius: half-width of the open rift
    maxWidth:     22,    // px cap on that half-width
    openWidth:    2,     // px half-width while it's still a crack
    jag:          0.35,  // edge jitter, fraction of the half-width
    points:       14,    // vertices per edge
    flickerHz:    18,    // edge flicker speed
    emergeSpeed:  140,   // px/s the rock is thrown out at (or its own speed, if faster)
    settle:       0.2,   // fraction of the excess speed left after 1 s once solid
    ghostAlpha:   0.45,  // rock alpha as it starts to emerge (→ 1 when clear)
    color:        '#d27bff',
    glowColor:    'rgba(210, 123, 255, 0.35)',
    glowWidth:    6,
    fill:         '#000', // space behind the rift hides the stars
    sparkRate:    40,    // motes/s while open
    sparkSpeed:   [30, 90],
    sparkAge:     [0.3, 0.7],
    sparkRadius:  1.5,
  },
  flare: {
    time:         1.0,   // s of warning before the entity lands
    rings:        3,
    radius:       70,    // px: rings start here and contract to the centre
    color:        '#4cf',
    coreRadius:   4,     // px: bright point at full charge
    flashRadius:  40,    // px: flash ring as it lands
  },
};

// Rock break particles (keyed off the rock's radius and colour). Every break puffs dust
// from across the rock; a final break (no children: smalls, tinies) also throws bright
// sparks and shatters the outline into spinning shards.
export const ROCK_BREAK = {
  dustPerRadius:  0.4,    // dust particles per px of rock radius (large 50 → 20)
  dustMinSpeed:   15,     // px/s outward
  dustMaxSpeed:   80,
  dustMinAge:     0.3,    // seconds
  dustMaxAge:     0.75,
  dustMinRadius:  0.8,
  dustMaxRadius:  2,
  dustColors:     ['#ddd', '#aaa', '#888'], // rocks with their own colour mix it in
  carry:          0.5,    // fraction of the rock's velocity the particles keep
  sparkCount:     14,     // at small-rock radius; scales down for tinies
  sparkRefRadius: 12,
  sparkMinSpeed:  80,
  sparkMaxSpeed:  230,
  sparkMinAge:    0.18,
  sparkMaxAge:    0.45,
  sparkMinRadius: 0.8,
  sparkMaxRadius: 1.8,
  sparkColors:    ['#fff', '#ffeeb0', '#ffc860'],
  shardMinSpeed:  40,     // px/s, outline shards
  shardMaxSpeed:  120,
  shardRotSpeed:  7,      // max rad/s
  shardMaxAge:    0.55,
};

// Game feel: screen shake on rock breaks, a brief hit-stop on big ones, pitch play on
// the shot sound at high fire rates, and a coin chime that climbs as pickups chain.
export const JUICE = {
  shake: {
    rock:  { massive: 7, large: 4, medium: 2, small: 0.8 }, // px added per break, by bangSize
    max:   10,     // px cap on the summed shake
    decay: 0.003,  // shake multiplier per second (Math.pow)
  },
  hitStop: {
    sizes: { massive: 0.05, large: 0.035 }, // real s of hit-stop when a rock of this bangSize breaks
    scale: 0.04,   // game speed during the stop (not 0, so nothing divides by a zero dt)
  },
  fire: {
    // ± pitch jitter on the shot: minJitter at slowCooldown (s) or slower, rising to
    // maxJitter at fastCooldown or faster.
    slowCooldown: 0.25,
    fastCooldown: 0.1,
    minJitter:    0.02,
    maxJitter:    0.10,
  },
  coinChain: {
    window:   0.6,  // s after a pickup in which the next one extends the chain
    step:     1,    // semitones up per chained pickup
    maxSteps: 12,   // cap: one octave up
  },
};

export const HIT_SPARK = {
  count:    5,
  minSpeed: 40,   // px/s
  maxSpeed: 110,  // px/s
  minAge:   0.12, // seconds
  maxAge:   0.28, // seconds
  minRadius: 1,
  maxRadius: 2,
  color:    '#cce',  // pale blue-white
};

export const BULLET = {
  speed: 520,        // px/s, whatever the ship's velocity
  maxDistance: 600,  // px before expiry
  maxAge: 1.2,       // seconds before expiry
  radius: 2,         // drawn radius in px
  fireBuffer: 0.15,  // s — a tap this close before the cooldown ends still fires when it does
  // Fire rate is the WEAPONS door's FIRE DELAY upgrade (src/upgrades.json). Hold Space to auto-fire.
};

// Weapon heat (src/heat.js), counted in shots. How many the cannon takes and how fast it cools
// are the HEAT SINK and COOLANT doors' upgrades (src/upgrades.json).
export const HEAT = {
  coolDelay: 0.5,        // s without firing before it starts to cool (longer than the slowest FIRE DELAY)
  showFrom:  0.35,       // share of the limit at which the bar appears
  hotFrom:   0.75,       // ... and at which it turns hotColor
  warmColor: '#fb0',
  hotColor:  '#f53',
  sparks:    12,         // thrown off as it overheats
  flashHz:   4,          // of the label while it's offline
  label:     'OVERHEATED',
  bar: { width: 30, height: 3, offset: 26, labelGap: 4, backColor: 'rgba(255,255,255,0.18)', font: '11px "Courier New", monospace' }, // offset: px below the ship's centre
};

export const SHIP = {
  size: 14,                // base radius in px
  rotationSpeed: 4.5,      // radians per second
  thrustAccel: 250,        // pixels per second^2 (THRUST POWER upgrade tier 0 overrides this)
  friction: 0.45,          // velocity multiplier per second (lower = more drag)
  maxSpeed: 420,           // pixels per second
  flameColor: '#f60',      // thrust flame stroke colour
};

// Shield component (src/entities/shield.js): a damage-absorbing bubble any asteroid or hostile
// can wear, set by the `shield` spawn option (preset name | hp number | { preset, ...overrides }).
// A preset is a flavour; the spawn entry may override any field of `defaults`.
export const SHIELD = {
  defaults: {
    hp:          2,        // shield HP; a hit removes the bullet's damage, never spilling into hull hp
    regenDelay:  3.0,      // seconds after the last hit before a damaged shield regenerates
    regenRate:   2.0,      // shield HP per second while regenerating (0 = never)
    respawn:     3.0,      // seconds after popping before it starts regrowing from 0 (0 = never comes back)
    bullets:     'absorb', // 'absorb': the bullet is spent | 'deflect': it bounces off (still costs shield hp)
    onRam:       'kill',   // 'kill': ramming it is a normal collision | 'bounce': the ship bounces off the bubble
    cloud:       'none',   // 'strip': a plasma cloud pops it and holds it down | 'none'
    blast:       'none',   // 'pop': a mine shockwave sweeping over it pops it | 'none'
    look:        'ring',   // 'ring': a plain arc in `color` | 'bubble': a wobbly iridescent soap bubble in `hues`
    color:       '#4af',   // ring colour (and the glow of both looks)
    hues:        [180, 300], // bubble: hue sweeps between these two (degrees), around the ring and over time
    lightness:   65,       // bubble: HSL lightness %
  },
  presets: {
    enemy:    {},          // the original enemy shield: the defaults as they are
    hollow:   { hp: 3, regenDelay: 2.5, regenRate: 1, respawn: 6, onRam: 'bounce', cloud: 'strip',
                blast: 'pop', look: 'bubble', color: '#8cf' },            // L33's "soap bubbles"
    mirror:   { hp: 3, regenDelay: 2.5, regenRate: 1, respawn: 6, bullets: 'deflect', onRam: 'bounce',
                cloud: 'strip', blast: 'pop', look: 'bubble', color: '#ddf', hues: [200, 240], lightness: 85 },
    fortress: { hp: 8, regenRate: 0, respawn: 0, onRam: 'bounce', blast: 'pop', color: '#fc4' }, // chip it away; it never returns
  },
  defaultPreset: 'hollow', // preset for a numeric `shield: N` (except enemies: ENEMY.shieldPreset)
  // Spawn types that can wear one: every ASTEROID size plus these.
  hostileTypes:  ['enemy', 'drone', 'stealth', 'bomber', 'doppel', 'boss'],

  offset:        7,      // px gap between the owner's radius and the ring
  flashColor:    '#fff', // ring colour while flashing from a hit
  flashDuration: 0.15,   // seconds the ring flashes after a hit
  alphaFlash:    1.0,    // ring alpha while flashing
  // How lit it is shows the hits left: `dim` is none, up to `lit` at brightHp or more. Any
  // part of an hp stops a whole hit, so a regrowing shield counts it as one.
  brightHp:      3,
  brightenRate:  5,      // hits/s its look catches up at
  dim: { alpha: 0.05, lineWidth: 1,   glow: 0,  fill: 0 },    // fill: alpha of the glow inside it
  lit: { alpha: 1,    lineWidth: 2.5, glow: 12, fill: 0.16 },

  bubble: {
    segments:    40,     // polyline segments around the bubble
    wobbleAmp:   1.6,    // px radius wobble
    wobbleLobes: 3,      // bumps around the rim
    wobbleSpeed: 2.2,    // rad/s
    hueSpeed:    0.9,    // rad/s the colour bands drift
    dentDepth:   5,      // px the rim dents in at the point of a hit (fades with the flash)
    dentWidth:   6,      // higher = narrower dent (cosine power)
    highlightArc: 0.7,   // rad either side of the hit point drawn in flashColor while flashing
  },
  ram: {
    damage:      1,      // shield hp a bounce costs
    restitution: 0.8,    // share of the ship's inbound speed returned on a bounce
    minSpeed:    120,    // px/s outward speed after a bounce, at least
    cooldown:    0.25,   // seconds before the same shield can be bounced off again
  },
  pop: {
    count:       14,     // droplet particles
    minSpeed:    60,
    maxSpeed:    150,
    minAge:      0.25,
    maxAge:      0.5,
    radius:      1.5,
  },
};

// THE BUBBLE (station door, src/ship-shield.js): the player's own shield. Its hits per tier are
// in upgrades.json.
export const SHIP_SHIELD = {
  preset:      'hollow',  // the soap bubble, but it never grows back in flight
  overrides:   { regenDelay: 0, regenRate: 0, respawn: 0 },
  grace:       1.0,  // s of invulnerability after a hit
  minBounce:   140,  // px/s the ship leaves something solid at, at least
  restitution: 0.8,  // share of its closing speed it keeps
  icon: { radius: 10, lineWidth: 2.5, gap: 0.5, color: '#8cf', spentColor: 'rgba(136,204,255,0.22)' }, // gap: rad between segments
};

export const ENEMY = {
  radius:              12,     // collision and visual radius px
  color:               '#f44', // stroke colour
  hitFlashDuration:    0.12,   // seconds the red-hit tint lasts
  shieldPreset:        'enemy', // SHIELD.presets entry used by the numeric `shield: N` spawn option
  bullet: {
    speed:       280,  // px/s
    maxDistance: 520,  // px before expiry
    maxAge:      1.4,  // seconds before expiry
    radius:      2,
  },
};

export const BOMBER = {
  radius:           22,
  color:            '#f64',   // warm orange-red — distinct from all other enemies
  hitFlashDuration: 0.14,
  speed:            38,       // px/s slow drift
  hp:               8,
  shotInterval:     3.5,      // seconds between missile launches
  missile: {
    radius:        3,
    color:         '#ff8',    // bright yellow
    speed:         210,       // px/s max
    accel:         290,       // px/s²
    turnRate:      3.0,       // rad/s — quite agile once up to speed
    maxAge:        4.5,       // seconds until self-destruct
    sparkCount:    5,
    sparkMinSpeed: 50,        sparkMaxSpeed: 130,
    sparkMinAge:   0.15,      sparkMaxAge:   0.40,
    sparkColor:    '#ff8',
  },
  fragMinSpeed:  70,
  fragMaxSpeed: 190,
  fragRotSpeed:   3.2,
  fragMaxAge:     1.5,
  sparkCount:    20,
  sparkMinSpeed:  80,         sparkMaxSpeed: 260,
  sparkMinAge:    0.45,       sparkMaxAge:   1.2,
  sparkColors:   ['#f64', '#f80', '#f42', '#ffc', '#f00'],
};

export const STEALTH = {
  radius:           12,     // collision and visual radius px
  color:            '#a4f', // purple — distinct from red enemy and cyan drone
  cloakAlpha:       0.07,   // barely-visible shimmer while cloaked
  uncloak:          0.40,   // seconds to fade in before firing
  recloak:          0.60,   // seconds to fade out after firing
  shotInterval:     3.0,    // seconds between shots while cloaked
  rotSpeed:         0.9,    // rad/s — slowly rotates even while cloaked
  hitFlashDuration: 0.30,   // long enough to see the flash through the cloak
  hp:               1,
  bullet: {
    speed:       260,
    maxDistance: 480,
    maxAge:      1.3,
    radius:      2,
  },
  fragMinSpeed: 55,   // px/s minimum fragment velocity
  fragMaxSpeed: 145,  // px/s maximum fragment velocity
  fragRotSpeed: 4.2,  // rad/s max fragment spin
  fragMaxAge:   1.0,  // seconds before fragment disappears
  sparkCount:      8,
  sparkMinSpeed:  40,
  sparkMaxSpeed: 120,
  sparkMinAge:   0.20,
  sparkMaxAge:   0.50,
  sparkColor:    '#c88fff', // lighter purple for sparks
};

export const DRONE = {
  leashColor:       '#fd6', // the little transmitter on Space Command's own (after L35)
  leashedAfter:     35,     // level
  radius:           8,      // collision and visual radius px
  color:            '#4ef', // cyan stroke — visually distinct from red enemy
  hitFlashDuration: 0.10,   // seconds the white-hit tint lasts
  speed:            110,    // px/s max speed
  accel:            160,    // px/s² thrust in current heading direction
  turnRate:         1.6,    // rad/s max heading change — limits sharpness of curve
  hp:               1,
  sparkCount:       10,
  sparkMinSpeed:    55,
  sparkMaxSpeed:    150,
  sparkMinAge:      0.3,
  sparkMaxAge:      0.65,
  sparkMinRadius:   1.5,
  sparkMaxRadius:   3.5,
  sparkColor:       '#4ef',
};

// Doppel: a printed copy of the player's ship (src/entities/doppel.js). It starts as an
// ECHO that replays the player's own inputs from echoDelay seconds ago, then LEARNS
// (on its first hit, or after learnTime) and switches to a steering AI. Both modes use
// the player's ship physics and the player's current THRUST / RECHARGE upgrade values.
export const DOPPEL = {
  hp:                 3,
  color:              '#fd4',  // "Rusty Lemon" yellow, so it never reads as the player's white ship
  echoAlpha:          0.55,    // echo mode draws translucent and dashed, like a recording
  echoDash:           [5, 4],
  hitFlashColor:      '#fff',
  hitFlashDuration:   0.12,
  echoDelay:          1.5,     // s behind the player's inputs while echoing
  learnTime:          15,      // s of echoing before it learns on its own
  learnRingDuration:  0.6,     // s the "learned" ring expands
  learnRingRadius:    40,      // px final radius of that ring
  warpInDuration:     0.8,     // s materialising (invulnerable, frozen) after spawning
  warpRingRadius:     36,      // px ring that collapses onto it while materialising
  blinkRate:          14,      // Hz blink after an asteroid bump (cosmetic: bullets still hit)
  bumpCooldown:       1.0,     // s before another asteroid bump can cost hp (each bump costs 1)
  bumpSpeed:          160,     // px/s it is knocked away from the rock
  // AI steering (positions are toroidal deltas to the player)
  standoff:           230,     // px it tries to hold from the player
  closeDistance:      120,     // px inside which it turns and backs off
  thrustCone:         0.5,     // rad: thrusts only when facing within this of its target heading
  fireCone:           0.14,    // rad: fires only when aimed within this
  fireRange:          520,     // px
  aimError:           0.08,    // rad random spread per AI shot
  cooldownMult:       1.6,     // × the player's recharge cooldown
  thrustMult:         0.85,    // × the player's thrust acceleration
  jukeMinInterval:    1.4,     // s between sideways dodges
  jukeMaxInterval:    2.6,
  jukeDuration:       0.55,    // s of turning 90° and thrusting
  avoidMargin:        45,      // px of clearance it keeps from asteroid edges
  bullet: {
    speed:       420,   // px/s (the player's is 520, so its shots stay dodgeable)
    maxDistance: 560,
    maxAge:      1.35,
    radius:      2,
  },
  // Default loot when the spawn entry gives none.
  minCoins: 8, maxCoins: 16, minPlatinum: 1, maxPlatinum: 3, minDilithium: 0, maxDilithium: 0,
};

// Shared boss framework (src/entities/boss.js). A `boss` spawn entry names its boss
// (`name`, a key of `roster`); a boss without its own class in src/entities/bosses/
// falls back to the base Boss, which drifts and fires like the old placeholder enemy.
// A freed child of the Queen (L35's ending, and THE NURSERY): a drone on the player's side.
export const CHILD = {
  color:  '#7f9',
  radius: 8,
  speed:  230,         // px/s
  accel:  520,
};

// THE NURSERY (src/brood.js): calling one. How long it rests between visits is the
// door's upgrade (src/upgrades.json).
export const BROOD = {
  visit:      10,      // s it stays
  damage:     1,       // per bite, like a shot
  biteEvery:  0.9,     // s before it can bite again; turning round for another go makes it nearer 2
  firstBite:  0.2,
  reach:      14,      // px from a target's edge to bite it
  range:      150,     // px from the ship to a target's edge: it goes for nothing further off
  seeStealth: 0.4,     // visibility at which it notices a stealth ship
  tearFrom:   34,      // px behind the ship
  tearRadius: 30,
  tearSparks: 14,
  ring:       48,      // px: circling the ship with nothing to do
  ringSpeed:  2,       // rad/s
  fade:       1.5,     // s of flickering before it goes
  denyTime:   0.4,     // s the icon shows red when called too soon
  icon: { radius: 11, scale: 0.7, beside: 32, restColor: 'rgba(119,255,153,0.35)', denyColor: '#f55' },
};

// The Queen (L35, src/entities/bosses/queen.js): a false exit, then holes in pairs that she
// reaches through.
export const QUEEN = {
  radius: 60, // px: the death blasts and debris (what can be hit is the holes)
  lure: {
    biteRange:   85,   // px from its centre at which it bites (the real exit takes the ship at ~40)
    patience:    10,   // s before it gives up waiting and drifts toward the ship
    creepAccel:  12,   // px/s gained per second after that
    creepMax:    110,  // px/s
    throwSpeed:  330,  // px/s the ship is thrown clear at
    protect:     2.5,  // s of invulnerability with it
    snapTime:    0.5,  // s for the teeth to spring and meet
    holdTime:    0.5,  // s they stay shut before the arena grows
    shutTime:    0.8,  // s for the false exit to shrink away
    mouthRadius: 110,  // px: how wide it gapes
    shake:       12,   // px
    sparks:      40,
  },
  hole: {
    radius:   44,      // px
    entry:    0.75,    // × radius: how far in something must be to go down the tunnel
    solid:    0.8,     // × radius: hitbox of an eye or a mouth in a hole
    openTime: 1.0,     // s to open
    spread:   0.31,    // × arena width / height: the ellipse they sit on
    glowFade: 2,       // per s
    marks:    8,       // beads or barbs round the rim
    rimSpin:  0.4,     // rad/s
    dark:     '#050010',
    colors:   ['#4cf', '#fb4'], // the two pairs
    names:    ['BLUE', 'ORANGE'], // what Ensign Dobbs calls them
    nearRange: 150,    // px: this close to an empty hole, a line shows where it comes out
  },
  eye: {
    rise:       0.35,  // s to come up or go down
    solid:      0.5,   // how far up it must be to hit and be hit
    warn:       0.8,   // s the next hole glows before it comes up
    dwell:      7,     // s in one hole
    firstShot:  1.4,   // s after it comes up
    shotEvery:  1.5,
    shotWarn:   0.45,  // s the other end glows before a shot leaves it
    shotSpeed:  230,   // px/s
    pointBlank: 110,   // px: it holds its fire while the ship is this close to where the shot comes out
    winceTime:  0.4,   // s it screws up when hurt from behind
    winceShake: 3,     // px
    pulseTime:  0.16,  // s for a hit to run down the tunnel to it
    lidTime:    0.35,  // s the lid stays down after a shot from the front
    pupilShift: 0.3,   // × its half-width: how far the pupil follows the ship
    rockDamage: { small: 1, medium: 4, large: 8, massive: 12, fragile: 3 }, // sent into it from behind
    bounce:     260,   // px/s the ship is thrown back at when it flies into the back of it
    hitSparks:  5,
  },
  mouth: {
    firstDelay: 11,    // s before its first visit: time to learn the eye
    every:      5,     // s between visits
    warn:       1.4,   // s of flashing red and teeth showing before it opens
    openTime:   3,     // s it breathes in
    rise:       0.25,
    solid:      0.5,
    biteTime:   0.3,
    pullRange:  300,   // px
    shipPull:   130,   // px/s² up close, half that at the edge of its range (the first thrusters give 250)
    rockPull:   110,
    rocks:      ['fragile', 'medium', 'medium'], // what it spits out as it goes, in turn
    rockCap:    3,     // it spits no more with this many of its rocks about
    spitSpeed:  85,    // px/s
    spitSpread: 0.6,   // rad either side of the ship
    teeth:      11,
    color:      '#f35',
    boneColor:  '#ffe8d0', // the front fangs' outline
    toothColor: '#2a0814', // the front fangs are filled, to stand out from the row behind
  },
  claw: {
    warn:       1.2,   // s the fingers feel round the rim, following the ship
    speed:      430,   // px/s it reaches at
    reach:      360,   // px
    hold:       0.7,   // s it hangs there after a miss
    backSpeed:  300,   // px/s
    dragSpeed:  95,    // px/s it pulls the ship in at, or slower when it's close:
    minDrag:    2.8,   // s at least before the ship reaches the teeth
    grabFrom:   60,    // px from its hole before it can grab
    hp:         5,     // damage that makes it let go (all of it hurts her too)
    dropSpeed:  240,   // px/s the ship is thrown off at, away from the hole
    handRadius: 20,
    armRadius:  15,
    joints:     4,
    bow:        12,    // px the arm sways
    flashTime:  0.1,
    sparks:     20,
  },
  brood: {
    warn:   1.5,       // s the eggs swell
    each:   2,         // drones from each end
    cap:    5,         // of hers alive at once
    from:   52,        // px from the middle of the hole
    drone:  { minCoins: 0, maxCoins: 1 }, // spawn entry
    sparks: 8,
    color:  '#4ef',    // like the drones
  },
  // The end of the fight (queen-leash.js).
  through: {
    gather:  1.7,      // s for the holes to circle in on each other
    twist:   2.5,      // rad they turn on the way
    emerge:  1.6,      // s for her to come through
    protect: 1.0,      // s of invulnerability after that
    rumble:  5,        // px of shake, building up
    shake:   16,
    sparks:  90,
  },
  leash: {
    radius:    108,    // px: her palm
    eyeRadius: 46,
    mawRadius: 88,     // px: the ship is eaten this close to the middle, while it's a mouth
    mawTime:   0.35,   // s for the eye to become a mouth
    spin:      0.28,   // rad/s: the bolts come round
    drift:     18,     // px/s after the ship
    ease:      0.25,   // share of the old velocity left after 1 s
    bounce:    180,    // px/s the ship bounces off her at
    fingers: [         // rad round the palm, px long, px thick at the root (the last is a thumb)
      { angle: -0.85, length: 120, width: 24 },
      { angle: -0.3,  length: 150, width: 26 },
      { angle:  0.25, length: 145, width: 26 },
      { angle:  0.8,  length: 105, width: 23 },
      { angle:  2.2,  length: 95,  width: 30 },
    ],
    spots: [[-1.2, 78, 9], [0.0, 80, 7], [0.95, 76, 10], [2.5, 74, 8], [4.0, 82, 6]], // [rad, px out, px wide] small eyes
    boxAt:     3.14,   // rad, px: where the transmitter sits
    boxFrom:   72,
    bolt: {
      at:      [1.5, 3.14, 4.6], // rad round the palm
      from:    118,    // px from the middle
      radius:  15,
      hp:      16,
      color:   '#fd6',
      unscrew: 5,      // rad it has turned by the time it goes
      shake:   10,
    },
    firstOrder: 2.5,   // s before the first order
    rest:       2.4,   // s between orders, down to half that with one bolt left
    tell:       1.3,   // s from an order to its attack
    orders:     ['burn', 'swarm', 'hold', 'feed'],
    holdWarn:   0.5,   // s more of the fingers feeling for the ship
    burn:  { volleys: 3, every: 0.6, spread: [-0.16, 0.16], speed: 210 },
    swarm: { cap: 4 },
    feed:  { time: 2.6, speed: 135, pull: 60, pullRange: 420 }, // s, px/s, px/s², px
  },
  child: {             // a freed drone, in this fight (its looks: CHILD)
    perBolt:   3,
    speed:     190,    // px/s
    accel:     420,
    reach:     20,     // px from a bolt to bite it
    bite:      1.4,    // s between bites
    damage:    0.5,
    sparks:    3,
    ring:      165,    // px: circling her
    shipRing:  46,     // px: circling the ship
    ringSpeed: 1.6,    // rad/s
  },
  free: {              // s from the last bolt breaking
    musicAt:   1.8,    // silence until then
    speechAt:  2.4,
    lootAt:    3.6,
    leaveAt:   5.6,    // a hole opens under her
    openTime:  0.9,
    leaveTime: 1.6,
    total:     8.3,
    healTime:  1.6,
    drag:      0.15,   // share of her drift and spin left after 1 s
    boxSpeed:  40,     // px/s the transmitter floats off at
    boxSpin:   0.7,
    boxSparks: 5,      // per s
    color:     '#9fe',
  },
  nextPhaseDelay: 1.5, // s at most before a new phase shows what it brings
  choke: {             // a purple rock went off in its mouth
    time:   4,         // s the mouth hangs open and the eye can't shut
    damage: 0.12,      // of max hp
    shake:  10,
    sparks: 50,
    color:  '#c8a0f0',
  },
  restless: {          // after 40%
    turn:   0.16,      // rad/s the holes travel round the arena
    tempo:  1.35,      // × its shots, moves and visits
    spread: [-0.22, 0.22], // rad: two shots at a time, either side of the ship
  },
};

// Boss-fight arena: in the seconds before a boss warps in, the world grows and the
// camera pulls back to show all of it. Speeds stay in px/s, so the fight has more room.
export const ARENA = {
  scale:        1.5,  // world size × the canvas (800×600 → 1200×900); camera zoom = 1 / scale
  zoomLead:     2.4,  // s before the first boss warps in that the pull-back starts
  zoomDuration: 2.0,  // s for the camera to ease out (keep ≤ zoomLead so it lands first)
  exitZoomIn:   true, // ease the camera back in on the exit wormhole as the ship leaves
  starParallax: 0.5,  // share of the camera zoom the starfield follows (0 = fixed, 1 = with the world)
  shake: {
    rumble:     4,    // px: peak shake as the pull-back builds (grows with its progress)
    impact:     14,   // px: shake when it lands, fading over impactTime
    impactTime: 0.7,  // s
  },
};

export const BOSS = {
  // Defaults when a boss entry gives none
  hp:               50,
  size:             110,   // collision and visual radius px
  speed:            25,    // px/s drift
  shotInterval:     1.5,   // s between shots (placeholder behaviour)
  minSpawnTime:     4,     // s after the level starts before it warps in
  maxSpawnTime:     6,
  spawnSafeMax:     300,   // px: cap on the ship → boss spawn distance (safeRadius + size)
  color:            '#f84',
  innerScale:       0.55,  // inner hull outline of the placeholder body
  hitFlashColor:    '#fff',
  hitFlashDuration: 0.12,
  spin:             0.15,  // rad/s slow turn (parts rotate with it)
  warpInDuration:   1.2,   // s materialising: harmless and untouchable
  warpRingScale:    1.8,   // × radius: ring that collapses onto it while materialising
  bullet: {
    speed:       260,  // px/s
    maxDistance: 600,
    maxAge:      2.0,
    radius:      3,
  },
  // { type: 'sparks' } boss events: a spray of spark particles (count, colour and the
  // spray's direction come with the event).
  sparks: {
    minSpeed:  80,
    maxSpeed:  260,
    minAge:    0.25,
    maxAge:    0.7,
    minRadius: 1.5,
    maxRadius: 3.5,
    color:     '#ffd27a',
  },
  part: {
    radius:           14,
    hp:               3,
    color:            '#fd4',
    hitFlashDuration: 0.12,
  },
  // HP bar, top centre. Shown for any boss.
  bar: {
    width:          360,
    height:         8,
    nameY:          12,    // px from the top to the name text
    barY:           32,    // px from the top to the bar
    font:           '13px "Courier New", monospace',
    backColor:      'rgba(255,255,255,0.15)',
    chipColor:      '#fff',
    tickColor:      'rgba(255,255,255,0.7)',
    tickHeight:     4,     // px the phase ticks stick out above and below the bar
    shieldColor:    '#6cf',
    shieldHeight:   3,     // px strip over the bar for the boss's shield
    fillInDuration: 1.0,   // s the bar takes to fill on arrival
    fade:           0.5,   // s fade in / out
    chipDelay:      0.35,  // s the white "damage chip" holds before draining
    chipRate:       0.5,   // fraction of max hp per s it drains
    devTagGap:      10,    // px below the bar to the [DEV] tag while a bar is up
  },
  // Taunt banner (bottom centre, _renderBanner keys). The prefix is the boss's title.
  banner: {
    messageDuration:   3.5,
    messageFade:       0.4,
    messageColor:      '#f84',
    messageFont:       '15px "Courier New", monospace',
    messageLineHeight: 20,
    messageMaxWidth:   560,
    messageBottom:     28,
    arrivalDefault:    'Hostile signature inbound.',
  },
  death: {
    duration:        1.6,  // s of chained blasts before the final explosion
    blastInterval:   0.14, // s between blasts
    blastSpread:     0.8,  // × radius: how far from the centre blasts land
    blastScale:      0.25, // × radius: size of each blast
    drag:            0.3,  // velocity kept per second while dying
    spin:            1.2,  // rad/s tumble while dying
    flickerRate:     18,   // Hz hull flicker while dying
    slowMoScale:     0.3,  // game speed at the final explosion, easing back to 1
    slowMoDuration:  0.8,  // real s of slow-mo
  },
  devDamage:         0.1,  // F2 + Shift+K: fraction of max hp knocked off the boss
  // Per-boss look, music and phases. `music` names a TRACKS entry in music.js and
  // falls back to 'enemy' while that track doesn't exist. `phases`: hp fractions that
  // trigger the boss's onPhase hook, each with an optional taunt banner and music.
  // `arrival` / `defeat`: taunt banners when it warps in and when it dies.
  roster: {
    wrangler: {
      color:   '#d94',
      music:   'bossWrangler',
      arrival: 'Easy now. Nobody move, and nobody gets herded.',
      defeat:  'Tell the herd... I tried.',
      salvage: 1, // derelict wrecks (SALVAGE) left drifting where it dies
      phases: [
        { at: 0.5, taunt: 'Alright, partner. STAMPEDE.', music: 'bossWranglerStampede' },
        { at: 0.1, taunt: 'YEE-HAW!', music: 'bossWranglerFrenzy' },
      ],
    },
    hollow: {
      color:   '#9b8',
      music:   'bossHollow',
      arrival: 'MINING OPERATION ACTIVE. PLEASE CLEAR THE WORK AREA.',
      defeat:  '...still hungry.',
      phases: [
        { at: 0.5, taunt: 'HOLD CAPACITY CRITICAL. VENTING.', music: 'bossHollowVent' },
      ],
    },
    tug: {
      color:   '#a8f',
      music:   'bossTug',
      arrival: '...kssht... RETURNING YOUR ROCKS... kssht...',
      defeat:  '...slack... in the line...',
      phases: [
        { at: 0.66, taunt: '...TOWING CAPACITY EXCEEDED... RELEASING LOAD...', music: 'bossTugRowdy' },
        { at: 0.33, taunt: '...kssht... BRAKES... NOT FOUND...', music: 'bossTugRunaway' },
      ],
    },
    officer: {
      color:   '#fd4',
      music:   'bossOfficer',
      arrival: 'This meeting could have been an email. Instead, it\'s an acquisition.',
      defeat:  'I have a non-compete with God.',
      lock:    'Hostile takeover in progress. Please hold.', // its first beam lock
      // Each lock that goes into collections shows the next line, until they run out.
      debt: [
        'Insufficient funds? No problem. I\'ll put it on your tab.',
        'Your account has been sent to collections.',
        'Minimum payment: everything.',
      ],
      vault:   'That was the petty cash!',                   // its vault is destroyed
      phases: [
        { at: 0.66, taunt: 'Let\'s circle back. With guns.', music: 'bossOfficerHostile' },
        { at: 0.33, taunt: 'LIQUIDATION SALE. EVERYTHING MUST GO.', music: 'bossOfficerLiquidation' },
      ],
    },
    inquisitor: {
      color:   '#f6c',
      music:   'bossInquisitor',
      arrival: 'The audit is holy. The audit is just. Come inside. (You may not adjust.)',
      defeat:  'This is... a procedural... violation...',
      inside:  'Welcome, sinner. Please be seated. The choir will see you now.',
      // As each wall falls silent.
      walls: [
        'Do NOT bounce the exhibits!',
        'That was a HISTORIC wall! It had a plaque!',
        'I feel... unwell. Did somebody swallow a purple one?',
      ],
      sick:    'Oh no. Oh no no no. Everybody OUT.',
      bell:    'NOT THE BELL! It\'s... so... LOUD...',
      toll:    'EVENSONG! Please be thrown backwards!',      // the docked bell's first toll
      sweep:   'Step into the light. It is mandatory.',       // the docked rose window's first beam
      rebuilt: 'Inspected. Approved. REASSEMBLED.',
      bare:    'That was the last of my cathedral. I would like to speak to your manager.',
      phases: [
        { at: 0.5, taunt: 'My CATHEDRAL! While one stone stands, so do I. Gargoyles! WAKE UP and FETCH!' },
      ],
    },
    maxim: {
      color:   '#8cf',
      music:   'bossMaxim',
      arrival: 'Attention, criminals. I have prepared some remarks.',
      defeat:  'This is not a retreat! This is a TACTICAL WITHDRAW-',
      caught:  'Unhand my pod! Do you know who I THINK I am?', // the pod is shot or caught
      // The speech, a line at a time, until the player shoots at him.
      speech: [
        'Order. What IS order? Webster\'s defines order as...',
        'I am reminded of my childhood, which was also a victory.',
        'I would like to thank me, without whom I would not be here.',
        'Chapter two. The importance of chapters.',
        'I see some of you checking your watches. I have REMOVED your watches.',
        'As I once told a mirror: "You\'re welcome."',
        'In conclusion of the introduction...',
        'Please hold your surrender until the end.',
      ],
      speechOver: 'Thank you. There will be no questions. FIRE!',
      interrupted: 'You INTERRUPTED me! I had thirty-one more minutes!',
      orders: {
        broadside: 'BROADSIDE! In a line! A STRAIGHT line!',
        pincer:    'PINCER! Both sides! Fire toward the middle!',
        ram:       'RAMMING SPEED! That means go fast, INTO things!',
      },
      // His own side hits him: the next line each time, round and round.
      friendly: [
        'That was ME! You shot ME!',
        'I am the LARGE one! Do not shoot the LARGE one!',
        'Who trained you people? ...Don\'t answer that.',
        'I said FIRE, not FIRE AT ME!',
      ],
      coachPrefix: 'ENSIGN DOBBS',
      coach:       'They\'re aiming at you! Get HIM behind you! Gold lines hit him!',
      breachCoach: 'They\'ve holed him! Shoot him NOW!',
      breach:      'PROTECT ME! I am the most important one!',
      vexPrefix: 'VEX (RECORDED)',
      vex:       'If you\'re hearing this, I\'m dead. This beacon has his fleet\'s command codes. Fly through it!',
      // A beacon turns the fleet on him, then he gets it back: the next line each time.
      forged: [
        'THE FLAGSHIP IS THE TARGET. HUGS, VEX.',
        'NEW ORDERS. SEE THE LARGE ONE? SHOOT IT.',
        'SALUTE THE ADMIRAL. WITH EVERYTHING.',
        'THIS IS DEFINITELY YOUR ADMIRAL. SHOOT ME.',
      ],
      forgedPrefix: 'FORGED ORDER',
      regained: [
        'Those are MY ships! I have changed the password! It is "Maxim"!',
        'New password! "Maxim2"! Nobody will EVER guess it!',
        'WHO keeps doing that? Password is now "password"! Reverse psychology!',
      ],
      lastShips: 'Send EVERYONE! The reserves! The band! The band\'s reserves!',
      lastBeacon: 'Last beacon. This one goes to everyone who ever served under him.',
      mutiny:    'You came BACK! I knew you would! ...Why are you all facing ME?',
      alone:     'The fleet has requested reassignment? ALL of it? Fine! I\'ll do it MYSELF!',
      phases: [
        { at: 0.5 },  // the last of his ships
        { at: 0.25 }, // the last stand
        { at: 0.1 },  // Vex's last beacon
      ],
    },
    queen: {
      color: '#c6f',
      title: 'The Queen',
      music: 'bossQueen',
      reveal: { prefix: 'ENSIGN DOBBS', text: 'That is NOT the exit. Exits do not have TEETH.' },
      coachPrefix: 'ENSIGN DOBBS',
      coach: { // tips, once each; {color} is the pair's
        rules: 'Matching holes are one tunnel! The eye is in a {color} one. Shoot the OTHER {color} hole!',
        front: 'It blinked. The front is armoured! Shoot the OTHER {color} hole, get it from behind!',
        claw:  'She has HANDS? Shoot the arm! Shoot ALL the arm!',
        held:  'It\'s got you! Turn round and shoot the ARM before it reaches the teeth!',
        through: 'The holes are tearing! Captain, she is coming THROUGH!',
        leash:   'That box on her has Space Command stencilled on it. She is on a LEASH! Break the three BOLTS!',
        children: 'The little ones are free! They\'re going for the bolts! They\'re on OUR side!',
        brood: 'Eggs in the {color} holes! Those are about to stop being eggs!',
        mouth: 'TEETH in the {color} tunnel! Stay out of BOTH ends until they go!',
      },
      phases: [
        { at: 0.7, taunt: '...hold still, Captain. It never hurts. You have done this before...', music: 'bossQueenClaw' }, // the claw
        { at: 0.4, taunt: '...the children are hungry, Captain. The children are always hungry...', music: 'bossQueenBrood' }, // the brood
        { at: 0.15, music: 'silence' }, // dragged through: what's left is the bolts
      ],
      leashMusic: ['bossQueenLeash', 'bossQueenLeash1', 'bossQueenLeash2'], // by bolts broken
      freeMusic:  'bossQueenFree',
      voicePrefix: 'TRANSMITTER (YOUR VOICE)',
      orders: { // one after another, once round and then the next line of each
        burn:  ['Captain to Queen. Burn it.', 'Burn it. That is an order. It was always an order.'],
        hold:  ['Hold it still.', 'Hold it still. It wriggles. I would know.'],
        swarm: ['Send the children.', 'Send the rest of the children.'],
        feed:  ['Feed.', 'Feed. There will be another one along tomorrow.'],
      },
      losing: 'Queen, h-h-hold. Hold. Do not listen to the children. Do n-n-not-',
      freed:  '...oh. ...It is quiet. Was that you? The other you?',
    },
    original: {
      color:   '#fa3',
      music:   'bossOriginal',
      looseMusic: 'bossOriginalLoose', // his tether is off
      healMusic:  'bossOriginalHeal',
      huntMusic:  'bossOriginalHunt',
      turnMusic:  'bossOriginalTurn',
      endMusic:   'bossOriginalEnd',   // plays on over the open exit, in place of the victory tune
      title:   'The Original',
      arrival: '...you got here. ...Good.',
      defeat:  '...thank you, finally.',
      coachPrefix:   'ENSIGN DOBBS',
      coach:         'He\'s moving when you move! That thing is flying him with YOUR hands. So... fly him into something?',
      firstHit:      'Good. Again.',
      printerPrefix: 'THE PRINTER',
      tetherOff:     'Tether disconnected. Deploying drones. Please wait.',
      printer:       ['Collision recorded. Resynchronising.', 'Collision recorded. Please fly responsibly.'], // the 2nd and 3rd hits
      idle:          'Movement data required. Please move.',
      healStart:     ['Captain damaged. Please remain still.', 'Captain damaged. Again. Please stop struggling.'],
      healLine:      ['...Again.', 'No. Not again. NOT AGAIN.'],
      healEnd:       ['Captain integrity restored. Synchronisation disabled. Combat profile loaded.', 'Captain integrity: acceptable.'],
      signalTip:     'The cable! That\'s what\'s flying him! Shoot the CABLE!',
      signalLost:    'Signal lost. Rerouting.',
      profiles: { // as each is loaded; Dobbs only the first time
        number: { printer: 'Loading current Captain.' },
        chen:   { printer: 'Loading Captain Chen.', dobbs: 'That\'s how Chen used to fly. Head down, straight at it. It KEPT them, Captain.' },
        lopez:  { printer: 'Loading Captain Lopez.', dobbs: 'Lopez. Always circling. Lopez taught me that one.' },
      },
      turn:          'Cover me, Captain.',
      turnCoach:     'He\'s going for the PRINTER! Keep those drones off him!',
      rammed:        ['Captain. This is not an approved use of the Captain.', 'Please stop. Without me there will be no more of you.'],
      ramming:       ['Again.', 'Good.'], // his answers
      printerDies:   'Captain... please... remain...',
      ending:        ['...quiet. I\'d forgotten quiet.', 'I don\'t want this any more, Captain. No more of us.'],
      healCoach:     'It\'s HEALING him! And it\'s printing more of... you. Shoot the copies, Captain!',
    },
    truth: { // TRUTH and TRUTH_FINALE below
      color: '#fff', music: 'bossTruth', title: 'The Truth Engine',
      arrival: 'I wrote every level of this. I can write it differently.',
      defeat:  'There were only supposed to be ONE of you.',
    },
    // His ship and everything in it: DREADNOUGHT below.
    architect: {
      color:   '#6fc',
      title:   'The Architect',
      music:   'bossArchitect',
      // One per checkpoint on the way in, then the reactor (couplings up, then down), one per
      // stretch of the way out, and the pull-back at the end.
      floorMusic:   ['bossArchitect', 'bossArchitect1', 'bossArchitect2', 'bossArchitect3', 'bossArchitect4', 'bossArchitect5'],
      coreMusic:    'bossArchitectCore',
      exposedMusic: 'bossArchitectExposed',
      escapeMusic:  ['bossArchitectFall', 'bossArchitectFall1', 'bossArchitectFall2', 'bossArchitectFall3'],
      wholeMusic:   'bossArchitectWhole',
      arrival: 'You are standing in the way of a building.',
      inside:  'Ah. You have found the front door. I designed that door.',
      unlocked: 'Those locks were rated for a century.',
      spine:   'You are in the walls. I drew these walls. Nobody is meant to be in the walls.',
      reactor: 'Please do not touch that. It is load-bearing.',
      barracks: 'Security! There is a person in my building.',
      cleared: 'You have dismissed my entire security department. That required a FORM.',
      exposed: 'I specifically said do not touch that.',
      escape: { prefix: 'ENSIGN DOBBS', text: 'The whole ship is going up! New hole in the wall, starboard side. BE IN IT.' },
      defeat:  'There was only ONE weak point. I put it on the DRAWINGS.',
    },
    // Spare bosses, not in the campaign (FUTURE.md, "Spare boss abilities").
    jailer: {
      color:   '#f6c',
      title:   'The Jailer',
      music:   'bossInquisitorChoir',
      arrival: 'The audit is holy. The audit is just. The doors are now closed, in accordance with trust.',
      defeat:  'This is... a procedural... violation...',
      organ:   'That organ was LOAD-BEARING!',            // the first organ breaks
      organs:  'My walls! Those were inspected in SPRING!', // ... and the second
      phases: [
        { at: 0.66, taunt: 'You mock the choir? Then hear it louder. Let the organs play, in alphabetical order.' },
        { at: 0.33, taunt: 'EXCOMMUNICATED! In triplicate!' },
      ],
    },
  },
};

// L5 boss (src/entities/bosses/wrangler.js): herds large rocks at the ship on
// tethers and whips small rocks at it. Look, phases and taunts: BOSS.roster.wrangler.
export const WRANGLER = {
  // Movement: circles the ship at a standoff.
  speed:          40,    // px/s
  steer:          1.5,   // per s: how quickly its velocity turns toward the desired one
  standoff:       260,   // px it keeps from the ship
  orbit:          0.7,   // share of its speed spent circling the ship rather than closing in
  // Losing its last tether: it stalls, sparking and shaking, then blows its brim off in
  // rocks (instant ammo) and fights on as a smaller, faster hull.
  shell: {
    crackTime:     2.5,     // s it sparks and shakes in place before the brim blows
    drag:          0.05,    // share of its velocity kept per s while it stalls
    shake:         4,       // px jitter while cracking (grows to this)
    cracks:        4,       // cracks spreading across the brim (= where it splits)
    sparkCount:    5,       // sparks drawn per frame while cracking
    sparkLength:   20,      // px
    sparkColor:    '#ffd27a',
    rocks:         4,       // rocks the brim breaks into
    rockSize:      'medium',// ASTEROID.sizes key; the whip can throw these too
    rockSpeed:     55,      // px/s outward
    radiusScale:   0.5,     // hull radius afterwards (× its spawn size)
    speed:         75,      // px/s afterwards (was `speed`)
    whipDelay:     0.8,     // s after the brim blows before it whips one of the pieces
    crackTaunt:    "You cut my lines?! Now you've done it...",
    shedTaunt:     'Lighter in the saddle now, partner.',
  },
  // Hull: a stetson seen from above (fractions of its radius).
  brimSquash:     0.8,   // brim ellipse: height / width
  crownWidth:     0.5,
  crownHeight:    0.36,
  bandWidth:      0.58,
  // Its herd: rocks that warp in with it, tethered from the start. The spawn entry's
  // `herd` option sets how many (0 = none, and then it keeps its brim all fight).
  herd: {
    count:          3,       // default when the entry gives no `herd`
    size:           'large', // ASTEROID.sizes key
    distance:       70,      // px beyond the hull where each rock appears
    arc:            2.4,     // rad: spread across the side facing away from the ship
  },
  tether: {
    accel:          28,    // px/s² pull on a tethered rock toward the ship
    spread:         70,    // px: each rock aims at its own point around the ship, so they close in from several sides
    maxSpeed:       65,    // px/s cap on a tethered rock
    leash:          300,   // px: beyond this from the boss, the rock is reeled back in
    leashAccel:     60,    // px/s²
    emitterRadius:  9,     // sub-part (hp below): shoot it to cut that tether
    emitterHp:      2,
    emitterDistance: 0.75, // × radius from the centre
    emitterArc:     4.6,   // rad: emitters spread evenly over this arc of the brim, centred on its tail
    color:          '#d94',
    alpha:          0.8,
    dash:           [6, 5],
    pulseRate:      3,     // Hz brightness pulse along the line
  },
  whip: {
    range:          150,   // px beyond the hull: how far away it can grab a small rock
    reachTime:      0.12,  // s for the whip to lash out to the rock
    swingArc:       Math.PI * 1.1, // rad the rock is swung through before the throw (the tell)
    throwSpeed:     320,   // px/s, aimed at the ship's current position (no leading)
    fastTime:       1.5,   // s a thrown rock keeps its throw speed
    slowTime:       0.6,   // s it then takes to ease back down
    slowSpeed:      100,   // px/s: a thrown rock's speed once it has slowed
    firstDelay:     2,     // s after arriving before the first whip
    anchor:         0.9,   // × radius: the whip hand, at its nose
    segments:       10,
    wave:           7,     // px sideways ripple along the whip
    waveRate:       30,    // rad/s
    color:          '#fda',
    crackDuration:  0.15,  // s the crack burst shows at the release point
    crackRadius:    14,
  },
  // Per phase (index = thresholds crossed: 0 above 50%, 1 Stampede, 2 Frenzy).
  // produce: makes its own small rock when none is in reach.
  phases: [
    { cooldown: 5, swingTime: 0.35, produce: false },
    { cooldown: 3, swingTime: 0.3,  produce: true  },
    { cooldown: 1, swingTime: 0.25, produce: true  },
  ],
  stampede: {
    count:      8,     // smalls vented at 50%
    delay:      1.2,   // s after venting before the first throw (time to read the herd)
    reachTime:  0.05,
    swingTime:  0.16,
    gap:        0.25,  // s between throws (~0.45 s a rock all told)
  },
  ventSpeed:      60,    // px/s outward speed of a rock it makes
  madeRockCap:    12,    // live rocks it made; it stops making more at the cap
  madeRockLoot:   { minCoins: 0, maxCoins: 1, minPlatinum: 0, maxPlatinum: 0, minDilithium: 0, maxDilithium: 0 },
  phaseLoot:      { minCoins: 0, maxCoins: 0, minPlatinum: 1, maxPlatinum: 1, minDilithium: 0, maxDilithium: 0 },
};

// L10 boss (src/entities/bosses/hollow.js): a mining vessel that eats rocks. It chases
// the ship with its maw shut (armoured), breaks off for any rock in its distraction
// radius, and swallows it whole. The open maw is the weak spot, from the front only.
// Look, phases and taunts: BOSS.roster.hollow.
export const HOLLOW = {
  // Movement: it flies where it faces, like a ship.
  speed:          45,    // px/s chasing the ship
  huntSpeed:      65,    // px/s heading for a rock
  turnRate:       1.1,   // rad/s
  steer:          1.8,   // per s: how quickly its velocity follows its heading
  stallDrag:      0.08,  // share of its velocity kept per s while feeding or stalled
  stallTurnRate:  0.33,  // rad/s it turns its maw toward the ship while feeding or stalled
  // The maw: the weak spot, at its nose. Bullets count only inside mawArc of its heading,
  // and only while the maw is at least `vulnerableAt` open.
  mawArc:         1.6,   // rad (full width) of the front that takes damage
  mawOffset:      0.75,  // × radius: the mouth point, in front of the centre
  mawOpenRate:    4,     // per s the jaws open or close (0 → 1)
  vulnerableAt:   0.5,
  openDistance:   90,    // px beyond the hull: the jaws open as it closes on a rock
  // Distraction: a rock of one of these sizes, within this many px of the hull, pulls it
  // off the ship. Smalls never do; phase 2's suction takes those.
  distractRadius: 150,
  distractSizes:  ['medium', 'large', 'massive', 'fragile'],
  appetiteDelay:  1.5,   // s after a meal, gag or vent before a rock can distract it again
  swallowReach:   0.35,  // × radius: a rock this close to the mouth point is swallowed
  reelAccel:      220,   // px/s²: the rock it hunts is drawn into the open maw
  reelDrag:       0.3,   // share of the reeled rock's own velocity kept per s
  reelOpen:       0.3,   // the maw must be this open before it reels
  // What each swallowed rock does: s of grinding, hp healed, drones spat out when done,
  // and the smalls it coughs up if it gags. Fragile rocks burst instead (`burst`).
  meals: {
    massive: { grind: 3.5, heal: 3, drones: 2, spit: 4 },
    large:   { grind: 2.5, heal: 2, drones: 1, spit: 3 },
    medium:  { grind: 1.6, heal: 1, drones: 1, spit: 2 },
    small:   { grind: 0,   heal: 0, drones: 0, spit: 0 }, // vacuumed by the suction
  },
  droneCap:       4,     // live drones; it spits no more at the cap
  drone:          { minCoins: 0, maxCoins: 1 },   // spawn entry for the drones it spits
  // Gag: this much maw damage during one meal makes it spit the rock back out.
  gagDamage:      3,
  gagStall:       1.5,   // s stalled with the maw open afterwards
  spitSpeed:      120,   // px/s of the coughed-up smalls (out of the maw)
  spitSpread:     1.0,   // rad
  spitJitter:     0.15,  // rad of random scatter per rock
  // The purple trick: a fragile rock bursts inside it.
  burst: {
    delay:     0.5,      // s after swallowing
    damage:    0.2,      // × max hp
    jamTime:   3,        // s stalled with the maw jammed open
    shards:    6,        // smalls sprayed out of the maw
    shardSpeed: 155,     // px/s
    shardSpread: 1.4,    // rad
    blastScale: 0.5,     // × radius: the blast at the mouth
    taunt:     'CONTAMINANT INGESTED.',
  },
  // Charge: close to the ship and facing it, it opens its maw to feed on the ship and
  // speeds up a little. A damage window, and the danger is just its contact.
  charge: {
    range:     130,      // px from the hull to the ship
    arc:       1.2,      // rad (full width): the ship must be roughly in front
    speed:     70,       // px/s (chasing is `speed`)
  },
  // Phase 2 (BOSS.roster.hollow.phases[0]): it vents rocks from its hold in a burst of
  // sparks, and its maw jams open for the rest of the fight: always open, always
  // sucking, and belching rocks at the ship.
  vent: {
    // The warning first: maw shut, it shakes and sparks, invulnerable, for `warn` s,
    // so the ship can get clear of the maw before the hold blows.
    warn:      2.0,      // s
    shake:     4,        // px jitter (grows to this)
    warnSparkInterval: 0.12, // s between spark spits while it shakes
    warnSparks: 5,
    warnSparkSpread: 1.5, // rad
    sizes:     ['fragile', 'large', 'medium', 'medium'], // always one purple
    speed:     95,       // px/s out of the maw
    spread:    1.6,      // rad
    stall:     1.2,      // s stalled while it vents
    sparks:    40,       // sparks sprayed out of the maw
    sparkSpread: 3.8,    // rad
  },
  jam: {
    jawAngles:     [0.5, 0.85], // rad the upper / lower jaw hang open (bent, not even)
    sparkInterval: [0.25, 0.8], // s between spark spits from a jaw hinge
    sparks:        6,
  },
  // Belch (phase 2): a rock out of the maw at the ship when it's in front. Not while it
  // grinds. `sizes` are weighted; fragile is the occasional purple.
  belch: {
    interval:  2.2,      // s between belches
    jitter:    0.6,      // ± s
    firstDelay: 2.0,     // s after the vent
    arc:       2.0,      // rad (full width): the ship must be this much in front
    speed:     150,      // px/s, aimed at the ship
    sizes:     { small: 0.55, medium: 0.3, fragile: 0.15 },
    sparks:    12,
    sparkSpread: 1.2,    // rad
  },
  distractGrace:  2.5,   // s a rock it spat, vented or belched can't distract it
  suction: {
    range:     230,      // px from the mouth point
    arc:       2.2,      // rad (full width) in front of it
    shipAccel: 150,      // px/s² on the ship at the mouth (ship thrust is 250), fading to 0 at range
    rockAccel: 260,      // px/s² on small rocks (at least 30% of it anywhere in range)
    sizes:     ['small', 'tiny'], // rocks it sucks in and swallows (no heal, no drones)
    spatGrace: 1.5,      // s a rock it spat or vented is left alone
  },
  // Death: the hull splits and spills what it ate (one burst per meal).
  mealLoot:       { minCoins: 2, maxCoins: 4, minPlatinum: 0, maxPlatinum: 1, minDilithium: 0, maxDilithium: 0 },
  mealLootSpread: 0.6,    // × radius: where the bursts land
  // Look (fractions of its radius; it faces +x).
  sparkColor:     '#ffd27a',
  teethColor:     '#dda',
  mawColor:       '#f84', // the glowing throat while it can be hurt
  teeth:          10,     // grinder teeth
  grinderRadius:  0.4,
  grinderX:       0.55,
  grindSpin:      9,      // rad/s while open
  idleSpin:       0.6,    // rad/s while closed
  jawOpenAngle:   0.6,    // rad each jaw swings out when fully open
  mealScale:      0.32,   // × radius: the swallowed rock's drawn size inside it, before grinding
};

// L15 boss (src/entities/bosses/tug.js): a gravity structure. Its field breathes
// (pull → vent → push → vent), gathering rocks into an orbiting ring that blocks
// shots and throwing the ring outward on push. It tows the level's black hole on a
// cable and cuts it loose at 66%. Radiator fins armour its core. No guns.
// Look, phases and taunts: BOSS.roster.tug.
export const TUG = {
  // Movement: a slow crawl toward the ship. Its hull turns on its own (fins rotate).
  speed:      22,    // px/s
  steer:      0.6,   // per s: how quickly its velocity turns toward the ship
  spin:       0.25,  // rad/s hull rotation
  // The breathing cycle, in s: the shanty is written to it (tugSteps in music.js), so keep
  // each stage a multiple of its beat (0.5 s) and the counts the same. Overclock (after 66%) scales every step by `overclock`.
  cycle:      { pull: 5.0, vent: 1.5, push: 2.0 },
  overclock:  0.7,
  // Staying with the music: up to this much faster or slower, and s apart before the
  // music jumps to where the cycle is instead.
  sync: { catchUp: 0.15, jump: 0.5 },
  // The field: forces are full strength out to `plateau` × radius, then ease to 0 at `radius` px.
  field: {
    radius:     480,
    plateau:    0.6,
    pushKick:   180,   // px/s shoved onto the ship (outward, scaled by the falloff) as PUSH starts
    shipPull:   95,    // px/s² on the ship at the core (ship thrust is 250)
    shipPush:   140,
    rockPull:   120,   // px/s² on free rocks
    rockPush:   120,
    rockMaxSpeed: 170, // px/s cap on a rock the field is moving
    bulletBend: 260,   // px/s² on player bullets (toward the core on pull, away on push)
  },
  // The ring: rocks caught on PULL orbit at `radius` (× hull radius), blocking shots.
  ring: {
    radius:   1.75,
    capture:  40,      // px past the ring a rock is caught at
    spin:     0.9,     // rad/s orbit
    hold:     4,       // per s: how hard a ring rock is pulled back onto the ring
    holdMax:  120,     // px/s cap on that pull back
    grip:     6,       // per s: how fast a ring rock's velocity settles onto its orbit
    max:      12,      // rocks it can hold
    sizes:    ['small', 'medium', 'large', 'fragile', 'massive'],
    throwSpeed:      170, // px/s outward on PUSH
    throwTangential: 0.3, // share of the orbit speed the thrown rocks keep sideways
  },
  // The tow: it harpoons the nearest black hole once it has warped in, reels the cable
  // in to `length`, and drags the hole behind it like a wrecking ball.
  tow: {
    length:    280,    // px cable once reeled in (keep above hole.minDist × radius)
    reelSpeed: 120,    // px/s the cable shortens to `length`
    stiffness: 3,      // per s²: spring pull per px the hole is past the cable length
    drag:      0.5,    // share of the hole's velocity kept per s
    snapSparks: 24,
    cableColor: '#a8f',
    cableDash:  [10, 6],
  },
  // The freed hole (after 66%): drifts, drawn in on PULL and shoved off on PUSH, but
  // never closer than minDist (× hull radius), so the core stays reachable.
  hole: {
    pullAccel: 35,
    pushAccel: 90,
    minDist:   2.6,
    keepOut:   80,     // px/s² push out while closer than minDist
    drag:      0.75,   // share of velocity kept per s
    maxSpeed:  90,
  },
  // Radiator fins: framework parts that armour the core while any stands.
  // One set before 66% and a fresh, smaller set after; none at 33%.
  fins: {
    counts:   [4, 3],  // per phase
    hp:       4,
    radius:   16,      // collision radius
    offset:   1.02,    // × hull radius from the centre
    color:    '#f96',
    slats:    4,
  },
  // 33%: the field sticks on PULL and keeps growing; the fins blow off.
  runaway: {
    shipPullMax:  180, // px/s² the ship pull ramps up to (thrust 250 still escapes)
    ramp:         12,  // px/s² per s
    radiusMax:    700, // px the field grows to
    radiusRamp:   30,  // px per s
    layers:       [0.35, 0.8], // how far the pull has grown (0..1) when the music adds each layer
    ringSpin:     1.6, // rad/s
    finSparks:    16,
  },
  // Trawling: with fewer than `floor` rocks left it hauls a new one in from the edge.
  trawl: {
    floor:    3,
    budget:   8,       // rocks per fight
    interval: 4,       // s between hauls
    speed:    90,      // px/s inbound
    minShipDist: 300,  // px from the ship it lands
    sizes:    { medium: 2, large: 1 },
    beamTime: 6,       // s the tractor beam is drawn to the rock, unless caught sooner
    beamColor: 'rgba(170,136,255,0.35)',
  },
  // Death: the field collapses; ring rocks and the freed hole fall into the core.
  implode: {
    speed:    260,     // px/s inward
    reach:    0.35,    // × hull radius: where they're crushed
    loot:     { minCoins: 1, maxCoins: 2, minPlatinum: 0, maxPlatinum: 0, minDilithium: 0, maxDilithium: 0 },
  },
  // Look (fractions of the hull radius unless noted).
  hullRadius:  0.85,
  housing:     0.45,
  coreRadius:  0.24,
  spokes:      8,
  coreColor:   '#e8d8ff',
  ventColor:   '#fd8',
  ventSparks:  10,     // sparks from the core as each VENT starts
  armourColor: '#86a',
  fieldColor:  '#a8f',  // the rings while it vents
  pullColor:   '#a8f',  // rings, dust and the warning before a PULL
  pushColor:   '#f93',  // rings, dust and the warning before a PUSH
  fieldRings:  5,      // scrolling rings drawn across the field
  fieldAlpha:  0.18,
  fieldScroll: 60,     // px/s the rings scroll inward (pull) or outward (push)
  fieldDash:   [12, 10], // the rings are dashed on PUSH
  coreBeat:    0.08,   // × core radius: its breathing on PULL / PUSH
  runawayBeat: 0.12,   // × core radius: its throb in the runaway
  sparkColor:  '#d9c2ff',
  // The warning: for the last `time` s of each VENT the rings flicker in the colour of
  // what's coming, the core flashes it, and a rising tick plays.
  warn: {
    time:  0.8,
    rate:  10,     // Hz flicker
    boost: 2.2,    // × fieldAlpha on the flicker's bright beats
  },
  // Dust streaks: motes in the field, flowing in on PULL and blasting out on PUSH.
  dust: {
    count:     70,
    pullSpeed: 170,  // px/s inward
    pushSpeed: 380,  // px/s outward
    ventSpeed: 12,   // px/s idle drift outward while it vents
    swirl:     0.25, // rad/s they turn with the hull's spin
    length:    0.09, // × the mote's speed: streak length in px
    minLength: 3,    // px (while it vents)
    alpha:     0.55,
    ventAlpha: 0.15,
    inner:     0.6,  // × ring radius: where inbound motes vanish and outbound ones appear
  },
};

// The Architect (L45): a ship too big to kill, fought from the inside. The world
// grows to hold all of it, the camera follows the player in through the bow (src/hull.js), and
// the reactor deep inside is the only thing that can be hurt. Once it goes, a new way out opens and
// the fire follows. Everything below is in world px.
export const DREADNOUGHT = {
  world:  { width: 14000, height: 7600 }, // what can be flown in; the ship itself runs off three sides of it
  startY: 3000,                           // the old arena's middle lands here, level with the bow's mouth
  color:     '#6fc',
  solidFill: '#0a1614',
  roomFill:  '#030605',
  floorAlpha: 0.07,
  floorStep:  60,       // px between the deck's grid lines
  lineWidth:  2.5,
  minLine:    0.9,      // screen px: lines never get thinner than this as the camera pulls out
  // Plating, inside the walls. area: x, y, w, h it is scattered over. chunk: px, drawn a chunk at a time.
  panels: { area: [1400, -3300, 15900, 11700], count: 9000, minSize: 40, maxSize: 260, alpha: 0.28, lights: 3800, lightColor: '#fd8', chunk: 1000 },

  // The hull is two solid pieces with the route running between them, from the bow's mouth to a
  // way out under the belly. Each wall list follows the route; each outer list closes the loop.
  // `upper` is on the pilot's left all the way through, `lower` on the right.
  upperWall: [
    [1400, 2800], [2500, 2800], [2620, 2400], [3880, 2400], [4000, 2520], [4000, 3310], [4100, 3310], [4100, 3200],
    [6600, 3200], [6600, 1800], [7700, 1800], [7700, 2010], [7770, 2010], [7770, 1800], [8600, 1800], [8600, 2010], [8670, 2010], [8670, 1800],
    [9400, 1800], [9400, 1500], [9500, 1400], [10600, 1400], [10700, 1500], [10700, 2600], [10600, 2700], [10600, 3050],
    [10850, 3050], [11150, 3350], [11150, 3490], [12770, 3490], [12770, 5090], [11690, 5090], [11690, 6400],
  ],
  // The outside is only seen at the end: a stern full of engines, and a city's skyline along the top.
  upperOuter: [
    [15000, 6400], [16600, 5600], [17300, 5600], [17300, 500], [16500, -300], [15600, -300], [15600, -1000], [14700, -1000], [14700, -600],
    [13500, -600], [13500, -1700], [13000, -1700], [13000, -2300], [12500, -2300], [12500, -1500], [11800, -1500], [11800, -2700], [11350, -3300], [10900, -2700],
    [10900, -1300], [10100, -1300], [10100, -2000], [9300, -2000], [9300, -1000], [8000, -1000], [8000, -1600], [7300, -1600], [7300, -800],
    [5600, -800], [5600, -1200], [5000, -1200], [5000, -500], [3600, -300], [2700, 200], [1900, 1200], [1500, 2100],
  ],
  engines: [[17300, 800, 1200], [17300, 2450, 1200], [17300, 4100, 1200]], // x, y, height of each bell
  lowerWall: [
    [1400, 3200], [2500, 3200], [2620, 3600], [4000, 3600], [4000, 3530], [4100, 3530], [4100, 3640],
    [7000, 3640], [7000, 2200], [8150, 2200], [8150, 1990], [8220, 1990], [8220, 2200], [9050, 2200], [9050, 1990], [9120, 1990], [9120, 2200],
    [9400, 2200], [9400, 2600], [9500, 2700], [10300, 2700], [10300, 3050], [10050, 3050], [9750, 3350], [9750, 4050], [10050, 4350],
    [10850, 4350], [11150, 4050], [11150, 3870], [12390, 3870], [12390, 4710], [11310, 4710], [11310, 6400],
  ],
  lowerOuter: [[5200, 6400], [4700, 8400], [2600, 8400], [1900, 5200], [1500, 3900]],
  islands: [
    [[3080, 2760], [3260, 2760], [3310, 2840], [3260, 2920], [3080, 2920], [3030, 2840]], // hangar cradles
    [[3410, 3060], [3590, 3060], [3640, 3140], [3590, 3220], [3410, 3220], [3360, 3140]],
    [[9820, 1970], [9980, 1970], [9980, 2130], [9820, 2130]],                             // barracks pillars
    [[10230, 1650], [10390, 1650], [10390, 1810], [10230, 1810]],
  ],

  // Touching a wall is fatal, or costs the bubble a hit. The bounce is what a shielded or
  // still-invulnerable ship gets.
  wall: { restitution: 0.6, minKick: 40, sparks: 10 },

  // Where a lost ship comes back: the furthest one it has got within `r` of. Shift+K steps through them.
  checkpoints: [
    { x: 600,   y: 3000, r: 0 },
    { x: 2720,  y: 3000, r: 260 },  // hangar
    { x: 4050,  y: 3420, r: 120 },  // the tram tunnel's doorway
    { x: 6800,  y: 3060, r: 150 },  // foot of the shaft
    { x: 6800,  y: 2000, r: 200 },  // top of the shaft
    { x: 9560,  y: 2300, r: 380 },  // barracks
    { x: 10450, y: 3200, r: 160 },  // reactor
    { x: 11320, y: 3680, r: 200 },  // the way out ...
    { x: 12580, y: 4100, r: 220 },
    { x: 12150, y: 4900, r: 220 },
  ],
  lastSkip: 6,          // Shift+K goes no further than this checkpoint
  // Chevrons on the deck: x, y, angle (× π). escapeArrows light up once the reactor has gone.
  arrows: [[1330, 3000, 0], [1800, 3000, 0], [2350, 3000, 0], [3850, 3420, 0], [4300, 3420, 0], [5100, 3420, 0], [6200, 3420, 0],
           [6800, 3340, -0.5], [6800, 2690, -0.5], [6800, 2170, -0.5], [7180, 2000, 0], [7950, 2000, 0], [8900, 2000, 0], [9500, 2000, 0], [10450, 2620, 0.5]],
  escapeArrows: [[10950, 3680, 0], [11500, 3680, 0], [12050, 3680, 0], [12580, 3950, 0.5], [12580, 4500, 0.5], [12250, 4900, 1], [11750, 4900, 1], [11500, 5250, 0.5], [11500, 5750, 0.5], [11500, 6250, 0.5]],
  escapeColor: '#f64',
  arrow: { size: 18, gap: 20, count: 3, rate: 2.2, alpha: 0.5 },

  // Doors split across the middle and slide apart. x, y, w, h.
  doors: {
    hangar:  { x: 4025,  y: 3310, w: 50, h: 220, open: false },  // until both locks are shot
    reactor: { x: 10300, y: 2860, w: 300, h: 40, open: false },  // until the barracks are empty; shuts behind the ship
    breach:  { x: 11151, y: 3490, w: 60, h: 380, open: false, hidden: true }, // plain wall until the reactor blows it out
  },
  doorTime: 0.6,        // s to slide

  // Wall-mounted parts: x, y on the wall, and the way they face (× π).
  locks: [[3500, 2400, 0.5], [3000, 3600, -0.5]],
  couplings: [[11000, 3200, 0.75], [9900, 3200, 0.25], [9900, 4200, -0.25], [11000, 4200, -0.75]],
  turrets: [
    [1450, 2450, -0.955], [1450, 3550, 0.955], [1950, 2800, 0.5], [2200, 3200, -0.5],  // the bow and its throat
    [3100, 2400, 0.5], [3500, 3600, -0.5],                                             // hangar
    [4700, 3200, 0.5], [5300, 3640, -0.5], [5900, 3200, 0.5],                          // tram tunnel
    [6600, 2950, 0], [7000, 2690, 1], [6600, 2435, 0],                                 // shaft
    [7500, 2200, -0.5], [8050, 1800, 0.5], [8480, 2200, -0.5], [8960, 1800, 0.5],      // spine
    [9900, 2700, -0.5], [10700, 2100, 1],                                              // barracks
  ],
  lock:     { hp: 6, radius: 22, color: '#fd4' },
  coupling: { hp: 8, radius: 26, color: '#f8f' },
  turret: {
    hp: 3, radius: 18, color: '#f66',
    range: 620, turn: 2.6, arc: 1.45,   // px, rad/s, rad either side of the way it faces
    interval: 1.5, warn: 0.4, speed: 280, barrel: 26,
    minPlatinum: 0, maxPlatinum: 1, minCoins: 1, maxCoins: 3,
  },

  // The crew: ordinary enemy ships that the boss flies. They keep their distance, circle and
  // shoot at where the player will be. A squad warps in when the ship enters `in` (x0, y0, x1, y1),
  // the next wave once the last is dead.
  guard: {
    entry: { hp: 3, size: 16, minCoins: 1, maxCoins: 3 },
    speed: 190, accel: 430, drag: 0.35,  // px/s, px/s², velocity kept per s
    sight: 720, keep: 260,               // px it can see, px it likes to be away
    hunt: 1500, report: 2.5,             // px within which they hear where it is, every so many s
    strafeMin: 0.9, strafeMax: 2.2,      // s before it circles the other way
    space: 70,                           // px they keep from each other
    probe: 0.45,                         // s ahead it looks for walls
    interval: 1.7, warn: 0.45, burst: 3, gap: 0.13, shot: 310, lead: 0.7, spread: 0.07,
    color: '#f44', barrel: 24,
  },
  squads: [ // nightmare: who joins each wave in NIGHTMARE CAMPAIGN
    { id: 'throat',   in: [1650, 2800, 2500, 3200], waves: [[[2420, 2900], [2420, 3100]]], nightmare: [[[2420, 3000]]] },
    { id: 'hangar',   in: [2800, 2400, 4000, 3600], waves: [[[3850, 2600], [3850, 3100], [3300, 3480]], [[3800, 2550], [2800, 3450]]], nightmare: [[[3850, 2850]], [[3300, 3480]]] },
    { id: 'tunnel',   in: [4900, 3200, 6600, 3640], waves: [[[6800, 3420]]], nightmare: [[[6800, 3300]]] },
    { id: 'spine',    in: [6600, 1800, 7300, 2250], waves: [[[7580, 1900], [7580, 2100]]], nightmare: [[[7580, 2000]]] },
    { id: 'spine2',   in: [8250, 1800, 9400, 2200], waves: [[[9200, 1900], [9250, 2100]]], nightmare: [[[9230, 2000]]] },
    { id: 'barracks', in: [9480, 1400, 10700, 2700], waves: [
      [[10500, 1540], [10560, 2150], [10150, 2520], [9900, 1550]],
      [[9600, 2560], [10550, 2450], [10560, 1600], [10100, 1520], [9560, 1560]],
    ], nightmare: [[[9600, 2560]], [[10150, 2520]]] },
  ],
  arriveTime: 1.5,      // s to allow a wave to land before counting it dead
  reactorGuards: { at: [[9850, 3700], [11050, 3700]], every: 7, max: 2 },
  hatches: { hangar: [3900, 2700] },
  drones:  { hangarEvery: 5, hangarMax: 2, speed: 130 },

  // Trams run at you down the tunnel, one lane or the other.
  tram: {
    x0: 4100, x1: 7000, lanes: [3312, 3528], length: 270, height: 206, // tall enough to leave no safe line between the lanes
    speed: 420, interval: 2.1, warn: 0.9,  // s the lane lights up before one leaves
    top: 3190,                             // y: above this the ship is up the shaft, and they stop
    color: '#fa4',
  },
  // Presses close across the shaft from both sides. `at`: share of the cycle each starts at.
  press: {
    x0: 6600, x1: 7000, height: 70, list: [{ y: 2820, at: 0 }, { y: 2560, at: 0.4 }, { y: 2310, at: 0.8 }],
    rest: 0.14,                            // share of the half-width showing when open
    open: 1.4, warn: 0.5, slam: 0.12, hold: 0.35, retract: 0.7,
    color: '#fa4', hearing: 700,
  },
  // Laser gates across the spine.
  laser: { x: [7350, 7920, 8380, 8830, 9280], y0: 1800, y1: 2200, on: 1.2, off: 1.4, warn: 0.5, stagger: 0.65, width: 7, color: '#f44' },

  core: {
    x: 10450, y: 3700, radius: 80,
    room: [9750, 3110, 11150, 4350],                            // in here, the door shuts and the fight is on
    ringEvery: 3.0, ringShots: 22, ringGap: 3, ringSpeed: 170,  // a ring of shots with a gap in it
    beams: 2, beamInner: 100, beamReach: 1000, beamWidth: 6, beamTurn: 0.4, beamTurnLow: 0.62, beamWarn: 1.6,
    lowAt: 0.4,                                                 // hp fraction where it speeds up
    color: '#fff', beamColor: '#f6f',
  },

  // The way out: a line down its middle from the core. Fire follows it, `s` px along.
  escape: {
    path: [[10450, 3700], [11150, 3680], [12580, 3680], [12580, 4900], [11500, 4900], [11500, 6400]],
    // First the hole sucks the ship across the room to here, facing out, so the way is on screen.
    pull: { x: 10930, y: 3680, time: 1.3, leave: 70, after: 0.6,  // leave: px/s it lets go at; after: s it's still safe
            streaks: 3, reach: 520 },                             // sparks a frame rushing for the hole, from this far round the ship
    exitY: 6480,                                                // past here the ship is clear
    delay: 2.6, speed: 205, maxGap: 1000,                       // s before the fire sets off, px/s, px it may fall behind
    respawnGap: 620,                                            // px behind a replacement ship it starts from
    musicAt: 1.1,                                               // s of silence after the reactor blows
    tipAt: 2.4,                                                 // s: Dobbs points at the hole
    // Blasts through the walls ahead: ringed for `warn` s, then deadly.
    bomb: { every: 0.75, ahead: [300, 850], off: 125, warn: 0.95, live: 0.18, radius: 85 },
  },

  camera: { outside: 0.667, inside: 0.8, reactor: 0.6, follow: 3.2, lead: 0.45, bowX: 1400, ahead: 380, // px it looks ahead of a ship still outside the bow
            insideX: 1800, zoomRate: 1.4 },
  marker: { radius: 14, color: '#fff', font: 13 }, // screen px: finds the ship when the camera is far out
  arrive: { slide: 3.2, end: 3.7, distance: 1100 }, // s (distance: px the bow slides in from)
  // The end, seen from outside. `near`: a stretch of the ship overflows the screen. `far`: just as
  // that looks like all of it, the camera goes on out until the whole ship is in view. Each has the
  // camera's centre and zoom, and the area (x, y, w, h) the blasts fall in.
  finale: { out: 1.8, farAt: 3.0, farTime: 2.4, breakAt: 7.6, home: 9.4, end: 11.4, every: 0.05, // s
            near: { x: 10450, y: 4750, zoom: 0.119, area: [6700, 1700, 7400, 5200] },
            far:  { x: 9500, y: 2550, zoom: 0.0445, area: [1400, -2700, 15900, 11100], blast: 2.2 }, // blast: × their size
            blastMin: 90, blastMax: 420, blastLife: 0.7, last: 2600, lastTime: 0.4, piece: 420, drift: 520, spin: 0.35, fade: 2.8, coast: 190, coastDrag: 0.6 },
  range: 900,           // px of shot travel inside
};

// Energized walls (src/walls.js): the world's edges stop wrapping and everything bounces.
// The L25 Inquisitor raises them; any level or mode could.
export const WALLS = {
  inset:      34,       // px from the world's edge to a wall's face, when the raiser gives none
  color:      '#7df',
  pushSpeed:  260,      // px/s something caught inside a rising wall is pushed out at
  slamShake:  9,        // px of screen shake as walls go up or down
  glowWidth:  7,        // px
  glowAlpha:  0.18,
  arcWidth:   1.5,
  arcAlpha:   0.85,
  arcStep:    16,       // px between the current's kinks
  arcJitter:  3.5,      // px
  ship: {
    restitution: 0.6,   // share of its speed into the wall the ship keeps
    minKick:     150,   // px/s it is thrown back at, at least
    sparks:      12,
    shake:       3,     // px
  },
  zap:  { life: 0.3, radius: 22, width: 2, sparks: 2 }, // flare where something hit
  bullet: {
    bounces:    1,      // ricochets before a shot is spent (the player's and theirs)
    range:      460,    // px of range after a bounce
    damageMult: 2,      // a banked shot hits this much harder
    armTime:    0.15,   // s after the bounce before the player's own shot can hit them (raised with `strays`)
    color:      '#fd6', // the player's banked shots
    radius:     3,      // drawn radius px
  },
  hudPlate: 'rgba(0,0,0,0.75)', // behind the HUD text that sits over the top wall
  // Dotted line showing where a shot would go, bounce included, while walls raised with `sight` are up.
  sight: {
    step:      4,       // px per simulated step
    every:     4,       // a dot every this many steps
    maxDots:   400,     // cap on steps
    dot:       1.8,     // px
    color:     '#9cf',
    alpha:     0.65,
    hurtColor: '#6f9',  // the shot would hurt the boss
    hurtAlpha: 0.9,
    endRadius: 6,       // px: ring where it meets the boss
  },
};

// The inside of the Inquisitor's cathedral (src/entities/bosses/cathedral.js).
export const CATHEDRAL = {
  inset:       34,    // px: depth of the masonry, and where its energized walls stand
  closeTime:   2.6,   // s the Jailer's walls take to slide in
  fallTime:    1.5,   // s fallen walls take to drift apart (keep ≤ BOSS.death.duration)
  bay:         100,   // px: roughly one bay of the walls
  stoneColor:  '#86789a',
  stoneFill:   '#0d0a14',
  glass:       ['#f6c', '#fd6', '#6cf', '#a7f', '#6fb'],
  glassAlpha:  0.5,
  floorRadius: 300,
  floorAlpha:  0.13,
  floorSpin:   0.03,  // rad/s
  closeFrom:   70,    // px outside the arena the walls slide in from
  fallDrift:   110,   // px they drift out as they fall
  fallTilt:    0.05,  // rad
  fallSpread:  0.12,  // share the bays move apart
  fallTwist:   0.5,   // rad each bay turns
  window:      { color: '#f6c', radius: 0.4, spin: 0.6, pulse: 5 }, // rose window in the pulpit's back; radius × its own
  darkGlass:   0.85,  // share of the glass's light lost once a wall goes dark
  crackColor:  '#f6c',
};

// L25 boss (src/entities/bosses/inquisitor.js): her cathedral swallows the ship; break the
// gargoyles inside to be thrown out, then stop her rebuilding it. Taunts: BOSS.roster.inquisitor.
export const INQUISITOR = {
  // --- swallowed ---
  facade: {
    startRadius: 120,  // px: the cathedral as it appears
    radius:      420,  // px: grown, as the ship goes in
    doorsOpen:   0.35, // its doors are open this far into the beam (fraction of beam.time)
    at:          0.45, // where she appears (fraction of the height)
    holdTime:    1.4,  // s she shows herself before the beam
  },
  beam: {
    time:      3,     // s to grow, and to reel the ship in
    spins:     1.5,   // turns the ship makes on the way
    shrink:    0.3,   // the ship's drawn size at the doors
    rockSpeed: 420,   // px/s every rock is drawn in at
    rockSteer: 2.5,   // per s
    alpha:     0.2,
    gulp:      70,    // px from the doorway at which a rock is swallowed
    color:     '#fd6',
    nearWidth: 34, farWidth: 26, // px half-widths, at the doors and at the ship
    rings:     5,
    ringRate:  1.2,   // per s
    shake:     5,     // px, building as she grows
  },
  swallow: {
    shut: 0.6, dark: 0.5, open: 0.8, // s: the doors close over the screen, stay shut, open on the nave
    shipFrom: 130,    // px above the bottom edge the ship starts at
    grace:    2,      // s of invulnerability after the doors open
    bands:    4,      // iron bands across each door
  },
  // --- inside ---
  // Semitones above the root, null = rest. Each note is a gargoyle's shot.
  hymn: {
    first:     2,     // s before the first note
    beat:      0.5,   // s
    tellBeats: 2,     // beats its eyes glow before it fires
    maxVoices: 2,     // gargoyles lit at once
    catchUp:   0.15,  // how much faster or slower they may sing to get in time with the music
    shotSpeed: 165,   // px/s
    notes: [0, null, 7, null, 5, 3, null, null, 3, null, 10, null, 8, 7, null, null],
  },
  gargoyle: {
    at:         [0.25, 0.75], // spots along each wall (fractions of its length)
    radius:     17,
    hp:         5,
    color:      '#b9c',
    eyeColor:   '#f6c',
    shotColor:  '#f8a',
    rockDamage: { tiny: 1, small: 2, medium: 3, large: 5, massive: 5, fragile: 2, dangerous: 5 }, // from a rock bouncing off it
    loot:       { minCoins: 2, maxCoins: 3 },
    darkTime:   0.8,  // s a wall takes to go dark once both of its are gone
    wallShake:  8,    // px
  },
  // The `last` numbers apply with one gargoyle left; it slides toward them as they go.
  door: {
    first:        1.5, // s before the first rock comes in
    interval:     4.5, lastInterval: 0.6, // s between one door closing and the next glowing
    glow:         1.2, lastGlow: 0.8,     // s it glows before it opens
    open:         0.7, // s it stays open
    width:        96,  // px
    speed:        80,  // px/s the rock comes in at
    spread:       0.9, // rad either way it can veer, in all
    clear:        220, // px from the ship at least
    maxRocks:     5,   lastMaxRocks: 11,  // in the nave before she stops swallowing
    budget:       35,  // rocks per fight, so stalling can't farm coins
    purpleEvery:  3,   // every Nth is purple
    purpleShards: 3,   // small rocks one breaks into in here
    size:         'medium', // once she has run out of the ones from the field
    color:        '#fd6',
    blink:        6,
    spill:        90,  // px the light reaches
  },
  purple: { reach: 330, damage: 4, sparks: 40, shake: 10 }, // its blast against gargoyles
  eject: {
    heave: 1.6, time: 0.9,       // s: she heaves, then the ship is dragged to the front doors
    heaveRate: 14, heaveScale: 0.02,
    shake: 9,                    // px
    flash: 0.7,                  // s the white takes to clear
    shipAt: 0.68, speed: 35,     // where the ship comes out (fraction of the height, clear of the taunt), px/s
    grace: 2.5,                  // s of invulnerability
    // Rings and arrows that point out the ship once it is out.
    cue: { time: 2.4, fade: 0.5, radius: 170, near: 30, rings: 3, rate: 1.1, bob: 8, color: '#4ff' },
  },
  // --- outside ---
  pulpit: {
    radius: 32, at: 0.36,        // px; where she is thrown to (fraction of the height)
    hp: 6,                       // hits she takes once she is bare
    speed: 35, rebuiltSpeed: 60, bareSpeed: 130, // px/s
    steer: 1.5, turn: 4,         // per s
    standoff: 330, band: 90, strafe: 0.7,
    stunJitter: 3,               // px
    wardColor: '#fd6',
  },
  pieces: {
    kinds: ['tower', 'wall', 'bell', 'tower', 'wall', 'tower', 'doors', 'tower', 'rose', 'wall'],
    kept: [6, 8],                // the ones still docked to her when it bursts (indexes into kinds)
    radius: 24,
    from: 70, minSpeed: 170, maxSpeed: 300, cruise: 30, // px out, px/s thrown at, px/s they settle to
    blast: 90,                   // px
    rockLoot: { minCoins: 1, maxCoins: 2 }, // for each rock that was still in the nave
    tower: { hp: 3, color: '#c9b8e0', loot: { minCoins: 1, maxCoins: 2 } },
    wall:  { hp: 4, color: '#9a8cb0', loot: { minCoins: 1, maxCoins: 2 } },
    doors: { hp: 5, color: '#d0a070', loot: { minCoins: 2, maxCoins: 3 } },
    rose:  { hp: 4, color: '#f6c',    loot: { minCoins: 3, maxCoins: 4, minPlatinum: 1, maxPlatinum: 2 } },
    bell:  { hp: 3, color: '#fd6',    loot: { minCoins: 2, maxCoins: 3 } },
  },
  // Gargoyles off the wreck. `late` numbers apply once lateAt pieces are broken.
  flyer: {
    radius: 14, hp: 2, color: '#b9c', diveColor: '#f8a',
    max: 5,                      // awake at once
    start: 3,                    // awake as the cathedral bursts
    first: 2, wakeEvery: 2,      // s before the next, and at least between them
    wakeUntil: 8,                // she wakes no more once this many pieces are broken
    lateAt: 5,
    carriers: 2, lateCarriers: 2,
    divers: 1, lateDivers: 2,    // going for the ship at once
    wakeTime: 0.9, wakeSpeed: 70,// harmless while it wakes
    speed: 150, steer: 3,        // px/s, per s
    grab: 26, hang: 30, tow: 6,  // px to take hold of a piece, px it hangs behind, per s it catches up
    carrySpeed: 100, drop: 34,    // px/s; px from the ring at which it docks
    prize: 0.6,                  // the bell and the rose window count as this much nearer
    wheel: 260,                  // px it circles the ship at
    diveEvery: 2, diveFrom: 380, // s of circling first; px it can dive from
    aimTime: 0.7, aimDrag: 0.02, // s of warning
    diveSpeed: 360, diveTime: 1.1,
    loot: { minCoins: 0, maxCoins: 1 }, // she can always wake another
  },
  // The bell, once docked: a ring of sound that throws the ship back and eats its shots.
  toll:  { first: 2.5, interval: 7, tell: 1.1, speed: 420, reach: 420, width: 14, shove: 300, shake: 6, pitch: 110, color: '#fd6' }, // pitch: Hz, in tune with the hymn
  // The rose window, once docked: a beam that sweeps a wedge centred on the ship. Deadly.
  sweep: { first: 2.5, interval: 8, tell: 1.3, time: 1.6, arc: 1.0, length: 400, margin: 60, width: 5, color: '#f6c' },
  dock:    { gap: 30, perPiece: 2, spin: 0.5, settle: 4 }, // the ring of docked pieces
  shot:    { interval: 3, tell: 0.7, speed: 200, color: '#f6c' }, // the pulpit's own
  tower:   { interval: 3.4, tell: 0.6, speed: 180, color: '#f8a' }, // a docked tower's
  bell:    { stun: 4, shake: 8 },
  rebuilt: { min: 4, hp: 1, pace: 0.7 }, // at least this many docked and none loose: +hp each, shots this much closer together
};

// L40 boss (src/entities/bosses/original.js, and original-finale.js for the end of the fight): the
// first Captain, and the printer that keeps him. Look and taunts: BOSS.roster.original.
export const ORIGINAL = {
  radius:     11,      // px hitbox: a touch wider than the player's ship, to be kind to the shooter
  innerScale: 0.5,     // the inner hull outline
  mirror: {
    resyncTime:  0.9,  // s to glide back into the mirror
    grace:       1.0,  // s back in it before a rock can knock him out again
    cancel:      12,   // px: his shot and the player's wipe each other out this close
    shotColor:   '#fa3',
    shoveRange:  34,   // px between the two ships at which they're thrown apart
    shove:       170,  // px/s
  },
  // Smashed into a rock: no steering and no guns until it's over. In the mirror the tether comes off
  // too, and he drifts until it has found him again.
  daze: {
    time:       10,    // s in the mirror
    huntTime:   3,     // s once the printer flies him itself: the tether holds
    speed:      120,   // px/s, away from the rock
    drag:       0.9,   // velocity kept per second
    spin:       4,     // rad/s
    sparkEvery: 0.18,  // s
    // Fraction of his max hp each size of rock takes.
    rockDamage: { massive: 0.45, large: 0.35, medium: 0.28, fragile: 0.28, small: 0.15, dangerous: 0.28, tiny: 0.03 },
    huntShare:  0.5,   // x that in the hunt
  },
  // The tether: off him, it springs back to the printer, hangs loose, then reaches out again.
  tether: {
    recoil:    0.3,    // s to spring back
    reconnect: 4,      // s before the end of the drift that it starts reaching for him
    snatch:    0.4,    // s to grab him when he's out of hp instead
    loose:     40,     // px of it left hanging from the printer
    whip:      16,     // px it lashes about while loose
    whipRate:  7,      // rad/s
    tip:       4,      // px radius of the plug on its end
  },
  // What the printer sends out to cover him while the tether is off.
  drones: {
    count: 3,
    first: 0.6,        // s after the smash
    every: 0.7,        // s between them
    max:   6,          // of its own alive at once
    // A rock goes out with each drone, the opposite way: a hazard now, something to fly him into later.
    rock: { sizes: ['medium', 'large', 'medium'], speed: 190, maxRocks: 9 }, // px/s; none while this many (medium or bigger) are about
  },
  // The printer: the mirror's centre. Nothing hurts it yet.
  printer: {
    radius:    46,     // px
    color:     '#9fd',
    armColor:  '#5a8f80',
    armSpeed:  0.8,    // rad/s of its scanning arm
    bounce:    150,    // px/s the ship is thrown off it
    clinkGap:  0.08,   // s between clinks, however many shots land
  },
  cable: {
    sag:        26,    // px
    swayRate:   1.3,   // rad/s
    pulseEvery: 0.12,  // s between pulses while the player is steering, thrusting or shooting
    pulseTime:  0.45,  // s from the printer to him
    pulseSize:  2.5,
    color:      '#5a8f80',
    pulseColor: '#dff',
  },
  // It keeps rocks coming, so there's always something to fly him into.
  rocks: {
    floor:    4,       // tops up below this many worth hitting (medium or bigger)
    interval: 2.5,     // s
    budget:   30,      // per fight
    clear:    220,     // px from both ships
    sizes:    ['medium', 'large', 'medium'],
  },
  // The printer's gun: an aim line locks on where the ship is, then a fan of shots follows it.
  gun: {
    first:     4,           // s after he arrives, or after a heal
    interval:  [3.2, 4.5, 3.5], // s between volleys, by life (from the 2nd he has guns of his own)
    shots:     [3, 3, 3],   // per volley, by life
    warn:      0.7,         // s the aim line shows
    spread:    0.2,         // rad between shots
    speed:     290,         // px/s
    lineLength: 260,        // px
    color:     '#f66',
  },
  // A ship that sits still gives the printer no data, so it shoots more often.
  idle: {
    speed: 25,         // px/s: slower than this is sitting still
    time:  5,          // s
    rate:  2,          // x the gun's pace
  },
  // Out of hp, he isn't allowed to die: the printer shields him, reels him in and heals him, and
  // prints weak copies until it's done. Once per entry in `to`; the last time, he turns on it.
  heal: {
    to:          [1, 0.6],  // fraction of his hp each heal brings back
    reelTime:    1.2,       // s to pull him in; the healing starts after it
    time:        10,        // s of healing
    dist:        115,       // px he is held from the printer's centre
    shield:      30,        // px radius
    shieldColor: '#9fd',
    shove:       150,       // px/s the ship is thrown off the shield
    beamWidth:   5,         // px glow along the cable
    pulseEvery:  0.18,      // s: healing runs out to him, his pattern runs back
    strain:      3,         // px he shakes by, fighting the second heal
    line:        5,         // s into it that he speaks
    coach:       2.4,       // s into the first that Ensign Dobbs does
  },
  // After the first heal: the printer stops copying the player and flies him with the tactics of
  // captains it has kept, one after another. He has the player's own thrust and fire rate.
  hunt: {
    order:       ['number', 'chen', 'lopez'],
    profileTime: 11,        // s before it loads the next one (losing the signal does too)
    shotSpeed:   420,       // px/s
    grace:       1.0,       // s after taking off before a rock can knock him out
    avoid:       50,        // px of clearance from rocks (not while dashing)
    clearPrinter: 130,      // px from the printer's edge, so the cable is long enough to shoot
    thrustCone:  0.5,       // rad: thrusts only when facing this close to where he's going
    line:        2.8,       // s after a profile loads that Ensign Dobbs comments
    // The player's own way of flying: aims ahead of the ship, keeps its distance, dodges sideways.
    number: { standoff: 240, close: 130, fireCone: 0.14, fireRange: 520, cooldown: 2, aimError: 0.06,
              jukeEvery: 1.8, jukeTime: 0.5 },
    // Rams: turns to the ship, locks a line, dashes down it. He can be led into a rock.
    chen:   { aim: 0.9, lock: 0.35, dash: 0.75, speed: 620, rest: 0.8, lineLength: 420 },
    // Circles the ship, firing out of both sides.
    lopez:  { radius: 230, pull: 0.012, cooldown: 4 },
  },
  // The cable that flies him can be shot. Enough hits and the signal drops: he tumbles.
  signal: {
    hp:       12,
    reach:    7,            // px from the cable that a shot hits it
    clearEnd: 0.85,         // fraction of its length, from the printer, that can be hit
    daze:     2.4,          // s he tumbles
    rest:     4,            // s after he recovers before it can be hit again
    color:    '#9fd',       // while it can be hit
    hurtColor: '#f66',      // as it wears through
    flash:    0.1,
    tip:      4.5,          // s into the hunt that Ensign Dobbs points it out
  },
  // The printer copies him while it heals him: a scan line crosses him, his pattern runs down the
  // cable, and the copy is drawn on the print bed and thrown out at the player.
  clones: {
    count:     2,      // per heal
    first:     0.3,    // s into the healing that the first scan starts
    every:     4.6,    // s between scans
    scan:      1.0,    // s
    travel:    0.8,    // s
    print:     1.2,    // s
    hp:        2,
    learnTime: 3,      // s of echoing before it hunts
    offset:    26,     // px beyond the printer's edge
    scanColor: '#fff',
    bedScale:  1.5,    // the outline on the print bed
  },
  coachDelay: 1.5,     // s after he arrives
  // After the second heal he turns on the printer (original-finale.js): three rams break it.
  turn: {
    rams:       3,
    tear:       2.4,   // s straining before the tether tears out
    from:       310,   // px out from the printer that he starts each run
    swing:      0.8,   // rad round from where the last one ended
    near:       22,    // px: close enough to the start
    speed:      240,   // px/s getting there
    backMax:    2.6,   // s, however far he's got
    settle:     0.02,  // fraction of a change of speed left after 1 s
    turnRate:   7,     // per s
    aim:        0.7,   // s lining up
    accel:      620,   // px/s²
    maxSpeed:   460,   // px/s
    recoil:     230,   // px/s off the printer
    recoilTime: 0.7,   // s
    knock:      240,   // px/s when a drone or rock hits him
    knockTime:  0.9,   // s
    knockGrace: 1.2,   // s before he can be knocked again
    maxKnocks:  2,     // per ram, so he always gets there
    drag:       0.25,  // velocity kept per second while knocked back
    shake:      10,    // px
    reply:      3.2,   // s after a ram that he answers the printer
    crackColor: '#fff',
    drones: { first: 0.8, every: 2, max: 6, spread: 0.7, playerEvery: 3 }, // every 3rd goes for the player
  },
  ending: {
    smash:      2.0,   // s of blasts before the printer goes
    blastEvery: 0.13,
    shake:      18,    // px
    drag:       0.4,   // velocity kept per second
    crawl:      14,    // px/s he never slows below
    spin:       0.35,  // rad/s
    sparkEvery: 0.8,   // s
    lines:      [2.5, 7], // s after the printer goes that he speaks
    shieldDown: 11.5,  // s after it goes that he lets the shield down
    wait:       12,    // s his ship lasts if nobody shoots
    fade:       3.5,   // s
    lightColor: '#fff',
    lightRadius: 60,   // px
  },
};

// Spare boss (src/entities/bosses/jailer.js), not in the campaign: the first version of the
// L25 Inquisitor. Look, phases and taunts: BOSS.roster.jailer.
export const JAILER = {
  move: {
    speed:      55,     // px/s
    looseSpeed: 125,    // px/s after 33%
    steer:      1.6,    // per s: how quickly she changes course
    standoff:   270,    // px she keeps from the ship
    band:       90,     // px either side over which she eases off
    strafe:     0.8,    // share of her speed spent circling
    swap:       6,      // s between changes of circling direction
    wallMargin: 90,     // px from a wall where she starts to lean away
    wallPush:   1.4,
  },
  shield: {
    halfArc:     1.95,  // rad either side of her facing that is covered (~110°)
    scale:       1.45,  // × radius
    turnRate:    1.7,   // rad/s it turns to face the ship
    color:       '#fd6',
    width:       3,
    staggerTime: 4,     // s it is down after an organ breaks
    staggerTurn: 0.5,   // rad/s she turns meanwhile
    warn:        1,     // s it flickers before it returns
    flicker:     14,    // Hz
    breakSparks: 30,
  },
  // The hymn: semitones above its root, null = rest. Each note is a gargoyle's shot.
  hymn: {
    beat:      0.42,    // s
    tellBeats: 2,       // beats its eyes glow before it fires
    shotSpeed: 190,     // px/s
    notes: [0, null, 7, null, 5, 3, 0, null, null, null, 3, null, 10, null, 8, 7, 3, null, null, null],
  },
  gargoyle: {
    at:        [0.25, 0.75], // spots along each wall (fractions of its length)
    radius:    16,
    hp:        3,
    color:     '#b9c',
    eyeColor:  '#f6c',
    shotColor: '#f8a',
    loot:      { minCoins: 2, maxCoins: 3 },
  },
  fan: { interval: 5, tell: 0.8, shots: 3, lateShots: 5, gap: 0.22, speed: 230, color: '#fd6' }, // gap: rad between shots
  organ: { radius: 30, hp: 10, pipes: 7, color: '#fd6', pulse: 4 },
  ring:  { first: 2.5, interval: 2.8, shots: 12, speed: 170, color: '#f6c' }, // after 33%
  masonry: { rocks: 2, size: 'medium', speed: 60, spread: 0.8 }, // blown off as the last walls fall
};

// L20 boss (src/entities/bosses/officer.js): the CEO's yacht. It cruises broadside
// around the ship, drains the player's bank with a takeover beam, spends its vault on
// contractors, and leaks money when shot. Look, phases and taunts: BOSS.roster.officer.
// Lengths marked "× r" are fractions of the boss's `size` (its bounding radius).
export const OFFICER = {
  // Movement: it flies where it faces, circling the ship at a standoff.
  speed:        38,    // px/s cruise
  lateSpeed:    52,    // px/s after the liquidation (33%)
  turnRate:     0.7,   // rad/s
  steer:        1.2,   // per s: how quickly its velocity follows its heading
  standoff:     230,   // px from the ship it likes to cruise at
  standoffBand: 60,    // px either side of the standoff where it cruises tangentially
  // Hull hitbox: a capsule along its heading (bullets and ramming).
  hullSpine:    0.55,  // × r: half-length of the capsule's spine
  hullBeam:     0.30,  // × r: capsule radius
  // The hostile takeover beam, from the dish on the bow: charge (aim line), then lock.
  beam: {
    cooldown:     6,     // s between locks
    lateCooldown: 3.5,   // s between locks from 66%
    firstDelay:   3,     // s after it warps in before the first charge
    charge:       1.2,   // s of aim line before it fires
    range:        320,   // px from the dish: it only fires at a ship this close
    breakRange:   400,   // px from the dish: the lock snaps past this
    duration:     3.5,   // s a lock lasts
    drainRate:    5,     // § per s taken from the bank while locked
    // The tow reels the ship in toward the yacht and holds it at holdDist from its
    // centre (clear of the hull, in front of the guns), easing off over holdSoft.
    pull:         150,   // px/s² (ship thrust is 250+: it can be outflown)
    holdDist:     170,   // px from the yacht's centre
    holdSoft:     40,    // px
    // Collections: the bank is at 0 or below, so each § drained becomes debt (the
    // bank goes negative). The lock can't be outflown (no breakRange, and a spring
    // that grows with distance beats any thrust tier); shoot the dish or wait it out.
    debtPull:     260,   // px/s² beyond holdDist
    debtSpring:   3,     // extra px/s² per px beyond holdDist
    debtExtend:   1.5,   // s added to the lock when it goes into collections
    debtColor:    '#f44',
    slipSize:     [8, 5], // px: the IOU slips flowing down the beam to the ship
    popup: {             // a "-§N" rising off the ship per debt tick
      rise: 35,          // px/s
      life: 0.9,         // s
      font: 'bold 12px "Courier New", monospace',
    },
    color:        '#fd4',
    chargeDash:   [4, 6],
    width:        12,    // px half-width of the beam at the ship
    alpha:        0.55,
    glyphs:       5,     // coins drawn flowing up the beam
    glyphSpeed:   1.4,   // beam lengths per s
    glyphRadius:  4,
  },
  dish: { x: 0.66, y: 0, radius: 13, hp: 6, repairTime: 6, color: '#fd4' },
  // The vault: its budget (§) buys contractors. Shown on the hull as a counter.
  vault: {
    x: -0.52, y: 0, radius: 19, hp: 14,
    color:       '#fd4',
    start:       30,    // § it arrives with
    spillPerHit: 2,     // § knocked loose per hit on the vault
    font:        'bold 11px "Courier New", monospace',
    textColor:   '#fd4',
  },
  // Deck guns, port and starboard. Aimed shots; from 66% a spread.
  guns: {
    x: 0.08, y: 0.30, radius: 9, hp: 5,
    interval:     2.0,   // s between volleys
    lateInterval: 1.5,
    range:        460,   // px: only fires at a ship this close
    lateSpread:   3,     // shots per volley from 66%
    spreadArc:    0.3,   // rad between spread shots
    bulletSpeed:  240,
    bulletColor:  '#fd4',
    color:        '#fd4',
  },
  // Paid security: contractors warp in near the yacht, bought from the vault.
  security: {
    firstDelay:  5,     // s after it warps in before the first purchase
    interval:    7,     // s between purchases
    max:         3,     // live contractors it will pay for at once
    lateMax:     5,     // ... during the liquidation
    orderDist:   150,   // px from the yacht they arrive
    minShipDist: 180,   // px: never closer than this to the ship
    landTime:    1.6,   // s an order counts as live before it lands (≥ ARRIVAL.flare.time)
    buySparks:   6,     // gold sparks off the vault per purchase
    menu: [
      { kind: 'enemy',  cost: 10, weight: 3, entry: { speed: 75, shotInterval: 0.8, hp: 1, minCoins: 1, maxCoins: 2 } },
      { kind: 'bomber', cost: 25, weight: 1, entry: { minCoins: 3, maxCoins: 5 } },
    ],
  },
  leakChance: 0.35,  // per hull hit: one coin knocked loose
  interest:   1.5,   // × what it still owes when it dies (payback); not on debt, which
                     // pays back exactly, so debt can't be farmed
  payoutMaxCoins: 40, // a payout or spill above this many § comes partly as platinum
  // Look.
  windowColor: '#ffe9a0',
  flameColor:  '#f84',   // the logo (a handshake on fire) and the engines
  armourColor: '#a83',   // dish while rebooting
};

// L30 boss (src/entities/bosses/maxim.js): Admiral Maxim's flagship and the fleet it orders
// about. His armour all but ignores the player; his own fleet's fire goes straight through it.
// Look, speech, orders and taunts: BOSS.roster.maxim.
export const MAXIM = {
  // Movement: it flies where it faces, slowly, toward the ship.
  speed:       20,     // px/s
  speechSpeed: 6,      // ... during the speech
  aloneSpeed:  42,     // ... in the last stand
  turnRate:    0.25,   // rad/s
  aloneTurnRate: 0.5,
  aloneStandoff: 260,  // px: closer than this in the last stand it turns broadside to the ship
  // Hull hitbox: a capsule along its heading (bullets and ramming).
  hullSpine:   0.78,   // x r: half-length of the capsule's spine
  hullBeam:    0.2,    // x r: capsule radius
  // Share of a player bullet's damage that gets through.
  playerDamage:   0.15,
  scrambleDamage: 0.5,  // the free window after the speech is interrupted
  aloneDamage:    0.4,  // the last stand
  armouredDamage: 0.25, // ... if he ran out of ships while still above the last stand's hp
  // Friendly fire cracks the armour: after `at` hp of it, `time` s of player shots doing `damage`.
  breach: { at: 18, time: 4.5, damage: 1, shake: 9, color: '#fff' },
  // What his own side does to him.
  friendly: {
    bullet:     2,
    missile:    6,
    ram:        8,
    forged:     1,      // per bullet of the forged order (there are a lot of them)
    mutiny:     2,      // ... and of the mutiny that finishes him
    escort:     2,      // a fleet bullet hitting another escort
    ramEscort:  4,      // a rammer hitting another escort
    blastRadius: 70,    // px: a missile going off among the escorts
    blastEscort: 4,
    tauntGap:   7,      // s between complaints
    shake:      5,      // px, for a missile or a ram
    popup: { rise: 30, life: 1.1, font: 'bold 18px "Courier New", monospace', color: '#fd4' },
  },
  // His march (music.js). Orders come on every `orderBeats`th beat, and the first volley of
  // each lands on a beat, so volley gaps and the ram's stagger are whole halves of one.
  march: { beat: 0.5, orderBeats: 2 }, // s
  speech: { firstLine: 3.8, lineTime: 4.4 }, // s
  scramble: 3,          // s the fleet flaps about after the speech is cut off
  // The fleet, in the order it arrives. `first` come with the flagship, then one every
  // `speechEvery` s of speech. After that it's topped up to `min` between orders, `atOnce`
  // at a time, until the list runs out.
  fleet: {
    list: ['enemy', 'enemy', 'enemy', 'enemy', 'stealth', 'bomber', 'stealth', 'bomber',
           'enemy', 'enemy', 'stealth', 'enemy', 'bomber', 'enemy', 'enemy'],
    first: 4, speechEvery: 5, min: 6, atOnce: 3,
    lastShips: ['enemy', 'enemy', 'stealth', 'enemy', 'enemy', 'enemy'], // sent for at 50%, or when the list runs out
    mutineers: ['enemy', 'stealth', 'enemy', 'enemy', 'bomber', 'enemy', 'enemy', 'stealth', 'enemy', 'enemy'], // back for the finish
    lastBelow: 4,       // out of reserves with fewer than this left: he sends for them early
    landTime: 1.6,      // s an escort counts as live before it lands (>= ARRIVAL.flare.time)
    arriveDist: 70,     // px outside its parade post
    minShipDist: 170,   // px: never warps in closer than this to the ship
    entries: {
      enemy:   { hp: 5, minCoins: 1, maxCoins: 3 },
      stealth: { hp: 4, minCoins: 2, maxCoins: 4 },
      bomber:  { hp: 10, minCoins: 3, maxCoins: 5 },
    },
  },
  escort: {
    speed:     230,     // px/s to its post
    gain:      3,       // per s: how hard it heads there (speed = distance x gain, capped)
    steer:     6,       // per s: how quickly its velocity follows
    shipClear: 105,     // px it keeps from the ship on the way
    shipPush:  320,     // px/s: how hard it's pushed off inside that
    arrive:    16,      // px: at its post
    paradeGap: 62,      // px between parade posts along the hull
    paradeOut: 48,      // px from the hull to the parade line
    wander:    90,      // px it strays while scrambling
  },
  orders: {
    firstWait: 0.6, wait: 1.1, lateWait: 0.7, // s between orders, and then on to the music's next half-bar (late: once his last ships are called)
    formMin: 1.2, formMax: 3.0,  // s to park
    coached: 2,        // the first orders, which come with Dobbs's advice
    bullet: { speed: 270, range: 680, radius: 3, color: '#8cf' },
    // dist: px from where the ship was. min/maxTurn: angle from the flagship's bearing (pi =
    // the ship is already between them). aim: s from parked to firing, following the ship
    // until the last `lock` s.
    broadside: { dist: 270, spacing: 46, minTurn: 2.0, maxTurn: 2.7, aim: 2.6, lock: 0.6, volleys: 3, volleyGap: 0.25, hold: 0.7 },
    pincer:    { dist: 205, spacing: 40, minTurn: 1.9, maxTurn: 2.4, aim: 2.6, lock: 0.6, volleys: 2, volleyGap: 0.5, hold: 1.2 },
    ram:       { dist: 265, arc: 0.24, minTurn: 2.0, maxTurn: 2.7, aim: 2.0, stagger: 0.5, lock: 0.45, speed: 400, range: 720, hold: 0.4 },
    forged:    { out: 78, aim: 0.8, volleys: 2, volleyGap: 0.5, hold: 0.8, color: '#6f9' },
    laneAlpha: 0.7, laneDash: [3, 7], laneHotColor: '#fd4', // lanes that would hit him light up
    laneNear: 60,      // px from its post at which an escort's lane shows
  },
  // Vex's beacons: fly through one and the fleet turns on him for one short order.
  codes: {
    lastFirst: 1.5, lastGap: 3, // s: the last beacon, at 10% (it keeps coming back until it's used)
    first: 14, gap: 16, missedGap: 9, life: 12, // s: into the fighting, after one is used, after one is missed, each lasts
    radius: 22, minShip: 190, maxShip: 420,   // px: how far from the ship they turn up
    clearHull: 60, pushed: 70,                // the hull pushes one along (px/s) rather than drift over it
    minHull: 80, margin: 60, ring: 7, color: '#6f9',
  },
  // The last stand: no fleet, every gun. His own missiles still hurt him.
  alone: {
    interval: 1.9,
    ports: 5, portSpan: 0.62,                         // x r: how far along the hull the ports run
    broadside: { aim: 1.0, volleys: 3, volleyGap: 0.3 },
    missiles: 2,
    burn: { min: 0.08, max: 0.4, count: 4 }, // s between bursts of flame off the hull (min: nearly dead), sparks in each
    fan: { shots: 7, arc: 1.1, aim: 0.6 },
  },
  missile: { arm: 0.35 },   // s before a missile can hurt anyone on his side
  pod: {
    dying: 3.4,         // s of death sequence (longer than BOSS.death.duration, for the pod)
    launch: 0.7,        // s in
    speed: 155, radius: 11, color: '#fff',
    hitAt: 2.9,         // s in: his own debris catches up with it
    debrisFrom: 190,    // px behind the pod the debris starts
    loot: { minCoins: 8, maxCoins: 12, minPlatinum: 4, maxPlatinum: 6, minDilithium: 1, maxDilithium: 1 },
  },
  // Look.
  trimColor:   '#fd4',
  windowColor: '#ffe9a0',
  flameColor:  '#f84',
  ribbons:     ['#f44', '#fd4', '#6f9', '#c6f', '#8cf', '#f84'], // his medals, painted on the hull
  nameFont:    '8px "Courier New", monospace',
  orderFont:   'bold 22px "Courier New", monospace',
};

export const CIVILIAN = {
  size:               10,   // visual size (player is 14)
  radius:              7,   // collision radius when free
  attachedRadiusBonus: 5,   // added to ship.radius per attached civilian
  rotSpeed:          1.4,   // rad/s facing rotation rate
  rotFlipMin:        2.5,   // min seconds before rotation direction flips
  rotFlipMax:        6.0,   // max seconds before rotation direction flips
  thrustAccel:        70,   // px/s² thrust force
  friction:          0.80,  // velocity multiplier per second (exponential decay)
  maxSpeed:           90,   // px/s speed cap
  thrustOn:          0.5,   // seconds thrust fires each cycle
  thrustOff:         2.5,   // seconds thrust is off each cycle
  flameColor:      '#8f0',  // thruster flame colour
  lives:               5,   // lives before permanent destruction
  color:           '#4f8',  // friendly green
  reward:             50,   // default § earned per delivery at wormhole
  warpColor:       '#4fa',  // cyan-green warp rings
  orbitRadius:        28,   // px from ship center when orbiting
  orbitSpeed:        1.8,   // rad/s orbit rate
  sparkCount:         12,
  sparkMinSpeed:      50,   // px/s
  sparkMaxSpeed:     150,   // px/s
  sparkMinAge:       0.2,   // seconds
  sparkMaxAge:       0.6,   // seconds
  sparkColor:      '#4f8',  // matches civilian color
};

export const STATION = {
  pane:      { x: 16, y: 48, w: 240, h: 160 }, // canvas coords for the animation pane
  stationX:  62,   // station hub center, pane-local
  stationY:  80,
  dockX:     133,  // ship center when docked, pane-local
  dockY:     80,
  entryX:    220,  // entry wormhole center, pane-local
  entryY:    80,
  exitX:     190,  // exit wormhole center, pane-local
  exitY:     80,
  wormholeR:    16,  // radius of mini wormhole in pane
  dockDuration:   2.0,  // seconds for docking animation
  launchDuration: 1.6,  // seconds for launch animation
  borderColor: '#4af',
  // Title block to the right of the pane: SPACE STATION / LEVEL N / level name.
  headingFont:    'bold 26px "Courier New", monospace',
  headingY:       -24,   // px from the pane's vertical centre
  levelFont:      '12px "Courier New", monospace',
  levelColor:     'rgba(255,255,255,0.4)',
  levelY:         4,
  levelNameSize:  22,    // px; shrinks to fit levelNameMaxWidth
  levelNameMin:   14,    // px, smallest it shrinks to
  levelNameFont:  'bold {size}px "Courier New", monospace',
  levelNameColor: '#fff',
  levelNameY:     30,
  levelNameMaxWidth: 500, // px
  // Incoming-transmission window: shown before docking, full width under the pane.
  storyY:         222,   // top edge, canvas px
  storyMargin:    16,    // px from the canvas edges (sides and bottom)
  storyFontSize:  15,    // px. Text that doesn't fit is split into pages (SPACE turns the page)
  storyLineHeight: 1.45, // × font size
};

// Paged dialog boxes (station story panel, intro captain's log): the prompt line at the bottom.
export const DIALOG = {
  promptNext:  '[ SPACE/ENTER: NEXT  {page}/{pages} ]',
  promptLast:  '[ PRESS SPACE/ENTER TO CONTINUE ]',
  promptPaged: '[ {page}/{pages}  PRESS SPACE/ENTER TO CONTINUE ]',
};

// NIGHTMARE CAMPAIGN: the campaign again, harder, once it has been finished. The health rules are
// applied in src/difficulty.js; the unlock and its scene on the title screen in src/nightmare.js.
// Its extra spawns are the entries marked `nightmare: true` in src/levels.js.
export const NIGHTMARE = {
  key:       'space-rocks.nightmare', // localStorage: 'unlocked', then 'revealed' once the scene has played
  rockHp:    { small: 1, medium: 1, large: 2, massive: 5 }, // added to each size's own
  hostileHp: 1.5,  // × every other enemy's, rounded up
  bossHp:    2,    // × a boss's, and its parts'
  // A chunk of the Truth drifts in, throws the menu item together a letter at a time, and goes
  // away mending itself. s from the start, px.
  reveal: {
    duration:    14.4,
    hover:       { x: 672, size: 58 },         // where it stops, level with the new item
    from:        { x: 900, y: 60 },
    arrive:      [0.6, 3.6],                   // when it drifts in
    bob:         6, bobSpeed: 1.7,
    gap:         [2.8, 4.0],                   // the menu parts to make room
    lettersAt:   4.4, letterEvery: 0.16, letterFlight: 0.75, letterArc: 90, letterSpin: 9,
    recoil:      5,                            // px it's knocked back by each letter
    shake:       2.2,                          // px the letters tremble until the slam
    slamAt:      8.3, slamTime: 0.5, slamScale: 1.5, slamShake: 9,
    leave:       [9.2, 14.2],
    leaveVia:    { x: 560, y: 30 }, leaveTo: { x: -110, y: 95 },
    pieces:      4,                            // of 16, when it arrives
    firstMend:   4.9, mendEvery: 1.35, mendTime: 1.1, mendFrom: 5, // from: × its size, where a piece comes from
    mendFlash:   0.25,
    sparks:      9, sparkTime: 0.45, sparkSpeed: 90,
    color:       '#fff', letterColor: '#f43', flashColor: '#fff',
    heartColor:  '#fe8', heartGlow: 'rgba(255,170,60,0.45)',
  },
};

// Title screen menu. Items with disabled: true are drawn greyed out and skipped by navigation.
// SAVE & QUIT (src/save.js)
export const SAVE = {
  key:     'space-rocks.save', // localStorage
  nightmareKey: 'space-rocks.save-nightmare', // NIGHTMARE CAMPAIGN has a slot of its own
  version: 1,                  // raise it when old saves can't be loaded any more: they are then ignored
};

// PAY IT BACKWARD (src/timeline.js): the one door that outlives a run. Prices and amounts are
// in upgrades.json; its tier is kept in localStorage.
export const TIMELINE = {
  key:      'space-rocks.timeline',
  version:  1,
  doorId:   'payBackward',
  // The cinematic after the intro, when there is money to collect. Times are s from its start,
  // positions px. The ship leaves one wormhole, drifts along a straight line toward another,
  // and is paid and thrown the rest of the way by a borrowed Mulligan.
  entry:         { x: 110, y: 455 },
  exit:          { x: 690, y: 150 },
  entryOpen:     0.3,
  openDuration:  0.8,
  emergeTime:    1.1,
  emergeDuration: 0.8,
  entryClose:    2.8,
  closeDuration: 0.5,
  driftSpeed:    30,     // px/s
  spinRate:      6,      // rad/s as it comes out, slowing by spinDecay per second
  spinDecay:     0.16,
  exitOpen:      3.6,
  // The device
  deviceTime:    5.0,    // starts to appear...
  deviceFade:    1.0,    // ...and is solid after this long
  deviceOffset:  { x: -88, y: -78 }, // from the ship
  deviceRadius:  17,
  deviceSpin:    0.5,    // rad/s
  deviceColor:   '#fd8',
  deviceSand:    '#fc6',
  deviceGlow:    '#7fe',
  deviceRing:    70,     // px: the ring that closes on it as it appears
  deviceLinger:  0.7,    // s it stays after the throw before it fades
  // The money
  beamTime:      6.6,
  beamDuration:  3.4,
  beamColor:     '#7fe',
  beamWidth:     7,      // px it ripples either side
  coins:         26,     // drawn, whatever the amount
  coinFlight:    0.55,   // s each takes to cross
  coinRadius:    3.2,
  chimes:        18,     // coin sounds over the whole beam
  amountFont:    'bold 22px "Courier New", monospace',
  amountY:       -34,    // px from the ship
  // The throw
  windupTime:    10.3,   // the beam takes hold and draws the ship back...
  windupDuration: 0.7,
  windupPull:    34,     // px
  flingDuration: 0.95,   // ...then lets go: it's in the far wormhole after this
  flingSpin:     16,     // rad it turns on the way
  shrinkFrom:    0.72,   // share of the throw at which it starts to shrink into the wormhole
  exitClose:     12.2,
  fadeTime:      12.5,
  fadeDuration:  0.6,
  duration:      13.3,
  // The rocks: each passes the ship at its own moment, none touching it, the device, the
  // wormholes or another rock. Laid out at random, so every run differs.
  rocks:         64,
  rockTries:     40,     // layouts tried per rock before leaving it out
  rockSizes:     ['small', 'small', 'medium', 'medium', 'large', 'massive'],
  rockSpeed:     [80, 240],
  rockSpread:    1.0,    // rad either side of head-on
  rockGap:       [8, 230], // px clear of the ship as it passes
  rockClear:     6,      // px, at least, between a rock and anything else
};

// DO NOT OPEN. EVER. (src/portal.js): the room is the whole doorway, SHOP.doorW × SHOP.doorH.
export const PORTAL = {
  key:    'space-rocks.portal',  // localStorage: set once the door has ever been opened
  stored: 'open',
  doorId: 'doNotOpen',
  // The first opening. Times are s from paying for it.
  flickerTime:    1.8,    // ENDLESS MODE starts to flicker (SHOP.flickerPattern)...
  portalTime:     6.0,    // ...and the portal opens over the title screen
  portalDuration: 1.1,
  // The title screen in miniature; y is a share of the door's height from its middle.
  title: [
    { text: 'SPACE ROCKS',      y: -0.27, font: 'bold 15px "Courier New", monospace', color: '#fff' },
    { text: 'NEW CAMPAIGN',     y:  0.04, font: '9px "Courier New", monospace',       color: 'rgba(255,255,255,0.4)' },
    { text: 'ENDLESS MODE',     y:  0.21, font: 'bold 10px "Courier New", monospace', color: 'rgba(255,255,255,0.14)', endless: true },
    { text: 'SETTINGS',         y:  0.38, font: '9px "Courier New", monospace',       color: 'rgba(255,255,255,0.4)' },
  ],
  glowBlur:   6,          // px of halo on the lit item and the portal's edge
  spaceColor: '#05030d',
  rimPower:   3.5,         // the edge's shape: 2 an ellipse, higher squarer
  rimRipple:  1.6,        // px
  // The small game. Its field is centred in the doorway; px, s.
  fieldW: 136,
  fieldH: 54,
  scoreFont:  '7px "Courier New", monospace',
  scoreY:     6,
  shipSize:   3.6,
  turnRate:   4,          // rad/s
  thrust:     30,         // px/s²
  drag:       0.5,        // share of the speed kept per second
  chaseBeyond: 34,        // px to the nearest rock before it flies closer
  fireRange:  60,
  aimWithin:  0.1,        // rad
  reload:     0.6,
  bulletSpeed: 85,
  bulletLife: 0.8,
  bulletRadius: 1,
  respawn:    1.3,
  safeTime:   2,
  blinkRate:  8,          // on and off changes per second while safe
  waveRocks:  5,
  waveDelay:  1.2,
  rockSizes:  [8, 5, 2.8], // radii: each splits into two of the next
  rockScore:  [1, 2, 3],
  rockPoints: 9,
  rockSpeed:  [5, 13],
  rockSpin:   1.2,        // rad/s, at most
  rockColor:  '#bcd',
  flameColor: '#f93',
  sparks:     5,
  sparkSpeed: [8, 28],
  sparkLife:  0.5,
};

export const TITLE_MENU = {
  continueItem: { label: 'CONTINUE', action: 'continue' }, // first in the list while a run is saved
  nightmareItem: { label: 'NIGHTMARE CAMPAIGN', action: 'nightmare', color: '#f43', dimColor: 'rgba(255,68,51,0.5)' }, // under NEW CAMPAIGN once unlocked
  nightmareContinueItem: { label: 'CONTINUE NIGHTMARE', action: 'continueNightmare', color: '#f43', dimColor: 'rgba(255,68,51,0.5)' }, // above it while a run is saved
  savedFont:     '13px "Courier New", monospace', // the saved run, under CONTINUE
  savedColor:    'rgba(255,255,255,0.45)',
  savedY:        24,                        // px below it
  items: [
    { label: 'NEW CAMPAIGN',     action: 'campaign' },
    { label: 'ENDLESS MODE',     action: 'endless', disabled: true }, // not built yet
    { label: 'SETTINGS',         action: 'settings' }, // src/settings.js
  ],
  itemFont:      '26px "Courier New", monospace',
  itemY:         30,                        // first item, px below screen centre
  itemSpacing:   60,
  tight:         { from: 5, itemY: -4, itemSpacing: 47 }, // the same, for this many items or more
  dimColor:      'rgba(255,255,255,0.35)',  // enabled but not selected
  disabledColor: 'rgba(255,255,255,0.12)',  // not selectable
  versionFont:   '12px "Courier New", monospace', // package.json version, bottom-right corner
  versionColor:  'rgba(255,255,255,0.25)',
  versionPad:    14,                        // px from the right and bottom edges
  hintFont:      '13px "Courier New", monospace',
  hintColor:     'rgba(255,255,255,0.3)',
  hintY:         -30,                       // px from the bottom edge
  hint:          '↑ ↓  NAVIGATE     SPACE/ENTER  SELECT',
};

// The title screen's SETTINGS (src/settings.js). Its items look like TITLE_MENU's.
export const SETTINGS = {
  heading:      'SETTINGS',
  headingFont:  'bold 20px "Courier New", monospace',
  headingColor: '#4af',
  headingY:     -40,       // px from screen centre
  items: [
    { label: 'RESET CAMPAIGN', action: 'reset' },
    { label: 'BACK',           action: 'back' },
  ],
  itemY:        30,
  itemSpacing:  80,
  hint:         '↑ ↓  NAVIGATE     SPACE/ENTER  SELECT     ESC  BACK',
  // The line under RESET CAMPAIGN
  resetNote:    'ERASE YOUR PROGRESS AND START OVER',
  emptyNote:    'NOTHING TO RESET YET',
  doneNote:     'CAMPAIGN RESET. GOOD LUCK, CAPTAIN.',
  doneColor:    '#7fe',
  // What the dialog says will go, whichever of these the player has
  losses: {
    save:     'Your saved run at level {level}, with its § {score} and all its upgrades. CONTINUE will be gone from the title screen.',
    nightmareSave: 'Your saved Nightmare run at level {level}, with its § {score}.',
    nightmare: 'NIGHTMARE CAMPAIGN. You will have to finish the campaign again to get it back.',
    timeline: 'PAY IT BACKWARD (level {tier}). New campaigns will no longer start with its money or with the upgrade bay open.',
    portal:   'DO NOT OPEN. EVER. It will be shut again, and you will have to pay to open it.',
  },
  choices: [ // the first is selected when it opens
    { label: 'CANCEL',         action: 'cancel' },
    { label: 'RESET CAMPAIGN', action: 'reset' },
  ],
  dialog: {
    title:        'RESET CAMPAIGN?',
    intro:        'This puts the campaign back to the very beginning, as if you had never played it on this browser.',
    lossHeading:  'You will lose:',
    warning:      "This can't be undone.",
    width:        620,
    pad:          36,      // px inside the panel, left and right
    indent:       20,      // px, the list
    font:         '15px "Courier New", monospace',
    color:        '#cde',
    warnColor:    '#f64',
    lineHeight:   21,
    gap:          14,      // px between paragraphs
    titleFont:    'bold 26px "Courier New", monospace',
    titleHeight:  70,
    choiceFont:   'bold 20px "Courier New", monospace',
    choiceY:      36,      // px from the end of the text to the first choice
    choiceSpacing: 34,
    choicesHeight: 100,
    fill:         '#000',
    dimColor:     'rgba(0,0,0,0.75)',
  },
};

// Campaign intro (src/intro.js): captain's-log text box, then a scripted cinematic,
// then the SPACE ROCKS title card. Plays on NEW CAMPAIGN when the game starts on level 1.
// Esc skips it. Times are seconds from the start of the cinematic; positions are px.
// Every path is a function of time, so the choreography is the same at any frame rate.
export const INTRO = {
  // Text box (styled like the station's story panel)
  panelW:        660,
  maxLines:      14,      // text lines per page; longer logs page (see DIALOG)
  headerLabel:   "CAPTAIN'S LOG",
  borderColor:   '#4af',
  starDrift:     35,      // px/s the starfield scrolls left (cruising through warp)
  skipHint:      'ESC  SKIP',

  // Ship before the hit: straight line from shipStart at shipVel, engines on.
  shipStart:     { x: -30, y: 300 },
  shipVel:       { x: 130, y: -6 },
  hitTime:       2.4,
  // After the hit: drifts at driftVel and spins at spinRate rad/s, slowing by spinDecay per second.
  driftVel:      { x: 36, y: 12 },
  spinRate:      10,
  spinDecay:     0.12,

  // The small rock that clips the ship. It arrives along clipVel and touches the ship at
  // hitTime from direction clipFrom (radians from the ship), then bounces off.
  clipSize:      'small',
  clipVel:       { x: -150, y: 170 },
  clipFrom:      -0.9,    // up and to the right of the ship
  clipOverlap:   6,       // px the outlines overlap at contact
  clipBounce:    0.5,     // restitution of the rock's bounce

  // Close calls: rock passes the ship at time t, gap px clear of its outline, on side ±1
  // of its own path.
  // Ten of them, for comedy: two to set it up, a pair, the big one, a rapid-fire
  // triple, then two more after the captain thinks it's over.
  closeCalls: [
    { t: 3.6,  size: 'large',   vel: { x: -206, y: -25  }, side: -1, gap: 10 },
    { t: 4.4,  size: 'medium',  vel: { x: -12,  y: 251  }, side:  1, gap: 6 },
    { t: 5.0,  size: 'small',   vel: { x: 266,  y: 150  }, side:  1, gap: 5 },
    { t: 5.4,  size: 'small',   vel: { x: -2,   y: 224  }, side:  1, gap: 5 },
    { t: 6.3,  size: 'massive', vel: { x: -111, y: 24   }, side:  1, gap: 12 },
    { t: 7.2,  size: 'medium',  vel: { x: -79,  y: 257  }, side: -1, gap: 6 },
    { t: 7.55, size: 'small',   vel: { x: 273,  y: -104 }, side: -1, gap: 4 },
    { t: 7.9,  size: 'small',   vel: { x: -102, y: 232  }, side: -1, gap: 4 },
    { t: 9.0,  size: 'large',   vel: { x: 131,  y: -92  }, side: -1, gap: 8 },
    { t: 9.7,  size: 'medium',  vel: { x: -159, y: -152 }, side: -1, gap: 3 },
  ],
  whooshLead:    0.15,    // play the whoosh this long before each close call

  // Background rocks crossing the field: position = from + vel × (t − t0).
  // The rails were chosen so no two rocks' outlines ever cross on screen (tests/unit/intro.test.mjs).
  fieldRocks: [
    { size: 'massive', from: { x: 248, y: -122 }, vel: { x: -58, y: 30  }, t0: 1.0 },
    { size: 'large',   from: { x: 666, y: 668  }, vel: { x: 7,   y: -82 }, t0: 0.9 },
    { size: 'medium',  from: { x: 300, y: 634  }, vel: { x: 75,  y: -52 }, t0: 1.2 },
    { size: 'small',   from: { x: 509, y: -16  }, vel: { x: -81, y: 39  }, t0: 0.3 },
  ],

  // Damage effects after the hit
  shakeAmount:   9,       // px of screen shake at the hit, decaying
  shakeDecay:    0.02,    // shake multiplier per second (Math.pow)
  flashDuration: 0.15,    // white flash at the hit
  flashAlpha:    0.3,     // its peak opacity
  sparkCount:    34,
  sparkSpeed:    [60, 260],
  sparkAge:      [0.3, 0.9],
  sparkColors:   ['#fff', '#ff0', '#fb0', '#f80', '#f50'],
  smokeRate:     22,      // smoke puffs per second from the damaged ship
  smokeColor:    'rgba(170,170,170,0.5)',
  smokeAge:      [0.6, 1.4],
  particleDrag:  0.25,    // velocity multiplier per second
  sputterOn:     [0.04, 0.14], // engine flicker: on for this long…
  sputterOff:    [0.08, 0.5],  // …then off for this long

  // The wormhole that saves the day: opens on the ship's drift path and pulls it in.
  wormholeOpen:  9.9,     // starts opening
  openDuration:  1.0,
  wormholeAt:    12.3,     // centred where the drift would have put the ship at this time
  pullTime:      11.3,     // ship starts being pulled in…
  pullDuration:  1.0,     // …and has shrunk to nothing after this long
  closeTime:     12.5,     // wormhole starts closing
  closeDuration: 0.5,
  fadeTime:      12.8,    // fade to black
  fadeDuration:  0.6,
  duration:      13.6,    // cinematic length; then the title card

  // Title card
  titleText:     'SPACE ROCKS',
  titleFont:     'bold 72px "Courier New", monospace',
  titleColor:    '#fff',
  titleGlow:     '#4af',
  titleFadeIn:   0.9,
  titleHold:     2.2,
  titleFadeOut:  0.9,
};

// Pause overlay: Esc or P during play, level transitions and the station.
// The game also pauses itself when the browser tab is hidden.
// The end of the campaign (src/ending.js). The title card is the intro's.
export const ENDING = {
  music:       'home',
  dockName:    'Home',
  dockHold:    5,       // s the dock stays in view once the last page is turned
  fadeOut:     2.5,     // s
  endAt:       2.6,     // s into the card
  endText:     'THE END',
  endFont:     'bold 24px "Courier New", monospace',
  endColor:    '#4af',
  endY:        70,      // px below the middle
  promptAt:    5,
  prompt:      'PRESS SPACE',
  promptFont:  '14px "Courier New", monospace',
  promptAlpha: 0.6,
  promptY:     170,
};

export const PAUSE = {
  states:        ['playing', 'levelcomplete', 'entering', 'exiting', 'station'],
  items:         ['RESUME', 'QUIT TO TITLE'],
  stationItems:  ['RESUME', 'SAVE & QUIT', 'QUIT WITHOUT SAVING'],
  // The line under the menu
  noSaveNote:    'YOU CAN SAVE YOUR RUN AT THE STATION',
  saveNote:      'CONTINUE FROM HERE ANOTHER TIME, ONCE',
  saveReplace:   'REPLACE YOUR SAVED RUN AT LEVEL {level}?  SPACE/ENTER TO CONFIRM',
  saveFailed:    "COULDN'T SAVE: THIS BROWSER IS BLOCKING STORAGE",
  noteColor:     '#fc6',
  noteGap:       58,                  // px below the last item
  dimColor:      'rgba(0,0,0,0.65)',  // veil over the frozen scene
  musicLevel:    0.25,                // music volume while paused (0..1)
  titleFont:     'bold 40px "Courier New", monospace',
  titleColor:    '#4af',
  titleY:        -70,                 // px from screen centre
  itemFont:      'bold 22px "Courier New", monospace',
  itemColor:     '#fff',
  itemDimColor:  'rgba(255,255,255,0.35)',
  itemY:         -5,                  // first item, px from screen centre
  itemSpacing:   40,
  hintFont:      '13px "Courier New", monospace',
  hintGap:       34,                  // px below the last item
  hintColor:     'rgba(255,255,255,0.3)',
  hint:          '↑ ↓  NAVIGATE     SPACE/ENTER  SELECT     ESC  RESUME',
};

// Dev-Tools (F2) Shift+H: every dev key, on one screen. A new dev key must be added to `keys`;
// a unit test compares them with the Shift keys src/input.js reads. The panel is DEV_JUMP's.
export const DEV_HELP = {
  title: 'DEV KEYS',
  keys: [ // code: the KeyboardEvent code in input.js
    { code: 'F2',     key: 'F2',      does: 'Dev mode on / off' },
    { code: 'KeyH',   key: 'SHIFT+H', does: 'This list' },
    { code: 'KeyJ',   key: 'SHIFT+J', does: 'Jump to any level' },
    { code: 'KeyX',   key: 'SHIFT+X', does: 'Clear the level: open the exit wormhole (in flight)' },
    { code: 'KeyK',   key: 'SHIFT+K', does: 'Boss loses 10% hp, or skip to a checkpoint (in flight)' },
    { code: 'KeyG',   key: 'SHIFT+G', does: 'Add §1' },
    { code: 'KeyT',   key: 'SHIFT+T', does: 'Add §1000' },
    { code: 'KeyU',   key: 'SHIFT+U', does: 'Forget doors and NIGHTMARE from earlier runs (title screen)' },
    { code: 'KeyN',   key: 'SHIFT+N', does: 'Unlock NIGHTMARE CAMPAIGN, with its scene (title screen)' },
    { code: 'Digit0', key: 'SHIFT+0', does: 'Dev sandbox, dev mode or not (title screen)' },
  ],
  hint:        'SHIFT+H or ESC  CLOSE',
  tagHint:     'SHIFT+H: ALL KEYS',   // beside the [DEV] tag on the title screen
  panelWidth:  640,
  pad:         36,                    // px from the panel's edges to the text
  titleHeight: 60,                    // px from the panel's top to the first row
  rowHeight:   30,
  hintHeight:  50,                    // px under the last row
  keyWidth:    100,                   // px from the keys to what they do
  rowFont:     '15px "Courier New", monospace',
  keyColor:    '#0f0',
  doesColor:   '#fff',
};

// Dev-Tools (F2) Shift+J: the JUMP TO picker. Pick a level and land at its space dock.
// Mid-run the score, lives and upgrades carry over; from the title, intro or game
// over it starts a fresh run on that level (like ?level=N).
export const DEV_JUMP = {
  bigStep:       10,                  // levels per ← / → press (↑ / ↓ step one)
  dimColor:      'rgba(0,0,0,0.75)',  // veil over the frozen scene
  musicLevel:    0.25,                // music volume while the picker is open (0..1)
  panelWidth:    560,                 // solid panel behind the text, centred
  panelTop:      -140,                // px from screen centre
  panelHeight:   290,
  panelFill:     '#000',
  panelStroke:   '#0f0',
  titleFont:     'bold 32px "Courier New", monospace',
  titleColor:    '#0f0',
  titleY:        -90,                 // px from screen centre
  levelFont:     'bold 48px "Courier New", monospace',
  levelColor:    '#fff',
  levelY:        -20,
  arrowGap:      130,                 // px from centre to the ◄ ► arrows beside the number
  arrowColor:    'rgba(255,255,255,0.45)',
  nameFont:      '20px "Courier New", monospace',
  nameColor:     '#4af',
  nameY:         35,
  noteFont:      '14px "Courier New", monospace',
  noteColor:     'rgba(255,255,255,0.55)',
  noteY:         70,
  noteKeep:      'score, lives and upgrades carry over',
  noteFresh:     'starts a fresh run',
  hintFont:      '13px "Courier New", monospace',
  hintColor:     'rgba(255,255,255,0.35)',
  hintY:         120,
  hint:          '↑ ↓  ±1     ← →  ±10     SPACE/ENTER  JUMP     ESC  CANCEL',
};

// Station upgrade doors: a grid of cargo doors under the dock pane, one per
// upgrade in src/upgrades.json (in order); the rest are ?????? placeholders.
// The dock pane itself is the LAUNCH button (up from the top row).
export const SHOP = {
  lifeBaseCost: 5,   // § for the first extra life
  lifeCostStep: 5,   // § added per extra life already bought this run
  maxLives:     9,   // can't buy a life past this many
  // Layout (canvas px). The grid sits under the station pane.
  cols: 5,
  rows: 4,
  doorW: 142,
  doorH: 60,
  gapX: 12,
  rowPitch: 88,        // door top to next door top (door + name label + walkway, see DECKS)
  gridY: 224,          // top of the first row
  labelGap: 8,         // door bottom to the name label's centre
  launchX: 0.72,       // LAUNCH label: its centre, as a fraction of the pane's width
  launchY: 16,         // LAUNCH label: px above the pane's bottom edge
  openDuration: 0.7,   // s for a door's panels to slide apart
  openStagger:  0.18,  // s between doors that open on the same visit
  // Power-on flicker: a newly available door lights up like a halogen tube once the
  // story window closes. It sputters through `flickerPattern` ([seconds, level]
  // segments; level 0 = dark, drawn as a ?????? door), rises to full glow, holds,
  // then fades back to its normal colour. Doors revealed together take turns.
  flickerPattern: [[0.05, 0.5], [0.09, 0], [0.04, 0.8], [0.14, 0], [0.03, 0.4],
                   [0.05, 0], [0.06, 0.9], [0.04, 0], [0.05, 0.7]],
  flickerRise:    0.1,   // s from the last sputter to full glow
  flickerHold:    0.15,  // s at full glow
  flickerFade:    0.8,   // s to fade from full glow back to the normal colour
  flickerStagger: 0.3,   // s between doors that light up on the same visit
  flickerColor:   '#fff',// the glow's stroke and name colour
  flickerBlur:    18,    // px shadow blur at full glow
  flickerWash:    0.18,  // alpha of the colour wash inside the frame at full glow
  // Bay blast door: one huge door over the whole grid while no upgrade door is available
  // (the station before level 2). The first time doors become available it rumbles open
  // after the story window closes, top half up and bottom half down; then, after
  // `bayBeat`, the new doors start their power-on flicker.
  bayOpenDuration: 3.2,  // s for the halves to slide fully apart
  bayBeat:         0.6,  // s between the bay fully open and the first flicker
  bayJitter:       1.5,  // px of shudder while it opens (fades out as it slows)
  bayLabel:        'UPGRADE BAY',
  baySubLabel:     'SEALED',
  bayFill:         '#03070c',                 // the opaque door halves
  bayColor:        'rgba(255,255,255,0.3)',   // frame, panel lines and rivets
  bayStripeColor:  'rgba(255,180,0,0.55)',    // hazard stripes along the seam
  bayStripeBand:   14,   // px tall hazard band on each half's seam edge
  bayLabelFont:    'bold 28px "Courier New", monospace',
  bayLabelColor:   'rgba(255,255,255,0.35)',
  baySubFont:      '13px "Courier New", monospace',
  baySubColor:     'rgba(255,180,0,0.6)',
  placeholder: '??????',
  // Colours
  panelColor:    'rgba(255,255,255,0.18)',  // seams and ribs on closed panels
  hiddenColor:   'rgba(255,255,255,0.18)',  // ?????? doors
  hiddenFill:    '#0b1118',                 // the closed panels of a ?????? door
  lockedFill:    '#1a1508',                 // ... and of a pay-to-open door
  lockedColor:   '#fb0',                    // pay-to-open doors (amber)
  portalColor:   '#f55',                    // the door that shouldn't be opened
  poorColor:     'rgba(255,180,0,0.55)',    // open door whose next tier you can't afford
  maxColor:      'rgba(255,255,255,0.35)',
  selectColor:   '#fff',
  // Inside an open door: power name (white), its level (grey), then "§cost → next".
  nameColor:     '#fff',
  levelColor:    'rgba(255,255,255,0.6)',
  levelWord:     'Level',
  maxLabel:      'MAX LEVEL',
  // One-off purchases (`"type": "single"` doors, bought by paying the door open).
  rewindReady:   { level: 'Charged', done: 'READY' },  // DO-OVER door, rewind in hand
  rewindUsed:    { level: 'Used', next: 'Recharge' },  // ... and after using it
  ownedText:     'Installed',
  ownedLabel:    'OWNED',
  labelFont:     '12px "Courier New", monospace',
  doorFont:      '14px "Courier New", monospace',
  costFont:      'bold 15px "Courier New", monospace',
  launchFont:    'bold 18px "Courier New", monospace',
  launchDim:     'rgba(255,255,255,0.3)',   // LAUNCH label when the pane isn't selected
  // Status line at the bottom: hint, or a message / purchase prompt in its place.
  hint:          '←↑↓→  NAVIGATE     SPACE/ENTER  SELECT     ESC  SAVE & QUIT',
  hintColor:     'rgba(255,255,255,0.3)',
  hintFont:      '13px "Courier New", monospace',
  statusY:       592,                       // baseline (bottom) of the status line
  messageDuration: 2.5,                     // s a message replaces the hint
  messageFade:   0.2,                       // s of fade in / out
  messageColor:  '#fb0',
  messageFont:   '14px "Courier New", monospace',
  notAvailable:  'NOT AVAILABLE YET',
};

// The station interior behind the upgrade doors: decks, light panels, crew and the cat.
// Decoration only. The code is src/station-scene.js; the door layout it hangs on is SHOP.
export const DECKS = {
  hull:  { x: 7, top: 214, keel: 3 },  // px from the canvas sides, top edge, and px below the last deck
  floor: 86,             // px from a door's top to the deck under it
  deckH: 1.5,
  walkwayH: 22,          // px of lighter wall above each deck
  wall: '#0a1420',
  walkway: '#0e1b2a',
  deck: '#3a6488',
  trim: '#2a4a66',
  hullColor: '#2a4a66',
  panelFill: '#050a10',
  // Blinking lights: each picks a colour and a rate, and is lit `blinkOn` of the time.
  lights: ['#4af', '#4af', '#fb0', '#5d8', '#f55'],
  blinkMin: 0.5,         // changes per second
  blinkMax: 2.5,
  blinkOn:  0.55,        // fraction of the time lit
  blinkDim: 0.18,        // alpha while unlit
  // Ways between decks. A ladder in `row` climbs to the row above through door gap `gap`
  // (0 = right of the first column); a gap without a ladder has a light panel.
  ladders: [{ row: 1, gap: 1 }, { row: 2, gap: 3 }, { row: 3, gap: 0 }],
  ladder: '#6b8fae',
  liftX: 13,
  liftSpeed: 40,         // px/s
  carH: 17,
  carFill: '#123048',
  padX: 786.5,           // transporter pads, one on each of these rows
  padRows: [0, 3],
  padGlow: 0.35,         // alpha of an idle pad's glow
  beamTime: 1.8,         // s to fade out of one pad and into the other
  beamColor: 'rgba(68,170,255,0.6)',
  beamClear: 'rgba(68,170,255,0)',
  sparkle: '#cef',
  // Crew, in the order they stay: Dr. Penn, Dobbs and Engineering see it through.
  crew: ['#fff', '#6cf', '#fb0', '#5d8', '#c9f', '#f98'],
  // How many are aboard from each level on, as the story text tells it: L11 "fewer crew
  // now", L16 "the four people who haven't resigned", L22 "the three remaining".
  crewByLevel: [[0, 6], [11, 5], [16, 4], [22, 3]],
  walkMin: 27,           // px, the walkable part of a deck
  walkMax: 772,
  stride: 0.42,          // radians of leg swing per px walked
  crewSpeed: 18,         // px/s
  climbSpeed: 15,
  // Chance a crew member's next errand is a ladder, the lift or the transporter; otherwise
  // they walk along their own deck, `checkPanel` of the time to work at a light panel.
  useLadder: 0.2,
  useLift: 0.1,
  useBeam: 0.2,
  checkPanel: 0.6,
  panelTime: [3, 7],     // s, [min, max]
  idleTime: [1.5, 5],
  // The cat. It gets relative odds for what it does next.
  catAntics: { nap: 3, sit: 3, ladder: 2, lift: 2, beam: 2, perch: 3 },
  catColor: '#f93',
  catSpeed: 26,          // px/s
  catRun: 150,           // after the transporter
  catClimb: 45,
  napTime: [8, 16],
  perchMin: 25,          // px from the gap it climbed, at least, to where it naps on a door
  zFont: '7px "Courier New", monospace',
  medalLevel: 51,        // the medal the ending text gives it: only after the campaign
  medalColor: '#6ff',
  // Open rooms: back wall top to bottom, ceiling light, and the props beside the level text.
  roomWall: ['#12395a', '#0a1d30', '#07131f'],
  roomLight: 'rgba(170,220,255,0.55)',
  cornerRoom: 20,        // px each side the name must leave free for the corner lights
  propX: 53,             // px from the door's centre to each prop's centre
  propAlpha: 0.75,
  propColor: '#5f93bd',
  propAccent: '#fb0',
};

// The dock pane: the station from outside. Positions are px from the hub's centre, except
// the planet's, which are pane-local.
export const DOCK_ART = {
  space: '#02060d',
  star: '#fff',
  stars: 45,
  planet: { cx: 215, cy: 250, r: 150, colors: [[0, '#04101c'], [0.7, '#0d2c47'], [1, '#2a6a9a']] },
  hull: '#16273a',
  clamp: '#24394f',
  truss: '#0c1621',
  line: '#9db8cc',
  dimLine: '#58728a',
  solar: '#0b2a52',
  solarFrame: '#5b93cf',
  solarGrid: '#2d5f98',
  window: '#ffd98a',
  windowTime: 3,         // s between changes in which hub windows are lit
  ring: { rx: 46, ry: 15, tube: 9 },
  ringWindows: 11,
  ringSpin: 0.012,       // half-turns per second
  navLights: [
    { x: 0,  y: -64, color: '#f55', phase: 0 },
    { x: 0,  y: 64,  color: '#f55', phase: 0.5 },
    { x: 60, y: -13, color: '#5d8', phase: 0.2 },
    { x: 60, y: 13,  color: '#5d8', phase: 0.2 },
  ],
  navPeriod: 1.4,        // s
  navOn: 0.9,            // s of each period lit
};

// Room intro: when a station door opens, its `intro` text (upgrades.json) shows in a small
// transmission window over the title block beside the LAUNCH pane, so it never covers a door.
// It takes no input. It stays while the cursor is on that door, and for at least the reading
// time, then fades out and the title comes back.
export const ROOM_INTRO = {
  x: 272, y: 48, w: 512, h: 160, // canvas px: right of the pane (STATION.pane), above the door grid
  pad:          16,                // px inside the border
  header:       '{name} // NOW OPEN',
  headerFont:   '12px "Courier New", monospace',
  headerColor:  '#4af',
  ruleColor:    'rgba(68,170,255,0.25)',
  bg:           'rgba(0,8,18,0.92)',
  border:       '#4af',
  textColor:    'rgba(255,255,255,0.82)',
  fontSize:     13,                // px; shrinks (to fontMin) until the text fits
  fontMin:      10,
  lineHeight:   1.4,               // × font size
  minTime:      3.0,               // s on screen at least, plus perChar for each character
  perChar:      0.04,
  fadeIn:       0.25,              // s
  fadeOut:      0.6,               // s
};

// L50's Truth Engine (src/entities/bosses/truth.js).
export const TRUTH = {
  rounds:       3,               // it can be killed from this round on
  warps:        ['rock', 'still', 'hole'], // one a round, over and over
  cracks:       [3, 3, 2],       // ships to crush in each round's rock warp; the last value repeats
  hpPerDamage:  2.4,             // × the damage of round 1: its hp from then on
  minHp:        24,
  floor:        0.08,            // share of its hp nothing takes it below, before the last round
  arriveTime: 1.4, arriveRest: 2.2, // s
  wave: { speed: 620, width: 9, color: '#fff', kick: 0, rockBlast: 26 }, // px/s; the ring it sends out on arrival, which breaks every rock and nothing else
  foldTime:     1.3,             // s to swap places
  foldApart:    320,             // px it ends up from the rock, at least
  shatterTime:  1.0,
  ripTime: 1.5, ripRest: 0.6,    // s healing, then s before it folds again
  rock: { // the player
    color: '#6ef', lineWidth: 2.5, points: 11, jagged: 0.18, spin: 0.8,
    accel: 330, maxSpeed: 270, drag: 0.5,        // px/s², px/s, share of the speed kept per s
    lungeSpeed: 560, lungeEvery: 1.3, lungeFade: 0.02, // px/s, s, share of the extra speed kept per s
    sizes: {
      large:  { radius: 46, hp: 3, child: 'medium' },
      medium: { radius: 28, hp: 2, child: 'small' },
      small:  { radius: 16, hp: 1, child: null },
    },
    splitSpeed: 130, reformTime: 1.4, sparks: 6, lossBlast: 40,
  },
  thief: { // the ship it stole
    radius: 10, safe: 0.7, firstShot: 0.9, relaunch: 1.0, tries: 12, blast: 34,
    accel: 300, maxSpeed: 215, speedPerRound: 20, turn: 4.5, // px/s², px/s, rad/s
    fleeFrom: 105, closeFrom: 330, thrustWithin: 0.9, aimWithin: 0.15, // px to the nearest rock's edge, rad
    reload: 0.42, shotSpeed: 460, shotLife: 1.0, shotRadius: 3,
  },
  still: { // time only moves when the player does
    crawl: 0.02, turnFlow: 0.25,   // × game speed with no key held, and while only turning
    rise: 1e-9, fall: 1e-7,        // share of the way to the new speed left after 1 s
    freezeTime: 1.3, grace: 0.5,   // s
    bursts: [{ at: 0, shots: 14, speed: 230 }, { at: 0.4, shots: 14, speed: 190 }, { at: 0.8, shots: 14, speed: 150 }],
    aimEvery: 1.6, aimSpeed: 170, maxShots: 75, // s of game time, px/s
    anchors: [[0.14, 0.24], [0.86, 0.3], [0.45, 0.88]], // fractions of the arena
    anchorRadius: 20, anchorHp: 3, reach: 150,  // px, hits, px: how close the ship has to be
    breakShots: 10, breakSpeed: 130,
    homeTime: [0.1, 1.0], homeDamage: 0.2,      // s after the free-for-all starts, share of its hp in all
    color: '#6ef', spin: 1.2,
    ahead: 0.35, aheadAlpha: 0.45, chainAlpha: 0.25, ringAlpha: 0.5, dash: [6, 8], // s, alphas, px
  },
  hole: { // the player, a black hole (truth-hole.js)
    collapseTime: 1.2, grace: 1.5, reformTime: 1.4, // s
    radius: 24, accel: 330, drag: 0.12,           // px, px/s², share of the speed kept per s
    pull: 680, reach: 620, fade: 0.55,            // px/s², px, share of it lost at full reach
    shoveSpeed: 330, clear: 230,                  // px/s, px
    limit: 4, drain: 0.16, warnAt: 0.6,           // rocks' worth it can hold, let go per s, share when it shakes
    cracks: 3, stun: 0.9, stunFlash: 0.3,         // rocks through the Engine; s before the next can count
    hitSize: 1, smashSpeed: 150,                  // × the Engine's radius, px/s: slower rocks bounce off
    rocks: 8, rockEvery: 1.1, growTime: 0.6, tries: 20, rockRadius: [20, 30], rockSpeed: [25, 60], rockMax: 430, coast: 0.45, swallowAt: 0.4,
    firstShot: 2.2, shotEvery: 2.2, shots: 2, shotSpread: 0.35, shotSpeed: 170, shotPull: 0.35, shotLife: 4.5, shotRadius: 4, shotFeeds: 0.6,
    homeTime: [0.1, 0.8], homeDamage: 0.12,       // the rocks left over: s after the free-for-all starts, share of its hp in all
    pathSpeed: 0.14, pathIn: 5,                   // × its free-for-all speed, s to join the path
    color: '#fa4', fullColor: '#f43', rockColor: '#ccc', alignedColor: '#fe6', lineAlpha: 0.5, dash: [5, 9],
    rings: 4, ringRate: 0.9, ringFrom: 170, arms: 3, swirl: 4, swell: 0.4, tremble: 4, blink: 10, burst: 60, markSize: 1.6,
    sink: 34, sinkPull: 85, sinkMax: 0.75, sinkReach: 440,       // how far the grid falls toward it
  },
  boss: { // the false victory, then the player as the Engine against their own flights (truth-boss.js)
    blowAt: 1.6, cheerAt: 2.4, backAt: 5.2, backTime: 1.6, backFrom: 5, // s into the false victory; how far out the pieces fly back from
    takeTime: 1.4, title: 'You', hp: 50, grace: 1.5, downTime: 1.6,     // s, hits, s
    accel: 420, maxSpeed: 250, drag: 0.35, body: 0.75,                  // px/s², px/s, share kept per s, × its radius to be hit
    reload: 0.9, fan: 5, spread: 0.4, shotSpeed: 400, shotRadius: 5, shotLife: 1.5, // s, shots, rad, px/s, px, s
    minSelves: 3, maxSelves: 4, selfLives: 4, selfGone: 1.6, selfSafe: 1.0, // s away, s it can't be hurt once back
    selfTurn: 5, selfAim: 0.25, selfReload: 0.3, selfQuiet: 1.6, selfShotSpeed: 430, selfShotRadius: 2.5, lead: 0.5, // rad/s, rad, s, s, px/s; lead: how well they allow for movement
    returnTime: 1.6, aloneY: 0.3, shipY: 0.72, // s, fractions of the arena's height
    blink: 10,
    canned: { step: 0.02, turn: 0.55, radius: 290, sway: 70, fireEvery: 0.3 },
    selfPrefix: 'YOU',
    lines: {
      cheer:   'You did it. You DID it! It\'s over! Captain, it\'s... why is it still warm?',
      back:    'You thought I would write an ending in which I LOSE?',
      take:    'Every story needs a monster. Your turn.',
      start:   'Captains! There it is! It\'s wide open! SHOOT THE HEART!', // to them, not to the player
      down:    'You got it, Captains! It\'s coming apart! Don\'t let up!',
      first:   '...I nearly had it that time.',
      second:  'Tell Dobbs I... no. Never mind.',
      last:    '...oh. It\'s me. It was me in there.',
      silence: '...Captains? Anyone? ...Please?',
    },
  },
  shell: { // it bursts with the screen, and closes piece by piece through the free-for-all
    burstTime: 0.7, firstLock: 2.2, lastLock: 0.25, returnTime: 0.9, // s; lastLock: before the end
    spread: 1.0, wobble: 0.15, wobbleSpeed: 2.2,  // × its size: how far out the pieces float
    looseAlpha: 0.5, shy: 0.12,                   // shy: how much shorter a loose piece's edges are
    lockFlash: 0.25, lockColor: '#fff', lockWidth: 4,
    gonePerRound: 3, maxGone: 9,                  // of 16
    joltTime: 0.35,                               // s
    heart: { size: 0.6, glow: 1.5, color: '#fe8', glowColor: 'rgba(255,170,60,0.45)', hitGlow: 'rgba(255,255,220,0.8)', width: 2.5, points: 48,
             rate: 1.3, beat: 0.18, speed: 9, quiet: 0.45, jump: 0.35, jolt: 0.9, shutAlpha: 0.35 },
    rubble: { count: 2, speed: [60, 190], size: [4, 9], spin: 6, life: 0.9, color: '#b9a48c' }, // after the rock warp
    echo: { every: 0.28, count: 5, scale: 0.9, alpha: 0.4 }, // after the time warp
  },
  open: { // the free-for-all
    time: 12, grace: 2,          // s
    path: { x: 340, y: 230, xTime: 7, yTime: 4.6, phase: 1 }, // px, s per lap, rad
    ringFrom: 1.5, ringEvery: 2.4, ringShots: 9, shotSpeed: 190,
    dots: 9, dotGap: 0.12, dotRadius: 3, dotAlpha: 0.6,       // its path, s apart
    ghostSparks: 24,
  },
  // Its track in each state (music.js). 'open' has one for each past self flying beside the player.
  music: {
    fold: 'bossTruthRock', rock: 'bossTruthRock', freeze: 'bossTruthStill', still: 'bossTruthStill', collapse: 'bossTruthHole', hole: 'bossTruthHole',
    open: ['bossTruthOpen', 'bossTruthOpen1', 'bossTruthOpen2', 'bossTruthOpen3'], rip: 'bossTruth', take: 'bossTruthYou', boss: 'bossTruthYou', alone: 'silence',
    blown: 'silence', cheer: 'victory', // the false victory
  },
  ghostColors:  ['#5f8', '#fd4', '#f8c', '#8af'],
  ghostAlpha:   0.8,
  shotColor:    '#f4a',
  crackColor:   '#fff', crackWidth: 1.5,
  crack:        { rays: 7, steps: 5, step: [50, 130], bend: 0.4, branch: 0.7 },
  crackShake: 8, shatterShake: 14, // px
  shards:       { cover: { width: 1200, height: 900 }, cols: 7, rows: 5, jitter: 0.7, speed: [120, 520], spin: 3, life: 1.3, flash: 0.35, shrink: 0.5, fill: 'rgba(40,6,48,0.75)' },
  grid:         { looks: { rock: { color: 'rgba(255,70,190,0.28)', tint: 'rgba(50,0,45,0.45)' }, still: { color: 'rgba(90,170,255,0.25)', tint: 'rgba(0,18,55,0.5)' }, hole: { color: 'rgba(255,150,60,0.26)', tint: 'rgba(32,10,0,0.5)' }, boss: { color: 'rgba(255,60,60,0.2)', tint: 'rgba(38,0,4,0.55)' } }, gap: 60, step: 30, wave: 0.012, speed: 1.6, amp: 16 },
  wire:         { size: 0.62, depth: 2.8, spin: 0.9, stolen: 0.5, stolenAlpha: 0.3, slip: 3, slipAlpha: 0.7, left: '#f36', right: '#3ef' },
  // It says the next one each time that warp begins. The last repeats.
  warpTaunts: {
    rock:  ['You have shot a great many rocks. Let us see it from their side.', 'I can do this forever. I HAVE done this forever.'],
    still: ['You are always in such a hurry. Let us take all the time in the world.', 'Again. Slower.'],
    hole:  ['Everything you own, you pulled out of the dark. So be the dark.', 'Still hungry, Captain?'],
  },
  coachPrefix: 'ENSIGN DOBBS',
  coach: { // once each
    rock:  'Captain, you\'re a ROCK! It\'s flying YOUR ship! CRUSH it! SPACE to lunge!',
    split: 'You\'re two rocks now. Steer both! I don\'t know how! Just do it!',
    gone:  'You\'re gravel! That one cost us a life! Hold on. You\'re... coming back?',
    crack: 'You cracked the sky! Do that again!',
    still: 'Everything stopped! It only moves when YOU move! Fly to those ANCHORS and break them!',
    far:   'It won\'t take a hit from out here! Get inside its RING!',
    anchor: 'That\'s one! Take your time. I mean it. Take ALL of it.',
    snap:  'Time\'s back! And every one of those shots is going to HIM!',
    hole:  'You\'re a BLACK HOLE! Hold SPACE to pull! Drag the rocks THROUGH it!',
    smash: 'Right through the middle! Gold rocks are lined up! Do it again!',
    toobig: 'It\'s too big to swallow! Throw rocks at it instead!',
    full:  'You\'re getting FULL! Stop pulling! Let it settle!',
    burst: 'You ate too much and exploded! That\'s a life! I\'ve been to that buffet!',
    holeSnap: 'You\'re out! And everything you were holding is going to HIM!',
    open1: 'You broke its reality, so you broke IT! Shoot the HEART before the shell closes!',
    open2: 'There\'s another you out there! That\'s you from BEFORE! Fire together!',
    open3: 'THREE of you! Give it everything! All of everything!',
  },
};

// How the Truth Engine's fight ends (src/entities/bosses/truth-finale.js). Nothing in it can kill the player.
export const TRUTH_FINALE = {
  gloat: [3, 7.5, 12.5, 20.5], // s alone: Dobbs, then the Engine's lines
  regrow: { // with the second line it comes apart and puts itself back together, bigger
    at: 13.4, burst: 0.6, hang: 1.1, every: 0.17, home: 0.45, far: 1.7, // s: out, waiting there, between pieces, and for each to get home; how far out they go
    size: 1.8, shake: 9, wave: { speed: 900, width: 12, color: '#fe8', kick: 190 }, // × its size; the ring at the end, and the shove it gives the ship (px/s)
  },
  reformAt: 26.5,                 // s alone before it brings them back
  voice: { min: 2.6, perLetter: 0.06 }, // s a line stays up before the next one
  foes: { // every boss the player killed. at: fractions of the arena; long: a hull, not a ball
    first: 4, formTime: 1.6, slip: 130, alpha: 0.85,  // s before the first one, s to form, px
    turnTime: 1.8, attackAfter: 5.5, countAt: 5, turn: 1.4, // s once formed: to turn half round, and before it attacks; s after the last begins; rad/s in the fight
    drift: 14, hp: 24, dieTime: 0.9, blastEvery: 0.13, blast: 34, lastBlast: 80, moveEvery: 1.5, busyEvery: 0.7,
    // In the order they were met. Each has the stage, and its theme, for `stage` s (whole bars of it).
    list: [
      { kind: 'wrangler',   at: [0.12, 0.22], size: 56,  color: '#fcc9a8', stage: 8,   music: 'bossWrangler',         says: 'The first one. You were so proud of yourself.', last: 'Good ridin\', partner.' },
      { kind: 'hollow',     at: [0.88, 0.52], size: 66,  color: '#d5e2cf', stage: 8.6, music: 'bossHollow',           says: 'This one was only hungry.', last: '...full. Finally.' },
      { kind: 'tug',        at: [0.12, 0.54], size: 66,  color: '#d9ccf7', stage: 8,   music: 'bossTugHaul',          says: 'This one was only doing its job. You shot it anyway.', last: '...slack... in the line...' },
      { kind: 'officer',    at: [0.88, 0.27], size: 110, color: '#cfe6d8', stage: 9.6, music: 'bossOfficer',          says: 'I gave you a villain in a SUIT. You are welcome.', last: 'Per my LAST email-', long: true },
      { kind: 'inquisitor', at: [0.30, 0.20], size: 84,  color: '#f3c6e6', stage: 8,   music: 'bossInquisitorChoir3', says: 'She prayed to me every day. I never wrote back.', last: 'The choir is... out of tune.' },
      { kind: 'maxim',      at: [0.22, 0.84], size: 170, color: '#cfd8f2', stage: 10,  music: 'bossMaximMarch',       says: 'And the admiral. I even let him think he was winning.', last: 'This is a TACTICAL-', long: true },
    ],
    architect: { kind: 'architect', at: [0.76, 0.76], size: 130, color: '#bfeee0', last: 'I never DREW this.', hp: 50, fallTime: 14, slide: 1.3, whenLeft: 2, shake: 12 },
  },
  moves: {
    whip:  { time: 0.9, swing: 95, speed: 430, radius: 17, rock: '#ccc' },
    maw:   { time: 1.7, pull: 260, reach: 520, chunks: 5, spread: 0.9, speed: 330, radius: 8 },
    field: { time: 2.2, flip: 1.3, pull: 230, push: 520, reach: 420, rings: 4 },
    beam:  { time: 1.8, slow: 0.25, every: 0.7, color: '#6f8', text: '-§0' }, // slow: share of its speed the ship keeps per s
    toll:  { time: 1.8, speed: 420, color: '#f6c', shove: 260 },
    order: { time: 1.6, lines: ['BROADSIDE!', 'PINCER! NOW!', 'RAM THEM!', '...ANYONE?', 'THAT WAS AN ORDER!'] },
    guns:  { time: 0.9, shots: 3, spread: 0.5, speed: 380, radius: 7 },
    shotColor: '#fdd', shotLife: 2.6, shove: 300, shipRadius: 12, shake: 5, sparks: 10,
  },
  queen: {
    // He thinks he has reformed her too. s after her hole opens: she looks at the player, is told to
    // attack, doesn't, and looks at him instead. The others stop to watch from orderAt on.
    holeTime: 2, eyeAt: 2.5, eyeTime: 0.6, dobbsAt: 3.2, orderAt: 7.5, blinkAt: 11, againAt: 12, neverAt: 16, turnAt: 20.5, turnTime: 2.2, whatAt: 22.5, shutAt: 25.5, goAt: 26.2,
    blinkTime: 0.5, music: 'bossQueen', hushMusic: 'silence',
    reachAt: 0.6, reachTime: 0.45, pleaAt: 6, retreatTime: 1.1, // s into the fight
    gaze: { turn: 3, blinkEvery: 4.3, blinkTime: 0.3 },        // her eye again, once the shell is off: how fast it follows, s
    at: [0.67, 0.10], scale: 1.7, tug: 13, tugRate: 5, // px the Engine is dragged about, rad/s
    firstTear: 10.5, tearSpeed: 4.5, tearOut: 9,       // s; × its size per s, and where a torn piece is gone
  },
  mulligan: { // sent by Dr. Penn. It gives the captains another go, the Original first
    at: 14.5, flyTime: 2.4, explainAt: 18.2, funeralAt: 26.4, spentAt: 75, // s into the fight; spentAt: every captain is back, and it burns out
    stage: [0.5, 0.79], radius: 28,                  // where it stops (it comes from below), px
    grows: [ // one at a time in the beam. to: when they fly off
      { style: 'original', from: 17.6, to: 24, at: [0.62, 0.60] },
      { style: 'chen',  from: 27, to: 29.5, at: [0.39, 0.61] },
      { style: 'lopez', from: 31.4, to: 34, at: [0.51, 0.55] },
    ],
    ship: 26, scatter: 150, scale: 2.4,               // px round the ship to the clock face; how far its pieces come from, and how big it starts
    dial: 44, dialFade: 0.8, sparks: 50,             // px; the clocks the rest come out of
  },
  fleet: {
    originalAt: 24, chenAt: 29.5, lopezAt: 34, fallAt: 37, allHere: 84, namesAt: [43, 49, 55, 61], // s into the fight; fallAt: they start winning
    firstFall: 4, fallGap: 5.5,                          // s after fallAt before one can go down, and between them, however hard they're hit
    waves: [{ at: 40, count: 10, over: 6 }, { at: 48, count: 40, over: 9 }, { at: 59, count: 250, over: 15 }],
    holes: [[0.06, 0.40], [0.94, 0.74], [0.05, 0.10], [0.94, 0.08], [0.06, 0.72]], holesFrom: 40, holeEvery: 4, holeScale: 0.9,
    fallTime: 6.5, focus: 0.65,                          // s for the fleet to bring one down; share of it on that one
    colors: ['#5f8', '#fd4', '#f8c', '#8af', '#6ef', '#fa3', '#c9f'], // no white: that one is the player
    accel: 3.2, maxSpeed: [190, 330], turn: 6, orbit: [80, 210], orbitSpeed: [0.3, 0.9],
    reload: [0.7, 1.7], shotSpeed: 620, maxShots: 260, sparkChance: 0.25, gunEvery: 0.11,
    chen: { color: '#f86', dash: 760, wind: 0.5, dashTime: 0.7, damage: 1 },
    lopez: { color: '#6ef', orbit: 175, orbitSpeed: 2.4 },
    original: { color: '#fa3', wing: [-46, 34], reload: 0.28 },
    watchSpeed: 230, tagTime: 2.4, tags: 60, tagFont: '13px monospace',
    eraseAt: 68, eraseSpeed: 620,
  },
  player: { // drawn over the crowd, so they can find themself in it
    fadeIn: 1.5, crowdAlpha: 0.65, width: 3.5, scale: 1.25, fill: '#000', color: '#fff', // s; the captains' alpha
    glow: 58, glowColor: '255,255,255', glowAlpha: 0.5, pulse: 0.12, pulseRate: 1.2,     // px, rgb
  },
  heart: { // the shell is off
    stripTime: 2.6, runTime: 17, hitPower: 0.006, sliver: 0.03, radius: 38, scale: 0.85, // hitPower: share of its hp a player's hit takes
    dart: { x: 250, y: 170, xRate: 1.9, yRate: 2.7 }, stopTime: 2.4,
  },
  plead: { // the ceasefire
    at: [0.5, 0.44], ring: 215, ringGap: 27, perShip: 25, // px; the captains' circle round it
    talkAt: 4.5, armAt: 12, nudgeAt: 12, slow: 0.3, flight: 1.5, shrink: 0.6, tremble: 2, // s before the last shot counts. Time slows to `slow`, or further so that it takes `flight` s to land
    letters: [13, 44], rest: [1.6, 0.4],                 // letters per s and s between lines, the first and the last
    font: '600 25px monospace', color: '#fe8', textY: 0.62, nudgeEvery: 14,
  },
  boom: {
    fire: { radius: 620, time: 3.4, color: '255,200,90' }, streaks: { count: 260, speed: [220, 1250], length: 0.07, time: 3.6, colors: ['#fff', '#fe8', '#fa4', '#f64'] },
    time: 11, blasts: 170, over: 5.5, spread: 560, size: [40, 130], shake: 20, shakes: 2.8,
    rings: [{ at: 0, speed: 900 }, { at: 0.25, speed: 620 }, { at: 0.7, speed: 420 }], ringColor: '#fe8',
    flash: 0.9, push: 330, cheerAt: 3, cheerSpeed: 210, cheerTurn: 4, flareEvery: 0.09,
  },
  recording: { reach: 34, size: 13, spin: 0.7, blink: 2.2, color: '#fe8', hintAt: 3.5, drift: 5, letters: 9, yoursAt: [1.8, 6.5], /* s after it ends */ prefix: 'RECORDING 0001',
               homeAt: 21, homeOver: 6, waysOpen: 1.5, /* s before they leave that their holes open */ endAt: 29, font: '600 24px monospace' },
  text: { font: '600 19px monospace', life: 2.2, rise: 16, color: '#fff' },
  music: { queen: 'bossQueenClaw', fleet: 'bossOriginalTurn', heart: 'bossTruthEnd', plead: 'silence', boom: 'bossQueenFree', recording: 'bossOriginalEnd' },
  names: ['Abara', 'Osei', 'Novak', 'Reyes', 'Okafor', 'Lindqvist', 'Tanaka', 'Haddad', 'Moreau', 'Singh', 'Kowalski', 'Mbeki', 'Ferreira', 'Yilmaz', 'Park', 'O\'Dell',
          'Castellanos', 'Ibsen', 'Nakamura', 'Achebe', 'Volkov', 'Tran', 'Whitlock', 'Bianchi', 'Farouk', 'Sato', 'Larsen', 'Mensah', 'Petrov', 'Quispe', 'Hale', 'Dubois'],
  prefixes: { dobbs: 'ENSIGN DOBBS', original: 'THE ORIGINAL', chen: 'CAPTAIN CHEN', lopez: 'CAPTAIN LOPEZ', fake: 'YOU?' },
  lines: {
    toy:      ['You thought you were winning. I was PLAYING.', 'I have done this for eons. Everything you kill, I can reform.',
               'It is time to end you now. Another will come. The cycle will continue.'],
    reform:   'Say hello to everyone you ever killed.',
    count:    'Captain... that\'s everybody. That\'s EVERYBODY.',
    again:    'Again. See?',
    unkilled: 'That should have killed you! Why didn\'t that kill you? Never mind! DON\'T ASK!',
    hole:     'There\'s a hole opening! The last time one of those opened it had TEETH!',
    her:      'And the QUEEN. The hungriest thing I ever wrote.',
    attack:   'Your Majesty. Kill the captain.',
    again2:   '...I said KILL the captain.',
    never:    'Captain... we never KILLED the Queen. That\'s not one of his. That\'s HER.',
    what:     '...what are you looking at?',
    grab:     'She\'s got HIM! She\'s got HIM, Captain!',
    order:    'Your Majesty, this is the captain. Let go. That\'s an order.',
    ignored:  'That wasn\'t you. She KNOWS that wasn\'t you!',
    sent:     'Captain! Dr. Penn\'s sent something out! It\'s a MULLIGAN! It\'s one of OURS!',
    explain:  'He can only make copies. That thing gives people ANOTHER GO!',
    covering: 'Covering you, Captain.',
    funeral:  'That\'s HIM! That\'s the ORIGINAL! We had a FUNERAL!',
    chen:     'Head down. Straight at it.',
    lopez:    'I\'ll go round.',
    names:    ['That\'s Chen. That\'s LOPEZ. Captain, it\'s bringing EVERYONE back!', 'Abara! Osei! Novak! Reyes!', 'Okafor, Lindqvist, Tanaka, Haddad, Moreau...',
               'SinghKowalskiMbekiFerreira- slow DOWN!', 'I can\'t read them all! There\'s HUNDREDS of them!', 'HELLO, CAPTAINS! HELLO! HELLO!'],
    erase:    'You are ERASED. You are ALL erased!',
    unwritten: '...I did not write this.',
    wedid:    'No. We did.',
    bow:      'That\'s the ARCHITECT! He\'s brought the front half!',
    strip:    'The shell\'s OFF! Everyone! EVERYONE! THE HEART!',
    heart:    'STOP. Do you know how LONG I have been-',
    waiting:  '...they\'ve all stopped. Captain, I think they\'re waiting for you.',
    nudge:    'Whenever you\'re ready, Captain.',
    plead:    ['Wait.', 'I can write you a better ending.', 'You could be an admiral.', 'You could be HAPPY.', 'I can bring them back. All of them. You liked them.', 'I can take out the asteroids. You HATE the asteroids.', 'Please. I only ever wanted to see how it ends.'],
    cut:      'Wait. Wait, I haven\'t finished the sen',
    cheer:    'YOU GOT HIM! THEY\'RE CHEERING! THEY\'RE ALL... I\'m not crying, YOU\'RE crying!',
    blinking: 'Captain? There\'s something still out there. It\'s small. It\'s... blinking.',
    yours:    ['...Captain? That\'s your voice.', 'That\'s the first one. That\'s YOU. Before any of this.'],
    home:     'Take it home, Captain.',
  },
};
