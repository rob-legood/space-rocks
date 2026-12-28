// Procedural music sequencer using the Web Audio API clock.
// Uses a look-ahead scheduler for drift-free, gap-free looping.
// All tones are synthesised — no audio files.

import { INQUISITOR, MAXIM, TUG, ORIGINAL, DREADNOUGHT } from './config.js';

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

// ── The Tug (L15 boss) ────────────────────────────────────────────────────────
// A haunted hauling shanty in D minor, in triplets (3 steps a beat). Its field's cycle
// (TUG.cycle) is 20 beats long, and the shanty is that cycle: PULL is the heave (10
// beats: the call), VENT a creak, static and a pickup (3), PUSH the "HO!" (4), VENT
// again (3). Two verses, so 40 beats (120 steps).
//   'haul'  120 BPM
//   'rowdy' after 66%, at the overclocked cycle's 171 BPM: stomps, claps and an accordion

const TUG_BEAT = 0.5; // s; every stage of the cycle is a whole number of these
const reed = (semitones) => 293.66 * Math.pow(2, semitones / 12); // semitones from D4
const REEDS = { Dm: [-12, -5, -9], C: [-14, -7, -10], F: [-9, -5, -12] };

function tugSteps(stepTime, layer) {
  const rowdy = layer === 'rowdy';
  const _ = null;
  // The call, three steps a beat. 'x' is a note lost to static.
  const verses = [
    { call: [0, _, 0,  3, _, 5,  7, _, 7,  5, _, 3,  5, _, 5,  3, _, 2,  0, _, 3,  2, _, 'x',  0, _, _,  _, _, _],
      chords: ['Dm', 'Dm', 'Dm', 'Dm', 'C', 'C', 'Dm', 'C', 'Dm', 'Dm'] },
    { call: [7, _, 7,  10, _, 7,  12, _, 10,  7, _, 5,  3, _, 'x',  5, _, 3,  2, _, 0,  -2, _, 2,  0, _, _,  _, _, _],
      chords: ['Dm', 'Dm', 'Dm', 'Dm', 'F', 'F', 'C', 'C', 'Dm', 'Dm'] },
  ];
  const ho = [[7, 'Dm'], [5, 'C'], [3, 'F'], [0, 'Dm']]; // the crew's answer, a shout a beat
  const steps = [];
  const crackle = (step, vol) => step.push([3800, stepTime * 0.5, vol, 'noise'], [2300, stepTime * 0.9, vol * 0.7, 'noise']);

  for (const { call, chords } of verses) {
    // The heave: the bass and the drone lean in harder as it goes.
    for (let i = 0; i < 30; i++) {
      const step = [];
      const beat = Math.floor(i / 3), sub = i % 3;
      const strain = 0.6 + 0.4 * (i / 29);
      const chord = REEDS[chords[beat]];
      if (sub === 0) {
        step.push([reed(chord[0] - 12), stepTime * 2.2, 0.20 * strain, 'triangle']);
        step.push([reed(chord[0] - 12), stepTime * 1.6, 0.05 * strain, 'sawtooth']);
        for (const s of [-12, -5]) { // the squeezebox drone, two reeds a hair apart
          step.push([reed(s), stepTime * 3.05, 0.018 * strain, 'sawtooth', true]);
          step.push([reed(s) * 1.006, stepTime * 3.05, 0.014 * strain, 'square', true]);
        }
        if (beat % 2 === 0 || rowdy) step.push([58, 0.16, 0.26, 'sine']);
      }
      if (rowdy && sub === 2) for (const s of chord) step.push([reed(s + 12), stepTime * 0.6, 0.03, 'square']);
      if (rowdy && sub === 0 && beat % 2 === 1) step.push([1700, stepTime * 0.8, 0.22, 'noise']);
      const note = call[i];
      if (note === 'x') crackle(step, 0.09);
      else if (note !== null) {
        const next = call.findIndex((n, j) => j > i && n !== null);
        const dur = stepTime * ((next < 0 ? 28 : next) - i) * 0.92;
        step.push([reed(note), dur, 0.075, 'triangle', true]);
        step.push([reed(note) * (rowdy ? 1.012 : 1.004), dur, 0.028, 'sawtooth', true]);
        if (rowdy) step.push([reed(note + 12), dur, 0.025, 'square', true]);
      }
      steps.push(step);
    }
    steps.push(...pause([-5, -3, -1]));  // rising to the shove
    ho.forEach(([note, name], b) => {
      const shout = [[52, 0.22, 0.36, 'sine'], [900, stepTime * 1.4, 0.24, 'noise']];
      for (const s of REEDS[name]) shout.push([reed(s), stepTime * 1.7, 0.035, 'sawtooth', true]);
      for (const f of [reed(note), reed(note) * 1.01, reed(note - 12)]) shout.push([f, stepTime * 1.7, 0.045, 'square', true]);
      steps.push(shout, [], rowdy || b % 2 ? [[58, 0.12, 0.2, 'sine'], [2600, stepTime * 0.6, 0.1, 'noise']] : []);
    });
    steps.push(...pause([7, 5, 2])); // falling back into the heave
  }
  return steps;

  // Three beats with nothing but a rope creaking, a bad radio, and the pickup.
  function pause(pickup) {
    return pickup.flatMap((note, b) => {
      const beat = [[[reed(note), stepTime * 1.8, 0.06 + 0.02 * b, 'triangle', true], [reed(note - 12), stepTime * 1.8, 0.05, 'triangle', true]], [], []];
      if (b === 0) { crackle(beat[0], 0.07); beat[2].push([4600, stepTime * 0.3, 0.05, 'noise']); }
      if (b === 1) [0, 1, 2].forEach(j => beat[j].push([150 - j * 14, stepTime * 0.7, 0.045, 'sawtooth', true])); // creak
      if (rowdy) beat[0].push([58, 0.14, 0.2, 'sine']);
      return beat;
    });
  }
}

// It appears: a foghorn out of the static. 24 steps of 1/6 s (4 s).
function tugFoghorn(stepTime) {
  const steps = Array.from({ length: 24 }, () => []);
  for (const f of [reed(-24), reed(-24) * 1.01, reed(-17)]) steps[0].push([f, stepTime * 7, 0.07, 'sawtooth', true]);
  steps[0].push([reed(-12), stepTime * 7, 0.06, 'triangle', true]);
  for (const i of [0, 1, 6, 8, 9, 14, 19]) steps[i].push([3200 + (i % 4) * 500, stepTime * 0.6, 0.07, 'noise']);
  return steps;
}

