// The campaign intro's choreography (src/intro.js): the clip rock must touch the
// ship, the close calls must come close without touching, and the background
// rocks must stay well clear. Rock outlines are random, so every check uses the
// worst-case outline radius (radius plus full jaggedness).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRails, shipPose, wormholePos, maxExtent } from '../../src/intro.js';
import { INTRO, SHIP, CANVAS } from '../../src/config.js';

const rails = buildRails((size) => ({ extent: maxExtent(size), size }));
const dist  = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const times = [];
for (let t = 0; t <= INTRO.pullTime; t += 0.005) times.push(t);

// Clearance between the ship's outline and a rock's outline at time t (negative = overlap).
const clearance = (r, t) => dist(shipPose(t), r.at(t)) - r.extent - SHIP.size;
const minClearance = (r, ts = times) => Math.min(...ts.map((t) => clearance(r, t)));

test('intro: the clip rock touches the ship at hitTime and only then', () => {
  const clip = rails.find((r) => r.kind === 'clip');
  assert.ok(clearance(clip, INTRO.hitTime) < 0, 'clip rock should overlap the ship at the hit');
  const away = times.filter((t) => Math.abs(t - INTRO.hitTime) > 0.1);
  assert.ok(minClearance(clip, away) > 0, 'clip rock should only touch around the hit');
});

test('intro: close calls pass close to the ship without touching', () => {
  for (const r of rails.filter((r) => r.kind === 'close')) {
    const c = minClearance(r);
    assert.ok(c > 0, `close call at t=${r.t} touches the ship (clearance ${c.toFixed(1)} px)`);
    assert.ok(c < 30, `close call at t=${r.t} is not close (clearance ${c.toFixed(1)} px)`);
  }
});

test('intro: background rocks stay well clear of the ship', () => {
  for (const r of rails.filter((r) => r.kind === 'field')) {
    const c = minClearance(r);
    assert.ok(c > 25, `${r.size} field rock comes within ${c.toFixed(1)} px of the ship`);
  }
});

test('intro: rocks never overlap each other while on screen', () => {
  const onScreen = (p, r) => p.x > -r.extent && p.x < CANVAS.width + r.extent &&
                             p.y > -r.extent && p.y < CANVAS.height + r.extent;
  for (const t of times) {
    for (let i = 0; i < rails.length; i++) {
      for (let j = i + 1; j < rails.length; j++) {
        const a = rails[i], b = rails[j];
        const pa = a.at(t), pb = b.at(t);
        if (!onScreen(pa, a) || !onScreen(pb, b)) continue;
        assert.ok(dist(pa, pb) > a.extent + b.extent,
          `${a.kind} ${a.size} and ${b.kind} ${b.size} overlap at t=${t.toFixed(2)}`);
      }
    }
  }
});

test('intro: the ship stays on screen and ends inside the wormhole', () => {
  for (const t of times) {
    const { x, y } = shipPose(t);
    if (t < 0.5) continue; // flying in from the left edge
    assert.ok(x > SHIP.size && x < CANVAS.width - SHIP.size && y > SHIP.size && y < CANVAS.height - SHIP.size,
      `ship off screen at t=${t.toFixed(2)}: (${x.toFixed(0)}, ${y.toFixed(0)})`);
  }
  const end = shipPose(INTRO.pullTime + INTRO.pullDuration);
  assert.ok(dist(end, wormholePos()) < 0.5);
  assert.ok(end.scale <= 0.01);
  assert.ok(INTRO.wormholeOpen + INTRO.openDuration <= INTRO.pullTime, 'wormhole fully open before the pull');
});
