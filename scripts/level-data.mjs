// Level-data analysis shared by scripts/check-levels.mjs and tests/smoke.mjs.
//
// Supported spawn types are derived from the code itself so this never drifts:
// every `entry.type === '<name>'` branch in game.js's _spawnInitialAsteroids,
// plus every key of ASTEROID.sizes (the fallback branch constructs an Asteroid,
// which throws on an unknown size).
//
// Planned-but-unbuilt types are those listed in the levels.js header comment
// (`//   'name' — description`) without "DONE". The campaign was written ahead
// of the entities, so referencing one is a warning, not an error: the game
// skips those spawns (with a console warning) until the type is implemented.
// Any other unknown type is an error (most likely a typo).

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LEVELS, LEVEL_ZERO, getLevel } from '../src/levels.js';
import { ASTEROID, BEACON, SHIELD, BOSS } from '../src/config.js';
import { shieldSpecError } from '../src/entities/shield.js';

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

export function analyzeLevels() {
  const entityTypes = [...read('../src/game.js').matchAll(/entry\.type === '(\w+)'/g)].map((m) => m[1]);
  const supported = new Set([...entityTypes, ...Object.keys(ASTEROID.sizes)]);
  const planned = new Set(
    [...read('../src/levels.js').matchAll(/^\/\/\s+'(\w+)'\s*—(.*)$/gm)]
      .filter((m) => !/DONE/.test(m[2]) && !supported.has(m[1]))
      .map((m) => m[1]),
  );

  const errors = [];
  const warnings = [];
  // `shield`: a valid spec, on a type that can wear one ('shielded' brings its own).
  const shieldable = new Set([...Object.keys(ASTEROID.sizes), ...SHIELD.hostileTypes, 'shielded']);
  const checkShield = (e, where) => {
    if (e.shield === undefined) return;
    if (!shieldable.has(e.type)) errors.push(`${where}: type '${e.type}' can't wear a shield`);
    const problem = shieldSpecError(e.shield);
    if (problem) errors.push(`${where}: ${problem}`);
  };
  const checkShieldedSize = (e, where) => {
    if (e.type === 'shielded' && e.size !== undefined && !ASTEROID.sizes[e.size]) {
      errors.push(`${where}: shielded size '${e.size}' is not an asteroid size`);
    }
  };
  const plannedUse = new Map();   // type → Set of level labels
  const incompleteLevels = new Set(); // level numbers that reference a planned type

  function checkLevel(level, n, label) {
    if (typeof level.title !== 'string' || !level.title) errors.push(`${label}: missing title`);
    if (!Array.isArray(level.spawn)) {
      errors.push(`${label}: spawn is not an array`);
      return;
    }
    if (level.storytext !== null && typeof level.storytext !== 'string') {
      errors.push(`${label}: storytext must be a string or null`);
    }
    if (level.storytextAgain !== undefined && typeof level.storytextAgain !== 'string') {
      errors.push(`${label}: storytextAgain must be a string`);
    }
    if (level.storytextPortal !== undefined && typeof level.storytextPortal !== 'string') {
      errors.push(`${label}: storytextPortal must be a string`);
    }
    level.spawn.forEach((entry, i) => {
      const where = `${label} spawn[${i}]`;
      if (planned.has(entry.type)) {
        if (!plannedUse.has(entry.type)) plannedUse.set(entry.type, new Set());
        plannedUse.get(entry.type).add(label);
        incompleteLevels.add(n);
      } else if (!supported.has(entry.type)) {
        errors.push(`${where}: unknown type '${entry.type}' (the game would skip it)`);
      }
      if (entry.count !== undefined && (!Number.isInteger(entry.count) || entry.count < 0)) {
        errors.push(`${where}: count must be a non-negative integer, got ${entry.count}`);
      }
      if (entry.nightmare !== undefined && entry.nightmare !== true) errors.push(`${where}: nightmare must be true, or left out`);
      checkShield(entry, where);
      checkShieldedSize(entry, where);
      if (entry.type === 'boss' && !BOSS.roster[entry.name]) {
        errors.push(`${where}: boss name '${entry.name}' is not in BOSS.roster (${Object.keys(BOSS.roster).join(', ')})`);
      }
      for (const [lo, hi] of [['minSpawnTime', 'maxSpawnTime'], ['minCoins', 'maxCoins'],
                              ['minPlatinum', 'maxPlatinum'], ['minDilithium', 'maxDilithium']]) {
        if (entry[lo] !== undefined && entry[hi] !== undefined && entry[lo] > entry[hi]) {
          errors.push(`${where}: ${lo} (${entry[lo]}) > ${hi} (${entry[hi]})`);
        }
      }
      // Beacon waves: each member must be a type the beacon can spawn.
      if (entry.wave !== undefined) {
        if (entry.type !== 'beacon') errors.push(`${where}: only beacons take a wave`);
        else if (!Array.isArray(entry.wave)) errors.push(`${where}: wave is not an array`);
        else entry.wave.forEach((w, j) => {
          if (!BEACON.waveTypes.includes(w.type)) {
            errors.push(`${where} wave[${j}]: type '${w.type}' can't be in a beacon wave (allowed: ${BEACON.waveTypes.join(', ')})`);
          }
          if (w.count !== undefined && (!Number.isInteger(w.count) || w.count < 0)) {
            errors.push(`${where} wave[${j}]: count must be a non-negative integer, got ${w.count}`);
          }
          checkShield(w, `${where} wave[${j}]`);
        });
      }
    });
  }

  LEVELS.forEach((level, i) => {
    if (level.id !== i + 1) errors.push(`LEVELS[${i}]: id is ${level.id}, expected ${i + 1}`);
    checkLevel(level, i + 1, `L${i + 1}`);
    // The Architect's level has no open field: its extras are crew (DREADNOUGHT.squads).
    if (!level.spawn?.some((e) => e.nightmare || e.name === 'architect')) errors.push(`L${i + 1}: nothing extra in NIGHTMARE CAMPAIGN (no entry with nightmare: true)`);
  });
  checkLevel(LEVEL_ZERO, 0, 'L0');
  const extra = LEVELS.length + 1;
  checkLevel(getLevel(extra), extra, `L${extra} (generated)`);

  for (const [type, labels] of plannedUse) {
    warnings.push(`planned type '${type}' not implemented yet; these levels skip it for now: ${[...labels].join(', ')}`);
  }

  return { levelCount: LEVELS.length, supported, planned, incompleteLevels, errors, warnings };
}
