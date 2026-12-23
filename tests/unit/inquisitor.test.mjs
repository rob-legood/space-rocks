// Unit tests for the Inquisitor (src/entities/bosses/inquisitor.js). Run with `npm run test:unit`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Inquisitor } from '../../src/entities/bosses/inquisitor.js';
import { createBoss } from '../../src/entities/bosses/index.js';
import { Asteroid } from '../../src/entities/asteroid.js';
import { Ship } from '../../src/entities/ship.js';
import { wrap } from '../../src/utils/canvas.js';
import { hasTrack } from '../../src/music.js';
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
      boss.update(dt, w.bounds, { target: w.target, asteroids: w.rocks, music: w.music });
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

test('Inquisitor: the fewer gargoyles are left, the faster the rocks come', () => {
  const count = (kill) => {
    const w = world();
    w.to('inside');
    for (const g of w.boss.gargoyles.slice(0, kill)) w.boss.hitPart(g, 99);
    w.step(15);
    return w.rocks.length;
  };
  const [all, one] = [count(0), count(7)];
  assert.ok(one >= all * 2, `${all} rocks with every gargoyle, ${one} with one`);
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

// Let the loose pieces move, as the game would.
const drift = (w) => { for (const r of w.rocks) { r.pos.x += r.vel.x / 60; r.pos.y += r.vel.y / 60; wrap(r.pos, w.bounds); } };
const play = (w, seconds, until = () => false) => { for (let i = 0; i < seconds * 60 && !until(); i++) { w.step(1 / 60); drift(w); } };
const settle = (w) => { for (const r of w.rocks) { r.cruise = null; r.vel = { x: 0, y: 0 }; } };
// No flyers, and nothing moving.
const quiet = (w) => { settle(w); w.boss._wakeT = Infinity; for (const f of w.boss.flyers) f.dead = true; };
const dock = (w, kind) => { w.boss._dock(w.boss.loose.find(c => c.piece === kind)); w.drain(); };

test('Inquisitor: left alone, the flyers bring every piece back and she is rebuilt', () => {
  const w = world();
  w.outside();
  settle(w);
  play(w, 90, () => w.boss.rebuilt);
  assert.equal(w.boss.rebuilt, true);
  assert.equal(w.boss.docked.length, w.boss.total);
  assert.equal(w.boss.hp, 30); // docking isn't damage
});

test('Inquisitor: shooting a carrier makes it drop its piece', () => {
  const w = world();
  w.outside();
  settle(w);
  const carrier = () => w.boss.flyers.find(f => f.state === 'carry');
  play(w, 20, carrier);
  const f = carrier(), piece = f.piece;
  w.boss.hitPart(f, 99);
  assert.ok(w.boss.loose.includes(piece));
  assert.equal(w.boss._carried.includes(piece), false);
  assert.equal(w.boss.lost, 0);
});

test('Inquisitor: flyers with nothing to carry dive, only so many at once, after a warning', () => {
  const w = world();
  w.outside();
  settle(w);
  let most = 0, aimed = 0, dives = 0;
  play(w, 15, () => {
    const s = w.boss.flyers.map(f => f.state);
    most = Math.max(most, s.filter(x => x === 'aim' || x === 'dive').length);
    aimed += s.includes('aim'); dives += s.includes('dive');
    return false;
  });
  assert.ok(aimed > 0 && dives > 0);
  assert.equal(most, I.flyer.divers);
  assert.ok(w.boss.flyers.length <= I.flyer.max);
});

test('Inquisitor: the docked bell throws the ship back and eats its shots; loose, it does nothing', () => {
  const w = world();
  w.outside();
  quiet(w);
  w.step(I.toll.first + I.toll.tell + 1);
  assert.equal(w.boss.waves.length, 0);
  dock(w, 'bell');
  w.until(() => w.boss.waves.length > 0);
  w.target.vel = { x: 0, y: 0 };
  const shot = { pos: { x: w.boss.pos.x, y: w.boss.pos.y + 150 }, dead: false };
  for (let i = 0; i < 90; i++) { w.boss.update(1 / 60, w.bounds, { target: w.target, asteroids: w.rocks, bullets: [shot] }); w.drain(); }
  assert.ok(Math.hypot(w.target.vel.x, w.target.vel.y) > I.toll.shove * 0.9);
  assert.equal(shot.dead, true);
});

test('Inquisitor: the docked rose window sweeps a beam across the ship, after a warning', () => {
  const w = world();
  w.outside();
  quiet(w);
  w.target.pos = { x: w.boss.pos.x, y: w.boss.pos.y + 300 };
  if (!w.boss.docked.some(p => p.kind === 'rose')) dock(w, 'rose');
  w.until(() => w.boss.ray);
  w.step(I.sweep.tell - 0.1);
  assert.equal(w.boss.strikes(w.target, w.bounds), false);
  let struck = false;
  play(w, I.sweep.time, () => (struck ||= w.boss.strikes(w.target, w.bounds)));
  assert.equal(struck, true);
  // Past the end of the beam is safe.
  assert.equal(w.boss.strikes({ pos: { x: w.boss.pos.x, y: w.boss.pos.y + 700 }, radius: 10 }, { width: 5000, height: 5000 }), false);
});

test('Inquisitor: breaking the bell turns her and her flyers to stone for a while', () => {
  const w = world();
  w.outside();
  settle(w);
  play(w, 6);
  w.rocks = w.rocks.filter(r => r.piece !== 'bell');
  for (const p of w.boss.docked) if (p.kind === 'bell') w.boss.hitPart(p, 99);
  w.step(1 / 60);
  const at = w.boss.flyers.map(f => ({ ...f.pos }));
  assert.ok(at.length > 0);
  w.step(1);
  assert.deepEqual(w.boss.flyers.map(f => ({ ...f.pos })), at);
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
  assert.equal(w.boss.flyers.length, 0);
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

test('Inquisitor: the ship is pointed out for a while after it is thrown clear', () => {
  const w = world();
  w.outside();
  assert.equal(w.boss._cue.ship, w.target);
  w.step(I.eject.cue.time + 0.1);
  assert.equal(w.boss._cue, null);
});

test('Inquisitor: the music follows the fight, a layer more for each silent wall', () => {
  const w = world();
  const heard = [w.boss.music];
  const listen = () => { if (heard.at(-1) !== w.boss.music) heard.push(w.boss.music); };
  const until = (cond) => w.until(() => { listen(); return cond(); });
  until(() => w.boss.act === 'inside');
  for (const side of ['top', 'left', 'right', 'bottom']) {
    for (const g of w.boss._choir(side)) w.boss.hitPart(g, 99);
    listen();
  }
  until(() => w.boss.act === 'outside');
  w.step(1 / 60);
  for (const p of w.boss.docked) w.boss.hitPart(p, 99);
  w.rocks = [];
  until(() => w.boss.bare);
  listen();
  const B = 'bossInquisitor';
  assert.deepEqual(heard, [B, B + 'Beam', 'silence', B + 'Choir', B + 'Choir1', B + 'Choir2', B + 'Choir3', 'silence', B + 'Chase', B + 'Bare']);
  assert.ok(heard.every(hasTrack));
});

test('Inquisitor: the gargoyles drift into time with the music, and sing its tune', () => {
  const w = world();
  w.to('inside');
  let time = 0.2; // out of step with her own beat
  w.music = () => ({ time, beat: I.hymn.beat, bar: I.hymn.beat * 4 });
  const sung = [];
  for (let i = 0; i < 20 * 60; i++) {
    time += 1 / 60;
    w.events.length = 0;
    w.step(1 / 60);
    for (const e of w.events) if (e.name === 'hymnNote' && i > 5 * 60) sung.push({ time, note: e.args[0] });
  }
  assert.ok(sung.length > 8);
  for (const s of sung) {
    const beat = Math.round(s.time / I.hymn.beat);
    assert.ok(Math.abs(s.time - beat * I.hymn.beat) < 0.04, `note at ${s.time}`);
    assert.equal(s.note, I.hymn.notes[beat % I.hymn.notes.length]);
  }
});

test('Inquisitor: with music, the bell tolls on the first beat of a bar', () => {
  const w = world();
  w.outside();
  quiet(w);
  dock(w, 'bell');
  let time = 0.37;
  const bar = 1.6;
  w.music = () => ({ time, beat: 0.4, bar });
  const tolls = [];
  for (let i = 0; i < 30 * 60; i++) {
    time += 1 / 60;
    w.events.length = 0;
    w.step(1 / 60);
    if (w.events.some(e => e.name === 'bell')) tolls.push(time);
  }
  assert.ok(tolls.length >= 3);
  for (const t of tolls) assert.ok(Math.abs(t - Math.round(t / bar) * bar) < 0.04, `toll at ${t}`);
});
