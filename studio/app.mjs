// Studio UI. Views, hash-routed:
//   #/               home: what needs you, running agents, recent films, then saved briefs
//   #/agents         every agent session: running, past, resumable
//   #/brief/new      new brief      #/brief/<slug>  edit a saved brief
//   #/film/<slug>    a film's gates, read live from brands/<slug>/
//   #/run/<slug>     the film's agent terminal, full page (gates live in the rail)
//   #/library        Film Library: one folder per brand with finished films
//   #/library/<slug> that brand's films; click one to play it full screen
//   #/images         Images: image jobs (pge/), #/images/<slug> one job, #/images/brief/<slug|new> its brief
//                    (views in pge/studio/view.mjs; the brief editor is shared, see KINDS)
//   #/3d             3D objects: the same three pages (3d/), views in 3d/studio/view.mjs
// The brief form is generated from _raw/brief-template.md (see brief.mjs).
import { parse, serialize, slugFor, inline, readBack } from './brief.mjs';
import { renderMarkdown } from './md.mjs';

const $ = (sel) => document.querySelector(sel);
// Three kinds of brief share the editor: films (_raw/), image jobs (pge/briefs/) and 3D jobs (3d/briefs/).
// jobs: where a job is started. long: answers that need room. showIf: a question that waits for a tick in another one.
const KINDS = {
  film: { name: 'film', template: '/api/template', briefs: '/api/briefs', dir: '_raw', route: '#/brief/', home: '#/', draft: 'studio.brief.draft.v1',
    noun: 'brand', lead: 'Brief for', start: 'Start film', templateFile: '_raw/brief-template.md',
    intro: 'Fill in what you know. Anything you leave blank, the agent works out from the website or codebase in section 1, and asks you when it matters.' },
  image: { name: 'image', template: '/api/pge/template', briefs: '/api/pge/briefs', dir: 'pge/briefs', jobs: '/api/pge/jobs', route: '#/images/brief/', home: '#/images', draft: 'studio.pge.draft.v1',
    noun: 'job', lead: 'Image brief for', start: 'Start images', templateFile: 'pge/brief-template.md',
    intro: 'Fill in what you know. Anything you leave blank, the agent decides and explains in the story plan, and asks you when it matters.' },
  object: { name: 'object', template: '/api/3d/template', briefs: '/api/3d/briefs', dir: '3d/briefs', jobs: '/api/3d/jobs', route: '#/3d/brief/', home: '#/3d', draft: 'studio.3d.draft.v1',
    noun: 'job', lead: '3D brief for', start: 'Start job', templateFile: '3d/brief-template.md',
    intro: 'Describe it, drop your inspirations, and tick what you need. The agent builds three looks and you pick one.',
    long: /^(Describe|The client)/, showIf: { question: /^What should it do/, tick: /^Interactive/ } },
};
let kind = KINDS.film;
const models = {};
let model, templateText = '', templateId = '';
let state = { checks: {}, inputs: {} };
let editing = null;            // slug of the saved brief open in the editor (null = new brief)
let savedSnapshot = '';        // serialized brief as last saved/loaded, to know if there are unsaved edits
let cleanup = [];              // per-view teardown (observers, timers)

// ── Small DOM helpers ────────────────────────────────────────────
const el = (tag, attrs = {}, kids = []) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'html') n.innerHTML = v;
    else if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of [kids].flat(2)) if (c != null && c !== false) n.append(c);
  return n;
};
const plain = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent; };
const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ago = (iso) => {
  if (!iso) return '';
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};
async function api(path, opts) {
  const res = await fetch(path, opts);
  const isJson = res.headers.get('content-type')?.includes('json');
  return { res, body: isJson ? await res.json().catch(() => ({})) : await res.text() };
}
const post = (path, data) => api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });

function shell({ railTitle = '', bar = false, wide = false } = {}) {
  cleanup.forEach((f) => f()); cleanup = [];
  $('#page').classList.toggle('run', wide);
  $('#rail-title').textContent = railTitle;
  $('#frames').textContent = '';
  $('#bar').hidden = !bar;
  $('#page').textContent = '';
  window.scrollTo(0, 0);
}
const fatal = (msg) => { $('#page').innerHTML = `<p class="fatal">${msg}</p>`; };

// The film's progress as a timeline, shared with image jobs: one segment per gate, a playhead on the current one. Each jumps to its gate.
function gateTrack(gates) {
  return el('ol', { class: 'track', 'aria-label': 'Gates' }, gates.map((g) => el('li', { 'data-state': g.state, 'data-ask': String(!!APPROVAL_LABEL[g.approval]) },
    railLink(`g-${g.id}`, g.name.replace(/ \(.*\)$/, '')))));
}
const miniTrack = (done, total) => el('span', { class: 'mini', 'aria-hidden': 'true' }, Array.from({ length: total }, (_, i) => el('i', { class: i < done ? 'on' : '' })));
// A gate's state as a mark: a tick, a ring (the one up next), an empty dot.
const svgMark = (d) => `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const gateMark = (g) => el('span', { class: 'n', html: g.state === 'done' ? svgMark('<path d="m2.5 7.5 3 3 6-7"/>') : g.state === 'current' ? svgMark('<circle cx="7" cy="7" r="5"/><circle cx="7" cy="7" r="1.6" fill="currentColor" stroke="none"/>') : svgMark('<circle cx="7" cy="7" r="1.4" fill="currentColor" stroke="none"/>') });
// Pictures fade in when they arrive, into space already reserved. Nothing jumps.
const faded = (node) => {
  node.classList.add('fade');
  const show = () => node.classList.add('in');
  node.addEventListener(node.tagName === 'VIDEO' ? 'loadeddata' : 'load', show, { once: true });
  if (node.complete) show();
  return node;
};
// A cover video plays while the pointer is on it, and goes back to its frame when it leaves.
function hoverPlay(host) {
  const v = host.querySelector('video');
  if (!v || matchMedia('(prefers-reduced-motion: reduce)').matches) return host;
  host.addEventListener('pointerenter', () => { v.muted = true; v.loop = true; v.play().catch(() => {}); });
  host.addEventListener('pointerleave', () => { v.pause(); v.currentTime = 1; });
  return host;
}

// Highlight the rail frame for whatever is on screen (sections in the editor, gates in a film).
function watchActive(targets) {
  const visible = new Map();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) visible.set(e.target.id, e.isIntersecting ? e.boundingClientRect.top : null);
    // the topmost visible target wins; past the last one, keep the last
    const on = [...visible].filter(([, top]) => top != null).sort((a, b) => a[1] - b[1])[0]?.[0];
    if (!on) return;
    document.querySelectorAll('#frames a').forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === `#${on}` || a.dataset.target === on)));
  }, { rootMargin: '-15% 0px -55% 0px' });
  targets.forEach((t) => io.observe(t));
  cleanup.push(() => io.disconnect());
}
// Rail links scroll within the page (hash routing owns location.hash).
function railLink(target, kids) {
  return el('a', { href: `#${target}`, 'data-target': target, onclick: (e) => {
    e.preventDefault();
    document.getElementById(target)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  } }, kids);
}

// ── Template ─────────────────────────────────────────────────────
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
async function loadTemplate() {
  if (!models[kind.name]) {
    const { res, body } = await api(kind.template);
    if (!res.ok) throw new Error('template');
    models[kind.name] = { templateText: body, templateId: hash(body), model: parse(body) };
  }
  ({ model, templateText, templateId } = models[kind.name]);
}
const defaults = () => {
  const s = { checks: {}, inputs: {} };
  for (const sec of model.sections) for (const b of sec.blocks) if (b.type === 'choice') for (const o of b.options) if (o.checked) s.checks[o.line] = true;
  return s;
};

// Drafts: only for new briefs, only valid for the exact template they were made on (answers are keyed by line).
const saveDraft = () => { if (editing) return; try { localStorage.setItem(kind.draft, JSON.stringify({ templateId, state })); } catch {} };
const loadDraft = () => {
  try { const d = JSON.parse(localStorage.getItem(kind.draft) || 'null'); return d?.templateId === templateId ? d.state : null; } catch { return null; }
};
const dropDraft = () => { try { localStorage.removeItem(kind.draft); } catch {} };

