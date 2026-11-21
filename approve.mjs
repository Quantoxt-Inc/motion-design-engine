// Human approvals without the studio (the portable skill has no studio UI).
// node approve.mjs --dir <film-dir> shotlist            approve the shotlist you just read
// node approve.mjs --dir <film-dir> primary             approve the primary render you just watched
// node approve.mjs --dir <film-dir> shotlist --revoke   withdraw it (also: primary --revoke)
// Records docs/approvals.json in the same shape the studio writes, so the
// renderer's gates (lib/gate.mjs) accept it. Approving what you haven't
// seen breaks the pipeline's cheapest catch: don't.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const DIR = resolve(opt('dir', '.'));
const [what] = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const revoke = args.includes('--revoke');
const fail = (m) => { console.error(m); process.exit(2); };

if (!['shotlist', 'primary'].includes(what)) fail('usage: approve.mjs --dir <film-dir> shotlist|primary [--revoke]');
if (!existsSync(join(DIR, 'film.json'))) fail(`${DIR}/film.json not found`);

const file = join(DIR, 'docs', 'approvals.json');
let approvals = {};
try { approvals = JSON.parse(readFileSync(file, 'utf8')); } catch {}
mkdirSync(join(DIR, 'docs'), { recursive: true });

if (revoke) {
  delete approvals[what];
  writeFileSync(file, JSON.stringify(approvals, null, 2) + '\n');
  console.log(`revoked: ${what}`);
  process.exit(0);
}

if (what === 'shotlist') {
  let text;
  try { text = readFileSync(join(DIR, 'docs', 'shotlist.md'), 'utf8'); }
  catch { fail('no docs/shotlist.md yet'); }
  approvals.shotlist = {
    approved: true,
    sha256: createHash('sha256').update(text, 'utf8').digest('hex'),
    at: new Date().toISOString(),
  };
  console.log(`shotlist approved: sha256 ${approvals.shotlist.sha256.slice(0, 12)}… (== sha256sum docs/shotlist.md)`);
} else {
  const { primaryReview, fingerprint } = await import('./lib/gate.mjs');
  const r = primaryReview(DIR);
  if (r.state === 'missing') fail(`no primary render yet (out/${r.primary.file}) — render it first`);
  approvals.primary = {
    approved: true, file: r.primary.file, stamp: r.stamp,
    fingerprint: fingerprint(DIR), at: new Date().toISOString(),
  };
  console.log(`primary approved: ${r.primary.file} @ ${r.stamp}`);
}
writeFileSync(file, JSON.stringify(approvals, null, 2) + '\n');
