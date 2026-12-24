// Unit tests for Admiral Maxim (src/entities/bosses/maxim.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Maxim } from '../../src/entities/bosses/maxim.js';
import { createBoss } from '../../src/entities/bosses/index.js';
import { Enemy } from '../../src/entities/enemy.js';
import { Stealth } from '../../src/entities/stealth.js';
import { Bomber } from '../../src/entities/bomber.js';
import { MAXIM } from '../../src/config.js';
import { wrap } from '../../src/utils/canvas.js';

const bounds = { width: 1200, height: 900 };
const LISTS = { enemy: ['enemies', Enemy], stealth: ['stealth', Stealth], bomber: ['bombers', Bomber] };

// A stand-in for the game: escorts land where they're called, bullets and missiles fly
// straight, and whatever is dead is removed. The flagship sits at (600, 450), bow right.
function world({ hp = 110, ship = { x: 600, y: 750 } } = {}) {
  const boss = new Maxim(600, 450, { name: 'maxim', title: 'Maxim', hp, size: 210 });
  boss.warpTimer = 0;
  boss.angle = 0;
  boss._steer = () => {}; // parked
  const w = { boss, events: [], enemies: [], stealth: [], bombers: [], missiles: [], enemyBullets: [], bullets: [],
    target: { pos: { ...ship }, vel: { x: 0, y: 0 }, radius: 10 } };
  w.fleet = () => [...w.enemies, ...w.stealth, ...w.bombers];
  w.drain = () => {
    for (const ev of boss.takeEvents()) {
      w.events.push(ev);
      if (ev.type === 'warpHostile') {
        const [list, Cls] = LISTS[ev.kind];
        const h = new Cls(ev.at.x, ev.at.y, ev.entry);
        h.owner = ev.entry.owner;
        w[list].push(h);
      } else if (ev.type === 'fireMissile') w.missiles.push(ev.missile);
      else if (ev.type === 'dismissHostiles') {
        for (const k of ['enemies', 'stealth', 'bombers']) w[k] = w[k].filter(h => !ev.hostiles.includes(h));
      }
    }
  };
  w.step = (seconds, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) {
      boss.update(dt, bounds, w);
      w.enemyBullets.push(...boss.takeShots());
      w.drain();
      for (const o of [...w.enemyBullets, ...w.missiles]) {
        o.pos.x += o.vel.x * dt; o.pos.y += o.vel.y * dt; o.age += dt;
        wrap(o.pos, bounds);
        if (o.age > (o.maxAge ?? 4)) o.dead = true;
      }
      for (const k of ['enemyBullets', 'missiles', 'bullets']) w[k] = w[k].filter(o => !o.dead);
      for (const k of ['enemies', 'stealth', 'bombers']) w[k] = w[k].filter(h => h.hp > 0);
    }
  };
  w.until = (cond, max = 30) => { for (let t = 0; t < max && !cond(); t += 1 / 60) w.step(1 / 60); assert.ok(cond(), 'timed out'); };
  // Past the speech, with `n` escorts and nothing in the wings.
  w.battle = (n = 6) => {
    boss.reserves = Array(n).fill('enemy');
    boss._opened = true;
    for (let i = 0; i < n; i++) boss._callEscort();
    w.drain();
    boss._setMode('fleet');
    boss._orderT = Infinity;
    w.step(1.7);
  };
  w.taunts = () => w.events.filter(e => e.type === 'taunt').map(e => e.text);
  return w;
}

test('createBoss builds Maxim', () => {
  assert.ok(createBoss('maxim', 0, 0, { hp: 110 }) instanceof Maxim);
});

test('Maxim: nobody fires during the speech, and the fleet gathers', () => {
  const w = world();
  w.step(12);
  assert.equal(w.boss.mode, 'speech');
  assert.equal(w.enemyBullets.length + w.missiles.length, 0);
  assert.ok(w.fleet().length > MAXIM.fleet.first);
  assert.ok(w.taunts().includes(w.boss.lines.speech[0]));
});

test('Maxim: he gets to the end of the speech if you let him', () => {
  const w = world();
  w.until(() => w.boss.mode === 'fleet', 60);
  assert.ok(w.taunts().includes(w.boss.lines.speechOver));
});

test('Maxim: hitting him or an escort cuts the speech off', () => {
  const a = world();
  a.step(3);
  a.boss.hit(1, { at: a.boss.pos });
  assert.equal(a.boss.mode, 'scramble');
  const b = world();
  b.step(3);
  b.enemies[0].hp -= 1;
  b.step(0.1);
  assert.equal(b.boss.mode, 'scramble');
  b.step(MAXIM.scramble + 0.1);
  assert.equal(b.boss.mode, 'fleet');
});

