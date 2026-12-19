// Unit tests for the Hollow boss (src/entities/bosses/hollow.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Hollow } from '../../src/entities/bosses/hollow.js';
import { createBoss } from '../../src/entities/bosses/index.js';
import { Asteroid } from '../../src/entities/asteroid.js';
import { BOSS, HOLLOW } from '../../src/config.js';

const bounds = { width: 800, height: 600 };

// A stand-in for the game: rocks move, the boss thinks, and the events that change the
// field are applied. The Hollow starts at (300, 300) facing +x, past its warp-in.
function world({ rocks = [], target = null, hp = 40 } = {}) {
  const boss = new Hollow(300, 300, { name: 'hollow', title: 'The Hollow', hp, size: 100 });
  boss.warpTimer = 0;
  boss.angle = 0;
  boss.vel = { x: 0, y: 0 };
  const w = { boss, rocks, target, drones: [], events: [] };
  w.step = (seconds, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) {
      for (const r of w.rocks) r.update(dt, bounds);
      boss.update(dt, bounds, { target: w.target, asteroids: w.rocks, drones: w.drones });
      w.drain();
    }
  };
  w.drain = () => {
    for (const ev of boss.takeEvents()) {
      w.events.push(ev);
      if (ev.type === 'spawnAsteroid') w.rocks.push(ev.rock);
      if (ev.type === 'crumbleAsteroids') w.rocks = w.rocks.filter(r => !ev.rocks.includes(r));
      if (ev.type === 'spawnHostile') w.drones.push(ev);
    }
  };
  return w;
}

// A still rock at (x, y).
function rock(x, y, size = 'large') {
  const r = new Asteroid(x, y, size);
  r.vel = { x: 0, y: 0 };
  return r;
}

const front = (boss) => ({ x: boss.pos.x + boss.radius, y: boss.pos.y });
const side  = (boss) => ({ x: boss.pos.x, y: boss.pos.y + boss.radius });

test('createBoss builds the Hollow with its roster look', () => {
  const b = createBoss('hollow', 0, 0, { hp: 40 });
  assert.ok(b instanceof Hollow);
  assert.equal(b.color, BOSS.roster.hollow.color);
  assert.deepEqual(b.phaseMarks, [0.5]);
});

test('Hollow: shut, it is armoured everywhere; open, only from the front', () => {
  const { boss } = world();
  assert.equal(boss.hit(1, { at: front(boss) }).blocked, true);
  boss.mawOpen = 1;
  assert.equal(boss.hit(1, { at: side(boss) }).blocked, true);
  assert.equal(boss.hit(1, { at: front(boss) }).blocked, false);
  assert.equal(boss.hp, 39);
  assert.equal(boss.hit(1, { force: true }).blocked, false); // dev key ignores the maw
});

test('Hollow: breaks off the chase for a nearby rock, swallows it whole and heals', () => {
  const r = rock(300 + 100 + HOLLOW.distractRadius - 60, 300);
  const w = world({ rocks: [r], hp: 40 });
  w.boss.hp = 30;
  w.step(0.1);
  assert.equal(w.boss.state, 'hunt');
  w.step(4);
  assert.ok(!w.rocks.includes(r), 'the rock left the field');
  assert.ok(w.events.some(e => e.type === 'crumbleAsteroids' && e.quiet));
  w.step(HOLLOW.meals.large.grind + 0.2);
  assert.equal(w.boss.hp, 30 + HOLLOW.meals.large.heal);
  assert.equal(w.drones.length, HOLLOW.meals.large.drones);
  assert.equal(w.boss.state, 'chase');
});

test('Hollow: small rocks do not distract it', () => {
  const w = world({ rocks: [rock(450, 300, 'small')] });
  w.step(0.5);
  assert.equal(w.boss.state, 'chase');
});

test('Hollow: enough maw damage while it feeds makes it gag', () => {
  const w = world({ rocks: [rock(470, 300)] });
  for (let i = 0; i < 240 && w.boss.state !== 'feed'; i++) w.step(1 / 60);
  assert.equal(w.boss.state, 'feed');
  const before = w.rocks.length;
  for (let i = 0; i < HOLLOW.gagDamage; i++) w.boss.hit(1, { at: front(w.boss) });
  w.drain();
  assert.equal(w.boss.state, 'stalled');
  assert.equal(w.boss.meal, null);
  assert.equal(w.rocks.length - before, HOLLOW.meals.large.spit);
  assert.equal(w.boss.hp, 40 - HOLLOW.gagDamage); // no heal
});

test('Hollow: a fragile rock bursts inside it for heavy damage and jams the maw', () => {
  const w = world({ rocks: [rock(470, 300, 'fragile')] });
  w.step(4);
  assert.equal(w.boss.hp, 40 - Math.ceil(40 * HOLLOW.burst.damage));
  assert.equal(w.boss.state, 'stalled');
  assert.ok(w.events.some(e => e.type === 'taunt' && e.text === HOLLOW.burst.taunt));
  assert.ok(w.rocks.filter(r => r.size === 'small').length >= HOLLOW.burst.shards);
});