// ═══ View: briefs list ═══════════════════════════════════════════
let onDash = null;    // the open Home page, refreshed by the same poll as the navbar badge
async function viewList() {
  shell();
  document.title = 'Home · Motion studio';
  const page = $('#page');
  const [{ res: dr, body: d }, { res, body: briefs }] = await Promise.all([api('/api/dashboard'), api('/api/briefs')]);
  if (!res.ok) return fatal('Couldn’t read <code>_raw/</code>. Is <code>node studio.mjs</code> running?');
  const head = el('div', { class: 'page-head' }), dash = el('div', { style: 'display:grid;gap:28px' }), side = el('aside');
  const main = el('div', { style: 'min-width:0;display:grid;gap:32px' }, dash);
  page.append(head, el('div', { class: 'home' }, [main, side]));

  const paint = (data) => {
    const n = data.needs.length;
    head.textContent = '';
    head.append(el('div', {}, [el('h1', {}, 'Home'),
      el('p', { class: 'lede' }, n ? `${n} thing${n === 1 ? ' needs' : 's need'} you.` : data.running.length ? 'Nothing needs you. Agents are working.' : 'Nothing needs you.')]),
    el('div', { class: 'head-acts' }, [
      'Notification' in window && Notification.permission === 'default'
        ? el('button', { type: 'button', class: 'quiet', onclick: async (e) => { const b = e.currentTarget; await Notification.requestPermission(); b.remove(); } }, 'Alert me when a film needs me') : null,
      el('a', { class: 'button primary', href: '#/brief/new' }, 'New brief'),
    ]));
    renderDash(dash, data);
    side.textContent = '';
    if (data.finished.length) side.append(el('h2', { class: 'dash-h' }, ['Recently finished', el('a', { href: '#/library' }, 'Library')]),
      el('ul', { class: 'recent' }, data.finished.map((f) => el('li', {}, hoverPlay(el('a', { href: `#/library/${encodeURIComponent(f.slug)}` }, [
        el('span', { class: 'thumb' }, cover(f.cover)),
        el('span', {}, [f.title, el('small', {}, `${f.count} film${f.count === 1 ? '' : 's'}${f.versions > 1 ? `, ${f.versions} versions` : ''}`)]),
      ]))))));
  };
  let key = JSON.stringify(dr.ok ? d : {});
  if (dr.ok) paint(d);
  onDash = (data) => { const k = JSON.stringify(data); if (k !== key) { key = k; paint(data); } };
  cleanup.push(() => { onDash = null; });

  if (!briefs.length) {
    main.append(el('div', { class: 'empty', html: 'No briefs yet. Write one and it’s saved to <code>_raw/</code>, ready to hand to an agent.' }));
    return;
  }
  const row = (b) => {
    const name = b.title ? escHtml(b.title) : `<span class="untitled">${escHtml(b.slug)}</span>`;
    const to = b.film ? `#/film/${encodeURIComponent(b.film.slug)}` : `#/brief/${encodeURIComponent(b.slug)}`;
    const status = !b.film ? 'No film yet' : b.film.current ? `Next: ${b.film.current}` : 'Delivered';
    return el('li', { class: 'row' }, [
      el('div', {}, [
        el('div', { class: 'name' }, el('a', { href: to, html: name + (b.film?.version > 1 ? ` <span class="untitled">v${b.film.version}</span>` : '') })),
        el('div', { class: 'meta' }, `${status} · saved ${ago(b.modified)}`),
      ]),
      b.film ? el('div', { class: 'prog', title: `${b.film.done} of ${b.film.total} gates` }, [miniTrack(b.film.done, b.film.total), `${b.film.done}/${b.film.total}`]) : el('div'),
      el('div', { class: 'acts' }, [
        el('a', { class: 'button quiet', href: `#/brief/${encodeURIComponent(b.slug)}` }, 'Edit brief'),
        b.film ? el('a', { class: 'button', href: `#/run/${encodeURIComponent(b.film.slug)}` }, 'Agent')
          : el('button', { type: 'button', class: 'primary', onclick: (e) => startFilm(b.slug, e.currentTarget) }, 'Start film'),
      ]),
    ]);
  };
  const active = briefs.filter((b) => !b.film || b.film.current), done = briefs.filter((b) => b.film && !b.film.current);
  if (active.length) main.append(el('section', { style: 'margin:0' }, [el('h2', { class: 'dash-h' }, 'In production'), el('ul', { class: 'rows' }, active.map(row))]));
  if (done.length) main.append(el('section', { style: 'margin:0' }, [el('h2', { class: 'dash-h' }, 'Delivered'), el('ul', { class: 'rows' }, done.map(row))]));
}

async function startFilm(slug, btn) {
  if (btn) { btn.disabled = true; btn.textContent = 'Starting…'; }
  const { res, body } = await post('/api/films', { slug });
  if (res.status === 201 || res.status === 409) { location.hash = `#/run/${encodeURIComponent(body.latest ?? slug)}`; return; }
  if (btn) { btn.disabled = false; btn.textContent = 'Start film'; }
  alert(body.error || `Couldn’t start the film (${res.status}).`);
}
async function startJob(slug, btn) {   // an image or 3D job
  const k = kind;
  if (btn) { btn.disabled = true; btn.textContent = 'Starting…'; }
  const { res, body } = await post(k.jobs, { slug });
  if (res.status === 201 || res.status === 409) { location.hash = `${k.home}/${encodeURIComponent(slug)}`; return; }
  if (btn) { btn.disabled = false; btn.textContent = k.start; }
  alert(body.error || `Couldn’t start the job (${res.status}).`);
}

// ═══ View: brief editor ══════════════════════════════════════════
function blankInput(line, k, placeholder, cls, label) {
  return el('input', {
    class: cls, type: 'text', autocomplete: 'off', spellcheck: 'false', placeholder, 'aria-label': label,
    value: state.inputs[line]?.[k] ?? '',
    oninput: (e) => { (state.inputs[line] ??= [])[k] = e.target.value; changed(); },
  });
}

// An answer with room for a paragraph or a pasted message.
function longInput(line, k, label) {
  const area = el('textarea', { class: 'blank long', rows: '3', 'aria-label': label, oninput: () => { (state.inputs[line] ??= [])[k] = area.value; changed(); } });
  area.value = state.inputs[line]?.[k] ?? '';
  return area;
}

function renderField(b) {
  const row = el('div', { class: 'field' });
  const label = plain(inline(b.parts.find((p) => p.text?.trim())?.text ?? 'Answer')).replace(/[:\s]+$/, '');
  b.parts.forEach((p) => {
    if ('input' in p) row.append(kind.long?.test(label) ? longInput(b.line, p.input, label) : blankInput(b.line, p.input, 'Leave blank to let the agent decide', 'blank', label));
    else if (p.text.trim()) row.append(el('span', { class: 't', html: inline(p.text.trim()) }));
  });
  return row;
}

let groupSeq = 0;
function renderChoice(b) {
  const name = `g${groupSeq++}`;
  const wrap = el('fieldset', { class: 'choice', style: 'border:0;margin:0;padding-inline:0', 'data-question': b.label });
  if (b.label) wrap.append(el('legend', { class: 'q', html: inline(b.label) + (b.hint ? ` <small>${inline(b.hint)}</small>` : '') }));
  const chips = el('div', { class: 'chips' });
  const type = b.multi || b.options.length === 1 ? 'checkbox' : 'radio';
  b.options.forEach((o, k) => {
    const id = `${name}-${k}`;
    const text = o.parts.map((p) => p.text ?? '').join(' ');
    const box = el('input', { type, id, name, checked: !!state.checks[o.line] });
    box.addEventListener('change', () => {
      if (type === 'radio') b.options.forEach((other) => (state.checks[other.line] = other.line === o.line));
      else state.checks[o.line] = box.checked;
      changed();
    });
    if (type === 'radio') box.addEventListener('click', () => {      // click the picked one again to clear it
      if (box.dataset.was === 'true') { box.checked = false; state.checks[o.line] = false; changed(); }
      b.options.forEach((_, j) => { const r = document.getElementById(`${name}-${j}`); r.dataset.was = String(r.checked); });
    });
    const lab = el('label', { for: id });
    o.parts.forEach((p) => {
      if ('input' in p) {
        const inp = blankInput(o.line, p.input, '…', 'inline', `${plain(inline(text))} detail`);
        inp.addEventListener('input', () => { if (inp.value.trim() && !box.checked) { box.checked = true; box.dispatchEvent(new Event('change')); } });
        inp.addEventListener('click', (e) => e.preventDefault());
        lab.append(inp);
      } else if (p.text) lab.append(el('span', { html: inline(p.text) }));
    });
    chips.append(el('div', { class: 'chip' + (/\bagent\b/i.test(text) ? ' delegate' : '') }, [box, lab]));
  });
  wrap.append(chips);
  return wrap;
}

function renderBlock(b) {
  if (b.type === 'field') return renderField(b);
  if (b.type === 'choice') return renderChoice(b);
  if (b.type === 'subhead') return el('div', { class: 'sub', html: inline(b.label) + (b.hint ? `<small>${inline(b.hint)}</small>` : '') });
  if (b.type === 'note') return el('p', { class: 'note', html: b.html });
  return el('p', { class: 'text', html: b.html });
}

