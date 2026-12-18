// Unit tests for the Wrangler boss (src/entities/bosses/wrangler.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Wrangler } from '../../src/entities/bosses/wrangler.js';
import { createBoss } from '../../src/entities/bosses/index.js';
import { Asteroid } from '../../src/entities/asteroid.js';
import { BOSS, WRANGLER } from '../../src/config.js';

const bounds = { width: 800, height: 600 };

// A tiny stand-in for the game: rocks move, the boss thinks, and the events that
// change the field (spawnAsteroid, crumbleAsteroids) are applied. No herd unless asked.
function world({ rocks = [], herd = 0, target = { pos: { x: 520, y: 300 }, vel: { x: 0, y: 0 } } } = {}) {
  const boss = new Wrangler(300, 300, { name: 'wrangler', title: 'The Wrangler', hp: 50, size: 60, spawn: { herd } });
  boss.vel = { x: 0, y: 0 };
  const w = { boss, rocks, target, events: [] };
  w.step = (seconds, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) {
      for (const r of w.rocks) r.update(dt, bounds);
      boss.update(dt, bounds, { target: w.target, asteroids: w.rocks });
      w.drain();
    }
  };
  w.drain = () => {
    for (const ev of boss.takeEvents()) {
      w.events.push(ev);
      if (ev.type === 'spawnAsteroid') w.rocks.push(ev.rock);
      if (ev.type === 'crumbleAsteroids') w.rocks = w.rocks.filter(r => !ev.rocks.includes(r));
    }
  };
  w.count = (type, name) => w.events.filter(e => e.type === type && (!name || e.name === name)).length;
  w.arrive = () => { w.step(BOSS.warpInDuration + 1 / 60); };
  return w;
}

const wrapped = (a, b) => {
  let x = b.x - a.x, y = b.y - a.y;
  if (x >  bounds.width / 2) x -= bounds.width;  else if (x < -bounds.width / 2) x += bounds.width;
  if (y >  bounds.height / 2) y -= bounds.height; else if (y < -bounds.height / 2) y += bounds.height;
  return { x, y };
};

const rock = (size, x, y, vel = { x: 0, y: 0 }) => {
  const a = new Asteroid(x, y, size);
  a.vel = { ...vel };
  return a;
};

test('Wrangler: registered for its roster name', () => {
  assert.ok(createBoss('wrangler', 0, 0) instanceof Wrangler);
});

test('Wrangler: brings its own tethered herd, ignoring rocks already on the level', () => {
  const levelRock = rock('large', 320, 300);
  const w = world({ rocks: [levelRock], herd: 3 });
  w.step(1 / 60); // the herd arrives on the boss's first frame, during its warp-in
  const herd = w.events.filter(e => e.type === 'spawnAsteroid');
  assert.equal(herd.length, 3);
  assert.ok(herd.every(e => e.warp && e.rock.size === WRANGLER.herd.size));
  assert.equal(w.boss.tethers.length, 3);
  assert.equal(w.boss.parts.length, 3);
  assert.ok(!w.boss.tethers.some(t => t.rock === levelRock));
  assert.equal(w.count('sfx', 'lasso'), 1);
  // On the far side from the ship (at x 520): every herd rock is left of the boss.
  assert.ok(herd.every(e => wrapped(w.boss.pos, e.rock.pos).x < 0));
  w.arrive();
  assert.equal(w.boss.tethers.length, 3); // still held once they're in the field
});

test('Wrangler: herd size comes from the spawn entry, default from config', () => {
  assert.equal(world({ herd: 1 }).boss.herdSize, 1);
  assert.equal(new Wrangler(0, 0, { name: 'wrangler' }).herdSize, WRANGLER.herd.count);
});

test('Wrangler: tethered rocks are steered toward the ship', () => {
  const w = world({ herd: 1, target: { pos: { x: 300, y: 450 }, vel: { x: 0, y: 0 } } });
  w.arrive();
  const big = w.boss.tethers[0].rock;
  w.step(2);
  assert.ok(big.vel.y > 20, `rock should head toward the ship (vy ${big.vel.y})`);
  assert.ok(Math.hypot(big.vel.x, big.vel.y) <= WRANGLER.tether.maxSpeed + 1e-6);
});

