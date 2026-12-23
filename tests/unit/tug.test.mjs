// Unit tests for the Tug (src/entities/bosses/tug.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Tug } from '../../src/entities/bosses/tug.js';
import { createBoss } from '../../src/entities/bosses/index.js';
import { Asteroid } from '../../src/entities/asteroid.js';
import { hasTrack } from '../../src/music.js';
import { TUG, BOSS } from '../../src/config.js';

const bounds = { width: 1200, height: 900 };
const C = TUG.cycle;

// A stand-in for the game. The Tug starts at (600, 450), past its warp-in, with trawling
// off unless a test wants it. The target never moves by itself.
function world({ rocks = [], holes = [], target = null, trawl = false } = {}) {
  const boss = new Tug(600, 450, { name: 'tug', title: 'The Tug', hp: 100, size: 90 });
  boss.warpTimer = 0;
  boss.vel = { x: 0, y: 0 };
  if (!trawl) boss.trawlLeft = 0;
  const w = { boss, rocks, holes, target, bullets: [], events: [] };
  w.drain = () => {
    for (const ev of boss.takeEvents()) {
      w.events.push(ev);
      if (ev.type === 'spawnAsteroid') w.rocks.push(ev.rock);
      if (ev.type === 'crumbleAsteroids') w.rocks = w.rocks.filter(r => !ev.rocks.includes(r));
      if (ev.type === 'removeBlackhole') w.holes = w.holes.filter(h => h !== ev.hole);
    }
  };
  w.step = (seconds, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) {
      for (const r of w.rocks) r.update(dt, bounds);
      boss.update(dt, bounds, { target: w.target, asteroids: w.rocks, bullets: w.bullets, blackholes: w.holes, music: w.music });
      w.drain();
    }
  };
  w.breakFins = () => { for (const f of boss.livingParts) boss.hitPart(f, f.hp); w.drain(); };
  return w;
}

const still = (x, y) => ({ pos: { x, y }, vel: { x: 0, y: 0 } });
const hole = (x, y) => ({ ...still(x, y), inert: false });
function rock(x, y, size = 'medium') {
  const r = new Asteroid(x, y, size);
  r.vel = { x: 0, y: 0 };
  return r;
}
const fromCore = (w, o) => Math.hypot(o.pos.x - w.boss.pos.x, o.pos.y - w.boss.pos.y);

test('createBoss builds the Tug', () => {
  assert.ok(createBoss('tug', 0, 0, { hp: 35 }) instanceof Tug);
});

test('Tug: the field breathes pull, vent, push, vent', () => {
  const w = world();
  const seen = [];
  for (let t = 0; t < C.pull + C.push + C.vent * 2 + 0.2; t += 1 / 60) {
    w.step(1 / 60);
    if (seen.at(-1) !== w.boss.mode) seen.push(w.boss.mode);
  }
  assert.deepEqual(seen, ['pull', 'vent', 'push', 'vent2', 'pull']);
});

test('Tug: PULL draws the ship and bullets in, PUSH shoves them out, VENT leaves them be', () => {
  const w = world({ target: still(850, 450) });
  const bullet = { ...still(850, 450), dead: false };
  w.bullets = [bullet];
  w.step(1);
  assert.ok(w.target.vel.x < 0 && bullet.vel.x < 0);
  w.step(C.pull - 1 + 0.1);
  assert.equal(w.boss.mode, 'vent');
  const x = w.target.vel.x;
  w.step(C.vent / 2);
  assert.equal(w.target.vel.x, x);
  w.target.vel.x = bullet.vel.x = 0;
  while (w.boss.mode !== 'push') w.step(1 / 60);
  w.step(0.1);
  assert.ok(w.target.vel.x >= TUG.field.pushKick * 0.9, 'PUSH lands as a kick');
  assert.ok(bullet.vel.x > 0);
});

test('Tug: warns what is coming at the end of each vent', () => {
  const w = world();
  w.step(C.pull + C.vent - TUG.warn.time / 2);
  assert.equal(w.boss.warning, 'push');
  w.step(C.push + C.vent);
  assert.equal(w.boss.warning, 'pull');
});

test('Tug: catches rocks into its ring and throws them on PUSH', () => {
  const r = rock(600 + 90 * TUG.ring.radius + 10, 450);
  const w = world({ rocks: [r] });
  w.step(3);
  assert.ok(w.boss.ring.has(r));
  assert.ok(Math.abs(fromCore(w, r) - w.boss.ringRadius) < 30, 'it holds the orbit');
  while (w.boss.mode !== 'push') w.step(1 / 60);
  assert.equal(w.boss.ring.size, 0);
  const before = fromCore(w, r);
  w.step(0.5);
  assert.ok(fromCore(w, r) > before + 40);
});