async function viewBrief(slug, k = KINDS.film) {
  kind = k;
  shell({ railTitle: 'Brief sections', bar: true });
  $('#film').textContent = kind.start;
  try { await loadTemplate(); } catch { return fatal(`Couldn’t load <code>${kind.templateFile}</code>. Check the file exists, then restart <code>node studio.mjs</code>.`); }

  editing = slug;
  let missed = 0;
  if (slug) {
    const { res, body } = await api(`${kind.briefs}/${encodeURIComponent(slug)}`);
    if (!res.ok) return fatal(`<code>${kind.dir}/${escHtml(slug)}.md</code> doesn’t exist. <a href="${kind.home}">Back to briefs</a>`);
    ({ state, missed } = readBack(model, body));
  } else {
    state = loadDraft() ?? defaults();
  }
  savedSnapshot = slug ? serialize(model, state) : '';
  document.title = `${slug ? 'Edit' : 'New'} brief · Motion studio`;

  $('#page').append(el('div', { class: 'brief-form', id: 'brief-form' }));
  const page = $('#brief-form');
  const t = model.head.title;
  page.append(el('header', { class: 'head' }, [
    el('h1', {}, [el('span', { class: 'lead' }, kind.lead), t ? blankInput(t.line, 0, `${kind.noun} name`, 'blank', `${kind.noun[0].toUpperCase()}${kind.noun.slice(1)} name`) : null]),
    el('p', {}, slug ? `Editing ${kind.dir}/${slug}.md. Changes are saved to the same file.` : kind.intro),
    missed ? el('p', { class: 'note', style: 'color:var(--danger)' }, `${missed} answer${missed > 1 ? 's' : ''} from this brief couldn’t be matched to the current template and ${missed > 1 ? 'were' : 'was'} left out. Check the file before saving over it.`) : null,
  ]));
  const frames = $('#frames'), sections = [];
  for (const s of model.sections) {
    const id = `s${s.n}`;
    const top = [el('span', { class: 'n', 'aria-hidden': 'true' }, String(s.n)), el('h3', { id: `${id}-h`, html: inline(s.title) })];
    // "More options" stays folded until something in it is answered.
    const sec = el('section', { id, 'aria-labelledby': `${id}-h` }, s.title.startsWith('More options')
      ? el('details', { class: 'more-options', open: linesOf(s).some(touched) }, [el('summary', {}, top), ...s.blocks.map(renderBlock)])
      : [el('header', {}, top), ...s.blocks.map(renderBlock)]);
    page.append(sec); sections.push(sec);
    frames.append(el('li', {}, railLink(id, [el('span', { class: 'n' }, String(s.n)), el('span', { class: 'label', html: inline(s.title.replace(/\s*\(.*\)$/, '')) })])));
    frames.lastChild.firstChild.dataset.section = s.n;
  }
  {
    // Design references (images and clips, each with its own note), for both kinds of brief.
    const { refsPanel } = await import('./refs-panel.mjs');
    const refs = refsPanel({ el, api }, { base: kind.briefs, folder: kind.dir, getSlug: () => editing });
    cleanup.push(refs.flush);
    // Before the folded options, when there are any: inspirations matter more than they do.
    const more = page.querySelector('.more-options')?.closest('section'), at = more ? sections.indexOf(more) : sections.length;
    page.insertBefore(refs.box, more ?? null); sections.splice(at, 0, refs.box);
    frames.insertBefore(el('li', {}, railLink('refs', [el('span', { class: 'n' }, '+'), el('span', { class: 'label' }, 'Design references')])), frames.children[at] ?? null);
    refreshRefs = refs.refresh;
  }
  watchActive(sections);
  changed();
}
let refreshRefs = null;   // the brief's references panel, re-checked once a new brief is first saved

// ── Editor status: lit frames, save target ──────────────────────
const linesOf = (s) => s.blocks.flatMap((b) => (b.type === 'choice' ? b.options.map((o) => o.line) : b.line != null ? [b.line] : []));
const touched = (line) => !!state.checks[line] || (state.inputs[line] ?? []).some((v) => v?.trim());
let confirming = false;

function changed() {
  saveDraft();
  let lit = 0;
  for (const s of model.sections) {
    const lines = linesOf(s);
    const on = lines.length ? lines.some(touched) : true;   // a section with nothing to fill in (10. Gates) is always complete
    lit += on;
    const a = document.querySelector(`[data-section="${s.n}"]`);
    if (a) a.dataset.lit = String(on);
  }
  if (kind.showIf) {
    const on = model.sections.flatMap((s) => s.blocks).flatMap((b) => b.options ?? []).some((o) => kind.showIf.tick.test(o.parts[0].text ?? '') && state.checks[o.line]);
    for (const f of document.querySelectorAll('fieldset[data-question]')) if (kind.showIf.question.test(f.dataset.question)) f.hidden = !on;
  }
  $('#count').textContent = `${lit} of ${model.sections.length} sections started`;
  const slug = slugFor(model, state), where = $('#where');
  where.classList.remove('err');
  const renamed = editing && slug && slug !== editing;
  where.innerHTML = !slug ? `Name the ${kind.noun} to save.`
    : renamed ? `Saves as a new file <b>${kind.dir}/${slug}.md</b> (the ${kind.noun} folder changed)`
    : `Saves to <b>${kind.dir}/${slug}.md</b>`;
  $('#save').disabled = !!editing && !!slug && !dirty();
  $('#film').hidden = !(editing && slug === editing);
  $('#clear').hidden = !!editing;
  if (confirming) { confirming = false; $('#save').textContent = 'Save brief'; }
}
const dirty = () => model && $('#bar') && !$('#bar').hidden && serialize(model, state) !== savedSnapshot && (editing || Object.keys(state.inputs).length || Object.values(state.checks).some(Boolean));

async function save() {
  const slug = slugFor(model, state);
  const btn = $('#save'), where = $('#where');
  // No name yet: go to it. It sits at the top of a long form, out of sight from this button.
  if (!slug) {
    where.classList.add('err');
    const name = document.querySelector('#page .head h1 input') ?? document.querySelector('#page input[type=text]');
    name?.focus({ preventScroll: true });
    name?.scrollIntoView({ block: 'center', behavior: 'instant' });
    return false;
  }
  btn.disabled = true;
  try {
    const md = serialize(model, state);
    // Saving the brief you opened replaces it; anything else needs an explicit OK.
    const { res, body } = await post(kind.briefs, { slug, md, overwrite: confirming || slug === editing });
    if (res.status === 409) {
      confirming = true;
      where.classList.add('err');
      where.innerHTML = `<b>${escHtml(body.path)}</b> already exists. Replace it, or change the ${kind.noun} folder.`;
      btn.textContent = 'Replace brief';
      return false;
    }
    if (!res.ok) { where.classList.add('err'); where.textContent = body.error || `Save failed (${res.status}).`; return false; }
    confirming = false;
    btn.textContent = 'Save brief';
    savedSnapshot = md;
    if (!editing) dropDraft();
    if (editing !== slug) { editing = slug; history.replaceState(null, '', `${kind.route}${encodeURIComponent(slug)}`); lastHash = location.hash; refreshRefs?.(); }
    changed();
    where.innerHTML = `Saved <b>${escHtml(body.path)}</b>. Next: <b>${kind.start}</b>${kind.name === 'film' ? `, or tell the agent <code>follow ${escHtml(body.path)}</code>` : ''}`;
    btn.classList.remove('saved'); void btn.offsetWidth; btn.classList.add('saved');
    return true;
  } catch {
    where.classList.add('err');
    where.textContent = 'Can’t reach the studio server. Is node studio.mjs still running?';
    return false;
  } finally {
    btn.disabled = !!editing && !!slugFor(model, state) && !dirty();
  }
}

$('#save').addEventListener('click', save);
$('#film').addEventListener('click', async (e) => {
  if (dirty() && !(await save())) return;     // the film (or image job) starts from the saved brief
  if (kind.jobs) startJob(editing, e.currentTarget);
  else startFilm(editing, e.currentTarget);
});
$('#clear').addEventListener('click', () => {
  if (!confirm('Clear every answer in this form? Saved briefs are not affected.')) return;
  dropDraft(); state = defaults(); viewBrief(null, kind);
});
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 's' && !$('#bar').hidden) { e.preventDefault(); if (!$('#save').disabled) save(); }
});
addEventListener('beforeunload', (e) => { if (editing && dirty()) e.preventDefault(); });

