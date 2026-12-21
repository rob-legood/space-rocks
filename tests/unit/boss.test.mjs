// Unit tests for the shared boss framework (src/entities/boss.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Boss } from '../../src/entities/boss.js';
import { createBoss, BOSS_CLASSES } from '../../src/entities/bosses/index.js';
import { BOSS, OFFICER } from '../../src/config.js';

const bounds = { width: 800, height: 600 };
const step = (boss, seconds, dt = 1 / 60) => {
  for (let t = 0; t < seconds; t += dt) boss.update(dt, bounds, { target: null });
};
// A boss past its warp-in, ready to be hit.
const live = (opts = {}) => {
  const b = new Boss(400, 300, { name: 'wrangler', title: 'The Wrangler', hp: 50, ...opts });
  step(b, BOSS.warpInDuration + 0.05);
  b.takeEvents();
  b.takeShots();
  return b;
};

test('Boss: roster look, defaults and phases sorted high to low', () => {
  const b = new Boss(0, 0, { name: 'wrangler' });
  assert.equal(b.color, BOSS.roster.wrangler.color);
  assert.equal(b.music, BOSS.roster.wrangler.music);
  assert.equal(b.hp, BOSS.hp);
  assert.deepEqual(b.phaseMarks, [0.5, 0.1]);
  const unknown = new Boss(0, 0, { name: 'nobody' });
  assert.equal(unknown.color, BOSS.color);
  assert.deepEqual(unknown.phaseMarks, []);
});

test('createBoss: an unbuilt boss falls back to the base class', () => {
  const b = createBoss('inquisitor', 10, 20, { hp: 7 });
  assert.equal(b.constructor, Boss);
  assert.equal(b.name, 'inquisitor');
  assert.equal(b.hp, 7);
  class Custom extends Boss {}
  BOSS_CLASSES.test = Custom;
  try {
    assert.ok(createBoss('test', 0, 0) instanceof Custom);
  } finally {
    delete BOSS_CLASSES.test;
  }
});

test('Boss: untouchable while materialising', () => {
  const b = new Boss(0, 0, { name: 'wrangler', hp: 10 });
  assert.equal(b.materialising, true);
  assert.deepEqual(b.hit(5), { dead: false, blocked: true });
  assert.equal(b.hp, 10);
  step(b, BOSS.warpInDuration + 0.05);
  assert.equal(b.vulnerable, true);
  assert.deepEqual(b.hit(5), { dead: false, blocked: false });
  assert.equal(b.hp, 5);
});

test('Boss: each phase fires once, in order, even when one hit crosses two', () => {
  const seen = [];
  const b = live();
  b.onPhase = (i) => seen.push(i);
  b.hit(20); // 30/50 = 0.6: no phase yet
  assert.deepEqual(b.takeEvents(), []);
  b.hit(10); // 0.4: crosses 0.5
  const ev = b.takeEvents();
  assert.equal(ev.length, 1);
  assert.equal(ev[0].type, 'phase');
  assert.equal(ev[0].index, 0);
  assert.equal(ev[0].taunt, BOSS.roster.wrangler.phases[0].taunt);
  b.hit(1);
  assert.deepEqual(b.takeEvents(), []); // no repeat
  assert.deepEqual(seen, [0]);

  const c = live();
  c.hit(48); // 0.04: both thresholds at once
  assert.deepEqual(c.takeEvents().map(e => e.index), [0, 1]);
});

test('Boss: a phase with music switches the boss track', () => {
  const b = live();
  b.phases = [{ at: 0.5, music: 'faster' }];
  b.hit(30);
  assert.equal(b.music, 'faster');
});

test('Boss: no phase event on the killing blow', () => {
  const b = live();
  const { dead } = b.hit(100);
  assert.equal(dead, true);
  const types = b.takeEvents().map(e => e.type);
  assert.deepEqual(types, ['dying']);
});

test('Boss: death sequence blasts, stops shooting, then finishes', () => {
  const b = live({ shotInterval: 0.1 });
  b.hit(100);
  assert.equal(b.dying, true);
  assert.equal(b.vulnerable, false);
  assert.deepEqual(b.hit(5), { dead: false, blocked: true });
  b.takeEvents();
  step(b, BOSS.death.duration / 2);
  assert.equal(b.finished, false);
  assert.deepEqual(b.takeShots(), []);
  const blasts = b.takeEvents().filter(e => e.type === 'blast');
  assert.ok(blasts.length >= 3, `expected chained blasts, got ${blasts.length}`);
  step(b, BOSS.death.duration);
  assert.equal(b.finished, true);
});

