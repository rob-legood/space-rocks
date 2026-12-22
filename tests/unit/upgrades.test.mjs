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

test('upgrade doors: each door has the fields its type needs', () => {
  for (const door of UPGRADES.doors) {
    assert.ok(door.stat, `${door.id}: needs a stat (the power name shown inside the door)`);
    if (door.type === 'life') {
      assert.ok(door.item && door.items, `${door.id}: life doors need item and items (singular and plural)`);
    } else if (door.type === 'single') {
      assert.ok(Number.isInteger(door.unlockCost) && door.unlockCost > 0, `${door.id}: single doors are bought by paying them open, so need an unlockCost`);
    } else if (door.type === 'rewind') {
      assert.ok(door.unlockCost > 0, `${door.id}: opening it buys the first rewind, so it needs an unlockCost`);
      const prices = [door.unlockCost, ...door.recharge];
      assert.ok(prices.length > 1 && prices.every((p, i) => !i || p > prices[i - 1]), `${door.id}: each rewind must cost more than the last`);
    } else {
      assert.equal(door.type, undefined, `${door.id}: unknown type ${door.type}`);
      assert.ok(Array.isArray(door.levels) && door.levels.length > 1, `${door.id}: needs levels`);
      assert.equal(door.costs?.length, door.levels.length, `${door.id}: costs and levels differ in length`);
      assert.equal(door.costs[0], 0, `${door.id}: costs[0] must be 0`);
    }
  }
});
