// Synthesised sound effects via the Web Audio API.
// AudioContext is created lazily on first use (satisfies browser autoplay policy).
// All sounds are procedural — no audio files required.

let _ctx = null;
let _noiseBuffer = null;

function ac() {
  if (!_ctx) _ctx = new AudioContext();
  if (_ctx.state === 'suspended') _ctx.resume();
  return _ctx;
}

// 3-second white-noise buffer, generated once and shared by all noise sources.
function noise() {
  const c = ac();
  if (_noiseBuffer) return _noiseBuffer;
  const len = c.sampleRate * 3;
  _noiseBuffer = c.createBuffer(1, len, c.sampleRate);
  const d = _noiseBuffer.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return _noiseBuffer;
}

// Oscillator with an exponential frequency sweep and gain decay.
function sweep(type, freqA, freqB, dur, vol) {
  const c = ac();
  const o = c.createOscillator();
  const g = c.createGain();
  o.connect(g);
  g.connect(c.destination);
  const t = c.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(freqA, t);
  o.frequency.exponentialRampToValueAtTime(freqB, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.start(t);
  o.stop(t + dur);
}

// Band-passed noise burst with gain decay.
function noiseBurst(freq, q, dur, vol) {
  const c = ac();
  const src = c.createBufferSource();
  src.buffer = noise();
  const filt = c.createBiquadFilter();
  filt.type = 'bandpass';
  filt.frequency.value = freq;
  filt.Q.value = q;
  const gain = c.createGain();
  const t = c.currentTime;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filt);
  filt.connect(gain);
  gain.connect(c.destination);
  src.start(t);
  src.stop(t + dur);
}

// ── Gameplay sounds ───────────────────────────────────────────────────────────

export function playFire(pitch = 1) {
  // Sharp attack transient — brief triangle zap at the front.
  sweep('triangle', 2800 * pitch, 1000 * pitch, 0.03, 0.18);
  // Laser body — clean sine sweep staying in the bright mid range.
  sweep('sine', 1400 * pitch, 200 * pitch, 0.10, 0.25);
}

export function playOverheat() {
  // The cannon cuts out: a falling buzz under a long hiss of steam.
  sweep('sawtooth', 340, 60, 0.35, 0.16);
  noiseBurst(3200, 0.7, 0.9, 0.3);
}

export function playDryFire() {
  // A trigger pulled on an overheated cannon: a dull click.
  noiseBurst(1500, 3, 0.04, 0.3);
}

export function playCooled() {
  // Weapons back online: a quick rising blip.
  sweep('triangle', 440, 990, 0.12, 0.2);
}

// Rock breaks, by bangSize. Layers:
//   body   band-passed noise: [Hz, Q, s, vol]
//   thump  a falling sine (plus a quieter triangle an octave up, so it carries on small
//          speakers): [from Hz, to Hz, s, vol]
//   rumble low-passed noise tail: [cutoff Hz, s, vol]
//   crack  bright transient at the front: [Hz, s, vol]
//   grit   gravel ticks scattered over the tail: [count, s]
const BANG_CFG = {
  massive: { body: [45, 0.6, 1.3, 1.2],   thump: [95, 24, 1.0, 0.8],   rumble: [150, 1.8, 0.8],  crack: [1100, 0.09, 0.35], grit: [14, 0.9] },
  large:   { body: [70, 0.7, 0.9, 1.0],   thump: [120, 30, 0.75, 0.65], rumble: [220, 1.2, 0.6], crack: [1400, 0.07, 0.3],  grit: [9, 0.6] },
  medium:  { body: [180, 0.8, 0.55, 0.85], thump: [200, 60, 0.35, 0.4], rumble: [420, 0.6, 0.35], crack: [2000, 0.05, 0.25], grit: [5, 0.35] },
  small:   { body: [300, 0.9, 0.3, 0.7],   thump: [180, 65, 0.2, 0.32],  rumble: [550, 0.35, 0.25], crack: [1600, 0.04, 0.16], grit: [3, 0.22] },
};
const BANG_PITCH_JITTER = 0.08; // ± so a run of breaks doesn't sound like one sample

// Bangs share a compressor so a dozen rocks breaking at once thicken rather than clip.
let _bangBus = null;
function bangBus() {
  const c = ac();
  if (_bangBus) return _bangBus;
  _bangBus = c.createDynamicsCompressor();
  _bangBus.threshold.value = -12;
  _bangBus.knee.value = 8;
  _bangBus.ratio.value = 5;
  _bangBus.attack.value = 0.003;
  _bangBus.release.value = 0.25;
  _bangBus.connect(c.destination);
  return _bangBus;
}

// `size` is an asteroid's bangSize; unknown sizes fall back to 'small' so a
// missing entry can never throw inside the game loop (which would freeze the game).
export function playBang(size) {
  const cfg = BANG_CFG[size] ?? BANG_CFG.small;
  const c = ac();
  const out = bangBus();
  const t = c.currentTime;
  const p = 1 + (Math.random() * 2 - 1) * BANG_PITCH_JITTER;

  const [bf, bq, bd, bv] = cfg.body;
  filteredNoise('bandpass', bf * p, bq, t, bd, bv, out);

  const [tf, tt, td, tv] = cfg.thump;
  tone('sine', tf * p, tt * p, t, td, tv, out);
  tone('triangle', tf * 2 * p, tt * 2 * p, t, td * 0.7, tv * 0.35, out);

  const [rf, rd, rv] = cfg.rumble;
  filteredNoise('lowpass', rf * p, 0.7, t, rd, rv, out);

  const [cf, cd, cv] = cfg.crack;
  filteredNoise('bandpass', cf * p, 1.2, t, cd, cv, out);

  const [count, span] = cfg.grit;
  for (let i = 0; i < count; i++) {
    const k = Math.random();
    const at = t + 0.02 + k * span;
    filteredNoise('bandpass', 500 + Math.random() * 2200, 2, at, 0.02 + Math.random() * 0.04,
      (0.08 + Math.random() * 0.12) * (1 - 0.7 * k), out);
  }
}

