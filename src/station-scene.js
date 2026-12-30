// The station's scenery: the dock pane's artwork, and the cutaway interior behind the
// upgrade doors, with its crew, the cat, a lift, ladders and a transporter. Decoration
// only: it takes no input and nothing in the shop depends on it. station.js owns one
// StationScene per visit. Tunables: DECKS and DOCK_ART in config.js.

import { CANVAS, DECKS, DOCK_ART, SHOP, STATION } from './config.js';

const TAU = Math.PI * 2;
const rand = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// A fixed pseudo-random 0–1 for a pair of numbers, so lights and stars stay put.
const hash = (a, b) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function line(ctx, ...points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

function box(ctx, x, y, w, h, fill, stroke) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = stroke;
  ctx.strokeRect(x, y, w, h);
}

function dot(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

// A blinking panel light. `id` fixes its colour and rhythm.
function light(ctx, x, y, w, h, id, t) {
  const rate = DECKS.blinkMin + hash(id, 3) * (DECKS.blinkMax - DECKS.blinkMin);
  const on = hash(id, Math.floor(t * rate)) < DECKS.blinkOn;
  ctx.save();
  ctx.globalAlpha *= on ? 1 : DECKS.blinkDim;
  ctx.fillStyle = DECKS.lights[Math.floor(hash(id, 9) * DECKS.lights.length)];
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

// ── Layout ──────────────────────────────────────────────────────────────────

export function doorRect(slot) {
  const { cols, doorW, doorH, gapX, rowPitch, gridY } = SHOP;
  const x0 = (CANVAS.width - (cols * doorW + (cols - 1) * gapX)) / 2;
  return {
    x: x0 + (slot % cols) * (doorW + gapX),
    y: gridY + Math.floor(slot / cols) * rowPitch,
    w: doorW,
    h: doorH,
  };
}

// Where feet stand under a row of doors, and the centre of the gap right of column `i`.
const floorY = (row) => SHOP.gridY + row * SHOP.rowPitch + DECKS.floor;
const gapX = (i) => doorRect(i).x + SHOP.doorW + SHOP.gapX / 2;

// The station hull around the whole grid; the bay blast door covers exactly this.
export function hullRect() {
  const { x, top } = DECKS.hull;
  return { x, y: top, w: CANVAS.width - x * 2, h: floorY(SHOP.rows - 1) + DECKS.hull.keel - top };
}

// How many of DECKS.crew are still aboard before `level`.
export function crewCount(level) {
  return DECKS.crewByLevel.reduce((n, [from, count]) => (level >= from ? count : n), DECKS.crew.length);
}

// ── The interior ────────────────────────────────────────────────────────────

export class StationScene {
  constructor(level) {
    this.t     = 0;
    this.level = level;
    this.lift  = { y: floorY(0), row: 0, user: null };
    this.beam  = null; // { from, to, k } while the transporter is running
    this.crew  = DECKS.crew.slice(0, crewCount(level)).map((color, i) => this._actor(i % SHOP.rows, { color }));
    this.cat   = this._actor(Math.floor(rand(0, SHOP.rows)), { isCat: true });
  }

  _actor(row, extra) {
    return {
      row, x: rand(DECKS.walkMin, DECKS.walkMax), y: floorY(row), dir: pick([-1, 1]),
      pose: 'stand', stride: 0, alpha: 1, wait: 0, steps: [{ do: 'wait', time: rand(0, 2), pose: 'stand' }], ...extra,
    };
  }

  update(dt) {
    this.t += dt;
    for (const a of [...this.crew, this.cat]) {
      if (!a.steps.length) a.steps = a.isCat ? this._planCat(a) : this._planCrew(a);
      if (this._step(a, a.steps[0], dt)) { a.steps.shift(); a.wait = 0; }
    }
  }

  // What to do next is a list of steps, run in order by _step.
  _planCrew(a) {
    const roll = Math.random();
    if (roll < DECKS.useLadder) return this._viaLadder(a);
    if (roll < DECKS.useLadder + DECKS.useLift) return this._viaLift(a);
    if (roll < DECKS.useLadder + DECKS.useLift + DECKS.useBeam && DECKS.padRows.includes(a.row)) return this._viaBeam(a);
    // Off to check a light panel, or just somewhere else.
    const panels = [0, 1, 2, 3].filter(i => !DECKS.ladders.some(l => l.row === a.row && l.gap === i));
    if (Math.random() < DECKS.checkPanel) {
      return [{ do: 'walk', x: gapX(pick(panels)) - 5 }, { do: 'wait', time: rand(...DECKS.panelTime), pose: 'work' }];
    }
    return [{ do: 'walk', x: rand(DECKS.walkMin, DECKS.walkMax) }, { do: 'wait', time: rand(...DECKS.idleTime), pose: 'stand' }];
  }

  _planCat(a) {
    const nap = { do: 'wait', time: rand(...DECKS.napTime), pose: 'nap' };
    const antics = {
      nap:  () => [{ do: 'walk', x: rand(DECKS.walkMin, DECKS.walkMax) }, nap],
      sit:  () => [{ do: 'walk', x: rand(DECKS.walkMin, DECKS.walkMax) }, { do: 'wait', time: rand(...DECKS.idleTime), pose: 'sit' }],
      ladder: () => this._viaLadder(a),
      lift: () => this._viaLift(a),
      // Sits on the pad, wondering what it does. Finds out. Leaves at speed.
      beam: () => (DECKS.padRows.includes(a.row) ? [
        { do: 'walk', x: DECKS.padX }, { do: 'wait', time: rand(...DECKS.idleTime), pose: 'sit' },
        ...this._viaBeam(a).slice(1, 2), { do: 'walk', x: rand(DECKS.walkMin, CANVAS.width / 2), run: true },
      ] : antics.sit()),
      // Up the light panel, along the tops of the first row of doors, and asleep on one.
      perch: () => {
        if (a.row !== 0) return antics.lift();
        const gap = Math.floor(rand(0, SHOP.cols - 1));
        const x = gapX(gap);
        return [
          { do: 'walk', x }, { do: 'climb', y: SHOP.gridY },
          { do: 'walk', x: x + pick([-1, 1]) * rand(DECKS.perchMin, SHOP.doorW / 2) }, nap,
          { do: 'walk', x }, { do: 'climb', y: floorY(0) },
        ];
      },
    };
    let roll = Math.random() * Object.values(DECKS.catAntics).reduce((sum, w) => sum + w, 0);
    for (const [name, weight] of Object.entries(DECKS.catAntics)) {
      roll -= weight;
      if (roll < 0) return antics[name]();
    }
    return antics.sit();
  }

  // A ladder in row r climbs from its deck to the one above.
  _viaLadder(a) {
    const { row, gap } = pick(DECKS.ladders.filter(l => l.row === a.row || l.row - 1 === a.row));
    const to = row === a.row ? row - 1 : row;
    return [{ do: 'walk', x: gapX(gap) }, { do: 'climb', y: floorY(to), row: to }];
  }

  _viaLift(a) {
    const to = pick([...Array(SHOP.rows).keys()].filter(r => r !== a.row));
    return [
      { do: 'walk', x: DECKS.walkMin }, { do: 'callLift' }, { do: 'walk', x: DECKS.liftX },
      { do: 'ride', row: to }, { do: 'walk', x: DECKS.walkMin }, { do: 'leaveLift' },
      { do: 'walk', x: rand(DECKS.walkMin, DECKS.walkMax) },
    ];
  }

  _viaBeam(a) {
    const to = DECKS.padRows.find(r => r !== a.row);
    return [{ do: 'walk', x: DECKS.padX }, { do: 'beam', row: to }, { do: 'walk', x: rand(DECKS.walkMin, DECKS.walkMax) }];
  }

  // Advance one step; true once it's finished.
  _step(a, step, dt) {
    a.wait += dt;
    switch (step.do) {
      case 'wait':
        a.pose = step.pose;
        return a.wait >= step.time;
      case 'walk': {
        const speed = step.run ? DECKS.catRun : a.isCat ? DECKS.catSpeed : DECKS.crewSpeed;
        const dx = step.x - a.x;
        a.pose = 'walk';
        if (Math.abs(dx) > 0.01) a.dir = Math.sign(dx);
        a.stride += speed * dt * DECKS.stride;
        a.x += a.dir * Math.min(Math.abs(dx), speed * dt);
        return Math.abs(step.x - a.x) < 0.01;
      }
      case 'climb': {
        const speed = a.isCat ? DECKS.catClimb : DECKS.climbSpeed;
        const dy = step.y - a.y;
        a.pose = 'climb';
        a.stride += speed * dt * DECKS.stride;
        a.climb = Math.sign(dy) || 1;
        a.y += a.climb * Math.min(Math.abs(dy), speed * dt);
        if (Math.abs(step.y - a.y) > 0.01) return false;
        a.row = step.row ?? a.row;
        return true;
      }
      case 'callLift':
        a.pose = a.isCat ? 'sit' : 'stand';
        if (this.lift.user && this.lift.user !== a) return false;
        this.lift.user = a;
        return this._moveLift(a.row, dt);
      case 'ride': {
        a.pose = a.isCat ? 'sit' : 'stand';
        const there = this._moveLift(step.row, dt);
        a.y = this.lift.y;
        if (there) a.row = step.row;
        return there;
      }
      case 'leaveLift':
        this.lift.user = null;
        return true;
      case 'beam': {
        a.pose = a.isCat ? 'sit' : 'stand';
        if (this.beam && this.beam.user !== a) { a.wait = 0; return false; }
        const k = Math.min(1, a.wait / DECKS.beamTime);
        if (k >= 0.5 && a.row !== step.row) { a.row = step.row; a.y = floorY(step.row); }
        a.alpha = Math.abs(1 - 2 * k);
        this.beam = k < 1 ? { user: a, row: a.row, power: 1 - a.alpha } : null;
        return k >= 1;
      }
    }
    return true;
  }

  _moveLift(row, dt) {
    const dy = floorY(row) - this.lift.y;
    this.lift.y += Math.sign(dy) * Math.min(Math.abs(dy), DECKS.liftSpeed * dt);
    return Math.abs(floorY(row) - this.lift.y) < 0.01;
  }

  // The hull, decks, light panels, ladders, lift and transporter: everything behind the doors.
  drawInterior(ctx) {
    const { x, y, w, h } = hullRect();
    ctx.save();
    ctx.lineWidth = 1;
    ctx.fillStyle = DECKS.wall;
    ctx.fillRect(x, y, w, h);
    for (let row = 0; row < SHOP.rows; row++) {
      const f = floorY(row);
      ctx.fillStyle = DECKS.walkway;
      ctx.fillRect(x, f - DECKS.walkwayH, w, DECKS.walkwayH);
      ctx.fillStyle = DECKS.deck;
      ctx.fillRect(x, f, w, DECKS.deckH);
      for (let gap = 0; gap < SHOP.cols - 1; gap++) {
        if (!DECKS.ladders.some(l => l.row === row && l.gap === gap)) this._drawPanel(ctx, row, gap);
      }
    }
    for (const { row, gap } of DECKS.ladders) {
      const lx = gapX(gap), top = floorY(row - 1), bottom = floorY(row);
      ctx.fillStyle = DECKS.wall; // the hatch in the deck
      ctx.fillRect(lx - 4, top, 8, DECKS.deckH);
      ctx.strokeStyle = DECKS.ladder;
      line(ctx, [lx - 4, top - 6], [lx - 4, bottom]);
      line(ctx, [lx + 4, top - 6], [lx + 4, bottom]);
      for (let ry = top + 1; ry < bottom; ry += 5) line(ctx, [lx - 4, ry], [lx + 4, ry]);
    }

    // Lift: a cable and an open car.
    ctx.strokeStyle = DECKS.trim;
    line(ctx, [DECKS.liftX, y], [DECKS.liftX, this.lift.y - DECKS.carH]);
    box(ctx, DECKS.liftX - 5, this.lift.y - DECKS.carH, 10, DECKS.carH, DECKS.carFill, STATION.borderColor);

    for (const row of DECKS.padRows) this._drawPad(ctx, row);

    ctx.strokeStyle = DECKS.hullColor;
    ctx.lineWidth   = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }

  _drawPanel(ctx, row, gap) {
    const px = gapX(gap), py = SHOP.gridY + row * SHOP.rowPitch + 12;
    box(ctx, px - 3.5, py, 7, 34, DECKS.panelFill, DECKS.trim);
    for (let i = 0; i < 7; i++) light(ctx, px - 1.5, py + 3 + i * 4.2, 3, 2, row * 100 + gap * 10 + i, this.t);
  }

  _drawPad(ctx, row) {
    const f = floorY(row), px = DECKS.padX;
    const power = this.beam?.row === row ? this.beam.power : 0;
    const glow = ctx.createLinearGradient(0, f - 20, 0, f);
    glow.addColorStop(0, DECKS.beamClear);
    glow.addColorStop(1, DECKS.beamColor);
    ctx.save();
    ctx.globalAlpha = DECKS.padGlow + (1 - DECKS.padGlow) * power;
    ctx.fillStyle = glow;
    ctx.fillRect(px - 5.5, f - 20, 11, 20);
    ctx.fillStyle = STATION.borderColor;
    ctx.fillRect(px - 5.5, f - 2, 11, 2);
    ctx.restore();
  }

  // Everyone aboard, in front of the doors.
  drawCrew(ctx) {
    ctx.save();
    ctx.lineWidth = 1.4;
    ctx.lineCap   = 'round';
    ctx.lineJoin  = 'round';
    for (const a of [...this.crew, this.cat]) {
      ctx.save();
      ctx.globalAlpha = a.alpha;
      ctx.translate(a.x, a.y);
      if (a.isCat) this._drawCat(ctx, a);
      else this._drawPerson(ctx, a);
      ctx.restore();
    }
    if (this.beam) {
      ctx.fillStyle = DECKS.sparkle;
      const f = floorY(this.beam.row), tick = Math.floor(this.t * 12);
      for (let i = 0; i < 16; i++) {
        ctx.globalAlpha = this.beam.power * hash(i, tick);
        ctx.fillRect(DECKS.padX - 5 + hash(i, 1) * 9, f - 16 + hash(i, tick + 2) * 14, 1.4, 1.4);
      }
    }
    ctx.restore();
  }

  // About 14px tall, feet at the origin.
  _drawPerson(ctx, a) {
    const s = Math.sin(a.stride) * 2.6;
    ctx.strokeStyle = a.color;
    ctx.fillStyle   = DECKS.wall;
    ctx.beginPath();
    ctx.arc(0, -11.5, 2.2, 0, TAU);
    ctx.fill();
    ctx.stroke();
    line(ctx, [0, -9], [0, -4.5]);
    if (a.pose === 'climb') {
      line(ctx, [-3, -10 + s / 2], [0, -8], [3, -10 - s / 2]);
      line(ctx, [-2.5, -0.5 - s / 2], [0, -4.5], [2.5, -0.5 + s / 2]);
    } else if (a.pose === 'walk') {
      line(ctx, [s, -5], [0, -8], [-s, -5]);
      line(ctx, [-s, 0], [0, -4.5], [s, 0]);
    } else {
      // Working: one hand prods the panel beside them.
      const reach = a.pose === 'work' ? [4, -9 + Math.sin(this.t * 9)] : [2, -4.5];
      line(ctx, [-2, -4.5], [0, -8], reach);
      line(ctx, [-1.5, 0], [0, -4.5], [1.5, 0]);
    }
  }

  // About 10px long, paws at the origin, facing `dir`.
  _drawCat(ctx, a) {
    ctx.strokeStyle = DECKS.catColor;
    ctx.fillStyle   = DECKS.catColor;
    ctx.scale(a.dir, 1);
    const head = (x, y) => {
      ctx.beginPath();
      ctx.moveTo(x - 2, y + 2);
      for (const [dx, dy] of [[-2, -3], [-0.7, -1.4], [0.7, -1.4], [2, -3], [2, 2]]) ctx.lineTo(x + dx, y + dy);
      ctx.fill();
    };
    if (a.pose === 'nap') {
      const breath = Math.sin(this.t * 1.8) * 0.3;
      ctx.beginPath();
      ctx.ellipse(0, -2.4, 5, 2.4 + breath, 0, Math.PI, TAU);
      ctx.lineTo(5, 0);
      ctx.lineTo(-5, 0);
      ctx.fill();
      head(3.8, -2.6);
      // One z at a time, drifting off.
      const k = (this.t * 0.5) % 1;
      ctx.scale(a.dir, 1); // keep the letter the right way round
      ctx.globalAlpha *= Math.sin(k * Math.PI) * 0.8;
      ctx.font = DECKS.zFont;
      ctx.textAlign = 'center';
      ctx.fillText('z', a.dir * (7 + k * 3), -4 - k * 4);
      return;
    }
    if (a.pose === 'sit') {
      ctx.beginPath();
      ctx.moveTo(-3, 0);
      ctx.quadraticCurveTo(-2.5, -5.5, 1, -6);
      ctx.lineTo(2, 0);
      ctx.fill();
      head(1.6, -7.5);
      line(ctx, [-3, -0.5], [-6, -0.7], [-6.5 + Math.sin(this.t * 3), -2.5]);
      this._drawMedal(ctx, 1.8, -4.4);
      return;
    }
    if (a.pose === 'climb') {
      ctx.rotate(Math.PI / 2 * a.climb);
      ctx.translate(0, 3); // body over the ladder, not beside it
    }
    const s = Math.sin(a.stride * 1.6) * 1.4;
    line(ctx, [-3.6, -4], [3.6, -4]);
    line(ctx, [-3.6, -4], [-3.6 - s, 0]);
    line(ctx, [-2.4, -4], [-2.4 + s, 0]);
    line(ctx, [2.4, -4], [2.4 - s, 0]);
    line(ctx, [3.6, -4], [3.6 + s, 0]);
    ctx.beginPath();
    ctx.moveTo(-3.6, -4);
    ctx.quadraticCurveTo(-7, -4.5, -6.5, -8);
    ctx.stroke();
    head(5.4, -5.8);
    this._drawMedal(ctx, 4.4, -2.8);
  }

  _drawMedal(ctx, x, y) {
    if (this.level < DECKS.medalLevel) return;
    ctx.fillStyle = DECKS.medalColor;
    dot(ctx, x, y, 1.3);
  }

  // An open door's lit room: the back wall, a ceiling light, panel lights in the top corners
  // where the name leaves space, and the door's own props. Clipped by the caller.
  drawRoom(ctx, door, { x, y, w, h }) {
    ctx.save();
    const wall = ctx.createLinearGradient(0, y, 0, y + h);
    DECKS.roomWall.forEach((color, i, all) => wall.addColorStop(i / (all.length - 1), color));
    ctx.fillStyle = wall;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = DECKS.roomLight;
    ctx.fillRect(x + w * 0.3, y + 2, w * 0.4, 1.5);
    ctx.font = SHOP.doorFont;
    if (ctx.measureText(door.stat).width < w - DECKS.cornerRoom * 2) {
      for (let i = 0; i < 18; i++) {
        const col = i % 3, row = Math.floor(i / 3) % 3, right = i >= 9;
        light(ctx, (right ? x + w - 15 : x + 6) + col * 4, y + 6 + row * 4, 2, 2, door.slot * 50 + i, this.t);
      }
    }
    ctx.globalAlpha *= DECKS.propAlpha;
    ctx.translate(x + w / 2, y + h / 2);
    ctx.lineWidth   = 1;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';
    for (const [side, draw] of [[-1, ROOM_PROPS[door.prop].left], [1, ROOM_PROPS[door.prop].right]]) {
      ctx.save();
      ctx.translate(side * DECKS.propX, 0);
      ctx.strokeStyle = DECKS.propColor;
      ctx.fillStyle   = DECKS.propAccent;
      draw(ctx, this.t);
      ctx.restore();
    }
    ctx.restore();
  }
}

// ── Room props ──────────────────────────────────────────────────────────────
// What each open room holds, named by its door's `prop` in upgrades.json. `left` and
// `right` stand either side of the level text, each drawn around its own centre inside a
// 32 × 20 box (x ±16, y ±10) so they never touch the three lines of text. The stroke
// starts as DECKS.propColor and the fill as DECKS.propAccent. A unit test checks that
// every door has one and that it stays in its box.
function pods(ctx, t) {
  for (const x of [-10, 0, 10]) { // spare pilots, on ice
    ctx.strokeRect(x - 4, -9, 8, 18);
    ctx.beginPath();
    ctx.arc(x, -4, 1.6, 0, TAU);
    ctx.stroke();
    line(ctx, [x, -2], [x, 3], [x - 1.5, 7]);
    line(ctx, [x, 3], [x + 1.5, 7]);
    dot(ctx, x + 2, 7 - ((t * 5 + x * 3 + 60) % 14), 0.7);
  }
}

function gear(ctx, r, turn) {
  ctx.beginPath();
  for (let i = 0; i < 32; i++) {
    const a = turn + (i / 32) * TAU;
    const rr = i % 4 < 2 ? r : r * 0.78;
    ctx.lineTo(rr * Math.cos(a), rr * Math.sin(a));
  }
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, TAU);
  ctx.stroke();
}

export const ROOM_PROPS = {
  pilots: { left: pods, right: pods },

  armory: {
    left(ctx) { // a rack of shells
      line(ctx, [-14, 9], [14, 9]);
      line(ctx, [-14, 2], [14, 2]);
      for (let x = -11; x <= 11; x += 5.5) {
        ctx.beginPath();
        ctx.moveTo(x - 1.7, 9);
        ctx.lineTo(x - 1.7, -4);
        ctx.quadraticCurveTo(x, -11, x + 1.7, -4);
        ctx.lineTo(x + 1.7, 9);
        ctx.stroke();
      }
    },
    right(ctx, t) { // the vending machine with a cannon taped to it
      ctx.strokeRect(-6, -9, 15, 18);
      ctx.strokeRect(-4, -7, 7, 10);
      for (let i = 0; i < 6; i++) {
        if (hash(i, Math.floor(t * 1.5)) > 0.35) ctx.fillRect(-3 + (i % 2) * 3, -6 + Math.floor(i / 2) * 3, 2, 1.6);
      }
      ctx.strokeRect(-15, -4, 9, 4);
      line(ctx, [-9, -6], [-7, 2]);
      line(ctx, [-3, 6], [6, 6]);
    },
  },

  engine: {
    left(ctx, t) {
      ctx.translate(-5, 1);
      gear(ctx, 8, t * 0.8);
      ctx.translate(12.5, -3);
      gear(ctx, 5.5, -t * 1.16);
    },
    right(ctx, t) { // an engine bell on the test stand
      ctx.strokeRect(-14, -5, 11, 10);
      line(ctx, [-3, -3], [3, -7], [3, 7], [-3, 3]);
      line(ctx, [-11, 5], [-13, 9]);
      line(ctx, [-6, 5], [-4, 9]);
      const flame = 7 + Math.sin(t * 23) * 2 + Math.sin(t * 37) * 1.5;
      ctx.beginPath();
      ctx.moveTo(4, -4);
      ctx.lineTo(4 + flame, 0);
      ctx.lineTo(4, 4);
      ctx.fill();
    },
  },

  sink: {
    left(ctx, t) { // the sink Procurement sent, still dripping
      line(ctx, [-13, -1], [13, -1]);
      line(ctx, [-11, -1], [-9, 6], [9, 6], [11, -1]);
      line(ctx, [0, 6], [0, 9], [6, 9]);
      ctx.beginPath(); // the tap
      ctx.moveTo(7, -1);
      ctx.lineTo(7, -6);
      ctx.quadraticCurveTo(7, -9, 3, -9);
      ctx.quadraticCurveTo(0, -9, 0, -6);
      ctx.stroke();
      line(ctx, [5, -4], [9, -4]);
      const k = (t * 0.7) % 1;
      if (k < 0.6) dot(ctx, 0, -5 + (k / 0.6) ** 2 * 9, 1);
    },
    right(ctx, t) { // the cannon, finned, with the heat coming off it
      ctx.strokeRect(-14, 0, 10, 8);
      ctx.strokeRect(-4, 2, 18, 4);
      for (let x = -1; x <= 11; x += 4) line(ctx, [x, 0], [x, 8]);
      ctx.save();
      ctx.strokeStyle = DECKS.propAccent;
      for (const x of [-1, 5, 11]) {
        ctx.beginPath();
        for (let y = -2; y >= -9; y -= 1) ctx.lineTo(x + Math.sin(y * 0.9 + t * 4 + x) * 1.3, y);
        ctx.stroke();
      }
      ctx.restore();
    },
  },

  coffee: {
    left(ctx, t) { // the coffee maker, with a hose where the filter goes
      line(ctx, [8, 9], [-9, 9], [-9, -9], [8, -9], [8, -4], [-3, -4], [-3, 9]);
      line(ctx, [-1, -1], [0, 7], [6, 7], [7, -1], [-1, -1]); // the jug
      line(ctx, [7, 0], [10, 1], [9, 5], [6.4, 5]);
      ctx.fillRect(0.3, 3.5, 5.6, 3);
      const k = (t * 0.9) % 1;
      dot(ctx, 3, -3 + k * 6, 0.8);
      line(ctx, [-9, -6], [-14, -6], [-14, 9]);
      if (t % 1.6 < 0.8) ctx.fillRect(-7, -7, 2, 2); // it still thinks it's brewing
    },
    right(ctx, t) { // the radiator fan, and a gauge
      ctx.strokeRect(-14, -9, 18, 18);
      ctx.beginPath();
      ctx.arc(-5, 0, 7.5, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = t * 3 + (i / 4) * TAU;
        line(ctx, [-5, 0], [-5 + Math.cos(a) * 6.5, Math.sin(a) * 6.5], [-5 + Math.cos(a + 0.6) * 5, Math.sin(a + 0.6) * 5], [-5, 0]);
      }
      ctx.strokeRect(9, -9, 4, 14);
      ctx.beginPath();
      ctx.arc(11, 7, 2.6, 0, TAU);
      ctx.stroke();
      const h = 6 + Math.sin(t * 0.8) * 3;
      ctx.fillRect(10.2, 5 - h, 1.6, h);
      dot(ctx, 11, 7, 1.4);
    },
  },

  magnet: {
    left(ctx) {
      ctx.beginPath(); // horseshoe, open to the right
      ctx.moveTo(8, -8);
      ctx.lineTo(-2, -8);
      ctx.arc(-2, 0, 8, -Math.PI / 2, Math.PI / 2, true);
      ctx.lineTo(8, 8);
      ctx.lineTo(8, 4);
      ctx.lineTo(-2, 4);
      ctx.arc(-2, 0, 4, Math.PI / 2, -Math.PI / 2);
      ctx.lineTo(8, -4);
      ctx.closePath();
      ctx.stroke();
      ctx.fillRect(5, -8, 3, 4);
      ctx.fillRect(5, 4, 3, 4);
    },
    right(ctx, t) { // the forks
      [-6, 0, 6].forEach((y, i) => {
        const x = Math.sin(t * 1.3 + i * 2) * 2;
        line(ctx, [x + 12, y], [x - 4, y]);
        for (const p of [-1.8, 0, 1.8]) line(ctx, [x - 4, y + p], [x - 10, y + p]);
        line(ctx, [x - 4, y - 1.8], [x - 4, y + 1.8]);
      });
    },
  },

  gravity: {
    left(ctx, t) { // Geoffrey II
      for (const [r, speed] of [[9, 0.7], [6, -1.1]]) {
        const a = t * speed;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(0, 0, r, a + (i / 3) * TAU, a + (i / 3) * TAU + 1.4);
          ctx.stroke();
        }
      }
      dot(ctx, 0, 0, 2 + Math.sin(t * 3) * 0.5);
    },
    right(ctx, t) { // loose change, spiralling in
      for (let i = 0; i < 6; i++) {
        const k = (t * 0.25 + i / 6) % 1;
        const a = i * 1.9 + k * 5;
        dot(ctx, Math.cos(a) * 14 * (1 - k), Math.sin(a) * 8.5 * (1 - k), 1.2);
      }
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, TAU);
      ctx.stroke();
    },
  },

  earplugs: {
    left(ctx, t) { // a small wormhole, wearing them
      for (const [r, speed] of [[7.5, 1.6], [4.5, -2.2]]) {
        for (let i = 0; i < 3; i++) {
          const a = t * speed + (i / 3) * TAU;
          ctx.beginPath();
          ctx.arc(0, 0, r, a, a + 1.5);
          ctx.stroke();
        }
      }
      for (const side of [-1, 1]) {
        ctx.fillRect(side * 11 - 3, -2, 6, 4);
        line(ctx, [side * 14.5, -3.5], [side * 14.5, 3.5]);
      }
    },
    right(ctx, t) { // a rock, saying no
      line(ctx, [-13, 2], [-10, -3], [-4, -4], [0, 0], [-1, 6], [-7, 9], [-12, 7], [-13, 2]);
      const say = Math.sin(t * 2.5) > -0.4;
      if (!say) return;
      line(ctx, [3, -3], [3, -9], [7, -3], [7, -9]);
      ctx.beginPath();
      ctx.arc(12, -6, 3, 0, TAU);
      ctx.stroke();
      line(ctx, [1, -0.5], [3.5, -1.2]);
    },
  },

  hourglass: {
    left(ctx, t) {
      line(ctx, [-7, -9], [7, -9]);
      line(ctx, [-7, 9], [7, 9]);
      line(ctx, [-5, -9], [-5, -5], [-0.8, 0], [-5, 5], [-5, 9]);
      line(ctx, [5, -9], [5, -5], [0.8, 0], [5, 5], [5, 9]);
      const k = (t * 0.12) % 1;
      const top = 4 * k; // sand left above, and heaped below
      ctx.beginPath();
      ctx.moveTo(-4.2 + top * 0.8, -5 + top);
      ctx.lineTo(4.2 - top * 0.8, -5 + top);
      ctx.lineTo(0, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-4, 8.5);
      ctx.lineTo(0, 8.5 - 5 * k);
      ctx.lineTo(4, 8.5);
      ctx.fill();
      ctx.fillRect(-0.4, 0, 0.8, 8);
    },
    right(ctx, t) { // a wall clock, running backwards
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        ctx.fillRect(Math.cos(a) * 6.8 - 0.4, Math.sin(a) * 6.8 - 0.4, 0.8, 0.8);
      }
      line(ctx, [Math.cos(-t) * 5.5, Math.sin(-t) * 5.5], [0, 0], [Math.cos(-t / 12) * 3.5, Math.sin(-t / 12) * 3.5]);
    },
  },

  torch: {
    left(ctx, t) { // the beam, on its stand
      line(ctx, [-13, 9], [-9, 1], [-5, 9]);
      ctx.strokeRect(-15, -4, 13, 5);
      line(ctx, [-2, -3], [3, -1.5], [-2, 0]);
      ctx.save();
      ctx.strokeStyle = DECKS.propAccent;
      ctx.globalAlpha *= 0.6 + 0.4 * Math.sin(t * 31);
      line(ctx, [4, -1.5], [15, -1.5]);
      ctx.restore();
    },
    right(ctx, t) { // a slab of wreck, with sparks where it's being cut
      line(ctx, [-6, -9], [9, -7], [13, 3], [6, 9], [-6, 8], [-3, 2], [-7, -1], [-6, -9]);
      line(ctx, [2, -8], [4, 0], [1, 8.5]);
      const tick = Math.floor(t * 14);
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(-7 - hash(i, tick) * 7, -1 + (hash(i, tick + 5) - 0.5) * 12, 1.2, 1.2);
      }
    },
  },

  bubble: {
    left(ctx, t) { // the slab of cathedral wall, its rose window still in it, and a ball bouncing off
      line(ctx, [-15, 9], [-15, -5], [-10, -9.5], [-5, -5], [-5, 9], [-15, 9]);
      ctx.beginPath();
      ctx.arc(-10, -2, 3, 0, TAU);
      ctx.stroke();
      line(ctx, [-13, -2], [-7, -2]);
      line(ctx, [-10, -5], [-10, 1]);
      line(ctx, [-15, 5], [-5, 5]);
      const k = Math.abs(((t * 0.8) % 2) - 1); // 0 at the wall
      dot(ctx, -3.4 + k * 16, 6 - Math.sin(k * Math.PI / 2) * 11, 1.5);
      if (k < 0.15) line(ctx, [-2.5, 2], [-0.5, 0.5]);
    },
    right(ctx, t) { // a model Rusty Lemon in a wobbling bubble, on a stand
      line(ctx, [0, -5.5], [3.2, 2.5], [0, 1], [-3.2, 2.5], [0, -5.5]);
      line(ctx, [-5, 9.5], [5, 9.5]);
      line(ctx, [0, 9.5], [0, 7]);
      ctx.save();
      ctx.strokeStyle = DECKS.propAccent;
      ctx.beginPath();
      ctx.ellipse(0, -1, 8 + Math.sin(t * 2.2) * 0.5, 8 - Math.sin(t * 2.2) * 0.5, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
      const a = t * 0.7; // a glint going round it
      dot(ctx, Math.cos(a) * 6, -1 + Math.sin(a) * 6, 0.8);
    },
  },

  timeline: {
    left(ctx, t) { // a piggy bank, with the money leaving by the slot
      ctx.beginPath();
      ctx.ellipse(-1, 3, 8.5, 5, 0, 0, TAU);
      ctx.stroke();
      line(ctx, [7, 1], [10.5, 1], [10.5, 5], [7, 5]); // snout
      line(ctx, [4, -1], [6, -4], [7, 0]);
      for (const x of [-6, -3, 2, 5]) line(ctx, [x, 7], [x, 9.5]);
      line(ctx, [-9.5, 2], [-12, 0], [-11, -2]);
      dot(ctx, 5, 1.5, 0.7);
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.45 + i / 3) % 1;
        ctx.save();
        ctx.globalAlpha *= 1 - k;
        dot(ctx, -1 + Math.sin(k * 7 + i) * 1.5, -2.5 - k * 6.5, 1.4);
        ctx.restore();
      }
    },
    right(ctx, t) { // a desk calendar whose pages turn backwards
      ctx.strokeRect(-9, -6, 18, 15);
      line(ctx, [-9, -2], [9, -2]);
      for (const x of [-5, 5]) line(ctx, [x, -8.5], [x, -4.5]);
      const day = 27 - Math.floor(t * 0.8) % 28; // days left on the page
      for (let i = 0; i < day; i++) ctx.fillRect(-7.2 + (i % 7) * 2.2, 0 + Math.floor(i / 7) * 2.2, 1.2, 1.2);
      const k = (t * 0.8) % 1; // the page coming back down
      if (k < 0.5) line(ctx, [-9, -6], [-9 + k * 4, -10 + k * 8], [9 + k * 2, -10 + k * 8], [9, -6]);
    },
  },

  nursery: {
    left(ctx, t) { // the incubator: eggs on a blanket under a glass dome, one of them restless
      line(ctx, [-14, 9], [14, 9]);
      ctx.strokeRect(-12, 5, 24, 4);
      ctx.beginPath();
      ctx.moveTo(-11, 5);
      ctx.quadraticCurveTo(-11, -9, 0, -9);
      ctx.quadraticCurveTo(11, -9, 11, 5);
      ctx.stroke();
      const kick = Math.sin(t * 0.9) > 0.6 ? Math.sin(t * 26) * 0.8 : 0;
      [-6.5, 0, 6.5].forEach((x, i) => {
        ctx.beginPath();
        ctx.ellipse(x + (i === 1 ? kick : 0), 0.8, 2.6, 3.8, 0, 0, TAU);
        ctx.stroke();
      });
      ctx.save(); // something looking out of the middle one
      ctx.globalAlpha *= 0.55 + 0.45 * Math.sin(t * 2);
      dot(ctx, kick, 0.8, 1.1);
      ctx.restore();
    },
    right(ctx, t) { // the cat, sitting on an egg, and a hatchling flying rings round them
      ctx.beginPath();
      ctx.ellipse(0, 6, 5.5, 3.6, 0, 0, TAU);
      ctx.stroke();
      ctx.beginPath(); // haunches and back
      ctx.moveTo(-6, 4);
      ctx.quadraticCurveTo(-7, -2, -1, -3);
      ctx.lineTo(3, -2);
      ctx.quadraticCurveTo(6, 0, 5, 4);
      ctx.stroke();
      line(ctx, [1.5, -3], [1.2, -8.5], [3, -6.8], [5, -6.8], [6.8, -8.5], [6.5, -4], [4, -2.4], [1.5, -3]);
      const wag = Math.sin(t * 1.6) * 2;
      ctx.beginPath();
      ctx.moveTo(-6, 3);
      ctx.quadraticCurveTo(-11, 3, -10 + wag * 0.5, -2 + wag);
      ctx.stroke();
      const a = t * 1.7;
      const x = Math.cos(a) * 12.5, y = Math.sin(a) * 6.5 - 1;
      const c = -Math.sin(a), s = Math.cos(a); // the way it's going
      ctx.beginPath();
      ctx.moveTo(x + c * 2.6, y + s * 2.6);
      ctx.lineTo(x - c * 1.6 - s * 1.7, y - s * 1.6 + c * 1.7);
      ctx.lineTo(x - c * 1.6 + s * 1.7, y - s * 1.6 - c * 1.7);
      ctx.fill();
    },
  },
};

