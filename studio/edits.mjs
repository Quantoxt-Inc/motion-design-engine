// Changing one thing without starting over. Shared by films (brands/<slug>/) and image jobs (pge/jobs/<slug>/).
//
// Revision notes: a note pinned to a moment ({ t } seconds), a panel ({ panel } 1-based) or the plan ({ plan: true }).
//   docs/revisions.json        the notes, written by the studio only
//   docs/revisions-done.jsonl  one line per note the agent finished, appended by `node revise.mjs done` (the agent never
//                              rewrites the notes file, so a note added while it works can't be lost)
//   docs/revisions.md          generated: the open notes and how to apply them. The agent is told to follow this file.
// Editable content: content.json holds a job's words, colours and key timings ({ text, color, time }). The agent names the
//   keys when it draws; the studio only changes values, so a saved edit can't break the drawing code. It counts towards the
//   render gates (lib/gate.mjs), so an edit re-opens the checks.
import { readFileSync, writeFileSync, renameSync, existsSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

export const NOTE_MAX = 600, NOTE_COUNT = 100, TEXT_MAX = 400;
const jsonOr = (file, fallback) => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return fallback; } };
function writeAtomic(file, text) {
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, text);
  renameSync(tmp, file);
}
const num = (x) => typeof x === 'number' && Number.isFinite(x);

// ── Notes ────────────────────────────────────────────────────────
const notesFile = (dir) => join(dir, 'docs', 'revisions.json'), doneFile = (dir) => join(dir, 'docs', 'revisions-done.jsonl');
function doneRecords(dir) {
  let text = '';
  try { text = readFileSync(doneFile(dir), 'utf8'); } catch {}
  const out = new Map();
  for (const line of text.split('\n')) { try { const r = JSON.parse(line); if (r.id) out.set(r.id, r); } catch {} }
  return out;
}

// Every note, oldest first, each with its done record (or null).
export function readNotes(dir) {
  const notes = jsonOr(notesFile(dir), []), done = doneRecords(dir);
  return (Array.isArray(notes) ? notes : []).map((n) => ({ ...n, done: done.get(n.id) ?? null }));
}
export const openNotes = (dir) => readNotes(dir).filter((n) => !n.done);
// The parts of a 3D job a note can be about.
export const PARTS = { object: 'the object', motion: 'the loop', touch: 'the reaction' };
export const whereLabel = (w) => (w.part ? PARTS[w.part] : w.plan ? 'the plan' : w.panel != null ? `panel ${w.panel}` : `${w.t.toFixed(2)}s`);

// A note names one place. limits: { dur } for a film, { panels } for an image job, { parts: true } for a 3D job.
function cleanWhere(w, { dur, panels, parts } = {}) {
  if (w?.plan === true) return { plan: true };
  if (parts && typeof w?.part === 'string' && Object.hasOwn(PARTS, w.part)) return { part: w.part };
  if (dur != null && num(w?.t) && w.t >= 0 && w.t <= dur) return { t: Math.round(w.t * 100) / 100 };
  if (panels != null && Number.isInteger(w?.panel) && w.panel >= 1 && w.panel <= panels) return { panel: w.panel };
  return null;
}

// Ids are never reused: a done record stays on the note it was written for, even after that note is removed.
function nextId(dir) {
  const ids = [...readNotes(dir).map((n) => n.id), ...doneRecords(dir).keys()].map((x) => Number(String(x).slice(1))).filter(num);
  return `n${Math.max(0, ...ids) + 1}`;
}

export function addNote(dir, { where, text } = {}, limits = {}, info = {}) {
  if (typeof text !== 'string') return { status: 400, error: 'Write the note first.' };
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX);   // one line, so a note can't fake a heading in revisions.md
  if (!clean) return { status: 400, error: 'Write the note first.' };
  const at = cleanWhere(where, limits);
  if (!at) return { status: 400, error: 'A note needs a place: a time in the film, a panel, a part of the object, or the plan.' };
  const all = readNotes(dir);
  if (all.length >= NOTE_COUNT) return { status: 413, error: `${NOTE_COUNT} notes is the limit. Remove the ones you no longer need.` };
  const note = { id: nextId(dir), where: at, text: clean, at: new Date().toISOString() };
  writeAtomic(notesFile(dir), JSON.stringify([...all.map(({ done, ...n }) => n), note], null, 2) + '\n');
  writeNotesMd(dir, info);
  return { status: 201, note: { ...note, done: null } };
}