test('Boss: a protecting part armours the body until destroyed', () => {
  const b = live();
  let destroyed = null;
  b.onPartDestroyed = (p) => { destroyed = p; };
  const turret = b.addPart({ id: 'turret', offset: { x: 50, y: 0 }, hp: 2, protects: true });
  assert.equal(b.exposed, false);
  assert.deepEqual(b.hit(5), { dead: false, blocked: true });
  assert.equal(b.hp, 50);
  assert.deepEqual(b.hitPart(turret, 1), { destroyed: false });
  assert.deepEqual(b.hitPart(turret, 1), { destroyed: true });
  assert.equal(destroyed, turret);
  assert.equal(b.takeEvents()[0].type, 'partDestroyed');
  assert.equal(b.exposed, true);
  assert.equal(b.hit(5).blocked, false);
  assert.equal(b.hp, 45);
});

test('Boss: force damage ignores armour (dev key) but not warp-in', () => {
  const b = live();
  b.addPart({ protects: true });
  assert.equal(b.hit(5, { force: true }).blocked, false);
  const fresh = new Boss(0, 0, { hp: 10 });
  assert.equal(fresh.hit(5, { force: true }).blocked, true);
});

test('BossPart: follows the boss position and rotation', () => {
  const b = live();
  b.vel = { x: 0, y: 0 };
  b.spin = 0;
  b.angle = Math.PI / 2;
  const p = b.addPart({ offset: { x: 40, y: 0 } });
  b.update(1 / 60, bounds, {});
  assert.ok(Math.abs(p.pos.x - b.pos.x) < 1e-6);
  assert.ok(Math.abs(p.pos.y - (b.pos.y + 40)) < 1e-6);
});

test('Boss: placeholder behaviour fires on its interval', () => {
  const b = live({ shotInterval: 0.5 });
  b.shotTimer = 0.5;
  step(b, 1.01);
  assert.equal(b.takeShots().length, 2);
});

test('Officer: the hull hitbox is a capsule along its heading', () => {
  const b = createBoss('officer', 400, 300, { size: 100 });
  b.angle = 0;
  const at = (x, y) => b.overlaps({ pos: { x, y }, radius: 1 }, bounds);
  const reach = 100 * (OFFICER.hullSpine + OFFICER.hullBeam);
  assert.ok(at(400 + reach - 5, 300), 'near the bow tip');
  assert.ok(!at(400, 300 + 100 * OFFICER.hullBeam + 5), 'just off the beam');
  assert.ok(!at(400, 300 + 90), 'inside the bounding circle but off the hull');
  b.angle = Math.PI / 2;
  assert.ok(at(400, 300 + reach - 5), 'turned with its heading');
});

test('Officer: drained § fill the vault, spills come off what it owes', () => {
  const b = createBoss('officer', 400, 300, { size: 100 });
  b.deposit(10);
  assert.equal(b.owed, 10);
  assert.equal(b.budget, OFFICER.vault.start + 10);
  b._spill(4, b.pos);
  assert.equal(b.owed, 6);
  assert.equal(b.budget, OFFICER.vault.start + 6);
  const loot = b.takeEvents().find(e => e.type === 'loot').loot;
  assert.equal(loot.minCoins, 4);
});

test('Officer: debt pays back exactly, drained § with interest', () => {
  const b = createBoss('officer', 400, 300, { size: 100 });
  b.deposit(10, 0);
  b.deposit(0, 37);
  assert.equal(b.debt, 37);
  assert.equal(b.budget, OFFICER.vault.start + 10, 'debt never fills the vault');
  b.warpTimer = 0;
  b.phases = []; // no liquidation spill: only the death payback
  b.hit(b.hp, { force: true });
  // The last loot event: the hit itself may knock a leak coin loose first.
  const loot = b.takeEvents().filter(e => e.type === 'loot').at(-1).loot;
  const worth = loot.minCoins + loot.minPlatinum * 5;
  assert.equal(worth, Math.ceil(10 * OFFICER.interest) + 37);
  assert.ok(loot.minCoins <= OFFICER.payoutMaxCoins);
});