// Filtered noise burst at audio time `at`, into `out`.
function filteredNoise(type, freq, q, at, dur, vol, out) {
  const c = ac();
  const src = c.createBufferSource();
  src.buffer = noise();
  const filt = c.createBiquadFilter();
  filt.type = type;
  filt.frequency.value = freq;
  filt.Q.value = q;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, c.currentTime);
  gain.gain.setValueAtTime(vol, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
  src.connect(filt);
  filt.connect(gain);
  gain.connect(out);
  src.start(at, Math.random() * Math.max(0, 2.9 - dur)); // random offset into the 3 s buffer: no two bursts alike
  src.stop(at + dur);
}

// Oscillator sweep at audio time `at`, into `out`.
function tone(type, freqA, freqB, at, dur, vol, out) {
  const c = ac();
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freqA, at);
  o.frequency.exponentialRampToValueAtTime(freqB, at + dur);
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  o.connect(g);
  g.connect(out);
  o.start(at);
  o.stop(at + dur);
}

export function playEnemyExplosion(scale = 1) {
  // A smaller cousin of the ship's death explosion: noise blast + falling rumble.
  // `scale` (≈0.7 standard enemy … 3 boss) makes it longer, louder and deeper.
  const s = Math.max(0.5, Math.min(3, scale));
  noiseBurst(260 / Math.sqrt(s), 0.45, 0.45 + 0.3 * s, Math.min(1.8, 0.7 + 0.35 * s));
  sweep('sawtooth', 120 / Math.sqrt(s), 28, 0.35 + 0.25 * s, Math.min(0.5, 0.2 + 0.1 * s));
  noiseBurst(1800, 1.2, 0.08, 0.35); // crack on impact
}

export function playExplosion() {
  // Wide noise burst + descending rumble for final ship death.
  noiseBurst(200, 0.3, 1.5, 2.0);
  sweep('sawtooth', 80, 20, 1.2, 0.5);
}

export function playWarpOut() {
  // Descending sweep + narrow noise for warp/wormhole exit.
  sweep('sine', 600, 60, 0.5, 0.45);
  noiseBurst(300, 2.0, 0.4, 0.3);
}

export function playWarpIn() {
  // Ascending sweep + narrow noise for warp/wormhole entry.
  sweep('sine', 60, 600, 0.5, 0.45);
  noiseBurst(300, 2.0, 0.4, 0.3);
}

export function playRiftOpen() {
  // A tear in space: a low falling groan under a thin, high hiss.
  sweep('sawtooth', 180, 45, 1.3, 0.12);
  sweep('sine', 900, 1400, 1.0, 0.06);
  noiseBurst(2400, 6.0, 1.1, 0.12);
}

export function playCoinCollect(pitch = 1) {
  // Three-note ascending chime: 660 → 880 → 1100 Hz, times `pitch` (it climbs as pickups chain).
  const c = ac();
  [660, 880, 1100].forEach((freq, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.connect(g);
    g.connect(c.destination);
    o.type = 'sine';
    o.frequency.value = freq * pitch;
    const onset = c.currentTime + i * 0.04;
    g.gain.setValueAtTime(0, onset);
    g.gain.linearRampToValueAtTime(0.18, onset + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, onset + 0.1);
    o.start(onset);
    o.stop(onset + 0.1);
  });
}

export function playHit() {
  // Short metallic clank — bandpass noise tick + brief pitch drop.
  noiseBurst(950, 4.5, 0.09, 0.38);
  sweep('triangle', 550, 260, 0.07, 0.1);
}

export function playCoinDestroy() {
  sweep('square', 400, 200, 0.06, 0.15);
}

export function playEnemyFire() {
  // Low growling pulse — descending sawtooth snarl + sub-bass thud.
  sweep('sawtooth', 180, 55, 0.18, 0.35);
  noiseBurst(90, 1.2, 0.14, 0.28);
}

export function playCargoDestroy() {
  // Woody thunk: mid-frequency noise burst + short descending thud.
  noiseBurst(220, 3.5, 0.28, 0.85);
  sweep('triangle', 280, 90, 0.22, 0.45);
}

export function playMissileLaunch() {
  // Rising woosh — missile leaving the tube.
  sweep('sine', 300, 1100, 0.14, 0.28);
  noiseBurst(700, 4.5, 0.08, 0.14);
}

export function playMissileExplode() {
  // Sharp crack — missile detonating or self-destructing.
  sweep('triangle', 900, 180, 0.22, 0.22);
  noiseBurst(450, 2.2, 0.18, 0.18);
}

export function playBomberDestroy() {
  // Deep booming explosion — much larger than an asteroid.
  noiseBurst(75, 0.5, 1.4, 2.0);
  sweep('sawtooth', 140, 22, 1.1, 0.7);
  sweep('square',   220, 55, 0.55, 0.35);
}

export function playStealthDestroy() {
  // Cloaking device failing: electric static burst + descending power-down sweep.
  noiseBurst(620, 1.4, 0.42, 0.80);
  sweep('sawtooth', 460, 70, 0.38, 0.38);
}

export function playStealthFire() {
  // Silenced energy pulse — quiet high-pitch sine with a brief hiss.
  sweep('sine', 860, 180, 0.16, 0.20);
  noiseBurst(480, 3.5, 0.10, 0.14);
}

export function playDoppelFire() {
  // Your own laser, a fifth lower and thinner: recognisable, but not quite you.
  sweep('triangle', 1870, 670, 0.03, 0.12);
  sweep('sine', 930, 130, 0.10, 0.18);
}

export function playDoppelLearn() {
  // The copy wakes up: a rising two-step chirp over a soft static burst.
  sweep('square', 330, 660, 0.12, 0.14);
  sweep('square', 660, 1320, 0.16, 0.10);
  noiseBurst(1200, 2.0, 0.20, 0.18);
}

