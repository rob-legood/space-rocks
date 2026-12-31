// NIGHTMARE CAMPAIGN: the health rules (src/difficulty.js) and the scene that unlocks it (src/nightmare.js).
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { CANVAS, NIGHTMARE, TITLE_MENU, DREADNOUGHT } from '../../src/config.js';
import { setNightmare, rockHp, hostileHp, bossHp } from '../../src/difficulty.js';
import { BossPart } from '../../src/entities/boss.js';
import { createBoss } from '../../src/entities/bosses/index.js';
import { chunkPos, letterLands, piecesHome, menuItemY } from '../../src/nightmare.js';

const R = NIGHTMARE.reveal;
afterEach(() => setNightmare(false));

test('health: unchanged in the normal campaign, higher in Nightmare', () => {
  assert.deepEqual([rockHp('massive', 5), hostileHp(1), bossHp(50)], [5, 1, 50]);
  setNightmare(true);
  assert.deepEqual(['small', 'medium', 'large', 'massive', 'fragile'].map((s) => rockHp(s, 1)), [2, 2, 3, 6, 1]);
  assert.deepEqual([1, 2, 3, 8].map(hostileHp), [2, 3, 5, 12]);
  assert.equal(bossHp(50), 100);
});

test("health: a boss's parts are doubled too", () => {
  setNightmare(true);
  const boss = createBoss('wrangler', 400, 300, { hp: 50 });
  const part = new BossPart(boss, { hp: 6 });
  assert.deepEqual([part.hp, part.maxHp], [12, 12]);
});

test('the Architect: every wave of his crew has someone extra in Nightmare', () => {
  for (const q of DREADNOUGHT.squads) {
    assert.equal(q.nightmare.length, q.waves.length, q.id);
    for (const wave of q.nightmare) assert.ok(wave.length > 0, q.id);
  }
});

test('the scene: the chunk comes in from off screen, moves smoothly, and leaves the screen before the end', () => {
  const y = 390, off = ({ x }) => x < -R.hover.size || x > CANVAS.width + R.hover.size;
  assert.ok(off(chunkPos(0, y)) && off(chunkPos(R.duration, y)));
  let last = chunkPos(0, y);
  for (let t = 0; t < R.duration; t += 1 / 60) {
    const p = chunkPos(t, y);
    assert.ok(Math.hypot(p.x - last.x, p.y - last.y) < 14, `it jumps at ${t.toFixed(2)} s`);
    last = p;
  }
});

test('the scene: every letter lands before the slam, and the chunk leaves mending but not whole', () => {
  const letters = TITLE_MENU.nightmareItem.label.replace(' ', '').length;
  assert.ok(letterLands(letters - 1) < R.slamAt && R.slamAt + R.slamTime < R.leave[0]);
  const left = piecesHome(R.leave[1]);
  assert.ok(piecesHome(R.leave[0]) > R.pieces && left > piecesHome(R.leave[0]) && left < 16, `${left} pieces`);
});

test('title menu: six items stay clear of the hint at the bottom', () => {
  assert.ok(menuItemY(5, 6) + 20 < CANVAS.height + TITLE_MENU.hintY);
});
