// The DO-OVER: while a rewind is charged (bought at the station), losing the last life plays
// the level backwards and puts the player back at the station, as they launched. A mixin: its
// methods run as part of Game and share its state (`this`), which Game._resetGame initialises.
//
// The visuals are a real recording: with a rewind charged, _captureTape keeps the last few
// seconds of the screen as small canvases. State 'rewind' then has three phases:
//   'over'  GAME OVER slams in over the wreck (still recording), then starts to glitch
//   'tape'  the text is sucked away and the recording plays backwards, as worn-out video
//   'off'   the picture collapses to a line, like an old TV, and the station fades up

import { CANVAS, REWIND } from './config.js';
import { REWIND_TEXTS } from './levels.js';
import { playTapeGlitch, playTapeRewind, playTapeOff } from './audio.js';

export const withRewind = (Base) => class extends Base {
  // At launch: what a rewind returns to. Upgrades can't change during a level, so they
  // need no copy. The recording starts afresh too.
  _takeSnapshot() {
    this._snapshot = { level: this._level, score: this._score, lives: this._lives };
    this._tape = this._rewindReady ? { frames: [], next: 0, timer: 0, due: false } : null;
  }

  // The last life is gone and a rewind is charged. The run is put right at once; the rest is show.
  _startRewind() {
    this._rewindReady  = false;
    this._rewindsUsed += 1;
    this._score = this._snapshot.score;
    this._lives = Math.max(REWIND.minLives, this._snapshot.lives);
    this._rewind = { phase: 'over', t: 0, glitched: false };
    this._state  = 'rewind';
  }

  _updateRewind(dt) {
    this.input.consumeFire();
    this.input.consumeUp();
    this.input.consumeDown();
    const R = REWIND;
    const rw = this._rewind;
    rw.t += dt;
    if (rw.phase === 'over') {
      this._updateWreck(dt);
      this._tickTape(dt);
      if (!rw.glitched && rw.t >= R.overTime - R.glitchTime) { rw.glitched = true; playTapeGlitch(R.glitchTime); }
      if (rw.t >= R.overTime) { rw.phase = 'tape'; rw.t = 0; playTapeRewind(R.tapeTime); }
    } else if (rw.phase === 'tape') {
      if (rw.t >= R.tapeTime) { rw.phase = 'off'; rw.t = 0; playTapeOff(); }
    } else if (rw.t >= R.offTime) {
      const text = REWIND_TEXTS[Math.min(this._rewindsUsed, REWIND_TEXTS.length) - 1];
      this._rewind = null;
      this._tape   = null;
      this._level  = this._snapshot.level - 1; // _advanceLevel rebuilds the level and docks
      this._advanceLevel(text);
    }
  }

  // --- recording ---------------------------------------------------------------

  // Called from update: marks when the next frame is due.
  _tickTape(dt) {
    const T = this._tape;
    if (!T) return;
    T.timer -= dt;
    if (T.timer <= 0) { T.timer += 1 / REWIND.fps; T.due = true; }
  }

  // Called from render, once the scene is drawn: keep a small copy, over the oldest one.
  _captureTape() {
    const T = this._tape;
    if (!T?.due) return;
    T.due = false;
    let frame = T.frames[T.next];
    if (!frame) {
      frame = document.createElement('canvas');
      frame.width  = CANVAS.width  * REWIND.scale;
      frame.height = CANVAS.height * REWIND.scale;
      T.frames[T.next] = frame;
    }
    frame.getContext('2d').drawImage(this.canvas, 0, 0, frame.width, frame.height);
    T.next = (T.next + 1) % Math.round((REWIND.seconds + REWIND.overTime) * REWIND.fps);
  }

  // The frame a share `back` (0 = newest, 1 = oldest) of the way back through the tape.
  _tapeFrame(back) {
    const { frames, next } = this._tape;
    const n = frames.length;
    if (!n) return null;
    const newest = (next - 1 + n) % n;
    return frames[(newest - Math.round(back * (n - 1)) + n) % n];
  }

  // --- drawing -----------------------------------------------------------------

  _renderRewind(ctx) {
    const R = REWIND;
    const { phase, t } = this._rewind;
    if (phase === 'over') {
      this._renderWreck(ctx);
      this._captureTape(); // before the text, so the tape doesn't show it
      const glitch = Math.max(0, (t - (R.overTime - R.glitchTime)) / R.glitchTime);
      const slam   = Math.min(1, t / R.slamTime);
      ctx.save();
      ctx.fillStyle = `rgba(0,0,0,${0.45 * slam})`;
      ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
      this._drawGameOverText(ctx, 1 + (R.slamScale - 1) * (1 - slam) ** 2, slam, glitch);
      ctx.restore();
      if (glitch > 0) this._drawScanlines(ctx, glitch);
      return;
    }

    ctx.save();
    ctx.fillStyle = CANVAS.background;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    if (phase === 'tape') {
      const p = Math.min(1, t / R.tapeTime);
      this._drawTape(ctx, this._tapeFrame(p * p * (3 - 2 * p)));
      if (t < R.suckTime) { // the text goes back where it came from
        const k = t / R.suckTime;
        ctx.save();
        ctx.translate(CANVAS.width / 2, CANVAS.height / 2);
        ctx.rotate(-k * k * R.suckTurn);
        ctx.translate(-CANVAS.width / 2, -CANVAS.height / 2);
        this._drawGameOverText(ctx, (1 - k) ** 2, 1, 1);
        ctx.restore();
      }
      this._drawScanlines(ctx, 1);
      this._drawTapeLabel(ctx, p);
    } else {
      // Collapse to a line, then the line to a dot.
      const p  = Math.min(1, t / R.offTime);
      const sy = Math.max(0.006, 1 - p * 2.5);
      const sx = p < 0.4 ? 1 : Math.max(0, 1 - (p - 0.4) / 0.6);
      const w  = CANVAS.width * sx;
      const h  = CANVAS.height * sy;
      const x  = (CANVAS.width - w) / 2;
      const y  = (CANVAS.height - h) / 2;
      const frame = this._tapeFrame(1);
      if (frame && w > 1) ctx.drawImage(frame, x, y, w, h);
      ctx.fillStyle = `rgba(255,255,255,${Math.min(1, p * 2.5)})`;
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
  }

  // GAME OVER at `scale`. glitch 0 … 1: colour fringes, jumps and scrambled letters.
  _drawGameOverText(ctx, scale, alpha, glitch) {
    if (scale <= 0.01) return;
    const R = REWIND;
    const text = [...R.text].map(c => (c !== ' ' && Math.random() < glitch * R.scramble
      ? R.scrambleChars[Math.floor(Math.random() * R.scrambleChars.length)] : c)).join('');
    const jump = () => (Math.random() * 2 - 1) * R.jump * glitch;
    ctx.save();
    ctx.translate(CANVAS.width / 2 + jump(), CANVAS.height / 2 + jump() * 0.4);
    ctx.scale(scale, scale);
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = R.textFont;
    ctx.globalAlpha = alpha;
    if (glitch > 0) {
      ctx.globalCompositeOperation = 'lighter';
      const split = 3 + R.split * glitch * Math.random();
      ctx.fillStyle = R.fringeA;
      ctx.fillText(text, -split, 0);
      ctx.fillStyle = R.fringeB;
      ctx.fillText(text, split, 0);
    } else {
      ctx.fillStyle = CANVAS.stroke;
      ctx.fillText(text, 0, 0);
    }
    ctx.restore();
  }

  // A recorded frame as bad video: a ghost image, torn bands, and a rolling noise bar.
  _drawTape(ctx, frame) {
    if (!frame) return;
    const R = REWIND;
    const { width: W, height: H } = CANVAS;
    const s = frame.width / W;
    ctx.drawImage(frame, 0, 0, W, H);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.35;
    ctx.drawImage(frame, R.ghost, 0, W, H);
    ctx.restore();
    for (let i = 0; i < R.tears; i++) {
      const y = Math.random() * H;
      const h = Math.min(H - y, 6 + Math.random() * R.tearHeight);
      if (h < 1) continue;
      ctx.drawImage(frame, 0, y * s, frame.width, h * s, (Math.random() * 2 - 1) * R.tearShift, y, W, h);
    }
    const barY = H - ((this._rewind.t * R.barSpeed) % (H + R.barHeight));
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, barY, W, R.barHeight);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let i = 0; i < R.barSpecks; i++) {
      ctx.fillRect(Math.random() * W, barY + Math.random() * R.barHeight, 4 + Math.random() * 30, 1.5);
    }
  }

  _drawScanlines(ctx, strength) {
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${0.35 * strength})`;
    for (let y = 0; y < CANVAS.height; y += 4) ctx.fillRect(0, y, CANVAS.width, 2);
    ctx.restore();
  }

  // Player on-screen display: a blinking REWIND and a counter running back to zero.
  _drawTapeLabel(ctx, p) {
    const R = REWIND;
    ctx.save();
    ctx.font = R.labelFont;
    ctx.fillStyle    = R.labelColor;
    ctx.textBaseline = 'top';
    ctx.textAlign    = 'left';
    if (Math.floor(this._rewind.t * 5) % 2 === 0) ctx.fillText(R.label, R.labelPad, R.labelPad);
    ctx.textAlign = 'right';
    const left = (1 - p) * (this._tape.frames.length / R.fps);
    ctx.fillText(`-0:00:${left.toFixed(2).padStart(5, '0')}`, CANVAS.width - R.labelPad, R.labelPad);
    ctx.restore();
  }
};
