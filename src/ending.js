// The end of the campaign. Leaving L50 docks at home (_startEnding): the station as ever, with
// ENDGAME_TEXT in its window, the whole crew and the cat's medal. SPACE on the last page leaves
// the dock in view a while, then state 'ending' fades to the title card the intro began with.
// SPACE goes back to the title screen. A mixin: its methods run as part of Game and share its
// state (`this`), which Game._resetGame initialises:
//   _ending   null, or { phase: 'dock' | 'card', t }

import { CANVAS, ENDING, INTRO } from './config.js';
import { ENDGAME_TEXT } from './levels.js';
import { playTitleSting, playMenuSelect } from './audio.js';
import { playMusic, stopMusic } from './music.js';
import { keyHint } from './utils/prompts.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export const withEnding = (Base) => class extends Base {
  _startEnding() {
    this._ending = { phase: 'dock', t: 0 };
    this._unlockNightmare(); // now, so closing the page during the ending can't lose it
    this._advanceLevel(ENDGAME_TEXT);
    playMusic(ENDING.music);
  }

  _updateStation(dt, left, right) {
    super._updateStation(dt, left, right);
    if (!this._ending || this._stationPhase !== 'docked') return;
    this._ending = { phase: 'card', t: 0, stung: false };
    this._state  = 'ending';
    this._stationPhase = 'storytext'; // moored, with no LAUNCH or shop hints: there's nowhere to go
  }

  // Nothing left to save, or to lose.
  _canSave()   { return !this._ending && super._canSave(); }
  _pauseNote() { return this._ending ? '' : super._pauseNote(); }
  _runAtRisk() { return !this._ending && super._runAtRisk(); }

  _updateEnding(dt) {
    const E = ENDING, end = this._ending;
    const fire = this.input.consumeFire();
    this.input.consumeUp();
    this.input.consumeDown();
    end.t += dt;
    const card = end.t - E.dockHold - E.fadeOut;
    if (card < 0) { this._scene.update(dt); return; }
    if (!end.stung) {
      end.stung = true;
      stopMusic();
      playTitleSting();
    }
    if (!fire || card < E.promptAt) return;
    playMenuSelect();
    this._resetGame();
    this._state = 'splash';
  }

  _renderEnding(ctx) {
    const E = ENDING, card = this._ending.t - E.dockHold - E.fadeOut;
    ctx.save();
    if (card < 0) {
      this._renderStation(ctx);
      ctx.fillStyle = `rgba(0,0,0,${clamp01(1 + card / E.fadeOut)})`;
      ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
      ctx.restore();
      return;
    }
    ctx.fillStyle = CANVAS.background;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    this.starfield.draw(ctx);
    const cx = CANVAS.width / 2, cy = CANVAS.height / 2;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.globalAlpha = clamp01(card / INTRO.titleFadeIn);
    ctx.font        = INTRO.titleFont;
    ctx.shadowColor = INTRO.titleGlow;
    ctx.shadowBlur  = 24;
    ctx.fillStyle   = INTRO.titleColor;
    ctx.fillText(INTRO.titleText, cx, cy);
    ctx.restore();
    ctx.globalAlpha = clamp01((card - E.endAt) / INTRO.titleFadeIn);
    ctx.font        = E.endFont;
    ctx.fillStyle   = E.endColor;
    ctx.fillText(E.endText, cx, cy + E.endY);
    if (card >= E.promptAt) {
      ctx.globalAlpha = Math.floor(card * 2) % 2 ? E.promptAlpha : E.promptAlpha * 0.4;
      ctx.font        = E.promptFont;
      ctx.fillStyle   = INTRO.titleColor;
      ctx.fillText(keyHint(E.prompt), cx, cy + E.promptY);
    }
    ctx.restore();
  }
};
