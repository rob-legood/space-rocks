// Unit tests for the Queen (src/entities/bosses/queen.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBoss } from '../../src/entities/bosses/index.js';
import { Asteroid } from '../../src/entities/asteroid.js';
import { QUEEN } from '../../src/config.js';

const bounds = { width: 1200, height: 900 };
const DT = 1 / 90;

function world({ lure = false } = {}) {
  const boss = createBoss('queen', 600, 450, { hp: 100, spawn: { lure } });
  boss.warpTimer = 0;
  const w = { boss, events: [], bullets: [], asteroids: [], shots: [],
    target: { pos: { x: 600, y: 450 }, vel: { x: 0, y: 0 }, radius: 10 } };
  w.step = (s) => {
    for (let t = 0; t < s - 1e-9; t += DT) {
      boss.update(DT, bounds, w);
      w.shots.push(...boss.takeShots());
      for (const ev of boss.takeEvents()) {
        w.events.push(ev);
        if (ev.type === 'spawnAsteroid') w.asteroids.push(ev.rock);
        if (ev.type === 'crumbleAsteroids') w.asteroids = w.asteroids.filter(a => !ev.rocks.includes(a));
        if (ev.type === 'breakAsteroid') w.asteroids = w.asteroids.filter(a => a !== ev.rock);
      }
    }
  };
  w.until = (cond, max = 30) => { for (let t = 0; t < max && !cond(); t += DT) w.step(DT); assert.ok(cond(), 'timed out'); };
  // The holes open, the eye up, and the mouth kept away.
  w.fight = () => {
    w.until(() => boss.act === 'holes');
    boss.mouth.t = Infinity;
    w.until(() => boss.eye.hole && boss.eye.up >= 1);
    boss.eye.t = boss.eye.shotT = Infinity;
  };
  // Bring the mouth up in the pair without the eye.
  w.mouthOpen = () => { boss.mouth.t = 0; w.until(() => boss.mouth.state === 'open' && boss.mouth.up >= 1); boss.mouth.t = Infinity; };
  return w;
}
const bullet = (pos) => ({ pos: { ...pos }, vel: { x: 500, y: 0 }, radius: 2, damage: 1, dead: false });

test('the false exit lurks until the ship is close, then throws it clear', () => {
  const w = world({ lure: true });
  w.target.pos = { x: 900, y: 450 };
  w.step(1);
  assert.ok(w.boss.lurking && w.boss.harmless);
  assert.equal(w.boss.music, 'victory');
  assert.equal(w.boss.overlaps(bullet(w.boss.pos), bounds), false);
  w.target.pos = { x: w.boss.pos.x + QUEEN.lure.biteRange - 5, y: 450 };
  w.step(DT);
  assert.equal(w.boss.act, 'snap');
  assert.ok(w.target.vel.x > 0);
  assert.ok(w.events.some(e => e.type === 'protectShip'));
  w.target.pos = { x: 1100, y: 450 };
  w.until(() => w.events.some(e => e.type === 'expandArena'));
  assert.equal(w.boss.music, 'bossQueen');
  w.until(() => w.boss.act === 'holes');
});

test('the false exit comes to a player who hangs back', () => {
  const w = world({ lure: true });
  w.target.pos = { x: 1000, y: 450 };
  w.until(() => w.boss.act === 'snap', 40);
});

test('an empty pair carries things through, once, without changing their course', () => {
  const w = world();
  w.fight();
  const h = w.boss.holes.find(o => o.pair !== w.boss.eye.hole.pair);
  const b = bullet(h.pos);
  w.bullets.push(b);
  w.step(DT);
  assert.deepEqual(b.pos, h.twin.pos);
  assert.deepEqual(b.vel, { x: 500, y: 0 });
  w.step(DT);
  assert.deepEqual(b.pos, h.twin.pos); // still coming out: doesn't bounce back
  w.target.pos = { ...h.pos };
  w.step(DT);
  assert.deepEqual(w.target.pos, h.twin.pos);
});

test('the eye is armoured from the front and hurt through the tunnel', () => {
  const w = world();
  w.fight();
  const { boss } = w;
  const front = bullet(boss.eye.hole.pos);
  assert.ok(boss.overlaps(front, bounds));
  assert.ok(boss.hit(1, { at: front.pos }).blocked);
  assert.equal(boss.hp, 100);
  const back = bullet(boss.eye.hole.twin.pos);
  w.bullets.push(back);
  w.step(DT);
  assert.ok(back.dead);
  assert.equal(boss.hp, 99);
  w.bullets.length = 0;
  w.asteroids.push(new Asteroid(boss.eye.hole.twin.pos.x, boss.eye.hole.twin.pos.y, 'large'));
  w.step(DT);
  assert.equal(boss.hp, 99 - QUEEN.eye.rockDamage.large);
  assert.equal(w.asteroids.length, 0);
});

test('its shots leave the other end of its tunnel', () => {
  const w = world();
  w.fight();
  w.boss.eye.shotT = 0.1;
  w.step(0.2);
  assert.deepEqual(w.shots[0].pos, w.boss.eye.hole.twin.pos);
});