// 33%, runaway: the field sticks on PULL, so the "HO!" never comes. The first line of the
// call goes round and round, three semitones higher each time, under a siren that seems
// to rise for ever: octaves climbing together, the top one fading out as a new one fades
// in at the bottom. It all climbs an octave per loop of 16 beats (48 steps), which lands
// it back where it began. layer: 0-2, piling on as the pull grows.
function tugRunaway(stepTime, layer) {
  const heave = [0, null, 0, 3, null, 5, 7, null, 7, 8, null, 7];
  const steps = [];
  for (let i = 0; i < 48; i++) {
    const step = [];
    const root = Math.floor(i / 12) * 3, sub = i % 3;
    for (let o = 0; o < 5; o++) {
      const at = o + i / 48; // octaves up, 0 → 5
      const vol = 0.045 * Math.pow(Math.sin((at / 5) * Math.PI), 2);
      if (vol > 0.002) step.push([reed(-24 + at * 12), stepTime * 1.1, vol, 'triangle', true]);
    }
    if (sub === 0) {
      step.push([reed(root - 24), stepTime * 2.2, 0.16, 'triangle'], [reed(root - 24), stepTime * 1.6, 0.05, 'sawtooth']);
      step.push([58, 0.14, 0.22, 'sine']);
    } else step.push([reed(root - 24), stepTime * 0.8, 0.08, 'square']);
    const note = heave[i % 12];
    if (note !== null) {
      step.push([reed(root + note - 12), stepTime * 1.3, 0.05, 'sawtooth', true]);
      if (layer >= 2) step.push([reed(root + note), stepTime * 1.3, 0.035, 'square', true]);
    }
    if (layer >= 1) {
      step.push([7000, stepTime * 0.4, sub === 0 ? 0.07 : 0.045, 'noise']);
      if (i % 6 === 3) step.push([1800, stepTime * 1.2, 0.26, 'noise']);
    }
    if (layer >= 2 && sub === 2) step.push([58, 0.10, 0.18, 'sine']);
    steps.push(step);
  }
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

// ── The Queen (L35 boss) ──────────────────────────────────────────────────────
// Her false exit plays `victory`, and the whole fight is that tune gone wrong: half speed,
// in A minor, over a heartbeat and a choir of voices that don't quite agree. 8 bars of 16
// steps; the tune takes 2 bars, so it comes round four times, each wrong in its own way.
//   'holes'  the heartbeat, the choir, and the tune on a music box
//   'claw'   quicker, with something creeping up underneath
//   'brood'  quicker again, and scuttling
//   'leash'  the heart pounds, a radio keys over the top and the tune is a roar. `mended`
//            (0-2, bolts broken) puts that many of its passes right, in major, up high
// queenFree() is the tune as it should be, slowly: `victory` itself follows it.

const QUEEN_TUNE = [[0, 0], [2, 4], [4, 7], [6, 4], [8, 12], [10, 7], [12, 4], [13, 0], [14, -5]]; // victory's: [step, semitones from A]
const QUEEN_WRONG = [
  (t) => t.map(([s, n]) => [s, n === 4 ? 3 : n]),                              // minor
  (t) => t.map(([s, n]) => [s, { 4: 3, 7: 6, 12: 13 }[n] ?? n]),               // its fifth and its peak have slipped
  (t) => t.map(([s, n]) => [s, { 4: 3, 7: 8 }[n] ?? n]),                       // reaching too far
  (t) => t.map(([, n], i) => [t[i][0], t[t.length - 1 - i][1]]).map(([s, n]) => [s, n === 4 ? 3 : n]), // backwards
];
const QUEEN_BARS = [[0, 3, 7], [0, 3, 7], [1, 5, 8], [0, 3, 6], [-4, 0, 3], [-4, 0, 5], [1, 5, 8], [-5, -1, 2]]; // chords, root first
const alien = (semitones) => 220 * Math.pow(2, semitones / 12); // semitones from A3

function queenSteps(stepTime, layer, mended = 0) {
  const leash = layer === 'leash';
  const steps = Array.from({ length: 128 }, () => []);
  const at = (i, ...note) => steps[i % 128].push(note);
  QUEEN_BARS.forEach((chord, bar) => {
    const root = chord[0];
    // The choir: each voice is two that beat against each other. They breathe between bars.
    const breath = stepTime * 15;
    chord.forEach((n, v) => {
      const vol = leash ? 0.024 : 0.026;
      at(bar * 16 + v, alien(n), breath - v * stepTime, vol, 'triangle', true); // they don't come in together
      at(bar * 16 + v, alien(n) * 1.012, breath - v * stepTime, vol * 0.8, 'sine', true);
      if (leash) at(bar * 16, alien(n - 12), breath, 0.012, 'sawtooth', true);
    });
    for (let s = 0; s < 16; s++) {
      const i = bar * 16 + s;
      // Lub-dub.
      const beat = leash ? 4 : 8;
      const dub = leash ? 2 : 3;
      if (s % beat === 0) {
        at(i, 58, 0.2, 0.3, 'sine');
        at(i, 116, 0.12, 0.09, 'triangle');
      } else if (s % beat === dub) {
        at(i, 49, 0.24, 0.2, 'sine');
        at(i, 98, 0.12, 0.05, 'triangle');
      }
      if (layer !== 'holes' && s % 4 === 2) { // creeping: up a half-step at a time, and back
        const creep = [0, 1, 2, 1][(s - 2) / 4];
        at(i, alien(root - 24 + creep), stepTime * 1.8, 0.07, 'sawtooth');
      }
      if (layer === 'brood') { // little legs
        const legs = [0, 3, 6, 7, 10, 13][(bar * 5 + s * 7) % 6];
        if (s % 8 !== 7 && (s + bar) % 3 !== 0) at(i, 5200 + 500 * (s % 3), stepTime * 0.3, 0.04, 'noise');
        if (s % 2 === 1) at(i, alien(root + legs + 24), stepTime * 0.5, 0.014, 'square');
      }
      if (leash) {
        at(i, alien(root - 24), stepTime * 0.8, s % 4 === 0 ? 0.07 : 0.03, 'square');
        if (s % 8 === 4) at(i, 2400, stepTime * 0.9, 0.13, 'noise');
        // The transmitter's beeps (playOrder), dropping out as the bolts go.
        if (bar % 2 === 1 && s >= 12 && s - 12 < 4 - mended) at(i, s % 2 ? 465 : 620, stepTime * 0.6, 0.022, 'square');
      }
    }
  });
  QUEEN_WRONG.forEach((wrong, pass) => {
    // Bolts mend the last pass first: the loop starts wrong and comes out right.
    const right = pass >= 4 - mended * 2;
    for (const [s, n] of right ? QUEEN_TUNE : wrong(QUEEN_TUNE)) {
      const i = pass * 32 + s * 2;
      const dur = stepTime * 3.4;
      if (leash && !right) {
        at(i, alien(n), stepTime * 1.8, 0.035, 'sawtooth', true);
        at(i, alien(n) * 1.01, stepTime * 1.8, 0.025, 'square', true);
      } else {
        at(i, alien(n + 12), dur, right ? 0.09 : 0.07, 'triangle');
        at(i, alien(n + 24) * (right ? 1 : 1.008), dur * 0.5, 0.022, 'sine'); // the music box needs tuning
        if (!right) at(i + 3, alien(n + 12) * 0.985, dur * 0.7, 0.022, 'triangle'); // and answers itself, flat
      }
    }
  });
  return steps;
}

// Two bars of A major: soft voices, a heart at rest, and the tune.
function queenFree(stepTime) {
  const steps = Array.from({ length: 32 }, () => []);
  const at = (i, ...note) => steps[i].push(note);
  [[-12, 0, 4, 7], [-7, 0, 5, 9]].forEach((chord, bar) => {
    for (const n of chord) at(bar * 16, alien(n), stepTime * 15.5, 0.034, 'triangle', true);
    at(bar * 16, alien(chord[2] + 12), stepTime * 15.5, 0.014, 'sine', true);
    at(bar * 16, 58, 0.25, 0.16, 'sine');
    at(bar * 16 + 3, 49, 0.3, 0.1, 'sine');
  });
  for (const [s, n] of QUEEN_TUNE) {
    at(s * 2, alien(n + 12), stepTime * 4, 0.1, 'triangle');
    at(s * 2, alien(n + 24), stepTime * 3, 0.03, 'sine');
  }
  return steps;
}

// ── Track definitions ─────────────────────────────────────────────────────────
//
// ── Admiral Maxim (L30 boss) ──────────────────────────────────────────────────
// A pompous march, sixteenth-note steps, 8 bars (128 steps), two chords a bar. It's in C
// minor while the fleet is his and C major when it's on the player's side, and his bugle
// calls (playBugle) match. One tune, five ways:
//   'parade' the speech: snare and tuba mark time, and a horn starts the tune and is cut off
//   'march'  the whole band: brass tune, oom-pah, parade snare, cymbals
//   'vex'    while a beacon has the fleet: her cheeky version, in major, on a piccolo with an echo
//   'alone'  the band has deserted: one snare, and him on the bugle, badly
//   'mutiny' the band is back, in major and louder, with a descant over the top

const MARCH_STEP = MAXIM.march.beat / 4;
const brass = (semitones) => 261.63 * Math.pow(2, semitones / 12); // semitones from C4
const MARCH_CHORDS = { // [bass root, bass fifth, ...chord]
  C: [-24, -17, 0, 4, 7], G: [-17, -22, -1, 2, 7], F: [-19, -24, 0, 5, 9],
  D7: [-22, -15, 0, 2, 6], E7: [-20, -13, -1, 2, 8], Am: [-15, -20, 0, 4, 9],
};
const MARCH_BARS = [['C', 'C'], ['G', 'C'], ['F', 'C'], ['D7', 'G'], ['C', 'C'], ['E7', 'Am'], ['F', 'C'], ['G', 'C']];
const MARCH_TUNE = [ // per bar: [step, semitones, steps long]
  [[0, 12, 3], [3, 12, 1], [4, 16, 4], [8, 19, 6], [14, 16, 2]],
  [[0, 17, 3], [3, 14, 1], [4, 11, 4], [8, 12, 6], [14, 7, 2]],
  [[0, 21, 3], [3, 21, 1], [4, 17, 4], [8, 19, 3], [11, 16, 1], [12, 12, 4]],
  [[0, 14, 2], [2, 16, 2], [4, 18, 4], [8, 19, 8]],
  [[0, 12, 3], [3, 12, 1], [4, 16, 4], [8, 19, 6], [14, 16, 2]],
  [[0, 20, 3], [3, 16, 1], [4, 23, 4], [8, 24, 6], [14, 21, 2]],
  [[0, 21, 3], [3, 17, 1], [4, 12, 2], [6, 14, 2], [8, 16, 3], [11, 12, 1], [12, 7, 4]],
  [[0, 14, 3], [3, 14, 1], [4, 11, 2], [6, 14, 2], [8, 12, 4], [12, 0, 3]],
];
// The same in C minor: the odd bar out goes to E♭ and A♭ where the major goes to E7 and Am.
const MINOR_CHORDS = {
  ...MARCH_CHORDS, C: [-24, -17, 0, 3, 7], F: [-19, -24, 0, 5, 8],
  E7: [-21, -14, -2, 3, 7], Am: [-16, -21, 0, 3, 8],
};
const toMinor = (semitones) => semitones - ([4, 9].includes(semitones % 12) ? 1 : 0); // E and A go flat
const MINOR_TUNE = MARCH_TUNE.map(bar => bar.map(([s, note, len]) => [s, toMinor(note), len]));
MINOR_TUNE[5] = [[0, 19, 3], [3, 15, 1], [4, 22, 4], [8, 24, 6], [14, 20, 2]];
const MARCH_SNARE = { 0: 1, 3: 0.4, 4: 1, 6: 0.5, 8: 1, 10: 0.4, 11: 0.4, 12: 1, 14: 0.6, 15: 0.4 }; // step: accent

function maximSteps(stepTime, layer) {
  const full   = layer === 'march' || layer === 'mutiny';
  const mutiny = layer === 'mutiny';
  const ours   = layer === 'vex' || mutiny; // whose side the fleet is on
  const chords = ours ? MARCH_CHORDS : MINOR_CHORDS;
  const tune   = ours ? MARCH_TUNE : MINOR_TUNE;
  const steps = Array.from({ length: 128 }, () => []);
  const at = (i, ...note) => steps[i % 128].push(note);
  MARCH_BARS.forEach((names, bar) => {
    for (let s = 0; s < 16; s++) {
      const i = bar * 16 + s;
      const [root, fifth, ...chord] = chords[names[s < 8 ? 0 : 1]];

      // Snare, with a roll into every fourth bar's end.
      const roll = bar % 4 === 3 && s >= 8;
      const accent = roll ? 0.35 + (s - 8) * 0.08 : MARCH_SNARE[s];
      if (accent) {
        const vol = accent * { parade: 0.09, march: 0.13, vex: 0.07, alone: 0.1, mutiny: 0.15 }[layer];
        at(i, 2600, stepTime * 0.9, vol, 'noise');
        at(i, 190, stepTime * 0.5, vol * 0.4, 'triangle');
      }
      if (layer === 'alone') continue;

      if (layer === 'vex') { // a bouncing bass, and claps
        if (s % 2 === 0) at(i, brass(root + (s % 4 ? 12 : 0)), stepTime * 1.2, 0.1, 'square');
        if (s === 4 || s === 12) at(i, 1500, stepTime * 0.9, 0.16, 'noise');
        if (s % 4 === 2) at(i, 8000, stepTime * 0.4, 0.05, 'noise');
        continue;
      }
      // Oom (tuba and bass drum) on the beat, pah (horns) off it.
      if (s % 4 === 0) {
        const low = brass(s % 8 ? fifth : root);
        at(i, low, stepTime * 2.6, full ? 0.2 : 0.14, 'triangle');
        at(i, low, stepTime * 2, full ? 0.05 : 0.03, 'sawtooth');
        if (s % 8 === 0) at(i, 55, 0.16, full ? 0.28 : 0.16, 'sine');
      }
      if (full && s % 4 === 2) for (const n of chord) at(i, brass(n), stepTime * 1.2, 0.022, 'sawtooth');
      if (full && s === 0 && bar % (mutiny ? 2 : 4) === 0) at(i, 6000, 0.9, 0.1, 'noise'); // cymbals
      if (mutiny && s % 2 === 0) at(i, brass(chord[(s / 2) % 3] + 24), stepTime * 1.6, 0.02, 'square'); // descant
    }

    for (const [s, note, len] of tune[bar]) {
      const i = bar * 16 + s;
      const dur = len * stepTime * 0.9;
      if (full) {
        at(i, brass(note), dur, 0.034, 'sawtooth', true);
        at(i, brass(note) * 1.005, dur, 0.022, 'square', true);
        at(i, brass(note - 12), dur, 0.05, 'triangle', true);
        if (mutiny) at(i, brass(note + 12), dur, 0.03, 'triangle', true);
      } else if (layer === 'vex') {
        at(i, brass(note + 12), Math.min(dur, stepTime * 1.6), 0.075, 'triangle');
        at(i, brass(note + 12), stepTime * 0.8, 0.018, 'square');
        if (len >= 3) at(i + 3, brass(note + 12), stepTime * 1.2, 0.025, 'triangle'); // echo
      } else if (layer === 'parade') {
        if (bar % 4 === 3 && s < 4) at(i, brass(tune[0][s ? 1 : 0][1]), dur, 0.04, 'triangle', true); // so far and no further
      } else if (bar < 4) { // alone: four bars of it, then he needs a breath
        const flat = bar % 2 === 1 && s === 4 ? -1 : 0; // cracks the high one
        at(i, brass(note + flat), dur, 0.03, 'square', true);
        at(i, brass(note + flat) * 1.018, dur, 0.022, 'sawtooth', true);
      }
    }
  });
  return steps;
}

// Each step is an array of note tuples: [freq, dur, vol, type, held].
// An empty array [] is a rest. Steps loop continuously while the track plays.
// Optional: `group`, tracks that swap without losing their place (versions of one piece,
// with the same number of steps; the tempo may differ), and `beat` (steps) and `bar` (beats), for musicClock().

// The Original (L40): the player's own theme (`playing`: E C D E over a heartbeat), handled by a
// machine. Four passes of 32 sixteenths. Everything is in semitones from A3.
//   mirror  the tune and its reflection, turned through the middle as he is: upside down and backwards
//   loose   the tether is off, and so is the reflection
//   hunt    the printer plays it: no feeling, every note stuttered, and an echo behind it
//   turn    his own: for once the tune gets past its four notes, and climbs
export const CAPTAIN_THEME = [[4, 7], [12, 3], [20, 5], [28, 7]]; // [step, semitones]
export const MIRROR_AXIS = -1; // the pitch it's reflected through
const captain = (semitones) => 220 * Math.pow(2, semitones / 12);
const CAPTAIN_ROOTS = [-24, -28, -26, -29]; // Am F G E
const CAPTAIN_CLIMB = [[7, 3, 5, 7], [8, 5, 7, 8], [10, 7, 8, 10], [12, 8, 10, 11]]; // a step higher each pass
const PRINT_HEAD = [1, 1, 1, 0, 1, 1, 0, 0, 1, 1, 1, 1, 0, 0, 1, 0];

export const reflectTune = (notes, length) =>
  notes.map(([step, n]) => [(length - step) % length, 2 * MIRROR_AXIS - n]);

function originalSteps(stepTime, layer) {
  const L = 128;
  const steps = Array.from({ length: L }, () => []);
  const at = (i, ...note) => steps[((i % L) + L) % L].push(note);
  const passes = (tune) => [0, 1, 2, 3].flatMap(p => tune(p).map(([s, n]) => [p * 32 + s, n]));
  const turn = layer === 'turn', hunt = layer === 'hunt', loose = layer === 'loose';

  for (let i = 0; i < L; i++) {
    const s = i % 16, root = CAPTAIN_ROOTS[Math.floor(i / 32)];
    // The theme's heartbeat, root and fifth, over a kick.
    if (s % 8 === 0) at(i, captain(root + (s === 8 ? 7 : 0)), stepTime * 1.7, loose ? 0.1 : 0.15, 'square');
    if (s % (hunt || turn ? 4 : 8) === 0) {
      at(i, 58, 0.16, 0.28, 'sine');
      at(i, 116, 0.08, 0.08, 'triangle');
    }
    if (turn) { // running
      if (s % 2 === 0) at(i, captain(root + [0, 0, 12, 0, 7, 0, 12, 7][s / 2]), stepTime * 1.5, 0.075, 'sawtooth');
      if (s % 8 === 4) at(i, 1700, stepTime * 1.3, 0.13, 'noise');
      if (s % 4 === 2) at(i, 6500, stepTime * 0.4, 0.035, 'noise');
    } else if (!loose || s % 8 === 6) { // a sixteenth-note murmur; adrift, only its last note
      if (s % 2 === 0 && s % 8 !== 0) at(i, captain(root + 12 + (s % 4 ? 0 : 7)), stepTime * 0.8, 0.045, 'square');
    }
    // The print head. It has stopped printing by the time he turns on it.
    if (!turn && !loose && PRINT_HEAD[s]) at(i, i % 32 < 16 ? 3600 : 4300, stepTime * 0.35, hunt ? 0.045 : 0.03, 'noise');
    if (loose && s % 4 === 0) at(i, 2600, stepTime * 0.3, 0.03, 'noise'); // searching
  }

  if (turn) {
    CAPTAIN_CLIMB.forEach((notes, p) => notes.forEach((n, k) => {
      const i = p * 32 + k * 8;
      at(i, captain(n + 12), stepTime * 6.5, 0.085, 'triangle', true);
      at(i, captain(n), stepTime * 6.5, 0.045, 'sawtooth', true);
      at(i, captain(n + 12) * 1.004, stepTime * 6.5, 0.02, 'square', true);
      at(i + 6, captain(notes[(k + 1) % 4] + 12), stepTime * 1.6, 0.05, 'triangle'); // leaning into the next
    }));
  } else if (hunt) {
    for (const [i, n] of passes(() => CAPTAIN_THEME)) {
      for (let k = 0; k < 4; k++) {
        at(i + k, captain(n + 12), stepTime * 0.6, 0.055 - k * 0.008, 'square');
        at(i + k + 12, captain(n + 24), stepTime * 0.5, 0.016, 'square'); // the copy, behind
      }
      at(i, captain(n + 6), stepTime * 3, 0.022, 'sawtooth'); // a tritone under it
    }
  } else {
    // Each note and its fading repeat, so that the reflection swells into its notes, like a tape reversed.
    const voice = passes(() => CAPTAIN_THEME);
    for (const [i, n] of voice) {
      at(i, captain(n + 12), stepTime * 5, 0.08, 'triangle');
      at(i + 3, captain(n + 12), stepTime * 2.5, 0.03, 'triangle');
    }
    if (!loose) for (const [i, n] of reflectTune(voice, L)) {
      at(i - 3, captain(n), stepTime * 2.5, 0.025, 'sawtooth');
      at(i, captain(n), stepTime * 5, 0.055, 'sawtooth', true);
      at(i, captain(n) * 1.008, stepTime * 5, 0.03, 'square', true);
    }
  }
  return steps;
}

// The heal, exactly as long as it takes: the printer's arpeggio creeps up a semitone at a time while
// the tune lies under it, slow and out of tune.
const HEAL_STEPS = 96;
const HEAL_STEP = (ORIGINAL.heal.reelTime + ORIGINAL.heal.time) / HEAL_STEPS;
function originalHeal(stepTime) {
  const steps = Array.from({ length: HEAL_STEPS }, () => []);
  for (let i = 0; i < HEAL_STEPS; i++) {
    const up = Math.floor(i / 8);
    const swell = 0.018 + 0.03 * i / HEAL_STEPS;
    steps[i].push([captain(up + [0, 3, 6, 9][i % 4]), stepTime * 0.7, swell, 'square']);
    if (i % 8 === 0) steps[i].push([captain(up - 24), stepTime * 7, 0.09, 'triangle', true]);
    if (i % 16 === 0) steps[i].push([58, 0.22, 0.24, 'sine']);
    if (PRINT_HEAD[i % 16]) steps[i].push([3600 + up * 120, stepTime * 0.35, 0.035, 'noise']);
    if (i % 24 === 0) {
      const n = CAPTAIN_THEME[i / 24][1];
      steps[i].push([captain(n) * 0.985, stepTime * 20, 0.05, 'triangle', true], [captain(n) * 1.01, stepTime * 20, 0.03, 'sine', true]);
    }
  }
  return steps;
}

// The end: the same four notes, the right way round and in no hurry, over chords that at last turn
// them towards home (F Am G C, then Dm F G C).
function originalEnd(stepTime) {
  const steps = Array.from({ length: 32 }, () => []);
  const chords = [[-16, -9, 0], [-12, -5, 0], [-14, -7, -2], [-21, -9, -5], [-19, -7, 0], [-16, -4, 0], [-14, -7, -2], [-21, -9, -2]];
  chords.forEach((chord, k) => {
    const n = CAPTAIN_THEME[k % 4][1];
    for (const c of chord) steps[k * 4].push([captain(c), stepTime * 4.4, 0.04, 'triangle', true]);
    steps[k * 4].push([captain(n), stepTime * 3.8, 0.1, 'triangle'], [captain(n + 12), stepTime * 3, 0.028, 'sine']);
    steps[k * 4 + 2].push([captain(chord[2] + 12), stepTime * 1.8, 0.02, 'sine']);
  });
  return steps;
}

// The Architect (L45): music that gets built. Everything stands on one ground bass, four bars going
// down (Gm F E♭ D), which never stops while his ship does. Two passes of it to the loop, 128
// sixteenths. Everything is in semitones from G3.
//   0-5      on the way in, each checkpoint adds a floor and takes nothing away
//   core     the finished building: heavier, quicker, the clock now an alarm
//   exposed  the same with the shield down: running bass, drums on every beat
const stone = (semitones) => 196 * Math.pow(2, semitones / 12);
export const GROUND = [[-12, 0, 3, 7], [-14, -2, 2, 5], [-16, -4, 0, 3], [-17, -1, 2, 7]]; // bass, then the chord
// Two tunes that fit over the ground and each other: he plays them as a round. [step, semitones, steps long]
const STONES = [ // slow, laid one at a time
  [[0, 0, 8], [8, 3, 4], [12, 7, 4]], [[0, 5, 8], [8, 2, 4], [12, 5, 4]],
  [[0, 3, 8], [8, 0, 4], [12, 3, 4]], [[0, 2, 8], [8, -1, 4], [12, 2, 4]],
];
const SPIRES = [ // and what goes on top of them
  [[0, 12, 4], [4, 10, 2], [6, 12, 2], [8, 14, 4], [12, 15, 4]], [[0, 14, 6], [6, 12, 2], [8, 10, 8]],
  [[0, 12, 6], [6, 10, 2], [8, 8, 4], [12, 7, 4]], [[0, 14, 6], [6, 12, 2], [8, 11, 8]],
];
const DRAUGHTING = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0, 2, 1, 3]; // which chord note the machinery is on

