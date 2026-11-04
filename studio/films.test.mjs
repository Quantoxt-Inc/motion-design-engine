// Scaffold + gates against a throwaway copy of the factory layout (never touches brands/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, cpSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeResult } from '../lib/gate.mjs';
import { scaffold, gates, shotlist, approveShotlist, revokeShotlist, approvePrimary, revokePrimary, films, briefDrift, syncBrief, attention, makeVersion, splitVersion, versions, makeRevision, reviseFilm, recheckFilm, filmLocked, revisionSource } from './films.mjs';
import { addNote, readContent } from './edits.mjs';
import { execFileSync } from 'node:child_process';
import { parse, serialize } from './brief.mjs';

const REAL = fileURLToPath(new URL('..', import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'studio-films-'));
cpSync(join(REAL, 'brands', '_template'), join(root, 'brands', '_template'), { recursive: true });
mkdirSync(join(root, '_raw'));
const TEMPLATE = readFileSync(join(REAL, '_raw', 'brief-template.md'), 'utf8');
writeFileSync(join(root, '_raw', 'brief-template.md'), TEMPLATE);

// A brief with 20s, 9:16 + 1:1, 110 BPM
const model = parse(TEMPLATE);
const blocks = model.sections.flatMap((s) => s.blocks);
const opt = (label, re) => blocks.find((b) => b.label === label).options.find((o) => re.test(o.parts[0].text)).line;
writeFileSync(join(root, '_raw', 'acme.md'), serialize(model, {
  checks: { [opt('Duration', /^20s/)]: true, [opt('Formats', /^9:16/)]: true, [opt('Formats', /^1:1/)]: true, [opt('Tempo', /^110/)]: true },
  inputs: { [model.head.title.line]: ['Acme'] },
}));
test.after(() => rmSync(root, { recursive: true, force: true }));

test('scaffold copies the template, the brief, and fills film.json', async () => {
  const r = await scaffold(root, 'acme');
  assert.equal(r.status, 201);
  for (const f of ['index.html', 'README.md', 'docs/style_guide.md', 'docs/brief.md']) assert.ok(existsSync(join(root, 'brands/acme', f)), f);
  assert.ok(existsSync(join(root, 'brands/acme/assets')) && existsSync(join(root, 'brands/acme/out')), 'empty dirs copied');
  assert.equal(readFileSync(join(root, 'brands/acme/docs/brief.md'), 'utf8'), readFileSync(join(root, '_raw/acme.md'), 'utf8'));
  const film = JSON.parse(readFileSync(join(root, 'brands/acme/film.json'), 'utf8'));
  assert.equal(film.dur, 20); assert.equal(film.bpm, 110); assert.equal(film.w, 1080); assert.equal(film.h, 1920);
  assert.deepEqual(film.formats.map((f) => f.name), ['vertical', 'square']);
  assert.equal(film.fps, 60, 'untouched template keys kept');
});

test('scaffold refuses to overwrite and needs a saved brief', async () => {
  assert.equal((await scaffold(root, 'acme')).status, 409);
  assert.equal((await scaffold(root, 'nope')).status, 404);
});