test('Tug: the fins armour the core', () => {
  const w = world();
  assert.equal(w.boss.livingParts.length, TUG.fins.counts[0]);
  assert.equal(w.boss.hit(1).blocked, true);
  w.breakFins();
  assert.equal(w.boss.hit(1).blocked, false);
});

test('Tug: tows the nearest black hole on its cable, and cuts it loose at 66%', () => {
  const near = hole(600, 100), far = hole(60, 60);
  const w = world({ holes: [far, near] });
  w.step(6);
  assert.equal(w.boss.hole, near);
  assert.ok(fromCore(w, near) < TUG.tow.length + 60, `cable reeled in (${fromCore(w, near).toFixed(0)} px)`);
  w.breakFins();
  w.boss.hit(40); // 60/100
  assert.equal(w.boss.towing, false);
  assert.equal(w.boss.overclocked, true);
  assert.equal(w.boss.livingParts.length, TUG.fins.counts[1], 'a fresh set of fins');
});

test('Tug: at 33% the fins blow off and the field sticks on PULL, growing', () => {
  const w = world();
  w.breakFins();
  w.boss.hit(40);
  w.breakFins();
  w.boss.hit(30); // 30/100
  assert.equal(w.boss.runaway, true);
  assert.equal(w.boss.livingParts.length, 0);
  w.step(C.pull + C.vent + 60);
  assert.equal(w.boss.mode, 'pull');
  assert.equal(w.boss.shipPull, TUG.runaway.shipPullMax);
  assert.equal(w.boss.fieldRadius, TUG.runaway.radiusMax);
});

test('Tug: trawls in rocks when the field runs low, within its budget', () => {
  const w = world({ trawl: true });
  let hauled = 0;
  for (let i = 0; i < TUG.trawl.budget + 3; i++) {
    w.step(TUG.trawl.interval + 0.1, 1 / 30);
    hauled += w.rocks.length;
    w.rocks.length = 0; // the player clears them
  }
  assert.equal(hauled, TUG.trawl.budget);
});

test('Tug: death crushes the ring and the black hole, which goes harmless at once', () => {
  const h = hole(600, 200);
  const w = world({ rocks: [rock(600 + 90 * TUG.ring.radius, 450)], holes: [h] });
  w.step(1);
  assert.equal(w.boss.ring.size, 1);
  w.boss.hit(1000, { force: true });
  assert.equal(h.inert, true);
  w.step(BOSS.death.duration + 0.1);
  assert.equal(w.boss.finished, true);
  assert.deepEqual([w.rocks.length, w.holes.length], [0, 0]);
  assert.ok(w.events.some(e => e.type === 'loot'));
});

test('Tug: the music follows the fight', () => {
  const w = world();
  const heard = [w.boss.music];
  const listen = (s) => { for (let t = 0; t < s; t += 1 / 60) { w.step(1 / 60); if (heard.at(-1) !== w.boss.music) heard.push(w.boss.music); } };
  listen(0.1);
  w.boss.hit(40, { force: true });
  listen(0.1);
  w.boss.hit(30, { force: true });
  listen(10);
  const B = 'bossTug';
  assert.deepEqual(heard, [B, B + 'Haul', B + 'Rowdy', B + 'Runaway', B + 'Runaway1', B + 'Runaway2']);
  assert.ok(heard.every(hasTrack));
  w.boss.hit(999, { force: true });
  w.drain();
  assert.ok(w.events.some(e => e.type === 'music' && e.track === 'silence'));
});

test('Tug: the PUSH keeps time with the music, and a big gap moves the music instead', () => {
  const w = world();
  let time = 0.3, seeks = 0; // the music starts 0.3 s ahead
  w.music = () => ({ time, seek: (t) => { time = t; seeks++; } });
  const pushes = [];
  const run = (s) => { for (let t = 0; t < s; t += 1 / 60) { const was = w.boss.mode; time += 1 / 60; w.step(1 / 60); if (w.boss.mode === 'push' && was !== 'push') pushes.push(time % 10); } };
  run(25);
  assert.equal(seeks, 0);
  time += 4; // paused
  run(20);
  assert.equal(seeks, 1);
  assert.ok(pushes.length >= 4);
  for (const p of pushes) assert.ok(Math.abs(p - (C.pull + C.vent)) < 0.05, `push at ${p}`);
});
