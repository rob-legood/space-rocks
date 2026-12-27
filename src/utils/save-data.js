import { SAVE, SHOP, TIMELINE } from '../config.js';

// Turn a stored save back into a run, or null if it is missing, broken or another version's.
// Anything a player could have edited or an update could have changed is brought into range.
// doors: the definitions in upgrades.json.
export function parseSave(text, doors, maxLevel) {
  let s;
  try { s = JSON.parse(text); } catch { return null; }
  if (!s || typeof s !== 'object' || s.v !== SAVE.version) return null;
  const whole = (n, min) => Number.isInteger(n) && n >= min;
  if (!whole(s.level, 1) || s.level > maxLevel || !whole(s.score, 0) || !whole(s.lives, 1)) return null;

  const run = {
    level: s.level,
    score: s.score,
    lives: Math.min(SHOP.maxLives, s.lives),
    upgrades: {}, revealed: {}, paid: {},
    lifePurchases: whole(s.lifePurchases, 0) ? s.lifePurchases : 0,
    headStart:     s.headStart === true,
    rewindReady:   s.rewindReady === true,
    rewindsUsed:   whole(s.rewindsUsed, 0) ? s.rewindsUsed : 0,
  };
  for (const { id, levels } of doors) {
    if (s.revealed?.[id] === true) run.revealed[id] = true;
    if (s.paid?.[id] === true)     run.paid[id] = true;
    const tier = s.upgrades?.[id];
    if (levels && whole(tier, 1)) run.upgrades[id] = Math.min(levels.length - 1, tier);
  }
  return run;
}

// The PAY IT BACKWARD door's tier as stored, or null if it was never bought. tiers: how many
// the door has now.
export function parseTimeline(text, tiers) {
  let s;
  try { s = JSON.parse(text); } catch { return null; }
  if (!s || s.v !== TIMELINE.version || !Number.isInteger(s.tier) || s.tier < 0) return null;
  return Math.min(tiers - 1, s.tier);
}
