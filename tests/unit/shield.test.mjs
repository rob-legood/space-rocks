// Unit tests for the Shield component (src/entities/shield.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Shield, shieldSpecError } from '../../src/entities/shield.js';
import { SHIELD } from '../../src/config.js';

const step = (shield, seconds, dt = 1 / 60) => {
  for (let t = 0; t < seconds; t += dt) shield.update(dt);
};

test('Shield: preset values with per-entity overrides', () => {
  const s = new Shield('enemy', { hp: 4 });
  assert.equal(s.max, 4);
  assert.equal(s.hp, 4);
  assert.equal(s.regenDelay, SHIELD.defaults.regenDelay);
  assert.equal(new Shield('mirror').bullets, 'deflect');
  assert.throws(() => new Shield('no-such-preset'), /Unknown shield preset/);
});

test('Shield.fromSpec: none, number, preset name, object', () => {
  assert.equal(Shield.fromSpec(undefined), null);
  assert.equal(Shield.fromSpec(0), null);
  const n = Shield.fromSpec(3, 'enemy');
  assert.equal(n.preset, 'enemy');
  assert.equal(n.max, 3);
  assert.equal(Shield.fromSpec(2).preset, SHIELD.defaultPreset);
  assert.equal(Shield.fromSpec('fortress').max, SHIELD.presets.fortress.hp);
  const o = Shield.fromSpec({ preset: 'mirror', hp: 1, respawn: 0 });
  assert.equal(o.preset, 'mirror');
  assert.equal(o.max, 1);
  assert.equal(o.respawn, 0);
  assert.throws(() => Shield.fromSpec({ bullets: 'eat' }), /bullets must be one of/);
});

test('shieldSpecError: catches bad presets, keys and values', () => {
  assert.equal(shieldSpecError('hollow'), null);
  assert.equal(shieldSpecError({ hp: 2, onRam: 'bounce' }), null);
  assert.match(shieldSpecError('bubble'), /unknown shield preset/);
  assert.match(shieldSpecError({ preset: 'nope' }), /unknown shield preset/);
  assert.match(shieldSpecError({ hpp: 2 }), /unknown shield option 'hpp'/);
  assert.match(shieldSpecError(-1), /must be > 0/);
  assert.match(shieldSpecError([1]), /preset name, a number or an object/);
});

test('Shield: absorbs whole hits while up, never spilling over', () => {
  const s = new Shield('enemy', { hp: 2 });
  assert.deepEqual(s.absorb(1), { popped: false });
  assert.equal(s.hp, 1);
  assert.deepEqual(s.absorb(5), { popped: true }); // the last bit of shield eats the whole hit
  assert.equal(s.up, false);
  assert.equal(s.absorb(1), null);                 // down: the hit goes to the owner
});

test('Shield: a damaged shield waits regenDelay, then regenerates to max', () => {
  const s = new Shield('enemy', { hp: 2, regenDelay: 1, regenRate: 2 });
  s.absorb(1);
  step(s, 0.9);
  assert.equal(s.hp, 1);             // still inside the delay
  step(s, 0.2);
  assert.ok(s.hp > 1);               // regenerating
  step(s, 2);
  assert.equal(s.hp, 2);             // capped at max
});

test('Shield: a popped shield regrows after `respawn` seconds', () => {
  const s = new Shield('hollow', { hp: 2, respawn: 2, regenRate: 4 });
  s.absorb(2);
  step(s, 1.9);
  assert.equal(s.up, false);
  step(s, 0.2);
  assert.equal(s.popped, false);     // respawned, regrowing from 0
  step(s, 1);
  assert.equal(s.hp, 2);
});

test('Shield: respawn 0 never comes back; pop() restarts the wait', () => {
  const gone = new Shield('fortress', { hp: 1 });
  gone.absorb(1);
  step(gone, 30);
  assert.equal(gone.up, false);

  const held = new Shield('hollow', { respawn: 1 });
  held.pop();
  step(held, 0.8);
  held.pop();                        // still in the cloud: the wait starts over
  step(held, 0.8);
  assert.equal(held.popped, true);
});

test('Shield: its brightness shows the hits it will really stop, soon after it returns', () => {
  const s = new Shield('hollow', { hp: 3, respawn: 1, regenDelay: 1, regenRate: 1 });
  const run = (t) => { for (let i = 0; i < Math.round(t * 90); i++) s.update(1 / 90); };
  s.absorb(1); run(0.5);
  assert.ok(Math.abs(s.shown - 2) < 1e-6);
  s.absorb(1); s.absorb(1);
  assert.equal(s.shown, 0);
  run(1.3); // back for 0.3 s: 0.3 hp, which stops one hit
  assert.equal(s.hitsLeft, 1);
  assert.ok(Math.abs(s.shown - 1) < 1e-6);
  run(4);
  assert.ok(Math.abs(s.shown - 3) < 1e-6);
});
