// Unit tests for src/input.js. Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Input } from '../../src/input.js';
import { steer, isTurning } from '../../src/entities/ship.js';
import { DEV_HELP } from '../../src/config.js';
import { keyHint } from '../../src/utils/prompts.js';

// Input listens on `window`; a bare EventTarget stands in for it.
function setup() {
  globalThis.window = new EventTarget();
  const input = new Input();
  const key = (type, code) => window.dispatchEvent(Object.assign(new Event(type), { code, repeat: false }));
  return { input, key };
}

test('losing window focus releases every held key', () => {
  const { input, key } = setup();
  for (const code of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space', 'Enter', 'ShiftLeft']) key('keydown', code);
  assert.ok(input.left && input.right && input.thrust && input.fire && input.shift);

  window.dispatchEvent(new Event('blur'));
  for (const held of ['left', 'right', 'thrust', 'fire', 'shift']) assert.equal(input[held], false, held);
});

test('keys work normally after focus returns', () => {
  const { input, key } = setup();
  key('keydown', 'Space');
  window.dispatchEvent(new Event('blur'));
  key('keydown', 'Enter');
  assert.equal(input.fire, true);
  key('keyup', 'Enter'); // a Space left over from before the blur would keep fire on
  assert.equal(input.fire, false);
});

test('flying with Shift held never sets off the wormhole cheat', () => {
  const { input, key } = setup();
  key('keydown', 'ShiftLeft');
  for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']) key('keydown', code);
  assert.equal(input.consumeDevWormhole(), false);
  key('keydown', 'KeyX');
  assert.equal(input.consumeDevWormhole(), true);
});

test('dev keys: the Shift+H list has every key input.js reads with Shift, and no others', () => {
  const source = readFileSync(new URL('../../src/input.js', import.meta.url), 'utf8');
  const read = [...source.matchAll(/case '(\w+)':(?:(?!case '|break;)[\s\S])*?this\._dev\w+Pressed = true/g)].map((m) => m[1]);
  assert.ok(read.length >= 9, `only found ${read}`);
  const listed = DEV_HELP.keys.map((k) => k.code);
  const same = { Numpad0: 'Digit0' }; // a second key for the same command
  assert.deepEqual([...new Set(read.map((c) => same[c] ?? c))].sort(), [...listed].sort());
});

// ── Controllers ──────────────────────────────────────────────────────────────

function setupPad() {
  const { input, key } = setup();
  const pad = { connected: true, mapping: 'standard', axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ value: 0 })) };
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [null, pad] }, configurable: true });
  const poll = (buttons = [], axes = [0, 0], opts = {}) => {
    pad.buttons.forEach((b, i) => { b.value = buttons.includes(i) ? 1 : 0; });
    pad.axes = axes;
    input.poll(opts);
  };
  return { input, key, pad, poll };
}

test('controller: a held button is one press, and holds its flag', () => {
  const { input, poll } = setupPad();
  poll([0]);
  assert.equal(input.consumeFire(), true);
  poll([0]);
  assert.equal(input.consumeFire(), false);
  assert.equal(input.fire, true);
  poll();
  assert.equal(input.fire, false);
});

test('controller: letting go does not let go of a key, nor the other way round', () => {
  const { input, key, poll } = setupPad();
  key('keydown', 'ArrowUp');
  poll([5]);
  poll();
  assert.equal(input.thrust, true);
  poll([5]);
  key('keyup', 'ArrowUp');
  assert.equal(input.thrust, true);
});

test('controller: a push of the stick is one menu step, without flicker at the edge', () => {
  const { input, poll } = setupPad();
  poll([], [0.1, 0.6]);
  assert.equal(input.consumeDown(), true);
  for (const y of [0.5, 0.6, 0.45, 1]) poll([], [0.5, y]); // wobbles and rolls, never centred
  assert.ok(!input.consumeDown() && !input.consumeRight());
  poll([], [0, 0]);
  poll([], [-1, 0]);
  assert.ok(input.consumeLeft() && !input.consumeDown());
});

test('controller: in flight B does not pause and the stick does not call a child', () => {
  const { input, poll } = setupPad();
  poll([1], [0, 1], { flying: true });
  assert.ok(!input.consumePause() && !input.consumeDown());
  poll([1], [0, 1]); // the game pauses with them still held
  assert.ok(!input.consumePause() && !input.consumeDown());
  poll([], [0, 0], { flying: true });
  poll([3, 9], [0, 0], { flying: true });
  assert.ok(input.consumePause() && input.consumeDown());
});

test('controller: the ship turns the short way to where the stick points, and stops there', () => {
  const { input, poll } = setupPad();
  const { PI } = Math;
  const turn = (angle, steps) => { for (let i = 0; i < steps; i++) angle = steer(angle, input, 1 / 90); return angle; };
  poll([], [-1, 0.01], { flying: true }); // left, a hair below the axis: aim is just under +π
  const from = -PI * 0.9;
  assert.ok(turn(from, 1) < from, 'took the long way round');
  const there = turn(from, 200);
  assert.ok(Math.abs(Math.cos(there) + 1) < 1e-3, `ended at ${there}`);
  assert.equal(isTurning(there, input), false);
  assert.ok(!input.left && !input.right && !input.thrust);
  poll([], [0, -1], { flying: true });
  assert.equal(isTurning(there, input), true);
  poll([], [0, -0.1], { flying: true }); // let go: it keeps its heading
  assert.equal(turn(there, 50), there);
  poll([14], [1, 0], { flying: true }); // the D-pad wins
  assert.ok(turn(0, 1) < 0);
});

test('controller: ignored without focus, with another layout, or when forbidden', () => {
  const { input, pad, poll } = setupPad();
  poll([0], [1, 0], { focused: false });
  assert.ok(!input.fire && input.aim === null && !input.consumeFire());
  poll([0]); // still held as focus returns
  assert.equal(input.consumeFire(), false);
  pad.mapping = '';
  poll([0]);
  assert.equal(input.fire, false);
  navigator.getGamepads = () => { throw new Error('SecurityError'); };
  assert.doesNotThrow(() => input.poll());
});

test('prompts name the buttons while a controller was the last thing used', () => {
  const { key, poll } = setupPad();
  const hint = 'SPACE/ENTER  SELECT     ESC  BACK';
  poll([0]);
  assert.equal(keyHint(hint), 'A  SELECT     B  BACK');
  key('keydown', 'ArrowUp');
  assert.equal(keyHint(hint), hint);
});
