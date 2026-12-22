// Unit tests for the pure helpers in src/utils. Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { circlesOverlap } from '../../src/utils/collision.js';
import { add, scale, fromAngle, magnitude } from '../../src/utils/vector.js';
import { wrap, drawAtWrappedPositions, paginateLines, dialogPrompt } from '../../src/utils/canvas.js';
import { story } from '../../src/utils/story.js';

const bounds = { width: 800, height: 600 };
const circle = (x, y, radius) => ({ pos: { x, y }, radius });

test('circlesOverlap: overlapping and separate circles', () => {
  assert.equal(circlesOverlap(circle(100, 100, 10), circle(115, 100, 10), bounds), true);
  assert.equal(circlesOverlap(circle(100, 100, 10), circle(125, 100, 10), bounds), false);
});

test('circlesOverlap: touching exactly is not an overlap', () => {
  assert.equal(circlesOverlap(circle(100, 100, 10), circle(120, 100, 10), bounds), false);
});

test('circlesOverlap: wraps across horizontal and vertical edges', () => {
  assert.equal(circlesOverlap(circle(5, 300, 10), circle(795, 300, 10), bounds), true);
  assert.equal(circlesOverlap(circle(400, 3, 10), circle(400, 597, 10), bounds), true);
  assert.equal(circlesOverlap(circle(5, 3, 10), circle(795, 597, 10), bounds), true); // corner
});

test('circlesOverlap: far apart on screen is not a wrap hit', () => {
  assert.equal(circlesOverlap(circle(200, 300, 10), circle(600, 300, 10), bounds), false);
});

test('vector helpers', () => {
  assert.deepEqual(add({ x: 1, y: 2 }, { x: 3, y: 4 }), { x: 4, y: 6 });
  assert.deepEqual(scale({ x: 1, y: -2 }, 3), { x: 3, y: -6 });
  assert.equal(magnitude({ x: 3, y: 4 }), 5);
  const v = fromAngle(Math.PI / 2, 10);
  assert.ok(Math.abs(v.x) < 1e-9);
  assert.ok(Math.abs(v.y - 10) < 1e-9);
});

test('wrap: moves off-screen positions to the opposite edge, in place', () => {
  const p = { x: -5, y: 610 };
  wrap(p, 800, 600);
  assert.deepEqual(p, { x: 795, y: 10 });
  const inside = { x: 400, y: 300 };
  wrap(inside, 800, 600);
  assert.deepEqual(inside, { x: 400, y: 300 });
});

test('drawAtWrappedPositions: one draw in the middle, four in a corner', () => {
  const calls = [];
  drawAtWrappedPositions({ x: 400, y: 300 }, 20, bounds, (x, y) => calls.push([x, y]));
  assert.deepEqual(calls, [[400, 300]]);

  calls.length = 0;
  drawAtWrappedPositions({ x: 10, y: 590 }, 20, bounds, (x, y) => calls.push([x, y]));
  assert.equal(calls.length, 4);
  assert.deepEqual(calls.sort(), [[10, -10], [10, 590], [810, -10], [810, 590]].sort());
});

test('story: joins wrapped lines, keeps paragraph breaks, trims indentation', () => {
  const text = story`
    It's a "test", Captain.
    Same paragraph.

      Second paragraph.
  `;
  assert.equal(text, 'It\'s a "test", Captain. Same paragraph.\n\nSecond paragraph.');
});

test('paginateLines: short text is one page', () => {
  assert.deepEqual(paginateLines(['a', '', 'b'], 5), [['a', '', 'b']]);
  assert.deepEqual(paginateLines([''], 5), [[]]);
});

test('paginateLines: breaks between paragraphs, never leaving a blank edge', () => {
  const lines = ['a1', 'a2', '', 'b1', 'b2', '', 'c1'];
  assert.deepEqual(paginateLines(lines, 4), [['a1', 'a2'], ['b1', 'b2', '', 'c1']]);
  assert.deepEqual(paginateLines(lines, 5), [['a1', 'a2', '', 'b1', 'b2'], ['c1']]);
});

test('paginateLines: a paragraph longer than a page is split', () => {
  const lines = ['x', '', 'p1', 'p2', 'p3', 'p4', 'p5'];
  assert.deepEqual(paginateLines(lines, 2), [['x'], ['p1', 'p2'], ['p3', 'p4'], ['p5']]);
  for (const page of paginateLines(lines, 3)) assert.ok(page.length <= 3 && page[0] !== '');
});

test('dialogPrompt: page count shown only when there are pages', () => {
  assert.ok(!/\d/.test(dialogPrompt(0, 1)));
  assert.match(dialogPrompt(0, 3), /NEXT\s+1\/3/);
  assert.match(dialogPrompt(2, 3), /3\/3/);
});
