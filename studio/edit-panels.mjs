// Two panels on a job page, for changing one thing without starting over (server side: studio/edits.mjs).
//   notesPanel:   notes pinned to a moment in the film or to a panel, sent to the agent together
//   contentPanel: the job's words, colours and key timings (content.json), editable with no agent
//   askChanges:   "Ask for changes" under a shotlist or story plan
// helpers = { el, api, post, ago }. base = the job's API path ('/api/films/acme' or '/api/pge/jobs/acme').

const STYLE = `
.edit-box { background: var(--sheet); border-radius: 8px; padding: 12px 14px; margin: 0; }
.edit-box > summary { cursor: pointer; font-weight: 600; }
.edit-box .sub { color: var(--soft); margin: 6px 0 12px; max-width: 64ch; font-size: 0.9rem; font-weight: 400; }
.edit-box video, .edit-box .panel-shot { display: block; width: 100%; max-height: 52vh; object-fit: contain; background: var(--well); border-radius: 4px; }
.edit-box textarea, .edit-box input[type=text], .edit-box input[type=number], .edit-box select { font: inherit; padding: 6px 10px; border: 1px solid var(--rule); border-radius: 6px; background: var(--field); color: var(--ink); box-sizing: border-box; transition: border-color 0.15s; }
.edit-box textarea { display: block; width: 100%; min-height: 3.4em; resize: vertical; }
.edit-box textarea:focus, .edit-box input:focus, .edit-box select:focus, .ask-changes textarea:focus { border-color: var(--ink); outline: none; }
.ask-changes textarea { font: inherit; display: block; width: 100%; min-height: 3.4em; resize: vertical; padding: 6px 10px; border: 1px solid var(--rule); border-radius: 6px; background: var(--table); color: var(--ink); box-sizing: border-box; }
.edit-acts { display: flex; flex-wrap: wrap; gap: 10px 12px; align-items: center; margin-top: 10px; }
.edit-status { color: var(--soft); }
.edit-status.err { color: var(--danger); }
.note-list { list-style: none; margin: 12px 0 0; padding: 0; }
.note-list:empty { display: none; }
.note-list li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 4px 12px; align-items: baseline; padding: 8px 0; border-top: 1px solid var(--rule); font-size: 0.93rem; }
.note-list .where { font-variant-numeric: tabular-nums; font-weight: 600; white-space: nowrap; }
.note-list button.where { all: unset; font-variant-numeric: tabular-nums; font-weight: 600; cursor: pointer; text-decoration: underline; }
.note-list .did { grid-column: 2 / -1; color: var(--soft); font-size: 0.9rem; }
.note-list li.is-done .text { color: var(--soft); }
.content-group { margin-top: 18px; }
.content-group h4 { margin: 0 0 8px; font-size: 1rem; }
.content-group .warn { color: var(--soft); font-size: 0.9rem; margin: 0 0 8px; max-width: 64ch; }
.content-row { display: grid; grid-template-columns: minmax(90px, 200px) minmax(0, 1fr); gap: 8px 14px; align-items: center; padding: 5px 0; }
.content-row label { overflow-wrap: anywhere; }
.content-row input[type=color] { width: 36px; height: 32px; padding: 2px; border: 1px solid var(--rule); border-radius: 6px; background: var(--field); vertical-align: middle; cursor: pointer; }
.content-row .pair { display: flex; gap: 8px; align-items: center; }
.ask-changes { margin-top: 14px; }
.ask-changes label { display: block; font-weight: 500; margin: 12px 0 4px; }
.edit-box .content-row { grid-template-columns: minmax(70px, 120px) minmax(0, 1fr); }
@media (max-width: 640px) { .edit-box .content-row { grid-template-columns: minmax(0, 1fr); } }
`;
const RUNNER_KEY = 'studio.agent.runner.v1';
function chosenAgent() {
  try { const s = JSON.parse(localStorage.getItem(RUNNER_KEY)) ?? {}; return { runner: s.runner ?? 'claude', command: s.command ?? '' }; }
  catch { return { runner: 'claude', command: '' }; }
}
function style(el) { if (!document.getElementById('edit-style')) document.head.append(el('style', { id: 'edit-style' }, STYLE)); }
const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const PARTS = { object: 'The object', motion: 'The loop', touch: 'The reaction' };   // a 3D job (studio/edits.mjs)
const label = (w) => (w.part ? PARTS[w.part] : w.plan ? 'Plan' : w.panel != null ? `Panel ${w.panel}` : clock(w.t));
const NOTE_MAX = 600;

