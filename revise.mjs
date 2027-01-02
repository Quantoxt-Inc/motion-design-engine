// Revision runs (studio/edits.mjs): prove a small change stayed small.
// node revise.mjs --dir <job> baseline      before editing: hash every sampled frame (film) or panel (image job) → out/revise-baseline.json
// node revise.mjs --dir <job> changed       after editing: which time windows or panels differ → out/revise-changed.json
//                                           Exit 0 = everything that changed sits near a note, 1 = something else changed, 2 = can't run.
// node revise.mjs --dir <job> done <id> "what changed"     mark a note done
// node revise.mjs --dir <job> list                         the open notes
// Films sample 10 frames a second at half size in the primary format ([--fps N]); image jobs paint every panel of the first format.
// Works because every film is a pure function of time and every panel a pure function of its index: same code, same pixels.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';
import { slashed } from './lib/system.mjs';
import { fileURLToPath } from 'node:url';
import { serve } from './lib/serve.mjs';
import { gpuMode, pickBrowser } from './lib/browser.mjs';
import { readNotes, openNotes, markDone, changedWindows, outsideNotes, whereLabel } from './studio/edits.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const rest = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const [mode, id, msg] = rest;
const fail = (m) => { console.error(m); process.exit(2); };
if (!opt('dir')) fail('pass --dir <job folder>');
const DIR = resolve(opt('dir'));
const IMAGE = existsSync(join(DIR, 'job.json'));
if (!IMAGE && !existsSync(join(DIR, 'film.json'))) fail(`${DIR} has no film.json or job.json`);
const OBJECT = IMAGE && existsSync(join(DIR, 'object.js'));   // a 3D job: only `list` and `done` apply
if (OBJECT && ['baseline', 'changed'].includes(mode)) fail('3D jobs have no pixel baseline. Look at out/loop.png instead.');
const info = { kind: OBJECT ? 'object' : IMAGE ? 'image' : 'film', rel: slashed(relative(HERE, DIR)) };
const conf = JSON.parse(readFileSync(join(DIR, IMAGE ? 'job.json' : 'film.json'), 'utf8'));
const BASE = join(DIR, 'out', 'revise-baseline.json');

// FNV-1a over the canvas pixels, in the page, so no frame leaves the browser.
const HASH = () => {
  const c = document.querySelector('canvas'), px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let h = 0x811c9dc5;
  for (let i = 0; i < px.length; i++) { h ^= px[i]; h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16);
};

async function hashes() {
  const { launch, card } = await pickBrowser(IMAGE ? 'off' : gpuMode(opt('gpu'), conf, DIR));
  const srv = await serve(DIR, [HERE]), browser = await launch();
  try {
    const first = conf.formats?.[0] ?? { w: conf.w ?? 1080, h: conf.h ?? 1920 };
    const half = (v) => Math.round(v / 4) * 2, w = half(first.w), h = half(first.h);
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(srv.url + `?w=${w}&h=${h}`);
    await page.waitForFunction(() => window.ready);
    await page.evaluate(() => window.ready);
    if (errors.length) fail(`page error: ${errors[0]}`);
    if (IMAGE) {
      const names = await page.evaluate(() => window.PANELS.map((p) => p.name)), list = [];
      for (let i = 0; i < names.length; i++) list.push(await page.evaluate(`(window.paint(${i}), (${HASH})())`));
      return { w, h, names, hashes: list };
    }
    const fps = Number(opt('fps', 10)), n = Math.floor((conf.dur ?? 20) * fps), list = [];
    for (let i = 0; i < n; i++) list.push(await page.evaluate(`(window.seek(${i / fps}), (${HASH})())`));
    return { w, h, fps, card, hashes: list };
  } finally { await browser.close(); srv.close(); }
}

if (mode === 'list') {
  const open = openNotes(DIR);
  console.log(open.length ? open.map((n) => `${n.id} · ${whereLabel(n.where)}: ${n.text}`).join('\n') : 'No open notes.');
} else if (mode === 'done') {
  if (!id) fail('usage: revise.mjs --dir <job> done <id> "what changed"');
  const r = markDone(DIR, id, msg ?? '', info);
  if (r.status !== 200) fail(r.error);
  console.log(`${id} done. Open notes left: ${openNotes(DIR).length}`);
} else if (mode === 'baseline') {
  mkdirSync(join(DIR, 'out'), { recursive: true });
  const b = await hashes();
  writeFileSync(BASE, JSON.stringify({ ...b, at: new Date().toISOString() }) + '\n');
  console.log(`baseline: ${b.hashes.length} ${IMAGE ? 'panels' : `frames at ${b.fps} fps`} → ${relative(DIR, BASE)}`);
} else if (mode === 'changed') {
  if (!existsSync(BASE)) fail('No baseline. It has to be taken before the edit: if you already edited, say so in the review log.');
  const before = JSON.parse(readFileSync(BASE, 'utf8'));
  // The same sampling as the baseline, or the comparison means nothing.
  if (!IMAGE && !args.includes('--fps')) args.push('--fps', String(before.fps));
  const now = await hashes();
  if (!IMAGE && (before.card ?? null) !== now.card) fail(`The baseline was painted ${before.card ? `on ${before.card}` : 'in software'} and this ${now.card ? `on ${now.card}` : 'in software'}, so every 3D frame differs. ${before.card ? 'Use the same graphics card.' : 'Run again with --gpu off.'}`);
  const notes = readNotes(DIR);
  let report;
  if (IMAGE) {
    const changed = now.hashes.flatMap((h, i) => (h === before.hashes[i] ? [] : [i + 1]));
    const named = new Set(notes.map((n) => n.where.panel).filter((p) => p != null));
    const stray = changed.filter((p) => !named.has(p));
    report = { changed, stray, panels: now.hashes.length, before: before.hashes.length };
    console.log(changed.length ? `changed panels: ${changed.join(', ')}` : 'nothing changed');
    if (before.hashes.length !== now.hashes.length) console.log(`panel count: ${before.hashes.length} → ${now.hashes.length}`);
  } else {
    const windows = changedWindows(before.hashes, now.hashes, 1 / now.fps), stray = outsideNotes(windows, notes);
    report = { windows, stray };
    console.log(windows.length ? `changed: ${windows.map((w) => `${w.from}–${w.to}s`).join(', ')}` : 'nothing changed');
  }
  writeFileSync(join(DIR, 'out', 'revise-changed.json'), JSON.stringify({ ...report, at: new Date().toISOString() }, null, 2) + '\n');
  if (report.stray.length) {
    console.log(`NOT NEAR ANY NOTE: ${report.stray.map((s) => (IMAGE ? `panel ${s}` : `${s.from}–${s.to}s`)).join(', ')}. Fix it, or say why it had to change.`);
    process.exit(1);
  }
} else fail('usage: revise.mjs --dir <job> baseline | changed | done <id> "msg" | list');