test('the mouth and the eye never share a pair', () => {
  const w = world();
  w.until(() => w.boss.act === 'holes');
  w.target.pos = { x: 600, y: 450 };
  for (let i = 0; i < 60 * 90; i++) {
    w.step(DT);
    w.target.pos = { x: 600, y: 450 }; w.target.vel = { x: 0, y: 0 };
    const { eye, mouth } = w.boss;
    if (!mouth.hole) continue;
    assert.notEqual(mouth.hole.pair, eye.next?.pair);
    if (eye.up > 0) assert.notEqual(mouth.hole.pair, eye.hole.pair);
  }
  assert.ok(w.asteroids.some(a => a.size === 'fragile'), 'it spits purple rocks');
});

test('a purple rock chokes it, by either end, and opens the eye to shots from the front', () => {
  for (const far of [false, true]) {
    const w = world();
    w.fight();
    w.mouthOpen();
    const { boss } = w;
    const at = far ? boss.mouth.hole.twin.pos : boss.mouth.hole.pos;
    w.asteroids.push(new Asteroid(at.x, at.y, 'fragile'));
    w.step(DT);
    assert.equal(w.asteroids.length, 0);
    assert.equal(boss.hp, 100 - 100 * QUEEN.choke.damage);
    assert.ok(boss.overlaps(bullet(boss.eye.hole.pos), bounds));
    assert.equal(boss.hit(1).blocked, false);
    w.step(QUEEN.choke.time + 1);
    boss.overlaps(bullet(boss.eye.hole.pos), bounds);
    assert.ok(boss.hit(1).blocked);
  }
});

test('the open mouth eats the ship from either end', () => {
  const w = world();
  w.fight();
  w.mouthOpen();
  const { boss } = w;
  assert.ok(boss.strikes({ pos: boss.mouth.hole.pos, radius: 10 }, bounds));
  assert.ok(boss.strikes({ pos: boss.mouth.hole.twin.pos, radius: 10 }, bounds));
  assert.equal(boss.strikes({ pos: boss.eye.hole.twin.pos, radius: 10 }, bounds), false);
});

test('only teeth kill: the ship bounces off both sides of the eye, and a choking mouth', () => {
  const w = world();
  w.fight();
  w.mouthOpen();
  const { boss, target } = w;
  boss.choked = Infinity;
  for (const h of [boss.eye.hole, boss.eye.hole.twin, boss.mouth.hole, boss.mouth.hole.twin]) {
    target.pos = { x: h.pos.x + 20, y: h.pos.y };
    target.vel = { x: -100, y: 0 };
    w.step(DT);
    assert.ok(target.vel.x > 0, 'thrown back');
    assert.equal(boss.overlaps(target, bounds) || boss.strikes(target, bounds), false);
  }
});

test('a hit from behind makes the eye wince; one from the front gets a tip, once', () => {
  const w = world();
  w.fight();
  const { boss } = w;
  w.bullets.push(bullet(boss.eye.hole.twin.pos));
  w.step(DT);
  assert.ok(boss.eye.wince > 0);
  w.events.length = 0;
  for (let i = 0; i < 2; i++) { boss.overlaps(bullet(boss.eye.hole.pos), bounds); boss.hit(1); w.step(DT); }
  const tips = w.events.filter(e => e.type === 'taunt');
  assert.equal(tips.length, 1);
  assert.match(tips[0].text, /BLUE|ORANGE/);
});

// Into the first phase, with a claw on its way for a ship 200 px from its hole.
function clawWorld() {
  const w = world();
  w.fight();
  w.boss.hit(35, { force: true });
  w.until(() => w.boss.claw.state === 'warn', 5);
  const { pos } = w.boss.claw.hole;
  w.target.pos = { x: pos.x, y: pos.y + (pos.y < 450 ? 200 : -200) };
  w.target.vel = { x: 0, y: 0 };
  return w;
}

test('the claw grabs the ship and drags it to the teeth', () => {
  const w = clawWorld();
  const { boss, target } = w;
  w.until(() => boss.claw.held, 4);
  const hole = boss.claw.hole;
  const far = Math.abs(target.pos.y - hole.pos.y);
  w.step(0.5);
  assert.ok(Math.abs(target.pos.y - hole.pos.y) < far - 30);
  assert.equal(boss.strikes(target, bounds), false);
  w.until(() => boss.strikes(target, bounds), 4);
});

test('shooting the arm makes it let go, and hurts her', () => {
  const w = clawWorld();
  const { boss, target } = w;
  w.until(() => boss.claw.held, 4);
  const hp = boss.hp;
  const mid = { x: target.pos.x, y: (target.pos.y + boss.claw.hole.pos.y) / 2 };
  for (let i = 0; i < QUEEN.claw.hp; i++) {
    assert.ok(boss.overlaps(bullet(mid), bounds));
    assert.equal(boss.hit(1).blocked, false);
  }
  assert.equal(boss.hp, hp - QUEEN.claw.hp);
  assert.equal(boss.claw.held, null);
  assert.ok(Math.hypot(target.vel.x, target.vel.y) > 100);
  w.until(() => !boss.claw.hole, 5);
  w.until(() => boss.mouth.state === 'open', 20); // then it's the mouth's turn
});

