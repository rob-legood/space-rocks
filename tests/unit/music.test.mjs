// Unit tests for the track data (src/music.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, CAPTAIN_THEME, MIRROR_AXIS, reflectTune } from '../../src/music.js';
import { BOSS, DREADNOUGHT, INQUISITOR, MAXIM, ORIGINAL, TUG, TRUTH, TRUTH_FINALE, ENDING } from '../../src/config.js';

test('every track is made of playable notes', () => {
  const types = ['square', 'sine', 'triangle', 'sawtooth', 'noise'];
  for (const [name, track] of Object.entries(TRACKS)) {
    assert.ok(track.stepTime > 0 && track.steps.length > 0, name);
    for (const [freq, dur, vol, type = 'square'] of track.steps.flat()) {
      assert.ok(freq > 20 && freq < 12000, `${name}: ${freq} Hz`);
      assert.ok(dur > 0 && vol > 0 && vol <= 0.5, `${name}: dur ${dur}, vol ${vol}`);
      assert.ok(types.includes(type), `${name}: ${type}`);
    }
  }
});

test('tracks in a group can swap places mid-tune', () => {
  const groups = Object.groupBy(Object.values(TRACKS).filter(t => t.group), t => t.group);
  for (const tracks of Object.values(groups)) {
    for (const t of tracks) {
      assert.equal(t.steps.length, tracks[0].steps.length);
    }
  }
});

test('the Tug\'s shanty is two of its cycles long, at both speeds', () => {
  const C = TUG.cycle;
  const cycle = C.pull + C.vent * 2 + C.push;
  const length = (t) => t.stepTime * t.steps.length;
  assert.ok(Math.abs(length(TRACKS.bossTugHaul) - 2 * cycle) < 1e-9);
  assert.ok(Math.abs(length(TRACKS.bossTugRowdy) - 2 * cycle * TUG.overclock) < 1e-9);
});

test('the march keeps its beat, and Maxim\'s volleys fit it', () => {
  assert.ok(TRACKS[BOSS.roster.maxim.music]);
  assert.equal(TRACKS.bossMaximMarch.beat * TRACKS.bossMaximMarch.stepTime, MAXIM.march.beat);
  const { broadside, pincer, forged, ram } = MAXIM.orders;
  for (const gap of [broadside.volleyGap, pincer.volleyGap, forged.volleyGap, ram.stagger]) {
    assert.equal(gap % (MAXIM.march.beat / 2), 0);
  }
});

test('the march is minor while the fleet is Maxim\'s, major when it turns on him', () => {
  // Every pitched note that is an E or an E flat, in any octave.
  const thirds = (name) => new Set(TRACKS[name].steps.flat()
    .filter(([f, , , type]) => type !== 'noise' && f > 60).map(([f]) => 12 * Math.log2(f / 261.63))
    .filter(n => Math.abs(n - Math.round(n)) < 0.01).map(n => ((Math.round(n) % 12) + 12) % 12));
  for (const name of ['bossMaxim', 'bossMaximMarch', 'bossMaximAlone']) {
    assert.ok(thirds(name).has(3) && !thirds(name).has(4), name);
  }
  for (const name of ['bossMaximVex', 'bossMaximMutiny']) {
    assert.ok(thirds(name).has(4) && !thirds(name).has(3), name);
  }
});

test('every track the Truth Engine and the ending ask for is written', () => {
  const F = TRUTH_FINALE;
  const foes = [...JSON.stringify(F).matchAll(/"(?:music|hushMusic)":"(\w+)"/g)].map(m => m[1]);
  assert.ok(foes.length > 5, 'each boss it reforms has its own');
  const names = [BOSS.roster.truth.music, Object.values(TRUTH.music), Object.values(F.music), foes, ENDING.music].flat(2);
  for (const name of names) assert.ok(TRACKS[name], name);
  assert.ok(Math.abs(TRACKS.home.steps.length * TRACKS.home.stepTime - 14.4) < 1e-9);
});

