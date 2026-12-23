// Unit tests for the Inquisitor (src/entities/bosses/inquisitor.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Inquisitor } from '../../src/entities/bosses/inquisitor.js';
import { createBoss } from '../../src/entities/bosses/index.js';
import { Asteroid } from '../../src/entities/asteroid.js';
import { Ship } from '../../src/entities/ship.js';
import { INQUISITOR as I } from '../../src/config.js';

// A stand-in for the game: it keeps the rocks and walls her events ask for. Rocks don't
// drift unless a test moves them.
function world({ rocks = 0 } = {}) {
  const boss = new Inquisitor(600, 450, { name: 'inquisitor', title: 'The Inquisitor', hp: 60 });
  const w = { boss, events: [], shots: [], bounds: { width: 1200, height: 900, walls: null }, target: new Ship(600, 700) };
  w.rocks = Array.from({ length: rocks }, (_, i) => new Asteroid(100 + i * 200, 800, 'large'));
  w.drain = () => {
    for (const ev of boss.takeEvents()) {
      w.events.push(ev);
      if (ev.type === 'raiseWalls') w.bounds.walls = { x: true, y: true, inset: ev.inset };
      if (ev.type === 'dropWalls') w.bounds.walls = null;
      if (ev.type === 'spawnAsteroid') w.rocks.push(ev.rock);
      if (ev.type === 'crumbleAsteroids') w.rocks = w.rocks.filter(r => !ev.rocks.includes(r));
      if (ev.type === 'breakAsteroid') w.rocks = w.rocks.filter(r => r !== ev.rock);
    }
  };
  w.step = (seconds, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) {
      boss.update(dt, w.bounds, { target: w.target, asteroids: w.rocks });
      w.shots.push(...boss.takeShots());
      w.drain();
    }
  };
  w.until = (cond, max = 20) => { for (let t = 0; t < max && !cond(); t += 1 / 60) w.step(1 / 60); assert.ok(cond(), `timed out in '${boss.act}'`); };
  w.to = (act) => w.until(() => boss.act === act);
  w.clearChoir = () => { for (const g of boss.gargoyles) boss.hitPart(g, 99); w.drain(); };
  w.outside = () => { w.to('inside'); w.clearChoir(); w.to('outside'); w.step(1 / 60); };
  w.said = (text) => w.events.some(e => e.type === 'taunt' && e.text === text);
  return w;
}

test('createBoss builds the Inquisitor', () => {
  assert.ok(createBoss('inquisitor', 0, 0, { hp: 60 }) instanceof Inquisitor);
});

test('Inquisitor: the beam takes the ship and every rock inside, then gives the controls back', () => {
  const w = world({ rocks: 2 });
  w.to('beam');
  assert.equal(w.boss.gripping, true);
  w.to('inside');
  assert.equal(w.boss.gripping, false);
  assert.equal(w.target.drawScale, 1);
  assert.ok(w.bounds.walls);
  assert.equal(w.rocks.length, 0);
  assert.equal(w.boss.belly.length, 2);
  assert.equal(w.shots.length, 0);
});

test('Inquisitor: she waits for a live ship before the beam', () => {
  const w = world();
  const ship = w.target;
  w.target = null;
  w.step(6);
  assert.equal(w.boss.act, 'arrive');
  w.target = ship;
  w.to('beam');
});

test('Inquisitor: swallowed rocks come in through a door, away from the ship, up to the cap', () => {
  const w = world({ rocks: 1 });
  w.to('inside');
  const mine = w.boss.belly[0];
  w.until(() => w.rocks.length === 1);
  assert.equal(w.rocks[0], mine);
  w.until(() => w.rocks.some(r => r.size === 'fragile'));
  w.step(40);
  assert.equal(w.rocks.length, I.door.maxRocks);
});