test('a ship caught close to the hole still gets minDrag seconds', () => {
  const w = clawWorld();
  const { boss, target } = w;
  target.pos.y = boss.claw.hole.pos.y + Math.sign(target.pos.y - boss.claw.hole.pos.y) * 80;
  w.until(() => boss.claw.held, 4);
  w.step(QUEEN.claw.minDrag - 0.1);
  assert.equal(boss.strikes(target, bounds), false);
  w.step(0.3);
  assert.ok(boss.strikes(target, bounds));
});

test('the claw leaves an invulnerable ship alone', () => {
  const w = clawWorld();
  w.shipSafe = true;
  w.until(() => w.boss.claw.state === 'back', 5);
  assert.equal(w.boss.claw.held, null);
});

test('the brood hatches from both ends, up to its cap', () => {
  const w = world();
  w.fight();
  const { boss } = w;
  boss.hit(65, { force: true });
  assert.equal(boss.phase, 2);
  w.drones = Array.from({ length: QUEEN.brood.cap - 3 }, () => ({ owner: boss, pos: { x: 600, y: 450 }, vel: { x: 0, y: 0 } }));
  w.until(() => w.events.some(e => e.type === 'spawnHostile'), 10);
  assert.equal(w.events.filter(e => e.type === 'spawnHostile').length, 3);
});

// Dragged through, with the ship out of the way and the first order still to come.
function leashWorld() {
  const w = world();
  w.fight();
  w.target.pos = { x: 60, y: 60 };
  w.boss.hit(1000, { force: true });
  w.until(() => w.boss.act === 'leash', 6);
  return w;
}

test('at 15% she comes through, however hard the last hit, and only the bolts can be hurt', () => {
  const w = leashWorld();
  const { boss } = w;
  assert.ok(Math.abs(boss.hp - 15) < 0.01);
  assert.equal(boss.holes.length, 0);
  assert.ok(boss.overlaps(bullet(boss.pos), bounds));
  assert.ok(boss.hit(5).blocked);
  boss.hitPart(boss.parts[0], QUEEN.leash.bolt.hp / 2);
  assert.ok(Math.abs(boss.hp - 15 * 5 / 6) < 0.01);
});

test('the ship bounces off her, unless her palm is a mouth', () => {
  const w = leashWorld();
  const { boss, target } = w;
  const nose = () => { target.pos = { x: boss.pos.x + 60, y: boss.pos.y }; target.vel = { x: -100, y: 0 }; };
  nose();
  w.step(DT);
  assert.ok(target.vel.x > 0);
  assert.equal(boss.strikes(target, bounds), false);
  boss.order = { name: 'feed', state: 'do', t: 5, n: 0, count: 4 };
  target.pos = { x: 60, y: 60 };
  w.step(1);
  nose();
  assert.ok(boss.strikes(target, bounds));
});

test('she obeys every order, each with a warning', () => {
  const w = leashWorld();
  const seen = new Set();
  for (let i = 0; i < 40 * 90; i++) {
    w.target.pos = { x: 60, y: 60 };
    w.step(DT);
    if (w.boss.order.state === 'do') seen.add(w.boss.order.name);
  }
  assert.deepEqual([...seen].sort(), ['burn', 'feed', 'hold', 'swarm']);
  assert.ok(w.shots.length > 0);
});

test('a broken bolt frees some of the brood, who go for the next one', () => {
  const w = leashWorld();
  const { boss } = w;
  boss.hitPart(boss.parts[0], 1000);
  assert.equal(boss.children.length, QUEEN.child.perBolt);
  const hp = boss.hp;
  w.step(6);
  assert.ok(boss.hp < hp);
});

test('freed, she stops everything, gives back what she took and leaves in peace', () => {
  const w = leashWorld();
  const { boss } = w;
  for (const kind of ['coins', 'coins', 'dilithium']) boss.swallow(kind);
  const drone = { owner: boss, pos: { x: 300, y: 300 }, vel: { x: 0, y: 0 } };
  const shot = { pos: { x: 100, y: 100 }, vel: { x: 0, y: 0 } };
  w.drones = [drone];
  w.enemyBullets = [shot];
  w.events.length = 0;
  for (const p of [...boss.parts]) boss.hitPart(p, 1000);
  assert.ok(boss.freed && !boss.vulnerable && !boss.dying);
  w.step(DT);
  assert.ok(shot.dead);
  assert.deepEqual(w.events.find(e => e.type === 'dismissHostiles' && e.hostiles.length).hostiles, [drone]);
  w.step(QUEEN.free.total);
  const { loot } = w.events.find(e => e.type === 'loot');
  assert.equal(loot.minCoins, 2);
  assert.equal(loot.maxDilithium, 1);
  assert.ok(boss.finished && boss.peaceful);
});