test('Wrangler: cutting tethers (emitter or rock) frees rocks; losing the last one cracks the brim', () => {
  const w = world({ herd: 2 });
  w.arrive();
  assert.equal(w.boss.tethers.length, 2);
  const [first, second] = w.boss.tethers;
  w.boss.hitPart(first.emitter, WRANGLER.tether.emitterHp);
  w.step(1 / 60);
  assert.equal(w.boss.tethers.length, 1);
  assert.ok(w.rocks.includes(first.rock), 'a cut tether frees the rock, it stays in the field');
  assert.equal(w.boss.shell, 'intact');
  w.boss.vel = { x: 40, y: 0 };
  w.rocks = w.rocks.filter(r => r !== second.rock); // the player broke it
  w.step(1 / 60);
  assert.equal(w.boss.tethers.length, 0);
  assert.equal(w.boss.shell, 'cracking');
  assert.ok(w.events.some(e => e.type === 'taunt' && e.text === WRANGLER.shell.crackTaunt));
  assert.equal(w.count('sfx', 'sparks'), 1);
  // It stalls in place while it sparks.
  w.step(1.5);
  assert.ok(Math.hypot(w.boss.vel.x, w.boss.vel.y) < 5, `should stall (speed ${Math.hypot(w.boss.vel.x, w.boss.vel.y)})`);
  assert.equal(w.boss.shell, 'cracking');
});

test('Wrangler: the brim blows into whippable rocks and it fights on smaller and faster', () => {
  const S = WRANGLER.shell;
  const w = world({ herd: 1 });
  w.arrive();
  const { emitter } = w.boss.tethers[0];
  w.boss.hitPart(emitter, WRANGLER.tether.emitterHp);
  const before = w.rocks.length;
  w.step(S.crackTime + 2 / 60);
  assert.equal(w.boss.shell, 'shed');
  assert.equal(w.boss.radius, Math.round(60 * S.radiusScale));
  assert.equal(w.count('sfx', 'shellBreak'), 1);
  assert.ok(w.events.some(e => e.type === 'blast'));
  const pieces = w.rocks.slice(before);
  assert.equal(pieces.length, S.rocks);
  assert.ok(pieces.every(r => r.size === S.rockSize));
  assert.ok(pieces.every(r => w.boss.made.includes(r)), 'pieces are its own rocks: they crumble when it dies');
  // A piece is ammo: the whip grabs one within whipDelay (+ reach and swing).
  w.step(S.whipDelay + WRANGLER.whip.reachTime + WRANGLER.phases[0].swingTime + 0.1);
  assert.ok(w.count('sfx', 'whipCrack') >= 1, 'it whips a brim piece');
  // Faster than before once it gets going.
  w.step(3);
  assert.ok(Math.hypot(w.boss.vel.x, w.boss.vel.y) > WRANGLER.speed + 5);
});

test('Wrangler: no herd means it keeps its brim', () => {
  const w = world();
  w.arrive();
  w.step(1);
  assert.equal(w.boss.shell, 'intact');
});

test('Wrangler: whips a small rock in reach at the ship, then waits out the cooldown', () => {
  const small = rock('small', 300 + 60 + 40, 300);
  const w = world({ rocks: [small] });
  w.arrive();
  w.boss.whipCooldown = 0;
  w.step(WRANGLER.whip.reachTime + WRANGLER.phases[0].swingTime + 0.05);
  assert.equal(w.count('sfx', 'whipCrack'), 1);
  const speed = Math.hypot(small.vel.x, small.vel.y);
  assert.ok(Math.abs(speed - WRANGLER.whip.throwSpeed) < 1, `throw speed ${speed}`);
  // Aimed at the ship's position at release.
  const { x: dx, y: dy } = wrapped(small.pos, w.target.pos);
  const cos = (small.vel.x * dx + small.vel.y * dy) / (speed * Math.hypot(dx, dy));
  assert.ok(cos > 0.98, `aim off by ${Math.acos(cos)} rad`);

  // A second rock in reach waits for the 5 s cooldown.
  const next = rock('small', w.boss.pos.x - 100, w.boss.pos.y);
  w.rocks.push(next);
  w.step(WRANGLER.phases[0].cooldown - 0.5);
  assert.equal(w.count('sfx', 'whipCrack'), 1);
});

