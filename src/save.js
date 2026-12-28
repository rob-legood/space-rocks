// SAVE & QUIT: put a run away at the station and pick it up once. A mixin: its methods run as
// part of Game and share its state (`this`), which Game._resetGame initialises.
//
// It pauses a run; it isn't a second chance (that is the DO-OVER door). So it saves only at the
// station, and the save is erased when a continued run LAUNCHES. Until then nothing is at risk,
// so a crash or a closed tab at the station doesn't cost the player the run.
// There is one slot, in localStorage. A new campaign leaves it alone until it is saved over.

import { SAVE, PAUSE, TITLE_MENU } from './config.js';
import UPGRADES from './upgrades.json';
import { LEVELS } from './levels.js';
import { parseSave } from './utils/save-data.js';
import { playMenuDeny, playMenuNav } from './audio.js';

export const withSave = (Base) => class extends Base {
  // --- the slot ----------------------------------------------------------------

  // Read the slot into _saved (null: none, or not one this version can load).
  _loadSlot() {
    let text = null;
    try { text = localStorage.getItem(SAVE.key); } catch { /* storage is blocked */ }
    this._saved = parseSave(text, UPGRADES.doors, LEVELS.length);
  }

  // Returns false if the browser wouldn't store it.
  _writeSlot() {
    try {
      localStorage.setItem(SAVE.key, JSON.stringify({
        v:             SAVE.version,
        level:         this._level,
        score:         this._score,
        lives:         this._lives,
        upgrades:      this._upgradeState,
        revealed:      this._revealedDoors,
        paid:          this._paidDoors,
        lifePurchases: this._lifePurchases,
        headStart:     this._headStart,
        rewindReady:   this._rewindReady,
        rewindsUsed:   this._rewindsUsed,
      }));
    } catch {
      return false;
    }
    this._loadSlot();
    return !!this._saved;
  }

  // At launch: a continued run has used its save up.
  _spendSave() {
    if (!this._fromSave) return;
    this._fromSave = false;
    this._clearSlot();
    this._menuIndex = 0;
  }

  _clearSlot() {
    try { localStorage.removeItem(SAVE.key); } catch { /* storage is blocked */ }
    this._loadSlot();
  }

  // --- title screen ------------------------------------------------------------

  _titleItems() {
    return this._saved ? [TITLE_MENU.continueItem, ...TITLE_MENU.items] : TITLE_MENU.items;
  }

  _continueRun() {
    this._loadSlot(); // another tab may have used it since
    const s = this._saved;
    if (!s) { this._menuIndex = 0; playMenuDeny(); return; }
    this._resetGame(s.level);
    this._score         = s.score;
    this._lives         = s.lives;
    this._upgradeState  = { ...s.upgrades };
    this._revealedDoors = { ...s.revealed };
    this._paidDoors     = { ...s.paid };
    this._lifePurchases = s.lifePurchases;
    this._rewindReady   = s.rewindReady;
    this._rewindsUsed   = s.rewindsUsed;
    this._headStart     = s.headStart;
    this._syncTimeline();
    this._syncPortal();
    this._fromSave      = true;
    this._startStation();
  }

  // --- pause menu --------------------------------------------------------------

  // The dev sandbox (level 0) can't be saved.
  _canSave() {
    return this._state === 'station' && this._level > 0;
  }

  _pauseItems() {
    return this._canSave() ? PAUSE.stationItems : PAUSE.items;
  }

  // Saving over a different run asks first. Returns true once saved.
  _saveAndQuit() {
    if (this._saved && !this._fromSave && !this._saveConfirm) {
      this._saveConfirm = true;
      playMenuNav();
      return false;
    }
    this._saveConfirm = false;
    this._saveFailed  = !this._writeSlot();
    if (this._saveFailed) playMenuDeny();
    return !this._saveFailed;
  }

  // The small line under the pause menu's items.
  _pauseNote() {
    if (this._saveFailed)  return PAUSE.saveFailed;
    if (this._saveConfirm) return PAUSE.saveReplace.replace('{level}', this._saved.level);
    if (this._canSave())   return PAUSE.saveNote;
    return this._level > 0 ? PAUSE.noSaveNote : '';
  }

  // True while closing the page would lose a run in progress.
  _runAtRisk() {
    return this._level > 0 && !['splash', 'intro', 'timeline', 'gameover'].includes(this._state);
  }
};
