// SETTINGS on the title screen, and RESET CAMPAIGN in it, which asks first. A mixin: its methods
// run as part of Game and share its state (`this`), which Game._resetGame initialises.
//
// It's drawn in place of the title menu while _settings is set: { index, confirm, done }.
// confirm is the dialog's selected choice, or null while it's closed.
//
// RESET CAMPAIGN erases everything the browser keeps between runs, the saved run included: a run
// that owns PAY IT BACKWARD or DO NOT OPEN. EVER. would store them again when it's continued.
// Anything new that is kept between runs must be added to _campaignProgress and _eraseCampaign.

import { CANVAS, SETTINGS, TITLE_MENU } from './config.js';
import { playMenuDeny, playMenuNav, playMenuSelect } from './audio.js';
import { wrapText } from './utils/canvas.js';

export const withSettings = (Base) => class extends Base {
  _openSettings() {
    this._loadSlot(); // another tab may have changed them since
    this._loadTimeline();
    this._settings = { index: 0, confirm: null, done: false };
    if (!this._canReset()) this._settings.index = 1;
  }

  _closeSettings() {
    this._settings  = null;
    this._menuIndex = this._titleItems().findIndex((i) => i.action === 'settings');
  }

  // What a reset would erase, one line each for the dialog. It names only what the player
  // has, so it doesn't give away a door they haven't found.
  _campaignProgress() {
    const L = SETTINGS.losses;
    const lines = [];
    const { campaign, nightmare } = this._saves;
    if (campaign) lines.push(L.save.replace('{level}', campaign.level).replace('{score}', campaign.score));
    if (nightmare) lines.push(L.nightmareSave.replace('{level}', nightmare.level).replace('{score}', nightmare.score));
    if (this._nightmareState) lines.push(L.nightmare);
    if (this._timelineTier !== null) lines.push(L.timeline.replace('{tier}', this._timelineTier + 1));
    if (this._portalOpened) lines.push(L.portal);
    return lines;
  }

  _canReset() {
    return this._campaignProgress().length > 0;
  }

  _eraseCampaign() {
    this._clearSlot(false);
    this._clearSlot(true);
    this._clearNightmare();
    this._clearTimeline();
    this._clearPortal();
  }

  _updateSettings(pausePressed) {
    const s    = this._settings;
    const up   = this.input.consumeUp();
    const down = this.input.consumeDown();
    const fire = this.input.consumeFire();

    if (s.confirm !== null) {
      if (pausePressed) { s.confirm = null; playMenuNav(); return; }
      if (up || down) { s.confirm = 1 - s.confirm; playMenuNav(); }
      if (!fire) return;
      playMenuSelect();
      if (SETTINGS.choices[s.confirm].action === 'reset') {
        this._eraseCampaign();
        s.done  = true;
        s.index = 1; // BACK
      }
      s.confirm = null;
      return;
    }

    if (pausePressed) { this._closeSettings(); playMenuNav(); return; }
    if (up || down) {
      if (this._canReset()) { s.index = 1 - s.index; playMenuNav(); }
      else playMenuDeny();
    }
    if (!fire) return;
    playMenuSelect();
    if (SETTINGS.items[s.index].action === 'reset') s.confirm = 0; // CANCEL
    else this._closeSettings();
  }

  // Under the game's name, where the title menu would be.
  _renderSettings(ctx) {
    const S  = SETTINGS;
    const s  = this._settings;
    const cx = CANVAS.width / 2;
    const cy = CANVAS.height / 2;
    const canReset = this._canReset();
    ctx.save();
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.font      = S.headingFont;
    ctx.fillStyle = S.headingColor;
    ctx.fillText(S.heading, cx, cy + S.headingY);
    S.items.forEach(({ label, action }, i) => {
      const y        = cy + S.itemY + i * S.itemSpacing;
      const selected = i === s.index;
      ctx.font      = TITLE_MENU.itemFont;
      ctx.fillStyle = action === 'reset' && !canReset ? TITLE_MENU.disabledColor
                    : selected ? CANVAS.stroke : TITLE_MENU.dimColor;
      ctx.fillText(label, cx, y);
      if (selected) ctx.fillText('>', cx - ctx.measureText(label).width / 2 - 20, y);
      if (action !== 'reset') return;
      ctx.font      = TITLE_MENU.savedFont;
      ctx.fillStyle = s.done ? S.doneColor : TITLE_MENU.savedColor;
      ctx.fillText(s.done ? S.doneNote : canReset ? S.resetNote : S.emptyNote, cx, y + TITLE_MENU.savedY);
    });
    ctx.restore();
    if (s.confirm !== null) this._renderResetDialog(ctx);
  }

  _renderResetDialog(ctx) {
    const D = SETTINGS.dialog;
    ctx.save();
    ctx.font = D.font;
    const innerW = D.width - D.pad * 2;
    const rows = []; // { text, color, x } and { gap }, top to bottom
    const add = (text, color, indent = 0) => {
      wrapText(ctx, text, innerW - indent).forEach((line) => rows.push({ text: line, color, indent }));
    };
    add(D.intro, D.color);
    rows.push({ gap: true });
    add(D.lossHeading, D.warnColor);
    for (const loss of this._campaignProgress()) {
      const first = rows.length;
      add(loss, D.color, D.indent);
      rows[first].bullet = true;
    }
    rows.push({ gap: true });
    add(D.warning, D.warnColor);

    const rowH   = (row) => (row.gap ? D.gap : D.lineHeight);
    const height = D.titleHeight + rows.reduce((h, row) => h + rowH(row), 0) + D.choicesHeight;
    const cx  = CANVAS.width / 2;
    const x   = cx - D.width / 2;
    const top = (CANVAS.height - height) / 2;

    ctx.fillStyle = D.dimColor;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.fillStyle   = D.fill;
    ctx.strokeStyle = D.warnColor;
    ctx.lineWidth   = CANVAS.lineWidth;
    ctx.fillRect(x, top, D.width, height);
    ctx.strokeRect(x, top, D.width, height);

    ctx.textBaseline = 'middle';
    ctx.textAlign    = 'left';
    let y = top + D.titleHeight;
    for (const row of rows) {
      if (!row.gap) {
        ctx.fillStyle = row.color;
        ctx.fillText(row.text, x + D.pad + row.indent, y + D.lineHeight / 2);
        if (row.bullet) ctx.fillText('•', x + D.pad, y + D.lineHeight / 2);
      }
      y += rowH(row);
    }

    ctx.textAlign = 'center';
    ctx.font      = D.titleFont;
    ctx.fillStyle = D.warnColor;
    ctx.fillText(D.title, cx, top + D.titleHeight / 2);
    ctx.font = D.choiceFont;
    SETTINGS.choices.forEach(({ label }, i) => {
      const selected = i === this._settings.confirm;
      ctx.fillStyle = selected ? CANVAS.stroke : TITLE_MENU.dimColor;
      ctx.fillText(selected ? `> ${label} <` : label, cx, y + D.choiceY + i * D.choiceSpacing);
    });
    ctx.restore();
  }
};
