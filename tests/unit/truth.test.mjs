// Unit tests for the Truth Engine prototype (src/entities/bosses/truth.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TruthEngine } from '../../src/entities/bosses/truth.js';
import { TRUTH } from '../../src/config.js';

const bounds = { width: 1200, height: 900 };

function world(spawn = {}) {
  const boss = new TruthEngine(600, 300, { name: 'truthDraft', hp: 72, size: 75, spawn });
  boss.warpTimer = 0;
  const ship = { pos: { x: 200, y: 700 }, vel: { x: 0, y: 0 }, angle: 0, drawScale: 1, thrusting: false };
  const w = { boss, ship, target: ship, events: [], controls: {}, firing: false, fired: false };
  w.step = (seconds, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) {
      boss.update(dt, bounds, { target: w.target, controls: w.controls, firing: w.firing, fired: w.fired, enemyBullets: [] });
      w.events.push(...boss.takeEvents());
      boss.takeShots();
    }
  };
  w.until = (state) => {
    for (let i = 0; i < 4000 && boss.state !== state; i++) w.step(1 / 60);
    assert.equal(boss.state, state);
  };
  // Crush ships until reality breaks, then wait for the free-for-all.
  w.breakOut = () => {
    const warp = boss.warp;
    w.until(warp);
    while (boss.state === warp) { if (warp === 'still' || boss.thief) boss.hit(1, { force: true }); w.step(1 / 60); }
    w.until('open');
  };
  return w;
}

test('Truth Engine: it takes the ship, and the player becomes a rock', () => {
  const w = world();
  w.until('rock');
  assert.equal(w.boss.gripping, true);
  assert.equal(w.ship.drawScale, 0);
  assert.equal(w.boss.pieces.length, 1);
  assert.equal(w.boss.hit(5).blocked, true);
  const { x } = w.boss.pieces[0].pos;
  w.controls = { thrust: true };
  w.step(0.5);
  assert.ok(w.boss.pieces[0].pos.x > x, 'thrust moves the rock');
});

test('Truth Engine: the swap leaves room, even with the ship in the middle', () => {
  const w = world();
  w.ship.pos = { x: 600, y: 450 };
  w.until('rock');
  const [p] = w.boss.pieces, s = w.boss.thief;
  assert.ok(Math.hypot(p.pos.x - s.pos.x, p.pos.y - s.pos.y) > TRUTH.foldApart * 0.9);
});

test('Truth Engine: shot pieces split, and gravel comes back', () => {
  const w = world();
  w.until('rock');
  const b = w.boss;
  const shot = { vel: { x: 1, y: 0 } };
  b._split(b.pieces[0], shot);
  assert.deepEqual(b.pieces.map(p => p.size), ['medium', 'medium']);
  while (b.pieces.length > 1) b._split(b.pieces[0], shot);
  const lost = () => b._events.filter(e => e.type === 'loseLife').length;
  assert.equal(lost(), 0);
  while (b.pieces.length) b._split(b.pieces[0], shot);
  assert.equal(lost(), 1, 'the last piece costs a life');
  w.step(TRUTH.rock.reformTime + 0.1);
  assert.equal(b.pieces.length, 1);
});

test('Truth Engine: flying a rock into the ship cracks reality; the last crack opens it up', () => {
  const w = world();
  w.until('rock');
  w.step(TRUTH.thief.safe + 0.05);
  w.boss.pieces[0].pos = { ...w.boss.thief.pos };
  w.step(1 / 60);
  assert.ok(w.boss.cracks.length > 0);
  assert.equal(w.boss.state, 'rock');
  w.breakOut();
  assert.equal(w.ship.drawScale, 1);
  assert.equal(w.boss.gripping, false);
  assert.equal(w.boss.hit(5).blocked, false);
});