test('Maxim: the player barely scratches him, his own fleet does full damage', () => {
  const w = world();
  w.battle(1);
  assert.equal(w.boss.hit(1).blocked, true);
  assert.ok(Math.abs(w.boss.hp - (110 - MAXIM.playerDamage)) < 1e-9);
  const before = w.boss.hp;
  const shot = (clear) => ({ pos: { x: 600, y: 450 }, vel: { x: 0, y: 0 }, radius: 3, age: 0, fleet: { boss: w.boss, by: null, forged: false, clear } });
  w.enemyBullets.push(shot(false)); // started over the hull
  w.step(1 / 60);
  assert.equal(w.boss.hp, before);
  w.enemyBullets = [shot(true)];
  w.step(1 / 60);
  assert.equal(w.boss.hp, before - MAXIM.friendly.bullet);
});

test('Maxim: a broadside with him behind the ship hits him', () => {
  const w = world({ ship: { x: 600, y: 600 } });
  w.battle(6);
  w.boss._give('broadside');
  w.boss.order.dir = Math.PI / 2; // the line forms below the ship; the hull is above it
  w.until(() => w.boss.order === null);
  w.step(3);
  assert.ok(110 - w.boss.hp >= 6 * MAXIM.friendly.bullet, `only lost ${110 - w.boss.hp}`);
});

test('Maxim: a broadside leaves a gap', () => {
  const w = world();
  w.battle(6);
  w.boss._give('broadside');
  w.boss.order.dir = 0;
  w.until(() => w.boss.order.step === 'go');
  assert.ok(w.enemies.every(h => h.post));
  const ys = w.enemies.map(h => h.post.y).sort((a, b) => a - b);
  const gaps = ys.slice(1).map((y, i) => y - ys[i]);
  assert.ok(Math.max(...gaps) > 1.9 * MAXIM.orders.broadside.spacing);
});

test('Maxim: a pincer shoots itself', () => {
  const w = world({ ship: { x: 600, y: 750 } });
  w.battle(6);
  const hp = w.enemies.reduce((s, h) => s + h.hp, 0);
  w.boss._give('pincer');
  w.boss.order.dir = 0; // ranks left and right of the ship, clear of the hull
  w.until(() => w.boss.order === null);
  w.step(2);
  assert.ok(w.enemies.reduce((s, h) => s + h.hp, 0) < hp);
});

test('Maxim: a rammer that hits him is destroyed and hurts him', () => {
  const w = world({ ship: { x: 600, y: 600 } });
  w.battle(3);
  w.boss._give('ram');
  w.boss.order.dir = Math.PI / 2;
  w.until(() => w.boss.order === null);
  assert.ok(110 - w.boss.hp >= MAXIM.friendly.ram);
  assert.ok(w.enemies.length < 3);
});

test('Maxim: a missile led back into the hull hurts him', () => {
  const w = world();
  w.battle(1);
  w.missiles.push({ pos: { x: 600, y: 620 }, vel: { x: 0, y: -200 }, radius: 3, age: 0, fleet: { boss: w.boss, by: null, clear: false } });
  w.step(1);
  assert.equal(110 - w.boss.hp, MAXIM.friendly.missile);
});

test('Maxim: enough friendly fire breaches the hull, and then the player hurts him', () => {
  const w = world();
  w.battle(2);
  w.boss._hitByOwn(MAXIM.breach.at - 1, w.boss.pos);
  assert.equal(w.boss.breachT, 0);
  w.boss._hitByOwn(1, w.boss.pos);
  const before = w.boss.hp;
  assert.equal(w.boss.hit(1).blocked, false);
  assert.equal(before - w.boss.hp, MAXIM.breach.damage);
  w.boss._orderT = 0;
  w.step(1);
  assert.equal(w.boss.order, null, 'no orders during a breach');
  w.step(MAXIM.breach.time);
  assert.equal(w.boss.hit(1).blocked, true);
});

test('Maxim: the line stays parked while its aim follows the ship, until it locks', () => {
  const w = world();
  w.battle(6);
  w.boss._give('broadside');
  w.until(() => w.boss.order.step === 'go');
  const h = w.enemies[0], post = { ...h.post }, aim = h.aim;
  w.target.pos.x += 150;
  w.step(0.1);
  assert.deepEqual(h.post, post);
  assert.notEqual(h.aim, aim);
  w.until(() => w.boss.order.locked);
  const locked = h.aim;
  w.target.pos.x -= 150;
  w.step(0.2);
  assert.equal(h.aim, locked);
});

test('Maxim: shooting down the whole fleet leaves his armour up', () => {
  const w = world();
  w.battle(1);
  w.boss._lastStand();
  assert.equal(w.boss.hit(1).blocked, true);
  assert.ok(Math.abs(110 - w.boss.hp - MAXIM.armouredDamage) < 1e-9);
});

test("Maxim: Vex's beacons keep coming, and each turns the fleet on him for a while", () => {
  const w = world();
  w.battle(6);
  w.boss.hp = w.boss.maxHp = 1000;
  for (let n = 0; n < 3; n++) {
    w.target.pos = { x: 600, y: 750 };
    w.until(() => w.boss.code !== null);
    w.target.pos = { ...w.boss.code.pos };
    w.step(1 / 60);
    assert.equal(w.boss.order.kind, 'forged');
    const before = w.boss.hp;
    w.until(() => w.boss.order === null, 6);
    w.step(1);
    assert.ok(before - w.boss.hp >= 6, `only lost ${before - w.boss.hp}`);
    w.boss._orderT = Infinity;
  }
  assert.ok(w.taunts().includes(w.boss.lines.vex));
});