export function playBossPhase() {
  // A boss shifts gear: a low two-note alarm horn over a rumble.
  sweep('sawtooth', 110, 98, 0.35, 0.22);
  sweep('sawtooth', 147, 131, 0.45, 0.18);
  noiseBurst(90, 0.6, 0.6, 0.5);
}

export function playBugle(order) {
  // Admiral Maxim's orders: a short brassy call, a different one for each order. In C
  // minor like his march; the forged order is in C major, like Vex's version of it.
  const calls = {
    broadside: [392, 392, 523],
    pincer:    [523, 392, 523],
    ram:       [392, 523, 622, 784],
    forged:    [523, 659, 784, 1047],
  };
  const c = ac();
  (calls[order] ?? calls.broadside).forEach((f, i, all) => {
    const t   = c.currentTime + i * 0.12;
    const dur = i === all.length - 1 ? 0.34 : 0.13;
    for (const [type, freq, vol] of [['sawtooth', f, 0.09], ['square', f / 2, 0.05]]) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.connect(g);
      g.connect(c.destination);
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.start(t);
      o.stop(t + dur);
    }
  });
}

export function playWhipCrack() {
  // The Wrangler's whip: a whoosh rising into a sharp crack.
  sweep('sine', 300, 1400, 0.10, 0.12);
  noiseBurst(4200, 2.5, 0.06, 0.9);
  noiseBurst(2400, 1.2, 0.12, 0.35);
}

export function playRockVent() {
  // Rocks vented from a hold: a hollow thump and a gravelly hiss.
  sweep('triangle', 140, 50, 0.25, 0.35);
  noiseBurst(900, 0.7, 0.35, 0.4);
}

export function playLasso() {
  // Tethers lock on: a falling twang.
  sweep('sawtooth', 520, 260, 0.25, 0.12);
  sweep('sine', 780, 390, 0.30, 0.10);
}

export function playTetherSnap() {
  // A tether parts: a bright snap and a falling twang.
  noiseBurst(3000, 2.0, 0.05, 0.5);
  sweep('sawtooth', 700, 180, 0.18, 0.12);
}

export function playGravityPull() {
  // The Tug's field draws in: a deep sine falling away under a soft inward hiss.
  sweep('sine', 90, 38, 0.9, 0.3);
  sweep('triangle', 180, 76, 0.7, 0.08);
  noiseBurst(300, 0.6, 0.8, 0.18);
}

export function playGravityWarn(push = false) {
  // The Tug's tell before its field flips: three quick ticks, rising before a PUSH,
  // falling before a PULL.
  const c = ac();
  const t = c.currentTime;
  for (let i = 0; i < 3; i++) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.value = push ? 330 * Math.pow(1.26, i) : 520 / Math.pow(1.26, i);
    g.gain.setValueAtTime(0.0001, t + i * 0.2);
    g.gain.exponentialRampToValueAtTime(0.12, t + i * 0.2 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.2 + 0.12);
    o.connect(g);
    g.connect(c.destination);
    o.start(t + i * 0.2);
    o.stop(t + i * 0.2 + 0.14);
  }
}

export function playGravityPush() {
  // The Tug's field throws out: a rising whoomp and a gust.
  sweep('sine', 40, 120, 0.35, 0.4);
  sweep('sawtooth', 60, 150, 0.25, 0.08);
  noiseBurst(700, 0.8, 0.4, 0.4);
}

export function playImplode() {
  // A gravity field collapses: a long falling roar into a dull thud.
  sweep('sawtooth', 220, 30, 1.1, 0.18);
  sweep('sine', 120, 25, 1.3, 0.35);
  noiseBurst(500, 0.7, 1.0, 0.5);
}

export function playBeamCharge() {
  // The Officer's takeover dish spins up: a rising whine.
  sweep('triangle', 300, 1200, 1.0, 0.08);
  sweep('sine', 150, 600, 1.0, 0.06);
}

export function playBeamLock() {
  // The takeover beam locks on: a low clamp and a falling buzz.
  sweep('square', 220, 110, 0.25, 0.14);
  sweep('sawtooth', 660, 330, 0.4, 0.07);
}

// ── Energized walls and the Inquisitor ────────────────────────────────────────

export function playWallsUp() {
  // Heavy doors slam and the current catches.
  sweep('triangle', 120, 38, 0.6, 0.45);
  noiseBurst(300, 0.7, 0.5, 0.5);
  sweep('sawtooth', 90, 720, 0.5, 0.08);
}

export function playWallsDown() {
  // The current dies as the stone gives way.
  sweep('sawtooth', 720, 50, 0.7, 0.10);
  noiseBurst(180, 0.6, 1.1, 0.6);
}

export function playWallZap() {
  // The ship thrown off a wall.
  sweep('sawtooth', 900, 120, 0.16, 0.14);
  noiseBurst(3200, 1.5, 0.12, 0.35);
}

export function playRicochet() {
  // A shot banking off a wall: a small rising ping.
  sweep('triangle', 900, 2100, 0.07, 0.09);
}

export function playDoorsClose(duration = 2) {
  // Stone grinding shut, all the way to the slam.
  noiseBurst(140, 0.8, duration, 0.5);
  sweep('sawtooth', 40, 75, duration, 0.10);
}

export function playHymnNote(semitones = 0) {
  // One organ pipe: a root and its octave.
  const f = 220 * Math.pow(2, semitones / 12);
  sweep('triangle', f, f, 0.55, 0.16);
  sweep('sine', f * 2, f * 2, 0.45, 0.07);
}

export function playStoneKnock() {
  // Rock on carved stone: a dull crack.
  sweep('triangle', 260, 70, 0.12, 0.35);
  noiseBurst(1400, 1.2, 0.09, 0.45);
}

