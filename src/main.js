import { Game } from './game.js';

const canvas = document.getElementById('game');

// Dev server only: ?level=N starts every new game on level N, and the game is
// exposed as window.__game for the Playwright smoke test and console poking.
const opts = {};
if (import.meta.env.DEV) {
  const level = new URLSearchParams(location.search).get('level');
  if (level !== null && /^\d+$/.test(level)) opts.startLevel = Number(level);
}

const game = new Game(canvas, opts);
if (import.meta.env.DEV) window.__game = game;
game.start();
