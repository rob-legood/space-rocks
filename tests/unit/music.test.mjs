// Unit tests for the track data (src/music.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from '../../src/music.js';
import { INQUISITOR, TUG } from '../../src/config.js';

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

test('the choir tracks keep the hymn\'s beat, and loop with it', () => {
  const t = TRACKS.bossInquisitorChoir;
  assert.equal(t.beat * t.stepTime, INQUISITOR.hymn.beat);
  assert.equal((t.steps.length / t.beat) % INQUISITOR.hymn.notes.length, 0);
});
