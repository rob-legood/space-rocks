// PAY IT BACKWARD: its cinematic's choreography (src/timeline.js) and its stored tier.
// Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handoutPose, devicePos, paidShare, layRocks } from '../../src/timeline.js';
import { maxExtent } from '../../src/intro.js';
import { parseTimeline } from '../../src/utils/save-data.js';
import { TIMELINE as T, SHIP, CANVAS } from '../../src/config.js';

const dist  = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const times = Array.from({ length: Math.floor(T.duration * 60) }, (_, i) => i / 60);
const thrown = T.windupTime + T.windupDuration;

// A repeatable random(), so a failure can be reproduced.
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};

test('handout: the ship leaves one wormhole, ends inside the other and never jumps', () => {
  assert.ok(dist(handoutPose(T.emergeTime), T.entry) < 0.5);
  const end = handoutPose(thrown + T.flingDuration);
  assert.ok(dist(end, T.exit) < 0.5);
  assert.ok(end.scale <= 0.01);
  assert.ok(T.exitClose >= thrown + T.flingDuration, 'the exit closes on the ship');
  for (let i = 1; i < times.length; i++) {
    const step = dist(handoutPose(times[i]), handoutPose(times[i - 1]));
    assert.ok(step < 30, `it jumps ${step.toFixed(0)} px at t=${times[i].toFixed(2)}`);
  }
});

test('handout: the device is on screen, and all the money is aboard before the throw', () => {
  for (const t of times.filter(t => t >= T.deviceTime)) {
    const { x, y } = devicePos(t);
    assert.ok(x > 40 && x < CANVAS.width - 40 && y > 40 && y < CANVAS.height - 40);
  }
  assert.ok(T.deviceTime + T.deviceFade <= T.beamTime, 'it pays before it has fully appeared');
  assert.equal(paidShare(T.beamTime), 0);
  assert.equal(paidShare(T.windupTime), 1);
});

test('handout: many rocks pass close, and none touches the ship, the device or another rock', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const rocks = layRocks((size) => ({ extent: maxExtent(size) }), T, seeded(seed));
    assert.ok(rocks.length >= 25, `seed ${seed}: only ${rocks.length} rocks`);
    let close = 0;
    for (const r of rocks) {
      let nearest = Infinity;
      for (const t of times) {
        if (t < r.t0 || t > r.t1) continue;
        const p = r.at(t);
        const pose = handoutPose(t);
        if (t >= T.emergeTime && pose.scale > 0) nearest = Math.min(nearest, dist(p, pose) - r.extent - SHIP.size);
        if (t >= T.deviceTime) assert.ok(dist(p, devicePos(t)) > r.extent + T.deviceRadius, `seed ${seed}: a rock hits the device at t=${t.toFixed(2)}`);
        for (const o of rocks) {
          if (o === r || t < o.t0 || t > o.t1) continue;
          assert.ok(dist(p, o.at(t)) > r.extent + o.extent, `seed ${seed}: two rocks overlap at t=${t.toFixed(2)}`);
        }
      }
      assert.ok(nearest > 0, `seed ${seed}: a rock touches the ship`);
      if (nearest < 60) close += 1;
    }
    assert.ok(close >= 5, `seed ${seed}: only ${close} rocks come close`);
  }
});

test('parseTimeline: reads a tier, and ignores anything else', () => {
  const text = (o) => JSON.stringify({ v: T.version, ...o });
  assert.equal(parseTimeline(text({ tier: 0 }), 5), 0);
  assert.equal(parseTimeline(text({ tier: 3 }), 5), 3);
  assert.equal(parseTimeline(text({ tier: 99 }), 5), 4);
  for (const bad of [null, '', '{', 'null', '7', text({}), text({ tier: -1 }), text({ tier: 1.5 }), text({ v: 99, tier: 1 })]) {
    assert.equal(parseTimeline(bad, 5), null, String(bad));
  }
});