test('Maxim: no beacons during the speech, and a missed one is replaced', () => {
  const w = world();
  w.step(20);
  assert.equal(w.boss.code, null);
  w.battle(6);
  w.until(() => w.boss.code !== null);
  const first = w.boss.code;
  w.target.pos = { x: 600, y: 450 }; // out of its way, over the hull
  w.until(() => w.boss.code !== null && w.boss.code !== first);
});

test('Maxim: the hull pushes a beacon along instead of covering it', () => {
  const w = world();
  w.battle(6);
  w.boss.code = { pos: { x: 640, y: 500 }, t: 0 };
  w.step(3);
  assert.ok(!w.boss.overlaps({ pos: w.boss.code.pos, radius: MAXIM.codes.clearHull - 5 }, bounds));
});

test('Maxim: at half health he calls in the last of his ships', () => {
  const w = world();
  w.battle(2);
  w.boss.hit(56, { force: true });
  assert.ok(w.boss._incoming.length > 0);
});

test('Maxim: at a quarter the fleet deserts and he fights alone', () => {
  const w = world();
  w.battle(6);
  w.boss.hit(85, { force: true });
  w.step(1 / 60);
  assert.equal(w.boss.mode, 'alone');
  assert.equal(w.fleet().length, 0);
  assert.equal(w.boss.commanding, false);
  w.step(8);
  assert.ok(w.events.some(e => e.type === 'fireMissile'));
});

test('Maxim: his reserves run out: he calls in the last of his ships early, and then he fights alone', () => {
  const w = world();
  w.battle(1);
  w.boss._orderT = 0;
  w.enemies = [];
  w.step(0.1);
  assert.ok(w.boss._incoming.length > 0, 'he calls in the last of his ships');
  w.until(() => { w.enemies = []; w.stealth = []; return w.boss.mode === 'alone'; }, 20);
  assert.equal(w.boss.hp, 110);
});

test("Maxim: at a tenth, Vex's last beacon brings the fleet back to finish him", () => {
  const w = world();
  w.battle(6);
  w.boss.hit(85, { force: true });
  w.step(1);
  w.boss.hit(15, { force: true });
  assert.equal(w.boss.finale, true);
  w.until(() => w.boss.code !== null);
  w.target.pos = { ...w.boss.code.pos };
  w.step(1 / 60);
  assert.equal(w.boss.mode, 'mutiny');
  assert.equal(w.boss.commanding, true);
  w.until(() => w.boss.dying, 12);
  w.step(0.1);
  assert.equal(w.fleet().length, 0);
});

test('Maxim: orders wait for the half-bar and volleys land on the beat', () => {
  const w = world();
  w.battle(6);
  let t = 0.13;
  w.music = () => ({ time: t });
  const tick = () => { w.step(1 / 60); t += 1 / 60; };
  const off = (every) => Math.min(t % every, every - (t % every));
  w.boss._orderT = 0;
  while (!w.boss.order && t < 5) tick();
  assert.ok(off(MAXIM.march.beat * MAXIM.march.orderBeats) < 0.04, `order at ${t}`);
  while (w.boss.order.volley === 0 && t < 15) tick();
  assert.equal(w.boss.order.volley, 1);
  assert.ok(off(MAXIM.march.beat) < 0.05, `volley at ${t}`);
});

test('Maxim: a stalled music clock doesn\'t stop him giving orders', () => {
  const w = world();
  w.battle(6);
  w.music = () => ({ time: 3.3 });
  w.boss._orderT = 0;
  w.until(() => w.boss.order !== null, 1.5);
});

test('Maxim: the march follows the fight', () => {
  const w = world();
  assert.equal(w.boss.music, 'bossMaxim');
  w.battle(6);
  assert.equal(w.boss.music, 'bossMaximMarch');
  w.boss._give('forged');
  assert.equal(w.boss.music, 'bossMaximVex');
  w.until(() => w.boss.order === null);
  assert.equal(w.boss.music, 'bossMaximMarch');
  w.boss.hit(85, { force: true });
  assert.equal(w.boss.music, 'bossMaximAlone');
  w.boss._startMutiny();
  assert.equal(w.boss.music, 'bossMaximMutiny');
});

test("Maxim: his debris hits the pod; shooting it first pays out", () => {
  for (const shoot of [false, true]) {
    const w = world();
    w.battle(2);
    w.boss.hit(110, { force: true });
    assert.equal(w.boss.dying, true);
    w.until(() => w.boss.pod !== null);
    assert.equal(w.fleet().length, 0);
    if (shoot) w.bullets.push({ pos: { ...w.boss.pod.pos }, vel: { x: 0, y: 0 }, radius: 2, dead: false });
    w.until(() => w.boss.pod.done, 4);
    assert.equal(w.events.some(e => e.type === 'loot'), shoot);
    w.until(() => w.boss.finished, 5);
  }
});
