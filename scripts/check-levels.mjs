// Validates level data in src/levels.js without a browser. See level-data.mjs
// for what is checked. Exit code 1 on errors; warnings print but don't fail.

import { analyzeLevels } from './level-data.mjs';

const { levelCount, supported, errors, warnings } = analyzeLevels();

for (const w of warnings) console.warn(`warn:  ${w}`);
for (const e of errors) console.error(`error: ${e}`);
console.log(`check-levels: ${levelCount} levels, ${supported.size} spawn types, ` +
            `${errors.length} error(s), ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