function architectSteps(stepTime, layer) {
  const L = 128;
  const steps = Array.from({ length: L }, () => []);
  const at = (i, ...note) => steps[i % L].push(note);
  const core = layer === 'core' || layer === 'exposed', exposed = layer === 'exposed';
  const floor = core ? 5 : layer;

  for (let i = 0; i < L; i++) {
    const s = i % 16;
    const [bass, ...chord] = GROUND[Math.floor(i / 16) % 4];
    // The foundation.
    if (s === 0) {
      at(i, stone(bass), stepTime * 15, core ? 0.1 : 0.08, 'triangle', true);
      at(i, stone(bass) * 1.004, stepTime * 15, core ? 0.035 : 0.022, 'sawtooth', true);
      at(i, 52, 0.4, 0.26, 'sine'); // a stone set down
    }
    // The clock in the drawing office; in the reactor, an alarm.
    if (s % 4 === 0) at(i, s === 0 ? 5200 : 4200, stepTime * 0.3, 0.06, 'noise');
    if (core && s % 8 === 0) at(i, stone(s ? 23 : 24), stepTime * 2.4, 0.026, 'square');

    if (floor >= 1 && !exposed) { // machinery
      const n = [...chord, chord[0] + 12][DRAUGHTING[s]];
      at(i, stone(n), stepTime * 0.7, s % 4 ? 0.026 : 0.04, 'square');
    }
    if (floor >= 2) { // the trams: a kick, and wheels over the joints
      if (s % 8 === 0 || (exposed && s % 4 === 0)) at(i, 60, 0.15, 0.24, 'sine');
      if (s % 8 === 3 || s % 8 === 4) at(i, 900, stepTime * 0.5, 0.07, 'noise');
      if (s % 4 === 2) at(i, 7000, stepTime * 0.4, 0.03, 'noise');
      if (s % 4 === 2) at(i, stone(bass), stepTime * 1.4, 0.07, 'square');
    }
    if (floor >= 5) { // drums, and a hammer on the last beat of every other bar
      if (s === 4 || s === 12) { at(i, 1900, stepTime * 1.3, core ? 0.16 : 0.12, 'noise'); at(i, 185, stepTime * 0.6, 0.05, 'triangle'); }
      if (i % 64 >= 60) at(i, 1900, stepTime * 0.8, 0.06 + 0.02 * (i % 4), 'noise');
      if (i % 32 === 28) { at(i, 1245, 0.35, 0.035, 'triangle'); at(i, 1865, 0.25, 0.022, 'triangle'); }
    }
    if (exposed && s % 2 === 0) at(i, stone(bass + [0, 0, 12, 0, 7, 0, 12, 10][s / 2]), stepTime * 1.5, 0.075, 'sawtooth');
  }

  // The round: one voice from the shaft, the other four bars behind it from the top.
  const voice = (tune, start, sound) => tune.forEach((bar, b) => bar.forEach(([s, n, len]) => sound((start + b) * 16 + s, n, len * stepTime * 0.92)));
  const low = (i, n, dur) => {
    at(i, stone(n), dur, core ? 0.05 : 0.036, 'sawtooth', true);
    at(i, stone(n) * 1.005, dur, core ? 0.03 : 0.02, 'square', true);
  };
  const high = (i, n, dur) => {
    at(i, stone(n + 12), dur, core ? 0.075 : 0.06, 'triangle', true);
    if (core) at(i, stone(n), dur, 0.034, 'sawtooth', true);
  };
  if (floor >= 3) { voice(STONES, 0, low); voice(SPIRES, 4, high); }
  if (floor >= 4) { voice(SPIRES, 0, high); voice(STONES, 4, low); }
  return steps;
}

