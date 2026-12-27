// Unit tests for the Original (src/entities/bosses/original.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBoss } from '../../src/entities/bosses/index.js';
import { Asteroid } from '../../src/entities/asteroid.js';
import { ORIGINAL, BOSS } from '../../src/config.js';

// A stand-in for the game, with the ship at 900, 300 and him in the mirror.
function world() {
  const boss = createBoss('original', 100, 100, { title: 'The Original', hp: 80, size: 14 });
  const ship = { pos: { x: 900, y: 300 }, vel: { x: 100, y: 0 }, angle: 0.4, radius: 10, thrusting: false };
  const w = { boss, ship, events: [], shots: [], bounds: { width: 1200, height: 900 },
    ctx: { target: ship, doppels: [], asteroids: [], bullets: [], enemyBullets: [], shipSafe: false, fired: false } };
  w.step = (seconds, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) {
      boss.update(dt, w.bounds, w.ctx);
      w.shots.push(...boss.takeShots());
      w.events.push(...boss.takeEvents());
    }
  };
  w.crash = (size = 'large') => {
    w.ctx.asteroids = [new Asteroid(boss.pos.x, boss.pos.y, size)];
    w.step(1 / 60);
    w.ctx.asteroids = [];
  };
  w.step(BOSS.warpInDuration + ORIGINAL.mirror.resyncTime + ORIGINAL.mirror.grace + 0.2);
  return w;
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`);

test('Original: he sits where the ship is, reflected through the printer', () => {
  const w = world();
  assert.equal(w.boss.state, 'mirror');
  near(w.boss.pos.x, 300);
  near(w.boss.pos.y, 600);
  near(w.boss.angle, 0.4 + Math.PI);
  w.ship.pos = { x: 100, y: 850 };
  w.step(1 / 60);
  near(w.boss.pos.x, 1100);
  near(w.boss.pos.y, 50);
});

test('Original: he fires when the ship fires, and never when dazed', () => {
  const w = world();
  w.ctx.fired = true;
  w.step(1 / 60);
  assert.equal(w.shots.filter(s => s.mirrored).length, 1);
  w.crash();
  w.shots.length = 0;
  w.step(1);
  assert.equal(w.shots.filter(s => s.mirrored).length, 0);
});

test('Original: a rock hurts him, breaks and knocks him out of the mirror for a while', () => {
  const w = world();
  w.crash('large');
  assert.equal(w.boss.state, 'dazed');
  assert.equal(w.boss.hp, 80 - 80 * ORIGINAL.daze.rockDamage.large);
  assert.equal(w.events.filter(e => e.type === 'breakAsteroid').length, 1);
  w.step(ORIGINAL.daze.time - 0.2);
  assert.equal(w.boss.state, 'dazed');
  w.step(ORIGINAL.mirror.resyncTime + 0.5);
  assert.equal(w.boss.state, 'mirror');
});

test('Original: meeting shots wipe each other out, and shots stop at the printer', () => {
  const w = world();
  const shot = (x, y, extra) => ({ pos: { x, y }, radius: 2, dead: false, ...extra });
  const [a, b, c, bite] = [shot(200, 200), shot(206, 200, { mirrored: true }), shot(600, 450), shot(600, 450, { bite: true })];
  w.ctx.bullets = [a, c, bite];
  w.ctx.enemyBullets = [b];
  w.step(1 / 60);
  assert.deepEqual([a.dead, b.dead, c.dead, bite.dead], [true, true, true, false]);
});

test('Original: he cannot be shot in the mirror while the player is invulnerable', () => {
  const w = world();
  w.ctx.shipSafe = true;
  w.step(1 / 60);
  assert.equal(w.boss.hit(1).blocked, true);
  w.crash();
  assert.equal(w.boss.hit(1).blocked, false);
});

test('Original: he waits while the ship is gone, then glides back', () => {
  const w = world();
  w.ctx.target = null;
  const at = { ...w.boss.pos };
  w.step(1);
  assert.deepEqual(w.boss.pos, at);
  w.ship.pos = { x: 700, y: 800 };
  w.ctx.target = w.ship;
  w.step(ORIGINAL.mirror.resyncTime + 0.1);
  near(w.boss.pos.x, 500);
  near(w.boss.pos.y, 100);
});

test('Original: the printer fires volleys at the ship, more often at one that sits still', () => {
  const volleys = (vx) => {
    const w = world();
    w.ship.vel = { x: vx, y: 0 };
    w.step(20);
    const shots = w.shots.filter(s => s.fromPrinter);
    assert.equal(shots.length % ORIGINAL.gun.shots[0], 0);
    return shots.length / ORIGINAL.gun.shots[0];
  };
  assert.ok(volleys(100) >= 4);
  assert.ok(volleys(0) > volleys(100));
});

test('Original: out of hp he is shielded, reeled in and healed while it prints copies', () => {
  const w = world();
  const H = ORIGINAL.heal;
  w.boss.hit(999, { force: true });
  assert.deepEqual([w.boss.healing, w.boss.dying], [true, false]);
  w.shots.length = 0;
  w.step(H.reelTime + H.time / 2);
  assert.equal(w.boss.hit(999, { force: true }).blocked, true);
  assert.ok(Math.abs(w.boss.hp - 40) < 2);
  near(Math.hypot(w.boss.pos.x - 600, w.boss.pos.y - 450), H.dist);
  assert.equal(w.shots.length, 0);
  w.step(H.time / 2 + 0.1);
  assert.equal(w.events.filter(e => e.type === 'spawnHostile' && e.kind === 'doppel').length, ORIGINAL.clones.count);
  assert.equal(w.boss.healing, false);
  near(w.boss.hp, 80);
});

test('Original: a copy is scanned off him, sent down the cable and printed', () => {
  const w = world();
  const C = ORIGINAL.clones;
  w.boss.hit(999, { force: true });
  const stage = () => Object.entries(w.boss.copyStage ?? {}).find(([, v]) => v !== null)?.[0];
  w.step(ORIGINAL.heal.reelTime + C.first + C.scan / 2);
  assert.equal(stage(), 'scan');
  w.step((C.scan + C.travel) / 2);
  assert.equal(stage(), 'travel');
  w.step((C.travel + C.print) / 2);
  assert.equal(stage(), 'print');
  assert.equal(w.events.filter(e => e.type === 'spawnHostile').length, 0);
  w.step(C.print / 2 + 0.05);
  assert.equal(w.events.filter(e => e.type === 'spawnHostile').length, 1);
});

test('Original: smashed, he loses the tether, and drones come while it reconnects', () => {
  const w = world();
  const D = ORIGINAL.daze, T = ORIGINAL.tether;
  w.crash();
  w.shots.length = 0;
  w.step(D.time - T.reconnect - 0.2);
  assert.equal(w.boss._reach, 0);
  assert.equal(w.events.filter(e => e.type === 'spawnHostile' && e.kind === 'drone').length, ORIGINAL.drones.count);
  assert.equal(w.shots.length, 0);
  w.step(T.reconnect / 2);
  assert.ok(w.boss._reach > 0.3 && w.boss._reach < 0.8);
  w.step(T.reconnect / 2 + 0.3);
  assert.equal(w.boss._reach, 1);
  assert.equal(w.boss.state, 'resync');
});

test('Original: a rock is thrown out with each drone, unless there are plenty', () => {
  const thrown = (about) => {
    const w = world();
    w.crash();
    w.events.length = 0;
    w.ctx.asteroids = Array.from({ length: about }, () => Object.assign(new Asteroid(0, 0, 'medium'), { vel: { x: 0, y: 0 } }));
    w.step(3);
    return w.events.filter(e => e.type === 'spawnAsteroid' && e.rock.pos.x === 600 && e.rock.pos.y === 450);
  };
  const rocks = thrown(4);
  assert.equal(rocks.length, ORIGINAL.drones.count);
  for (const { rock } of rocks) near(Math.hypot(rock.vel.x, rock.vel.y), ORIGINAL.drones.rock.speed);
  assert.equal(thrown(ORIGINAL.drones.rock.maxRocks).length, 0);
});

test('Original: finished off while adrift, he is snatched back to be healed', () => {
  const w = world();
  w.crash();
  w.step(2);
  w.boss.hit(999);
  assert.equal(w.boss.healing, true);
  w.step(ORIGINAL.tether.snatch + 0.05);
  assert.equal(w.boss._reach, 1);
});

test('Original: the ship bounces off the printer and off him at the edge', () => {
  const w = world();
  w.ship.pos = { x: 640, y: 450 };
  w.ship.vel = { x: -200, y: 0 };
  w.step(1 / 60);
  near(w.ship.vel.x, ORIGINAL.printer.bounce);
  w.ship.pos = { x: 1195, y: 450 };
  w.ship.vel = { x: 200, y: 0 };
  w.step(1 / 60);
  near(w.ship.vel.x, -ORIGINAL.mirror.shove);
});

// Into the turn: both heals done, the tether torn out.
function turning() {
  const w = world();
  for (const _ of ORIGINAL.heal.to) {
    w.boss.hit(999, { force: true });
    w.step(ORIGINAL.heal.reelTime + ORIGINAL.heal.time + 0.1);
  }
  assert.equal(w.boss.state, 'turn');
  w.step(ORIGINAL.turn.tear);
  w.events.length = 0;
  return w;
}
// ... and to the end of it, with the printer gone and him talking.
function quiet() {
  const w = turning();
  for (let i = 0; i < ORIGINAL.turn.rams; i++) w.boss.barTarget.hit();
  w.step(ORIGINAL.ending.smash + 0.1);
  assert.equal(w.boss.state, 'adrift');
  return w;
}
const said = (w, text) => w.events.some(e => e.type === 'taunt' && e.text === text);

test('Original: after the last heal he rams the printer to pieces, shielded all the way', () => {
  const w = turning();
  assert.equal(w.boss.barTarget.title, BOSS.roster.original.printerPrefix);
  let seconds = 0;
  while (w.boss.state === 'turn' && seconds < 40) {
    w.step(0.5);
    seconds += 0.5;
    assert.equal(w.boss.hit(99, { force: true }).blocked, true);
  }
  assert.equal(w.boss.state, 'smash');
  assert.ok(seconds > 8 && seconds < 20, `${seconds} s`);
  assert.ok(w.events.some(e => e.type === 'spawnHostile' && e.kind === 'drone' && e.entry.quarry === w.boss));
});

test('Original: a drone knocks him off his run, but only so often', () => {
  const w = turning();
  const T = ORIGINAL.turn;
  for (let i = 0; i < T.maxKnocks + 1; i++) {
    const drone = { pos: { ...w.boss.pos }, radius: 8, hp: 1, owner: w.boss };
    w.ctx.drones = [drone];
    w.step(1 / 60);
    assert.equal(drone.hp, 0);
    assert.equal(w.boss._run.phase === 'knocked', i < T.maxKnocks, `hit ${i}`);
    w.ctx.drones = [];
    w.step(T.knockGrace + 0.05);
  }
});

test('Original: when the printer goes, everything it made goes, and the loot is its own', () => {
  const w = turning();
  const drone = { owner: w.boss, pos: { x: 0, y: 0 }, radius: 8, hp: 1 }, rock = new Asteroid(50, 850, 'large');
  const shot = { pos: { x: 100, y: 100 }, radius: 2, dead: false };
  w.ctx.drones = [drone]; w.ctx.asteroids = [rock]; w.ctx.enemyBullets = [shot];
  w.step(1 / 60);
  w.ctx.asteroids = [rock];
  for (let i = 0; i < ORIGINAL.turn.rams; i++) w.boss.barTarget.hit();
  assert.equal(w.boss.freed, true);
  w.step(ORIGINAL.ending.smash + 0.1);
  assert.deepEqual(w.events.find(e => e.type === 'dismissHostiles').hostiles, [drone]);
  assert.deepEqual(w.events.find(e => e.type === 'crumbleAsteroids').rocks, [rock]);
  assert.equal(shot.dead, true);
  assert.equal(w.events.filter(e => e.type === 'loot').length, 1);
});

test('Original: he lets the shield down when he has finished talking, and one shot ends it', () => {
  const w = quiet();
  assert.equal(w.boss.hit(5).blocked, true);
  w.step(ORIGINAL.ending.shieldDown);
  for (const line of BOSS.roster.original.ending) assert.ok(said(w, line), line);
  assert.equal(w.boss.state, 'plea');
  w.boss.hit(1);
  assert.equal(w.boss.state, 'last');
  w.step(ORIGINAL.ending.fade + 0.1);
  assert.ok(said(w, BOSS.roster.original.defeat));
  assert.equal(w.boss.finished, true);
  assert.equal(w.boss.peaceful, true);
});

test('Original: a fire key held since the fight does not end it', () => {
  const w = quiet();
  const old = { pos: { x: 100, y: 100 }, radius: 2, dead: false };
  w.ctx.firing = true;
  w.step(ORIGINAL.ending.shieldDown + 1);
  assert.equal(w.boss.state, 'plea');
  assert.equal(w.boss.vulnerable, false);
  w.ctx.bullets = [old];
  w.ctx.firing = false;
  w.step(1 / 60);
  assert.deepEqual([w.boss.vulnerable, old.dead], [true, true]);
});

test('Original: the music follows the fight', () => {
  const R = BOSS.roster.original;
  const w = world();
  assert.equal(w.boss.music, R.music);
  w.crash('small');
  assert.equal(w.boss.music, R.looseMusic);
  w.step(ORIGINAL.daze.time + 0.1);
  assert.equal(w.boss.music, R.music);
  w.boss.hit(999, { force: true });
  assert.equal(w.boss.music, R.healMusic);
  w.step(ORIGINAL.heal.reelTime + ORIGINAL.heal.time + 0.1);
  assert.equal(w.boss.music, R.huntMusic);
  const t = turning();
  assert.equal(t.boss.music, R.turnMusic);
  const q = quiet();
  assert.equal(q.boss.music, 'silence');
  q.step(ORIGINAL.ending.shieldDown + 0.1);
  assert.equal(q.boss.music, 'silence');
  q.boss.hit(1);
  assert.equal(q.boss.music, R.endMusic);
  assert.equal(q.boss.exitMusic, R.endMusic);
});

test('Original: left alone, he goes by himself', () => {
  const w = quiet();
  w.step(ORIGINAL.ending.shieldDown + ORIGINAL.ending.wait + 0.2);
  assert.equal(w.boss.state, 'last');
  assert.ok(said(w, BOSS.roster.original.defeat));
});

// Into Life 2, with the first heal done.
function hunting() {
  const w = world();
  w.ship.vel = { x: 0, y: 0 };
  w.boss.hit(999, { force: true });
  w.step(ORIGINAL.heal.reelTime + ORIGINAL.heal.time + 0.1);
  assert.equal(w.boss.state, 'hunt');
  w.events.length = w.shots.length = 0;
  return w;
}
const loaded = (w, name) => { while (w.boss.profile !== name) w.boss._loadProfile(); };

test('Original: after the heal he hunts, and can ram', () => {
  const w = hunting();
  assert.equal(w.boss.harmless, false);
  assert.equal(w.boss.profile, 'number');
  w.step(8);
  assert.ok(w.shots.some(s => !s.fromPrinter));
});

test('Original: the captains are loaded in turn', () => {
  const w = hunting();
  const seen = [];
  for (let i = 0; i < 3; i++) { w.step(ORIGINAL.hunt.profileTime + 1); seen.push(w.boss.profile); }
  assert.deepEqual(seen, ['chen', 'lopez', 'number']);
});

test('Original: Chen dashes at where the ship was, and a rock in the way stops him', () => {
  const w = hunting();
  const C = ORIGINAL.hunt.chen;
  loaded(w, 'chen');
  w.step(C.aim + C.lock + 0.1);
  assert.equal(w.boss._ram.phase, 'dash');
  const from = { ...w.boss.pos };
  w.step(0.2);
  const moved = Math.hypot(w.boss.pos.x - from.x, w.boss.pos.y - from.y);
  assert.ok(Math.abs(moved - C.speed * 0.2) < C.speed * 0.05, `${moved}`);
  w.crash('large');
  assert.equal(w.boss.state, 'dazed');
});

test('Original: Lopez circles at a distance', () => {
  const w = hunting();
  loaded(w, 'lopez');
  w.step(6);
  let min = Infinity, max = 0;
  for (let i = 0; i < 40; i++) {
    w.step(0.1);
    if (w.boss.profile !== 'lopez') break;
    const dx = Math.abs(w.boss.pos.x - w.ship.pos.x), dy = Math.abs(w.boss.pos.y - w.ship.pos.y);
    const d = Math.hypot(Math.min(dx, 1200 - dx), Math.min(dy, 900 - dy));
    min = Math.min(min, d); max = Math.max(max, d);
  }
  assert.ok(min > 100 && max < 420, `${min}-${max}`);
});

test('Original: shooting the cable through makes him tumble, then it rests', () => {
  const w = hunting();
  const S = ORIGINAL.signal;
  const shoot = (n) => {
    w.ctx.bullets = Array.from({ length: n }, () => ({ pos: w.boss._cablePoint(0.75), radius: 2, damage: 1, dead: false }));
    w.step(1 / 60);
    const spent = w.ctx.bullets.filter(b => b.dead).length;
    w.ctx.bullets = [];
    return spent;
  };
  w.step(5);
  assert.ok(Math.hypot(w.boss.pos.x - 600, w.boss.pos.y - 450) > 120, 'clear of the printer');
  shoot(S.hp - 1);
  assert.equal(w.boss.state, 'hunt');
  shoot(1);
  assert.equal(w.boss.state, 'dazed');
  w.step(S.daze + 0.1);
  assert.equal(w.boss.state, 'hunt');
  assert.equal(w.boss.profile, 'chen');
  assert.equal(w.boss.cableOpen, false);
  assert.equal(shoot(3), 0);
  w.step(S.rest);
  assert.equal(w.boss.cableOpen, true);
});
