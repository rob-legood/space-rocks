// Browser smoke test. Run with `npm run test:smoke`.
//
// 1. Plays through the real flow: splash → station → launch → playing, then
//    flies and shoots for a few seconds.
// 2. Sweeps every level (0 … LEVELS.length + 1): spawns it and steps the
//    simulation ~20 s of game time with the ship invulnerable, rendering as it
//    goes. Any thrown error fails the test, except on levels that reference a
//    planned-but-unbuilt spawn type (reported as known crashes).
//
// On failure a screenshot is written to test-results/smoke-failure.png.

import { mkdirSync } from 'node:fs';
import { openGame, driveToPlaying } from './harness.mjs';
import { analyzeLevels } from '../scripts/level-data.mjs';

const { levelCount, crashingLevels } = analyzeLevels();
const failures = [];
const knownCrashes = [];

const game = await openGame();
const { page, errors } = game;

try {
  // --- 1a. Shift+0 on splash starts the LEVEL_ZERO dev sandbox ----------
  await page.keyboard.down('Shift');
  await page.keyboard.press('Digit0');
  await page.keyboard.up('Shift');
  await page.waitForFunction(() => window.__game._state === 'station', null, { timeout: 5000 });
  const sandboxLevel = await page.evaluate(() => window.__game._level);
  if (sandboxLevel !== 0) failures.push(`Shift+0 on splash started level ${sandboxLevel}, expected 0`);
  else console.log('ok    Shift+0 on splash → dev sandbox (level 0)');
  await page.evaluate(() => { window.__game._resetGame(); window.__game._state = 'splash'; });

  // --- 1b. Real flow: START → level 1 ------------------------------------
  await driveToPlaying(page);
  const startLevel = await page.evaluate(() => window.__game._level);
  if (startLevel !== 1) failures.push(`START began on level ${startLevel}, expected 1`);
  await page.keyboard.down('ArrowUp');
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Space');
    await page.keyboard.press(i % 2 ? 'ArrowLeft' : 'ArrowRight');
    await page.waitForTimeout(400);
  }
  await page.keyboard.up('ArrowUp');
  if (errors.length) failures.push(`real flow: ${errors.splice(0).join('\n')}`);
  else console.log('ok    real flow: splash → station → playing, flew and fired');

  // --- 2. Level sweep ----------------------------------------------------
  for (let n = 0; n <= levelCount + 1; n++) {
    const result = await page.evaluate((n) => {
      const g = window.__game;
      try {
        g._level = n - 1;
        g._advanceLevel();      // spawns level n, enters station
        g._startEntering();
        g._state = 'playing';
        for (let i = 0; i < 1200; i++) {   // ~20 s at 60 fps
          g._invulnTimer = 1e9;
          g.update(1 / 60);
          if (i % 20 === 0) g.render();
        }
        return { ok: true, state: g._state };
      } catch (e) {
        return { ok: false, error: e.stack || String(e) };
      }
    }, n);
    // Let the real rAF loop run a few frames too, to surface async errors.
    await page.waitForTimeout(50);
    const async = errors.splice(0);
    const error = result.ok ? async.join('\n') : result.error;

    if (!error) console.log(`ok    level ${n} (ended in '${result.state}')`);
    else if (crashingLevels.has(n)) knownCrashes.push(n);
    else failures.push(`level ${n}: ${error}`);
  }
} catch (e) {
  failures.push(e.stack || String(e));
} finally {
  if (failures.length) {
    mkdirSync('test-results', { recursive: true });
    await page.screenshot({ path: 'test-results/smoke-failure.png' }).catch(() => {});
  }
  await game.close();
}

if (knownCrashes.length) {
  console.warn(`warn  known crashes (planned spawn types not built yet): levels ${knownCrashes.join(', ')}`);
}
for (const f of failures) console.error(`FAIL  ${f}`);
console.log(`smoke: ${failures.length ? 'FAILED' : 'passed'} (${failures.length} failure(s), ${knownCrashes.length} known crash(es))`);
process.exit(failures.length ? 1 : 0);
