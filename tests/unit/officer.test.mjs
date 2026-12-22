// Unit tests for the Acquisitions Officer (src/entities/bosses/officer.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Officer } from '../../src/entities/bosses/officer.js';
import { createBoss } from '../../src/entities/bosses/index.js';
import { OFFICER, PLATINUM } from '../../src/config.js';

const bounds = { width: 1200, height: 900 };
const B = OFFICER.beam;

// A stand-in for the game: it runs the bank and records events. The yacht is parked at
// (600, 450), past its warp-in, with guns and purchases off unless a test wants them.
function world({ bank = 100, dist = 200, hp = 50, security = false } = {}) {
  const boss = new Officer(600, 450, { name: 'officer', title: 'The Officer', hp, size: 115 });
  boss.warpTimer = 0;
  boss.cruise = 0;
  boss.vel = { x: 0, y: 0 };
  boss.gunTimer = Infinity;
  if (!security) boss.buyTimer = Infinity;
  const w = { boss, bank, events: [], enemies: [], target: { pos: { x: 600 + dist, y: 450 }, vel: { x: 0, y: 0 } } };
  w.drain = () => {
    for (const ev of boss.takeEvents()) {
      w.events.push(ev);
      if (ev.type === 'drain') { // as Game._onBossEvent does it
        const paid = Math.max(0, Math.min(ev.amount, w.bank));
        w.bank -= ev.amount;
        boss.deposit(paid, ev.amount - paid);
      }
    }
  };
  w.step = (seconds, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) {
      boss.update(dt, bounds, { target: w.target, enemies: w.enemies, bombers: [], bank: w.bank });
      w.drain();
    }
  };
  w.until = (cond, max = 15) => { for (let t = 0; t < max && !cond(); t += 1 / 60) w.step(1 / 60); assert.ok(cond(), 'timed out'); };
  w.loot = () => w.events.filter(e => e.type === 'loot').reduce((n, e) => n + (e.loot.minCoins ?? 0) + (e.loot.minPlatinum ?? 0) * PLATINUM.value, 0);
  return w;
}

test('createBoss builds the Officer', () => {
  assert.ok(createBoss('officer', 0, 0, { hp: 50 }) instanceof Officer);
});

test('Officer: the hitbox is a long hull, not a circle', () => {
  const { boss } = world();
  boss.angle = 0;
  const at = (x, y) => ({ pos: { x: boss.pos.x + x, y: boss.pos.y + y }, radius: 2 });
  assert.equal(boss.overlaps(at(boss.radius * 0.8, 0), bounds), true);
  assert.equal(boss.overlaps(at(0, boss.radius * 0.8), bounds), false);
});

test('Officer: a lock moves § from the bank to the vault', () => {
  const w = world();
  w.until(() => w.boss.beam === 'lock');
  w.until(() => w.boss.beam === 'idle');
  const taken = 100 - w.bank;
  assert.ok(Math.abs(taken - B.drainRate * B.duration) <= 1, `took ${taken}`);
  assert.equal(w.boss.owed, taken);
  assert.equal(w.boss.budget, OFFICER.vault.start + taken);
  assert.equal(w.boss.debt, 0);
});

test('Officer: flying past breakRange snaps the lock', () => {
  const w = world();
  w.until(() => w.boss.beam === 'lock');
  w.target.pos.x = 600 + B.breakRange + 120;
  w.step(1 / 60);
  assert.equal(w.boss.beam, 'idle');
});

test('Officer: an empty bank goes into debt, and that lock cannot be outflown', () => {
  const w = world({ bank: 0 });
  w.until(() => w.boss.beam === 'lock');
  w.step(0.5);
  assert.equal(w.boss.collections, true);
  w.target.pos.x = 600 + B.breakRange + 120;
  w.step(0.5);
  assert.equal(w.boss.beam, 'lock');
  assert.ok(w.target.vel.x < 0, 'it hauls the ship back in');
  assert.ok(w.bank < 0);
  assert.equal(w.boss.debt, -w.bank);
  assert.equal(w.boss.owed, 0);
});

test('Officer: death pays back what it owes with interest, and debt exactly', () => {
  const w = world();
  w.boss.owed = 10;
  w.boss.debt = 7;
  w.boss.onHit = () => {}; // no random coin leak from the killing shot
  w.boss.hit(1000);
  w.drain();
  assert.equal(w.boss.dying, true);
  assert.equal(w.loot(), Math.ceil(10 * OFFICER.interest) + 7);
});

test('Officer: shooting the dish off ends the lock until it reboots', () => {
  const w = world();
  w.until(() => w.boss.beam === 'lock');
  w.boss.hitPart(w.boss.dish, OFFICER.dish.hp);
  assert.equal(w.boss.beam, 'idle');
  w.step(OFFICER.dish.repairTime - 0.1);
  assert.equal(w.boss.dish.dead, true);
  w.step(0.2);
  assert.equal(w.boss.dish.dead, false);
  assert.equal(w.boss.dish.hp, OFFICER.dish.hp);
});

test('Officer: vault hits knock § loose, and destroying it spills the rest', () => {
  const w = world();
  w.boss.hitPart(w.boss.vault, 1);
  w.drain();
  assert.equal(w.loot(), OFFICER.vault.spillPerHit);
  w.boss.hitPart(w.boss.vault, 1000);
  w.drain();
  assert.equal(w.loot(), OFFICER.vault.start);
  assert.equal(w.boss.budget, 0);
  w.boss.buyTimer = 0;
  w.boss.budget = 100;
  w.step(1);
  assert.ok(!w.events.some(e => e.type === 'warpHostile'), 'no vault, no more contractors');
});

test('Officer: buys contractors from the vault, up to its limit, clear of the ship', () => {
  const w = world({ security: true });
  w.boss.beamT = Infinity;
  w.boss.budget = 1000;
  for (let i = 0; i < 10; i++) {
    w.boss.buyTimer = 0;
    w.step(1 / 60);
    for (const e of w.events.splice(0)) {
      if (e.type !== 'warpHostile') continue;
      assert.equal(e.entry.owner, w.boss);
      assert.ok(Math.hypot(e.at.x - w.target.pos.x, e.at.y - w.target.pos.y) >= OFFICER.security.minShipDist);
      w.enemies.push({ owner: w.boss });
    }
    w.step(OFFICER.security.landTime);
  }
  assert.equal(w.enemies.length, OFFICER.security.max);
  assert.ok(w.boss.budget < 1000);
});

test('Officer: at 33% it liquidates the vault', () => {
  const w = world();
  w.boss.hit(50 * 0.7);
  w.drain();
  assert.equal(w.boss.liquidating, true);
  assert.equal(w.boss.cruise, OFFICER.lateSpeed);
  assert.equal(w.boss.budget, 0);
  assert.ok(w.events.some(e => e.type === 'warpHostile'));
});
