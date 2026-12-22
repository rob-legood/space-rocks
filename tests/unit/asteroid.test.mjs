// Unit tests for the asteroid's fuse (src/entities/asteroid.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Asteroid } from '../../src/entities/asteroid.js';

const bounds = { width: 800, height: 600 };
const dt = 1 / 240;

// The times (s) at which a rock's fuse lights up, over `seconds`.
function blinks(rock, seconds) {
  const at = [];
  let was = false;
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    if (rock.fuseLit && !was) at.push(t);
    was = rock.fuseLit;
    rock.update(dt, bounds);
  }
  return at;
}

function assertSpeedsUp(at) {
  assert.ok(at.length > 5, `only ${at.length} blinks`);
  const gaps = at.slice(1).map((t, i) => t - at[i]);
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] <= gaps[i - 1] + dt * 1.5, `gap ${i} grew: ${gaps}`);
  assert.ok(gaps.at(-1) < gaps[0] / 2);
}

test('a dangerous rock blinks only once shot, faster and faster', () => {
  const rock = new Asteroid(400, 300, 'dangerous');
  assert.equal(blinks(rock, 3).length, 0);
  rock.dying = true;
  rock.dyingTimer = rock.dyingDuration;
  assertSpeedsUp(blinks(rock, rock.dyingDuration));
});

test('a tiny rock blinks faster and faster at the end of its life', () => {
  const rock = new Asteroid(400, 300, 'tiny');
  const at = blinks(rock, rock.maxAge);
  assert.ok(Math.abs(at[0] - (rock.maxAge - rock.fuseTime)) < dt * 2);
  assertSpeedsUp(at);
});

test('an ordinary rock has no fuse', () => {
  assert.equal(blinks(new Asteroid(400, 300, 'large'), 6).length, 0);
});
