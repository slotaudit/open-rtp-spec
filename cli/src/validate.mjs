// Checks an RTP disclosure document against the schema and the rules of SPEC.md section 4.
// validateDocument(document, { origin, now }) -> { valid, errors: [{ path, message }], warnings: [{ path, message }] }
import fs from 'node:fs';
import Ajv2020Module from 'ajv/dist/2020.js';
import addFormatsModule from 'ajv-formats';

const Ajv2020 = Ajv2020Module.default ?? Ajv2020Module;
const addFormats = addFormatsModule.default ?? addFormatsModule;
const schema = JSON.parse(fs.readFileSync(new URL('../schema/rtp-disclosure.schema.json', import.meta.url), 'utf8'));
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
addFormats(ajv);
const checkSchema = ajv.compile(schema);

const decimals = value => { const text = String(value); if (/e/i.test(text)) return Number(value.toFixed(12)).toString().split('.')[1]?.length ?? 0; return text.split('.')[1]?.length ?? 0; };
const percentPaths = document => (document.games ?? []).flatMap((game, i) => [
  [`/games/${i}/rtp_percent`, game.rtp_percent],
  ...(game.modes ?? []).map((mode, j) => [`/games/${i}/modes/${j}/rtp_percent`, mode.rtp_percent]),
  ...(game.jackpot?.contribution_percent != null ? [[`/games/${i}/jackpot/contribution_percent`, game.jackpot.contribution_percent]] : []),
]).filter(([, value]) => typeof value === 'number');

export function validateDocument(document, { origin = null, now = new Date() } = {}) {
  const errors = [], warnings = [];
  if (!checkSchema(document)) {
    for (const error of checkSchema.errors) errors.push({ path: error.instancePath || '/', message: `${error.message}${error.params?.additionalProperty ? `: ${error.params.additionalProperty}` : ''}` });
  }
  if (document === null || typeof document !== 'object' || Array.isArray(document)) return { valid: false, errors, warnings };

  // Rule 2: at most two decimals.
  for (const [path, value] of percentPaths(document)) if (decimals(value) > 2) errors.push({ path, message: `has more than two decimals (${value})` });
  for (const [path, value] of percentPaths(document)) if (!path.endsWith('contribution_percent') && value > 0 && value < 50) warnings.push({ path, message: `is ${value}: unusually low for a slot; a percent, not a ratio, is expected` });

  // Rule 3: one entry per game and configuration.
  const seen = [];
  (document.games ?? []).forEach((game, i) => {
    if (!game || typeof game !== 'object') return;
    const key = `${String(game.studio ?? '').toLowerCase()}|${String(game.studio_game_id ?? game.title ?? '').toLowerCase()}`;
    const where = new Set(game.jurisdictions ?? ['*']);
    for (const other of seen) {
      const overlap = other.where.has('*') || where.has('*') || [...where].some(code => other.where.has(code));
      if (other.key === key && overlap) errors.push({ path: `/games/${i}`, message: `repeats /games/${other.index} (same studio and game, overlapping jurisdictions)` });
    }
    seen.push({ key, where, index: i });
  });

  // Rule 4: site is the serving origin; pages on the same host.
  let siteHost = null;
  try { siteHost = typeof document.site === 'string' ? new URL(document.site).host : null; } catch { /* reported by the schema */ }
  if (origin && siteHost && new URL(origin).host !== siteHost) errors.push({ path: '/site', message: `is ${document.site}, but the file was served by ${origin}` });
  (document.games ?? []).forEach((game, i) => {
    if (!game?.page || !siteHost) return;
    try { if (new URL(game.page).host !== siteHost) warnings.push({ path: `/games/${i}/page`, message: `is on ${new URL(game.page).host}, not on ${siteHost}` }); } catch { /* reported by the schema */ }
  });

  // Rule 5: generated_at not in the future (ten minutes of clock skew allowed).
  const generated = typeof document.generated_at === 'string' ? Date.parse(document.generated_at) : NaN;
  if (!Number.isNaN(generated) && generated > now.getTime() + 10 * 60 * 1000) errors.push({ path: '/generated_at', message: `lies in the future (${document.generated_at})` });

  // A jurisdiction on a game should be one the operator holds a licence for.
  const licensed = new Set((document.operator?.licences ?? []).map(licence => licence?.jurisdiction).filter(Boolean));
  (document.games ?? []).forEach((game, i) => (game?.jurisdictions ?? []).forEach((code, j) => {
    if (licensed.size && !licensed.has(code)) warnings.push({ path: `/games/${i}/jurisdictions/${j}`, message: `${code} is not among the operator's licences` });
  }));

  return { valid: errors.length === 0, errors, warnings };
}

// A host, an origin or a full URL: where the file lives. Anything else is read as a local path.
export function resolveTarget(target) {
  if (/^https?:\/\//i.test(target)) {
    const url = new URL(target);
    if (url.pathname === '/' || url.pathname === '') url.pathname = '/.well-known/rtp-disclosure.json';
    return { kind: 'url', url: url.href, origin: url.origin };
  }
  if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(target) && !fs.existsSync(target)) {
    const url = new URL(`https://${target}/.well-known/rtp-disclosure.json`);
    return { kind: 'url', url: url.href, origin: url.origin };
  }
  return { kind: 'file', path: target, origin: null };
}

export async function load(target, { fetchImpl = globalThis.fetch, timeoutMs = 15000 } = {}) {
  const where = resolveTarget(target);
  if (where.kind === 'file') return { ...where, document: JSON.parse(fs.readFileSync(where.path, 'utf8')), notes: [] };
  const response = await fetchImpl(where.url, { headers: { accept: 'application/json', 'user-agent': 'rtp-disclosure-validate/0.1' }, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error(`${where.url}: HTTP ${response.status}`);
  const notes = [];
  const type = response.headers.get('content-type') ?? '';
  if (!/^application\/json\b/i.test(type)) notes.push({ path: 'HTTP', message: `Content-Type is "${type || 'missing'}", expected application/json` });
  if (response.headers.get('access-control-allow-origin') !== '*') notes.push({ path: 'HTTP', message: 'no "Access-Control-Allow-Origin: *" (recommended, SPEC.md section 2)' });
  const body = await response.text();
  let document;
  try { document = JSON.parse(body); } catch (error) { throw new Error(`${where.url}: not valid JSON (${error.message})`); }
  return { ...where, document, notes };
}