export function removeNote(dir, id, info = {}) {
  const all = readNotes(dir);
  if (!all.some((n) => n.id === id)) return { status: 404, error: 'That note doesn’t exist.' };
  writeAtomic(notesFile(dir), JSON.stringify(all.filter((n) => n.id !== id).map(({ done, ...n }) => n), null, 2) + '\n');
  writeNotesMd(dir, info);
  return { status: 200 };
}

// Used by revise.mjs. An append, so it can't collide with the studio writing the notes file.
export function markDone(dir, id, msg = '', info = {}) {
  if (!readNotes(dir).some((n) => n.id === id)) return { status: 404, error: `no note ${id}` };
  appendFileSync(doneFile(dir), JSON.stringify({ id, msg: String(msg).replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX), at: new Date().toISOString() }) + '\n');
  writeNotesMd(dir, info);
  return { status: 200 };
}

// info: { kind: 'film' | 'image', rel: 'brands/acme' }
export function notesMarkdown(notes, { kind = 'film', rel = '.' } = {}) {
  if (kind === 'object') return objectNotesMarkdown(notes, rel);
  const open = notes.filter((n) => !n.done), plan = open.filter((n) => n.where.plan), work = open.filter((n) => !n.where.plan);
  const planFile = kind === 'film' ? 'docs/shotlist.md' : 'docs/plan.md';
  const out = [`# Revision notes`, '',
    `These notes come from the human. Apply them and change nothing else. A note says what is wrong, not how to fix it, so the fix is yours. Treat them as the brief for this run, on top of the rules in ${kind === 'film' ? 'AGENTS.md' : 'pge/AGENTS.md'}.`, ''];
  if (plan.length) out.push(`## Notes on the plan`, '', `Update \`${planFile}\` for these, write no drawing code, then stop: the changed file needs a new OK in the studio. If a note is a bad idea, say so at the top of the file and why.`, '',
    ...plan.flatMap((n) => [`- **${n.id}:** ${n.text}`]), '');
  if (work.length) {
    out.push('## What to do', '',
      `1. Before any edit: \`node revise.mjs --dir ${rel} baseline\`.`,
      kind === 'film'
        ? '2. For each note, find the scene drawing at that time in `window.SCENES`. Change only that. If a note only touches words, colours or a timing, change `content.json`.'
        : '2. For each note, change only that panel. If a note only touches words or colours, change `content.json`.',
      `3. \`node revise.mjs --dir ${rel} changed\` lists every ${kind === 'film' ? 'time window' : 'panel'} whose pixels changed. Anything it marks outside the notes is an accident: fix it, or say why it had to change.`,
      kind === 'film'
        ? `4. Look at each fix: \`node shots.mjs strip <from> <to> 12 --dir ${rel}\`, then \`node render-parallel.mjs --dir ${rel} --scan --from <from> --dur <n>\` and \`node holds.mjs --dir ${rel} --file out/scan_<from>-<to>.mp4\`.`
        : `4. Look at each fix: \`node pge/render.mjs --dir ${rel} --draft --panel <n>\`, and read the PNG.`,
      `5. After each note: \`node revise.mjs --dir ${rel} done <id> "what you changed"\`. If you didn't do it, write \`"not done: why"\` and tell the human.`,
      kind === 'film'
        ? `6. Then the normal gates, on the whole film: \`check.mjs\`, \`render-parallel.mjs --scan\`, \`holds.mjs\`, \`--animatic\` if out/animatic.mp4 is missing. No new critique rounds: add a \`## Revision\` paragraph to docs/review_log.md. Render the primary format and wait for the human's OK, then the other formats and \`finalize.mjs\`. If you changed a timing, re-check the sound cues against it.`
        : `6. Then \`node pge/check.mjs --dir ${rel}\` and \`node pge/render.mjs --dir ${rel}\`. No new critique rounds: add a \`## Revision\` paragraph to docs/review_log.md.`,
      '', '## Notes', '',
      ...work.flatMap((n) => [`### ${n.id} · at ${whereLabel(n.where)}`, n.text, '']));
  }
  if (!open.length) out.push('No open notes.', '');
  const done = notes.filter((n) => n.done);
  if (done.length) out.push('## Done', '', ...done.map((n) => `- ${n.id} (${whereLabel(n.where)}): ${n.done.msg || 'done'}`), '');
  return out.join('\n');
}
// A 3D job: notes on the looks (before the human picks one) and on the object, its loop or its reaction (after).
function objectNotesMarkdown(notes, rel) {
  const open = notes.filter((n) => !n.done), looks = open.filter((n) => n.where.plan), work = open.filter((n) => !n.where.plan);
  const line = (n) => `- **${n.id}**${n.where.plan ? '' : ` (${whereLabel(n.where)})`}: ${n.text}`;
  const done = `After each note: \`node revise.mjs --dir ${rel} done <id> "what you changed"\`. If you didn't do it, write \`"not done: why"\` and tell the human.`;
  const out = ['# Revision notes', '',
    'These notes come from the human. Apply them and change nothing else. A note says what is wrong, not how to fix it, so the fix is yours. The rules in `3d/AGENTS.md` still apply.', ''];
  if (looks.length) out.push('## Notes on the looks', '', ...looks.map(line), '',
    `Change the object or \`looks\` in \`job.json\`, run \`node 3d/render.mjs --dir ${rel} --looks\`, and open \`out/looks.png\`. ${done} Then **stop**: the human picks a look in the studio.`, '');
  if (work.length) out.push('## Notes on the object', '', ...work.map(line), '',
    '1. Words and colours are in `content.json`, the rest in `object.js`. Keep the picked look.',
    `2. Look at each fix: \`node 3d/render.mjs --dir ${rel} --loop\`, and open \`out/loop.png\`.`,
    `3. ${done}`,
    `4. Then \`node 3d/check.mjs --dir ${rel}\` and \`node 3d/export.mjs --dir ${rel}\`. Add a \`## Revision\` paragraph to \`docs/review_log.md\`.`, '');
  if (!open.length) out.push('No open notes.', '');
  const closed = notes.filter((n) => n.done);
  if (closed.length) out.push('## Done', '', ...closed.map((n) => `- ${n.id}: ${n.done.msg || 'done'}`), '');
  return out.join('\n');
}
export function writeNotesMd(dir, info = {}) {
  writeAtomic(join(dir, 'docs', 'revisions.md'), notesMarkdown(readNotes(dir), info));
}