// The race out: his ground bass at a run, the tune in pieces over it and a siren. One pass, 64
// sixteenths. `up`: semitones higher, for each turn of the tunnel.
function architectFall(stepTime, up) {
  const steps = Array.from({ length: 64 }, () => []);
  for (let i = 0; i < 64; i++) {
    const s = i % 16, bar = Math.floor(i / 16);
    const at = (...note) => steps[i].push(note);
    const [bass, ...chord] = GROUND[bar].map(n => n + up);
    at(stone(bass + [0, 12, 0, 7][s % 4]), stepTime * 0.95, s % 4 ? 0.11 : 0.18, 'square');
    if (s % 4 === 0) at(58, 0.13, 0.27, 'sine');
    if (s % 8 === 4) at(1800, stepTime * 1.5, 0.15, 'noise');
    if (s % 2 === 1) at(7000, stepTime * 0.4, 0.035, 'noise');
    if (s % 8 === 0) at(stone(up + (s ? 18 : 24)), stepTime * 6, 0.02, 'square', true); // the siren, a tritone apart
    if (s % 3 === 0) for (const n of chord) at(stone(n + 12), stepTime * 1.4, 0.022, 'sawtooth');
    for (const [t, n, len] of SPIRES[bar]) {
      if (t !== s) continue;
      at(stone(n + up + 12), len * stepTime * 0.9, 0.06, 'triangle', true);
      at(stone(n + up), len * stepTime * 0.9, 0.045, 'sawtooth', true);
    }
  }
  return steps;
}