// ═══ View: film gates ════════════════════════════════════════════
const STATE_LABEL = { done: 'Done', current: 'Up next', todo: 'Not started' };
const APPROVAL_LABEL = { waiting: 'Needs your OK', stale: 'Changed, needs your OK' };
async function viewFilm(slug) {
  shell();
  document.title = `${slug} film · Motion studio`;
  const page = $('#page');
  const head = el('header', { class: 'film-head' });
  const list = el('ol', { class: 'gates' });
  const handoff = el('div', { class: 'handoff' });
  const drift = el('div', { class: 'drift', role: 'status', hidden: true });
  const trackBox = el('div');
  const side = el('div', { class: 'work-side' });
  page.append(head, drift, trackBox, el('div', { class: 'work' }, [el('div', { class: 'work-main' }, [handoff, list]), side]));
  // Loaded late, like refs-panel: a studio started before this existed still shows the rest of the page.
  const edits = await import('./edit-panels.mjs').catch(() => null);
  const base = `/api/films/${encodeURIComponent(slug)}`;
  const toTerminal = () => { location.hash = `#/run/${encodeURIComponent(slug)}`; };
  const notes = edits?.notesPanel({ el, api, post, ago }, { base, kind: 'film', media, onSent: toTerminal, onRevise: (btn) => makeRevisionVersion(slug, btn) });
  if (notes) {
    side.append(notes.box, edits.contentPanel({ el, api }, { base, recheckLabel: 'Run the checks and render', onRecheck: async () => {
      const { res, body } = await post(`${base}/terminal`, { recheck: true, cols: 100, rows: 30 });
      if (!res.ok) return body.error || `Couldn’t start it (${res.status}).`;
      toTerminal();
    } }).box);
    sessionStorage.removeItem('studio.openNotes');
    notes.box.open = true;
  }
  async function syncBrief(e) {
    if (!confirm('Replace the film’s copy of the brief with your edited version? Tell the agent to re-read docs/brief.md afterwards.')) return;
    e.currentTarget.disabled = true;
    const { res, body } = await post(`/api/films/${encodeURIComponent(slug)}/brief/sync`, {});
    if (!res.ok) alert(body.error || 'Sync failed.');
    await refresh(true);
    pollNeeds();
  }

  // Preview videos are kept across refreshes: the page rebuilds while the agent works, and a new <video>
  // each time restarted the download and playback every few seconds.
  const videos = new Map();
  const preview = (src) => {
    if (!videos.has(src)) videos.set(src, el('video', { class: 'review', src, controls: true, preload: 'metadata', playsinline: true }));
    return videos.get(src);
  };
  // Shotlist review panel: kept across refreshes so the 4s poll doesn't close what you're reading.
  let panel = null, panelSha = null;
  async function openShotlist(msg) {
    const { res, body } = await api(`/api/films/${encodeURIComponent(slug)}/shotlist`);
    if (!res.ok) { alert(body.error || 'Couldn’t read the shotlist.'); return; }
    panelSha = body.sha256;
    panel = el('div', { class: 'shot' }, [
      msg ? el('p', { class: 'flash' }, msg) : null,
      el('div', { class: 'shot-text md', tabindex: '0', role: 'document', 'aria-label': 'Shotlist', html: renderMarkdown(body.text) }),
      el('div', { class: 'shot-acts' }, body.current
        ? [el('span', {}, `You approved this version ${ago(body.approval.at)}.`), el('button', { type: 'button', class: 'quiet', onclick: closePanel }, 'Close')]
        : [
          el('button', { type: 'button', class: 'primary', onclick: approve }, 'Approve this shotlist'),
          el('button', { type: 'button', class: 'quiet', onclick: closePanel }, 'Close'),
          el('span', { class: 'hint' }, 'The approval covers this exact version.'),
        ]),
      body.current || !edits ? null : edits.askChanges({ el, post }, { base, what: 'shotlist', onSent: toTerminal }),
    ]);
    await refresh(true);
    panel.querySelector('.shot-text')?.focus({ preventScroll: true });
  }
  function closePanel() { panel = null; panelSha = null; refresh(true); }
  async function approve(e) {
    e.currentTarget.disabled = true;
    const { res, body } = await post(`/api/films/${encodeURIComponent(slug)}/shotlist/approve`, { sha256: panelSha });
    if (res.status === 409) return openShotlist('The agent changed the shotlist while you were reading. This is the new version.');
    if (!res.ok) { e.currentTarget.disabled = false; alert(body.error || 'Approval failed.'); return; }
    panel = null; panelSha = null;
    await refresh(true);
  }
  async function revoke() {
    if (!confirm('Withdraw your approval? The agent should stop before writing more code until you approve again.')) return;
    await post(`/api/films/${encodeURIComponent(slug)}/shotlist/revoke`, {});
    await refresh(true);
  }
  // Primary render: watch it inline, then OK it. The stamp sent back is the render you were shown.
  async function approvePrimary(g, e) {
    e.currentTarget.disabled = true;
    const { res, body } = await post(`/api/films/${encodeURIComponent(slug)}/primary/approve`, { stamp: g.stamp });
    if (res.status === 409) { alert('The primary render changed while you were watching. The new one is loaded now.'); await refresh(true); return; }
    if (!res.ok) { e.currentTarget.disabled = false; alert(body.error || 'Approval failed.'); return; }
    await refresh(true);
  }
  async function revokePrimary() {
    if (!confirm('Withdraw your OK on the primary render? The other formats can’t render until you approve again.')) return;
    await post(`/api/films/${encodeURIComponent(slug)}/primary/revoke`, {});
    await refresh(true);
  }
  function primaryControls(g) {
    if (!g.approval || g.approval === 'missing') return null;
    const build = () => preview(`${media(slug, g.file)}?v=${encodeURIComponent(g.stamp)}`);
    const video = g.approval === 'approved' ? more('primary', 'Watch the primary render', build) : build();
    const acts = g.approval === 'approved'
      ? el('div', { class: 'gacts' }, [el('button', { type: 'button', class: 'quiet', onclick: revokePrimary }, 'Withdraw approval')])
      : el('div', { class: 'gacts' }, [el('button', { type: 'button', class: 'primary', onclick: (e) => approvePrimary(g, e) }, 'Approve, render the other formats'),
        el('span', { class: 'hint' }, 'Watch it with sound off: this is the silent render.')]);
    return [video, acts];
  }
  function shotlistControls(g) {
    if (g.approval === 'missing') return null;
    const open = el('button', { type: 'button', onclick: () => openShotlist() }, panel ? 'Reload shotlist' : 'Read shotlist');
    if (g.approval === 'approved') return el('div', { class: 'gacts' }, [open, el('button', { type: 'button', class: 'quiet', onclick: revoke }, 'Withdraw approval')]);
    return el('div', { class: 'gacts' }, [open, panel ? null : el('span', { class: 'hint' }, 'Read it, then approve it at the bottom.')]);
  }

  // Secondary media on a gate, built when first opened. Stays open when the list is rebuilt.
  const opened = new Set();
  const more = (id, label, build) => {
    const d = el('details', { class: 'gate-more', ontoggle: () => {
      if (d.open) { opened.add(id); if (d.children.length === 1) d.append(build()); } else opened.delete(id);
    } }, el('summary', {}, label));
    if (opened.has(id)) { d.open = true; d.append(build()); }
    return d;
  };
  // Rebuild only when the folder changed (or on a user action), so an open panel keeps its scroll position.
  let lastKey = '';
  async function refresh(force = false) {
    const { res, body: f } = await api(`/api/films/${encodeURIComponent(slug)}`);
    if (!res.ok) { fatal(`${escHtml(f.error || 'Film not found.')} <a href="#/">Back to briefs</a>`); return false; }
    const key = JSON.stringify([f.drift, f.version, f.gates.map((g) => [g.state, g.approval, g.evidence, g.updated])]) + (panel ? "" : Math.floor(Date.now() / 60000));
    if (!force && key === lastKey) return true;
    lastKey = key;
    notes?.refresh();
    const vi = f.version;
    const others = vi.versions.length > 1 ? ' · versions: ' + vi.versions.map((v) => v.slug === slug ? `<b>v${v.version}</b>` : `<a href="#/film/${encodeURIComponent(v.slug)}">v${v.version}</a>`).join(' ') : '';
    head.innerHTML = `<h1>${escHtml(slug)}</h1><p>${others ? `Version ${vi.version} of ${escHtml(vi.base)}${others} · ` : ''}${f.done} of ${f.gates.length} gates · <code>${escHtml(f.path)}</code> · <a href="#/brief/${encodeURIComponent(vi.base)}">Brief</a>${f.gates.at(-1).done ? ` · <a href="#/library/${encodeURIComponent(vi.base)}">Library</a>` : ''}</p>`;
    trackBox.textContent = ''; trackBox.append(gateTrack(f.gates));
    drift.textContent = '';
    const showDrift = f.drift === 'changed' && vi.latest;
    if (showDrift && vi.delivered) drift.append(
      el('p', {}, 'You edited the brief after this film was delivered. A new version applies it, starting from this one’s assets and style guide. This film stays as delivered.'),
      el('div', { class: 'acts' }, [
        el('a', { class: 'button', href: `#/brief/${encodeURIComponent(vi.base)}` }, 'See the brief'),
        el('button', { type: 'button', class: 'primary', onclick: (e) => makeNextVersion(slug, e.currentTarget) }, `Make v${vi.version + 1}`),
      ]),
    );
    else if (showDrift) drift.append(
      el('p', {}, 'You edited the brief after this film started. The film and its agent still use the old copy in docs/brief.md.'),
      el('div', { class: 'acts' }, [
        el('a', { class: 'button', href: `#/brief/${encodeURIComponent(vi.base)}` }, 'See the brief'),
        el('button', { type: 'button', class: 'primary', onclick: syncBrief }, 'Sync brief into the film'),
      ]),
    );
    drift.hidden = !showDrift;
    list.textContent = '';
    f.gates.forEach((g, i) => list.append(el('li', { class: 'gate', id: `g-${g.id}`, 'data-state': g.state }, [
      gateMark(g),
      el('div', { class: 'gname' }, g.name),
      el('span', { class: 'st' + (APPROVAL_LABEL[g.approval] ? ' ask' : '') }, (APPROVAL_LABEL[g.approval] ?? STATE_LABEL[g.state]) + (g.updated ? ` · ${ago(g.updated)}` : '')),
      el('div', { class: 'ev', html: `<code>${escHtml(g.evidence)}</code>` }),
      g.note && g.state !== 'todo' ? el('div', { class: 'gnote' }, g.note) : null,
      g.id === 'shotlist' ? shotlistControls(g) : null,
      ...(g.id === 'primary' ? primaryControls(g) ?? [] : []),
      g.id === 'shotlist' && panel ? panel : null,
      g.id === 'animatic' && g.done ? more('animatic', 'Watch the animatic', () => preview(`${media(slug, 'animatic.mp4')}?v=${encodeURIComponent(g.updated)}`)) : null,
      g.id === 'final' && g.done ? more('contact', 'See the contact sheet', () => el('a', { class: 'review-img', href: media(slug, 'contact.png'), target: '_blank', rel: 'noopener' },
        faded(el('img', { src: `${media(slug, 'contact.png')}?v=${encodeURIComponent(g.updated)}`, alt: 'Contact sheet of the finished film', loading: 'lazy' })))) : null,
    ])));
    {   // agent status: rebuilt with the page, so it doesn't keep saying "running" after the agent stops
      const cmd = `follow brands/${slug}/docs/brief.md`;
      const { res: tr, body: tb } = await api(`/api/films/${encodeURIComponent(slug)}/terminal`);
      const live = tr.ok && tb.session.status === 'running';
      handoff.innerHTML = '';
      handoff.append(
        el('div', { class: 'agent-strip' }, [
          el('p', { style: 'display:flex;gap:10px;align-items:center;flex-wrap:wrap;min-width:0' }, live ? [el('span', { class: 'pill live' }, 'Running'), tb.session.command]
            : tr.ok ? (tb.session.exitCode === 0 ? 'The agent finished.' : tb.session.exitCode === 129 ? 'You stopped the agent.' : `The agent stopped with code ${tb.session.exitCode}.`)
            : 'No agent is working on this film.'),
          el('a', { class: `button${live ? '' : ' primary'}`, href: `#/run/${encodeURIComponent(slug)}` }, live ? 'Open terminal' : 'Run agent'),
        ]),
        el('small', {}, [
          'Or paste into an agent yourself:', el('code', {}, cmd),
          el('button', { type: 'button', class: 'copy', onclick: async (e) => {
            try { await navigator.clipboard.writeText(cmd); e.currentTarget.textContent = 'Copied'; } catch { e.currentTarget.textContent = 'Select the text to copy'; }
          } }, 'Copy'),
        ]),
      );
    }
    return true;
  }
  if (!(await refresh())) return;
  const timer = setInterval(() => { if (!document.hidden) refresh(); }, 4000);
  cleanup.push(() => clearInterval(timer));
}