test('Truth Engine: earlier flights fire again, and it only dies from the last round on', () => {
  const w = world();
  w.breakOut();
  w.fired = true; w.step(0.1); w.fired = false;
  const fired = w.boss._fired.length;
  w.boss.hit(1000);
  assert.equal(w.boss.dying, false);
  w.until('rip');
  assert.equal(w.boss.ghosts.length, 1);
  w.boss.maxHp = 72;
  w.events = [];
  w.breakOut();
  assert.ok(w.boss.hp > 72 * 0.99, 'back to full');
  w.step(0.5);
  assert.equal(w.events.filter(e => e.type === 'playerShot').length, fired);
  w.until('rip');
  w.breakOut();
  assert.equal(w.boss.ghosts.length, 2);
  assert.equal(w.boss.hit(1000).dead, true);
});

test('Truth Engine: a past self dies where the player died, and it waits for a lost ship', () => {
  const w = world();
  w.breakOut();
  w.step(2);
  w.target = null;
  w.until('rip');
  w.step(5);
  assert.equal(w.boss.state, 'rip');
  w.target = w.ship;
  w.breakOut();
  w.step(1);
  assert.equal(w.boss.ghosts[0].alive, true);
  w.step(2);
  assert.equal(w.boss.ghosts[0].alive, false);
});

test('Truth Engine: round two, time moves only while the player does', () => {
  const w = world();
  w.breakOut();
  w.until('still');
  const { boss } = w, ship = { angle: 0, dead: false };
  const settle = (controls) => { let f; for (let i = 0; i < 90; i++) f = boss.timeFlow(1 / 90, controls, ship); return f; };
  assert.ok(settle({}) < 0.03);
  assert.ok(settle({ thrust: true }) > 0.97);
  assert.ok(settle({ fire: true }) > 0.97);
  assert.equal(settle({}) < 0.03, true);
  ship.angle = 0;
  assert.ok(settle({ right: true }) < 0.3);
  assert.ok(ship.angle > 3, 'aiming stays quick');
  ship.dead = true;
  assert.equal(settle({}), 1, 'a lost ship comes back at the usual speed');
  assert.equal(boss.gripping, false);
});

test('Truth Engine: an anchor breaks only from inside its ring; the last sends the storm home', () => {
  const w = world();
  w.breakOut();
  w.until('still');
  const { boss, ship } = w, S = TRUTH.still;
  const shoot = () => boss._still(0, bounds, { target: ship, bullets: [{ pos: { ...boss.anchors[0].pos }, radius: 2, damage: 1 }] });
  ship.pos = { x: 600, y: 450 };
  shoot();
  assert.equal(boss.anchors[0].hp, S.anchorHp);
  while (boss.state === 'still') { ship.pos = { ...boss.anchors[0].pos }; shoot(); }
  assert.equal(boss.state, 'shatter');
  const shots = boss._homing.length;
  assert.ok(shots >= S.bursts.reduce((n, b) => n + b.shots, 0));
  w.until('open');
  w.step(S.homeTime[1] + 0.1);
  assert.equal(boss._homing.length, 0);
  assert.ok(Math.abs(boss.hp / boss.maxHp - (1 - S.homeDamage)) < 0.01);
});

test('Truth Engine: the spawn entry can put any warp first, and the storm does not size its hp', () => {
  const w = world({ warps: ['still', 'rock'] });
  w.breakOut();
  w.step(TRUTH.still.homeTime[1] + 0.1);
  assert.ok(w.boss.hp < w.boss.maxHp);
  assert.equal(w.boss._dealt, 0);
  w.until('rip');
  w.until('rock');
});

test('Truth Engine: the shell closes piece by piece, and is missing more each round', () => {
  const w = world();
  w.breakOut();
  const { boss } = w;
  assert.equal(boss._pieces, 16);
  assert.equal(boss._adrift(15), 1);
  w.step(TRUTH.open.time / 2);
  assert.ok(boss._locked > 0 && boss._locked < 16);
  assert.equal(boss._adrift(0), 0);
  w.step(TRUTH.open.time / 2 - 0.1);
  assert.equal(boss.state, 'open');
  assert.equal(boss._locked, 16, 'shut just before it heals');
  w.until('rip');
  w.breakOut();
  assert.equal(boss._pieces, 16 - TRUTH.shell.gonePerRound);
});
