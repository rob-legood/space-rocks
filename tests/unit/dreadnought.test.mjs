// The Architect (L45): the ship as a place (walls, route, hazards) and the run to its reactor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOSS, DREADNOUGHT as D } from '../../src/config.js';
import { Dreadnought } from '../../src/entities/bosses/dreadnought.js';
import { DreadnoughtHull, inWall, escapePoint, escapeProgress } from '../../src/entities/bosses/dreadnought-hull.js';

const bounds = { ...D.world, walls: { x: true, y: true, inset: 0, hidden: true } };
const shipAt = (x, y) => ({ pos: { x, y }, vel: { x: 0, y: 0 }, radius: 10 });
const run = (b, s, ship = null) => { for (let t = 0; t < s; t += 1 / 60) b.update(1 / 60, bounds, { target: ship, drones: [], enemies: [] }); };
const inside = () => {
  const b = new Dreadnought(0, 0, { name: 'architect', hp: 50 });
  run(b, D.arrive.end + 0.1);
  b.takeEvents();
  return b;
};
const kill = (b, kind) => { for (const p of b.parts.filter(p => p.kind === kind)) b.hitPart(p, p.hp); };

test('map: checkpoints, hatches and the core are in the open; parts are mounted on walls', () => {
  for (const [x, y] of [...D.checkpoints.map(c => [c.x, c.y]), D.hatches.hangar, ...D.reactorGuards.at, ...D.squads.flatMap(q => [...q.waves, ...q.nightmare].flat()), [D.core.x, D.core.y]]) {
    assert.equal(inWall(x, y), false, `${x},${y} is inside a wall`);
  }
  for (const [x, y, f] of [...D.locks, ...D.couplings, ...D.turrets]) {
    const at = (d) => inWall(x + Math.cos(f * Math.PI) * d, y + Math.sin(f * Math.PI) * d);
    assert.equal(at(12), false, `the part at ${x},${y} faces into its wall`);
    assert.equal(at(-12), true, `the part at ${x},${y} has no wall behind it`);
  }
});

test('walls bounce the ship out, and never let it through', () => {
  const hull = new DreadnoughtHull();
  const ship = shipAt(5000, 3400);
  ship.vel.y = 420;
  let hits = 0;
  for (let i = 0; i < 300; i++) {
    ship.pos.y += ship.vel.y / 90;
    if (hull.collide(ship, D.wall)) hits++;
    assert.equal(inWall(ship.pos.x, ship.pos.y), false);
  }
  assert.ok(hits > 0);
});

test('a tram leaves no safe line between the lanes', () => {
  const hull = new DreadnoughtHull();
  const middle = (D.tram.lanes[0] + D.tram.lanes[1]) / 2;
  for (const lane of [0, 1]) {
    hull.trams = [{ x: 5000, lane }];
    assert.ok(hull.strikes(shipAt(5100, middle)));
    assert.ok(!hull.strikes(shipAt(5100, D.tram.lanes[1 - lane]))); // ... but the other lane is clear
  }
});

test('the escape route is open all the way, and progress along it only goes up', () => {
  let last = -1;
  for (let s = 0; s < 5900; s += 50) {
    const p = escapePoint(s);
    assert.equal(inWall(p.x, p.y), false, `blocked at ${s}`);
    const at = escapeProgress(p);
    assert.ok(at > last && Math.abs(at - s) < 30, `progress ${at} at ${s}`);
    last = at;
  }
});

test('the hangar door opens once both locks are shot', () => {
  const b = inside();
  assert.equal(b.act, 'inside');
  const [first] = b.parts.filter(p => p.kind === 'lock');
  b.hitPart(first, first.hp);
  assert.equal(b.hull.doors.hangar.open, false);
  kill(b, 'lock');
  assert.equal(b.hull.doors.hangar.open, true);
});

test('the barracks: the reactor door opens once every wave is dead', () => {
  const b = inside();
  const ship = shipAt(9560, 2300);
  let waves = 0;
  for (let i = 0; i < 60 * 12; i++) {
    b.update(1 / 60, bounds, { target: ship, drones: [], enemies: [] }); // each wave dies as it lands
    waves += b.takeEvents().some(e => e.type === 'warpHostile') ? 1 : 0;
  }
  assert.equal(waves, 2);
  assert.equal(b.hull.doors.reactor.open, true);
});