test('gates advance with the files the pipeline writes', async () => {
  const dir = join(root, 'brands/acme');
  let g = await gates(root, 'acme');
  assert.deepEqual(g.gates.map((x) => x.state), ['done', 'current', 'todo', 'todo', 'todo', 'todo', 'todo', 'todo', 'todo']);

  writeFileSync(join(dir, 'assets/logo.png'), 'x');
  g = await gates(root, 'acme');
  assert.equal(g.gates[1].state, 'current', 'template style guide alone is not done');
  writeFileSync(join(dir, 'docs/style_guide.md'), '# Style guide — Acme\n');
  writeFileSync(join(dir, 'docs/shotlist.md'), '# Shotlist');
  writeFileSync(join(dir, 'out/animatic.mp4'), 'x');
  writeFileSync(join(dir, 'docs/review_log.md'), '## Round 1\n## Round 2\n## round 3\n');
  g = await gates(root, 'acme');
  assert.equal(g.gates[2].state, 'current', 'a written shotlist is not done until approved');
  assert.equal(g.gates[2].approval, 'waiting');
  const r = await shotlist(root, 'acme');
  assert.equal((await approveShotlist(root, 'acme', r.sha256)).status, 200);
  g = await gates(root, 'acme');
  assert.deepEqual(g.gates.map((x) => x.state), ['done', 'done', 'done', 'done', 'current', 'todo', 'todo', 'todo', 'todo']);
  assert.match(g.gates[4].evidence, /3 of 4/);

  writeFileSync(join(dir, 'docs/review_log.md'), '## Round 1\n## Round 2\n## Round 3\n## Round 4\n');
  g = await gates(root, 'acme');
  assert.equal(g.gates[5].id, 'checks');
  assert.equal(g.gates[5].state, 'current');
  assert.match(g.gates[5].evidence, /check\.mjs not run yet · holds\.mjs not run yet/);
  writeResult(dir, 'check', { ok: false, formats: { vertical: { failures: [{ kind: 'click-target', t: 24, msg: 'click at 24s misses "unlock" by (0, 38)px' }] } } });
  writeResult(dir, 'holds', { ok: true, pops: [], holds: [] });
  g = await gates(root, 'acme');
  assert.equal(g.gates[5].state, 'current');
  assert.match(g.gates[5].evidence, /check\.mjs 1 problem: 24\.00s click at 24s misses "unlock"/);
  writeResult(dir, 'check', { ok: true, formats: {} });
  assert.equal((await gates(root, 'acme')).gates[5].state, 'done');
  writeFileSync(join(dir, 'index.html'), readFileSync(join(dir, 'index.html'), 'utf8') + '\n<!-- edit -->');
  g = await gates(root, 'acme');
  assert.equal(g.gates[5].state, 'current', 'editing the film makes the results stale');
  assert.match(g.gates[5].evidence, /out of date/);
  writeResult(dir, 'check', { ok: true, formats: {} });
  writeResult(dir, 'holds', { ok: true, pops: [], holds: [] });

  // Primary render: watched and approved before the other formats.
  g = await gates(root, 'acme');
  assert.deepEqual([g.gates[6].id, g.gates[6].state, g.gates[6].approval], ['primary', 'current', 'missing']);
  writeFileSync(join(dir, 'out/silent_vertical.mp4'), 'x');
  g = await gates(root, 'acme');
  assert.equal(g.gates[6].approval, 'waiting');
  assert.equal((await approvePrimary(root, 'acme', 'old-stamp')).status, 409, 'only approve the render you watched');
  assert.equal((await approvePrimary(root, 'acme', g.gates[6].stamp)).status, 200);
  g = await gates(root, 'acme');
  assert.deepEqual([g.gates[6].state, g.gates[6].approval, g.gates[7].state], ['done', 'approved', 'current']);
  assert.equal(g.gates[7].evidence, 'still to render: out/silent_square.mp4', 'the formats the brief asked for');
  writeFileSync(join(dir, 'out/silent_vertical.mp4'), 'xx');   // re-rendered after the OK
  assert.equal((await gates(root, 'acme')).gates[6].approval, 'stale');
  assert.equal((await approvePrimary(root, 'acme', (await gates(root, 'acme')).gates[6].stamp)).status, 200);
  assert.equal((await revokePrimary(root, 'acme')).status, 200);
  assert.equal((await gates(root, 'acme')).gates[6].approval, 'waiting');
  assert.equal((await approvePrimary(root, 'acme', (await gates(root, 'acme')).gates[6].stamp)).status, 200);

  for (const f of ['silent_square.mp4', 'silent_wide.mp4', 'acme-vertical-1080x1920.mp4', 'contact.png', 'poster.png']) writeFileSync(join(dir, 'out', f), 'x');
  g = await gates(root, 'acme');
  assert.equal(g.done, 9);
  assert.match(g.gates[8].evidence, /acme-vertical-1080x1920\.mp4/);
  assert.ok(g.gates.every((x) => x.updated), 'timestamps on done gates');
  for (const n of ['check', 'holds']) rmSync(join(dir, 'out', `${n}.json`));
  g = await gates(root, 'acme');
  assert.equal(g.gates[5].state, 'done', 'a film rendered before the checks existed is not blocked');
  assert.match(g.gates[5].evidence, /before the machine checks existed/);
  const ap = JSON.parse(readFileSync(join(dir, 'docs/approvals.json'), 'utf8')); delete ap.primary;
  writeFileSync(join(dir, 'docs/approvals.json'), JSON.stringify(ap));
  g = await gates(root, 'acme');
  assert.equal(g.gates[6].state, 'done', 'nor by the primary review');
  assert.match(g.gates[6].evidence, /before the primary review existed/);
  writeFileSync(join(dir, 'out/render-gate.json'), JSON.stringify({ skipped: true, at: '2026-10-07T20:00:00Z' }));
  g = await gates(root, 'acme');
  assert.equal(g.gates[5].state, 'current', '--skip-checks is shown, not hidden');
  assert.match(g.gates[5].evidence, /forced with --skip-checks/);
  rmSync(join(dir, 'out/render-gate.json'));
  assert.equal(await gates(root, 'missing'), null);
});

