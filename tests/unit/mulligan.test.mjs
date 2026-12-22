// Unit tests for the Mulligan (src/entities/mulligan.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Mulligan } from '../../src/entities/mulligan.js';
import { Asteroid } from '../../src/entities/asteroid.js';
import { MULLIGAN as M, ASTEROID } from '../../src/config.js';

const bounds = { width: 800, height: 600 };

function rock(x, y, size) {
  const r = new Asteroid(x, y, size);
  r.vel = { x: 0, y: 0 };
  return r;
}

// The Mulligan starts at (400, 300), standing still.
function world(rocks, opts) {
  const m = new Mulligan(400, 300, { speed: 0, ...opts });
  const w = { m, rocks, events: [] };
  w.step = (seconds, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) {
      for (const r of w.rocks) r.update(dt, bounds);
      m.update(dt, bounds, w.rocks);
      w.events.push(...m.takeEvents());
    }
  };
  w.until = (state, max = 20) => { for (let t = 0; t < max && m.state !== state; t += 1 / 60) w.step(1 / 60); assert.equal(m.state, state); };
  return w;
}

test('Mulligan: goes for a small rock before a nearer medium one', () => {
  const small = rock(400, 450, 'small'), medium = rock(450, 300, 'medium');
  const w = world([medium, small]);
  w.until('beam');
  assert.equal(w.m.rock, small);
});

test('Mulligan: ignores large rocks, shielded ones and those out of range', () => {
  const shielded = rock(450, 300, 'small');
  shielded.shield = {};
  const w = world([rock(400, 200, 'large'), shielded, rock(5, 5, 'small')]);
  w.step(M.lockDelay + 1);
  assert.equal(w.m.state, 'hunt');
});

test('Mulligan: regrows a small rock into a full large one', () => {
  const r = rock(500, 300, 'small');
  const w = world([r]);
  w.until('beam');
  const start = r.radius;
  w.step(M.growTime.small / 2);
  assert.ok(r.radius > start && r.radius < ASTEROID.sizes.large.radius, 'part grown half way through');
  assert.ok(r.regrowing);
  w.until('recharge');
  assert.equal(r.size, 'large');
  assert.equal(r.radius, ASTEROID.sizes.large.radius);
  assert.equal(r.hp, ASTEROID.sizes.large.hp);
  assert.equal(r.childType, 'medium');
  assert.equal(r.regrowing, null);
  assert.equal(r.canRegrow, false);
  assert.ok(w.events.includes('lock') && w.events.includes('grown') && w.events.includes('open'));
});

test('Mulligan: armoured while it hunts and beams, open while it recharges', () => {
  const w = world([rock(500, 300, 'small'), rock(300, 300, 'small')]);
  w.step(0.1);
  assert.equal(w.m.armoured, true);
  w.until('beam');
  assert.equal(w.m.armoured, true);
  w.until('recharge');
  w.step(M.armourTime);
  assert.equal(w.m.armoured, false);
  w.step(M.rechargeTime - M.armourTime + M.lockDelay / 2);
  assert.equal(w.m.state, 'hunt');
  assert.equal(w.m.armoured, true);
});

test('Mulligan: hangs open when there is nothing to regrow', () => {
  const w = world([rock(500, 100, 'large')]);
  w.step(1);
  assert.equal(w.m.armoured, false);
});

test('Mulligan: burns out after its charges, and stays open', () => {
  const w = world([], { charges: 2 });
  for (let i = 0; i < 4; i++) w.rocks.push(rock(300 + i * 60, 200, 'small'));
  w.until('spent', 60);
  assert.equal(w.rocks.filter(r => r.size === 'large').length, 2);
  assert.equal(w.events.filter(e => e === 'burnout').length, 1);
  assert.ok(Math.abs(Math.hypot(w.m.vel.x, w.m.vel.y) - M.spentSpeed) < 1e-9, 'the burst kicks it off at speed');
  w.m.vel = { x: 0, y: 0 }; // hold it near the rocks: it heads off in a random direction
  w.step(10);
  assert.ok(w.events.includes('fizzle'), 'it tries the beam again');
  assert.equal(w.rocks.filter(r => r.size === 'large').length, 2, 'and nothing regrows');
  assert.equal(w.m.state, 'spent');
  assert.equal(w.m.armoured, false);
});

test('Mulligan: lets go if its rock is taken off the field', () => {
  const w = world([rock(500, 300, 'small')]);
  w.until('beam');
  w.rocks.length = 0;
  w.step(1 / 60);
  assert.equal(w.m.state, 'recharge');
  assert.ok(!w.events.includes('grown'));
});
