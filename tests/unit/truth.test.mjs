// Unit tests for the Truth Engine (src/entities/bosses/truth.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TruthEngine } from '../../src/entities/bosses/truth.js';
import { TRUTH, TRUTH_FINALE as F } from '../../src/config.js';

const bounds = { width: 1200, height: 900 };

function world(spawn = {}) {
  const boss = new TruthEngine(600, 300, { name: 'truth', hp: 72, size: 75, spawn });
  boss.warpTimer = 0;
  const ship = { pos: { x: 200, y: 700 }, vel: { x: 0, y: 0 }, angle: 0, drawScale: 1, thrusting: false };
  const w = { boss, ship, target: ship, events: [], bullets: [], controls: {}, firing: false, fired: false };
  w.step = (seconds, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) {
      boss.update(dt, bounds, { target: w.target, controls: w.controls, firing: w.firing, fired: w.fired, bullets: w.bullets, enemyBullets: [] });
      w.events.push(...boss.takeEvents());
      boss.takeShots();
    }
  };
  w.until = (state) => {
    for (let i = 0; i < 9000 && boss.state !== state; i++) w.step(1 / 60);
    assert.equal(boss.state, state);
  };
  // Crush ships until reality breaks, then wait for the free-for-all.
  w.breakOut = () => {
    const warp = boss.warp;
    w.until(warp);
    while (boss.state === warp) { if (warp !== 'rock' || boss.thief) boss.hit(1, { force: true }); w.step(1 / 60); }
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

function hole() {
  const w = world({ warps: ['hole'] });
  w.until('hole');
  w.boss._rocks = [];
  w.boss._aimT = Infinity;
  w.boss._nextRock = Infinity;
  w.boss.hole.grace = 0;
  w.rock = (x, y) => {
    w.boss._addRock(bounds);
    const r = w.boss._rocks.at(-1);
    Object.assign(r, { pos: { x, y }, vel: { x: 0, y: 0 }, age: 1 });
    return r;
  };
  return w;
}

test('Truth Engine: a rock pulled through it cracks reality, and three break it', () => {
  const w = hole(), { boss } = w;
  for (let n = 1; n <= TRUTH.hole.cracks; n++) {
    boss.hole.pos = { x: boss.pos.x - 300, y: boss.pos.y }; boss.hole.vel = { x: 0, y: 0 };
    w.rock(boss.pos.x + 180, boss.pos.y);
    w.firing = true;
    for (let i = 0; i < 300 && boss._crushed < n; i++) w.step(1 / 60);
    assert.equal(boss._crushed, n);
    if (n === 1) assert.equal(boss.hole.fed, 0);
    boss._rocks = [];
    if (n < TRUTH.hole.cracks) w.step(TRUTH.hole.stun);
  }
  assert.equal(boss.state, 'shatter');
  w.until('open');
  assert.equal(w.ship.drawScale, 1);
});

test('Truth Engine: a black hole that swallows too much costs a life; it empties by itself', () => {
  const w = hole(), { boss } = w;
  const lost = () => w.events.filter(e => e.type === 'loseLife').length;
  w.rock(boss.hole.pos.x, boss.hole.pos.y);
  w.step(1 / 60);
  assert.ok(boss.hole.fed > 0.9);
  w.step(1.1 / TRUTH.hole.drain);
  assert.equal(boss.hole.fed, 0);
  for (let i = 0; i <= TRUTH.hole.limit; i++) w.rock(boss.hole.pos.x, boss.hole.pos.y);
  w.step(1 / 60);
  assert.equal(lost(), 1);
  boss._rocks = [];
  w.step(TRUTH.hole.reformTime + 0.1);
  assert.ok(boss.hole.dead <= 0 && boss.hole.fed === 0);
});

test('Truth Engine: beaten, it only pretends; then the player is it, against their own flights', () => {
  const w = world(), { boss } = w;
  for (let n = 1; n < TRUTH.rounds; n++) { w.breakOut(); w.step(3); w.until('rip'); }
  w.breakOut();
  w.fired = true; w.step(1); w.fired = false;
  boss.hit(1000);
  assert.equal(boss.state, 'fake');
  assert.equal(boss.dying, false);
  w.until('boss');
  assert.equal(boss.selves.length, TRUTH.rounds);
  assert.equal(boss.title, TRUTH.boss.title);
  assert.equal(w.ship.drawScale, 0);
  assert.equal(boss.hit(5).blocked, true);
  const [s] = boss.selves;
  w.step(1);
  assert.deepEqual([s.pos.x, s.pos.y], [w.ship.pos.x === boss.pos.x ? s.rec[0].x : NaN, s.rec[0].y], 'along the flight as it was flown');
});

test("Truth Engine: you're the boss: an empty bar costs a life, and the last self gone leaves you alone", () => {
  const w = world({ start: 'boss' }), { boss } = w, B = TRUTH.boss;
  w.until('boss');
  assert.equal(boss.selves.length, B.minSelves);
  w.step(B.grace + 0.1);
  boss.hp = 1;
  boss._shots2.push({ pos: { ...boss.pos }, vel: { x: 0, y: 0 }, radius: 2, age: 0 });
  w.step(1 / 60);
  assert.equal(w.events.filter(e => e.type === 'loseLife').length, 1);
  w.step(B.downTime + 0.1);
  assert.equal(boss.hp, boss.maxHp);
  for (let i = 0; i < B.minSelves * B.selfLives; i++) { assert.equal(boss.state, 'boss'); boss.hit(1, { force: true }); w.step(1 / 60); }
  assert.equal(boss.state, 'alone');
  w.step(B.returnTime + 0.1);
  assert.equal(w.ship.drawScale, 1);
  assert.equal(boss.gripping, false);
  w.until('reform');
});

// The finale, with a stand-in for the player's bullets.
function finale() {
  const w = world({ start: 'finale' });
  w.ship.angle = -Math.PI / 2;
  w.shoot = (at, vel = { x: 0, y: -520 }) => {
    const b = { pos: { ...at }, vel, radius: 2, dead: false, damage: 1, distanceTraveled: 0 };
    w.bullets.push(b);
    return b;
  };
  return w;
}

test('Truth Engine finale: every boss comes back, and one killed too soon comes back again', () => {
  const w = finale(), { boss } = w;
  w.until('alone');
  boss._gone = 4; // lost in the fight
  w.step(F.regrow.at + F.regrow.burst + F.regrow.hang / 2);
  assert.ok(boss._adrift(0) > 1, 'it comes apart');
  w.until('reform');
  assert.ok(Math.abs(boss.radius - 75 * F.regrow.size) < 1e-6, 'and is bigger once it has reformed');
  assert.equal(boss._pieces, 16);
  assert.equal(boss.sparesShip, true);
  assert.equal(boss.gripping, false);
  const [first, second] = boss.foes;
  w.step(second.at + F.foes.formTime / 2);
  assert.deepEqual([first.state, first.ready, second.state], ['live', true, 'form'], 'one attacks while the next forms');
  assert.equal(boss.music, second.music);
  // The Queen is last. Told to attack, she turns to the Engine instead, and the others wait.
  w.until('battle');
  assert.equal(boss._moves.length, 0);
  const { eye } = boss._queen.body, q = boss._queen;
  assert.ok(Math.cos(eye.look - Math.atan2(boss.pos.y - q.y, boss.pos.x - q.x)) > 0.99);
  assert.equal(w.events.filter(e => e.type === 'taunt' && e.text === F.lines.attack).length, 1);
  w.step(3);
  assert.deepEqual(boss.foes.map(f => f.state), F.foes.list.map(() => 'live'));
  for (const f of boss.foes) assert.ok(Math.abs(Math.cos(f.angle - Math.atan2(w.ship.pos.y - f.pos.y, w.ship.pos.x - f.pos.x)) - 1) < 0.1, `${f.kind} faces the ship`);
  const [f] = boss.foes;
  f.hp = 1;
  const b = w.shoot(f.pos);
  w.step(1 / 60);
  assert.ok(b.dead);
  assert.equal(f.state, 'form');
  w.step(F.foes.formTime + 1);
  assert.equal(f.state, 'live');
});

test('Truth Engine finale: the captains win with no help, the Architect last, and the shell comes off', () => {
  const w = finale(), { boss } = w;
  w.until('battle');
  assert.ok(w.events.filter(e => e.type === 'music').length >= F.foes.list.length + 2, 'a theme for each of them');
  w.step(F.fleet.originalAt + 0.1);
  assert.deepEqual(boss.fleet.map(s => s.style), ['original'], 'he is first');
  assert.ok(boss._claw.held);
  assert.equal(boss._mull.m.state, 'hunt', 'the Mulligan brought him back');
  for (let i = 0; i < 150 * 60 && boss.state === 'battle'; i++) {
    w.step(1 / 60);
    const a = boss.foes.find(f => f.kind === 'architect');
    if (a?.state === 'gone') assert.ok(boss.foes.every(f => f.state === 'gone'));
  }
  assert.equal(boss.state, 'heart');
  assert.equal(boss.fleet.length, 3 + F.fleet.waves.reduce((n, v) => n + v.count, 0));
  assert.equal(boss._torn.length, boss._pieces);
  assert.equal(boss._mull.m.state, 'spent');
  w.until('plead');
  const q = boss._queen, e = q.body.eye;
  assert.equal(boss._claw, null);
  w.step(3);
  assert.ok(e.up === 1 && Math.cos(e.look - Math.atan2(boss.pos.y - q.y, boss.pos.x - q.x)) > 0.99, 'the Queen watches it');
  assert.ok(boss.hp > 0);
  assert.equal(w.events.filter(e => e.type === 'loseLife').length, 0);
});

test('Truth Engine finale: the last shot is a fresh one, and the recording ends it', () => {
  const w = finale(), { boss } = w;
  w.until('battle');
  w.step(F.fleet.fallAt + 6);
  while (boss.state === 'battle') { boss.hit(1, { force: true }); w.step(1 / 30); }
  w.firing = true;
  w.until('plead');
  w.step(F.plead.armAt + 2);
  assert.equal(boss.holdsFire, true);
  w.shoot(boss.pos);
  w.step(1 / 60);
  assert.equal(boss.state, 'plead', 'a held trigger does not count');
  w.firing = false;
  w.step(1 / 60);
  assert.equal(boss.holdsFire, false);
  const shot = w.shoot({ x: boss.pos.x, y: boss.pos.y + 200 });
  w.step(1 / 60);
  assert.ok(boss.timeFlow(1 / 60, {}, w.ship) <= F.plead.slow);
  const { length } = boss._cut;
  w.shoot({ x: boss.pos.x, y: boss.pos.y + 400 });
  w.step(1 / 60);
  assert.ok(boss._cut.length >= length, 'a second shot does not start its line again');
  shot.pos.y = boss.pos.y;
  w.step(1 / 60);
  assert.equal(boss.state, 'boom');
  w.until('wreck');
  w.step(3);
  assert.equal(boss.state, 'wreck', 'it waits to be picked up');
  w.ship.pos = { ...boss.pos };
  w.step(1);
  assert.equal(boss.state, 'replay');
  w.step(F.recording.endAt);
  assert.ok(boss.finished && boss.peaceful);
  assert.equal(w.events.filter(e => e.type === 'loot').length, 1);
});

test('Truth Engine: its entrance breaks every rock, and not the ship', () => {
  const boss = new TruthEngine(600, 300, { name: 'truth', hp: 72, size: 75, spawn: {} });
  boss.warpTimer = 0;
  const ship = { pos: { x: 200, y: 700 }, vel: { x: 0, y: 0 }, angle: 0 };
  let asteroids = [[620, 460], [10, 10], [1190, 890]].map(([x, y]) => ({ pos: { x, y }, radius: 30 }));
  const seen = [];
  for (let i = 0; i < 1200 && boss.state === 'arrive'; i++) {
    boss.update(1 / 60, bounds, { target: ship, asteroids, controls: {}, bullets: [], enemyBullets: [] });
    for (const ev of boss.takeEvents()) {
      if (ev.type === 'crumbleAsteroids') asteroids = asteroids.filter(a => !ev.rocks.includes(a));
      seen.push(ev.type);
    }
  }
  assert.equal(asteroids.length, 0);
  assert.deepEqual(ship.vel, { x: 0, y: 0 });
  assert.ok(!seen.includes('loseLife'));
});

test('Truth Engine: the whole fight, with every rock lost once, still reaches the finale', () => {
  const w = world(), { boss } = w;
  w.until('rock');
  while (boss.pieces.length) boss._split(boss.pieces[0], { vel: { x: 1, y: 0 } });
  w.step(TRUTH.rock.reformTime + 0.1);
  for (let n = 1; n < TRUTH.rounds; n++) { w.breakOut(); w.step(3); w.until('rip'); }
  w.breakOut();
  boss.hit(1000);
  w.until('boss');
  while (boss.state === 'boss') { boss.hit(1, { force: true }); w.step(1 / 60); }
  w.until('reform');
  // A field with a method's name hides the method, and each state is run by the method named after it.
  const methods = new Set();
  for (let p = Object.getPrototypeOf(boss); p !== Object.prototype; p = Object.getPrototypeOf(p)) Object.getOwnPropertyNames(p).forEach(k => methods.add(k));
  assert.deepEqual(Object.keys(boss).filter(k => methods.has(k)), []);
  w.until('battle');
});
