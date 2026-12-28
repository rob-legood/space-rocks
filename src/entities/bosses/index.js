import { Boss } from '../boss.js';
import { Wrangler } from './wrangler.js';
import { Hollow } from './hollow.js';
import { Tug } from './tug.js';
import { Officer } from './officer.js';
import { Inquisitor } from './inquisitor.js';
import { Maxim } from './maxim.js';
import { Queen } from './queen.js';
import { Original } from './original.js';
import { Dreadnought } from './dreadnought.js';
import { TruthEngine } from './truth.js';
import { Jailer } from './jailer.js';

// Boss registry: BOSS.roster name → Boss subclass. To build a boss, add its class
// file here (extending Boss: think(), drawBody(), onPhase(), onPartDestroyed(),
// onDeath()) and register it. Its constructor gets the spawn entry as `opts.spawn`
// for options of its own. A roster name with no class uses the base Boss, the
// placeholder behaviour, so its level still plays.
export const BOSS_CLASSES = {
  wrangler: Wrangler,
  hollow:   Hollow,
  tug:      Tug,
  officer:  Officer,
  inquisitor: Inquisitor,
  maxim:    Maxim,
  queen:    Queen,
  original: Original,
  architect:  Dreadnought,
  truthDraft: TruthEngine, // prototype, Level 0 only: L50's `truth` is still the placeholder
  jailer:   Jailer, // spare: not in the campaign
};

export function createBoss(name, x, y, opts = {}) {
  const Cls = BOSS_CLASSES[name] ?? Boss;
  return new Cls(x, y, { ...opts, name });
}
