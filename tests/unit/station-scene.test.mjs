// The station interior's crew and cat. Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CANVAS, DECKS, SHOP } from '../../src/config.js';
import { StationScene, crewCount } from '../../src/station-scene.js';

test('crew: thins out as the story says', () => {
  assert.equal(crewCount(16), 4); // "the four people who haven't resigned this week"
  assert.equal(crewCount(22), 3); // "the three remaining crew members"
  assert.equal(crewCount(51), 3); // "All three of them."
  for (let n = 1; n <= 51; n++) assert.ok(crewCount(n) <= crewCount(n - 1), `the crew grows at level ${n}`);
});

test('station scene: an hour aboard strands nobody', () => {
  const scene = new StationScene(2);
  const actors = [...scene.crew, scene.cat];
  const visited = actors.map(() => new Set());
  const poses = new Set();
  const stuck = actors.map(() => 0);
  const dt = 1 / 30;
  for (let i = 0; i < 3600 / dt; i++) {
    const before = actors.map(a => a.steps[0]);
    scene.update(dt);
    actors.forEach((a, n) => {
      assert.ok(a.x >= 0 && a.x <= CANVAS.width && a.y >= SHOP.gridY && a.y <= CANVAS.height, `actor ${n} is at ${a.x}, ${a.y}`);
      assert.ok(a.alpha >= 0 && a.alpha <= 1);
      stuck[n] = before[n] && a.steps[0] === before[n] ? stuck[n] + dt : 0;
      assert.ok(stuck[n] < 120, `actor ${n} is stuck on ${JSON.stringify(a.steps[0])}`);
      visited[n].add(a.row);
    });
    poses.add(scene.cat.pose);
  }
  visited.forEach((rows, n) => assert.equal(rows.size, SHOP.rows, `actor ${n} never left some rows`));
  for (const pose of ['walk', 'nap', 'sit', 'climb']) assert.ok(poses.has(pose), `the cat never ${pose}s`);
  assert.equal(scene.crew.length, DECKS.crewByLevel[0][1]);
});