export function playScreech() {
  // A gargoyle about to dive: a rasping cry, falling.
  sweep('sawtooth', 1250, 520, 0.32, 0.09);
  sweep('square', 1310, 480, 0.28, 0.04);
  noiseBurst(2200, 2, 0.2, 0.12);
}

export function playBell(pitch = 131) {
  // The great bell, struck: its partials ring on.
  for (const [k, v, d] of [[1, 0.30, 3.2], [2, 0.18, 2.6], [2.4, 0.14, 2.2], [3, 0.10, 1.6], [4, 0.08, 1.2]]) sweep('sine', pitch * k, pitch * k, d, v);
  noiseBurst(2600, 2, 0.08, 0.4);
}

export function playSermon() {
  // She draws breath: a swelling open fifth.
  sweep('triangle', 147, 165, 0.7, 0.12);
  sweep('triangle', 220, 247, 0.7, 0.10);
}

export function playEyeOpen() {
  // The Queen's eye rolls up into a hole: a wet, wavering rise.
  sweep('sine', 140, 330, 0.35, 0.16);
  sweep('triangle', 147, 312, 0.4, 0.10);
  noiseBurst(700, 3, 0.18, 0.12);
}

export function playWince() {
  // The Queen's eye, hurt: a short wet squeal, falling.
  const k = 0.9 + Math.random() * 0.2;
  sweep('sawtooth', 780 * k, 420 * k, 0.16, 0.07);
  sweep('sine', 1100 * k, 500 * k, 0.18, 0.10);
}

export function playOrder() {
  // The transmitter keys up: two clipped radio beeps in a burst of static.
  sweep('square', 620, 620, 0.07, 0.07);
  sweep('square', 465, 465, 0.16, 0.06);
  noiseBurst(1800, 1.5, 0.3, 0.16);
}

export function playChildFree() {
  // One of the brood, freed: a small rising trill.
  sweep('sine', 520, 1040, 0.16, 0.12);
  sweep('triangle', 780, 1560, 0.24, 0.08);
}

export function playLastLight() {
  // The Original lets go: a soft fifth that sinks and thins out.
  sweep('sine', 440, 220, 2.6, 0.12);
  sweep('sine', 660, 330, 3.2, 0.06);
}

export function playBroodCall() {
  // THE NURSERY: a tear, and small voices coming through it, one over another.
  sweep('sine', 180, 520, 0.3, 0.14);
  sweep('triangle', 660, 990, 0.18, 0.09);
  sweep('triangle', 880, 1480, 0.28, 0.07);
  noiseBurst(2600, 4, 0.2, 0.08);
}

export function playBroodHome() {
  // ... and going home again.
  sweep('triangle', 990, 660, 0.2, 0.06);
  sweep('sine', 520, 200, 0.3, 0.08);
}

export function playOrganOpen() {
  // Every stop pulled out at once.
  for (const f of [110, 131, 165, 220]) sweep('sawtooth', f, f, 1.2, 0.06);
}

export function playPulpitShield(up = true) {
  if (up) sweep('sine', 400, 1200, 0.25, 0.18);
  else { sweep('sine', 1600, 200, 0.45, 0.22); noiseBurst(3600, 3, 0.3, 0.2); }
}

export function playKaching() {
  // The Officer spends from its vault: a cash-register bell over a drawer clunk.
  const c = ac();
  const t = c.currentTime;
  for (const [f, at] of [[1568, 0.06], [2093, 0.11]]) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(0.12, t + at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.5);
    o.connect(g);
    g.connect(c.destination);
    o.start(t + at);
    o.stop(t + at + 0.55);
  }
  noiseBurst(600, 1.0, 0.08, 0.3);
}

export function playCoinDrain() {
  // A coin pulled out of the bank: a short falling blip (the collect chime, reversed).
  sweep('sine', 1400, 700, 0.08, 0.07);
}

export function playDebtStamp() {
  // The beam goes into collections: a rubber-stamp thunk, then a low two-tone
  // "denied" buzz falling a tritone.
  noiseBurst(250, 1.2, 0.07, 0.7);
  sweep('sine', 120, 45, 0.15, 0.4);
  const c = ac();
  const t = c.currentTime;
  for (const [f, at] of [[196, 0.12], [139, 0.32]]) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'square';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(0.07, t + at + 0.02);
    g.gain.setValueAtTime(0.07, t + at + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.2);
    o.connect(g);
    g.connect(c.destination);
    o.start(t + at);
    o.stop(t + at + 0.22);
  }
}

export function playDebtTick() {
  // A § of debt booked: a short low buzz, the coin-drain blip's sour twin.
  sweep('square', 180, 120, 0.09, 0.05);
}

export function playChomp() {
  // The Hollow's jaws slam shut on a rock: a heavy metal clamp and a rocky crunch.
  sweep('square', 160, 55, 0.18, 0.22);
  noiseBurst(350, 0.9, 0.22, 0.6);
  noiseBurst(2200, 2.0, 0.05, 0.25);
}

