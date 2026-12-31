// NIGHTMARE CAMPAIGN's health rules (NIGHTMARE in config.js). The mode is kept here, not only on
// the Game, because bosses build rocks and parts of their own. Game._resetGame sets it.

import { NIGHTMARE } from './config.js';

let nightmare = false;

export function setNightmare(on) { nightmare = on; }
export function isNightmare()    { return nightmare; }

export function rockHp(size, hp)  { return nightmare ? hp + (NIGHTMARE.rockHp[size] ?? 0) : hp; }
// Whole numbers only: a shot does 1, so 1.5 would take two shots anyway.
export function hostileHp(hp)     { return nightmare ? Math.ceil(hp * NIGHTMARE.hostileHp) : hp; }
// Bosses, their parts, and anything else that makes up a boss's health.
export function bossHp(hp)        { return nightmare ? hp * NIGHTMARE.bossHp : hp; }
