// Procedural music sequencer using the Web Audio API clock.
// Uses a look-ahead scheduler for drift-free, gap-free looping.
// All tones are synthesised — no audio files.

import { INQUISITOR } from './config.js';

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
// hats, cracks). Any other type is an oscillator. `held`: an organ pipe, which keeps its
// volume until the note ends; the rest fade from the start, like a pluck.
function scheduleNote(freq, t0, dur, vol, type, held = false) {
  const c = ac();
  const env = c.createGain();
  env.connect(_bus);
  if (held) {
    const edge = Math.min(0.03, dur / 4); // s in and out, so it doesn't click
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(vol, t0 + edge);
    env.gain.setValueAtTime(vol, t0 + dur - edge);
    env.gain.linearRampToValueAtTime(0, t0 + dur);
  } else {
    env.gain.setValueAtTime(vol, t0);
    env.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  }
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

// ── The Hollow (L10 boss) ─────────────────────────────────────────────────────
// A slow industrial grind in C Phrygian, sixteenth-note steps, 4 bars (64 steps).
// A sawtooth motor chugs on every step (C2, slipping to D♭2 in the second half of
// bars 2 and 4), pistons thump on beats 1 and 3, a metal clank lands on 2 and 4, and
// quiet noise ticks ratchet on the off-steps. Sparse sine beeps are the mining
// computer. Far above, a faint detuned triangle music box plays a lullaby fragment in
// bars 3–4: the baby inside (L32's reveal).
//   'base' the arrival grind
//   'vent' phase 2: heavier; a two-tone klaxon in bars 1 and 3, a clank on every beat,
//          and the music box louder and more out of tune
function hollowSteps(stepTime, layer) {
  const vent  = layer === 'vent';
  const long  = stepTime * 0.95;
  const short = stepTime * 0.5;
  const C2h = 65.4, Db2h = 69.3;
  // Music box, one entry per beat over the 4 bars: a note or null (C6 D♭6 E♭6 F6 G6).
  // The base track plays only bars 3–4; the vent plays all four.
  const box = [
    1046.5, null, 1244.5, null,    1108.7, null,   1046.5, null,
    1046.5, null, 1244.5, 1568.0,  1396.9, 1244.5, null,   1108.7,
  ];
  // Mining-computer beeps: [bar, step, freq].
  const beeps = [[0, 13, 784.0], [0, 14, 784.0], [2, 7, 1046.5], [2, 9, 830.6]];
  const detune = vent ? 1.025 : 1.012;
  const steps = [];
  for (let bar = 0; bar < 4; bar++) {
    for (let s = 0; s < 16; s++) {
      const notes = [];
      const onBeat = s % 4 === 0;
      const beat = s / 4;
      // Motor chug.
      const root = (bar % 2 === 1 && s >= 8) ? Db2h : C2h;
      notes.push([root, long, onBeat ? (vent ? 0.11 : 0.09) : (vent ? 0.06 : 0.045), 'sawtooth']);
      // Pistons on 1 and 3.
      if (s === 0 || s === 8) {
        notes.push([48, long, 0.3, 'sine']);
        notes.push([120, short, 0.12, 'noise']);
      }
      // Clank on 2 and 4 (every beat in the vent).
      if (s === 4 || s === 12 || (vent && onBeat)) {
        notes.push([2600, short, vent ? 0.14 : 0.16, 'noise']);
        notes.push([1250, short, 0.04, 'square']);
        notes.push([1870, short * 0.6, 0.02, 'square']);
      }
      // Ratchet ticks.
      if (s % 2 === 1) notes.push([6000, stepTime * 0.3, vent ? 0.035 : 0.025, 'noise']);
      // Beeps.
      for (const [b, st, f] of beeps) if (b === bar && st === s) notes.push([f, short, 0.04, 'sine']);
      // Music box, bars 3–4 (both in the vent).
      if (onBeat && (vent || bar >= 2)) {
        const f = box[bar * 4 + beat];
        if (f) {
          notes.push([f * detune, long, vent ? 0.035 : 0.018, 'triangle']);
          notes.push([f / detune, long, vent ? 0.02 : 0.01, 'triangle']);
        }
      }
      // Klaxon (vent): two tones alternating each half-bar, bars 1 and 3.
      if (vent && bar % 2 === 0) notes.push([s < 8 ? 740 : 523, long, 0.03, 'square']);
      steps.push(notes);
    }
  }
  return steps;
}

// ── The Acquisitions Officer (L20 boss) ───────────────────────────────────────
// Smug corporate lounge funk that turns aggressive, sixteenth-note steps, 4 bars
// (64 steps): Dm9 | G13 | Cmaj9 | A7♭9, a ii–V vamp with a turnaround. A plucked funk
// bass, electric-piano stabs on the offbeats, a kick and rimshot, hats, and a lazy
// vibes melody. Bar 4 ends on a two-note cash-register "ka-ching" (the same pitches as
// its playKaching purchase sound). Each phase tightens the groove:
//   'lounge'      the arrival: smooth, brushed, swaggering
//   'hostile'     66% ("circle back. With guns."): slap bass, busier hats, a clap on
//                 the snare, the lead as square synth brass
//   'liquidation' 33%: minor and harsh. Bar 2 becomes a ♭II (E♭) clash, sawtooth bass,
//                 four-on-the-floor kick, the lead an octave up in sawtooth, a sale siren
//                 underneath and the ka-ching at the end of every bar
function officerSteps(stepTime, layer) {
  const hostile = layer !== 'lounge';
  const liq     = layer === 'liquidation';
  const long  = stepTime * 0.95;
  const short = stepTime * 0.5;
  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
  const bars = [
    { root: 38, chord: [53, 57, 60, 64] },                      // Dm9:   F3 A3 C4 E4
    liq ? { root: 39, chord: [51, 55, 58, 62] }                 // E♭maj7: E♭3 G3 B♭3 D4
        : { root: 43, chord: [53, 59, 64, 69] },                // G13:   F3 B3 E4 A4
    { root: 36, chord: [52, 55, 59, 62] },                      // Cmaj9: E3 G3 B3 D4
    { root: 33, chord: [55, 61, 64, 70] },                      // A7♭9:  G3 C♯4 E4 B♭4
  ];
  // Funk bass, one bar: [step, semitones above the root, accent]. Step 15 is a
  // chromatic approach into the next bar's root.
  const bass = [[0, 0, 1], [3, 12, 0], [6, 0, 1], [7, 10, 0], [10, 0, 1], [11, 7, 0], [13, 12, 0]];
  // Melody: [bar, step, midi].
  const melody = [
    [0, 2, 69], [0, 4, 72], [0, 6, 69], [0, 10, 67], [0, 12, 65],
    [1, 0, 64], [1, 3, 65], [1, 4, 67], [1, 8, 71], [1, 10, 69], [1, 14, 67],
    [2, 2, 71], [2, 4, 74], [2, 6, 71], [2, 8, 67], [2, 12, 64],
    [3, 0, 70], [3, 2, 69], [3, 4, 67], [3, 6, 64], [3, 8, 61],
  ];
  const comp = liq ? [0, 3, 6, 10, 14] : hostile ? [2, 6, 9, 14] : [2, 6, 9];
  const kicks = liq ? [0, 4, 8, 12] : hostile ? [0, 7, 10] : [0, 10];
  const steps = [];
  bars.forEach((bar, b) => {
    const next = bars[(b + 1) % bars.length].root;
    for (let s = 0; s < 16; s++) {
      const notes = [];
      // Bass.
      const hit = bass.find(([st]) => st === s);
      const bassNote = hit ? bar.root + hit[1] : s === 15 ? next - 1 : null;
      if (bassNote !== null) {
        const accent = hit ? hit[2] : 0;
        const f = hz(bassNote);
        if (liq) {
          notes.push([f, accent ? long : short, accent ? 0.13 : 0.09, 'sawtooth']);
        } else if (hostile) {
          notes.push([f, accent ? long : short, accent ? 0.2 : 0.12, 'square']);
          notes.push([f * 2, short * 0.5, 0.04, 'triangle']); // slap pop
        } else {
          notes.push([f, accent ? long : short, accent ? 0.2 : 0.13, 'triangle']);
          notes.push([f, short * 0.5, 0.04, 'square']);       // pluck
        }
      }
      // Liquidation: driving root eighths under everything.
      if (liq && s % 2 === 0 && !hit) notes.push([hz(bar.root), short, 0.05, 'sawtooth']);
      // Electric-piano stabs.
      if (comp.includes(s)) {
        for (const m of bar.chord) {
          notes.push([hz(m), long, hostile ? 0.022 : 0.028, 'sine']);
          if (hostile) notes.push([hz(m), short, liq ? 0.016 : 0.01, liq ? 'sawtooth' : 'square']);
        }
        notes.push([hz(bar.chord[3] + 12), short, 0.008, 'triangle']); // bell overtone
      }
      // Drums.
      if (kicks.includes(s)) notes.push([52, long, 0.3, 'sine'], [110, short * 0.5, 0.08, 'noise']);
      if (s === 4 || s === 12) {
        notes.push([2400, short, hostile ? 0.15 : 0.1, 'noise']);   // snare / rim
        notes.push([1700, short * 0.4, 0.03, 'square']);             // rimshot click
        if (hostile) notes.push([1200, short, 0.08, 'noise']);       // clap body
      }
      if (liq && b === 3 && s >= 13) notes.push([2400, short, 0.1, 'noise']); // fill
      const hat = hostile ? true : s % 2 === 0;
      if (hat) notes.push([8000, stepTime * 0.3, s % 4 === 2 ? 0.05 : 0.025, 'noise']);
      if (s === 14 && !liq) notes.push([6500, long, 0.035, 'noise']); // open hat
      // Melody.
      const mel = melody.find(([mb, ms]) => mb === b && ms === s);
      if (mel) {
        const f = hz(mel[2]);
        if (liq) {
          notes.push([f * 2, long, 0.04, 'sawtooth']);
          notes.push([f, long, 0.03, 'square']);
        } else if (hostile) {
          notes.push([f, long, 0.045, 'square']);
          notes.push([f, long, 0.03, 'triangle']);
        } else {
          notes.push([f, long, 0.06, 'sine']);   // vibes
          notes.push([f * 2, short, 0.015, 'triangle']);
        }
      }
      // Ka-ching: end of bar 4 (every bar in the liquidation).
      if ((liq || b === 3) && s === 12) notes.push([1568.0, long, 0.05, 'triangle']);
      if ((liq || b === 3) && s === 14) notes.push([2093.0, long, 0.05, 'triangle'], [2093.0, short, 0.015, 'square']);
      // Sale siren (liquidation): two tones a half-bar each.
      if (liq) notes.push([s < 8 ? 880 : 622.3, long, 0.018, 'square']);
      steps.push(notes);
    }
  });
  return steps;
}

// ── The Inquisitor (L25 boss) ─────────────────────────────────────────────────
// One hymn in A minor, four bars long, told four ways. Its tune is INQUISITOR.hymn.notes
// (config.js), the same notes the gargoyles sing as they fire, so inside the cathedral
// the track leaves the tune out: the shots are the melody.

const pipe = (semitones) => 220 * Math.pow(2, semitones / 12); // semitones from A3, as in the hymn
const CHORD = { // semitones from A3
  Am: [-9, -5, 0], C: [-9, -5, -2], Dm: [-7, -4, 0], E: [-10, -5, -1], F: [-9, -4, 0], G: [-10, -7, -2],
  A: [-8, -5, 0], D: [-7, -3, 0],
};
const BASS = { Am: -12, C: -21, Dm: -19, E: -17, F: -16, G: -14, A: -12, D: -19 };

// An organ chord: each pipe with a quieter one an octave up.
function organ(chord, dur, vol, up = 0) {
  return chord.flatMap(s => [
    [pipe(s + up), dur, vol, 'triangle', true],
    [pipe(s + up + 12), dur, vol * 0.45, 'sine', true],
  ]);
}

// She appears: one great held chord over a drone. Loops while she waits for the ship.
// 8 steps of 0.5 s.
function inquisitorArrival() {
  const steps = Array.from({ length: 8 }, () => []);
  for (const i of [0, 2, 4, 6]) {
    steps[i].push(...organ([-12, -5, 0, 3, 7], 1.02, 0.032));
    steps[i].push([pipe(-24), 1.02, 0.07, 'triangle', true], [pipe(-24.12), 1.02, 0.03, 'sawtooth', true]);
  }
  return steps;
}

// The beam: the chord climbs an octave as the cathedral grows, swelling, then holds until
// the doors slam. Longer than the beam and silent after that, so it never comes round.
function inquisitorBeam(stepTime) {
  const steps = [];
  const climb = Math.round(INQUISITOR.beam.time / stepTime);
  const hold  = Math.round(INQUISITOR.swallow.shut / stepTime);
  for (let i = 0; i < climb + hold; i++) {
    const k = Math.min(1, i / climb);
    const up = Math.floor(k * 12);
    steps.push([
      ...organ([-12, -5, 0, 3], stepTime * 1.05, 0.03 + 0.03 * k, up),
      [pipe(-24), stepTime * 1.05, 0.10 + 0.06 * k, 'triangle', true],
      [pipe(-12 + up), stepTime * 1.05, 0.01 + 0.03 * k, 'sawtooth', true],
    ]);
  }
  while (steps.length < 80) steps.push([]);
  return steps;
}

// Inside: the choir's accompaniment, eighth-note steps, the four bars twice over with
// different chords the second time (64 steps). walls: how many have gone dark, 0-3. Each
// adds a layer: a pulse, a higher organ, then drums.
function inquisitorChoir(stepTime, walls) {
  const chords = [ // one per half bar
    'Am', 'Am', 'Dm', 'Am', 'C', 'C', 'F', 'E',
    'F',  'F',  'G',  'Am', 'C', 'C', 'Dm', 'E',
  ];
  const pedals = [ // one per beat
    -12, -9, -10, -12,  -19, -16, -12, -14,  -21, -17, -14, -10,  -16, -12, -17, -13,
    -16, -12, -9, -12,  -14, -10, -12, -17,  -17, -14, -9, -14,   -19, -16, -17, -13,
  ];
  const steps = [];
  for (let i = 0; i < 64; i++) {
    const step = [];
    const beat = Math.floor(i / 2), onBeat = i % 2 === 0;
    const name = chords[Math.floor(i / 4)], chord = CHORD[name];
    if (i % 4 === 0) step.push(...organ(chord, stepTime * 3.85, 0.026));
    if (onBeat) { // the feet
      step.push([pipe(pedals[beat]), stepTime * 1.8, 0.065, 'triangle', true]);
      step.push([pipe(pedals[beat] - 12), stepTime * 1.8, 0.04, 'sine', true]);
    }
    if (i % 32 === 0) for (const [s, v] of [[12, 0.05], [15, 0.03], [24, 0.02]]) step.push([pipe(s), 3, v, 'sine']); // the bell
    if (walls >= 1) {
      step.push([pipe(BASS[name]), stepTime * 0.6, onBeat ? 0.08 : 0.05, 'square']);
      if (onBeat) step.push([55, 0.16, 0.22, 'sine']);
    }
    if (walls >= 2) step.push([pipe(chord[[0, 1, 2, 1][i % 4]] + 24), stepTime * 0.9, 0.035, 'triangle', true]);
    if (walls >= 3) {
      step.push([7500, stepTime * 0.3, onBeat ? 0.05 : 0.08, 'noise']);
      if (i % 4 === 2) step.push([1900, stepTime * 0.8, 0.26, 'noise']);
      step.push([pipe(BASS[name]), stepTime * 0.8, 0.05, 'sawtooth']);
    }
    steps.push(step);
  }
  return steps;
}

// Outside: her choir is gone, so she blasts the tune out herself. Sixteenth-note steps,
// 8 bars (128 steps): the hymn over a galloping bass and toccata runs.
function inquisitorChase(stepTime) {
  const chords = [
    'Am', 'Am', 'Dm', 'Am', 'C', 'C', 'F', 'E',
    'F',  'F',  'G',  'Am', 'C', 'C', 'Dm', 'E',
  ];
  const cadence = [24, 23, 20, 19, 17, 15, 14, 12, 11, 12, 14, 11, 8, 11, 7, 11]; // the last bar's run down
  const steps = [];
  for (let i = 0; i < 128; i++) {
    const step = [];
    const at = i % 16, name = chords[Math.floor(i / 8)], chord = CHORD[name];
    step.push([pipe(BASS[name] + (i % 2 ? 12 : 0)), stepTime * 0.9, i % 2 ? 0.07 : 0.13, 'square']);
    if (at % 4 === 0) step.push([60, 0.12, 0.26, 'sine']);
    if (at % 8 === 4) step.push([2100, stepTime * 1.4, 0.24, 'noise']);
    if (at % 4 === 2) step.push([7500, stepTime * 0.5, 0.07, 'noise']);
    if (i % 8 === 0) step.push(...organ(chord, stepTime * 7.7, 0.016));
    // The run: a pedal note, with the chord tumbling round it.
    const run = i >= 112 ? cadence[at] : i % 2 ? chord[0] + 12 : chord[[2, 1, 0, 1][(i / 2) % 4]] + 24;
    step.push([pipe(run), stepTime * 0.95, i >= 112 ? 0.05 : 0.03, 'square']);
    // The hymn, a beat a note.
    const note = at % 4 === 0 ? INQUISITOR.hymn.notes[(i / 4) % INQUISITOR.hymn.notes.length] : null;
    if (note !== null) {
      step.push([pipe(note + 12), stepTime * 3.8, 0.045, 'sawtooth', true]);
      step.push([pipe(note), stepTime * 3.8, 0.04, 'square', true]);
    }
    steps.push(step);
  }
  return steps;
}

// Bare: the same hymn in a cheerful major, on a wheezing fairground organ. Triplet steps,
// oom-pah-pah on every beat; the second time round the tune is an octave up (96 steps).
function inquisitorFairground(stepTime) {
  const major = { 3: 4, 8: 9, 10: 11 }; // the notes that make it minor, raised
  const chords = ['A', 'A', 'D', 'A', 'A', 'E', 'D', 'E'];
  const steps = [];
  for (let i = 0; i < 96; i++) {
    const step = [];
    const beat = Math.floor(i / 3), sub = i % 3;
    const name = chords[Math.floor(beat / 2) % 8], chord = CHORD[name];
    if (sub === 0) {
      step.push([pipe(beat % 2 ? BASS[name] + (name === 'A' ? -5 : 7) : BASS[name]), stepTime, 0.20, 'triangle']);
      step.push([60, 0.10, 0.20, 'sine']);
    } else {
      for (const s of chord) step.push([pipe(s + 12), stepTime * 0.5, 0.03, 'square']);
      step.push([6500, stepTime * 0.4, 0.05, 'noise']);
    }
    const tune = INQUISITOR.hymn.notes[beat % INQUISITOR.hymn.notes.length];
    const up = i < 48 ? 12 : 24;
    if (tune !== null && sub === 0) {
      const f = pipe((major[tune] ?? tune) + up);
      step.push([f, stepTime * 2.7, 0.10, 'triangle', true]);
      step.push([f * 1.014, stepTime * 2.7, 0.06, 'triangle', true]); // a pipe that needs tuning
    } else if (tune === null) { // it fills every gap with a trill
      step.push([pipe(chord[[0, 1, 2][sub]] + up + 12), stepTime * 0.7, 0.05, 'triangle']);
    }
    steps.push(step);
  }
  return steps;
}

// ── Track definitions ─────────────────────────────────────────────────────────
//
// Each step is an array of note tuples: [freq, dur, vol, type, held].
// An empty array [] is a rest. Steps loop continuously while the track plays.
// Optional: `group`, tracks that swap without losing their place (layers of one piece:
// same stepTime and length), and `beat` (steps) and `bar` (beats), for musicClock().

const CHOIR = { stepTime: INQUISITOR.hymn.beat / 2, group: 'choir', beat: 2, bar: 4 };

export const TRACKS = {

  // Nothing at all, for a boss that wants quiet.
  silence: { stepTime: 0.5, steps: [[]] },

  // The Wrangler's fight (BOSS.roster.wrangler), one track per phase.
  // 48 triplet steps (4 bars of 12/8 feel): 120 → 140 → 165 BPM.
  bossWrangler:         { stepTime: 0.5   / 3, steps: wranglerSteps(0.5   / 3, 'base') },
  bossWranglerStampede: { stepTime: 0.43  / 3, steps: wranglerSteps(0.43  / 3, 'stampede') },
  bossWranglerFrenzy:   { stepTime: 0.364 / 3, steps: wranglerSteps(0.364 / 3, 'frenzy') },

  // The Hollow's fight (BOSS.roster.hollow): the grind, then the vent at 50%.
  // 64 sixteenth steps (4 bars): 84 BPM → 96 BPM.
  bossHollow:     { stepTime: 60 / 84 / 4, steps: hollowSteps(60 / 84 / 4, 'base') },
  bossHollowVent: { stepTime: 60 / 96 / 4, steps: hollowSteps(60 / 96 / 4, 'vent') },

  // The Acquisitions Officer's fight (BOSS.roster.officer): lounge funk, the hostile
  // groove at 66%, the liquidation at 33%. 64 sixteenth steps: 100 → 112 → 128 BPM.
  bossOfficer:            { stepTime: 60 / 100 / 4, steps: officerSteps(60 / 100 / 4, 'lounge') },
  bossOfficerHostile:     { stepTime: 60 / 112 / 4, steps: officerSteps(60 / 112 / 4, 'hostile') },
  bossOfficerLiquidation: { stepTime: 60 / 128 / 4, steps: officerSteps(60 / 128 / 4, 'liquidation') },

  // The Inquisitor's fight (BOSS.roster.inquisitor): she appears, the beam, the choir with
  // 0-3 walls dark (120 BPM), the chase outside (150 BPM), then the fairground organ once
  // she has no pieces left (143 BPM). She picks the track as the fight goes.
  bossInquisitor:       { stepTime: 0.5,  steps: inquisitorArrival() },
  bossInquisitorBeam:   { stepTime: 0.15, steps: inquisitorBeam(0.15) },
  bossInquisitorChoir:  { ...CHOIR, steps: inquisitorChoir(CHOIR.stepTime, 0) },
  bossInquisitorChoir1: { ...CHOIR, steps: inquisitorChoir(CHOIR.stepTime, 1) },
  bossInquisitorChoir2: { ...CHOIR, steps: inquisitorChoir(CHOIR.stepTime, 2) },
  bossInquisitorChoir3: { ...CHOIR, steps: inquisitorChoir(CHOIR.stepTime, 3) },
  bossInquisitorChase:  { stepTime: 0.1,  beat: 4, bar: 4, steps: inquisitorChase(0.1) },
  bossInquisitorBare:   { stepTime: 0.14, beat: 3, bar: 4, steps: inquisitorFairground(0.14) },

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

  // Heartbeat: alternating A1/E2 bass pulse + sparse triangle melody.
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
let _startedAt    = 0; // audio time of the first step
let _timer        = null;

function _tick() {
  const c = ac();
  const track = TRACKS[_currentTrack];
  if (!track) return;

  while (_nextStepAt < c.currentTime + LOOKAHEAD_S) {
    const step = track.steps[_stepIndex % track.steps.length];
    for (const [freq, dur, vol, type = 'square', held] of step) {
      scheduleNote(freq, _nextStepAt, dur, vol, type, held);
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
  const group = TRACKS[_currentTrack]?.group;
  const carryOn = group && group === TRACKS[name]?.group;
  _stopScheduler();
  _currentTrack = name;
  if (!carryOn) {
    _stepIndex  = 0;
    _nextStepAt = _startedAt = ac().currentTime + 0.05;
  }
  _tick();
}

// Where `name` has got to, for things that move in time with it: { time, beat, bar }, all
// in seconds. Null if it isn't the track playing, has no beat, or there is no sound.
export function musicClock(name) {
  const track = TRACKS[name];
  if (!track?.beat || _currentTrack !== name || _ctx?.state !== 'running') return null;
  const time = _ctx.currentTime - _startedAt;
  const beat = track.beat * track.stepTime;
  return time < 0 ? null : { time, beat, bar: beat * track.bar };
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