export function playGrind(dur = 2.5) {
  // A rock ground down inside the Hollow: dense gravelly ticks over a labouring motor.
  const c = ac();
  const t = c.currentTime;
  for (let at = 0; at < dur; at += 0.03 + Math.random() * 0.05) {
    noiseBurstAt(t + at, 400 + Math.random() * 900, 1.5, 0.04, 0.10 + Math.random() * 0.08);
  }
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(48, t);
  o.frequency.linearRampToValueAtTime(40, t + dur);
  g.gain.setValueAtTime(0.001, t);
  g.gain.exponentialRampToValueAtTime(0.09, t + 0.15);
  g.gain.setValueAtTime(0.09, t + dur - 0.2);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export function playBelch() {
  // The jammed Hollow belching a rock: a gravelly low burp and a crackle of sparks.
  sweep('sawtooth', 110, 45, 0.35, 0.2);
  noiseBurst(300, 0.8, 0.3, 0.45);
  noiseBurst(4200, 3.0, 0.12, 0.2);
}

export function playGutBurst() {
  // A purple rock bursting inside the Hollow: a muffled boom, then a glassy spray.
  sweep('sine', 120, 35, 0.6, 0.5);
  noiseBurst(180, 0.7, 0.5, 0.9);
  sweep('triangle', 1800, 600, 0.3, 0.12);
  noiseBurst(3500, 3.0, 0.25, 0.3);
}

export function playGulp() {
  // A small rock sucked into the maw: a short downward slurp.
  sweep('sine', 520, 130, 0.12, 0.18);
}

export function playShieldHit() {
  // Resonant energy deflection — glassy high-pitched ping with a brief shimmer.
  sweep('sine', 1900, 700, 0.22, 0.28);
  sweep('sine', 2800, 1400, 0.10, 0.12);
}

export function playShieldPop() {
  // A bubble bursting: a bright upward glassy blip, then a fine spray of hiss.
  sweep('sine', 1200, 3200, 0.07, 0.30);
  sweep('triangle', 2400, 900, 0.14, 0.14);
  noiseBurst(4000, 4.0, 0.12, 0.16);
}

export function playShieldBounce() {
  // The ship boinging off a bubble: a soft rubbery dip and recovery.
  sweep('sine', 420, 160, 0.10, 0.30);
  sweep('sine', 160, 520, 0.16, 0.18);
}

export function playDroneDestroy() {
  // Electronic pop: sharp high-freq zap + narrow noise crackle.
  sweep('square', 1400, 280, 0.18, 0.35);
  noiseBurst(900, 3.0, 0.14, 0.28);
}

export function playCivilianWarp() {
  // Higher-pitched distress warp — shorter and softer than the player warp.
  sweep('sine', 1100, 160, 0.32, 0.22);
  noiseBurst(600, 2.8, 0.22, 0.14);
}

export function playCivilianDestroy() {
  // Small explosion + descending distress tone.
  noiseBurst(420, 1.3, 0.40, 0.55);
  sweep('triangle', 280, 70, 0.32, 0.28);
}

export function playCivilianAttach() {
  // Two ascending tones — positive lock-on / docking chime.
  const c = ac();
  [660, 1100].forEach((freq, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.connect(g);
    g.connect(c.destination);
    o.type = 'sine';
    o.frequency.value = freq;
    const onset = c.currentTime + i * 0.08;
    g.gain.setValueAtTime(0, onset);
    g.gain.linearRampToValueAtTime(0.22, onset + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, onset + 0.14);
    o.start(onset);
    o.stop(onset + 0.14);
  });
}

// Salvage beam hum: looping while the beam is locked on. Two detuned saws
// through a lowpass, with a fast tremolo for a crackling-energy feel.
// setSalvageHumProgress(0..1) raises the pitch as the cut nears completion.
let _hum = null;
const HUM_BASE_FREQ = 90;
const HUM_PITCH_RISE = 1.0; // octaves gained from 0 to full progress

export function startSalvageHum() {
  if (_hum) return;
  const c = ac();
  const t = c.currentTime;
  const oscA = c.createOscillator();
  const oscB = c.createOscillator();
  oscA.type = 'sawtooth';
  oscB.type = 'sawtooth';
  oscA.frequency.value = HUM_BASE_FREQ;
  oscB.frequency.value = HUM_BASE_FREQ;
  oscB.detune.value = 14;
  const filt = c.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = 700;
  filt.Q.value = 4;
  const trem = c.createGain();
  trem.gain.value = 0.7;
  const lfo = c.createOscillator();
  const lfoDepth = c.createGain();
  lfo.frequency.value = 16;
  lfoDepth.gain.value = 0.3;
  lfo.connect(lfoDepth);
  lfoDepth.connect(trem.gain);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.07, t + 0.08);
  oscA.connect(filt);
  oscB.connect(filt);
  filt.connect(trem);
  trem.connect(gain);
  gain.connect(c.destination);
  oscA.start(t);
  oscB.start(t);
  lfo.start(t);
  _hum = { oscs: [oscA, oscB, lfo], tuned: [oscA, oscB], filt, gain };
}

export function setSalvageHumProgress(p) {
  if (!_hum) return;
  const t = ac().currentTime;
  const freq = HUM_BASE_FREQ * Math.pow(2, HUM_PITCH_RISE * Math.min(1, p));
  for (const o of _hum.tuned) o.frequency.setTargetAtTime(freq, t, 0.05);
  _hum.filt.frequency.setTargetAtTime(700 + 900 * p, t, 0.05);
}

