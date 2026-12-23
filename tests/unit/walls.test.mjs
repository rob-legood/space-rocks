// Unit tests for energized walls (bounds.walls) and bounceOffWalls. Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { circlesOverlap, wrappedDelta } from '../../src/utils/collision.js';
import { wrap, drawAtWrappedPositions } from '../../src/utils/canvas.js';
import { bounceOffWalls } from '../../src/utils/walls.js';

const W = (x, y) => ({ width: 800, height: 600, walls: { x, y, inset: 30 } });
const ball = (x, y, vx, vy, radius = 10) => ({ pos: { x, y }, vel: { x: vx, y: vy }, radius });

test('walls: an axis with walls up has no wrap, the other still does', () => {
  const b = W(true, false);
  const p = { x: -5, y: -5 };
  wrap(p, b);
  assert.deepEqual(p, { x: -5, y: 595 });
  assert.deepEqual(wrappedDelta({ x: 10, y: 10 }, { x: 790, y: 590 }, b), { x: 780, y: -20 });
  const at = (x, y) => ({ pos: { x, y }, radius: 10 });
  assert.equal(circlesOverlap(at(5, 300), at(795, 300), b), false);
  assert.equal(circlesOverlap(at(400, 3), at(400, 597), b), true);
  let n = 0;
  drawAtWrappedPositions({ x: 5, y: 300 }, 20, b, () => n++);
  assert.equal(n, 1);
});

test('walls: a bounce reflects the speed into the wall and reports the contact', () => {
  const o = ball(38, 300, -100, 40);
  const hit = bounceOffWalls(o, W(true, true), 1 / 60);
  assert.deepEqual(o.vel, { x: 100, y: 40 });
  assert.equal(o.pos.x, 40);
  assert.deepEqual([hit.x, hit.nx, hit.ny], [30, 1, 0]);
});

test('walls: nothing bounces with walls down, clear of them, or already leaving', () => {
  assert.equal(bounceOffWalls(ball(5, 300, -100, 0), { width: 800, height: 600 }, 1 / 60), null);
  assert.equal(bounceOffWalls(ball(400, 300, -100, 0), W(true, true), 1 / 60), null);
  const leaving = ball(35, 300, 100, 0);
  assert.equal(bounceOffWalls(leaving, W(true, true), 1 / 60), null);
  assert.equal(leaving.vel.x, 100);
});

test('walls: minKick throws a slow thing back', () => {
  const o = ball(795, 300, 5, 0);
  bounceOffWalls(o, W(true, true), 1, { restitution: 0.6, minKick: 150 });
  assert.equal(o.vel.x, -150);
});

test('walls: something caught inside a rising wall is pushed out, not teleported', () => {
  const o = ball(0, 300, 0, 0, 50);
  bounceOffWalls(o, W(true, true), 1 / 60);
  assert.ok(o.pos.x > 0 && o.pos.x < 10, `x = ${o.pos.x}`);
  for (let i = 0; i < 120; i++) bounceOffWalls(o, W(true, true), 1 / 60);
  assert.equal(o.pos.x, 80);
});
