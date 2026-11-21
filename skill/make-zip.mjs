// Build Agensi-ready zips from skill/. Free = pipeline only; pro = free + premium/.
// node skill/make-zip.mjs [--out dist]
// Validates first (Agensi ships text files only, so binaries and secrets fail the build,
// not their review): SKILL.md frontmatter, engine.lock pinned, text-only files, no secrets.
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKILL = join(ROOT, 'skill', 'motion-reel');
const ai = process.argv.indexOf('--out');
const OUT = resolve(ai >= 0 ? process.argv[ai + 1] : join(ROOT, 'dist'));
const fail = (m) => { console.error(`make-zip: ${m}`); process.exit(1); };
if (!existsSync(SKILL)) fail('skill/motion-reel/ not found');

// ── Validate ──
const fm = readFileSync(join(SKILL, 'SKILL.md'), 'utf8').match(/^---\n([\s\S]*?)\n---/);
if (!fm || !/^name:\s*\S+/m.test(fm[1]) || !/^description:\s*\S+/m.test(fm[1]))
  fail('SKILL.md needs name: + description: frontmatter');
const lock = existsSync(join(SKILL, 'engine.lock')) ? readFileSync(join(SKILL, 'engine.lock'), 'utf8').trim() : '';
if (!lock) fail('engine.lock is empty (pin the tested engine tag, e.g. v1.0.0)');
const SECRET = /(^|\/)\.env(\.|$)|secret|private[_-]?key|token/i;
const walk = (d) => execFileSync('find', [d, '-type', 'f']).toString().trim().split('\n').filter(Boolean);
for (const f of walk(SKILL)) {
  const rel = f.slice(SKILL.length + 1);
  if (rel === 'LISTING.md') continue;                       // store copy, never shipped
  if (SECRET.test(rel)) fail(`possible secret in zip: ${rel}`);
  const buf = readFileSync(f);
  if (buf.includes(0)) fail(`binary file (Agensi ships text only): ${rel}`);
}
try { execFileSync('bash', ['-n', join(SKILL, 'scripts', 'ensure-engine.sh')]); }
catch { fail('scripts/ensure-engine.sh failed bash -n'); }

// ── Zip ──
const hasPremium = existsSync(join(SKILL, 'premium'));
mkdirSync(OUT, { recursive: true });
const zip = (name, extra) => {
  const dest = join(OUT, name);
  rmSync(dest, { force: true });
  execFileSync('zip', ['-qr', dest, 'SKILL.md', 'README.md', 'engine.lock', 'scripts', ...(extra ?? [])], { cwd: SKILL });
  console.log(`${dest} (${execFileSync('unzip', ['-l', dest]).toString().split('\n').length - 5} files, ${lock})`);
};
zip('motion-reel.zip');
if (hasPremium) zip('motion-reel-pro.zip', ['premium']);
else console.log('no premium/ yet — pro zip skipped (free zip is the Agensi free listing)');