test('Wrangler: a thrown rock slows to normal speed', () => {
  const small = rock('small', 400, 300);
  const w = world({ rocks: [small] });
  w.arrive();
  w.boss.whipCooldown = 0;
  w.step(0.6);
  assert.equal(w.count('sfx', 'whipCrack'), 1);
  w.boss.whipCooldown = 1e9; // don't grab it again
  w.step(WRANGLER.whip.fastTime + WRANGLER.whip.slowTime * 6);
  const speed = Math.hypot(small.vel.x, small.vel.y);
  assert.ok(Math.abs(speed - WRANGLER.whip.slowSpeed) < 2, `speed ${speed}`);
});

test('Wrangler: a rock shot mid-swing just ends the whip', () => {
  const small = rock('small', 400, 300);
  const w = world({ rocks: [small] });
  w.arrive();
  w.boss.whipCooldown = 0;
  w.step(WRANGLER.whip.reachTime + 0.05);
  assert.equal(w.boss.whip.state, 'swing');
  w.rocks = [];
  w.step(1 / 60);
  assert.equal(w.boss.whip.state, 'idle');
  assert.equal(w.count('sfx', 'whipCrack'), 0);
});

test('Wrangler: 50% Stampede vents 8 rocks and whips them all out back to back', () => {
  const w = world();
  w.arrive();
  w.boss.hit(26); // 24/50
  w.drain();
  assert.equal(w.count('spawnAsteroid'), WRANGLER.stampede.count);
  assert.equal(w.count('loot'), 1);
  assert.equal(w.boss.mode, 1);
  w.step(WRANGLER.stampede.delay - 0.1);
  assert.equal(w.count('sfx', 'whipCrack'), 0, 'a beat before the stampede starts');
  w.step(5);
  assert.equal(w.count('sfx', 'whipCrack'), WRANGLER.stampede.count);
});

test('Wrangler: rocks vented during a hit survive a think() before the game adds them', () => {
  const w = world();
  w.arrive();
  w.boss.hit(26); // vents 8; events not drained yet
  w.boss.update(1 / 60, bounds, { target: w.target, asteroids: w.rocks });
  assert.equal(w.boss.made.length, WRANGLER.stampede.count);
  w.drain();
  w.boss.hit(100);
  w.drain();
  assert.equal(w.events.find(e => e.type === 'crumbleAsteroids').rocks.length, WRANGLER.stampede.count);
});

test('Wrangler: from 50% it makes its own ammo, never past the cap', () => {
  const w = world();
  w.arrive();
  w.boss.hit(48); // straight to Frenzy (both phases)
  w.drain();
  assert.equal(w.boss.mode, 2);
  w.step(30);
  // (Below the cap it may whip a drifting rock back in rather than make a new one.)
  assert.ok(w.boss.made.length <= WRANGLER.madeRockCap, `made ${w.boss.made.length}`);
  assert.ok(w.boss.made.length > WRANGLER.stampede.count, `made ${w.boss.made.length}`);
  // Clear the field: it starts making them again.
  w.rocks = [];
  w.step(2);
  assert.ok(w.boss.made.length >= 1);
});

test('Wrangler: on death every rock it made crumbles (not its herd) and the whip lets go', () => {
  const w = world({ herd: 1 });
  w.arrive();
  w.boss.hit(26);
  w.drain();
  w.step(0.3);
  const made = w.boss.made.length;
  assert.ok(made > 0);
  w.boss.hit(100);
  w.drain();
  const crumble = w.events.find(e => e.type === 'crumbleAsteroids');
  assert.equal(crumble.rocks.length, made);
  assert.equal(w.rocks.filter(r => r.wranglerSpawned && r.size === 'small').length, 0);
  assert.equal(w.rocks.filter(r => r.size === WRANGLER.herd.size).length, 1, 'the freed herd rock stays');
  assert.equal(w.boss.tethers.length, 0);
  assert.equal(w.boss.whip.state, 'idle');
});

test('Wrangler: every hit sheds platinum glitter', () => {
  const w = world();
  w.arrive();
  w.boss.hit(1);
  w.boss.hit(1);
  w.drain();
  assert.equal(w.count('shed'), 2);
});