// ═══ Picking an agent ════════════════════════════════════════════
// The list, the marks and what is installed come from the server (studio/agents.mjs).
let agentList = [{ id: 'claude', name: 'Claude Code', by: 'Anthropic', installed: true }, { id: 'opencode', name: 'OpenCode', by: 'Open source', installed: true }];
let agentsLoading = null;
const CUSTOM = { id: 'custom', name: 'Custom command', by: 'Any other agent' };
const agentInfo = (id) => (id === 'custom' ? CUSTOM : agentList.find((a) => a.id === id));
const agentName = (id) => agentInfo(id)?.name ?? id;
function loadAgents(fresh = false) {
  if (!agentsLoading || fresh) agentsLoading = api(`/api/agents/list${fresh ? '?fresh' : ''}`).then(({ res, body }) => { if (res.ok) agentList = body.agents; }).catch(() => {});
  return agentsLoading;
}
function agentMark(a) {
  const box = el('span', { class: 'agent-mark', 'aria-hidden': 'true' });
  const d = a.id === 'custom' ? 'M4 5.5 10.5 12 4 18.5M12.5 18.5H20' : a.icon;
  if (!d) { box.textContent = a.name[0]; return box; }
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
  svg.setAttribute('viewBox', '0 0 24 24'); path.setAttribute('d', d);
  if (a.id === 'custom') path.setAttribute('class', 'line'); else path.setAttribute('fill-rule', 'evenodd');
  svg.append(path); box.append(svg);
  return box;
}
async function copyText(text) {
  // Over Wi-Fi (plain http) there is no navigator.clipboard.
  if (navigator.clipboard) { try { await navigator.clipboard.writeText(text); return true; } catch {} }
  const t = el('textarea', { style: 'position:fixed;opacity:0' }); t.value = text;
  (document.querySelector('.agent-menu:popover-open') ?? document.body).append(t); t.select();
  try { return document.execCommand('copy'); } catch { return false; } finally { t.remove(); }
}
// One button that shows the agent you're on; it opens the others.
let pickerSeq = 0;
function agentPicker({ value, onpick }) {
  const group = `agent-${++pickerSeq}`;
  const btn = el('button', { type: 'button', class: 'agent-pick', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', onclick: () => menu.togglePopover() });
  const menu = el('div', { class: 'agent-menu', popover: 'auto', role: 'dialog', 'aria-label': 'Pick an agent' });
  const face = () => {
    const a = agentInfo(value) ?? { id: value, name: value, by: '' }, missing = a.installed === false;
    btn.replaceChildren(agentMark(a), el('span', { class: 'who' }, [el('b', {}, a.name), el('small', { 'data-missing': String(missing) }, missing ? 'Not installed' : a.by)]), el('span', { class: 'chev', 'aria-hidden': 'true' }));
    btn.setAttribute('aria-label', `Agent: ${a.name}${missing ? ', not installed' : ''}. Change`);
  };
  const pick = (id) => { value = id; face(); onpick(id); };
  const card = (a) => el('label', { class: 'agent-card' }, [
    el('input', { type: 'radio', name: group, value: a.id, checked: a.id === value, onchange: () => pick(a.id),
      onclick: (e) => { if (e.detail) menu.hidePopover(); }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); menu.hidePopover(); } } }),
    agentMark(a), el('span', { class: 'who' }, [el('b', {}, a.name), el('small', {}, a.by)])]);
  function fill() {
    const here = agentList.filter((a) => a.installed), rest = agentList.filter((a) => !a.installed);
    const again = el('button', { type: 'button', class: 'quiet', onclick: async () => { again.disabled = true; again.textContent = 'Checking…'; await loadAgents(true); fill(); face(); place(); menu.querySelector('.agent-again')?.focus(); } }, 'Check again');
    again.classList.add('agent-again');
    menu.replaceChildren(
      el('div', { class: 'agent-cards', role: 'radiogroup', 'aria-label': 'Agents on this computer' }, [...here, CUSTOM].map(card)),
      ...(rest.length ? [el('div', { class: 'agent-rest-head' }, [el('h4', {}, 'Not installed'), again]),
        el('ul', { class: 'agent-rest' }, rest.map((a) => el('li', {}, [agentMark(a),
          el('span', { class: 'who' }, [el('b', {}, a.name), el('small', {}, a.by)]),
          a.install ? el('button', { type: 'button', title: a.install, 'aria-label': `Copy the install command for ${a.name}`, onclick: async (e) => { const b = e.currentTarget, ok = await copyText(a.install); b.textContent = ok ? 'Copied' : 'Couldn’t copy'; setTimeout(() => { b.textContent = 'Copy install'; }, 1800); } }, 'Copy install') : null,
          el('a', { class: 'button quiet', href: a.url, target: '_blank', rel: 'noopener', 'aria-label': `${a.name} docs` }, 'Docs')])))] : []));
  }
  // Under the button, or above it when there's more room there. On a phone the CSS makes it a sheet.
  function place() {
    if (innerWidth <= 640) { menu.removeAttribute('style'); return; }
    const b = btn.getBoundingClientRect(), below = innerHeight - b.bottom - 16, above = b.top - 16, up = below < 320 && above > below;
    menu.style.cssText = `left:${Math.max(8, Math.min(b.left, innerWidth - 536))}px;max-height:${Math.max(up ? above : below, 200)}px;${up ? `bottom:${innerHeight - b.top + 6}px` : `top:${b.bottom + 6}px`}`;
  }
  const follow = (e) => { if (!menu.contains(e.target)) place(); };
  menu.addEventListener('toggle', (e) => {
    const open = e.newState === 'open';
    btn.setAttribute('aria-expanded', String(open));
    if (open) { menu.querySelector('input:checked')?.focus({ preventScroll: true }); addEventListener('scroll', follow, true); addEventListener('resize', place); }
    else { removeEventListener('scroll', follow, true); removeEventListener('resize', place); if (document.activeElement === document.body || menu.contains(document.activeElement)) btn.focus({ preventScroll: true }); }
  });
  menu.addEventListener('beforetoggle', (e) => { if (e.newState === 'open') { fill(); place(); } });
  cleanup.push(() => { removeEventListener('scroll', follow, true); removeEventListener('resize', place); });
  face();
  loadAgents().then(face);
  return el('div', { class: 'agent-picker' }, [btn, menu]);
}

