// Procedural music sequencer using the Web Audio API clock.
// Uses a look-ahead scheduler for drift-free, gap-free looping.
// All tones are synthesised — no audio files.

let _ctx = null;
let _bus = null;

function ac() {
  if (!_ctx) {
    _ctx = new AudioContext();
    _bus = _ctx.createGain();
    _bus.gain.value = 1;
    _bus.connect(_ctx.destination);
  }
  if (_ctx.state === 'suspended') _ctx.resume();
  return _ctx;
}

let _noise = null; // 1 s of white noise, shared by every 'noise' note

function noiseBuffer(c) {
  if (!_noise) {
    _noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = _noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return _noise;
}

// type 'noise': white noise through a band-pass filter centred on `freq` (snares,
// hats, cracks). Any other type is an oscillator.
function scheduleNote(freq, t0, dur, vol, type) {
  const c = ac();
  const env = c.createGain();
  env.connect(_bus);
  env.gain.setValueAtTime(vol, t0);
  env.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  let src;
  if (type === 'noise') {
    src = c.createBufferSource();
    src.buffer = noiseBuffer(c);
    const filt = c.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = freq;
    filt.Q.value = 1.2;
    src.connect(filt);
    filt.connect(env);
  } else {
    src = c.createOscillator();
    src.type = type;
    src.frequency.value = freq;
    src.connect(env);
  }
  src.start(t0);
  src.stop(t0 + dur + 0.01);
}

// ── Note frequencies ──────────────────────────────────────────────────────────

const A1 = 55.0, Bb1 = 58.3;
const D2 = 73.4, E2 = 82.4, A2 = 110.0;
const C3 = 130.8, D3 = 146.8, E3 = 164.8, G3 = 196.0, A3 = 220.0, Bb3 = 233.1;
const Cs4 = 277.2, E4 = 329.6, A4 = 440.0;
const C2 = 65.4, F2 = 87.3;
const F3 = 174.6, B3 = 246.9;
const C4 = 261.6, D4 = 293.7, F4 = 349.2, G4 = 392.0, Gs4 = 415.3, Bb4 = 466.2, D5 = 587.3;
const B1 = 61.7, Fs2 = 92.5, B2 = 123.5;
const Ds4 = 311.1, Fs4 = 370.0, B4 = 493.9, C5 = 523.3, E5 = 659.3;

// ── The Wrangler (L5 boss) ────────────────────────────────────────────────────
// A galloping space-western shuffle in E minor: Em | Em | Am | B7, in triplets
// (3 steps a beat). The bass gallops DUM-da-da on every beat, a twangy lead rides
// on top, and a whip-crack snare (band-passed noise) lands on beats 2 and 4.
// Each phase plays it faster and adds a layer:
//   'base'     the arrival tempo
//   'stampede' faster; a crack on every beat and a hat on each beat's last triplet
//   'frenzy'   faster again; the lead doubled an octave up
function wranglerSteps(stepTime, layer) {
  const long  = stepTime * 0.95;
  const short = stepTime * 0.55;
  const bars = [
    { root: E2, oct: E3, fifth: B2 },   // Em
    { root: E2, oct: E3, fifth: B2 },   // Em
    { root: A1, oct: A2, fifth: E2 },   // Am
    { root: B1, oct: B2, fifth: Fs2 },  // B7
  ];
  // Lead, one entry per beat: [note, triplet step 0-2] or null.
  const lead = [
    [E4, 0], null,    [G4, 2], [B4, 0],
    [A4, 0], [G4, 2], [E4, 0], null,
    [A4, 0], [C5, 0], [B4, 2], [A4, 0],
    [Fs4, 0], [Ds4, 0], [Fs4, 0], [B4, 2],
  ];
  const steps = [];
  bars.forEach((bar, b) => {
    for (let beat = 0; beat < 4; beat++) {
      const n = b * 4 + beat;
      const gallop = [
        [[bar.root,  long,  0.24, 'square']],
        [[bar.oct,   short, 0.12, 'square']],
        [[bar.fifth, short, 0.12, 'square']],
      ];
      const crack = layer === 'base' ? beat % 2 === 1 : true;
      if (crack) {
        gallop[0].push([3200, short, layer === 'base' ? 0.22 : 0.18, 'noise']);
        gallop[0].push([1800, short * 0.5, 0.05, 'sine']);
      }
      if (layer !== 'base') gallop[2].push([7000, short * 0.4, 0.05, 'noise']);
      const note = lead[n];
      if (note) {
        gallop[note[1]].push([note[0], long, 0.07, 'triangle']);
        gallop[note[1]].push([note[0], short, 0.025, 'sawtooth']); // twang
        if (layer === 'frenzy') gallop[note[1]].push([note[0] * 2, short, 0.03, 'triangle']);
      }
      steps.push(...gallop);
    }
  });
  return steps;
}

// ── Track definitions ─────────────────────────────────────────────────────────
//
// Each step is an array of note tuples: [freq, dur, vol, type].
// An empty array [] is a rest. Steps loop continuously while the track plays.

const TRACKS = {

  // The Wrangler's fight (BOSS.roster.wrangler), one track per phase.
  // 48 triplet steps (4 bars of 12/8 feel): 120 → 140 → 165 BPM.
  bossWrangler:         { stepTime: 0.5   / 3, steps: wranglerSteps(0.5   / 3, 'base') },
  bossWranglerStampede: { stepTime: 0.43  / 3, steps: wranglerSteps(0.43  / 3, 'stampede') },
  bossWranglerFrenzy:   { stepTime: 0.364 / 3, steps: wranglerSteps(0.364 / 3, 'frenzy') },

  // Campaign intro, captain's log: a lazy Fmaj7 → Cmaj7 sine lullaby. Nothing ever happens out here.
  // 16 steps × 0.6 s = 9.6 s loop (100 BPM, quarter notes).
  introCalm: {
    stepTime: 0.6,
    steps: [
      [[F2, 0.58, 0.07, 'sine'], [A3, 0.55, 0.05, 'sine']],  // Fmaj7
      [[C4, 0.55, 0.045, 'sine']],
      [[E4, 0.55, 0.04, 'sine']],
      [[C4, 0.55, 0.04, 'sine']],
      [[F2, 0.58, 0.06, 'sine'], [A3, 0.55, 0.045, 'sine']],
      [[C4, 0.55, 0.04, 'sine']],
      [[G4, 0.55, 0.035, 'sine']],                          // a little lift
      [[E4, 0.55, 0.035, 'sine']],
      [[C2, 0.58, 0.07, 'sine'], [G3, 0.55, 0.05, 'sine']],  // Cmaj7
      [[B3, 0.55, 0.045, 'sine']],
      [[E4, 0.55, 0.04, 'sine']],
      [[B3, 0.55, 0.04, 'sine']],
      [[C2, 0.58, 0.06, 'sine'], [G3, 0.55, 0.045, 'sine']],
      [[B3, 0.55, 0.04, 'sine']],
      [[D4, 0.55, 0.035, 'sine']],
      [[B3, 0.55, 0.035, 'sine']],
    ],
  },

  // Campaign intro, the asteroid storm: driving D-minor sixteenth-note bass with a lead that
  // climbs F → G → A → Bb and snaps to the G# tritone at the end of the bar.
  // 16 steps × 0.13 s ≈ 2.1 s loop (115 BPM, sixteenth notes).
  introDrama: {
    stepTime: 0.13,
    steps: [
      [[D2, 0.12, 0.28, 'square'], [D4, 0.12, 0.07, 'square'], [D5, 0.06, 0.03, 'triangle']],
      [[D2, 0.06, 0.16, 'square']],
      [[D3, 0.06, 0.12, 'square']],
      [[D2, 0.06, 0.16, 'square']],
      [[D2, 0.12, 0.26, 'square'], [F4, 0.12, 0.07, 'square']],
      [[D2, 0.06, 0.16, 'square']],
      [[C3, 0.06, 0.12, 'square']],
      [[D2, 0.06, 0.16, 'square']],
      [[Bb1, 0.12, 0.28, 'square'], [G4, 0.12, 0.07, 'square']],
      [[Bb1, 0.06, 0.16, 'square']],
      [[F3, 0.06, 0.12, 'square']],
      [[Bb1, 0.06, 0.16, 'square']],
      [[A1, 0.12, 0.28, 'square'], [A4, 0.12, 0.07, 'square']],
      [[A1, 0.06, 0.16, 'square'], [Bb4, 0.06, 0.06, 'square']],
      [[E2, 0.12, 0.20, 'square'], [Gs4, 0.12, 0.07, 'square']],  // tritone snap
      [[A1, 0.06, 0.18, 'square'], [E3, 0.06, 0.08, 'square']],
    ],
  },

  // Asteroids-inspired: alternating A1/E2 bass pulse + sparse triangle melody.
  // 16 steps × 0.25 s = 4 s loop (120 BPM, eighth notes).
  playing: {
    stepTime: 0.25,
    steps: [
      [[A1, 0.20, 0.22, 'square'], [A2, 0.07, 0.09, 'square']],  // beat 1 — root
      [],
      [[E3, 0.18, 0.05, 'triangle']],                             // off-beat melody
      [],
      [[E2, 0.20, 0.22, 'square']],                               // beat 2 — fifth
      [],
      [[C3, 0.18, 0.05, 'triangle']],
      [],
      [[A1, 0.20, 0.22, 'square'], [A2, 0.07, 0.09, 'square']],  // beat 3 — root repeat
      [],
      [[D3, 0.18, 0.05, 'triangle']],
      [],
      [[E2, 0.20, 0.22, 'square']],                               // beat 4 — fifth
      [],
      [[E3, 0.18, 0.05, 'triangle']],
      [],
    ],
  },

  // Combat alert: faster tempo, syncopated bass, tritone (Bb) dissonance.
  // 8 steps × 0.2 s = 1.6 s loop (150 BPM, eighth notes).
  enemy: {
    stepTime: 0.2,
    steps: [
      [[A1, 0.17, 0.28, 'square'], [E4, 0.07, 0.06, 'square']],  // hard downbeat
      [[A1, 0.10, 0.20, 'square']],                               // syncopated echo
      [[Bb1, 0.17, 0.26, 'square']],                              // tritone — menace
      [],
      [[A1, 0.17, 0.28, 'square'], [Bb3, 0.07, 0.06, 'square']], // downbeat + high stab
      [[E2, 0.10, 0.20, 'square']],
      [[A1, 0.17, 0.24, 'square']],
      [[D2, 0.14, 0.20, 'square']],                               // descending tail
    ],
  },

  // Victory fanfare: A-major rising triad arpeggio, driving bass, triumphant peak.
  // 16 steps × 0.21 s ≈ 3.36 s loop (143 BPM, eighth notes).
  victory: {
    stepTime: 0.16,
    steps: [
      [[A2, 0.18, 0.30, 'square'], [A3, 0.16, 0.12, 'triangle']],  // downbeat — root
      [],
      [[Cs4, 0.16, 0.10, 'triangle']],                              // major third — brightness
      [],
      [[E2, 0.18, 0.28, 'square'], [E4, 0.16, 0.10, 'triangle']],  // fifth — lift
      [],
      [[Cs4, 0.16, 0.10, 'triangle']],
      [],
      [[A2, 0.18, 0.30, 'square'], [A4, 0.16, 0.13, 'triangle']],  // octave peak — triumph
      [[A2, 0.10, 0.18, 'square']],                                 // syncopated echo
      [[E4,  0.16, 0.10, 'triangle']],                              // descend
      [],
      [[A2, 0.18, 0.28, 'square'], [Cs4, 0.14, 0.09, 'triangle']], // resolve
      [[A3, 0.12, 0.09, 'triangle']],                               // quick tail
      [[E3, 0.12, 0.08, 'triangle']],
      [],
    ],
  },

  // Starbase calm: slow Am arpeggio in sine waves, ascending then descending.
  // 8 steps × 0.75 s = 6 s loop (80 BPM, quarter notes).
  station: {
    stepTime: 0.75,
    steps: [
      [[A2, 0.70, 0.09, 'sine'], [A1, 0.72, 0.05, 'sine']],  // root
      [[C3, 0.70, 0.08, 'sine']],
      [[E3, 0.70, 0.08, 'sine'], [A1, 0.72, 0.04, 'sine']],
      [[G3, 0.70, 0.07, 'sine']],
      [[A3, 0.70, 0.07, 'sine'], [A1, 0.72, 0.05, 'sine']],  // octave peak
      [[G3, 0.70, 0.07, 'sine']],
      [[E3, 0.70, 0.08, 'sine'], [A1, 0.72, 0.04, 'sine']],
      [[C3, 0.70, 0.08, 'sine']],                             // descend back to root
    ],
  },
};

// ── Look-ahead scheduler ──────────────────────────────────────────────────────

const LOOKAHEAD_S = 0.12; // seconds of notes to pre-schedule each tick
const TICK_MS     = 30;   // how often the scheduler wakes up (ms)

let _currentTrack = null;
let _stepIndex    = 0;
let _nextStepAt   = 0;
let _timer        = null;

function _tick() {
  const c = ac();
  const track = TRACKS[_currentTrack];
  if (!track) return;

  while (_nextStepAt < c.currentTime + LOOKAHEAD_S) {
    const step = track.steps[_stepIndex % track.steps.length];
    for (const [freq, dur, vol, type = 'square'] of step) {
      scheduleNote(freq, _nextStepAt, dur, vol, type);
    }
    _nextStepAt += track.stepTime;
    _stepIndex++;
  }

  _timer = setTimeout(_tick, TICK_MS);
}

function _stopScheduler() {
  if (_timer !== null) {
    clearTimeout(_timer);
    _timer = null;
  }
  _currentTrack = null;
}

// ── Public API ────────────────────────────────────────────────────────────────

export function playMusic(name) {
  if (_currentTrack === name) return;
  _stopScheduler();
  _currentTrack = name;
  _stepIndex    = 0;
  _nextStepAt   = ac().currentTime + 0.05;
  _tick();
}

// True if `name` is a track (boss tracks fall back to 'enemy' until they exist).
export function hasTrack(name) {
  return Object.hasOwn(TRACKS, name);
}

export function stopMusic() {
  _stopScheduler();
}

// Pause menu: turn the music down to `level` (0..1) without stopping the sequencer,
// or back up to full with level 1.
export function setMusicLevel(level) {
  if (!_ctx) return;
  _bus.gain.setTargetAtTime(level, _ctx.currentTime, 0.08);
}