test('Hollow: with the ship close in front it opens up and speeds up a little', () => {
  const target = { pos: { x: 300 + 100 + 60, y: 300 }, vel: { x: 0, y: 0 }, radius: 14 };
  const w = world({ target });
  w.boss.vel = { x: HOLLOW.speed, y: 0 };
  w.step(0.5);
  assert.equal(w.boss.state, 'chase');
  assert.equal(w.boss.charging, true);
  assert.ok(w.boss.mawOpen >= HOLLOW.vulnerableAt);
  const speed = Math.hypot(w.boss.vel.x, w.boss.vel.y);
  assert.ok(speed > HOLLOW.speed && speed <= HOLLOW.charge.speed + 1e-6, `speed ${speed}`);

  // Far away, it chases shut.
  const far = world({ target: { pos: { x: 750, y: 300 }, vel: { x: 0, y: 0 }, radius: 14 } });
  far.step(0.5);
  assert.equal(far.boss.charging, false);
  assert.equal(far.boss.mawOpen, 0);
});

test('Hollow: 50% warns first (shaking, invulnerable), then vents rocks and jams open', () => {
  const w = world();
  w.boss.mawOpen = 1;
  w.boss.hit(20, { at: front(w.boss) });
  w.drain();
  // The warning: no rocks yet, maw closing, every hit glances off.
  assert.equal(w.boss.state, 'venting');
  assert.equal(w.boss.jammed, false);
  assert.equal(w.events.filter(e => e.type === 'spawnAsteroid').length, 0);
  w.step(HOLLOW.vent.warn / 2);
  assert.ok(w.events.some(e => e.type === 'sparks'));
  w.boss.mawOpen = 1;
  assert.equal(w.boss.hit(1, { at: front(w.boss) }).blocked, true);
  assert.equal(w.boss.hp, 20);

  // The vent.
  w.step(HOLLOW.vent.warn / 2 + 0.05);
  assert.equal(w.boss.jammed, true);
  assert.equal(w.boss.suction, true);
  const vented = w.events.filter(e => e.type === 'spawnAsteroid').map(e => e.rock.size);
  assert.deepEqual(vented, HOLLOW.vent.sizes);
  // Stuck open from now on, even chasing a far-off ship.
  w.target = { pos: { x: 750, y: 300 }, vel: { x: 0, y: 0 }, radius: 14 };
  w.step(HOLLOW.vent.stall + 1);
  assert.equal(w.boss.state, 'chase');
  assert.equal(w.boss.mawOpen, 1);
});

test('Hollow: jammed, it belches rocks at the ship in front of it', () => {
  const target = { pos: { x: 650, y: 300 }, vel: { x: 0, y: 0 }, radius: 14 };
  const w = world({ target });
  w.boss.jammed = true;
  w.boss.belchTimer = 0;
  w.boss.state = 'stalled'; // held in place, so the ship stays in front
  w.boss.stateT = 99;
  w.step(HOLLOW.belch.interval * 2 + HOLLOW.belch.jitter);
  const belched = w.events.filter(e => e.type === 'spawnAsteroid').map(e => e.rock);
  assert.ok(belched.length >= 2, `belched ${belched.length}`);
  for (const r of belched) {
    assert.ok(Object.keys(HOLLOW.belch.sizes).includes(r.size));
    assert.ok(r.vel.x > 0, 'aimed at the ship');
  }
  assert.ok(w.events.some(e => e.type === 'sfx' && e.name === 'belch'));
});

test('Hollow: a rock it just spat out does not distract it', () => {
  const w = world();
  const r = rock(470, 300, 'medium');
  r.hollowSpatAt = 0;
  w.rocks.push(r);
  w.step(0.2);
  assert.equal(w.boss.state, 'chase');
  w.step(HOLLOW.distractGrace);
  assert.notEqual(w.boss.state, 'chase');
});

test('Hollow: the suction pulls in and swallows small rocks', () => {
  const s = rock(300 + 100 + 60, 300, 'small');
  const w = world({ rocks: [s] });
  w.boss.jammed = true;
  w.boss.belchTimer = 99;
  w.boss.state = 'stalled';
  w.boss.stateT = 5;
  w.boss.mawOpen = 1;
  w.step(2);
  assert.ok(!w.rocks.includes(s));
  assert.equal(w.boss.hp, 40);
});

test('Hollow: spills one loot burst per meal when it dies', () => {
  const w = world();
  w.boss.mealsEaten = 3;
  w.boss.hit(100, { force: true });
  w.drain();
  assert.equal(w.events.filter(e => e.type === 'loot').length, 3);
});
