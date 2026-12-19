import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { load, resolveTarget, validateDocument } from '../src/validate.mjs';

const example = () => JSON.parse(fs.readFileSync(new URL('../../examples/example.json', import.meta.url), 'utf8'));
const now = new Date('2026-12-19T12:00:00Z');
const messages = result => result.errors.map(error => `${error.path} ${error.message}`).join('\n');

test('the example in the repository is valid', () => {
  const result = validateDocument(example(), { origin: 'https://casino.example', now });
  assert.equal(result.valid, true, messages(result));
  assert.deepEqual(result.warnings, []);
});

test('a missing required field is an error', () => {
  const document = example();
  delete document.games[0].rtp_percent;
  const result = validateDocument(document, { now });
  assert.equal(result.valid, false);
  assert.match(messages(result), /\/games\/0 must have required property 'rtp_percent'/);
});

test('a ratio written instead of a percent is caught: 0.945 by the two-decimal rule, 0.95 by a warning', () => {
  const document = example();
  document.games[0].rtp_percent = 0.945;
  const result = validateDocument(document, { now });
  assert.equal(result.valid, false);
  assert.match(messages(result), /\/games\/0\/rtp_percent has more than two decimals/);
  document.games[0].rtp_percent = 0.95;
  const second = validateDocument(document, { now });
  assert.equal(second.valid, true);
  assert.match(second.warnings.map(w => w.message).join('\n'), /unusually low for a slot/);
});

test('more than two decimals is an error, two is fine', () => {
  const document = example();
  document.games[0].rtp_percent = 96.505;
  assert.match(messages(validateDocument(document, { now })), /more than two decimals \(96\.505\)/);
  document.games[0].rtp_percent = 96.51;
  assert.equal(validateDocument(document, { now }).valid, true);
});

test('a percent above 100 or at 0 is an error', () => {
  const document = example();
  document.games[0].rtp_percent = 100.5;
  assert.equal(validateDocument(document, { now }).valid, false);
  document.games[0].rtp_percent = 0;
  assert.equal(validateDocument(document, { now }).valid, false);
});

test('the same game twice for overlapping jurisdictions is an error; separate jurisdictions are fine', () => {
  const document = example();
  document.games.push({ ...document.games[0], rtp_percent: 96.5 });
  assert.match(messages(validateDocument(document, { now })), /\/games\/2 repeats \/games\/0/);
  const split = example();
  split.operator.licences.push({ regulator: 'Second Authority (fictional)', jurisdiction: 'XB' });
  split.games[0].jurisdictions = ['XA'];
  split.games.push({ ...split.games[0], jurisdictions: ['XB'], rtp_percent: 96.5 });
  const result = validateDocument(split, { now });
  assert.equal(result.valid, true, messages(result));
});

test('mode "other" needs a label', () => {
  const document = example();
  document.games[0].modes.push({ mode: 'other', rtp_percent: 95 });
  assert.match(messages(validateDocument(document, { now })), /must have required property 'label'/);
});

test('a jackpot must say whether it is inside the RTP', () => {
  const document = example();
  delete document.games[1].jackpot.included_in_rtp;
  assert.match(messages(validateDocument(document, { now })), /included_in_rtp/);
});

test('an unknown field is an error (no silent extensions in 0.1)', () => {
  const document = example();
  document.games[0].colour = 'gold';
  assert.match(messages(validateDocument(document, { now })), /must NOT have additional properties: colour/);
});

test('site must be the origin that served the file', () => {
  const result = validateDocument(example(), { origin: 'https://other.example', now });
  assert.equal(result.valid, false);
  assert.match(messages(result), /\/site is https:\/\/casino\.example, but the file was served by https:\/\/other\.example/);
});

test('a page on another host is a warning, not an error', () => {
  const document = example();
  document.games[0].page = 'https://cdn.example/games/example-slot';
  const result = validateDocument(document, { origin: 'https://casino.example', now });
  assert.equal(result.valid, true);
  assert.match(result.warnings.map(w => w.message).join('\n'), /is on cdn\.example, not on casino\.example/);
});

test('generated_at in the future is an error, ten minutes of skew are allowed', () => {
  const document = example();
  document.generated_at = '2026-12-19T12:05:00Z';
  assert.equal(validateDocument(document, { now }).valid, true);
  document.generated_at = '2026-12-20T12:00:00Z';
  assert.match(messages(validateDocument(document, { now })), /lies in the future/);
});

test('a game jurisdiction without a licence is a warning', () => {
  const document = example();
  document.games[0].jurisdictions = ['XB'];
  const result = validateDocument(document, { now });
  assert.equal(result.valid, true);
  assert.match(result.warnings.map(w => w.message).join('\n'), /XB is not among the operator's licences/);
});

test('not an object at all', () => {
  assert.equal(validateDocument([], { now }).valid, false);
  assert.equal(validateDocument(null, { now }).valid, false);
});

test('a host or an origin resolves to the well-known address; a path is a file', () => {
  assert.deepEqual(resolveTarget('casino.example'), { kind: 'url', url: 'https://casino.example/.well-known/rtp-disclosure.json', origin: 'https://casino.example' });
  assert.equal(resolveTarget('https://casino.example').url, 'https://casino.example/.well-known/rtp-disclosure.json');
  assert.equal(resolveTarget('https://casino.example/custom/rtp.json').url, 'https://casino.example/custom/rtp.json');
  assert.equal(resolveTarget('examples/example.json').kind, 'file');
});

test('load() reads over HTTP, notes a wrong content type and a missing CORS header', async () => {
  const body = JSON.stringify(example());
  const fakeFetch = async url => ({ ok: true, status: 200, headers: new Headers({ 'content-type': 'text/plain' }), text: async () => body, url });
  const loaded = await load('casino.example', { fetchImpl: fakeFetch });
  assert.equal(loaded.url, 'https://casino.example/.well-known/rtp-disclosure.json');
  assert.equal(loaded.document.site, 'https://casino.example');
  assert.match(loaded.notes.map(n => n.message).join('\n'), /Content-Type is "text\/plain"/);
  assert.match(loaded.notes.map(n => n.message).join('\n'), /Access-Control-Allow-Origin/);
  const missing = async () => ({ ok: false, status: 404, headers: new Headers(), text: async () => '' });
  await assert.rejects(load('casino.example', { fetchImpl: missing }), /HTTP 404/);
});

test('the command line reports and exits 0 for the example, 1 for a broken file', () => {
  const bin = new URL('../bin/rtp-disclosure-validate.mjs', import.meta.url);
  const good = execFileSync(process.execPath, [bin.pathname.replace(/^\/([A-Za-z]:)/, '$1'), new URL('../../examples/example.json', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')]).toString();
  assert.match(good, /valid, 2 game entries/);
  const broken = new URL('./fixtures/broken.json', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
  const document = example();
  document.games[0].rtp_percent = 101;
  fs.writeFileSync(broken, JSON.stringify(document));
  let code = 0, out = '';
  try { execFileSync(process.execPath, [bin.pathname.replace(/^\/([A-Za-z]:)/, '$1'), broken, '--json']); } catch (error) { code = error.status; out = error.stdout.toString(); }
  assert.equal(code, 1);
  assert.equal(JSON.parse(out).valid, false);
});
