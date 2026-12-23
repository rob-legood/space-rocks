// Unit tests for the Jailer (src/entities/bosses/jailer.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Jailer } from '../../src/entities/bosses/jailer.js';
import { createBoss } from '../../src/entities/bosses/index.js';
import { JAILER, CATHEDRAL } from '../../src/config.js';

// A stand-in for the game: the pulpit sits mid-arena, facing a ship on its right, and the
// walls follow its events as the game's do.
function world() {
  const boss = new Jailer(600, 450, { name: 'jailer', title: 'The Jailer', hp: 60, size: 34 });
  const w = { boss, events: [], shots: [], bounds: { width: 1200, height: 900, walls: null }, target: { pos: { x: 870, y: 450 }, vel: { x: 0, y: 0 } } };
  w.step = (seconds, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) {
      boss.update(dt, w.bounds, { target: w.target });
      w.shots.push(...boss.takeShots());
      for (const ev of boss.takeEvents()) {
        w.events.push(ev);
        if (ev.type === 'raiseWalls') w.bounds.walls = { x: true, y: true, inset: ev.inset };
        if (ev.type === 'dropWalls') w.bounds.walls[ev.axis] = false;
      }
    }
  };
  w.count = (type) => w.events.filter(e => e.type === type).length;
  // A point off her hull, `turn` radians round from where she faces.
  w.side = (turn) => ({ x: boss.pos.x + Math.cos(boss.facing + turn) * boss.radius, y: boss.pos.y + Math.sin(boss.facing + turn) * boss.radius });
  return w;
}

test('createBoss builds the Jailer', () => {
  assert.ok(createBoss('jailer', 0, 0, { hp: 60, size: 34 }) instanceof Jailer);
});

test('Jailer: the walls go up once, when the doors have closed, and she holds fire until then', () => {
  const w = world();
  w.step(CATHEDRAL.closeTime - 0.1);
  assert.equal(w.count('raiseWalls'), 0);
  assert.equal(w.shots.length, 0);
  w.step(5);
  assert.equal(w.count('raiseWalls'), 1);
  assert.ok(w.shots.length > 0);
});

test('Jailer: the shield stops hits from the front, and her back is open', () => {
  const w = world();
  w.step(4);
  assert.equal(w.boss.hit(2, { at: w.side(0) }).blocked, true);
  assert.equal(w.boss.hit(2, { at: w.side(Math.PI) }).blocked, false);
  assert.equal(w.boss.hp, 58);
});

test('Jailer: breaking an organ drops the shield; breaking both drops the side walls', () => {
  const w = world();
  w.step(4);
  w.boss.hit(25, { at: w.side(Math.PI) });
  assert.equal(w.boss.organs.length, 2);
  w.boss.hitPart(w.boss.organs[0], 99);
  w.step(0.1);
  assert.equal(w.boss.shielded, false);
  assert.equal(w.bounds.walls.x, true);
  w.step(JAILER.shield.staggerTime);
  assert.equal(w.boss.shielded, true);
  w.boss.hitPart(w.boss.organs[1], 99);
  w.step(0.1);
  assert.deepEqual([w.bounds.walls.x, w.bounds.walls.y], [false, true]);
});

test('Jailer: at 33% every wall and part goes, with the shield', () => {
  const w = world();
  w.step(4);
  w.boss.hit(45, { at: w.side(Math.PI) }); // crosses both phases at once
  w.step(0.1);
  assert.deepEqual([w.bounds.walls.x, w.bounds.walls.y], [false, false]);
  assert.equal(w.boss.livingParts.length, 0);
  assert.equal(w.boss.hit(2, { at: w.side(0) }).blocked, false);
  assert.equal(w.count('spawnAsteroid'), JAILER.masonry.rocks);
});

test('Jailer: killed with the walls still up, she takes them down once', () => {
  const w = world();
  w.step(4);
  w.boss.hit(999, { force: true });
  w.step(0.1);
  assert.equal(w.count('dropWalls'), 2);
});
