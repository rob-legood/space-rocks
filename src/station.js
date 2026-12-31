// The space station between levels: docking, the story window, the upgrade doors and the
// room-intro window. A mixin: its methods run as part of Game and share its state (`this`),
// which Game._resetGame initialises.

import { CANVAS, HUD, COIN, WORMHOLE, STATION, SHOP, ROOM_INTRO, REWIND, ENDING } from './config.js';
import UPGRADES from './upgrades.json';
import { getLevel } from './levels.js';
import { Ship } from './entities/ship.js';
import { StationScene, doorRect, hullRect, drawDockBackdrop, drawDockStation } from './station-scene.js';
import { PortalRoom } from './portal.js';
import { dialogPrompt, paginateLines, wrapText } from './utils/canvas.js';
import { keyHint } from './utils/prompts.js';
import { stopSalvageHum, playMenuNav, playMenuSelect, playMenuDeny, playDoorOpen, playDoorBuzz, playBayRumble, stopThrust } from './audio.js';
import { playMusic } from './music.js';

export const LAUNCH_DOOR = -1; // _doorIndex when the dock pane (LAUNCH) is selected, above the door grid

export const withStation = (Base) => class extends Base {
  // storytext: what the transmission window says; the level's own unless a rewind brought us here.
  _startStation(storytext = this._levelStory()) {
    stopThrust();
    stopSalvageHum();
    playMusic('station');
    this._wasThrusting    = false;
    this._stationPhase    = 'docking';
    this._stationTimer    = 0;
    this._storyText       = storytext;
    this._storyOpen       = !!storytext;
    this._storyPage       = 0;
    this._storyPages      = 1;
    this._doorIndex       = LAUNCH_DOOR;
    this._doorConfirm     = null;
    this._doorAnims       = {};
    this._doorFlickers    = {};
    this._bayOpenT        = null;
    this._shopMessage     = null;
    this._roomIntro       = null;
    this._roomIntroQueue  = [];
    this._scene           = new StationScene(this._level);
    this._portalRoom      = new PortalRoom();
    this.ship.vel  = { x: 0, y: 0 };
    this.ship.dead = false;
    this._state    = 'station';
  }

  // The level's story text, or the version for a Captain who has been paid by an earlier one.
  // storytextPortal replaces its last paragraph once DO NOT OPEN. EVER. has been opened.
  _levelStory() {
    const { storytext, storytextAgain, storytextPortal } = getLevel(this._level);
    const text = (this._headStart && storytextAgain) || storytext;
    if (!storytextPortal || !this._portalOpened) return text;
    return text.slice(0, text.lastIndexOf('\n\n') + 2) + storytextPortal;
  }

  // ── Station upgrade doors ─────────────────────────────────────────────────
  // A LAUNCH door over a SHOP.cols × SHOP.rows grid. Each door names its grid `slot`
  // (upgrades.json); empty slots are ?????? placeholders. See UPGRADE.md.
  _doorAt(slot) {
    return UPGRADES.doors.find(d => d.slot === slot) ?? null;
  }

  // A door becomes available once its unlockLevel is cleared: at the station before the next level.
  // In the dev sandbox (level 0) they all are. A run with a head start has level 2's doors
  // and PAY IT BACKWARD from the start.
  _isDoorAvailable(door) {
    if (!door) return false;
    if (this._headStart && (door.persists || door.unlockLevel === 1)) return true;
    return this._level === 0 || this._level > door.unlockLevel;
  }

  // Starting a run part-way (?level=N, the jump picker, the sandbox): a door with a `locked`
  // value that an earlier visit could have opened starts open, as in any real run.
  _openBasicDoors() {
    for (const door of UPGRADES.doors) {
      if (door.locked === undefined) continue;
      if (this._level === 0 || this._level > door.unlockLevel + 1) this._paidDoors[door.id] = true;
    }
  }

  _isDoorOpen(door) {
    return !!door && !!this._revealedDoors[door.id] && (!door.unlockCost || !!this._paidDoors[door.id]);
  }

  // Name every door that has become available. When `animate`, each one powers on with a
  // halogen flicker (staggered in grid order) and free doors then slide open; otherwise
  // they simply appear (open if free). Pay-to-open doors show their price.
  _revealDoors(animate) {
    let delay = 0;
    let flickerDelay = 0;
    const newDoors = UPGRADES.doors
      .filter(door => !this._revealedDoors[door.id] && this._isDoorAvailable(door))
      .sort((a, b) => a.slot - b.slot);
    // The first doors ever: the bay blast door rumbles open, and they light up after it.
    if (animate && newDoors.length && this._bayClosed()) {
      this._bayOpenT = 0;
      flickerDelay = SHOP.bayOpenDuration + SHOP.bayBeat;
      playBayRumble(SHOP.bayOpenDuration);
    }
    for (const door of newDoors) {
      this._revealedDoors[door.id] = true;
      if (!animate) continue;
      this._doorFlickers[door.id] = -flickerDelay;
      const portalOpen = door.type === 'portal' && this._isDoorOpen(door); // since an earlier run
      if (!door.unlockCost || portalOpen) {
        // Panels part once the light is on, and no sooner than the open stagger.
        this._doorAnims[door.id] = -Math.max(delay, flickerDelay + this._flickerLitTime());
        delay += SHOP.openStagger;
        if (!portalOpen) this._queueRoomIntro(door);
      }
      flickerDelay += SHOP.flickerStagger;
    }
    if (delay > 0) playDoorOpen();
  }

  // The bay blast door is (at least partly) in the way: no door has been revealed yet,
  // or it's still sliding open.
  _bayClosed() {
    return this._bayOpenT !== null || !UPGRADES.doors.some(d => this._revealedDoors[d.id]);
  }

  // How far the bay blast door is open, 0–1 (eased), or null once it's out of the way.
  _bayOpenness() {
    if (this._bayOpenT === null) return this._bayClosed() ? 0 : null;
    const k = Math.min(1, this._bayOpenT / SHOP.bayOpenDuration);
    return k * k * (3 - 2 * k); // smoothstep: heavy to start, heavy to stop
  }

  // s from the start of a door's flicker until it reaches full glow.
  _flickerLitTime() {
    return SHOP.flickerPattern.reduce((sum, [d]) => sum + d, 0) + SHOP.flickerRise;
  }

  // A door's power-on flicker at this moment: { lit, glow }, or null when it isn't
  // flickering. lit false: the light is off and the door draws as ??????. glow 0–1 is
  // the white halo drawn over the door.
  _doorFlicker(door) {
    const t = door && this._doorFlickers[door.id];
    if (t === undefined || t === null) return null;
    if (t < 0) return { lit: false, glow: 0 };
    let at = 0;
    for (const [d, level] of SHOP.flickerPattern) {
      at += d;
      if (t < at) return { lit: level > 0, glow: level };
    }
    const lastLevel = SHOP.flickerPattern[SHOP.flickerPattern.length - 1][1];
    if (t < at + SHOP.flickerRise) {
      const k = (t - at) / SHOP.flickerRise;
      return { lit: true, glow: lastLevel + (1 - lastLevel) * k };
    }
    at += SHOP.flickerRise + SHOP.flickerHold;
    if (t < at) return { lit: true, glow: 1 };
    const k = Math.min(1, (t - at) / SHOP.flickerFade);
    return { lit: true, glow: (1 - k) * (1 - k) }; // eases out
  }

  // What SPACE on an open door buys, as the door shows it: `level` is where it stands now
  // (line 2) and `next` what `cost` buys (line 3). next is null when there's nothing left
  // to buy, and `done` says what line 3 shows instead. The actual stat values stay hidden.
  _doorOffer(door) {
    if (door.type === 'life') {
      const level = `${this._lives} ${this._lives === 1 ? door.item : door.items}`;
      if (this._lives >= SHOP.maxLives) return { level, next: null, done: `MAX ${door.items.toUpperCase()}` };
      return { level, next: `+1 ${door.item}`, cost: SHOP.lifeBaseCost + SHOP.lifeCostStep * this._lifePurchases };
    }
    if (door.type === 'rewind') {
      if (this._rewindReady) return { ...SHOP.rewindReady, next: null };
      const n    = Math.max(0, this._rewindsUsed - 1);
      const last = door.recharge.length - 1;
      return { ...SHOP.rewindUsed, cost: door.recharge[Math.min(n, last)] + REWIND.priceStep * Math.max(0, n - last) };
    }
    const tier = this._upgradeState[door.id] ?? 0;
    // A single purchase is bought by opening its door, so an open one is always owned.
    if (door.type === 'single') return { level: SHOP.ownedText, next: null, done: SHOP.ownedLabel };
    const level = `${SHOP.levelWord} ${tier + 1}`; // tier 0 (the free default) is Level 1
    if (tier >= door.levels.length - 1) return { level, next: null, done: SHOP.maxLabel };
    return { level, next: `${SHOP.levelWord} ${tier + 2}`, cost: door.costs[tier + 1] };
  }

  // Arrow keys move between doors (?????? ones too); up from the top row reaches LAUNCH.
  _updateDoors(left, right) {
    const { cols, rows } = SHOP;
    const up   = this.input.consumeUp();
    const down = this.input.consumeDown();
    const fire = this.input.consumeFire();
    const before = this._doorIndex;
    if (this._doorIndex === LAUNCH_DOOR) {
      if (down && !this._bayClosed()) this._doorIndex = this._doorCol; // the sealed bay blocks the grid
    } else {
      let r = Math.floor(this._doorIndex / cols);
      let c = this._doorIndex % cols;
      if (left)  c = (c - 1 + cols) % cols;
      if (right) c = (c + 1) % cols;
      if (down && r < rows - 1) r += 1;
      if (up) r -= 1;
      if (r < 0) {
        this._doorCol   = c;
        this._doorIndex = LAUNCH_DOOR;
      } else {
        this._doorIndex = r * cols + c;
      }
    }
    if (this._doorIndex !== before) {
      this._doorConfirm = null;
      playMenuNav();
    }
    if (!fire) return;
    if (this._doorIndex === LAUNCH_DOOR) {
      playMenuSelect();
      this._stationPhase   = 'launching';
      this._stationTimer   = 0;
      this._roomIntro      = null;
      this._roomIntroQueue = [];
      return;
    }
    this._selectDoor(this._doorAt(this._doorIndex));
  }

  _selectDoor(door) {
    if (!door || !this._revealedDoors[door.id]) {
      this._setShopMessage(SHOP.notAvailable);
      playMenuDeny();
      return;
    }
    if (!this._isDoorOpen(door)) {
      // Pay-to-open: the first SPACE asks, the second buys.
      if (this._doorConfirm !== door.id) {
        this._doorConfirm = door.id;
        this._shopMessage = null;
        playMenuNav();
        return;
      }
      this._doorConfirm = null;
      if (this._spend(door.name, door.unlockCost)) {
        this._paidDoors[door.id] = true;
        if (door.persists) this._syncTimeline();
        if (door.type === 'rewind') this._rewindReady = true; // opening it buys the first one
        this._doorAnims[door.id] = 0;
        playDoorOpen();
        if (door.type === 'portal') this._openPortal();
        else this._showRoomIntro(door);
      }
      return;
    }
    if (door.type === 'portal') { // nothing in there is for sale
      this._setShopMessage(door.message);
      playMenuDeny();
      return;
    }
    const offer = this._doorOffer(door);
    if (offer.next === null) { playMenuDeny(); return; }
    if (!this._spend(door.name, offer.cost)) return;
    if (door.type === 'life') {
      this._lives += 1;
      this._lifePurchases += 1;
    } else if (door.type === 'rewind') {
      this._rewindReady = true;
    } else {
      this._upgradeState[door.id] = (this._upgradeState[door.id] ?? 0) + 1;
      if (door.persists) this._syncTimeline();
    }
  }

  // Pays `cost` if the player can afford it; otherwise shows how much is missing.
  _spend(name, cost) {
    if (this._score >= cost) {
      this._score -= cost;
      playMenuSelect();
      return true;
    }
    const sym = HUD.scoreSymbol;
    this._setShopMessage(`${name} COSTS ${sym}${cost}. YOU NEED ${sym}${cost - this._score} MORE.`);
    playMenuDeny();
    return false;
  }

  // ── Room intro window ─────────────────────────────────────────────────────
  // A door bought open replaces whatever intro is showing; doors that open together on
  // arrival take turns. See ROOM_INTRO in config.js.
  _showRoomIntro(door) {
    if (!door.intro) return;
    this._roomIntro = { door, age: 0, leaving: 0 };
  }

  _queueRoomIntro(door) {
    if (!door.intro) return;
    if (this._roomIntro) this._roomIntroQueue.push(door);
    else this._showRoomIntro(door);
  }

  // Stays while the cursor is on its door and until the reading time is up, then fades out.
  // Coming back to the door while it fades brings it back.
  _updateRoomIntro(dt) {
    const intro = this._roomIntro;
    if (!intro) return;
    intro.age += dt;
    const readFor  = ROOM_INTRO.minTime + intro.door.intro.length * ROOM_INTRO.perChar;
    const watching = this._doorAt(this._doorIndex) === intro.door;
    if (intro.age < readFor || watching) { intro.leaving = 0; return; }
    intro.leaving += dt;
    if (intro.leaving < ROOM_INTRO.fadeOut) return;
    this._roomIntro = null;
    const next = this._roomIntroQueue.shift();
    if (next) this._showRoomIntro(next);
  }

  // 0–1: how much of the window is showing (the title block shows through the rest).
  _roomIntroAlpha() {
    const intro = this._roomIntro;
    if (!intro) return 0;
    return Math.min(1, intro.age / ROOM_INTRO.fadeIn) * (1 - intro.leaving / ROOM_INTRO.fadeOut);
  }

  _renderRoomIntro(ctx, alpha) {
    const R = ROOM_INTRO;
    const { door } = this._roomIntro;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle   = R.bg;
    ctx.fillRect(R.x, R.y, R.w, R.h);
    ctx.strokeStyle = R.border;
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(R.x, R.y, R.w, R.h);

    const innerX = R.x + R.pad;
    const innerW = R.w - R.pad * 2;
    let   curY   = R.y + R.pad - 4;
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'top';
    ctx.font         = R.headerFont;
    ctx.fillStyle    = R.headerColor;
    ctx.fillText(R.header.replace('{name}', door.name), innerX, curY);
    curY += 20;
    ctx.strokeStyle = R.ruleColor;
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.moveTo(innerX, curY);
    ctx.lineTo(innerX + innerW, curY);
    ctx.stroke();
    curY += 10;

    // Shrink the font until the text fits, as the story panel does.
    const bottom = R.y + R.h - R.pad + 4;
    let size = R.fontSize;
    let lines, lineHeight;
    do {
      ctx.font   = `${size}px "Courier New", monospace`;
      lineHeight = Math.round(size * R.lineHeight);
      lines      = wrapText(ctx, door.intro, innerW);
    } while (curY + lines.length * lineHeight > bottom && --size >= R.fontMin);
    ctx.fillStyle = R.textColor;
    for (const line of lines) {
      ctx.fillText(line, innerX, curY);
      curY += lineHeight;
    }
    ctx.restore();
  }

  _setShopMessage(text) {
    this._shopMessage = { text, timer: SHOP.messageDuration };
  }

  _renderDoors(ctx) {
    const docked = this._stationPhase === 'docked';
    const { cols, rows } = SHOP;

    this._scene.drawInterior(ctx);
    for (let slot = 0; slot < cols * rows; slot++) {
      this._drawDoor(ctx, slot, docked && this._doorIndex === slot);
    }

    this._scene.drawCrew(ctx);

    const bay = this._bayOpenness();
    if (bay !== null) this._drawBayDoor(ctx, bay);

    if (docked) this._renderDoorStatus(ctx);
  }

  _drawDoor(ctx, slot, selected) {
    const door     = this._doorAt(slot);
    const flicker  = this._doorFlicker(door);
    // A door mid-flicker with its light off still looks unavailable.
    const revealed = !!door && !!this._revealedDoors[door.id] && !(flicker && !flicker.lit);
    const open     = revealed && this._isDoorOpen(door);
    const { x, y, w, h } = doorRect(slot);

    let openness = 0;
    if (open) {
      const t = this._doorAnims[door.id];
      const k = t === undefined ? 1 : Math.max(0, Math.min(1, t / SHOP.openDuration));
      openness = k * k * (3 - 2 * k); // smoothstep: panels ease out of and into the frame
    }

    const portal    = door?.type === 'portal';
    const lockColor = portal ? SHOP.portalColor : SHOP.lockedColor;
    const color = !revealed ? SHOP.hiddenColor
      : !open || portal ? lockColor
      : STATION.borderColor;

    ctx.save();
    ctx.fillStyle = revealed && !open ? SHOP.lockedFill : SHOP.hiddenFill;
    ctx.fillRect(x, y, w, h);
    if (open && openness > 0) {
      // Interior, revealed between the parting panels.
      const gap = (w / 2) * openness;
      ctx.beginPath();
      ctx.rect(x + w / 2 - gap, y, gap * 2, h);
      ctx.clip();
      if (portal) this._portalRoom.draw(ctx, { x, y, w, h });
      else this._drawRoomOffer(ctx, door, { x, y, w, h });
    }
    ctx.restore();

    this._drawDoorFrame(ctx, x, y, w, h, openness, selected ? SHOP.selectColor : color, selected, !(revealed && !open));

    // Pay-to-open doors: padlock and price on the closed panels.
    if (revealed && !open) {
      const cx = x + w / 2;
      ctx.save();
      ctx.strokeStyle = lockColor;
      ctx.fillStyle   = SHOP.lockedFill;
      ctx.lineWidth   = 1.5;
      const ly = y + h * 0.3; // top of the padlock body
      ctx.beginPath();
      ctx.arc(cx, ly, 5, Math.PI, 0);
      ctx.stroke();
      ctx.fillRect(cx - 8, ly, 16, 11);
      ctx.strokeRect(cx - 8, ly, 16, 11);
      ctx.font         = SHOP.costFont;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      const label = `${HUD.scoreSymbol}${door.unlockCost}`;
      const tw    = ctx.measureText(label).width;
      ctx.fillRect(cx - tw / 2 - 3, y + h * 0.75 - 9, tw + 6, 18);
      ctx.fillStyle = this._score >= door.unlockCost ? lockColor : SHOP.poorColor;
      ctx.fillText(label, cx, y + h * 0.75);
      ctx.restore();
    }

    // Name plate under the door.
    ctx.save();
    ctx.font         = SHOP.labelFont;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle    = selected ? SHOP.selectColor : revealed ? color : SHOP.hiddenColor;
    ctx.fillText(revealed ? door.name : SHOP.placeholder, x + w / 2, y + h + SHOP.labelGap);
    ctx.restore();

    if (flicker && flicker.glow > 0) this._drawDoorGlow(ctx, door, x, y, w, h, color, flicker.glow);
  }

  // The bay blast door over the whole interior, `openness` 0 (sealed) → 1: the top half
  // slides up and the bottom half down, clipped to the bay so they vanish into its frame.
  _drawBayDoor(ctx, openness) {
    const { x: X, y: Y, w: W, h: H } = hullRect();
    const half = H / 2;
    const slide = half * openness;

    // Shudder while it grinds open, dying away as it slows.
    let jy = 0;
    if (this._bayOpenT !== null) {
      const t = this._bayOpenT;
      jy = SHOP.bayJitter * (1 - openness) * (Math.sin(t * 73) + Math.sin(t * 41)) / 2;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(X, Y, W, H);
    ctx.clip();
    this._drawBayHalf(ctx, X, Y - slide + jy, W, half, true);
    this._drawBayHalf(ctx, X, Y + half + slide + jy, W, half, false);
    ctx.restore();
  }

  // One half of the bay blast door. `top`: the hazard band and label sit on its lower
  // (seam) edge; otherwise on its upper edge.
  _drawBayHalf(ctx, x, y, w, h, top) {
    const band = SHOP.bayStripeBand;
    const seamY = top ? y + h - band : y;  // top edge of the hazard band
    ctx.save();
    ctx.fillStyle = SHOP.bayFill;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = SHOP.bayColor;
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

    // Panelling: four bays of plating, a rib across the middle of the half.
    ctx.lineWidth = 1;
    ctx.beginPath();
    const inner = top ? { y0: y + 8, y1: seamY - 6 } : { y0: seamY + band + 6, y1: y + h - 8 };
    for (let i = 1; i < 4; i++) {
      const px = x + (w * i) / 4;
      ctx.moveTo(px, inner.y0);
      ctx.lineTo(px, inner.y1);
    }
    const midY = (inner.y0 + inner.y1) / 2;
    ctx.moveTo(x + 8, midY);
    ctx.lineTo(x + w - 8, midY);
    ctx.stroke();

    // Rivets along the outer edges.
    ctx.fillStyle = SHOP.bayColor;
    for (let rx = x + 14; rx < x + w - 8; rx += 36) {
      for (const ry of [inner.y0 - 3, inner.y1 + 3]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Hazard stripes on the seam edge.
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, seamY, w, band);
    ctx.clip();
    ctx.strokeStyle = SHOP.bayStripeColor;
    ctx.lineWidth   = 5;
    ctx.beginPath();
    for (let sx = x - band; sx < x + w + band; sx += 14) {
      ctx.moveTo(sx, seamY + band);
      ctx.lineTo(sx + band, seamY);
    }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = SHOP.bayColor;
    ctx.strokeRect(x, seamY, w, band);

    // Stencilled label: the bay's name above the seam, its status below.
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    const cx = x + w / 2;
    if (top) {
      ctx.font      = SHOP.bayLabelFont;
      const ty = (midY + inner.y1) / 2;
      const tw = ctx.measureText(SHOP.bayLabel).width;
      ctx.fillStyle = SHOP.bayFill;
      ctx.fillRect(cx - tw / 2 - 10, ty - 18, tw + 20, 36);
      ctx.fillStyle = SHOP.bayLabelColor;
      ctx.fillText(SHOP.bayLabel, cx, ty);
    } else {
      ctx.font = SHOP.baySubFont;
      const ty = (inner.y0 + midY) / 2;
      const label = `[ ${SHOP.baySubLabel} ]`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = SHOP.bayFill;
      ctx.fillRect(cx - tw / 2 - 8, ty - 11, tw + 16, 22);
      ctx.fillStyle = SHOP.baySubColor;
      ctx.fillText(label, cx, ty);
    }
    ctx.restore();
  }

  // An open door's room, and in it the power's name, its level and what the next one costs.
  _drawRoomOffer(ctx, door, { x, y, w, h }) {
    this._scene.drawRoom(ctx, door, { x, y, w, h });
    const offer = this._doorOffer(door);
    const cx = x + w / 2;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.font      = SHOP.doorFont;
    ctx.fillStyle = SHOP.nameColor;
    ctx.fillText(door.stat.replace('{value}', door.levels?.[this._upgradeState[door.id] ?? 0]), cx, y + h * 0.2);
    ctx.font      = SHOP.labelFont;
    ctx.fillStyle = SHOP.levelColor;
    ctx.fillText(offer.level, cx, y + h * 0.5);
    ctx.font = SHOP.costFont;
    if (offer.next === null) {
      ctx.fillStyle = SHOP.maxColor;
      ctx.fillText(offer.done, cx, y + h * 0.8);
    } else {
      ctx.fillStyle = this._score >= offer.cost ? COIN.color : SHOP.poorColor;
      ctx.fillText(`${HUD.scoreSymbol}${offer.cost} → ${offer.next}`, cx, y + h * 0.8);
    }
  }

  // The power-on glow over a door: a colour wash inside the frame, then the frame and
  // name plate redrawn white with a halo in the door's own colour, all at `glow` 0–1.
  _drawDoorGlow(ctx, door, x, y, w, h, color, glow) {
    ctx.save();
    ctx.globalAlpha = glow * SHOP.flickerWash;
    ctx.fillStyle   = color;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = glow;
    ctx.shadowColor = color;
    ctx.shadowBlur  = SHOP.flickerBlur * glow;
    ctx.strokeStyle = SHOP.flickerColor;
    ctx.lineWidth   = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.font         = SHOP.labelFont;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle    = SHOP.flickerColor;
    ctx.fillText(door.name, x + w / 2, y + h + SHOP.labelGap);
    ctx.restore();
  }

  // A cargo door: an outer frame and two panels that slide into the sides as
  // `openness` goes 0 → 1. The selected door gets a heavier frame and corner brackets.
  // `chevrons` is off for locked doors, whose padlock sits on the seam.
  _drawDoorFrame(ctx, x, y, w, h, openness, color, selected, chevrons = true) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth   = selected ? 2 : 1.5;
    ctx.strokeRect(x, y, w, h);

    const pw = (w / 2) * (1 - openness);
    if (pw > 0.5) {
      ctx.strokeStyle = selected ? color : SHOP.panelColor;
      ctx.lineWidth   = 1;
      for (const [px, dir] of [[x, 1], [x + w - pw, -1]]) {
        ctx.strokeRect(px + 2, y + 2, pw - 2, h - 4);
        // Ribs, and a chevron pointing at the seam.
        ctx.beginPath();
        for (const fy of [0.3, 0.7]) {
          ctx.moveTo(px + 6, y + h * fy);
          ctx.lineTo(px + pw - 4, y + h * fy);
        }
        const tip = dir > 0 ? px + pw - 6 : px + 6;
        if (chevrons && pw > 14) {
          ctx.moveTo(tip - dir * 5, y + h / 2 - 5);
          ctx.lineTo(tip, y + h / 2);
          ctx.lineTo(tip - dir * 5, y + h / 2 + 5);
        }
        ctx.stroke();
      }
    }

    if (selected) {
      const b = 6, o = 4;
      ctx.strokeStyle = color;
      ctx.lineWidth   = 2;
      ctx.beginPath();
      for (const [cx, cy, sx, sy] of [[x - o, y - o, 1, 1], [x + w + o, y - o, -1, 1],
                                       [x - o, y + h + o, 1, -1], [x + w + o, y + h + o, -1, -1]]) {
        ctx.moveTo(cx + sx * b, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + sy * b);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Bottom line: the pay-to-open prompt, else a message, else the key hint.
  _renderDoorStatus(ctx) {
    ctx.save();
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'bottom';
    const confirm = this._doorConfirm && UPGRADES.doors.find(d => d.id === this._doorConfirm);
    if (confirm) {
      ctx.font      = SHOP.messageFont;
      ctx.fillStyle = SHOP.lockedColor;
      const what = confirm.type === 'single' ? `BUY ${confirm.name}` : confirm.type === 'portal' ? 'OPEN IT ANYWAY' : `UNLOCK ${confirm.name} UPGRADES`;
      ctx.fillText(`${what} FOR ${HUD.scoreSymbol}${confirm.unlockCost}?  ${keyHint('SPACE/ENTER TO CONFIRM - ESC TO CANCEL')}`,
        CANVAS.width / 2, SHOP.statusY);
    } else if (this._shopMessage) {
      const { timer } = this._shopMessage;
      ctx.globalAlpha = Math.max(0, Math.min(1, (SHOP.messageDuration - timer) / SHOP.messageFade, timer / SHOP.messageFade));
      ctx.font      = SHOP.messageFont;
      ctx.fillStyle = SHOP.messageColor;
      ctx.fillText(this._shopMessage.text, CANVAS.width / 2, SHOP.statusY);
    } else {
      ctx.font      = SHOP.hintFont;
      ctx.fillStyle = SHOP.hintColor;
      ctx.fillText(keyHint(SHOP.hint), CANVAS.width / 2, SHOP.statusY);
    }
    ctx.restore();
  }

  _updateStation(dt, left, right) {
    this._scene.update(dt);
    const portal = UPGRADES.doors.find(d => d.type === 'portal');
    if (this._isDoorOpen(portal)) this._updatePortal(dt, portal);
    for (const id in this._doorAnims) {
      this._doorAnims[id] += dt;
      if (this._doorAnims[id] >= SHOP.openDuration) delete this._doorAnims[id];
    }
    if (this._bayOpenT !== null) {
      this._bayOpenT += dt;
      if (this._bayOpenT >= SHOP.bayOpenDuration) this._bayOpenT = null;
    }
    const flickerEnd = this._flickerLitTime() + SHOP.flickerHold + SHOP.flickerFade;
    for (const id in this._doorFlickers) {
      const before = this._doorFlickers[id];
      this._doorFlickers[id] += dt;
      // Its stagger wait just ended: the ballast buzz follows the flicker from here.
      if (before <= 0 && this._doorFlickers[id] > 0) {
        playDoorBuzz(SHOP.flickerPattern, SHOP.flickerRise, SHOP.flickerHold, SHOP.flickerFade);
      }
      if (this._doorFlickers[id] >= flickerEnd) delete this._doorFlickers[id];
    }
    if (this._shopMessage) {
      this._shopMessage.timer -= dt;
      if (this._shopMessage.timer <= 0) this._shopMessage = null;
    }
    this._updateRoomIntro(dt);
    // The story window is up from arrival; SPACE closes it, even mid-docking.
    // If docking finishes first, the station waits in 'storytext' until it's closed.
    if (this._stationPhase === 'docking' || this._stationPhase === 'storytext') {
      this.input.consumeUp();
      this.input.consumeDown();
      if (this.input.consumeFire() && this._storyOpen) {
        playMenuSelect();
        // SPACE turns the page; on the last page it closes the window.
        if (++this._storyPage >= this._storyPages) this._storyOpen = false;
      }
      if (this._stationPhase === 'docking') {
        this._stationTimer += dt;
        if (this._stationTimer < STATION.dockDuration) return;
        this._stationTimer = 0;
        this._stationPhase = 'storytext';
      }
      if (!this._storyOpen) {
        this._stationPhase = 'docked';
        this._revealDoors(true);
      }
      return;
    }

    if (this._stationPhase === 'docked') {
      this._updateDoors(left, right);
      return;
    }

    if (this._stationPhase === 'launching') {
      this.input.consumeFire();
      this.input.consumeUp();
      this.input.consumeDown();
      this._stationTimer += dt;
      if (this._stationTimer >= STATION.launchDuration) {
        this._startEntering();
      }
    }
  }

  // Returns ship state {x, y, angle, scale} in pane-local coordinates.
  _getStationShipState() {
    const { dockX, dockY, entryX, entryY, exitX, exitY, dockDuration } = STATION;
    const t = this._stationTimer;

    if (this._stationPhase === 'docking') {
      const p    = Math.min(t / dockDuration, 1);
      const ease = 1 - (1 - p) ** 2; // ease-out quad
      return {
        x: entryX + (dockX - entryX) * ease,
        y: entryY + (dockY - entryY) * ease,
        angle: Math.PI,
        scale: 1,
      };
    }

    if (this._stationPhase === 'docked' ||
        this._stationPhase === 'storytext') {
      return { x: dockX, y: dockY, angle: Math.PI, scale: 1 };
    }

    if (this._stationPhase === 'launching') {
      // Rotate nose from left (π) through up to right (2π≡0) over first 0.4s.
      const angleT = Math.min(t / 0.4, 1);
      const angle  = Math.PI + Math.PI * angleT;

      // Move from dock to exit wormhole over [0.3, 1.1].
      let x = dockX, y = dockY;
      if (t > 0.3) {
        const mt   = Math.min((t - 0.3) / 0.8, 1);
        const ease = mt * mt; // ease-in
        x = dockX + (exitX - dockX) * ease;
        y = dockY + (exitY - dockY) * ease;
      }

      // Shrink into wormhole over [0.9, 1.5].
      const scale = t > 0.9 ? Math.max(0, 1 - (t - 0.9) / 0.6) : 1;

      return { x, y, angle, scale };
    }

    return { x: dockX, y: dockY, angle: Math.PI, scale: 0 };
  }

  _drawPaneWormhole(ctx, cx, cy, openFactor, age) {
    if (openFactor <= 0) return;
    const r   = STATION.wormholeR * openFactor;
    const rot = age * WORMHOLE.rotSpeed;

    ctx.save();
    ctx.translate(cx, cy);

    for (let i = 0; i < 3; i++) {
      const a = rot + (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, a, a + Math.PI * 0.55);
      ctx.strokeStyle = WORMHOLE.outerColor;
      ctx.lineWidth   = 1.5;
      ctx.stroke();
    }
    for (let i = 0; i < 2; i++) {
      const a = -rot * 1.4 + i * Math.PI;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.58, a, a + Math.PI * 0.7);
      ctx.strokeStyle = WORMHOLE.innerColor;
      ctx.lineWidth   = 1;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = '#000014';
    ctx.fill();

    ctx.restore();
  }

  // Incoming transmission: full width under the dock pane, up from arrival (over the docking animation).
  // The level title stays in the title block beside the pane.
  _renderStoryPanel(ctx) {
    const text   = this._storyText;
    const panelX = STATION.storyMargin;
    const panelY = STATION.storyY;
    const panelW = CANVAS.width - STATION.storyMargin * 2;
    const panelH = CANVAS.height - panelY - STATION.storyMargin;

    ctx.save();
    ctx.fillStyle   = 'rgba(0,8,18,0.92)';
    ctx.fillRect(panelX, panelY, panelW, panelH);
    ctx.strokeStyle = STATION.borderColor;
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(panelX, panelY, panelW, panelH);

    const innerX = panelX + 22;
    const innerW = panelW - 44;
    let   curY   = panelY + 18;

    ctx.textAlign    = 'left';
    ctx.textBaseline = 'top';
    ctx.font         = '12px "Courier New", monospace';
    ctx.fillStyle    = STATION.borderColor;
    ctx.fillText('INCOMING TRANSMISSION', innerX, curY);
    curY += 22;

    ctx.strokeStyle = 'rgba(68,170,255,0.25)';
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.moveTo(innerX, curY);
    ctx.lineTo(panelX + panelW - 22, curY);
    ctx.stroke();
    curY += 14;

    // Story text (wrapped, supports \n paragraphs), split into pages that fit above the prompt.
    const textBottom = panelY + panelH - 40;
    const size       = STATION.storyFontSize;
    const lineHeight = Math.round(size * STATION.storyLineHeight);
    ctx.font = `${size}px "Courier New", monospace`;
    const pages = paginateLines(wrapText(ctx, text, innerW), Math.floor((textBottom - curY) / lineHeight));
    this._storyPages = pages.length;
    const page = Math.min(this._storyPage, pages.length - 1);
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    for (const line of pages[page]) {
      ctx.fillText(line, innerX, curY);
      curY += lineHeight;
    }

    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'bottom';
    ctx.font         = '14px "Courier New", monospace';
    ctx.fillStyle    = blink ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.2)';
    ctx.fillText(dialogPrompt(page, pages.length), panelX + panelW / 2, panelY + panelH - 14);
    ctx.restore();
  }

  _renderStation(ctx) {
    ctx.save();

    ctx.fillStyle = CANVAS.background;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    this.starfield.draw(ctx);

    const { x: px, y: py, w: pw, h: ph } = STATION.pane;

    // Pane border (drawn outside clip so border isn't cropped).
    ctx.strokeStyle = STATION.borderColor;
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(px, py, pw, ph);

    // --- Pane contents (clipped) ---
    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py, pw, ph);
    ctx.clip();

    drawDockBackdrop(ctx, STATION.pane);
    drawDockStation(ctx, px + STATION.stationX, py + STATION.stationY, this._scene.t);

    // Wormholes
    const t = this._stationTimer;
    if (this._stationPhase === 'docking') {
      this._drawPaneWormhole(ctx, px + STATION.entryX, py + STATION.entryY, Math.min(t / 0.3, 1), t);
    } else if (this._stationPhase === 'launching') {
      this._drawPaneWormhole(ctx, px + STATION.exitX, py + STATION.exitY, Math.min(t / 0.35, 1), t);
    }

    // Ship
    const { x: shipPX, y: shipPY, angle: shipAngle, scale: shipScale } = this._getStationShipState();
    if (shipScale > 0.01) {
      const cx = px + shipPX;
      const cy = py + shipPY;
      ctx.save();
      ctx.strokeStyle = CANVAS.stroke;
      ctx.lineWidth   = CANVAS.lineWidth;
      ctx.lineCap     = 'round';
      ctx.lineJoin    = 'round';
      ctx.translate(cx, cy);
      ctx.scale(shipScale, shipScale);
      ctx.translate(-cx, -cy);
      Ship.drawAt(ctx, cx, cy, shipAngle);
      ctx.restore();
    }

    ctx.restore(); // end pane clip

    // The pane is the LAUNCH button: highlighted while selected, LAUNCH greys out otherwise.
    if (this._stationPhase === 'docked' || this._stationPhase === 'launching') {
      const launchSel = this._doorIndex === LAUNCH_DOOR;
      if (launchSel) this._drawDoorFrame(ctx, px, py, pw, ph, 1, SHOP.selectColor, true);
      ctx.save();
      ctx.font         = SHOP.launchFont;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle    = launchSel ? SHOP.selectColor : SHOP.launchDim;
      ctx.fillText('LAUNCH', px + pw * SHOP.launchX, py + ph - SHOP.launchY);
      ctx.restore();
    }

    if (this._storyOpen) this._renderStoryPanel(ctx);

    const introAlpha = this._roomIntroAlpha();
    if (introAlpha < 1) {
      const titleX = (px + pw + CANVAS.width) / 2;
      const titleY = py + ph / 2;
      ctx.save();
      ctx.globalAlpha  = 1 - introAlpha;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.font         = STATION.headingFont;
      ctx.fillStyle    = STATION.borderColor;
      ctx.fillText('SPACE STATION', titleX, titleY + STATION.headingY);
      ctx.font      = STATION.levelFont;
      ctx.fillStyle = STATION.levelColor;
      ctx.fillText(this._ending ? '' : `LEVEL ${this._level}`, titleX, titleY + STATION.levelY);
      // Level name: the headline. Shrink the font until it fits beside the pane.
      const name = this._ending ? ENDING.dockName : getLevel(this._level).title.replace(/^Level \d+:\s*/, '');
      let size = STATION.levelNameSize;
      do {
        ctx.font = STATION.levelNameFont.replace('{size}', size);
      } while (ctx.measureText(name).width > STATION.levelNameMaxWidth && --size > STATION.levelNameMin);
      ctx.fillStyle = STATION.levelNameColor;
      ctx.fillText(name, titleX, titleY + STATION.levelNameY);
      ctx.restore();
    }
    if (introAlpha > 0) this._renderRoomIntro(ctx, introAlpha);

    // Upgrade doors (hidden behind the story panel)
    if (!this._storyOpen) this._renderDoors(ctx);

    this._renderHUD(ctx);
    ctx.restore();
  }
};
