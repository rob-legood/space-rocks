// Upgrade door data checks. Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SHOP, HEAT } from '../../src/config.js';
import { ROOM_PROPS } from '../../src/station-scene.js';
import { LEVELS } from '../../src/levels.js';
import { ASTEROID } from '../../src/config.js';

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
    if (door.type === 'portal') { // draws its own room (src/portal.js)
      assert.ok(door.unlockCost > 0 && door.intro && door.message, `${door.id}: needs an unlockCost, an intro and a message`);
      continue;
    }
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

test('upgrade doors: opening a door with a locked value improves it, in the direction its tiers go', () => {
  for (const door of UPGRADES.doors.filter(d => d.locked !== undefined)) {
    assert.ok(door.unlockCost > 0 && !door.type, `${door.id}: only a tiered door that is bought open can have a locked value`);
    const up = Math.sign(door.levels[1] - door.levels[0]);
    assert.equal(Math.sign(door.levels[0] - door.locked), up, `${door.id}: opening it should be an upgrade`);
  }
});

test('WORMHOLE EARPLUGS: every level after they go on sale has something besides rocks to jam the exit', () => {
  // Otherwise the exit would open as the level starts.
  const jams = ['enemy', 'stealth', 'bomber', 'drone', 'doppel', 'mulligan', 'boss', 'mine', 'comet', 'beacon'];
  const door = UPGRADES.doors.find(d => d.id === 'earplugs');
  for (const level of LEVELS.slice(door.unlockLevel)) {
    assert.ok(level.spawn.some(s => jams.includes(s.type) && !ASTEROID.sizes[s.type]), `${level.title} has only rocks`);
  }
});

test('PAY IT BACKWARD: the money it sends never covers its next upgrade', () => {
  // Otherwise starting new campaigns over and over would max it out for nothing.
  const door = UPGRADES.doors.find(d => d.persists);
  door.levels.forEach((sent, i) => {
    assert.ok(i === 0 || sent > door.levels[i - 1], `tier ${i} sends no more than the one before`);
    assert.ok(i === door.levels.length - 1 || door.costs[i + 1] > sent, `tier ${i} sends enough to buy tier ${i + 1}`);
  });
});

test('weapon heat: held fire never pauses long enough to cool', () => {
  const fire = UPGRADES.doors.find(d => d.id === 'rechargeCooldown');
  assert.ok(HEAT.coolDelay > Math.max(fire.locked, ...fire.levels));
});

// A stand-in canvas that records how far from the origin anything is drawn. It ignores
// rotation and scaling, so props shouldn't use them (translate is fine).
function boundsOf(draw, t) {
  const seen = { x: 0, y: 0 };
  let ox = 0, oy = 0;
  const stack = [];
  const at = (x, y) => {
    assert.ok(Number.isFinite(x) && Number.isFinite(y), 'coordinates must be numbers');
    seen.x = Math.max(seen.x, Math.abs(ox + x));
    seen.y = Math.max(seen.y, Math.abs(oy + y));
  };
  const rect = (x, y, w, h) => { at(x, y); at(x + w, y + h); };
  const round = (x, y, rx, ry) => { at(x - rx, y - ry); at(x + rx, y + ry); };
  const banned = (name) => () => assert.fail(`props can't use ${name}: the size check can't follow it`);
  const ctx = {
    globalAlpha: 1, save: () => stack.push([ox, oy]), restore: () => { [ox, oy] = stack.pop(); },
    translate: (x, y) => { ox += x; oy += y; }, rotate: banned('rotate'), scale: banned('scale'),
    beginPath() {}, closePath() {}, stroke() {}, fill() {},
    moveTo: at, lineTo: at, strokeRect: rect, fillRect: rect,
    quadraticCurveTo: (cx, cy, x, y) => { at(cx, cy); at(x, y); },
    arc: (x, y, r) => round(x, y, r, r), ellipse: (x, y, rx, ry) => round(x, y, rx, ry),
  };
  draw(ctx, t);
  return seen;
}

test('upgrade doors: every room has props that stay clear of its text', () => {
  for (const door of UPGRADES.doors.filter(d => d.type !== 'portal')) {
    const props = ROOM_PROPS[door.prop];
    assert.ok(props, `${door.id}: needs a prop, drawn in ROOM_PROPS (src/station-scene.js)`);
    for (const side of ['left', 'right']) {
      for (let t = 0; t < 20; t += 0.13) {
        const { x, y } = boundsOf(props[side], t);
        assert.ok(x <= 16 && y <= 11, `${door.id}: the ${side} prop leaves its 32 × 20 box (reaches ±${x.toFixed(1)}, ±${y.toFixed(1)})`);
      }
    }
  }
});