// ── The dock pane ───────────────────────────────────────────────────────────

// Space behind the station. Drawn separately from the station so a later backdrop can
// change it (see FUTURE.md). `x, y, w, h` is the pane.
export function drawDockBackdrop(ctx, { x, y, w, h }) {
  const D = DOCK_ART;
  ctx.save();
  ctx.fillStyle = D.space;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = D.star;
  for (let i = 0; i < D.stars; i++) {
    ctx.globalAlpha = 0.15 + hash(i, 4) * 0.5;
    ctx.fillRect(x + hash(i, 1) * w, y + hash(i, 2) * h, 1.2, 1.2);
  }
  ctx.globalAlpha = 1;
  const { cx, cy, r, colors } = D.planet;
  const limb = ctx.createRadialGradient(x + cx, y + cy, r * 0.8, x + cx, y + cy, r);
  colors.forEach(([at, color]) => limb.addColorStop(at, color));
  ctx.fillStyle = limb;
  dot(ctx, x + cx, y + cy, r);
  ctx.restore();
}

// The station from outside, its hub centred on (cx, cy). The clamps at the end of its
// docking arm close around a ship at STATION.dockX.
export function drawDockStation(ctx, cx, cy, t) {
  const D = DOCK_ART;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin  = 'round';
  ctx.lineCap   = 'butt';
  ctx.lineWidth = 1;

  // Truss, and two pairs of solar wings.
  box(ctx, -3, -62, 6, 124, D.truss, D.dimLine);
  ctx.lineWidth = 0.7;
  for (let y = -62; y < 62; y += 6) line(ctx, [-3, y], [3, Math.min(62, y + 6)]);
  for (const y of [-60, 40]) {
    for (const x of [-42, 7]) {
      ctx.lineWidth = 1;
      box(ctx, x, y, 35, 20, D.solar, D.solarFrame);
      ctx.strokeStyle = D.solarGrid;
      ctx.lineWidth   = 0.7;
      for (let i = 1; i < 5; i++) line(ctx, [x + i * 7, y], [x + i * 7, y + 20]);
      line(ctx, [x, y + 10], [x + 35, y + 10]);
    }
  }

  // Habitat ring: its far half passes behind the hub, its near half in front.
  const { rx, ry, tube } = D.ring;
  const ring = (from, to) => {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, from, to);
    ctx.lineWidth   = tube;
    ctx.strokeStyle = D.line;
    ctx.stroke();
    ctx.lineWidth   = tube - 2;
    ctx.strokeStyle = D.hull;
    ctx.stroke();
  };
  ring(Math.PI, TAU);

  ctx.lineWidth = 1;
  box(ctx, -11, -26, 22, 52, D.hull, D.line);
  box(ctx, -7, -34, 14, 8, D.hull, D.line);
  box(ctx, -7, 26, 14, 8, D.hull, D.line);
  ctx.strokeStyle = D.dimLine;
  for (const y of [-16, 16]) line(ctx, [-11, y], [11, y]);
  ctx.fillStyle = D.window;
  for (let i = 0; i < 8; i++) {
    ctx.globalAlpha = hash(i, Math.floor(t / D.windowTime + hash(i, 7))) > 0.25 ? 0.95 : 0.2;
    ctx.fillRect(-7.5 + (i % 4) * 4.4, i < 4 ? -22 : 20, 2.2, 2.6);
  }
  ctx.globalAlpha = 1;

  // Dish.
  ctx.strokeStyle = D.line;
  line(ctx, [0, -34], [0, -41]);
  ctx.fillStyle = D.hull;
  ctx.beginPath();
  ctx.arc(1, -45, 6, 0.2, Math.PI * 0.95);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Docking arm and clamps.
  box(ctx, 10, -4, 44, 8, D.hull, D.line);
  box(ctx, 50, -11, 6, 22, D.clamp, D.line);
  box(ctx, 56, -10, 8, 3, D.clamp, D.line);
  box(ctx, 56, 7, 8, 3, D.clamp, D.line);

  ring(0, Math.PI);
  // Lit windows drift round the ring as it turns.
  ctx.fillStyle = D.window;
  for (let i = 0; i < D.ringWindows; i++) {
    const a = ((i / D.ringWindows + t * D.ringSpin) % 1) * Math.PI;
    ctx.globalAlpha = 0.9 * Math.min(1, Math.sin(a) * 2.5);
    ctx.fillRect(rx * Math.cos(a) - 1.2, ry * Math.sin(a) - 1.2, 2.6, 2.2);
  }
  ctx.globalAlpha = 1;

  for (const { x, y, color, phase } of D.navLights) {
    if ((t + phase) % D.navPeriod > D.navOn) continue;
    ctx.fillStyle   = color;
    ctx.shadowColor = color;
    ctx.shadowBlur  = 6;
    dot(ctx, x, y, 1.6);
  }
  ctx.restore();
}
