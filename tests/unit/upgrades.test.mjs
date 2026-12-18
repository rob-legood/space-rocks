// Upgrade door data checks. Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SHOP } from '../../src/config.js';

const UPGRADES = JSON.parse(readFileSync(new URL('../../src/upgrades.json', import.meta.url), 'utf8'));

test('upgrade doors: every door has a unique grid slot inside the grid', () => {
  const seen = new Set();
  for (const door of UPGRADES.doors) {
    assert.ok(Number.isInteger(door.slot), `${door.id}: slot must be an integer`);
    assert.ok(door.slot >= 0 && door.slot < SHOP.cols * SHOP.rows, `${door.id}: slot ${door.slot} is outside the grid`);
    assert.ok(!seen.has(door.slot), `${door.id}: slot ${door.slot} is already taken`);
    seen.add(door.slot);
  }
});
