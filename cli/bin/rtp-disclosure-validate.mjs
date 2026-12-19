#!/usr/bin/env node
// rtp-disclosure-validate <host | https URL | file> [--json]
// Checks an RTP disclosure file (SPEC.md) and reports what it finds. Exit code 0 = valid, 1 = invalid, 2 = could not read.
import { load, validateDocument } from '../src/validate.mjs';

const args = process.argv.slice(2);
const target = args.find(arg => !arg.startsWith('--'));
const asJson = args.includes('--json');
// Exit through process.exitCode, never process.exit(): on Windows an exit while a fetch socket closes can abort Node.
async function main() {
  if (!target || args.includes('--help')) {
    console.log('Usage: rtp-disclosure-validate <host | https URL | file> [--json]\n  host: fetches https://<host>/.well-known/rtp-disclosure.json');
    return target ? 0 : 2;
  }
  let loaded;
  try { loaded = await load(target); } catch (error) {
    if (asJson) console.log(JSON.stringify({ target, readable: false, error: error.message }));
    else console.error(`Could not read ${target}: ${error.message}`);
    return 2;
  }
  const result = validateDocument(loaded.document, { origin: loaded.origin });
  const warnings = [...loaded.notes, ...result.warnings];
  if (asJson) {
    console.log(JSON.stringify({ target: loaded.url ?? loaded.path, readable: true, valid: result.valid, games: Array.isArray(loaded.document?.games) ? loaded.document.games.length : null, errors: result.errors, warnings }, null, 2));
  } else {
    console.log(`${loaded.url ?? loaded.path}: ${result.valid ? 'valid' : 'not valid'}${Array.isArray(loaded.document?.games) ? `, ${loaded.document.games.length} game entries` : ''}`);
    for (const error of result.errors) console.log(`  error   ${error.path} ${error.message}`);
    for (const warning of warnings) console.log(`  warning ${warning.path} ${warning.message}`);
  }
  return result.valid ? 0 : 1;
}
process.exitCode = await main();
