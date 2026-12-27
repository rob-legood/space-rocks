// The small game behind DO NOT OPEN. EVER. (src/portal.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TinyGame, endlessGlow } from '../../src/portal.js';
import { PORTAL, SHOP } from '../../src/config.js';

test('small game: keeps scoring, stays in its field and never fills up', () => {
  const g = new TinyGame();
  let score = 0;
  for (let minute = 0; minute < 10; minute++) {
    for (let i = 0; i < 60 * 60; i++) {
      g.update(1 / 60);
      for (const { pos } of [g.ship, ...g.rocks, ...g.bullets]) {
        assert.ok(pos.x >= 0 && pos.x <= PORTAL.fieldW && pos.y >= 0 && pos.y <= PORTAL.fieldH);
      }
      assert.ok(g.rocks.length <= PORTAL.waveRocks * 4);
    }
    assert.ok(g.score > score, `nothing was shot in minute ${minute + 1}`);
    score = g.score;
  }
  assert.ok(g.deaths <= 60, `the ship died ${g.deaths} times in 10 minutes`);
});

test('first opening: ENDLESS MODE is dark, then lit for a few seconds before the portal opens', () => {
  const flicker = SHOP.flickerPattern.reduce((s, [d]) => s + d, 0);
  assert.ok(PORTAL.flickerTime > SHOP.openDuration, 'it flickers before the door is open');
  assert.equal(endlessGlow(PORTAL.flickerTime - 0.01), 0);
  assert.equal(endlessGlow(PORTAL.flickerTime + flicker + 0.01), 1);
  assert.ok(PORTAL.portalTime - PORTAL.flickerTime - flicker >= 3);
});
