// Unit tests for src/input.js. Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../../src/input.js';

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