// The whole of it, seen at last: the ground once more, one vast chord at a time, each wider than the
// one before. It lasts until the ship breaks up, which cuts it off before it can come home.
const WHOLE_STEPS = 16;
const WHOLE_STEP = DREADNOUGHT.finale.breakAt / WHOLE_STEPS;
function architectWhole(stepTime) {
  const steps = Array.from({ length: WHOLE_STEPS }, () => []);
  GROUND.forEach(([bass, ...chord], k) => {
    const at = (s, ...note) => steps[k * 4 + s].push(note);
    const dur = stepTime * 3.95, vol = 0.6 + 0.13 * k;
    at(0, stone(bass), dur, 0.15 * vol, 'triangle', true);
    at(0, stone(bass) * 1.004, dur, 0.06 * vol, 'sawtooth', true);
    at(0, 50, 0.9, 0.3, 'sine');
    for (let octave = 0; octave <= Math.min(k, 2); octave++) {
      for (const n of chord) at(0, stone(n + octave * 12), dur, (0.045 - octave * 0.01) * vol, octave ? 'triangle' : 'sawtooth', true);
    }
    for (const [s, n, len] of STONES[k]) at(s / 4, stone(n + 12), len / 4 * stepTime * 0.95, 0.07 * vol, 'triangle', true);
  });
  return steps;
}