// Hands the open notes to the agent: into the running session if there is one, else a new one.
async function sendNotes(post, base) {
  return post(`${base}/terminal`, { revision: true, ...chosenAgent(), cols: 100, rows: 30 });
}
const notRun = (res, body) => body.error || (res.status === 503 ? 'The terminal isn’t available.' : `Couldn’t reach the agent (${res.status}).`);

// source: film only. Server gives { file, slug } to watch; the note takes the video's current time.
// panels(): image jobs: [{ n, src }] to pick from. parts(): 3D jobs: which of PARTS this job has. onSent(): open the terminal.
export function notesPanel({ el, api, post, ago }, { base, kind, panels, parts, media, onSent, onRevise }) {
  style(el);
  const status = el('span', { class: 'edit-status', role: 'status' });
  const list = el('ol', { class: 'note-list' });
  const text = el('textarea', { id: 'note-text', maxlength: String(NOTE_MAX), placeholder: kind === 'film' ? 'What’s wrong at this moment? “This headline lands late.” “Wrong logo.”' : kind === 'object' ? 'What’s wrong with it? “The edges are too sharp.” “The turn is too slow.”' : 'What’s wrong on this panel? “The headline is too small.” “Move the boat left.”' });
  const when = el('span', { class: 'edit-status' });
  let video = null, videoSrc = '';
  const holder = el('div');
  const picker = kind === 'film' ? null : el('select', { 'aria-label': kind === 'object' ? 'Part' : 'Panel', onchange: showPanel });
  const shot = kind !== 'image' ? null : el('img', { class: 'panel-shot', alt: '' });
  const send = el('button', { type: 'button', class: 'primary', onclick: sendAll }, 'Send notes to the agent');
  const form = el('div', {}, [
    holder, picker ? el('div', { class: 'edit-acts' }, [picker]) : null, shot,
    el('label', { for: 'note-text', style: 'display:block;margin-top:12px;font-weight:600' }, 'Note'), text,
    el('div', { class: 'edit-acts' }, [el('button', { type: 'button', onclick: add }, 'Add note'), when]),
  ]);
  const locked = el('div', { hidden: true });
  const box = el('details', { class: 'edit-box', id: 'revisions', ontoggle: () => box.open && refresh() }, [
    el('summary', {}, 'Revision notes'),
    el('p', { class: 'sub' }, kind === 'film'
      ? 'Change one thing without starting over. Pause on the moment, say what’s wrong, and send the notes together. The agent changes only that, and proves nothing else moved.'
      : kind === 'object' ? 'Change one thing without starting over. Say what’s wrong, and send the notes together. The agent changes only that, then checks and exports again.'
      : 'Change one thing without starting over. Pick the panel, say what’s wrong, and send the notes together. The agent changes only that, and proves the other panels didn’t move.'),
    locked, form, list, el('div', { class: 'edit-acts' }, [send, status]),
  ]);

  function showPanel() {
    if (!shot) return;
    const p = panels().find((x) => String(x.n) === picker.value);
    if (p) { shot.src = p.src; shot.alt = `Panel ${p.n}`; shot.hidden = false; }
  }
  function where() {
    if (kind === 'film') return video ? { t: video.currentTime } : null;
    if (kind === 'object') return { part: picker.value };
    return picker.value ? { panel: Number(picker.value) } : null;
  }
  async function add() {
    const w = where();
    if (!w) { status.textContent = kind === 'film' ? 'There’s no render to watch yet.' : 'There are no panels yet.'; return; }
    if (!text.value.trim()) { text.focus(); status.textContent = 'Write the note first.'; return; }
    const { res, body } = await post(`${base}/revisions`, { where: w, text: text.value });
    if (!res.ok) { status.textContent = body.error || `Couldn’t save it (${res.status}).`; status.className = 'edit-status err'; return; }
    text.value = ''; status.textContent = kind === 'object' ? 'Saved.' : `Saved at ${label(body.note.where)}.`; status.className = 'edit-status';
    await refresh();
  }
  async function remove(n) {
    if (!confirm(`Remove the note at ${label(n.where)}?`)) return;
    await fetch(`${base}/revisions/${n.id}`, { method: 'DELETE' });
    await refresh();
  }
  async function sendAll() {
    send.disabled = true;
    const { res, body } = await sendNotes(post, base);
    send.disabled = false;
    if (!res.ok) { status.textContent = notRun(res, body); status.className = 'edit-status err'; return; }
    status.textContent = body.sent ? 'Sent to the running agent.' : 'The agent is working on your notes.'; status.className = 'edit-status';
    onSent?.();
  }
  function row(n) {
    const place = n.where.t != null && video
      ? el('button', { type: 'button', class: 'where', title: 'Go to this moment', onclick: () => { video.currentTime = n.where.t; video.focus(); } }, label(n.where))
      : el('span', { class: 'where' }, label(n.where));
    return el('li', { class: n.done ? 'is-done' : '' }, [place, el('span', { class: 'text' }, n.text),
      n.done ? el('span', { class: 'edit-status' }, `Done ${ago(n.done.at)}`) : el('button', { type: 'button', class: 'quiet', 'aria-label': `Remove the note at ${label(n.where)}`, onclick: () => remove(n) }, 'Remove'),
      n.done?.msg ? el('span', { class: 'did' }, n.done.msg) : null]);
  }
  async function refresh() {
    const { res, body } = await api(`${base}/revisions`);
    if (!res.ok) { status.textContent = res.status === 404 ? 'Restart the studio to use revision notes.' : 'Couldn’t read the notes.'; return; }
    if (kind === 'film') {
      const s = body.source;
      const src = s ? `${media(s.slug, s.file)}${s.stamp ? `?v=${encodeURIComponent(s.stamp)}` : ''}` : '';
      if (src !== videoSrc) {
        videoSrc = src; holder.textContent = '';
        video = src ? el('video', { src, controls: true, preload: 'metadata', playsinline: true, ontimeupdate: tick, onseeked: tick, onloadedmetadata: tick }) : null;
        if (video) holder.append(video); else holder.append(el('p', { class: 'sub' }, 'There’s no render to watch yet. Notes open up once the animatic exists.'));
      }
      when.textContent = video ? `Pinned to ${clock(video.currentTime || 0)}` : '';
    } else if (kind === 'object') {
      const now = parts();
      if (picker.options.length !== now.length) picker.replaceChildren(...now.map((p) => el('option', { value: p }, PARTS[p])));
    } else {
      const ps = panels(), was = picker.value;
      picker.textContent = '';
      for (const p of ps) picker.append(el('option', { value: String(p.n) }, `Panel ${p.n}`));
      if (ps.some((p) => String(p.n) === was)) picker.value = was;
      if (ps.length) showPanel(); else { shot.hidden = true; status.textContent = 'There are no panels to note yet.'; }
    }
    // A delivered film stays as delivered: its revisions happen in a new version, seeded with its code.
    form.hidden = !!body.delivered; send.hidden = !!body.delivered;
    locked.hidden = !body.delivered; locked.textContent = '';
    if (body.delivered) locked.append(
      el('p', { class: 'sub' }, 'This film is delivered, so it stays as it is. A revision version copies its code and assets into a new version, and your notes go there.'),
      el('button', { type: 'button', class: 'primary', onclick: async (e) => {
        e.currentTarget.disabled = true;
        await onRevise?.(e.currentTarget);
      } }, 'Make a revision version'));
    list.textContent = '';
    for (const n of body.notes.filter((x) => !x.where.plan).reverse()) list.append(row(n));
    const open = body.notes.filter((n) => !n.done).length;
    send.disabled = !open;
    send.textContent = open ? `Send ${open} note${open === 1 ? '' : 's'} to the agent` : 'Send notes to the agent';
  }
  function tick() { when.textContent = `Pinned to ${clock(video?.currentTime || 0)}`; }
  return { box, refresh: () => (box.open ? refresh() : undefined) };
}