// ═══ Agent terminal (film view) ══════════════════════════════════
// Runs the agent in a real terminal on the server (node-pty) and streams it here over a
// websocket. The session belongs to the studio process, so leaving or refreshing the page
// only detaches; coming back replays the scrollback. See docs/terminal-spec.md.
const RUNNER_KEY = 'studio.agent.runner.v1';
function agentPane(slug, { open = false, base = '/api/films' } = {}) {   // base: '/api/pge/jobs' for image jobs
  const saved = (() => { try { return JSON.parse(localStorage.getItem(RUNNER_KEY)) ?? {}; } catch { return {}; } })();
  let runner = saved.runner ?? 'claude', term = null, fit = null, ws = null, session = null;
  const enc = encodeURIComponent(slug);

  const custom = el('input', { type: 'text', class: 'custom-cmd', value: saved.command ?? '', spellcheck: 'false',
    placeholder: 'my-agent "follow <brief>"', 'aria-label': 'Custom agent command. <brief> becomes the brief path; without it the path is added at the end.',
    oninput: remember });
  const picker = agentPicker({ value: runner, onpick: (id) => { runner = id; remember(); sync(); if (id === 'custom') custom.focus(); } });
  const runBtn = el('button', { type: 'button', class: 'run', onclick: run }, 'Run agent');
  const killBtn = el('button', { type: 'button', class: 'kill', onclick: kill, hidden: true }, 'Stop agent');
  // The newest session in this film's history that can continue (same conversation), when nothing is running.
  let last = null;
  const resumeBtn = el('button', { type: 'button', class: 'primary', hidden: true, onclick: resume }, 'Resume');
  const statusEl = el('span', { class: 'term-status', role: 'status' });
  const screen = el('div', { class: 'term', hidden: true });
  const box = el('div', { class: 'agent' }, [
    el('div', { class: 'runners' }, [picker, custom]),
    el('div', { class: 'term-bar' }, [resumeBtn, runBtn, killBtn, statusEl]),
    screen,
  ]);

  function remember() { try { localStorage.setItem(RUNNER_KEY, JSON.stringify({ runner, command: custom.value })); } catch {} }
  function sync() {
    custom.hidden = runner !== 'custom';
    const live = session?.status === 'running';
    runBtn.textContent = live ? 'Running' : session ? 'Run again' : 'Run agent';
    runBtn.disabled = live;
    killBtn.hidden = !live;
    resumeBtn.hidden = live || !last?.resumable;
    if (!resumeBtn.hidden) resumeBtn.title = `Continue the ${agentName(last.runner)} session from ${ago(last.startedAt)}`;
    statusEl.textContent = !session ? (last ? `Last session: ${agentName(last.runner)}, ${ago(last.startedAt)}` : '') : live ? `Running: ${session.command}` : `Exited with code ${session.exitCode} · ${session.command}`;
    statusEl.dataset.state = session ? session.status : '';
    const hint = live && agentInfo(session.runner)?.hint;
    if (hint) statusEl.textContent += ` · ${hint}`;
  }

  async function ensureTerm() {
    if (term) return;
    if (!document.querySelector('link[href="vendor/xterm.css"]')) document.head.append(el('link', { rel: 'stylesheet', href: 'vendor/xterm.css' }));
    const [{ Terminal }, { FitAddon }] = await Promise.all([import('./vendor/xterm.mjs'), import('./vendor/addon-fit.mjs')]);
    term = new Terminal({ fontFamily: 'ui-monospace, "JetBrains Mono", Menlo, monospace', fontSize: 13, cursorBlink: true, scrollback: 5000,
      theme: { background: '#1B1B1B', foreground: '#E6E6E6', cursor: '#E6E6E6', selectionBackground: '#5A5A5A' } });
    fit = new FitAddon();
    term.loadAddon(fit);
    screen.hidden = false;
    term.open(screen);
    fit.fit();
    term.onData((d) => ws?.readyState === 1 && ws.send(JSON.stringify({ t: 'i', d })));
    // Shift+Enter: a new line in the agent's prompt instead of sending it. xterm sends a plain CR for both,
    // so send ESC+CR (what Claude Code and OpenCode read as a newline) and swallow the key's other events.
    term.attachCustomKeyEventHandler((e) => {
      if (e.key !== 'Enter' || !e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return true;
      if (e.type === 'keydown' && ws?.readyState === 1) ws.send(JSON.stringify({ t: 'i', d: '\x1b\r' }));
      e.preventDefault();
      return false;
    });
    term.onResize(({ cols, rows }) => ws?.readyState === 1 && ws.send(JSON.stringify({ t: 'r', cols, rows })));
    const ro = new ResizeObserver(() => { try { fit.fit(); } catch {} });
    ro.observe(screen);
    cleanup.push(() => { ro.disconnect(); term.dispose(); });
  }

  // (Re)attach: the server replays the scrollback first, so reset the screen before connecting.
  async function connect() {
    await ensureTerm();
    ws?.close();
    term.reset();
    ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}${base}/${enc}/terminal/ws`);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'r', cols: term.cols, rows: term.rows }));
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'o') term.write(m.d);
      else if (m.t === 'x') { session = m.session; sync(); loadLast(); }
    };
    ws.onclose = () => { if (session?.status === 'running') { statusEl.textContent = 'Disconnected from the studio. Reload the page to reattach.'; } };
    term.focus();
  }

  async function run() {
    const chosen = agentInfo(runner);
    if (chosen?.installed === false) { statusEl.textContent = `${chosen.name} isn’t installed on this computer. Pick another agent, or install it and check again.`; return; }
    if (runner === 'custom' && !custom.value.trim()) { custom.focus(); statusEl.textContent = 'Type the command to run.'; return; }
    runBtn.disabled = true;
    await ensureTerm();
    const start = (confirm) => post(`${base}/${enc}/terminal`, { runner, command: custom.value, confirm, cols: term.cols, rows: term.rows });
    let { res, body } = await start(false);
    // The job already has work: the server says what a fresh run would do and waits for an explicit yes.
    if (res.status === 409 && body.confirm) {
      if (!confirm(body.error)) { runBtn.disabled = false; statusEl.textContent = 'Not started.'; return; }
      ({ res, body } = await start(true));
    }
    if (!res.ok) { runBtn.disabled = false; statusEl.textContent = body.error || `Couldn’t start the agent (${res.status}).`; return; }
    session = body.session; sync();
    await connect();
  }

  async function resume() {
    resumeBtn.disabled = true;
    await ensureTerm();
    const { res, body } = await post(`${base}/${enc}/terminal`, { resume: last.id, cols: term.cols, rows: term.rows });
    resumeBtn.disabled = false;
    if (!res.ok) { statusEl.textContent = body.error || `Couldn’t resume (${res.status}).`; return; }
    session = body.session; sync();
    await connect();
  }

  async function kill() {
    if (!confirm('Stop the agent? Unsaved work in its session is lost; files it already wrote stay.')) return;
    const r = await fetch(`${base}/${enc}/terminal`, { method: 'DELETE' });
    if (!r.ok) statusEl.textContent = 'Couldn’t stop it. It may have already exited.';
  }

  async function loadLast() {
    const { res, body } = await api(`${base}/${enc}/terminal/history`);
    if (res.ok) { last = body.history.find((h) => h.state !== 'running') ?? null; sync(); }
  }

  // Something started outside this pane (notes sent, a re-check): show it.
  box.reattach = async () => {
    const { res, body } = await api(`${base}/${enc}/terminal`);
    if (res.ok) { session = body.session; sync(); await connect(); }
  };
  loadAgents().then(sync);
  (async () => {
    sync();
    if (open) await ensureTerm();
    const { res, body } = await api(`${base}/${enc}/terminal`);
    if (res.status === 503) { runBtn.disabled = true; statusEl.textContent = body.error; return; }
    await loadLast();
    if (res.ok) { session = body.session; sync(); await connect(); }
  })();
  cleanup.push(() => { if (ws) { ws.onclose = null; ws.close(); } });
  return box;
}

// ═══ View: agent terminal (full page) ════════════════════════════
async function viewRun(slug) {
  shell({ railTitle: 'Gates', wide: true });
  document.title = `${slug} agent · Motion studio`;
  const enc = encodeURIComponent(slug);
  const { res, body: f } = await api(`/api/films/${enc}`);
  if (!res.ok) return fatal(`${escHtml(f.error || 'Film not found.')} <a href="#/">Back to briefs</a>`);
  const vi = f.version ?? { versions: [] };
  const switcher = vi.versions.length > 1 ? el('p', { class: 'versions' }, ['Versions: ', ...vi.versions.flatMap((v, i) => [i ? ' ' : null,
    v.slug === slug ? el('b', {}, `v${v.version}`) : el('a', { href: `#/run/${encodeURIComponent(v.slug)}` }, `v${v.version}`)])]) : null;
  $('#page').append(
    el('header', { class: 'run-head' }, [
      el('div', {}, [el('h1', {}, slug), switcher]),
      el('a', { class: 'button', href: `#/film/${enc}` }, 'Gates and shotlist'),
    ]),
    el('div', { class: 'handoff run-box' }, agentPane(slug, { open: true })),
  );
  // The rail shows the gates live while the agent works; each opens the film page.
  let key = '';
  async function rail() {
    const { res, body } = await api(`/api/films/${enc}`);
    if (!res.ok) return;
    const k = JSON.stringify(body.gates.map((g) => [g.state, g.approval]));
    if (k === key) return;
    key = k;
    const frames = $('#frames'); frames.textContent = '';
    body.gates.forEach((g, i) => {
      const a = el('a', { href: `#/film/${enc}`, title: APPROVAL_LABEL[g.approval] ?? STATE_LABEL[g.state] },
        [el('span', { class: 'n' }, String(i + 1)), el('span', { class: 'label' }, g.name + (APPROVAL_LABEL[g.approval] ? ', needs your OK' : ''))]);
      a.dataset.lit = String(g.done);
      a.setAttribute('aria-current', String(g.state === 'current'));
      frames.append(el('li', {}, a));
    });
  }
  await rail();
  const timer = setInterval(() => { if (!document.hidden) rail(); }, 4000);
  cleanup.push(() => clearInterval(timer));
}

// ═══ Home dashboard + alerts ══════════════════════════════════════
// Image and 3D jobs have one page for everything; films (null) have two.
const jobHref = (x) => (x.object ? `#/3d/${encodeURIComponent(x.slug)}` : x.image ? `#/images/${encodeURIComponent(x.slug)}` : null);
const NEED_ACTION = {
  shotlist: (n) => el('a', { class: 'button primary', href: `#/film/${encodeURIComponent(n.slug)}` }, 'Read shotlist'),
  brief: (n) => el('a', { class: 'button', href: `#/film/${encodeURIComponent(n.slug)}` }, 'Review and sync'),
  primary: (n) => el('a', { class: 'button primary', href: `#/film/${encodeURIComponent(n.slug)}` }, 'Watch primary render'),
  plan: (n) => el('a', { class: 'button primary', href: `#/images/${encodeURIComponent(n.slug)}` }, 'Read plan'),
  'image-agent': (n) => el('a', { class: 'button', href: jobHref(n) }, 'Open job'),
  look: (n) => el('a', { class: 'button primary', href: jobHref(n) }, 'Pick a look'),
  'object-agent': (n) => el('a', { class: 'button', href: jobHref(n) }, 'Open job'),
  version: (n) => el('button', { type: 'button', class: 'primary', onclick: (e) => makeNextVersion(n.slug, e.currentTarget) }, 'Make new version'),
  agent: (n) => n.resumable
    ? el('button', { type: 'button', class: 'primary', onclick: (e) => resumeAgent(n.slug, n.session, e.currentTarget) }, 'Resume')
    : el('a', { class: 'button', href: `#/run/${encodeURIComponent(n.slug)}` }, 'Open agent'),
};
function renderDash(box, d) {
  box.textContent = '';
  if (d.needs.length) box.append(el('section', { style: 'margin:0' }, [el('h2', { class: 'dash-h' }, 'Needs you'), el('ul', { class: 'needs' }, d.needs.map((n) => el('li', { 'data-kind': n.kind }, [
    el('div', {}, [el('div', { class: 'name' }, n.slug), el('div', { class: 'meta' }, n.text)]),
    NEED_ACTION[n.kind](n),
  ])))]));
  if (d.running.length) box.append(el('section', { style: 'margin:0' }, [el('h2', { class: 'dash-h' }, 'Running'), el('ul', { class: 'needs running' }, d.running.map((r) => el('li', {}, [
    el('div', {}, [el('div', { class: 'name' }, r.slug), el('div', { class: 'meta' }, `${r.object ? '3D job · ' : r.image ? 'Image job · ' : ''}${agentName(r.runner)} · started ${ago(r.startedAt)}`)]),
    el('div', { class: 'acts' }, [el('span', { class: 'pill live' }, 'Running'), el('a', { class: 'button', href: jobHref(r) ?? `#/run/${encodeURIComponent(r.slug)}` }, 'Open terminal')]),
  ])))]));
  if (d.terminal) box.append(el('p', { class: 'fatal', style: 'padding:0' }, d.terminal));
}

// A delivered film's brief changed: make brands/<brand>-vN/ (seeded from the last version) and
// open its agent page. The delivered film is not touched.
async function makeNextVersion(slug, btn) {
  if (!confirm('Make a new version of this film from the edited brief? The delivered version stays exactly as it is; the new one starts with its assets and style guide.')) return;
  if (btn) btn.disabled = true;
  const { res, body } = await post(`/api/films/${encodeURIComponent(slug)}/version`, {});
  if (!res.ok) { if (btn) btn.disabled = false; alert(body.error || 'Couldn’t make the new version.'); return; }
  pollNeeds();
  location.hash = `#/run/${encodeURIComponent(body.slug)}`;
}

// A revision version: a copy of the delivered film to change one thing in. Its notes panel opens on arrival.
async function makeRevisionVersion(slug, btn) {
  const { res, body } = await post(`/api/films/${encodeURIComponent(slug)}/version`, { revise: true });
  if (!res.ok) { btn.disabled = false; alert(body.error || 'Couldn’t make the revision version.'); return; }
  sessionStorage.setItem('studio.openNotes', body.slug);
  pollNeeds();
  location.hash = `#/film/${encodeURIComponent(body.slug)}`;
}

async function resumeAgent(slug, session, btn) {
  if (btn) btn.disabled = true;
  const { res, body } = await post(`/api/films/${encodeURIComponent(slug)}/terminal`, { resume: session, cols: 120, rows: 36 });
  if (!res.ok) { if (btn) btn.disabled = false; alert(body.error || 'Couldn’t resume.'); return; }
  location.hash = `#/run/${encodeURIComponent(slug)}`;
}

// Polls what needs you (every 8s, everywhere in the studio): navbar badge, live-agent dot,
// and a browser notification for anything new, if you allowed alerts.
let seenNeeds = null;
async function pollNeeds() {
  if (document.hidden && !('Notification' in window && Notification.permission === 'granted')) return;
  const { res, body: d } = await api('/api/dashboard').catch(() => ({ res: { ok: false } }));
  if (!res.ok) return;
  const badge = $('#badge');
  badge.hidden = !d.needs.length;
  badge.textContent = d.needs.length;
  badge.setAttribute('aria-label', `${d.needs.length} thing${d.needs.length === 1 ? '' : 's'} need you`);
  $('#live-dot').hidden = !d.running.length;
  const keys = new Set(d.needs.map((n) => n.key));
  if (seenNeeds && 'Notification' in window && Notification.permission === 'granted') {
    for (const n of d.needs) if (!seenNeeds.has(n.key)) {
      const note = new Notification(`${n.slug} needs you`, { body: n.text, tag: n.key });
      note.onclick = () => { window.focus(); location.hash = jobHref(n) ?? (n.kind === 'agent' ? '#/agents' : `#/film/${encodeURIComponent(n.slug)}`); };
    }
  }
  seenNeeds = keys;
  onDash?.(d);
}
pollNeeds();
setInterval(pollNeeds, 8000);

// ═══ View: Agents ═════════════════════════════════════════════════
const took = (a, b) => { if (!a || !b) return ''; const s = Math.round((new Date(b) - new Date(a)) / 1000); return s < 60 ? `${s}s` : s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`; };
async function viewAgents() {
  shell();
  document.title = 'Agents · Motion studio';
  const page = $('#page');
  const [{ res, body: d }] = await Promise.all([api('/api/agents'), loadAgents()]);
  if (!res.ok) return fatal('Couldn’t read agent sessions. Is <code>node studio.mjs</code> running?');
  page.append(el('div', { class: 'page-head' }, el('div', {}, [el('h1', {}, 'Agents'),
    el('p', { class: 'lede' }, d.live.length ? `${d.live.length} running.` : 'None running.')])));
  if (d.terminal) page.append(el('p', { class: 'fatal' }, d.terminal));
  if (d.live.length) page.append(el('section', { style: 'margin:24px 0 0' }, [el('h2', { class: 'dash-h' }, 'Running now'), el('ul', { class: 'needs running' }, d.live.map((s) => el('li', {}, [
    el('div', {}, [el('div', { class: 'name' }, s.slug), el('div', { class: 'meta' }, `${agentName(s.runner)} · running for ${took(s.startedAt, new Date().toISOString())}`)]),
    el('div', { class: 'acts' }, [el('span', { class: 'pill live' }, 'Running'), el('a', { class: 'button primary', href: `#/run/${encodeURIComponent(s.slug)}` }, 'Open terminal')]),
  ])))]));

  if (!d.films.length) {
    page.append(el('div', { class: 'empty', style: 'margin-top:24px', html: 'No films yet. Start one from a brief on <a href="#/">Home</a>.' }));
    return;
  }
  const liveSlugs = new Set(d.live.map((s) => s.slug));
  const outcome = (h) => (h.state === 'running' ? 'Running' : h.state === 'interrupted' ? 'Cut off by a studio restart'
    : h.exitCode === 0 ? `Finished · ${took(h.startedAt, h.endedAt)}` : h.exitCode === 129 ? `Stopped by you · ${took(h.startedAt, h.endedAt)}` : `Exited with code ${h.exitCode}`);
  const bad = (h) => h.state !== 'running' && h.exitCode !== 0 && h.exitCode !== 129;
  const CAP = 5;
  const films = [...d.films].sort((a, b) => String(b.history[0]?.startedAt ?? '').localeCompare(String(a.history[0]?.startedAt ?? '')));
  const box = el('div', { style: 'margin-top:24px;border-bottom:1px solid var(--rule)' });
  for (const f of films) {
    const last = f.history[0], live = liveSlugs.has(f.slug), enc = encodeURIComponent(f.slug);
    const row = (h) => el('li', { 'data-state': h.state, 'data-bad': String(bad(h)) }, [
      el('span', { class: 'when' }, ago(h.startedAt)),
      el('span', { class: 'who' }, [agentMark(agentInfo(h.runner) ?? { id: h.runner, name: agentName(h.runner) }), agentName(h.runner) + (h.resumedFrom ? ', resumed' : '')]),
      el('span', { class: 'how' }, outcome(h)),
      el('span', { class: 'act' }, h.state !== 'running' && h.resumable && !live ? el('button', { type: 'button', onclick: (e) => resumeAgent(f.slug, h.id, e.currentTarget) }, 'Resume') : null),
    ]);
    const list = el('ul', { class: 'sessions' }, f.history.slice(0, CAP).map(row));
    const foot = el('div', { class: 'agent-foot' }, [
      f.history.length > CAP ? el('button', { type: 'button', class: 'quiet', style: 'min-height:24px;padding:0', onclick: (e) => { list.append(...f.history.slice(CAP).map(row)); e.currentTarget.remove(); } }, `Show ${f.history.length - CAP} older`) : null,
      f.history.length ? el('a', { href: `/api/films/${enc}/terminal/log`, target: '_blank', rel: 'noopener' }, 'Read the transcript') : null,
      el('a', { href: `#/film/${enc}` }, 'Gates'),
    ]);
    box.append(el('details', { class: 'agent-film', open: live }, [
      el('summary', {}, [
        el('span', { class: 'name' }, f.version > 1 ? `${f.title} v${f.version}` : f.title),
        el('span', { class: 'last' }, last ? `${outcome(last)} · ${ago(last.startedAt)} · ${f.history.length} session${f.history.length === 1 ? '' : 's'}` : 'No agent has run yet'),
        el('a', { class: `button${live ? ' primary' : ''}`, href: `#/run/${enc}` }, live ? 'Open terminal' : 'New agent'),
      ]),
      f.history.length ? list : null, foot,
    ]));
  }
  page.append(box);
}