test('the Queen\'s tune is wrong until she is freed', () => {
  const Q = BOSS.roster.queen;
  for (const name of [Q.music, ...Q.phases.map(p => p.music), ...Q.leashMusic, Q.freeMusic]) assert.ok(TRACKS[name], name);
  // C sharps, in tune, in any octave: the note that makes it major.
  const sharps = (name) => TRACKS[name].steps.flat().filter(([f, , , type]) => {
    const n = 12 * Math.log2(f / 220);
    return type !== 'noise' && f > 120 && Math.abs(n - Math.round(n)) < 0.01 && (Math.round(n) + 48) % 12 === 4;
  }).length;
  assert.equal(sharps('bossQueen'), 0);
  const mending = [...Q.leashMusic, ].map(sharps);
  assert.ok(mending[0] === 0 && mending[1] > 0 && mending[2] > mending[1], String(mending));
  assert.ok(sharps(Q.freeMusic) > 0);
});

test('the choir tracks keep the hymn\'s beat, and loop with it', () => {
  const t = TRACKS.bossInquisitorChoir;
  assert.equal(t.beat * t.stepTime, INQUISITOR.hymn.beat);
  assert.equal((t.steps.length / t.beat) % INQUISITOR.hymn.notes.length, 0);
});

test('the Original plays the player\'s theme, and in the mirror its reflection too', () => {
  const R = BOSS.roster.original;
  for (const key of ['music', 'looseMusic', 'healMusic', 'huntMusic', 'turnMusic', 'endMusic']) assert.ok(TRACKS[R[key]], key);
  const has = (track, step, n) => track.steps[step].some(([f]) => Math.abs(12 * Math.log2(f / 220) - n) < 0.01);
  // It is the tune of `playing`, which counts in eighths.
  for (const [step, n] of CAPTAIN_THEME) assert.ok(has(TRACKS.playing, step / 2, n - 12), `playing, step ${step / 2}`);
  const L = TRACKS.bossOriginal.steps.length;
  const tune = [0, 32, 64, 96].flatMap(p => CAPTAIN_THEME.map(([s, n]) => [p + s, n]));
  for (const [step, n] of tune) assert.ok(has(TRACKS.bossOriginal, step, n + 12));
  for (const [step, n] of reflectTune(tune, L)) {
    assert.ok(has(TRACKS.bossOriginal, step, n));
    assert.ok(!has(TRACKS.bossOriginalLoose, step, n), 'no reflection once the tether is off');
  }
  assert.deepEqual(reflectTune(reflectTune(tune, L), L), tune);
  assert.equal(reflectTune([[4, MIRROR_AXIS]], L)[0][1], MIRROR_AXIS);
  // The end: the four notes in order, twice.
  for (let k = 0; k < 8; k++) assert.ok(has(TRACKS.bossOriginalEnd, k * 4, CAPTAIN_THEME[k % 4][1]));
});

test('the Original\'s healing music lasts as long as the heal', () => {
  const t = TRACKS.bossOriginalHeal;
  assert.ok(Math.abs(t.stepTime * t.steps.length - ORIGINAL.heal.reelTime - ORIGINAL.heal.time) < 1e-9);
});

test('the Architect\'s music is built: every floor keeps all of the one below it', () => {
  const R = BOSS.roster.architect;
  for (const name of [R.music, ...R.floorMusic, R.coreMusic, R.exposedMusic, ...R.escapeMusic, R.wholeMusic]) assert.ok(TRACKS[name], name);
  assert.equal(R.floorMusic.length, DREADNOUGHT.lastSkip); // one for each checkpoint before the reactor
  const notes = (name) => TRACKS[name].steps.map(step => step.map(String));
  for (let f = 1; f < R.floorMusic.length; f++) {
    const below = notes(R.floorMusic[f - 1]), here = notes(R.floorMusic[f]);
    below.forEach((step, i) => step.forEach(n => assert.ok(here[i].includes(n), `floor ${f} lost a note at step ${i}`)));
    assert.ok(here.flat().length > below.flat().length);
  }
  assert.equal(R.escapeMusic.length, DREADNOUGHT.escape.path.length - 2); // one for each stretch of the way out
});

test('the Architect\'s last chords end as his ship breaks up', () => {
  const t = TRACKS.bossArchitectWhole;
  assert.ok(Math.abs(t.stepTime * t.steps.length - DREADNOUGHT.finale.breakAt) < 1e-9);
});