export function stopSalvageHum() {
  if (!_hum) return;
  const { oscs, gain } = _hum;
  const t = ac().currentTime;
  gain.gain.setValueAtTime(gain.gain.value, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  for (const o of oscs) o.stop(t + 0.1);
  _hum = null;
}

export function playSalvageComplete() {
  // Metallic clunk, then a three-note rising chime: wreck stripped.
  noiseBurst(500, 3, 0.1, 0.25);
  const c = ac();
  [523, 784, 1047].forEach((freq, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.connect(g);
    g.connect(c.destination);
    o.type = 'triangle';
    o.frequency.value = freq;
    const onset = c.currentTime + 0.06 + i * 0.07;
    g.gain.setValueAtTime(0, onset);
    g.gain.linearRampToValueAtTime(0.2, onset + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, onset + 0.18);
    o.start(onset);
    o.stop(onset + 0.18);
  });
}

export function playBeaconPing(progress) {
  // Short sonar blip; pitch climbs as the hail bar fills.
  const f = 880 * Math.pow(2, progress);
  sweep('sine', f, f * 0.98, 0.07, 0.12);
}

export function playBeaconSpring() {
  // Glitchy trap sting: a stuttering square drop over a noise crackle.
  const c = ac();
  [0, 0.07, 0.14].forEach((delay, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.connect(g);
    g.connect(c.destination);
    o.type = 'square';
    const onset = c.currentTime + delay;
    o.frequency.setValueAtTime(700 - i * 180, onset);
    o.frequency.exponentialRampToValueAtTime(90, onset + 0.18);
    g.gain.setValueAtTime(0.14, onset);
    g.gain.exponentialRampToValueAtTime(0.001, onset + 0.18);
    o.start(onset);
    o.stop(onset + 0.18);
  });
  noiseBurst(1800, 1.5, 0.35, 0.18);
}

export function playBeaconJackpot() {
  // Bright five-note arpeggio: the ambush is cleared and the jackpot pays out.
  const c = ac();
  [523, 659, 784, 1047, 1319].forEach((freq, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.connect(g);
    g.connect(c.destination);
    o.type = 'triangle';
    o.frequency.value = freq;
    const onset = c.currentTime + i * 0.06;
    g.gain.setValueAtTime(0, onset);
    g.gain.linearRampToValueAtTime(0.2, onset + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, onset + 0.22);
    o.start(onset);
    o.stop(onset + 0.22);
  });
}

// ── Menu sounds ───────────────────────────────────────────────────────────────

export function playMenuNav() {
  sweep('square', 440, 330, 0.07, 0.12);
}

export function playMenuDeny() {
  // Two low descending buzzes: can't afford it.
  const c = ac();
  [220, 165].forEach((freq, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.connect(g);
    g.connect(c.destination);
    o.type = 'sawtooth';
    o.frequency.value = freq;
    const onset = c.currentTime + i * 0.1;
    g.gain.setValueAtTime(0.14, onset);
    g.gain.exponentialRampToValueAtTime(0.001, onset + 0.09);
    o.start(onset);
    o.stop(onset + 0.09);
  });
}

export function playMenuSelect() {
  // Two-tone confirmation: 440 Hz then 660 Hz.
  const c = ac();
  [440, 660].forEach((freq, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.connect(g);
    g.connect(c.destination);
    o.type = 'square';
    o.frequency.value = freq;
    const onset = c.currentTime + i * 0.07;
    g.gain.setValueAtTime(0.18, onset);
    g.gain.exponentialRampToValueAtTime(0.001, onset + 0.07);
    o.start(onset);
    o.stop(onset + 0.07);
  });
}

export function playDoorOpen() {
  // Station cargo door: a pneumatic hiss falling in pitch as the panels part, then a low clunk.
  const c = ac();
  const t = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noise();
  const filt = c.createBiquadFilter();
  filt.type = 'bandpass';
  filt.Q.value = 1.5;
  filt.frequency.setValueAtTime(1800, t);
  filt.frequency.exponentialRampToValueAtTime(350, t + 0.55);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.exponentialRampToValueAtTime(0.22, t + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
  src.connect(filt);
  filt.connect(gain);
  gain.connect(c.destination);
  src.start(t);
  src.stop(t + 0.55);
  const o = c.createOscillator();
  const g = c.createGain();
  o.connect(g);
  g.connect(c.destination);
  o.type = 'triangle';
  o.frequency.setValueAtTime(110, t + 0.55);
  o.frequency.exponentialRampToValueAtTime(55, t + 0.7);
  g.gain.setValueAtTime(0.001, t);
  g.gain.setValueAtTime(0.3, t + 0.55);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
  o.start(t + 0.55);
  o.stop(t + 0.72);
}

export function playDoorBuzz(pattern, rise, hold, fade) {
  // Station door powering on: a halogen ballast buzz (mains hum plus its harmonics) that
  // cuts in and out with the flicker `pattern` ([seconds, level] steps), each cut-in with
  // a tick of arcing noise, then holds while the door glows and fades out with the glow.
  const c = ac();
  const t = c.currentTime;
  const end = t + pattern.reduce((s, [d]) => s + d, 0) + rise + hold + fade;

  const gate = c.createGain();       // the envelope the flicker drives
  const filt = c.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = 2200;
  filt.Q.value = 2;
  gate.connect(filt);
  filt.connect(c.destination);
  for (const [freq, type, vol] of [[120, 'sawtooth', 0.5], [240, 'square', 0.18], [361, 'sawtooth', 0.12]]) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = vol;
    o.connect(g);
    g.connect(gate);
    o.start(t);
    o.stop(end + 0.02);
  }

  const peak = 0.09;
  let at = t;
  gate.gain.setValueAtTime(0, t);
  for (const [d, level] of pattern) {
    gate.gain.setValueAtTime(peak * level * 0.8, at);
    if (level > 0) {
      const src = c.createBufferSource();
      src.buffer = noise();
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 3500;
      bp.Q.value = 0.8;
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.12 * level, at);
      ng.gain.exponentialRampToValueAtTime(0.001, at + 0.03);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(c.destination);
      src.start(at, Math.random() * 2);
      src.stop(at + 0.035);
    }
    at += d;
  }
  gate.gain.linearRampToValueAtTime(peak, at + rise);
  gate.gain.setValueAtTime(peak, at + rise + hold);
  gate.gain.exponentialRampToValueAtTime(0.0005, end);
}