test('shotlist approval is tied to the exact text you read', async () => {
  const dir = join(root, 'brands/acme');
  writeFileSync(join(dir, 'docs/shotlist.md'), '# Shotlist v1\n');
  await revokeShotlist(root, 'acme');
  const v1 = await shotlist(root, 'acme');
  assert.equal(v1.approval, null);
  // the hash matches what `sha256sum` prints, so the agent can verify from the shell
  assert.equal(v1.sha256, execFileSync('sha256sum', [join(dir, 'docs/shotlist.md')], { encoding: 'utf8' }).split(' ')[0]);

  // approving a version you didn't see is refused
  assert.equal((await approveShotlist(root, 'acme', 'deadbeef')).status, 409);
  assert.equal((await approveShotlist(root, 'acme', v1.sha256)).status, 200);
  const saved = JSON.parse(readFileSync(join(dir, 'docs/approvals.json'), 'utf8'));
  assert.equal(saved.shotlist.sha256, v1.sha256);
  assert.equal((await gates(root, 'acme')).gates[2].approval, 'approved');

  // the agent edits the shotlist after approval → stale, needs your OK again
  writeFileSync(join(dir, 'docs/shotlist.md'), '# Shotlist v2\n');
  const g = await gates(root, 'acme');
  assert.equal(g.gates[2].approval, 'stale');
  assert.equal(g.gates[2].state, 'current');
  assert.equal((await shotlist(root, 'acme')).current, false);

  await revokeShotlist(root, 'acme');
  assert.equal((await gates(root, 'acme')).gates[2].approval, 'waiting');
  assert.equal((await shotlist(root, 'missing')).status, 404);
});

test('brief drift, sync, and what needs you', async () => {
  const dir = join(root, 'brands/acme');
  assert.deepEqual(await films(root), ['acme'], 'the template is not a film');
  assert.equal(await briefDrift(root, 'acme'), 'same');
  writeFileSync(join(dir, 'docs/shotlist.md'), '# Shotlist v3\n');
  await revokeShotlist(root, 'acme');
  // in production (not delivered): hide the master for this part
  renameSync(join(dir, 'out/acme-vertical-1080x1920.mp4'), join(dir, 'out/hidden.mp4'));

  const raw = readFileSync(join(root, '_raw/acme.md'), 'utf8');
  writeFileSync(join(root, '_raw/acme.md'), raw + '\nOne more note.\n');
  assert.equal(await briefDrift(root, 'acme'), 'changed');

  const hist = (slug) => (slug === 'acme' ? [{ id: 's2', state: 'exited', exitCode: 1, resumable: true }] : []);
  const items = await attention(root, hist);
  assert.deepEqual(items.map((i) => i.kind), ['shotlist', 'brief', 'agent']);
  assert.match(items[2].text, /code 1/);
  // a user-stopped agent (129) or a clean exit is not your problem
  assert.deepEqual((await attention(root, () => [{ id: 'x', state: 'exited', exitCode: 129 }])).map((i) => i.kind), ['shotlist', 'brief']);

  assert.equal((await makeVersion(root, 'acme')).status, 409, 'no v2 of a film still in production');
  assert.equal((await syncBrief(root, 'acme')).status, 200);
  assert.equal(await briefDrift(root, 'acme'), 'same');
  assert.equal(readFileSync(join(dir, 'docs/brief.md'), 'utf8'), raw + '\nOne more note.\n');
  assert.equal((await syncBrief(root, 'missing')).status, 404);
  renameSync(join(dir, 'out/hidden.mp4'), join(dir, 'out/acme-vertical-1080x1920.mp4'));
});

