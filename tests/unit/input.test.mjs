// Unit tests for src/input.js. Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Input } from '../../src/input.js';
import { DEV_HELP } from '../../src/config.js';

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