export function playBayRumble(dur) {
  // The station's upgrade bay grinding open: a sub-bass drone with a slow, uneven wobble
  // under low-passed grinding noise, swelling in and dying out over `dur` s, then a
  // heavy clunk as the halves hit their stops.
  const c = ac();
  const t = c.currentTime;
  const out = c.createGain();
  out.gain.setValueAtTime(0.001, t);
  out.gain.exponentialRampToValueAtTime(1, t + 0.4);
  out.gain.setValueAtTime(1, t + dur * 0.7);
  out.gain.exponentialRampToValueAtTime(0.001, t + dur);
  out.connect(c.destination);

  // Drone: two detuned low oscillators, wobbled by a slow LFO on the frequency.
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  lfo.frequency.value = 5.5;
  lfoGain.gain.value = 4;
  lfo.connect(lfoGain);
  for (const [freq, type, vol] of [[41, 'sawtooth', 0.22], [43.5, 'triangle', 0.3]]) {
    const o = c.createOscillator();
    const lp = c.createBiquadFilter();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    lfoGain.connect(o.frequency);
    lp.type = 'lowpass';
    lp.frequency.value = 180;
    g.gain.value = vol;
    o.connect(lp);
    lp.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  lfo.start(t);
  lfo.stop(t + dur + 0.05);

  // Grind: low-passed noise with a stuttering amplitude.
  const src = c.createBufferSource();
  src.buffer = noise();
  src.loop = true;
  const nf = c.createBiquadFilter();
  nf.type = 'lowpass';
  nf.frequency.value = 260;
  const ng = c.createGain();
  ng.gain.value = 0.35;
  const stutter = c.createOscillator();
  const stutterGain = c.createGain();
  stutter.frequency.value = 9;
  stutterGain.gain.value = 0.15;
  stutter.connect(stutterGain);
  stutterGain.connect(ng.gain);
  src.connect(nf);
  nf.connect(ng);
  ng.connect(out);
  src.start(t);
  src.stop(t + dur + 0.05);
  stutter.start(t);
  stutter.stop(t + dur + 0.05);

  // Clunk at the end of travel.
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(90, t + dur);
  o.frequency.exponentialRampToValueAtTime(38, t + dur + 0.25);
  g.gain.setValueAtTime(0.001, t);
  g.gain.setValueAtTime(0.4, t + dur);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.3);
  o.connect(g);
  g.connect(c.destination);
  o.start(t + dur);
  o.stop(t + dur + 0.32);
  noiseBurstAt(t + dur, 160, 0.8, 0.12, 0.35);
}

export function playSparkCrackle(dur = 2.5) {
  // A hull shorting out: a dense, irregular crackle of tiny bright noise ticks that
  // thickens over `dur` s, over a low electrical hum.
  const c = ac();
  const t = c.currentTime;
  let at = 0;
  while (at < dur) {
    const k = at / dur;
    noiseBurstAt(t + at, 2500 + Math.random() * 3500, 3, 0.02 + Math.random() * 0.03, 0.12 + 0.25 * k);
    at += (0.02 + Math.random() * 0.12) * (1 - 0.6 * k);
  }
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(60, t);
  g.gain.setValueAtTime(0.001, t);
  g.gain.exponentialRampToValueAtTime(0.06, t + dur * 0.8);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export function playShellBreak() {
  // The brim blows apart: a heavy rocky crunch, a falling metal groan and a bright ping.
  noiseBurst(220, 0.7, 0.6, 1.0);
  noiseBurst(900, 1.2, 0.25, 0.5);
  sweep('square', 190, 45, 0.5, 0.18);
  sweep('triangle', 1400, 700, 0.35, 0.08);
}

// ── The Mulligan and the DO-OVER rewind ───────────────────────────────────────

export function playRewindLock() {
  // The beam takes hold: everything slides upward, like a sound played backwards.
  sweep('sine', 180, 980, 0.45, 0.16);
  sweep('triangle', 90, 520, 0.45, 0.12);
}

export function playRewindTick(progress = 0) {
  // A clock tick, climbing as the rock grows.
  sweep('square', 900 + 900 * progress, 700 + 900 * progress, 0.03, 0.06);
  noiseBurst(3200, 6, 0.03, 0.10);
}

export function playRegrown() {
  // A rock break in reverse: a swell that ends in a thud.
  sweep('triangle', 40, 170, 0.22, 0.30);
  noiseBurst(320, 0.8, 0.3, 0.45);
}

export function playMulliganOpen() {
  // The armour lets go: a clank and a tired wheeze.
  sweep('square', 320, 140, 0.12, 0.12);
  noiseBurst(1400, 2, 0.4, 0.14);
}

export function playMulliganBurnout() {
  // Its last go: a crack, the plates clanging off, and a long wind-down.
  noiseBurst(2600, 1.2, 0.15, 0.4);
  sweep('square', 260, 110, 0.2, 0.14);
  sweep('sawtooth', 700, 45, 1.3, 0.12);
}

export function playMulliganFizzle() {
  // The beam tries to catch, and doesn't.
  sweep('triangle', 260, 420, 0.12, 0.10);
  noiseBurst(2200, 2, 0.35, 0.10);
}

export function playMulliganDestroy() {
  // Glass, and a great deal of sand.
  sweep('triangle', 2600, 900, 0.25, 0.18);
  sweep('sine', 3400, 1700, 0.18, 0.12);
  noiseBurst(5200, 1.5, 0.9, 0.22);
}

export function playTapeGlitch(dur) {
  // The tape starts to catch: stuttering blips that get closer together.
  const c = ac();
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'square';
  g.gain.setValueAtTime(0, t);
  for (let at = 0, gap = 0.16; at < dur; at += gap, gap = Math.max(0.04, gap * 0.8)) {
    o.frequency.setValueAtTime(120 + Math.random() * 700, t + at);
    g.gain.setValueAtTime(0.07, t + at);
    g.gain.setValueAtTime(0, t + at + gap * 0.5);
  }
  o.connect(g);
  g.connect(c.destination);
  o.start(t);
  o.stop(t + dur);
}

export function playTapeRewind(dur) {
  // Tape squealing back at speed: a warbling chirp and motor whine that wind up, then down.
  const c = ac();
  const t = c.currentTime;
  const out = c.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(1, t + 0.15);
  out.gain.setValueAtTime(1, t + dur - 0.3);
  out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  out.connect(c.destination);
  for (const [type, lo, hi, vol, wobble] of [['sawtooth', 220, 1300, 0.045, 160], ['triangle', 500, 2600, 0.07, 420]]) {
    const o   = c.createOscillator();
    const lfo = c.createOscillator();
    const dep = c.createGain();
    const g   = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(lo, t);
    o.frequency.exponentialRampToValueAtTime(hi, t + dur * 0.5);
    o.frequency.exponentialRampToValueAtTime(lo, t + dur);
    lfo.type = 'square';
    lfo.frequency.value = 17;
    dep.gain.value = wobble;
    g.gain.value = vol;
    lfo.connect(dep);
    dep.connect(o.frequency);
    o.connect(g);
    g.connect(out);
    for (const n of [o, lfo]) { n.start(t); n.stop(t + dur); }
  }
  const hiss = c.createBufferSource();
  const filt = c.createBiquadFilter();
  const hg   = c.createGain();
  hiss.buffer = noise();
  hiss.loop = true;
  filt.type = 'bandpass';
  filt.frequency.setValueAtTime(900, t);
  filt.frequency.exponentialRampToValueAtTime(4200, t + dur * 0.5);
  filt.frequency.exponentialRampToValueAtTime(900, t + dur);
  hg.gain.value = 0.12;
  hiss.connect(filt);
  filt.connect(hg);
  hg.connect(out);
  hiss.start(t);
  hiss.stop(t + dur);
}

export function playTapeOff() {
  // An old TV switched off: a clunk and a whistle falling away.
  noiseBurst(240, 1, 0.12, 0.6);
  sweep('sine', 5200, 140, 0.4, 0.12);
}

export function playArenaExpand(dur) {
  // The field pulls back before a boss: a sub-bass dive under a rising, swelling roar of
  // noise (the view rushing outward) over `dur` s, then a deep impact as it lands.
  const c = ac();
  const t = c.currentTime;

  // Roar: noise through a low-pass that opens up as it swells.
  const src = c.createBufferSource();
  src.buffer = noise();
  src.loop = true;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 4;
  lp.frequency.setValueAtTime(120, t);
  lp.frequency.exponentialRampToValueAtTime(1800, t + dur);
  const ng = c.createGain();
  ng.gain.setValueAtTime(0.001, t);
  ng.gain.exponentialRampToValueAtTime(0.45, t + dur * 0.9);
  ng.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.15);
  src.connect(lp);
  lp.connect(ng);
  ng.connect(c.destination);
  src.start(t);
  src.stop(t + dur + 0.2);

  // Sub dive: two detuned saws falling, low-passed.
  for (const [a, b, vol] of [[70, 32, 0.22], [72.5, 33, 0.18]]) {
    const o = c.createOscillator();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(a, t);
    o.frequency.exponentialRampToValueAtTime(b, t + dur);
    f.type = 'lowpass';
    f.frequency.value = 200;
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.3);
    g.gain.setValueAtTime(vol, t + dur * 0.8);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.1);
    o.connect(f);
    f.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.15);
  }

  // Impact as the camera settles.
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(80, t + dur);
  o.frequency.exponentialRampToValueAtTime(28, t + dur + 1.2);
  g.gain.setValueAtTime(0.001, t);
  g.gain.setValueAtTime(0.6, t + dur);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur + 1.3);
  o.connect(g);
  g.connect(c.destination);
  o.start(t + dur);
  o.stop(t + dur + 1.35);
  noiseBurstAt(t + dur, 70, 0.7, 1.0, 0.9);
}