test('a delivered film is never synced: its brief change makes v2, seeded from v1', async () => {
  const v1 = join(root, 'brands/acme');
  writeFileSync(join(v1, 'docs/style_guide.md'), '# Style guide — Acme (researched)\n');
  writeFileSync(join(v1, 'docs/lessons.md'), '- grain at CRF 16 doubles file size\n');
  writeFileSync(join(v1, 'film.json'), JSON.stringify({ ...JSON.parse(readFileSync(join(v1, 'film.json'), 'utf8')), sub: 6 }));
  // the brief changes after delivery: 20s → 30s
  const model = parse(TEMPLATE);
  const blocks = model.sections.flatMap((x) => x.blocks);
  const opt = (label, re) => blocks.find((b) => b.label === label).options.find((o) => re.test(o.parts[0].text)).line;
  writeFileSync(join(root, '_raw/acme.md'), serialize(model, {
    checks: { [opt('Duration', /^30s/)]: true, [opt('Formats', /^9:16/)]: true, [opt('Tempo', /^110/)]: true },
    inputs: { [model.head.title.line]: ['Acme'] },
  }));
  assert.deepEqual((await attention(root)).filter((i) => i.slug === 'acme').map((i) => i.kind), ['shotlist', 'version']);
  // same brief as the delivered film → no new version
  const changed = readFileSync(join(root, '_raw/acme.md'), 'utf8');
  writeFileSync(join(root, '_raw/acme.md'), readFileSync(join(v1, 'docs/brief.md'), 'utf8'));
  assert.equal((await makeVersion(root, 'acme')).status, 409, 'no redo without a brief change');
  writeFileSync(join(root, '_raw/acme.md'), changed);
  assert.equal((await syncBrief(root, 'acme')).status, 409, 'delivered film is left as delivered');

  const r = await makeVersion(root, 'acme');
  assert.equal(r.status, 201);
  assert.equal(r.slug, 'acme-v2');
  const v2 = join(root, 'brands/acme-v2');
  assert.equal(readFileSync(join(v2, 'docs/brief.md'), 'utf8'), readFileSync(join(root, '_raw/acme.md'), 'utf8'));
  assert.ok(existsSync(join(v2, 'assets/logo.png')), 'assets carried over');
  assert.match(readFileSync(join(v2, 'docs/style_guide.md'), 'utf8'), /researched/);
  assert.match(readFileSync(join(v2, 'docs/lessons.md'), 'utf8'), /grain/, 'lessons carry over');
  const film = JSON.parse(readFileSync(join(v2, 'film.json'), 'utf8'));
  assert.equal(film.sub, 6, 'v1 tuning kept');
  assert.equal(film.dur, 30, 'new brief applied');
  const note = readFileSync(join(v2, 'docs/previous-version.md'), 'utf8');
  assert.match(note, /brands\/acme\//);
  assert.ok(r.changes.changed.length > 0);
  assert.ok(!existsSync(join(v2, 'docs/shotlist.md')) && !existsSync(join(v2, 'docs/approvals.json')), 'shotlist and approval start fresh');
  assert.ok(!existsSync(join(v2, 'out/acme-vertical-1080x1920.mp4')), 'v1 renders not copied');

  // v2 has research already: the assets gate is done, the shotlist gate is next
  const g = await gates(root, 'acme-v2');
  assert.deepEqual(g.gates.slice(0, 3).map((x) => x.state), ['done', 'done', 'current']);
  assert.deepEqual(splitVersion(root, 'acme-v2'), { base: 'acme', version: 2 });
  assert.deepEqual(splitVersion(root, 'nobody-v2'), { base: 'nobody-v2', version: 1 }, 'a real brand called x-v2');
  assert.deepEqual((await versions(root, 'acme')).map((v) => v.slug), ['acme', 'acme-v2']);
  // drift now follows the newest version only; v1 stays quiet
  assert.equal(await briefDrift(root, 'acme-v2'), 'same');
  assert.deepEqual((await attention(root)).map((i) => `${i.slug}:${i.kind}`), ['acme:shotlist']);
  assert.equal((await makeVersion(root, 'acme')).status, 409, 'v3 waits until v2 is delivered');
  rmSync(v2, { recursive: true });
});

test('revisions: notes work on a film in production; a delivered one is copied, never touched', async () => {
  writeFileSync(join(root, '_raw', 'rev.md'), serialize(model, { checks: { [opt('Duration', /^20s/)]: true, [opt('Formats', /^9:16/)]: true, [opt('Formats', /^1:1/)]: true }, inputs: { [model.head.title.line]: ['Rev'] } }));
  await scaffold(root, 'rev');
  const dir = join(root, 'brands', 'rev'), revise = reviseFilm(root), recheck = recheckFilm(root);
  assert.equal(readContent(dir).status, 200, 'a new film starts with a content.json');

  assert.equal(revise('rev').status, 400, 'nothing to send yet');
  addNote(dir, { where: { t: 3 }, text: 'late' }, { dur: 20 }, { kind: 'film', rel: 'brands/rev' });
  assert.deepEqual(revise('rev'), { target: 'docs/revisions.md', prompt: 'follow brands/rev/docs/revisions.md' });
  assert.equal(await revisionSource(root, 'rev'), null, 'nothing rendered yet');
  writeFileSync(join(dir, 'out', 'animatic.mp4'), 'x');
  assert.equal((await revisionSource(root, 'rev')).file, 'animatic.mp4');

  // The re-check stops at the primary until the human's OK. Then the rest, then delivery.
  const before = recheck('rev').line, primary = JSON.parse(readFileSync(join(dir, 'film.json'), 'utf8')).formats[0].name;
  assert.match(before, /^node check\.mjs --dir brands\/rev && node render-parallel\.mjs --dir brands\/rev --scan && node holds\.mjs --dir brands\/rev && /);
  assert.ok(before.endsWith(`--all-formats --formats ${primary}`));
  assert.doesNotMatch(before, /finalize/);

  assert.equal((await makeRevision(root, 'rev')).status, 409, 'not delivered: notes go on the film itself');
  // Deliver it: audio and a render in out/, a final, an approved shotlist and a primary OK.
  for (const f of ['music.wav', 'silent_x.mp4', 'rev-vertical-1080x1920.mp4']) writeFileSync(join(dir, 'out', f), f);
  writeFileSync(join(dir, 'index.html'), '<!-- the film -->');
  writeFileSync(join(dir, 'docs', 'shotlist.md'), '# shots');
  await approveShotlist(root, 'rev', (await shotlist(root, 'rev')).sha256);
  const stampBefore = readFileSync(join(dir, 'docs', 'approvals.json'), 'utf8');
  assert.equal(revise('rev').status, 409);
  assert.equal(recheck('rev').status, 409);
  assert.ok(filmLocked(root, 'rev'));

  const r = await makeRevision(root, 'rev');
  assert.deepEqual([r.status, r.slug, r.version, r.previous], [201, 'rev-v2', 2, 'rev']);
  const next = join(root, 'brands', 'rev-v2');
  assert.equal(readFileSync(join(next, 'index.html'), 'utf8'), '<!-- the film -->', 'the code comes along');
  assert.ok(existsSync(join(next, 'out', 'music.wav')), 'so does the sound');
  assert.ok(!existsSync(join(next, 'out', 'silent_x.mp4')) && !existsSync(join(next, 'out', 'rev-vertical-1080x1920.mp4')), 'renders stay behind');
  assert.ok(!existsSync(join(next, 'docs', 'revisions.json')), 'old notes stay behind');
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(next, 'docs', 'approvals.json'), 'utf8'))), ['shotlist']);
  assert.equal((await shotlist(root, 'rev-v2')).current, true, 'same shotlist, same OK');
  assert.equal(filmLocked(root, 'rev-v2'), null);
  const src = await revisionSource(root, 'rev-v2');
  assert.deepEqual([src.slug, src.file], ['rev', 'rev-vertical-1080x1920.mp4'], 'nothing rendered yet: you watch the film it came from');
  assert.equal(readFileSync(join(dir, 'docs', 'approvals.json'), 'utf8'), stampBefore, 'the delivered film is untouched');
  assert.equal((await makeRevision(root, 'rev')).status, 409, 'only the newest version');
  assert.equal(recheck('rev-v2').line.startsWith('node check.mjs --dir brands/rev-v2'), true);
});