test('guards close in, open fire on a ship they can see, and stay out of the walls', () => {
  const b = inside();
  const ship = shipAt(3000, 3000);
  const e = { pos: { x: 3800, y: 2600 }, vel: { x: 0, y: 0 }, radius: 16, hp: 3, owner: { commanding: true } };
  let shots = 0;
  for (let i = 0; i < 60 * 12; i++) {
    b._flyGuards(1 / 60, ship, [e]);
    b.hull.collide(e, { restitution: 0.6 });
    shots += b.takeShots().length;
    assert.equal(inWall(e.pos.x, e.pos.y), false);
  }
  assert.ok(shots >= D.guard.burst, `${shots} shots`);
});

test('the reactor: shuts you in, is shielded by its couplings, then opens the way out', () => {
  const b = inside();
  assert.equal(b.hit(5).blocked, true); // out of reach until the player is in there
  run(b, 0.1, shipAt(10450, 3200));
  assert.equal(b.act, 'core');
  assert.equal(b.hull.doors.reactor.open, false);
  assert.equal(b.hit(5).blocked, true);
  kill(b, 'coupling');
  assert.equal(b.hit(5).blocked, false);
  assert.equal(b.hull.doors.breach.shown, 0);
  b.hit(b.hp);
  assert.equal(b.act, 'escape');
  assert.equal(b.hull.doors.breach.shown, 1);
  assert.ok(b.gripping && !b.finished); // the hole has hold of the ship
});

test('the escape: the fire catches a ship that waits, backs off for a new one, and ends outside', () => {
  const b = inside();
  run(b, 0.1, shipAt(10450, 3200));
  kill(b, 'coupling');
  b.hit(b.hp);
  const slow = shipAt(11320, 3680);
  run(b, 1, slow);
  assert.equal(b.hull.strikes(slow), false);
  run(b, 9, slow);
  assert.equal(b.hull.strikes(slow), true);
  run(b, 0.1, null); // lost: the fire falls back
  assert.equal(b.hull.strikes({ ...slow, pos: b.hull.respawn() }), false);
  run(b, 0.1, shipAt(11500, D.escape.exitY + 20));
  assert.equal(b.act, 'blow');
  assert.ok(b.gripping);
  run(b, D.finale.end + 0.1, shipAt(11500, D.escape.exitY + 20));
  assert.ok(b.finished);
  assert.ok(b.takeEvents().some(e => e.type === 'leaveHull'));
});

test('the music follows the run: a floor per checkpoint, the reactor, the way out, the end', () => {
  const R = BOSS.roster.architect;
  const b = inside();
  const heard = [];
  const go = (s, x, y) => { run(b, s, shipAt(x, y)); if (heard.at(-1) !== b.music) heard.push(b.music); };
  for (const c of D.checkpoints.slice(0, D.lastSkip)) go(0.1, c.x, c.y);
  go(0.1, 10450, 3200);
  kill(b, 'coupling');
  go(0.1, 10450, 3200);
  b.hit(b.hp);
  go(0.1, 10950, 3680);
  b.hull.checkpoint = 7;
  go(D.escape.pull.time + 0.1, 11320, 3680);
  for (const s of [2300, 3500, 4600]) { const p = escapePoint(s); go(0.1, p.x, p.y); }
  go(0.1, 11500, D.escape.exitY + 20);
  go(D.finale.breakAt + 0.1, 11500, D.escape.exitY + 20);
  assert.deepEqual(heard, [...R.floorMusic, R.coreMusic, R.exposedMusic, 'silence', ...R.escapeMusic, R.wholeMusic, 'silence']);
});

test('the blast leaves the ship in front of the hole, facing out, from anywhere in the reactor', () => {
  const P = D.escape.pull, B = D.doors.breach;
  assert.ok(B.x - P.x < 350 && P.y > B.y && P.y < B.y + B.h, 'the hole is on screen from there');
  for (const [x, y, angle] of [[9800, 3700, Math.PI], [10450, 3150, -2], [10100, 4300, 40], [11100, 4000, 1]]) {
    const b = inside();
    run(b, 0.1, shipAt(x, y));
    kill(b, 'coupling');
    b.hit(b.hp);
    const ship = { ...shipAt(x, y), angle };
    run(b, P.time / 2, ship);
    assert.equal(b.gripping, true);
    run(b, P.time / 2 + 0.1, ship);
    assert.equal(b.gripping, false);
    assert.ok(Math.hypot(ship.pos.x - P.x, ship.pos.y - P.y) < 5, `from ${x},${y}`);
    assert.ok(Math.abs(ship.angle) < 1e-6);
    assert.equal(b.hull.fire, 0);
    assert.ok(b.hull.respawn().x > B.x, 'a lost ship comes back beyond the hole');
  }
});