// Band-passed noise burst starting at audio time `at`.
function noiseBurstAt(at, freq, q, dur, vol) {
  const c = ac();
  const src = c.createBufferSource();
  src.buffer = noise();
  const filt = c.createBiquadFilter();
  filt.type = 'bandpass';
  filt.frequency.value = freq;
  filt.Q.value = q;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.001, c.currentTime);
  gain.gain.setValueAtTime(vol, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
  src.connect(filt);
  filt.connect(gain);
  gain.connect(c.destination);
  src.start(at);
  src.stop(at + dur);
}

// ── Thrust (looping) ──────────────────────────────────────────────────────────

let _thrust = null;

export function startThrust() {
  if (_thrust) return;
  const c = ac();
  const src = c.createBufferSource();
  src.buffer = noise();
  src.loop = true;
  const filt = c.createBiquadFilter();
  filt.type = 'bandpass';
  filt.frequency.value = 100;
  filt.Q.value = 2.0;
  const gain = c.createGain();
  const t = c.currentTime;
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.18, t + 0.05);
  src.connect(filt);
  filt.connect(gain);
  gain.connect(c.destination);
  src.start(t);
  _thrust = { src, gain };
}

export function stopThrust() {
  if (!_thrust) return;
  const { src, gain } = _thrust;
  const t = ac().currentTime;
  gain.gain.setValueAtTime(gain.gain.value, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
  src.stop(t + 0.08);
  _thrust = null;
}

// ── Campaign intro ────────────────────────────────────────────────────────────

export function playWhoosh() {
  // A rock tearing past: noise through a band-pass that sweeps up then down (Doppler-ish).
  const c = ac();
  const t = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noise();
  const filt = c.createBiquadFilter();
  filt.type = 'bandpass';
  filt.Q.value = 1.2;
  filt.frequency.setValueAtTime(300, t);
  filt.frequency.exponentialRampToValueAtTime(1400, t + 0.18);
  filt.frequency.exponentialRampToValueAtTime(200, t + 0.6);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.exponentialRampToValueAtTime(0.5, t + 0.15);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
  src.connect(filt);
  filt.connect(gain);
  gain.connect(c.destination);
  src.start(t);
  src.stop(t + 0.6);
}

export function playTitleSting() {
  // Title card: a slow-swelling D-major chord over a low boom.
  const c = ac();
  const t = c.currentTime;
  [[73.4, 0.20], [146.8, 0.12], [220.0, 0.09], [293.7, 0.08], [370.0, 0.07], [440.0, 0.05]].forEach(([freq, vol]) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.001, t + 3.6);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + 3.7);
  });
  noiseBurst(60, 0.6, 1.4, 1.2);
}
