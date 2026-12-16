// Shared Playwright harness: starts the Vite dev server in-process, opens the
// game in headless Chromium, and collects page errors. The dev server is used
// (not a build) because main.js only exposes window.__game in dev.

import { createServer } from 'vite';
import { chromium } from 'playwright';

export async function openGame({ level } = {}) {
  const server = await createServer({ logLevel: 'silent', server: { port: 5199, strictPort: false } });
  await server.listen();
  const base = server.resolvedUrls.local[0];
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });

  const errors = [];
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(level === undefined ? base : `${base}?level=${level}`);
  await page.waitForFunction(() => window.__game?._state === 'splash', null, { timeout: 15000 });

  return {
    page,
    errors,
    async close() {
      await browser.close();
      await server.close();
    },
  };
}

const state = (page) => page.evaluate(() => ({ s: window.__game._state, p: window.__game._stationPhase }));

// Splash → NEW CAMPAIGN → (Esc skips the level-1 intro) → station (dismiss story)
// → LAUNCH → entering → playing, using real key presses so the input path is exercised too.
export async function driveToPlaying(page) {
  await page.keyboard.press('Space'); // NEW CAMPAIGN (default menu item)
  await page.waitForFunction(() => ['intro', 'station'].includes(window.__game._state), null, { timeout: 5000 });
  if (await page.evaluate(() => window.__game._state === 'intro')) await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__game._state === 'station', null, { timeout: 5000 });

  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    const { s, p } = await state(page);
    if (s === 'playing') return;
    if (s === 'station' && (p === 'storytext' || p === 'docked')) {
      await page.keyboard.press('Space'); // dismiss story, then LAUNCH (default)
    }
    await page.waitForTimeout(150);
  }
  throw new Error(`never reached 'playing' (last state: ${JSON.stringify(await state(page))})`);
}