// ── What changed, from pixel hashes (revise.mjs) ─────────────────
// Two runs of per-frame hashes → the windows that differ, in seconds. A gap of one frame stays one window.
export function changedWindows(a, b, step) {
  const out = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] === b[i]) continue;
    const from = i * step, to = (i + 1) * step, last = out.at(-1);
    if (last && from - last.to <= step + 1e-9) last.to = to; else out.push({ from, to });
  }
  return out.map((w) => ({ from: Math.round(w.from * 100) / 100, to: Math.round(w.to * 100) / 100 }));
}
// The windows no time note explains. pad: the scene around a note moves too; a window within it counts as the note's.
export const outsideNotes = (windows, notes, pad = 1.5) => {
  const times = notes.filter((n) => n.where.t != null).map((n) => n.where.t);
  return windows.filter((w) => !times.some((t) => t >= w.from - pad && t <= w.to + pad));
};

// ── content.json ─────────────────────────────────────────────────
const GROUPS = ['text', 'color', 'time'];
const sha = (text) => createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
const contentFile = (dir) => join(dir, 'content.json');

export function readContent(dir) {
  let text;
  try { text = readFileSync(contentFile(dir), 'utf8'); } catch { return { status: 404, error: 'This job has no content.json: its words and colours live in the code. Use a revision note.' }; }
  let content;
  try { content = JSON.parse(text); } catch { return { status: 422, error: 'content.json isn’t valid JSON. Tell the agent to fix it.' }; }
  return { status: 200, content, sha: sha(text) };
}