// Words, colours and key timings. onRecheck(): runs the checks and the render in the terminal.
export function contentPanel({ el, api }, { base, onRecheck, recheckLabel }) {
  style(el);
  const status = el('span', { class: 'edit-status', role: 'status' });
  const fields = el('div');
  const save = el('button', { type: 'button', class: 'primary', onclick: submit }, 'Save');
  const recheck = el('button', { type: 'button', hidden: true, onclick: async () => {
    recheck.disabled = true;
    const r = await onRecheck();
    recheck.disabled = false;
    if (r) { status.textContent = r; status.className = 'edit-status err'; }
  } });
  const acts = el('div', { class: 'edit-acts' }, [save, recheck, status]);
  const box = el('details', { class: 'edit-box', id: 'content', ontoggle: () => box.open && load() }, [
    el('summary', {}, 'Words, colours and timing'),
    el('p', { class: 'sub' }, 'Small changes that don’t need an agent. Saving re-opens the checks, so new words that don’t fit get caught before anything renders.'),
    fields, acts,
  ]);
  let sha = null, data = null;
  const inputs = new Map();   // 'group.key' → () => value

  function group(title, name, build, warn) {
    const keys = Object.keys(data[name] ?? {});
    if (!keys.length) return null;
    return el('section', { class: 'content-group' }, [el('h4', {}, title), warn ? el('p', { class: 'warn' }, warn) : null, ...keys.map((k) => build(name, k, data[name][k]))]);
  }
  const fieldId = (g, k) => `content-${g}-${k.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
  function textRow(g, k, v) {
    const id = fieldId(g, k), input = el('textarea', { id, maxlength: '400', rows: '1', style: 'min-height:2.4em' });
    input.value = v;
    inputs.set(`${g}.${k}`, () => input.value);
    return el('div', { class: 'content-row' }, [el('label', { for: id }, k), input]);
  }
  function colorRow(g, k, v) {
    const id = fieldId(g, k), hex = el('input', { id, type: 'text', value: v, size: '9', spellcheck: 'false', oninput: () => { if (/^#[0-9a-f]{6}$/i.test(hex.value)) pick.value = hex.value; } });
    const pick = el('input', { type: 'color', value: v, 'aria-label': `${k} picker`, oninput: () => { hex.value = pick.value; } });
    inputs.set(`${g}.${k}`, () => hex.value.trim());
    return el('div', { class: 'content-row' }, [el('label', { for: id }, k), el('div', { class: 'pair' }, [pick, hex])]);
  }
  function timeRow(g, k, v) {
    const id = fieldId(g, k), input = el('input', { id, type: 'number', min: '0', step: '0.001', value: String(v) });
    inputs.set(`${g}.${k}`, () => Number(input.value));
    return el('div', { class: 'content-row' }, [el('label', { for: id }, k), el('div', { class: 'pair' }, [input, el('span', { class: 'edit-status' }, 'seconds')])]);
  }
  async function load() {
    const { res, body } = await api(`${base}/content`);
    fields.textContent = ''; inputs.clear();
    acts.hidden = !res.ok;
    if (!res.ok) { fields.append(el('p', { class: 'sub' }, body.error || 'Restart the studio to edit this here.')); return; }
    data = body.content; sha = body.sha;
    fields.append(...[group('Words', 'text', textRow), group('Colours', 'color', colorRow),
      group('Timing', 'time', timeRow, 'Times snap to the beat grid. The sound doesn’t move with them: if a change moves a moment that has a sound on it, use a revision note.')].filter(Boolean));
    if (!fields.children.length) { fields.append(el('p', { class: 'sub' }, 'Nothing is editable here yet: the agent hasn’t filled content.json.')); acts.hidden = true; }
  }
  async function submit() {
    const content = { text: {}, color: {}, time: {} };
    for (const [path, read] of inputs) { const [g, ...k] = path.split('.'); content[g][k.join('.')] = read(); }
    save.disabled = true;
    const res = await fetch(`${base}/content`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content, sha }) });
    const body = await res.json().catch(() => ({}));
    save.disabled = false;
    if (!res.ok) {
      status.textContent = body.error || `Not saved (${res.status}).`; status.className = 'edit-status err';
      return;
    }
    sha = body.sha;
    status.textContent = `Saved.${body.snapped?.length ? ` Snapped to the beat: ${body.snapped.join(', ')}.` : ''} The checks are out of date until you run them.`;
    status.className = 'edit-status';
    recheck.hidden = false;
    recheck.textContent = typeof recheckLabel === 'function' ? recheckLabel() : recheckLabel;
    await load();
  }
  return { box };
}

// Under a shotlist or plan: the note goes to the agent, which rewrites the file; the new version needs a new OK.
export function askChanges({ el, post }, { base, what, placeholder = 'What should change? “Cut the second flood.” “The hook should be the price.”', sent = `Sent. The agent rewrites the ${what}, and the new version needs your OK.`, onSent }) {
  style(el);
  const id = `ask-${what.replace(/\W/g, '')}`;
  const text = el('textarea', { id, maxlength: String(NOTE_MAX), placeholder });
  const status = el('span', { class: 'edit-status', role: 'status' });
  const go = el('button', { type: 'button', onclick: async () => {
    if (!text.value.trim()) { text.focus(); return; }
    go.disabled = true;
    const saved = await post(`${base}/revisions`, { where: { plan: true }, text: text.value });
    if (!saved.res.ok) { go.disabled = false; status.textContent = saved.body.error || `Couldn’t save it (${saved.res.status}).`; status.className = 'edit-status err'; return; }
    const { res, body } = await sendNotes(post, base);
    go.disabled = false;
    if (!res.ok) { status.textContent = `Saved, but not sent: ${notRun(res, body)}`; status.className = 'edit-status err'; return; }
    text.value = '';
    status.textContent = sent; status.className = 'edit-status';
    onSent?.();
  } }, 'Ask for changes');
  return el('div', { class: 'ask-changes' }, [el('label', { for: id }, `Want changes to the ${what}?`), text, el('div', { class: 'edit-acts' }, [go, status])]);
}