const CHOIR = { stepTime: INQUISITOR.hymn.beat / 2, group: 'choir', beat: 2, bar: 4 };

const TUG_STEP = TUG_BEAT / 3, TUG_FAST = TUG_STEP * TUG.overclock;

const MARCH = { stepTime: MARCH_STEP, group: 'march', beat: 4, bar: 4 };

// ── The Truth Engine (L50) ────────────────────────────────────────────────────
// It has no tune of its own. It writes other people's: a machine typing out scraps of the bosses'
// themes and the player's, all bent into A minor over a bass that never quite resolves (Am F B♭ E).
// Eight bars of sixteenths, and the versions swap without losing their place.
//   'base'  the scraps, one bar on and one bar off, with the player's theme played backwards
//   'rock'  as a rock: heavy and slow on its feet, the theme an octave down
//   'still' time only moves when they do: a tick, and the theme hung out like glass. No pulse
//   'hole'  a line that falls for ever and never gets any lower
//   0 … 3   the free-for-all: the player's theme at last, over a running bass, and another voice
//           in canon for each past self
//   'you'   the player is the Engine: the theme upside down underneath, the right way up against it
//   'end'   the shell is off: every voice at once, over chords that do resolve (F G Am C)
const TRUTH_ROOTS = [-24, -28, -23, -29];
const TRUTH_END_ROOTS = [-28, -26, -24, -21];
const TRUTH_SCRAPS = [ // bars 1, 3, 5 and 7: [step, semitones from A3, steps long]
  MINOR_TUNE[0].map(([s, n, len]) => [s, n - 12, len]),    // Maxim's march
  STONES[0],                                               // the Architect's round
  QUEEN_TUNE.map(([s, n]) => [s, n === 4 ? 3 : n, 1.5]),   // the Queen's, minor
  [[0, 12, 3], [3, 7, 3], [6, 8, 2], [8, 3, 6]],           // and a hymn, more or less
];