// ═══ View: Film Library ══════════════════════════════════════════
const mb = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.max(0.1, n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB`);
const secs = (d) => (d == null ? '' : d < 60 ? `${Math.round(d * 10) / 10}s` : `${Math.floor(d / 60)}:${String(Math.round(d % 60)).padStart(2, '0')}`);
const formatName = (f) => f.charAt(0).toUpperCase() + f.slice(1);
const media = (slug, file) => `/media/${encodeURIComponent(slug)}/${encodeURIComponent(file)}`;

// A brand's cover: newest version's poster, else its first film's frame at 1s.
const cover = (c) => faded(c.kind === 'image'
  ? el('img', { src: media(c.slug, c.file), alt: '', loading: 'lazy' })
  : el('video', { src: `${media(c.slug, c.file)}#t=1`, preload: 'metadata', muted: true, playsinline: true, 'aria-hidden': 'true' }));

async function viewLibrary() {
  shell();
  document.title = 'Library · Motion studio';
  const page = $('#page');
  const { res, body: brands } = await api('/api/library');
  if (!res.ok) return fatal('Couldn’t read the library. Is <code>node studio.mjs</code> running?');
  page.append(el('div', { class: 'page-head' }, el('div', {}, [el('h1', {}, 'Library'),
    brands.length ? el('p', { class: 'lede' }, `${brands.length} brand${brands.length === 1 ? '' : 's'}, ${brands.reduce((n, b) => n + b.count, 0)} films`) : null])));
  if (!brands.length) {
    page.append(el('div', { class: 'empty', style: 'margin-top:24px', html: 'No finished films yet. A film lands here when <code>finalize.mjs</code> has written its masters. <a href="#/">Go to Home</a>' }));
    return;
  }
  const grid = el('ul', { class: 'folders' });
  for (const b of brands) {
    const top = b.versions[0];
    const formats = [...new Set(top.videos.map((v) => formatName(v.format)))].join(', ');
    const meta = [b.versions.length > 1 ? `${b.versions.length} versions, latest v${top.version}` : null,
      `${b.count} film${b.count === 1 ? '' : 's'}`, formats, secs(top.videos[0].duration), ago(b.updated)].filter(Boolean).join(' · ');
    grid.append(el('li', {}, hoverPlay(el('a', { class: 'folder', href: `#/library/${encodeURIComponent(b.slug)}` }, [
      el('div', { class: 'thumb' }, cover(b.cover)),
      el('div', { class: 'fname' }, b.title),
      el('div', { class: 'fmeta' }, meta),
    ]))));
  }
  page.append(grid);
}

// One brand: a shelf per version, newest first. Each film plays full screen on click.
async function viewBrand(slug) {
  shell();
  document.title = `${slug} · Library · Motion studio`;
  const page = $('#page');
  const { res, body: b } = await api(`/api/library/${encodeURIComponent(slug)}`);
  if (!res.ok) return fatal(`${escHtml(b.error || 'Not found.')} <a href="#/library">Back to the library</a>`);
  document.title = `${b.title} · Library · Motion studio`;
  const multi = b.versions.length > 1;
  page.append(el('header', { class: 'film-head' }, [
    el('a', { class: 'crumb', href: '#/library' }, 'Library'),
    el('h1', {}, b.title),
    el('p', {}, `${b.count} film${b.count === 1 ? '' : 's'}${multi ? ` in ${b.versions.length} versions` : ''}`),
  ]));
  for (const v of b.versions) {
    const id = `ver-${v.version}`;
    const label = `${b.title}${multi ? ` v${v.version}` : ''}`;
    const reel = { slug: v.slug, title: label, videos: v.videos };
    const shelf = el('ul', { class: 'shelf' });
    v.videos.forEach((f, i) => shelf.append(el('li', { class: 'film', style: `--ar:${f.w / f.h}` }, [
      hoverPlay(el('button', { type: 'button', class: 'screen', 'aria-label': `Play ${label} ${formatName(f.format)} full screen`, onclick: () => play(reel, i) }, [
        faded(el('video', { src: `${media(v.slug, f.file)}#t=1`, preload: 'metadata', muted: true, playsinline: true, 'aria-hidden': 'true', tabindex: '-1' })),
        el('span', { class: 'play', 'aria-hidden': 'true' }),
      ])),
      el('div', { class: 'fname' }, `${formatName(f.format)} · ${f.w}×${f.h}`),
      el('div', { class: 'fmeta' }, [secs(f.duration), f.fps && `${f.fps} fps`, f.audio === false && 'no audio', mb(f.size)].filter(Boolean).join(' · ')),
      el('div', { class: 'dl' }, [
        el('a', { href: `${media(v.slug, f.file)}?download=1`, download: f.file }, 'Download master'),
        f.posting && el('a', { href: `${media(v.slug, f.posting)}?download=1`, download: f.posting }, `Posting copy (${mb(f.postingSize)})`),
      ]),
    ])));
    page.append(el('section', { class: 'version', id }, [
      multi ? el('h2', { class: 'ver-h' }, [`Version ${v.version}`, el('span', {}, `${v.version === b.versions[0].version ? 'latest · ' : ''}${ago(v.updated)} · `),
        el('a', { href: `#/film/${encodeURIComponent(v.slug)}` }, 'Gates')]) : null,
      shelf,
    ]));
  }
}

// Full-screen player. Opens on a click (browsers only allow full screen from a user action);
// leaving full screen or pressing Esc closes it. Shift+← / Shift+→ step through the brand's other
// formats (plain arrows stay with the video: they seek).
function play(b, index) {
  let i = index;
  const video = el('video', { controls: true, autoplay: true, playsinline: true });
  const label = el('span', { class: 'p-title' });
  const dialog = el('dialog', { class: 'player', 'aria-label': `${b.title} player` }, [
    video,
    el('div', { class: 'p-bar' }, [
      label,
      b.videos.length > 1 && el('button', { type: 'button', onclick: () => go(i - 1) }, 'Previous format'),
      b.videos.length > 1 && el('button', { type: 'button', onclick: () => go(i + 1) }, 'Next format'),
      el('button', { type: 'button', onclick: () => close() }, 'Close'),
    ]),
  ]);
  function go(n) {
    i = (n + b.videos.length) % b.videos.length;
    const v = b.videos[i];
    video.src = media(b.slug, v.file);
    label.textContent = `${b.title} · ${formatName(v.format)} ${v.w}×${v.h}`;
    video.play().catch(() => {});
  }
  function close() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    video.pause(); video.removeAttribute('src'); video.load();
    dialog.close(); dialog.remove();
    document.removeEventListener('fullscreenchange', onFs);
    removeEventListener('hashchange', close);
  }
  const onFs = () => { if (!document.fullscreenElement && dialog.open) close(); };
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' && e.shiftKey) go(i + 1);
    else if (e.key === 'ArrowLeft' && e.shiftKey) go(i - 1);
  });
  document.body.append(dialog);
  dialog.showModal();
  go(i);
  dialog.requestFullscreen?.().then(() => document.addEventListener('fullscreenchange', onFs)).catch(() => {});
  addEventListener('hashchange', close);
  video.focus();
}