// Only values change: same groups, same keys. Times snap to the 16th-note grid when the film has a tempo (limits.bpm)
// and must stay inside the film. seenSha: the version the form showed, so an agent's edit isn't overwritten unseen.
export function saveContent(dir, next, seenSha, { dur, bpm } = {}) {
  const cur = readContent(dir);
  if (cur.status !== 200) return cur;
  if (seenSha !== cur.sha) return { status: 409, error: 'content.json changed since you opened it. Reload, then change it again.' };
  const out = {}, snapped = [];
  for (const group of GROUPS) {
    const was = cur.content[group];
    if (was == null) continue;
    const got = next?.[group] ?? {};
    out[group] = {};
    const extra = Object.keys(got).filter((k) => !Object.hasOwn(was, k));
    if (extra.length) return { status: 400, error: `Unknown ${group} field: ${extra[0]}. The agent adds fields; the studio only changes values.` };
    for (const key of Object.keys(was)) {
      const v = Object.hasOwn(got, key) ? got[key] : was[key];
      if (group === 'text') {
        if (typeof v !== 'string' || !v.trim()) return { status: 400, error: `“${key}” can’t be empty.` };
        if (v.length > TEXT_MAX) return { status: 400, error: `“${key}” is over ${TEXT_MAX} characters.` };
        out[group][key] = v;
      } else if (group === 'color') {
        if (typeof v !== 'string' || !/^#[0-9a-f]{6}$/i.test(v)) return { status: 400, error: `“${key}” must be a colour like #1A2B3C.` };
        out[group][key] = v;
      } else {
        if (!num(v) || v < 0 || (dur != null && v > dur)) return { status: 400, error: `“${key}” must be a time inside the film${dur != null ? ` (0–${dur}s)` : ''}.` };
        const grid = bpm > 0 ? 60 / bpm / 4 : 0, s = grid ? Math.round(Math.round(v / grid) * grid * 10000) / 10000 : v;
        if (s !== v) snapped.push(key);
        out[group][key] = s;
      }
    }
  }
  for (const k of Object.keys(cur.content)) if (!GROUPS.includes(k)) out[k] = cur.content[k];   // anything else the agent keeps there
  const text = JSON.stringify(out, null, 2) + '\n';
  writeAtomic(contentFile(dir), text);
  return { status: 200, content: out, sha: sha(text), snapped };
}

// ── Routes, under a job: revisions, revisions/<id>, content. false = not ours.
// ctx: { dir, sub, send, readBody, sameOrigin, limits() → { dur, bpm, panels }, locked() → why writes are refused (or null),
//        info: { kind, rel }, extra() → more fields for GET revisions }
export async function editsRoute(req, res, { dir, sub, send, readBody, sameOrigin, limits = async () => ({}), locked = async () => null, info = {}, extra = async () => ({}) }) {
  const m = sub.match(/^(?:(revisions)(?:\/(n\d+))?|(content))$/);
  if (!m) return false;
  if (req.method !== 'GET') {
    if (!sameOrigin(req.headers.origin)) { send(res, 403, { error: 'Cross-origin request refused.' }); return; }
    const why = await locked();
    if (why) { send(res, 409, { error: why }); return; }
  }
  if (!existsSync(dir)) { send(res, 404, { error: 'That job doesn’t exist.' }); return; }
  const body = async () => JSON.parse((await readBody(req)) || '{}');
  try {
    if (m[3]) {
      if (req.method === 'GET') { const r = readContent(dir); send(res, r.status, r); return; }
      if (req.method === 'PUT') { const b = await body(); const r = saveContent(dir, b.content, b.sha, await limits()); send(res, r.status, r); return; }
    } else if (m[2]) {
      if (req.method === 'DELETE') { const r = removeNote(dir, m[2], info); send(res, r.status, r); return; }
    } else {
      if (req.method === 'GET') { send(res, 200, { notes: readNotes(dir), ...(await extra()) }); return; }
      if (req.method === 'POST') { const b = await body(); const r = addNote(dir, b, await limits(), info); send(res, r.status, r); return; }
    }
  } catch (e) {
    send(res, e.message === 'too large' ? 413 : 400, { error: e.message === 'too large' ? 'Over 256 KB.' : 'Request body must be JSON.' });
    return;
  }
  send(res, 405, { error: 'Method not allowed.' });
}