function truthSteps(stepTime, layer) {
  const L = 128;
  const steps = Array.from({ length: L }, () => []);
  const at = (i, ...note) => steps[((i % L) + L) % L].push(note);
  const end = layer === 'end', voices = end ? 3 : typeof layer === 'number' ? layer : -1, open = voices >= 0;
  const passes = (tune) => [0, 1, 2, 3].flatMap(p => tune.map(([s, n]) => [p * 32 + s, n]));

  for (let i = 0; i < L; i++) {
    const s = i % 16, root = (end ? TRUTH_END_ROOTS : TRUTH_ROOTS)[Math.floor(i / 32)];
    // The type wheel, and the bell at the end of each line.
    if (!open && layer !== 'still' && PRINT_HEAD[(s * 5) % 16]) at(i, s % 3 ? 5200 : 3900, stepTime * 0.3, 0.035, 'noise');
    if (!open && i % 32 === 31) at(i, 1865, 0.5, 0.03, 'triangle');

    if (layer === 'base' || layer === 'you') {
      if (s === 0) at(i, captain(root), stepTime * 15, 0.09, 'triangle', true);
      if (s === 0) at(i, captain(root + 6) * 1.005, stepTime * 15, 0.02, 'sawtooth', true); // a tritone, faint
      if (s % 8 === 0) at(i, 55, 0.2, 0.26, 'sine');
    }
    if (layer === 'you') {
      if (s % 4 === 2) at(i, captain(root), stepTime * 1.6, 0.08, 'sawtooth');
      if (s === 4 || s === 12) at(i, 1500, stepTime * 1.4, 0.12, 'noise');
    }
    if (layer === 'rock') {
      if (s === 0 || s === 6 || s === 8 || s === 14) at(i, s % 8 ? 62 : 48, 0.28, s % 8 ? 0.16 : 0.28, 'sine');
      if (s === 0 || s === 8) at(i, 420, stepTime * 2.5, 0.1, 'noise'); // stone on stone
      if (s % 4 === 0) at(i, captain(root), stepTime * 3, 0.08, 'sawtooth');
    }
    if (layer === 'still') {
      if (s === 0 || s === 8) at(i, s ? 6200 : 7400, stepTime * 0.3, 0.05, 'noise');
      if (i % 32 === 0) for (const n of [0, 7, 14]) at(i, captain(root + 24 + n), stepTime * 30, 0.02, 'sine', true);
    }
    if (layer === 'hole') {
      if (s === 0) at(i, captain(-24), stepTime * 15.5, 0.1, 'triangle', true);
      if (s === 0 || s === 3) at(i, 44, 0.35, s ? 0.14 : 0.24, 'sine');
      // The same line in four octaves, each fading in at the top and out at the bottom.
      if (i % 4 === 0) for (let o = 0; o < 4; o++) {
        const down = o * 12 + i / L * 12; // a whole octave by the end: where the next one started
        const loud = Math.sin(Math.PI * down / 48);
        if (loud > 0.05) at(i, captain(30 - down), stepTime * 3.8, 0.05 * loud, 'sawtooth', true);
      }
    }
    if (open) {
      if (s % 4 === 0) { at(i, 58, 0.15, 0.27, 'sine'); at(i, 116, 0.08, 0.07, 'triangle'); }
      if (s === 4 || s === 12) at(i, 1800, stepTime * 1.3, 0.13, 'noise');
      if (s % 4 === 2) at(i, 6800, stepTime * 0.4, 0.035, 'noise');
      if (s % 2 === 0) at(i, captain(root + [0, 0, 12, 0, 7, 0, 12, 7][s / 2]), stepTime * 1.5, 0.075, 'sawtooth');
      if (end && s === 0) for (const n of [24, 28, 31]) at(i, captain(root + (n === 28 && root === -24 ? 27 : n)), stepTime * 15, 0.022, 'triangle', true);
    }
  }

  const theme = passes(CAPTAIN_THEME);
  if (layer === 'base') {
    TRUTH_SCRAPS.forEach((bar, b) => bar.forEach(([s, n, len]) => {
      at(b * 32 + s, captain(n), stepTime * len, 0.05, 'square');
      at(b * 32 + s + 1, captain(n) * 1.01, stepTime * len, 0.022, 'sawtooth'); // smudged
    }));
    for (const [i, n] of theme) if (i % 32 >= 16) at(L - i + 16, captain(n + 12), stepTime * 5, 0.06, 'triangle', true);
  }
  if (layer === 'rock') for (const [i, n] of theme) at(i, captain(n - 12), stepTime * 6, 0.09, 'sawtooth', true);
  if (layer === 'still') for (const [i, n] of theme) {
    at(i, captain(n + 24), stepTime * 9, 0.045, 'sine');
    at(i + 5, captain(n + 24) * 1.006, stepTime * 7, 0.018, 'sine');
  }
  if (layer === 'hole') for (const [i, n] of theme) at(i, captain(n), stepTime * 6, 0.045, 'triangle', true);
  if (layer === 'you') {
    for (const [i, n] of reflectTune(theme, L)) {
      at(i, captain(n), stepTime * 6, 0.075, 'sawtooth', true);
      at(i, captain(n) * 1.006, stepTime * 6, 0.035, 'square', true);
    }
    for (const [i, n] of theme) at(i, captain(n + 24), stepTime * 2, 0.04, 'square'); // them, coming for you
  }
  if (open) {
    const sounds = [['triangle', 12, 0.09], ['square', 12, 0.034], ['triangle', 24, 0.045], ['sawtooth', 0, 0.045]];
    for (let v = 0; v <= voices; v++) {
      const [type, up, vol] = sounds[v];
      for (const [i, n] of theme) at(i + v * 2, captain(n + up), stepTime * (v ? 3.5 : 6), vol, type, !v); // each a little behind the last
    }
  }
  return steps;
}