test('Inquisitor: a rock bouncing into a gargoyle cracks it and turns back', () => {
  const w = world();
  w.to('inside');
  const g = w.boss.gargoyles.find(g => g.side === 'left');
  const rock = new Asteroid(g.pos.x + 30, g.pos.y, 'medium');
  rock.vel = { x: -50, y: 0 };
  w.rocks = [rock];
  w.step(1 / 60);
  assert.equal(g.hp, g.maxHp - I.gargoyle.rockDamage.medium);
  assert.ok(rock.vel.x > 0);
  w.step(1 / 60);
  assert.equal(g.hp, g.maxHp - I.gargoyle.rockDamage.medium); // once per bounce
});

test('Inquisitor: a purple rock going off hurts the gargoyles near it only', () => {
  const w = world();
  w.to('inside');
  const [near, far] = [w.boss.gargoyles.find(g => g.side === 'left'), w.boss.gargoyles.find(g => g.side === 'right')];
  const rock = new Asteroid(near.pos.x + 100, near.pos.y, 'fragile');
  rock.vel = { x: 0, y: 0 };
  w.rocks = [rock];
  w.step(1 / 60);
  w.rocks = [];
  w.step(1 / 60);
  assert.equal(near.hp, near.maxHp - I.purple.damage);
  assert.equal(far.hp, far.maxHp);
});

test('Inquisitor: no gargoyles left throws the ship out, among the pieces, at half hp', () => {
  const w = world();
  w.outside();
  assert.equal(w.bounds.walls, null);
  assert.equal(w.boss.gripping, false);
  assert.equal(w.rocks.length, w.boss.total - I.pieces.kept.length);
  assert.equal(w.boss.docked.length, I.pieces.kept.length);
  assert.equal(w.boss.hp, 30);
  assert.equal(w.events.filter(e => e.type === 'phase').length, 1);
});

test('Inquisitor: left alone she docks every piece and is rebuilt', () => {
  const w = world();
  w.outside();
  for (const r of w.rocks) r.cruise = null;
  const move = () => { for (const r of w.rocks) { r.pos.x += r.vel.x / 60; r.pos.y += r.vel.y / 60; } };
  for (const r of w.rocks) r.vel = { x: 0, y: 0 };
  for (let i = 0; i < 60 * 90 && !w.boss.rebuilt; i++) { w.step(1 / 60); move(); }
  assert.equal(w.boss.rebuilt, true);
  assert.equal(w.boss.docked.length, w.boss.total);
  assert.equal(w.boss.hp, 30); // docking isn't damage
});

test('Inquisitor: a shot at the pulpit breaks her line, then not again for a while', () => {
  const w = world();
  w.outside();
  w.until(() => w.boss.pulling.length > 0);
  assert.equal(w.boss.hit(1).blocked, true);
  assert.equal(w.boss.pulling.length, 0);
  w.until(() => w.boss.pulling.length > 0);
  w.boss.hit(1);
  assert.ok(w.boss.pulling.length > 0);
});

test('Inquisitor: with every piece broken she is bare, and only then can be killed', () => {
  const w = world();
  w.outside();
  w.boss.hit(99);
  assert.equal(w.boss.dying, false);
  for (const p of w.boss.docked) w.boss.hitPart(p, 99);
  w.rocks = [];
  w.step(1 / 60);
  assert.equal(w.boss.bare, true);
  assert.equal(w.boss.hp, I.pulpit.hp);
  assert.ok(w.said('NOT THE BELL! It\'s... so... LOUD...'));
  for (let i = 0; i < I.pulpit.hp; i++) w.boss.hit(1);
  assert.equal(w.boss.dying, true);
});

test('Inquisitor: the dev key can take her all the way down', () => {
  const w = world();
  w.to('inside');
  for (let i = 0; i < 8; i++) w.boss.hit(6, { force: true });
  w.to('outside');
  w.step(1 / 60);
  for (let i = 0; i < 40 && !w.boss.dying; i++) { w.boss.hit(6, { force: true }); w.drain(); w.step(1 / 60); }
  assert.equal(w.boss.dying, true);
});