// ═══ Router ══════════════════════════════════════════════════════
async function route() {
  const [, view, arg] = location.hash.match(/^#\/(brief|film|run|library|images\/brief|images|3d\/brief|3d)\/([^/]+)$/) ?? [];
  const slug = arg && decodeURIComponent(arg);
  const section = location.hash.startsWith('#/library') ? 'library' : location.hash.startsWith('#/agents') ? 'agents' : location.hash.startsWith('#/images') ? 'images' : location.hash.startsWith('#/3d') ? '3d' : 'home';
  for (const a of document.querySelectorAll('#nav a')) {
    if (a.dataset.nav === section) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  if (view === 'brief') return viewBrief(slug === 'new' ? null : slug);
  if (view === 'images/brief') return viewBrief(slug === 'new' ? null : slug, KINDS.image);
  if (view === '3d/brief') return viewBrief(slug === 'new' ? null : slug, KINDS.object);
  if (view === 'images' || view === '3d' || ['#/images', '#/3d'].includes(location.hash)) {
    // These sections live with their engines (pge/studio/view.mjs, served as /pge.mjs; 3d/studio/view.mjs, as /3d.mjs).
    editing = null;
    const { viewList: viewJobs, viewJob } = await import(section === '3d' ? './3d.mjs' : './pge.mjs');
    const ctx = { $, el, api, post, shell, fatal, escHtml, ago, agentPane, renderMarkdown, railLink, gateTrack, gateMark, faded, onLeave: (f) => cleanup.push(f) };
    return view ? viewJob(ctx, slug) : viewJobs(ctx);
  }
  if (view === 'film') return viewFilm(slug);
  if (view === 'run') return viewRun(slug);
  if (view === 'library') return viewBrand(slug);
  if (location.hash === '#/agents') return viewAgents();
  if (location.hash === '#/library') return viewLibrary();
  editing = null;
  return viewList();
}
let lastHash = location.hash;
addEventListener('hashchange', () => {
  if (/^#\/(images\/|3d\/)?brief\//.test(lastHash) && editing && dirty() && !confirm('You have unsaved changes to this brief. Leave without saving?')) {
    history.replaceState(null, '', lastHash); return;
  }
  lastHash = location.hash;
  navigate();
});
// One view at a time, and only the newest: fast clicks can't leave two views writing into the page.
// The old page holds until the new one is ready, then a short cross-fade (studio/index.html). Browsers without view transitions just swap.
let routing = false, again = false;
async function navigate() {
  if (routing) { again = true; return; }
  routing = true;
  do {
    again = false;
    if (document.startViewTransition && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches && $('#page').children.length) {
      const vt = document.startViewTransition(() => route());
      // A transition never holds the page up: if the browser is slow to run it, the new page simply appears.
      const giveUp = setTimeout(() => vt.skipTransition(), 900);
      vt.finished.catch(() => {}).finally(() => clearTimeout(giveUp));
      await vt.updateCallbackDone.catch(() => {});
    } else await route().catch(() => {});
  } while (again);
  routing = false;
}
navigate();
