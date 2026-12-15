// Screenshot the game for visual checks.
//
//   node scripts/screenshot.mjs [level] [seconds] [--keys=ArrowUp,Space]
//
// Starts a new game on `level` (default: normal start), plays through station
// and launch, then waits `seconds` (default 3) of real gameplay — optionally
// holding the given keys — and writes test-results/level-<level>.png plus a
// station shot (test-results/level-<level>-station.png). Prints any page errors.

import { mkdirSync } from 'node:fs';
import { openGame } from '../tests/harness.mjs';

const args = process.argv.slice(2);
const keysArg = args.find((a) => a.startsWith('--keys='));
const [levelArg, secondsArg] = args.filter((a) => !a.startsWith('--'));
const level = levelArg === undefined ? undefined : Number(levelArg);
const seconds = Number(secondsArg ?? 3);
const keys = keysArg ? keysArg.slice(7).split(',').filter(Boolean) : [];
const tag = level ?? 'start';

mkdirSync('test-results', { recursive: true });
const game = await openGame({ level });
const { page, errors } = game;

try {
  await page.keyboard.press('Space'); // START
  await page.waitForFunction(() => window.__game._stationPhase === 'storytext' || window.__game._stationPhase === 'docked',
    null, { timeout: 10000 });
  await page.screenshot({ path: `test-results/level-${tag}-station.png` });

  const deadline = Date.now() + 30000;
  while (Date.now() < deadline && await page.evaluate(() => window.__game._state) !== 'playing') {
    const phase = await page.evaluate(() => window.__game._stationPhase);
    if (phase === 'storytext' || phase === 'docked') await page.keyboard.press('Space');
    await page.waitForTimeout(150);
  }

  for (const k of keys) await page.keyboard.down(k);
  await page.waitForTimeout(seconds * 1000);
  for (const k of keys) await page.keyboard.up(k);

  await page.screenshot({ path: `test-results/level-${tag}.png` });
  console.log(`wrote test-results/level-${tag}-station.png and test-results/level-${tag}.png`);
  console.log(`state: ${await page.evaluate(() => window.__game._state)}`);
} finally {
  if (errors.length) console.error(`page errors:\n${errors.join('\n')}`);
  await game.close();
}
process.exit(errors.length ? 1 : 0);
