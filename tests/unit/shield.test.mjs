// Unit tests for the Shield component (src/entities/shield.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Shield } from '../../src/entities/shield.js';
import { SHIELD } from '../../src/config.js';
import { Enemy } from '../../src/entities/enemy.js';

const step = (shield, seconds, dt = 1 / 60) => {
  for (let t = 0; t < seconds; t += dt) shield.update(dt);
};

test('Shield: preset values with per-entity overrides', () => {
  const s = new Shield('enemy', { hp: 4 });
  assert.equal(s.max, 4);
  assert.equal(s.hp, 4);
  assert.equal(s.regenDelay, SHIELD.defaults.regenDelay);
  assert.throws(() => new Shield('no-such-preset'), /Unknown shield preset/);
});

test('Shield: absorbs whole hits while up, never spilling over', () => {
  const s = new Shield('enemy', { hp: 2 });
  assert.equal(s.absorb(1), true);
  assert.equal(s.hp, 1);
  assert.equal(s.absorb(5), true);   // the last bit of shield still eats the whole hit
  assert.equal(s.hp, 0);
  assert.equal(s.up, false);
  assert.equal(s.absorb(1), false);  // down: the hit goes to the owner
});

test('Shield: waits regenDelay after a hit, then regenerates to max', () => {
  const s = new Shield('enemy', { hp: 2, regenDelay: 1, regenRate: 2 });
  s.absorb(2);
  step(s, 0.9);
  assert.equal(s.hp, 0);             // still inside the delay
  step(s, 0.2);
  assert.ok(s.hp > 0);               // regenerating
  step(s, 2);
  assert.equal(s.hp, 2);             // capped at max
});

test('Enemy: numeric shield option builds a Shield; 0 means none', () => {
  assert.equal(new Enemy(0, 0, { shield: 0 }).shield, null);
  const e = new Enemy(0, 0, { shield: 3 });
  assert.ok(e.shield instanceof Shield);
  assert.equal(e.shield.max, 3);
});
