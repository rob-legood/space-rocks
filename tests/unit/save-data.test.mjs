// Unit tests for reading saves (src/utils/save-data.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSave } from '../../src/utils/save-data.js';
import { SAVE, SHOP } from '../../src/config.js';

const doors = [{ id: 'gun', levels: [3, 2, 1] }, { id: 'lab' }];
const good = {
  v: SAVE.version, level: 7, score: 120, lives: 2, upgrades: { gun: 1 }, revealed: { gun: true, lab: true },
  paid: { lab: true }, lifePurchases: 3, headStart: true, rewindReady: true, rewindsUsed: 1,
};
const parse = (changes = {}) => parseSave(JSON.stringify({ ...good, ...changes }), doors, 50);

test('parseSave: a good save comes back whole', () => {
  const { v, ...run } = good;
  assert.deepEqual(parse(), run);
});

test('parseSave: missing, broken and other versions\' saves are ignored', () => {
  for (const text of [null, '', '{', 'null', '7', '[]']) assert.equal(parseSave(text, doors, 50), null, String(text));
  assert.equal(parse({ v: SAVE.version + 1 }), null);
});

test('parseSave: a run that makes no sense is ignored', () => {
  for (const bad of [{ level: 0 }, { level: 51 }, { level: '7' }, { score: -1 }, { score: null }, { lives: 0 }, { lives: 1.5 }]) {
    assert.equal(parse(bad), null, JSON.stringify(bad));
  }
});

test('parseSave: brings the rest into range, and drops doors that no longer exist', () => {
  const run = parse({ lives: 99, upgrades: { gun: 9, lab: 2, gone: 1 }, paid: { gone: true, lab: 'yes' }, revealed: null, lifePurchases: -4, rewindReady: 1 });
  assert.equal(run.lives, SHOP.maxLives);
  assert.deepEqual(run.upgrades, { gun: 2 });
  assert.deepEqual(run.paid, {});
  assert.deepEqual(run.revealed, {});
  assert.equal(run.lifePurchases, 0);
  assert.equal(run.rewindReady, false);
});
