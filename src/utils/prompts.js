// On-screen key prompts. Text is written for the keyboard (SPACE/ENTER, ESC) and keyHint swaps in
// the controller's buttons while one was the last thing used. Pass it hints only, not story text:
// it replaces the word SPACE wherever it finds it.
import { GAMEPAD } from '../config.js';

let pad = false;

export const setPadInUse = (inUse) => { pad = inUse; };
export const padInUse    = () => pad;

export function keyHint(text) {
  if (!pad) return text;
  return GAMEPAD.prompts.reduce((t, [key, button]) => t.replace(new RegExp(`\\b${key}\\b`, 'g'), button), text);
}
