// Unit tests for the track data (src/music.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from '../../src/music.js';
import { BOSS, INQUISITOR, MAXIM, TUG } from '../../src/config.js';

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
