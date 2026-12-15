// PostToolUse hook (Edit|Write): syntax-check edited .js/.mjs files with
// `node --check`. On a syntax error, exit 2 so the error is fed back to Claude.
import { execFileSync } from 'node:child_process';

let input = '';
for await (const chunk of process.stdin) input += chunk;

let file;
try {
  const payload = JSON.parse(input);
  file = payload.tool_input?.file_path ?? payload.tool_response?.filePath;
} catch {
  process.exit(0);
}
if (!file || !/\.(m?js)$/.test(file)) process.exit(0);

try {
  execFileSync(process.execPath, ['--check', file], { stdio: ['ignore', 'ignore', 'pipe'] });
} catch (e) {
  process.stderr.write(`node --check failed for ${file}:\n${e.stderr?.toString() ?? e.message}`);
  process.exit(2);
}
