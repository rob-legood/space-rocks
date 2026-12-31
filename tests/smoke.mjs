// Browser smoke test. Run with `npm run test:smoke`.
//
// 1. Plays through the real flow: splash → station → launch → playing, then
//    flies and shoots for a few seconds.
// 2. Sweeps every level (0 … LEVELS.length + 1): spawns it and steps the
//    simulation ~20 s of game time with the ship invulnerable, rendering as it
//    goes. Any thrown error fails the test. Levels that reference a
//    planned-but-unbuilt spawn type must still load (those spawns are skipped).
//
// On failure a screenshot is written to test-results/smoke-failure.png.

import { mkdirSync } from 'node:fs';
import { openGame, driveToPlaying } from './harness.mjs';
import { analyzeLevels } from '../scripts/level-data.mjs';

const { levelCount, incompleteLevels } = analyzeLevels();
const failures = [];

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
  const bay = await page.evaluate(async () => {
    const { doors } = (await import('/src/upgrades.json')).default;
    return { closed: window.__game._bayClosed(), hidden: doors.filter(d => !window.__game._revealedDoors[d.id]).map(d => d.id) };
  });
  if (bay.closed || bay.hidden.length) failures.push(`sandbox upgrade bay: closed ${bay.closed}, doors not shown: ${bay.hidden.join(', ')}`);
  else console.log('ok    dev sandbox: the upgrade bay is open with every door');
  await page.evaluate(() => { window.__game._resetGame(); window.__game._state = 'splash'; });

  // --- 1a. F2 + Shift+J: the JUMP TO picker docks at the chosen level --------
  {
    const press = async (key) => { await page.keyboard.press(key); await page.waitForTimeout(50); };
    await press('F2');
    await page.keyboard.down('Shift');
    await press('KeyJ');
    await page.keyboard.up('Shift');
    await page.waitForFunction(() => window.__game._jumpPicker, null, { timeout: 5000 });
    await press('ArrowRight'); // 1 → 11
    await press('ArrowRight'); // → 21
    await press('ArrowDown');  // → 20
    await press('Enter');
    await page.waitForFunction(() => window.__game._state === 'station' && !window.__game._jumpPicker, null, { timeout: 5000 });
    const jumped = await page.evaluate(() => window.__game._level);
    if (jumped !== 20) failures.push(`Shift+J picker jumped to level ${jumped}, expected 20`);
    else console.log('ok    F2 + Shift+J picker → station, level 20');
    await press('F2');
    await page.evaluate(() => { window.__game._resetGame(); window.__game._state = 'splash'; });
  }

  // --- 1a. A mid-run jump: doors from the levels skipped are lit when it docks ------
  {
    const dark = await page.evaluate(async () => {
      const { doors } = (await import('/src/upgrades.json')).default;
      const g = window.__game;
      const missing = (level) => {
        g._resetGame(2);
        g._state = 'playing';
        g._jumpToLevel(level, true);
        return doors.filter(d => d.unlockLevel < level - 1 && (!g._revealedDoors[d.id] || g._doorFlickers[d.id] !== undefined)).map(d => d.id);
      };
      const found = missing(49);
      g._resetGame(2);
      for (const id of Object.keys(g._revealedDoors)) delete g._revealedDoors[id];
      g._jumpToLevel(1, true);
      if (Object.keys(g._revealedDoors).length) found.push('doors open on level 1');
      g._resetGame();
      g._state = 'splash';
      return found;
    });
    if (dark.length) failures.push(`mid-run jump: ${dark.join(', ')}`);
    else console.log('ok    mid-run jump: doors from the skipped levels are lit on arrival');
  }

  // --- 1a'. Campaign intro: text box → cinematic → title card → station --------
  // Space dismisses the text box; the rest is stepped in-page at 30 fps (no waiting
  // ~15 s of real time), rendering every frame.
  {
    const introFail = (msg) => failures.push(`intro: ${msg}`);
    await page.keyboard.press('Space'); // NEW CAMPAIGN
    await page.waitForFunction(() => window.__game._state === 'intro', null, { timeout: 5000 });
    // Page through the captain's log: each Space turns a page, the last starts the cinematic.
    const pages = await page.evaluate(() => window.__game._intro.pages);
    for (let p = 1; p < pages; p++) {
      await page.keyboard.press('Space');
      await page.waitForFunction((p) => window.__game._intro?.page === p, p, { timeout: 5000 });
    }
    await page.keyboard.press('Space'); // last page: dismiss the captain's log
    await page.waitForFunction(() => window.__game._intro?.phase === 'cinematic', null, { timeout: 5000 });
    const end = await page.evaluate(() => {
      const g = window.__game;
      const phases = new Set();
      for (let i = 0; i < 2000 && g._state === 'intro'; i++) {
        phases.add(g._intro.phase);
        g.update(1 / 30);
        g.render();
      }
      return { state: g._state, level: g._level, phases: [...phases] };
    });
    if (end.state !== 'station') introFail(`ended in '${end.state}', expected 'station'`);
    else if (end.level !== 1) introFail(`led to level ${end.level}, expected 1`);
    else if (!end.phases.includes('title')) introFail(`never showed the title card (phases: ${end.phases})`);
    if (errors.length) introFail(errors.splice(0).join('\n'));
    if (!failures.some((f) => f.startsWith('intro:'))) console.log('ok    intro: log → cinematic → title card → station (level 1)');
    await page.evaluate(() => { window.__game._resetGame(); window.__game._state = 'splash'; });
  }

  // --- 1b. Real flow: NEW CAMPAIGN → level 1 (Esc skips the intro) -------------
  await driveToPlaying(page);
  const startLevel = await page.evaluate(() => window.__game._level);
  if (startLevel !== 1) failures.push(`NEW CAMPAIGN began on level ${startLevel}, expected 1`);
  await page.keyboard.down('ArrowUp');
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Space');
    await page.keyboard.press(i % 2 ? 'ArrowLeft' : 'ArrowRight');
    await page.waitForTimeout(400);
  }
  await page.keyboard.up('ArrowUp');
  if (errors.length) failures.push(`real flow: ${errors.splice(0).join('\n')}`);
  else console.log('ok    real flow: splash → station → playing, flew and fired');

  // --- 1c. Pause: Esc freezes play, Esc resumes, QUIT TO TITLE returns to splash
  {
    const snap = () => page.evaluate(() => ({ paused: window.__game._paused, state: window.__game._state, x: window.__game.ship.pos.x, y: window.__game.ship.pos.y }));
    const pauseFail = (msg) => failures.push(`pause: ${msg}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    const a = await snap();
    await page.waitForTimeout(300);
    const b = await snap();
    if (!a.paused) pauseFail('Esc did not pause');
    else if (a.x !== b.x || a.y !== b.y) pauseFail('ship kept moving while paused');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    if ((await snap()).paused) pauseFail('Esc did not resume');
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(100);
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(100);
    await page.keyboard.press('Space');
    await page.waitForTimeout(100);
    const c = await snap();
    if (c.paused || c.state !== 'splash') pauseFail(`QUIT TO TITLE left state '${c.state}', paused ${c.paused}`);
    if (errors.length) pauseFail(errors.splice(0).join('\n'));
    if (!failures.some((f) => f.startsWith('pause:'))) console.log('ok    pause: Esc pauses and resumes, QUIT TO TITLE → splash');
  }

  // --- 1d. Destroy one of everything ------------------------------------
  // The level sweep never shoots, so kill paths (asteroid splits of every size,
  // hostile explosions) are exercised here. A throw in any of them freezes the game.
  {
    const { ASTEROID } = await import('../src/config.js');
    const sizes = Object.keys(ASTEROID.sizes);
    const result = await page.evaluate((sizes) => {
      const g = window.__game;
      try {
        g._level = 0;
        g._advanceLevel();      // level 1: has a large asteroid to borrow the class from
        g._startEntering();
        g._state = 'playing';
        const Asteroid = g.asteroids[0].constructor;
        for (const size of sizes) {
          const a = new Asteroid(100, 100, size);
          g.asteroids.push(a);
          g.splitAsteroid(a);
        }
        for (const type of ['enemy', 'drone', 'bomber', 'stealth']) {
          const h = g._spawnHostile(type, 200, 200, { hp: 1 });
          h.hp = 0;
        }
        for (let i = 0; i < 120; i++) { g._invulnTimer = 1e9; g.update(1 / 60); if (i % 20 === 0) g.render(); }
        return { ok: true };
      } catch (e) { return { ok: false, error: e.stack || String(e) }; }
    }, sizes);
    const async = errors.splice(0);
    if (!result.ok || async.length) failures.push(`destroy-all: ${result.ok ? async.join('\n') : result.error}`);
    else console.log(`ok    destroyed every asteroid size (${sizes.join(', ')}) and hostile type`);
  }

  // --- 1e'. The Queen (L35): the field is cleared, and the exit that opens is her -------
  {
    const result = await page.evaluate(() => {
      try {
        const g = window.__game;
        const run = (n) => { for (let i = 0; i < n; i++) { g.update(1 / 60); g.render(); } };
        g._resetGame(35);
        g._state = 'playing';
        g._invulnTimer = 1e9;
        g._getUpgradeValue = (id) => id === 'wormholeMagnet' ? true : Object.getPrototypeOf(g)._getUpgradeValue.call(g, id);
        for (const k of ['asteroids', '_drones', '_plasmaClouds', '_arrivals']) g[k] = [];
        g._pendingEnemySpawns = g._pendingEnemySpawns.filter(p => p.lure);
        g._spawnResources({ x: 100, y: 100 }, { minCoins: 4, maxCoins: 4 });
        const bank = g._score;
        run(2);
        const boss = g._bosses[0];
        if (g._state !== 'playing' || !boss?.lurking) return `no false exit (state '${g._state}')`;
        boss.actT = -1e9; // don't drift
        g.ship.pos = { x: (boss.pos.x + g.bounds.width / 2) % g.bounds.width, y: boss.pos.y };
        // On her side of the field, so the ship is never in their way.
        for (const c of g._coins) c.pos = { x: boss.pos.x, y: (boss.pos.y + 200) % g.bounds.height };
        run(400);
        if (g._bossBar || g._bossMessage || g._arena) return 'something gave the false exit away';
        if (g._combatMusic() !== 'victory') return `false exit music '${g._combatMusic()}'`;
        if (g._score !== bank || boss.swallowed.coins !== 4) return `it swallowed ${boss.swallowed.coins} coins, expected 4`;
        g.ship.pos = { x: boss.pos.x + 60, y: boss.pos.y };
        run(400);
        if (boss.act !== 'holes' || !g._arena || !g._bossBar) return `act '${boss.act}' after the bite`;
        run(1200);
        boss.hit(boss.maxHp, { force: true }); // through the holes ...
        if (boss.act !== 'through') return `act '${boss.act}' after the holes`;
        run(260);
        if (boss.act !== 'leash' || boss.livingParts.length !== 3) return `act '${boss.act}', ${boss.livingParts.length} bolts`;
        g._coins = [];
        for (let i = 0; i < 1500; i++) { for (const b of boss.livingParts) b.hp = b.maxHp; run(1); } // every order
        for (let i = 0; i < 3; i++) { boss.hit(1, { force: true }); run(30); }
        if (boss.act !== 'free' || g._bossBar?.target === boss && g._bossBar.alpha >= 1) return `act '${boss.act}' after the bolts`;
        // Stay across the field from her: the exit opens where she leaves, unless the ship is near.
        const across = (n) => {
          for (let i = 0; i < n; i++) {
            if (g._bosses.length) g.ship.pos = { x: (boss.pos.x + g.bounds.width / 2) % g.bounds.width, y: (boss.pos.y + g.bounds.height / 2) % g.bounds.height };
            g.ship.vel = { x: 0, y: 0 };
            run(1);
          }
        };
        across(300);
        if (g._drones.length || g.asteroids.length) return 'something is still fighting after she is freed';
        across(300);
        if (g._exitWormhole && g._wrappedDelta(g._exitWormhole.pos, g._exitAt).x !== 0) return 'the exit is not where she left';
        delete g._getUpgradeValue;
        return g._state === 'levelcomplete' ? null : `state '${g._state}' after she was beaten`;
      } catch (e) { return e.stack; }
    });
    const async = errors.splice(0);
    if (result || async.length) failures.push(`queen: ${result ?? async.join('\n')}`);
    else console.log('ok    queen: false exit, swallowed coins, the bite, the holes, the real exit');
  }

  // --- 1e''. WORMHOLE EARPLUGS: the exit opens once only rocks are left ----------------
  {
    const result = await page.evaluate(() => {
      const g = window.__game;
      const real = Object.getPrototypeOf(g)._getUpgradeValue;
      const own = (...ids) => { g._getUpgradeValue = (id) => ids.includes(id) ? true : real.call(g, id); };
      const run = (n) => { for (let i = 0; i < n; i++) { g._invulnTimer = 1e9; g.update(1 / 60); g.render(); } };
      const park = () => { g.ship.pos = { x: g._exitWormhole.pos.x + g.bounds.width / 2, y: g._exitWormhole.pos.y }; g.ship.vel = { x: 0, y: 0 }; };
      const start = (level) => {
        g._resetGame(level);
        g._state = 'playing';
        g._blackholes = [];
        for (const a of g.asteroids) a.vel = { x: 0, y: 0 };
      };
      try {
        // Without them, rocks keep the exit shut.
        start(14);
        g._pendingEnemySpawns = [];
        own();
        run(5);
        if (g._exitWormhole) return 'the exit opened early without the earplugs';
        // A ship still to come, a mine or a comet jams it; a rock still to come doesn't.
        own('earplugs');
        g._pendingEnemySpawns = [{ type: 'enemy', timer: 1e9 }];
        run(2);
        if (g._exitWormhole) return 'the exit opened with a ship still to come';
        g._pendingEnemySpawns = [];
        for (const [list, type] of [['_mines', 'mine'], ['_comets', 'comet']]) {
          g._placeEntry({ type }, 5, 5);
          g._checkExit();
          if (g._exitWormhole) return `the exit opened with a ${type} left`;
          g[list] = [];
        }
        g._pendingEnemySpawns = [{ type: 'large', timer: 1e9 }];
        run(1);
        const hole = g._exitWormhole;
        if (!hole || g._state !== 'playing') return `no early exit (state '${g._state}')`;
        if (!g._bossMessage) return 'Dobbs did not explain the first early exit';
        const d = g._wrappedDelta(g.ship.pos, hole.pos);
        if (Math.hypot(d.x, d.y) > 265) return 'the exit is not near the ship';
        // Mine the rest: the same exit stays, and the level is clear.
        park();
        g._pendingEnemySpawns = [];
        g.asteroids = [];
        run(1);
        if (g._state !== 'levelcomplete' || g._exitWormhole !== hole) return 'clearing the rocks changed the exit';
        // Leave the rocks behind.
        start(14);
        g._pendingEnemySpawns = [];
        run(1);
        if (!g.asteroids.length) return 'no rocks to leave behind';
        g.ship.pos = { ...g._exitWormhole.pos };
        run(1);
        if (g._state !== 'exiting') return `state '${g._state}' in the early exit`;
        run(60);
        if (g._state !== 'station' || g._level !== 15 || g._exitWormhole) return `state '${g._state}', level ${g._level} after leaving`;
        // The Queen passes herself off as an early exit too, and doesn't lose a rock on its way.
        start(35);
        g._drones = [];
        g._arrivals = [];
        g._pendingEnemySpawns = [{ type: 'large', timer: 1e9 }, ...g._pendingEnemySpawns.filter(p => p.lure)];
        run(1);
        if (!g._bosses[0]?.lurking || g._exitWormhole || g._bossMessage) return 'the Queen did not take the early exit\'s place';
        if (g._pendingEnemySpawns.length !== 1) return 'the trap took a rock with it';
        return null;
      } catch (e) { return e.stack; } finally { delete g._getUpgradeValue; }
    });
    const async = errors.splice(0);
    if (result || async.length) failures.push(`earplugs: ${result ?? async.join('\n')}`);
    else console.log('ok    earplugs: jammed by ships, mines and comets; opens on rocks alone; rocks can be left behind');
  }

  // --- 1e. Boss lifecycle (L5): arrival → armour → phases → death sequence → loot → level complete
  {
    const result = await page.evaluate(() => {
      const g = window.__game;
      const run = (s) => { for (let i = 0; i < s * 60; i++) { g._invulnTimer = 1e9; g.update(1 / 60); if (i % 10 === 0) g.render(); } };
      try {
        g._level = 4;
        g._advanceLevel();
        g._startEntering();
        g._state = 'playing';
        for (const p of g._pendingEnemySpawns) if (p.type === 'boss') p.timer = 0;
        run(0.1);
        // The arena grows and the camera pulls back first; the boss waits for it to land.
        if (!g._arena || g.bounds.width <= g.canvas.width) return { ok: false, error: 'arena did not expand before the boss' };
        if (g._bosses.length) return { ok: false, error: 'boss arrived before the arena pull-back landed' };
        for (let i = 0; i < 600 && !g._bosses.length; i++) run(1 / 60);
        const boss = g._bosses[0];
        if (!boss) return { ok: false, error: 'boss never arrived' };
        if (g._bossBarTarget() !== boss) return { ok: false, error: 'HP bar is not following the boss' };
        if (!g._bossMessage) return { ok: false, error: 'no arrival banner' };
        if (g._combatMusic() !== 'bossWrangler') return { ok: false, error: `music '${g._combatMusic()}', expected 'bossWrangler'` };
        run(1.5); // warp-in
        g.asteroids = [];
        boss.hp = boss.maxHp = 50;
        const part = boss.addPart({ offset: { x: 40, y: 0 }, hp: 2, protects: true });
        g._hitBoss(boss, 5, boss.pos);
        if (boss.hp !== 50) return { ok: false, error: 'armoured body took damage' };
        g._hitBossPart(boss, part, 2, part.pos);
        if (!part.dead) return { ok: false, error: 'part survived its hp' };
        g._hitBoss(boss, 26, boss.pos);           // 24/50: phase 1
        g._hitBoss(boss, 20, boss.pos);           // 4/50: phase 2
        run(0.1);
        if (boss.phase !== 2) return { ok: false, error: `phase ${boss.phase}, expected 2` };
        if (g._combatMusic() !== 'bossWranglerFrenzy') return { ok: false, error: `music '${g._combatMusic()}' in Frenzy` };
        const coinsBefore = g._coins.length;
        g._hitBoss(boss, 10, boss.pos);
        run(0.05);
        if (!boss.dying) return { ok: false, error: 'boss did not start dying' };
        let sawSlowMo = false;
        for (let i = 0; i < 300 && g._bosses.length; i++) { run(1 / 60); sawSlowMo ||= g._slowMo > 0; }
        sawSlowMo ||= g._slowMo > 0;
        if (g._bosses.length) return { ok: false, error: 'death sequence never finished' };
        if (!sawSlowMo) return { ok: false, error: 'no slow-mo on the final explosion' };
        if (g._coins.length <= coinsBefore) return { ok: false, error: 'no loot burst' };
        g._pendingEnemySpawns = [];
        run(0.5);
        if (g._state !== 'levelcomplete') return { ok: false, error: `state '${g._state}' after the boss died, expected 'levelcomplete'` };
        run(1.5);
        if (g._bossBar) return { ok: false, error: 'HP bar did not fade out' };

        // The Original (L40): the bar is his, then the printer's once he turns on it.
        g._level = 39;
        g._advanceLevel();
        g._startEntering();
        g._state = 'playing';
        g._invulnTimer = 999;
        for (let i = 0; i < 60 * 8 && !g._bosses[0]?.vulnerable; i++) run(1 / 60);
        run(0.1);
        const o = g._bosses[0];
        if (o?.name !== 'original' || g._bossBar?.title !== 'THE ORIGINAL') return { ok: false, error: `L40 boss bar: ${g._bossBar?.title}` };
        o._startTurn();
        run(4);
        if (g._bossBar?.title !== 'THE PRINTER') return { ok: false, error: `L40 bar while he rams the printer: ${g._bossBar?.title}` };
        return { ok: true };
      } catch (e) { return { ok: false, error: e.stack || String(e) }; }
    });
    const async = errors.splice(0);
    if (!result.ok || async.length) failures.push(`boss: ${result.ok ? async.join('\n') : result.error}`);
    else console.log('ok    boss: arrival, music, armour, phases, death sequence, loot, level complete; both L40 bars');
  }

  // --- 1e2. The Architect (L45): in, a rewind from inside, the Queen's child, the reactor, out, L46
  {
    const result = await page.evaluate(() => {
      const g = window.__game;
      const run = (s, f) => { for (let i = 0; i < s * 60; i++) { g._invulnTimer = 9; f?.(); g.update(1 / 60); if (i % 20 === 0) g.render(); } };
      const until = (f, s) => { for (let i = 0; i < s * 60 && !f(); i++) run(1 / 60); return f(); };
      const enter = () => { g._startEntering(); g._state = 'playing'; return until(() => g._hull && g._bosses[0].act === 'inside', 20); };
      try {
        g._resetGame(1);
        g._level = 44;
        g._advanceLevel();
        if (!enter()) return 'never got inside his ship';
        g._snapshot = { level: 45, score: 0, lives: 3 };
        g._rewindReady = true;
        g._tape = { frames: [], next: 0, timer: 0, due: false };
        g._startRewind();
        if (!until(() => g._state === 'station', 30)) return `rewind ended in '${g._state}'`;
        if (g._level !== 45 || g._hull || g.bounds.width !== g.canvas.width) return 'the rewind left his ship behind';

        if (!enter()) return 'never got inside his ship the second time';
        const boss = g._bosses[0];
        g.ship.pos = { x: 1950, y: 2960 }; // under a turret in the throat
        g.ship.vel = { x: 0, y: 0 };
        const turret = boss.parts.find(p => p.kind === 'turret' && Math.hypot(p.pos.x - 1950, p.pos.y - 2800) < 20);
        g._callBrood();
        run(9, () => { g.ship.vel = { x: 0, y: 0 }; });
        if (turret.hp === turret.maxHp) return "the Queen's child left the turret alone";
        if (g._bossBarTarget()) return 'HP bar up before the reactor';
        for (let i = 0; i < 6; i++) g._devSkipHull();
        run(0.2);
        if (boss.act !== 'core' || g._bossBarTarget() !== boss) return `act '${boss.act}' in the reactor`;
        for (const p of boss.parts) if (p.kind === 'coupling') g._hitBossPart(boss, p, 99, p.pos);
        g._hitBoss(boss, 999, boss.pos);
        run(0.1);
        if (boss.act !== 'escape') return `act '${boss.act}' after the reactor went`;
        run(2);
        if (Math.abs(g.ship.pos.y - 3680) > 40 || g._camera().cx + g.canvas.width / 2 / g._camera().zoom < 11250) return 'the way out is off screen';
        g.ship.pos = { x: 11500, y: 6500 };
        if (!until(() => !g._hull && !g._bosses.length, 20)) return 'his ship never finished blowing up';
        run(0.5);
        if (g._coins.length < 50) return `only ${g._coins.length} coins`;
        if (g._state !== 'levelcomplete') return `state '${g._state}' at the end`;
        g._advanceLevel();
        return g._level === 46 && g.asteroids.length ? null : `level ${g._level} after his`;
      } catch (e) { return e.stack; }
    });
    const async = errors.splice(0);
    if (result || async.length) failures.push(`architect: ${result ?? async.join('\n')}`);
    else console.log('ok    architect: inside, a rewind, the child, the reactor, the way out, on to L46');
  }

  // --- 1f. Dying, and regressions: black-hole respawns, lost focus, low frame rates, loop errors
  {
    const check = async (name, fn) => {
      const error = await fn().catch((e) => e.stack || String(e));
      const async = errors.splice(0).join('\n');
      if (error || async) failures.push(`${name}: ${error || async}`);
      else console.log(`ok    ${name}`);
    };

    await check('black hole: respawns land clear of it, and invulnerability holds inside it', () => page.evaluate(async () => {
      const g = window.__game;
      const { Blackhole } = await import('/src/entities/blackhole.js');
      const { WARP } = await import('/src/config.js');
      g._resetGame(1);
      g._state = 'playing';
      g._pendingEnemySpawns = [];
      g.asteroids = g.asteroids.slice(0, 1);
      g.asteroids[0].pos = { x: 50, y: 50 };
      g.asteroids[0].vel = { x: 0, y: 0 };
      const hole = new Blackhole(400, 300);
      g._blackholes = [hole];
      for (let i = 0; i < 2000; i++) {
        const p = g._randomRespawnPos();
        const d = Math.hypot(p.x - 400, p.y - 300);
        if (!(d >= WARP.holeClearance)) return `respawned ${d.toFixed(0)} px from the hole`;
      }
      const lives = g._lives;
      g.ship.pos = { x: 403, y: 300 };
      g.ship.vel = { x: 0, y: 0 };
      g._invulnTimer = 1;
      for (let i = 0; i < 30; i++) g.update(1 / 60);
      if (g._lives !== lives) return 'killed while invulnerable';
      for (let i = 0; i < 60; i++) g.update(1 / 60);
      if (g._lives !== lives - 1) return 'not killed once invulnerability ran out';
      return null;
    }));

    await check('death: respawn, then GAME OVER, then a clean new game', async () => {
      const error = await page.evaluate(() => {
        const g = window.__game;
        const step = (s) => { for (let i = 0; i < s * 60; i++) { g.update(1 / 60); g.render(); } };
        const crash = () => { // park a rock on the ship; nothing else in play
          const rock = g.asteroids[0];
          g.asteroids = [rock];
          rock.vel = { x: 0, y: 0 };
          rock.pos = { ...g.ship.pos };
          g._invulnTimer = 0;
          g.update(1 / 60);
          rock.pos = { x: 5, y: 5 };
        };
        g._resetGame(1);
        g._state = 'playing';
        g._pendingEnemySpawns = [];
        const lives = g._lives;
        crash();
        if (g._lives !== lives - 1 || !g.ship.dead) return `after a crash: ${g._lives} of ${lives} lives, dead ${g.ship.dead}`;
        step(1);
        if (g.ship.dead || g._state !== 'playing') return 'the ship did not come back';
        if (!(g._invulnTimer > 0)) return 'it came back without invulnerability';
        g._lives = 1;
        g._spawnHostile('enemy', 700, 500, {});
        g._spawnCoins({ x: 700, y: 500 }, 3);
        crash();
        if (g._state !== 'gameover') return `state '${g._state}' after the last life`;
        if (g._enemies.length || g._coins.length) return 'hostiles or pickups survived GAME OVER';
        if (!g.asteroids.length || !g._fragments.length) return 'the GAME OVER backdrop is empty';
        step(1);
        return null;
      });
      if (error) return error;
      await page.keyboard.press('Space');
      await page.waitForFunction(() => window.__game._state === 'splash', null, { timeout: 5000 });
      return page.evaluate(() => (window.__game._fragments.length || window.__game._lives < 2 ? 'the new game was not reset' : null));
    });

    await check('L50: the Truth Engine comes once only rocks are left, and clears them, then the ending, then the title', () => page.evaluate(async () => {
      const g = window.__game;
      const { ENDING } = await import('/src/config.js');
      const step = (s) => { for (let i = 0; i < s * 60; i++) { g._invulnTimer = 9; g.update(1 / 60); if (i % 10 === 0) g.render(); } };
      g._resetGame(50);
      g._state = 'playing';
      step(8);
      if (g._bosses.length) return 'the boss did not wait for the field';
      const boss = g._pendingEnemySpawns.filter((p) => p.type === 'boss'), rocks = g.asteroids;
      g._clearField();
      g._pendingEnemySpawns = boss;
      g.asteroids = rocks;
      if (!rocks.length) return 'no rocks to test with';
      step(12);
      if (g.asteroids.length) return `${g.asteroids.length} rocks survived the wave`;
      if (g._bosses[0]?.name !== 'truth' || !g._bosses[0].warp) return `no Truth Engine (${g._state})`;
      g._bosses = [];
      step(1);
      if (g._state !== 'levelcomplete') return `state '${g._state}' with the boss gone`;
      g.ship.pos = { ...g._exitWormhole.pos };
      for (let i = 0; i < 10 && g._state !== 'station'; i++) step(1);
      if (g._state !== 'station' || !g._ending || g._canSave()) return `no ending at the dock (${g._state})`;
      step(1);
      for (let i = 0; i < 40 && g._state === 'station'; i++) { g.input.consumeFire = () => true; step(0.5); delete g.input.consumeFire; }
      if (g._state !== 'ending') return `stuck at the dock: ${g._stationPhase}, page ${g._storyPage} of ${g._storyPages}`;
      step(ENDING.dockHold + ENDING.fadeOut + ENDING.promptAt + 1);
      if (g._state !== 'ending') return 'the end card did not wait';
      g.input.consumeFire = () => true;
      g.update(1 / 60);
      delete g.input.consumeFire;
      if (g._state !== 'splash' || g._ending) return `state '${g._state}' after the end card`;
      if (g._nightmareState !== 'unlocked') return 'finishing the campaign did not unlock NIGHTMARE';
      g._clearNightmare();
      return null;
    }));

    await check('Mulligan: shots glance off the pair while it beams, and hurt it once it opens', () => page.evaluate(async () => {
      const g = window.__game;
      const { Asteroid } = await import('/src/entities/asteroid.js');
      const { Bullet } = await import('/src/entities/bullet.js');
      const step = (s) => { for (let i = 0; i < s * 60; i++) { g._invulnTimer = 9; g.update(1 / 60); if (i % 10 === 0) g.render(); } };
      const shoot = (o) => { const b = new Bullet(g.ship); b.pos = { ...o.pos }; b.vel = { x: 0, y: 0 }; g.bullets = [b]; g._invulnTimer = 9; g.update(1 / 60); return g.bullets.length === 0; };
      g._resetGame(1);
      g._state = 'playing';
      g._pendingEnemySpawns = [];
      g.ship.pos = { x: 100, y: 100 };
      const rock = new Asteroid(500, 400, 'small');
      rock.vel = { x: 0, y: 0 };
      g.asteroids = [rock];
      const m = g._spawnHostile('mulligan', 400, 400, { speed: 0, minCoins: 5, maxCoins: 5 });
      for (let i = 0; i < 300 && m.state !== 'beam'; i++) step(1 / 60);
      if (m.state !== 'beam') return `never locked on (${m.state})`;
      step(0.5);
      const hp = m.hp;
      if (!shoot(m) || !shoot(rock)) return 'a shot went through';
      if (m.hp !== hp || !g.asteroids.includes(rock)) return 'something was hurt mid-beam';
      for (let i = 0; i < 300 && m.state === 'beam'; i++) step(1 / 60);
      step(0.5);
      if (rock.size !== 'large') return `the rock ended up ${rock.size}`;
      shoot(m);
      if (m.hp !== hp - 1) return 'no damage while it recharges';
      m.hp = 1;
      shoot(m);
      if (g._mulligans.length || !g._coins.length) return 'it did not die and drop its loot';
      return null;
    }));

    await check('save: SAVE & QUIT, then CONTINUE once, erased at launch', async () => {
      const saved = () => page.evaluate(() => localStorage.getItem('space-rocks.save'));
      const get = () => page.evaluate(() => { const g = window.__game;
        return { state: g._state, level: g._level, run: JSON.stringify([g._score, g._lives, ...[g._upgradeState, g._paidDoors, g._revealedDoors].map((o) => Object.entries(o).sort()), g._lifePurchases, g._rewindReady, g._rewindsUsed]) }; });
      const press = async (...keys) => { for (const k of keys) { await page.keyboard.press(k); await page.waitForTimeout(80); } };
      const dock = () => page.waitForFunction(() => window.__game._state === 'station', null, { timeout: 5000 });
      await page.evaluate(() => { const g = window.__game;
        localStorage.clear(); g._loadSlot(); g._resetGame(14);
        Object.assign(g, { _score: 230, _lives: 2, _upgradeState: { thrustAccel: 2 }, _lifePurchases: 1, _rewindReady: true, _rewindsUsed: 1 });
        Object.assign(g._paidDoors, { thrustAccel: true, doOver: true });
        g._startStation(); });
      const before = await get();
      await press('Escape', 'ArrowDown', 'Space');
      if ((await get()).state !== 'splash' || !(await saved())) return 'SAVE & QUIT did not save and return to the title';

      await page.reload(); // as if the browser had been closed
      await page.waitForFunction(() => window.__game?._state === 'splash', null, { timeout: 15000 });
      await press('Space'); // CONTINUE is first
      await dock();
      const after = await get();
      if (after.level !== 14 || after.run !== before.run) return `continued as ${JSON.stringify(after)}, saved ${JSON.stringify(before)}`;
      if (!(await saved())) return 'the save went before launch';
      await page.evaluate(() => { const g = window.__game; g._startEntering(); g.update(1 / 60); });
      if (await saved()) return 'the save outlived the launch';
      if (await page.evaluate(() => window.__game._titleItems().some((i) => i.action === 'continue'))) return 'CONTINUE is still on the title screen';

      // Another run launching leaves the slot alone, and saving over it asks first.
      await page.evaluate(() => { const g = window.__game; g._resetGame(9); g._startStation(); g._writeSlot(); g._resetGame(3); g._startEntering(); g._resetGame(4); g._startStation(); });
      if (JSON.parse(await saved())?.level !== 9) return 'another run launching erased the save';
      await press('Escape', 'ArrowDown', 'Space');
      if (JSON.parse(await saved()).level !== 9) return 'it replaced a save without asking';
      await press('Space');
      if (JSON.parse(await saved()).level !== 4) return 'confirming did not replace the save';

      // No saving in the middle of a level, or in the sandbox; and a full or blocked store is reported.
      return page.evaluate(() => { const g = window.__game;
        localStorage.clear(); g._loadSlot(); g._menuIndex = 0;
        g._resetGame(2); g._state = 'playing';
        if (g._pauseItems().includes('SAVE & QUIT')) return 'it offers to save in the middle of a level';
        g._resetGame(0); g._startStation();
        if (g._pauseItems().includes('SAVE & QUIT')) return 'it offers to save the sandbox';
        g._resetGame(2); g._startStation();
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = () => { throw new Error('blocked'); };
        const ok = g._saveAndQuit();
        Storage.prototype.setItem = set;
        return ok || !g._saveFailed ? 'a failed save looked like it worked' : null; });
    });

    await check('PAY IT BACKWARD: outlives the run, and the next one starts with its money', () => page.evaluate(async () => {
      const g = window.__game;
      const { TIMELINE } = await import('/src/config.js');
      const { doors } = (await import('/src/upgrades.json')).default;
      const door = (id) => doors.find((d) => d.id === id);
      const pay = door(TIMELINE.doorId);
      const start = () => { g._loadSlot(); g._menuIndex = 0; g._state = 'splash'; g._selectMenuItem(); };
      const skip = () => g._updateIntro(1 / 60, true);
      const fresh = () => { localStorage.clear(); g._timelineTier = null; };
      try {
        fresh();
        start();
        skip();
        if (g._state !== 'station' || g._headStart || !g._bayClosed() || g._score) return 'a first campaign got a head start';

        g._resetGame(0); g._startStation(); g._paidDoors[pay.id] = true; g._syncTimeline();
        if (localStorage.getItem(TIMELINE.key)) return 'the sandbox was stored';

        g._resetGame(22); g._startStation();
        g._score = 300;
        g._selectDoor(pay); g._selectDoor(pay); g._selectDoor(pay);
        if (g._score !== 300 - pay.unlockCost - pay.costs[1] || g._upgradeState[pay.id] !== 1) return `after buying: § ${g._score}, tier ${g._upgradeState[pay.id]}`;

        g._timelineTier = null; g._loadTimeline(); // as after a reload
        g._resetGame(); start();
        if (g._state !== 'intro') return `state '${g._state}', expected the intro`;
        skip();
        if (g._state !== 'timeline') return `state '${g._state}' after the intro, expected 'timeline'`;
        let last = 0;
        for (let i = 0; i < 1200 && g._state === 'timeline'; i++) {
          g.update(1 / 60);
          if (i % 3 === 0) g.render();
          if (g._score < last) return 'the money went down';
          last = g._score;
        }
        const sent = pay.levels[1];
        if (g._state !== 'station' || g._level !== 1 || g._score !== sent) return `ended in '${g._state}' on level ${g._level} with § ${g._score}`;
        if (g._bayClosed() || !/PAY IT BACKWARD/.test(g._storyText)) return 'the bay is shut, or the usual story is showing';
        const open = doors.filter((d) => g._isDoorOpen(d)).map((d) => d.id).sort().join();
        const want = [pay, ...doors.filter((d) => d.unlockLevel === 1 && !d.unlockCost)].map((d) => d.id).sort().join();
        if (open !== want) return `open doors: ${open}; expected ${want}`;
        const weapons = door('rechargeCooldown');
        g._selectDoor(weapons); g._selectDoor(weapons);
        if (!g._isDoorOpen(weapons) || g._score !== sent - weapons.unlockCost) return 'level 2 doors cannot be unlocked at level 1';
        g._score = sent;
        if (g._upgradeState[pay.id] !== 1) return 'the door lost its level';
        for (let i = 0; i < 300; i++) { g.update(1 / 60); g.render(); }

        g._writeSlot(); g._continueRun(); // the surprise is still there after SAVE & QUIT
        if (!g._headStart || g._score !== sent || !/PAY IT BACKWARD/.test(g._storyText)) return 'a saved head start was lost';

        localStorage.removeItem('space-rocks.save'); // so NEW CAMPAIGN is first in the menu
        g._resetGame(); start(); skip();
        g._updateHandout(1 / 60, true);
        return g._state === 'station' && g._score === sent ? null : `skipping it left § ${g._score} in '${g._state}'`;
      } finally {
        fresh(); g._loadSlot(); g._resetGame(); g._state = 'splash';
      }
    }));

    await check('DO NOT OPEN: shows the title screen once, then the small game in every run', () => page.evaluate(async () => {
      const g = window.__game;
      const { PORTAL } = await import('/src/config.js');
      const { doors } = (await import('/src/upgrades.json')).default;
      const door = doors.find((d) => d.id === PORTAL.doorId);
      const run = (s) => { for (let i = 0; i < s * 60; i++) { g.update(1 / 60); if (i % 3 === 0) g.render(); } };
      const dock = () => { for (let i = 0; i < 900 && g._stationPhase !== 'docked'; i++) { g._storyOpen = false; g.update(1 / 60); } };
      const fresh = () => { localStorage.removeItem(PORTAL.key); g._portalOpened = false; };
      try {
        fresh();
        g._resetGame(0); g._startStation(); g._paidDoors[door.id] = true; g._syncPortal();
        if (g._portalOpened || localStorage.getItem(PORTAL.key)) return 'the sandbox was stored';

        g._resetGame(22); g._startStation(); dock();
        if (g._isDoorOpen(door) || /already open/.test(g._storyText)) return 'it was open before it was bought';
        g._score = 250;
        g._selectDoor(door); g._selectDoor(door);
        if (g._score !== 50 || !g._isDoorOpen(door) || g._portalRoom.revealT !== 0) return 'buying it did not open it on the title screen';
        run(PORTAL.portalTime - 1);
        if (g._portalRoom.revealT === null || g._roomIntro) return 'the title screen did not hold';
        run(PORTAL.portalDuration + 2);
        if (g._portalRoom.revealT !== null || g._roomIntro?.door.id !== door.id) return 'the portal did not take over';
        g._selectDoor(door);
        if (g._score !== 50 || g._shopMessage?.text !== door.message) return 'selecting it open went wrong';

        g._portalOpened = false; // as after a reload
        g._resetGame(1);
        if (g._isDoorOpen(door)) return 'it shows before level 22';
        g._resetGame(22);
        g._revealedDoors[door.id] = false; // arriving from L21, it has yet to light up
        g._startStation(); dock(); run(4);
        if (!g._isDoorOpen(door) || g._portalRoom.revealT !== null || !/already open/.test(g._storyText)) return 'a later run did not find it open on the small game';
        return null;
      } finally {
        fresh(); g._resetGame(); g._state = 'splash';
      }
    }));

    await check('Shift+H: lists the dev keys and freezes what is under it', () => page.evaluate(() => {
      const g = window.__game;
      const devMode = g._devMode;
      const press = (flag) => { g.input[flag] = true; g.update(1 / 60); g.render(); };
      try {
        g._devMode = false; press('_devHelpPressed');
        if (g._devHelp) return 'it opened without dev mode';
        g._devMode = true; g._resetGame(3); g._state = 'playing';
        press('_devHelpPressed');
        const at = JSON.stringify(g.asteroids.map((a) => a.pos));
        press('_devBucksPressed');
        if (!g._devHelp || g._score || JSON.stringify(g.asteroids.map((a) => a.pos)) !== at) return 'the game went on under it';
        press('_pausePressed');
        if (g._devHelp || g._paused) return 'Esc did not just close it';
        press('_devHelpPressed'); press('_devHelpPressed');
        return g._devHelp ? 'Shift+H did not close it' : null;
      } finally {
        g._devMode = devMode; g._resetGame(); g._state = 'splash';
      }
    }));

    await check('Shift+U: forgets the doors that outlive a run, on the title screen only', () => page.evaluate(async () => {
      const g = window.__game;
      const { TIMELINE, PORTAL } = await import('/src/config.js');
      const press = () => { g.input._devUnlocksPressed = true; g.update(1 / 60); g.render(); };
      const kept = () => [localStorage.getItem(TIMELINE.key), localStorage.getItem(PORTAL.key)].filter(Boolean).length;
      const devMode = g._devMode;
      try {
        g._devMode = true;
        g._resetGame(22);
        g._paidDoors[TIMELINE.doorId] = g._paidDoors[PORTAL.doorId] = true;
        g._syncTimeline(); g._syncPortal();
        if (kept() !== 2) return 'the doors were not stored';
        g._startStation(); press();
        if (kept() !== 2) return 'it cleared them during a run';
        g._state = 'splash'; press();
        if (kept() !== 0) return 'they are still stored';
        g._resetGame(1); g._takeHeadStart();
        return g._headStart || g._portalOpened ? 'the next campaign still has them' : null;
      } finally {
        g._clearTimeline(); g._clearPortal(); g._devMode = devMode; g._resetGame(); g._state = 'splash';
      }
    }));

    await check('SETTINGS: RESET CAMPAIGN asks first, then erases everything kept between runs', () => page.evaluate(async () => {
      const g = window.__game;
      const { SAVE, TIMELINE, PORTAL, NIGHTMARE } = await import('/src/config.js');
      const press = (...keys) => { for (const k of keys) { g.input[`_${k}Pressed`] = true; g.update(1 / 60); g.render(); } };
      const kept = () => [SAVE.key, SAVE.nightmareKey, TIMELINE.key, PORTAL.key, NIGHTMARE.key].filter((key) => localStorage.getItem(key)).length;
      const open = () => { g._menuIndex = g._titleItems().findIndex((i) => i.action === 'settings'); press('fire'); };
      const clear = () => { g._clearSlot(false); g._clearSlot(true); g._clearNightmare(); g._clearTimeline(); g._clearPortal(); g._resetGame(); g._state = 'splash'; g._menuIndex = 0; };
      try {
        clear(); open();
        press('up', 'fire');
        if (g._settings) return 'with nothing to reset, BACK was not the only choice';

        g._resetGame(22);
        g._paidDoors[TIMELINE.doorId] = g._paidDoors[PORTAL.doorId] = true;
        g._syncTimeline(); g._syncPortal(); g._writeSlot();
        g._resetGame(9, { nightmare: true }); g._writeSlot(); g._storeNightmare('revealed');
        g._resetGame(); g._state = 'splash';
        if (kept() !== 5) return 'the progress was not stored';
        open(); press('fire', 'fire');
        if (kept() !== 5 || !g._settings || g._settings.confirm !== null) return 'CANCEL is not what the dialog starts on';
        press('fire', 'down', 'pause');
        if (kept() !== 5 || !g._settings || g._settings.confirm !== null) return 'Esc did not just close the dialog';
        press('fire', 'down', 'fire');
        if (kept() !== 0) return 'something is still stored';
        press('fire');
        if (g._settings || g._titleItems()[g._menuIndex].action !== 'settings') return 'BACK did not return to the title menu';
        g._resetGame(1); g._takeHeadStart();
        return g._headStart || g._portalOpened || g._nightmareState || g._saves.campaign || g._saves.nightmare ? 'the next campaign still has some of it' : null;
      } finally {
        clear();
      }
    }));

    await check('NIGHTMARE: the scene unlocks it, the menu waits for it, and its runs are harder and save apart', () => page.evaluate(async () => {
      const g = window.__game;
      const { NIGHTMARE, ASTEROID, BOSS } = await import('/src/config.js');
      const step = (s) => { for (let i = 0; i < s * 60; i++) { g.update(1 / 60); if (i % 5 === 0) g.render(); } };
      const press = (key) => { g.input[`_${key}Pressed`] = true; g.update(1 / 60); g.render(); };
      const actions = () => g._titleItems().map((i) => i.action).join();
      const title = () => { g._resetGame(); g._state = 'splash'; };
      const clear = () => { g._clearSlot(false); g._clearSlot(true); g._clearNightmare(); title(); g._menuIndex = 0; };
      try {
        clear(); step(0.1);
        if (g._reveal || actions().includes('nightmare')) return 'it is there before the campaign is finished';
        g._unlockNightmare();
        step(NIGHTMARE.reveal.lettersAt + 1); press('fire');
        if (!g._reveal || g._state !== 'splash') return 'the menu worked during the scene';
        step(NIGHTMARE.reveal.duration);
        if (g._reveal || localStorage.getItem(NIGHTMARE.key) !== 'revealed') return 'the scene did not end';
        if (actions() !== 'campaign,nightmare,endless,settings') return `the menu is ${actions()}`;
        g._loadNightmare(); title(); step(0.1);
        if (g._reveal) return 'the scene played twice';
        g._replayReveal(); step(1); press('pause');
        if (g._reveal || g._nightmareState !== 'revealed') return 'Esc did not skip the scene';

        g._startLevel = 5; press('fire'); delete g._startLevel; // the new item is selected
        if (!g._nightmare || g._level !== 5) return 'NIGHTMARE CAMPAIGN did not start one';
        const hp = (type, name) => (g._spawnHostile(type, 100, 100, { name, hp: 10 })).hp;
        if (hp('enemy') !== 15 || hp('boss', 'wrangler') !== 20) return 'its enemies or bosses are no tougher';
        const { Asteroid } = await import('/src/entities/asteroid.js');
        for (const size of ['small', 'medium', 'large', 'massive']) {
          if (new Asteroid(0, 0, size).hp !== ASTEROID.sizes[size].hp + NIGHTMARE.rockHp[size]) return `its ${size} rocks are no tougher`;
        }
        const extras = g.asteroids.length;
        g._clearField(); g._startStation(); g._saveAndQuit(); title();
        if (g._saves.campaign || g._saves.nightmare?.level !== 5) return 'it did not save to its own slot';
        if (new Asteroid(0, 0, 'large').hp !== ASTEROID.sizes.large.hp) return 'the normal campaign got harder too';
        g._resetGame(5);
        if (g.asteroids.length >= extras) return 'its extra spawns are in the normal campaign';
        g._startStation(); g._saveAndQuit(); title();
        if (actions() !== 'continue,campaign,continueNightmare,nightmare,endless,settings') return `with two saves the menu is ${actions()}`;
        g._continueRun(true);
        if (!g._nightmare) return 'CONTINUE NIGHTMARE continued a normal run';
        g._startEntering();
        if (g._saves.nightmare || !g._saves.campaign) return 'launching spent the wrong save';
        return null;
      } finally {
        clear();
      }
    }));

    await check('waves: an empty field brings the next one early, and only an empty field', () => page.evaluate(async () => {
      const g = window.__game;
      const { ARRIVAL } = await import('/src/config.js');
      const step = (s) => { for (let i = 0; i < s * 60; i++) { g._invulnTimer = 9; g.update(1 / 60); } };
      const timers = () => g._pendingEnemySpawns.map((p) => p.timer);
      const start = (level) => { g._resetGame(level); g._state = 'playing'; g._blackholes = []; };
      const later = () => { g._pendingEnemySpawns = g._pendingEnemySpawns.filter((p) => p.timer > 17); };
      const empty = () => { g.asteroids = []; g._salvage = []; later(); };
      start(24); later();
      let before = timers();
      step(1);
      if (Math.abs(before[0] - timers()[0] - 1) > 0.05) return 'it hurried with rocks on the field';
      empty();
      before = timers();
      step(1 / 60);
      const after = timers(), moved = before[0] - after[0];
      if (Math.min(...after) > ARRIVAL.nextWave) return `the next one is still ${Math.min(...after)} s away`;
      if (after.some((t, i) => Math.abs(before[i] - t - moved) > 1e-6)) return 'the waves lost their spacing';
      step(ARRIVAL.nextWave + 3);
      if (!g.asteroids.length) return 'the rocks did not come';
      start(36);
      g.asteroids = []; later();
      before = timers();
      step(1 / 60);
      if (before[0] - timers()[0] > 0.1) return 'it hurried with wrecks left to cut open';
      start(50);
      g.asteroids = []; g._pendingEnemySpawns = g._pendingEnemySpawns.filter((p) => p.last);
      g._hurryNextWave();
      return timers()[0] === Infinity ? null : 'it broke the cue of the last boss';
    }));

    await check('DO-OVER: rewinds a lost level once, then costs more', () => page.evaluate(async () => {
      const g = window.__game;
      const { REWIND } = await import('/src/config.js');
      const door = (id) => g._doorAt([...Array(20).keys()].find((s) => g._doorAt(s)?.id === id));
      const run = (until, max = 20) => { for (let i = 0; i < max * 60 && !until(); i++) { g.update(1 / 60); if (i % 3 === 0) g.render(); } return until(); };
      const die = () => {
        g._startEntering();
        if (!run(() => g._state === 'playing')) return 'never launched';
        const rock = g.asteroids[0];
        for (let i = 0; i < 60; i++) { g._invulnTimer = 9; g.update(1 / 60); g.render(); }
        g._score += 77; // earned this level: lost in the rewind
        g._lives = 1;
        g._invulnTimer = 0;
        rock.pos = { ...g.ship.pos };
        g.update(1 / 60);
        return null;
      };
      g._resetGame(12);
      g._startStation();
      g._score = 130;
      g._selectDoor(door('doOver'));
      g._selectDoor(door('doOver')); // confirm
      if (!g._rewindReady || g._score !== 30) return `after buying: ready ${g._rewindReady}, § ${g._score}`;
      g._lives = 2;
      let error = die();
      if (error) return error;
      if (g._state !== 'rewind') return `state '${g._state}' after the last life, expected 'rewind'`;
      if (!run(() => g._rewind?.phase === 'tape')) return 'the tape never started';
      if (g._tape.frames.length < 12) return `only ${g._tape.frames.length} frames on the tape`;
      if (!run(() => g._state === 'station')) return 'never got back to the station';
      if (g._level !== 12 || g._score !== 30 || g._lives !== REWIND.minLives) return `back at level ${g._level} with § ${g._score} and ${g._lives} lives`;
      if (!g._storyOpen || !/conversation/.test(g._storyText)) return 'the rewind message is not showing';
      if (g._rewindReady) return 'the rewind was not used up';
      if (g._doorOffer(door('doOver')).cost !== 150) return `recharge costs ${g._doorOffer(door('doOver')).cost}`;
      const prices = [2, 3, 4, 5].map((n) => { g._rewindsUsed = n; return g._doorOffer(door('doOver')).cost; });
      if (prices.join() !== '250,400,550,700') return `later recharges cost ${prices}`;
      error = die();
      if (error) return error;
      return g._state === 'gameover' ? null : `state '${g._state}' with no rewind left, expected 'gameover'`;
    }));

    // Every array on the game is per-level state, so a new one must be added to _clearField.
    await check('clear field: empties every array on the game', () => page.evaluate(() => {
      const g = window.__game;
      const keys = Object.keys(g).filter((k) => Array.isArray(g[k]) && k !== '_roomIntroQueue'); // the station's own
      for (const k of keys) g[k] = [{ pos: { x: 0, y: 0 } }];
      g._clearField();
      const left = keys.filter((k) => g[k].length);
      return left.length ? `still holding something: ${left.join(', ')}` : null;
    }));

    await check('nursery: Down calls a child, who fights close by, goes home and recharges', () => page.evaluate(() => {
      const g = window.__game;
      const run = (n) => { for (let i = 0; i < n; i++) { g.update(1 / 60); g.render(); } };
      const down = () => { g.input._downPressed = true; run(1); };
      g._resetGame(36);
      g._state = 'playing';
      g._invulnTimer = 1e9;
      g.asteroids = []; g._salvage = []; g._pendingEnemySpawns = [];
      const post = (dx) => { g._spawnHostile('enemy', g.ship.pos.x + dx, g.ship.pos.y, { hp: 1000, speed: 0, shotInterval: 1e9 }); return g._enemies.at(-1); };
      const near = post(120), far = post(300);
      down();
      if (g._brood.length) return 'one came before the door was bought';
      g._paidDoors.nursery = true;
      down();
      if (g._brood.length !== 1) return `${g._brood.length} came, expected 1`;
      down();
      if (g._brood.length !== 1) return 'another came without a rest';
      run(500);
      if (near.hp >= 1000) return 'it did not bite the enemy close by';
      if (far.hp < 1000) return 'it went after an enemy out of range';
      run(200);
      if (g._brood.length) return 'it did not go home';
      down();
      if (g._brood.length) return 'it came back before it had rested';
      run(1150);
      g._upgradeState.nursery = 4;
      down();
      if (g._brood.length !== 1) return 'it did not come back once rested';
      if (g._broodCharge > 15) return `the last upgrade rests ${g._broodCharge} s, expected 15`;
      g._spawnHostile('drone', g.ship.pos.x + 80, g.ship.pos.y, {});
      if (!g._drones[0].leashed) return 'the drone has no leash after L35';
      g._resetGame();
      return null;
    }));

    await check('heat: the closed doors are slower, and the cannon overheats, cools and fires again', () => page.evaluate(() => {
      const g = window.__game;
      const step = (n = 1) => { for (let i = 0; i < n; i++) { g._invulnTimer = 9; g.update(1 / 90); g.render(); } };
      const start = (level) => {
        g._resetGame(level);
        g._state = 'playing';
        g.asteroids = []; g._pendingEnemySpawns = [];
        g._spawnHostile('enemy', 60, 60, { hp: 1e6, speed: 0, shotInterval: 1e9 }); // holds the level open
      };
      const values = () => ['thrustAccel', 'rechargeCooldown', 'heatSink', 'coolant'].map((id) => g._getUpgradeValue(id)).join();
      start(3);
      if (values() !== '250,0.25,24,10') return `starting on level 3 gives ${values()}`;
      start(1);
      if (values() !== '170,0.34,24,10') return `a new game gives ${values()}`;
      Object.assign(g._paidDoors, { thrustAccel: true, rechargeCooldown: true, heatSink: true, coolant: true });
      if (values() !== '250,0.25,30,13') return `opening the doors gives ${values()}`;

      let shots = 0;
      const heatShot = g._heatShot;
      g._heatShot = function () { shots++; heatShot.call(this); };
      try {
        Object.defineProperty(g.input, 'fire', { value: true, configurable: true });
        for (let i = 0; i < 90 * 20 && !g._overheated; i++) step();
        if (shots !== 30) return `overheated after ${shots} shots, expected 30`;
        step(90 * 2);
        if (shots !== 30) return 'it fired while overheated';
        step(90);
        if (shots <= 30) return 'it never came back';
        delete g.input.fire;
        step(90 * 2);
        if (g._heat) return 'it did not cool once the trigger was let go';
        g._heat = 20; g._overheated = true;
        g._clearField();
        return g._heat || g._overheated ? 'a new level starts hot' : null;
      } finally {
        delete g.input.fire;
        delete g._heatShot;
        g._resetGame();
      }
    }));

    await check('bubble: takes its hits, bounces, and refills at launch and on a new ship', () => page.evaluate(() => {
      const g = window.__game;
      const step = () => { g.update(1 / 90); g.render(); };
      g._resetGame(26);
      g._state = 'playing';
      const clear = () => { g.asteroids = []; g._pendingEnemySpawns = []; g._enemyBullets = []; g._shockwaves = []; g._plasmaClouds = []; g._invulnTimer = 0; };
      // Something far off holds the level open.
      const hold = () => g._spawnHostile('enemy', g.ship.pos.x + 350, g.ship.pos.y + 250, { hp: 1000, speed: 0, shotInterval: 1e9 });
      const shot = () => { const at = { ...g.ship.pos }; g._enemyBullets = [{ pos: at, vel: { x: 0, y: 0 }, radius: 3, age: 0, maxAge: 9, distanceTraveled: 0, maxDistance: 999 }]; g._invulnTimer = 0; step(); };
      clear(); hold();
      g._chargeShipShield();
      if (g.ship.shield) return 'it came before the door was bought';
      g._paidDoors.shipShield = true;
      g._upgradeState.shipShield = 2;
      g._chargeShipShield();
      const lives = g._lives;
      shot();
      if (g._lives !== lives || g.ship.shield.hp !== 2) return `a shot left ${g.ship.shield.hp} hits, expected 2`;
      if (g._enemyBullets.length) return 'the shot was not spent';
      if (!(g._invulnTimer > 0.9)) return 'no grace after a hit';
      for (let i = 0; i < 60; i++) step();
      if (g.ship.shield.hp !== 2) return 'one hit cost more than one, or it grew back';
      // A solid thing throws it back.
      const p = g.ship.pos;
      g.ship.vel = { x: 200, y: 0 };
      g._invulnTimer = 0;
      g._enemies[0].pos = { x: p.x + 15, y: p.y };
      step();
      if (g.ship.shield.hp !== 1 || !(g.ship.vel.x < -100)) return `ramming: ${g.ship.shield.hp} hits, vx ${g.ship.vel.x}`;
      g._enemies[0].pos = { x: p.x + 350, y: p.y + 250 };
      // Offline inside a cloud, so a shot there kills; the new ship has a full one.
      g._plasmaClouds = [{ update() {}, draw() {}, contains: () => true, pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, radius: 1 }];
      shot();
      if (g._lives !== lives - 1) return 'it worked inside a plasma cloud';
      g._plasmaClouds = [];
      for (let i = 0; i < 900 && g.ship.dead; i++) step();
      if (g.ship.shield.hp !== 3) return 'the new ship did not get a full one';
      // A mine's blast takes all of it, and the ship lives.
      g._invulnTimer = 0;
      g._shockwaves = [{ pos: { x: g.ship.pos.x + 20, y: g.ship.pos.y }, radius: 20, maxRadius: 150, expandSpeed: 220, dead: false }];
      for (let i = 0; i < 70; i++) step();
      if (g.ship.shield.up || g._lives !== lives - 1) return 'a blast should pop it and spare the ship';
      shot();
      if (g._lives !== lives - 2) return 'a shot did not kill the ship with it down';
      g._resetGame();
      return null;
    }));

    await check('focus: losing it releases held keys and pauses', async () => {
      await page.evaluate(() => { const g = window.__game; g._resetGame(1); g._state = 'playing'; });
      await page.keyboard.down('ArrowUp');
      const r = await page.evaluate(() => {
        const g = window.__game;
        const before = g.input.thrust;
        window.dispatchEvent(new Event('blur'));
        return { before, after: g.input.thrust, paused: g._paused };
      });
      await page.keyboard.up('ArrowUp');
      if (!r.before) return 'ArrowUp was not held to begin with';
      if (r.after) return 'thrust stayed on';
      if (!r.paused) return 'the game did not pause';
      return null;
    });

    await check('pause: a thrust from before it does not move the cursor', async () => {
      await page.evaluate(() => { const g = window.__game; g._resetGame(1); g._state = 'playing'; g._invulnTimer = 99; });
      await page.keyboard.press('ArrowUp', { delay: 60 });
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => window.__game._paused, null, { timeout: 5000 });
      await page.waitForTimeout(100);
      const item = await page.evaluate(() => window.__game._pauseItems()[window.__game._pauseIndex]);
      return item === 'RESUME' ? null : `the cursor is on ${item}`;
    });

    await check('controller: title → station → flight → pause → unplugged', async () => {
      await page.evaluate(() => {
        const g = window.__game;
        g._resetGame(1);
        g._state = 'splash';
        g._menuIndex = g._titleItems().findIndex((i) => i.action === 'campaign');
        const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ value: 0 })) };
        window.__pad = pad;
        Object.defineProperty(navigator, 'getGamepads', { value: () => [null, window.__pad], configurable: true });
      });
      const hold = async (i, value) => { await page.evaluate(([b, v]) => { window.__pad.buttons[b].value = v; }, [i, value]); await page.waitForTimeout(80); };
      const tap  = async (i) => { await hold(i, 1); await hold(i, 0); };
      const at   = (fn) => page.waitForFunction(fn, null, { timeout: 5000 });
      const [A, B, RB, START] = [0, 1, 5, 9];
      try {
        await tap(A);
        await at(() => window.__game._state === 'intro');
        await tap(B);
        await at(() => window.__game._state === 'station');
        for (let i = 0; i < 80 && await page.evaluate(() => window.__game._state) !== 'playing'; i++) await tap(A);
        await at(() => window.__game._state === 'playing');
        await page.evaluate(() => { window.__game._invulnTimer = 99; window.__pad.axes = [1, 0, 0, 0]; });
        await hold(RB, 1);
        await hold(A, 1);
        await page.waitForTimeout(600); // from straight up to the right: about 0.35 s
        const flight = await page.evaluate(() => { const { thrust, fire } = window.__game.input; return { angle: window.__game.ship.angle, thrust, fire }; });
        if (Math.abs(Math.sin(flight.angle)) > 0.01 || Math.cos(flight.angle) < 0 || !flight.thrust || !flight.fire) return `stick, shoulder and A: ${JSON.stringify(flight)}`;
        await tap(B);
        if (await page.evaluate(() => window.__game._paused)) return 'B paused in flight';
        await tap(START);
        const paused = await page.evaluate(() => window.__game._paused && window.__game._pauseItems()[window.__game._pauseIndex]);
        if (paused !== 'RESUME') return `after Start: ${paused}`;
        await tap(B);
        if (await page.evaluate(() => window.__game._paused)) return 'B did not resume';
        await page.evaluate(() => { window.__pad = null; window.dispatchEvent(new Event('gamepaddisconnected')); });
        await page.waitForTimeout(80);
        const gone = await page.evaluate(() => ({ paused: window.__game._paused, thrust: window.__game.input.thrust, fire: window.__game.input.fire }));
        if (!gone.paused || gone.thrust || gone.fire) return `unplugged: ${JSON.stringify(gone)}`;
        return null;
      } finally {
        await page.evaluate(() => { delete navigator.getGamepads; delete window.__pad; window.__game._resetGame(); window.__game._state = 'splash'; });
      }
    });

    // The next two drive _loop by hand. Its requestAnimationFrame calls are swallowed
    // meanwhile, so the page's own loop isn't duplicated.
    await check('low frame rate: head-on shots hit tiny rocks at 30 fps', () => page.evaluate(async () => {
      const g = window.__game;
      const { Asteroid } = await import('/src/entities/asteroid.js');
      const { Bullet } = await import('/src/entities/bullet.js');
      const raf = window.requestAnimationFrame;
      window.requestAnimationFrame = () => 0;
      try {
        let missed = 0;
        const shots = 200;
        for (let i = 0; i < shots; i++) {
          g._resetGame(1);
          g._state = 'playing';
          g._pendingEnemySpawns = [];
          g.ship.pos = { x: 400, y: 550 };
          const rock = new Asteroid(400 + (i / shots) * 60, 300, 'tiny');
          rock.vel = { x: -340, y: 0 }; // its top speed
          g.asteroids = [rock];
          g.bullets = [new Bullet({ pos: { x: 100, y: 300 }, angle: 0 })];
          let t = 1000;
          g.lastTime = t;
          for (let f = 0; f < 20 && g.asteroids.includes(rock); f++) g._loop(t += 1000 / 30);
          if (g.asteroids.includes(rock)) missed++;
        }
        return missed ? `${missed} of ${shots} shots passed through` : null;
      } finally {
        window.requestAnimationFrame = raf;
        g.lastTime = performance.now();
      }
    }));

    await check('loop: survives an error in a frame, logging it once', async () => {
      const error = await page.evaluate(() => {
        const g = window.__game;
        g._resetGame(1);
        g._state = 'splash';
        const raf = window.requestAnimationFrame;
        let queued = 0;
        window.requestAnimationFrame = () => ++queued;
        g.update = () => { throw new Error('smoke: deliberate update error'); };
        try {
          g._loop(performance.now());
          g._loop(performance.now());
          return queued === 2 ? null : `queued ${queued} of 2 frames`;
        } catch (e) {
          return `the error escaped the loop: ${e.message}`;
        } finally {
          delete g.update; // back to the class method
          window.requestAnimationFrame = raf;
          g.lastTime = performance.now();
        }
      });
      const logged = errors.filter((e) => e.includes('deliberate update error')).length;
      for (let i = errors.length - 1; i >= 0; i--) if (errors[i].includes('deliberate update error')) errors.splice(i, 1);
      return error ?? (logged === 1 ? null : `logged ${logged} times, expected 1`);
    });
    await page.evaluate(() => { window.__game._resetGame(); window.__game._state = 'splash'; });
  }

  // --- 2. Level sweep ----------------------------------------------------
  // Every level, then every level as NIGHTMARE CAMPAIGN has it.
  const sweep = Array.from({ length: levelCount + 2 }, (_, n) => [n, false]);
  for (let n = 1; n <= levelCount; n++) sweep.push([n, true]);
  for (const [n, nightmare] of sweep) {
    const label = `level ${n}${nightmare ? ' (nightmare)' : ''}`;
    const result = await page.evaluate(([n, nightmare]) => {
      const g = window.__game;
      try {
        if (g._nightmare !== nightmare) g._resetGame(1, { nightmare });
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
    }, [n, nightmare]);
    // Let the real rAF loop run a few frames too, to surface async errors.
    await page.waitForTimeout(50);
    const async = errors.splice(0);
    const error = result.ok ? async.join('\n') : result.error;

    if (!error) console.log(`ok    ${label} (ended in '${result.state}')`);
    else failures.push(`${label}: ${error}`);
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

if (incompleteLevels.size) {
  console.warn(`warn  levels missing planned spawn types (skipped, not built yet): ${[...incompleteLevels].join(', ')}`);
}
for (const f of failures) console.error(`FAIL  ${f}`);
console.log(`smoke: ${failures.length ? 'FAILED' : 'passed'} (${failures.length} failure(s))`);
process.exit(failures.length ? 1 : 0);