// Home: the first music in the game (introCalm), and the player's theme come back to sit on top of it.
function homeSteps(stepTime) {
  const steps = Array.from({ length: 32 }, () => []);
  const bars = [[[F2, 0.06], [A3, 0.045], [C4, 0.04], [E4, 0.035]], [[C2, 0.06], [G3, 0.045], [B3, 0.04], [E4, 0.035]]];
  for (let i = 0; i < 32; i++) {
    const [bass, ...chord] = bars[Math.floor(i / 8) % 2];
    if (i % 8 === 0) steps[i].push([bass[0], stepTime * 7.5, bass[1], 'triangle', true]);
    const [f, vol] = chord[[0, 1, 2, 1][i % 4]];
    steps[i].push([f, stepTime * 1.4, vol, 'sine']);
  }
  CAPTAIN_THEME.forEach(([, n], k) => {
    steps[8 + k * 4].push([captain(n + 12), stepTime * 3.8, 0.075, 'triangle'], [captain(n + 24), stepTime * 3, 0.015, 'sine']);
  });
  steps[24].push([captain(10), stepTime * 3.5, 0.06, 'triangle']); // G, and home to C
  steps[28].push([captain(15), stepTime * 4, 0.07, 'triangle']);
  return steps;
}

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

  // The Tug's fight (BOSS.roster.tug): the foghorn, the shanty in time with its field
  // (120 BPM, 171 after 66%), then the runaway at 33%, with 0-2 more layers.
  bossTug:         { stepTime: TUG_STEP, steps: tugFoghorn(TUG_STEP) },
  bossTugHaul:     { stepTime: TUG_STEP, group: 'shanty', beat: 3, bar: 2, steps: tugSteps(TUG_STEP, 'haul') },
  bossTugRowdy:    { stepTime: TUG_FAST, group: 'shanty', beat: 3, bar: 2, steps: tugSteps(TUG_FAST, 'rowdy') },
  bossTugRunaway:  { stepTime: TUG_FAST, group: 'runaway', steps: tugRunaway(TUG_FAST, 0) },
  bossTugRunaway1: { stepTime: TUG_FAST, group: 'runaway', steps: tugRunaway(TUG_FAST, 1) },
  bossTugRunaway2: { stepTime: TUG_FAST, group: 'runaway', steps: tugRunaway(TUG_FAST, 2) },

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

  // Admiral Maxim's fight (BOSS.roster.maxim): the speech, the fight, a beacon's hijack, the
  // last stand and the mutiny. 120 BPM. He picks the track as the fight goes.
  bossMaxim:       { ...MARCH, steps: maximSteps(MARCH_STEP, 'parade') },
  bossMaximMarch:  { ...MARCH, steps: maximSteps(MARCH_STEP, 'march') },
  bossMaximVex:    { ...MARCH, steps: maximSteps(MARCH_STEP, 'vex') },
  bossMaximAlone:  { ...MARCH, steps: maximSteps(MARCH_STEP, 'alone') },
  bossMaximMutiny: { ...MARCH, steps: maximSteps(MARCH_STEP, 'mutiny') },

  // The Queen's fight (BOSS.roster.queen): the holes, the claw at 70%, the brood at 40%, the
  // leash with 0-2 bolts broken, and free. Heartbeats: 38 → 44 → 50, then 107 a minute.
  bossQueen:       { stepTime: 0.2,  group: 'queen', steps: queenSteps(0.2, 'holes') },
  bossQueenClaw:   { stepTime: 0.17, group: 'queen', steps: queenSteps(0.17, 'claw') },
  bossQueenBrood:  { stepTime: 0.15, group: 'queen', steps: queenSteps(0.15, 'brood') },
  bossQueenLeash:  { stepTime: 0.14, group: 'queen', steps: queenSteps(0.14, 'leash', 0) },
  bossQueenLeash1: { stepTime: 0.14, group: 'queen', steps: queenSteps(0.14, 'leash', 1) },
  bossQueenLeash2: { stepTime: 0.14, group: 'queen', steps: queenSteps(0.14, 'leash', 2) },
  bossQueenFree:   { stepTime: 0.18, steps: queenFree(0.18) },

  // The Original's fight (BOSS.roster.original): the Mirror, the tether off, the hunt, turning on the
  // printer; the heal, which starts from the top; and the end, which plays on until the player leaves.
  bossOriginal:      { stepTime: 0.125, group: 'original', steps: originalSteps(0.125, 'mirror') },
  bossOriginalLoose: { stepTime: 0.125, group: 'original', steps: originalSteps(0.125, 'loose') },
  bossOriginalHunt:  { stepTime: 0.115, group: 'original', steps: originalSteps(0.115, 'hunt') },
  bossOriginalTurn:  { stepTime: 0.105, steps: originalSteps(0.105, 'turn') },
  bossOriginalHeal:  { stepTime: HEAL_STEP, steps: originalHeal(HEAL_STEP) },
  bossOriginalEnd:   { stepTime: 0.42, steps: originalEnd(0.42) },

  // The Architect's fight (BOSS.roster.architect): a floor for each checkpoint on the way in, the
  // reactor shielded and exposed; the race out, a key higher at every turn; the whole ship in view.
  bossArchitect:        { stepTime: 0.125, group: 'architect', steps: architectSteps(0.125, 0) },
  bossArchitect1:       { stepTime: 0.125, group: 'architect', steps: architectSteps(0.125, 1) },
  bossArchitect2:       { stepTime: 0.125, group: 'architect', steps: architectSteps(0.125, 2) },
  bossArchitect3:       { stepTime: 0.125, group: 'architect', steps: architectSteps(0.125, 3) },
  bossArchitect4:       { stepTime: 0.125, group: 'architect', steps: architectSteps(0.125, 4) },
  bossArchitect5:       { stepTime: 0.125, group: 'architect', steps: architectSteps(0.125, 5) },
  bossArchitectCore:    { stepTime: 0.115, group: 'architect', steps: architectSteps(0.115, 'core') },
  bossArchitectExposed: { stepTime: 0.107, group: 'architect', steps: architectSteps(0.107, 'exposed') },
  bossArchitectFall:    { stepTime: 0.095, group: 'architectFall', steps: architectFall(0.095, 0) },
  bossArchitectFall1:   { stepTime: 0.095, group: 'architectFall', steps: architectFall(0.095, 2) },
  bossArchitectFall2:   { stepTime: 0.095, group: 'architectFall', steps: architectFall(0.095, 3) },
  bossArchitectFall3:   { stepTime: 0.095, group: 'architectFall', steps: architectFall(0.095, 5) },
  bossArchitectWhole:   { stepTime: WHOLE_STEP, steps: architectWhole(WHOLE_STEP) },

  // The Truth Engine's fight (BOSS.roster.truth, TRUTH.music): between warps, a version for each warp,
  // the free-for-all with 0-3 past selves, the player as the Engine, and the heart.
  bossTruth:      { stepTime: 0.13, group: 'truth', steps: truthSteps(0.13, 'base') },
  bossTruthRock:  { stepTime: 0.13, group: 'truth', steps: truthSteps(0.13, 'rock') },
  bossTruthStill: { stepTime: 0.13, group: 'truth', steps: truthSteps(0.13, 'still') },
  bossTruthHole:  { stepTime: 0.13, group: 'truth', steps: truthSteps(0.13, 'hole') },
  bossTruthOpen:  { stepTime: 0.11, group: 'truth', steps: truthSteps(0.11, 0) },
  bossTruthOpen1: { stepTime: 0.11, group: 'truth', steps: truthSteps(0.11, 1) },
  bossTruthOpen2: { stepTime: 0.11, group: 'truth', steps: truthSteps(0.11, 2) },
  bossTruthOpen3: { stepTime: 0.11, group: 'truth', steps: truthSteps(0.11, 3) },
  bossTruthYou:   { stepTime: 0.12, group: 'truth', steps: truthSteps(0.12, 'you') },
  bossTruthEnd:   { stepTime: 0.1,  group: 'truth', steps: truthSteps(0.1, 'end') },

  // The dock, after L50 (src/ending.js). 32 steps, 14.4 s.
  home: { stepTime: 0.45, steps: homeSteps(0.45) },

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
  if (carryOn) _startedAt = _nextStepAt - _stepIndex * TRACKS[name].stepTime; // the tempo may have changed
  else {
    _stepIndex  = 0;
    _nextStepAt = _startedAt = ac().currentTime + 0.05;
  }
  _tick();
}

// Where `name` has got to, for things that move in time with it: { time, beat, bar }, all
// in seconds, and seek(time) to move it. Null if it isn't the track playing, has no beat, or there is no sound.
export function musicClock(name) {
  const track = TRACKS[name];
  if (!track?.beat || _currentTrack !== name || _ctx?.state !== 'running') return null;
  const time = _ctx.currentTime - _startedAt;
  const beat = track.beat * track.stepTime;
  return time < 0 ? null : { time, beat, bar: beat * track.bar, seek: _seek };
}

// Jump the current track to `time` s from its start.
function _seek(time) {
  const track = TRACKS[_currentTrack];
  const loop = track.steps.length * track.stepTime;
  const at = ((time % loop) + loop) % loop;
  _startedAt  = _ctx.currentTime - at;
  _stepIndex  = Math.ceil(at / track.stepTime);
  _nextStepAt = _startedAt + _stepIndex * track.stepTime;
}

// The track playing, or null.
export function currentMusic() {
  return _currentTrack;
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
