// Studio views for 3D jobs (served as /3d.mjs, loaded by studio/app.mjs on #/3d…).
//   #/3d         3D jobs, and briefs still to start
//   #/3d/<slug>  one job: pick a look, play with it live, download the delivery, run the agent
// ctx carries the studio's helpers, so this file has no imports and the studio keeps one look.

const STYLE = `
.td-jobs { list-style: none; margin: 24px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 28px 20px; }
.td-jobs a { display: block; text-decoration: none; }
.td-jobs .thumb { aspect-ratio: 1; background: var(--back, var(--well)); }
.td-jobs .ask { color: var(--ask); font-weight: 600; }
.td-view { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 20px 24px; margin-top: 24px; align-items: start; }
.td-stage { position: relative; height: min(64vh, 620px); background: var(--back, var(--well)); border-radius: 8px; overflow: hidden; }
.td-stage img { display: block; width: 100%; height: 100%; object-fit: contain; }
.td-stage iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
.td-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 10px; min-height: 32px; }
.td-seg { display: flex; flex-wrap: wrap; gap: 2px; padding: 2px; background: var(--sheet); border-radius: 8px; }
.td-seg button { min-height: 28px; border-color: transparent; color: var(--soft); text-transform: capitalize; }
.td-seg button[aria-pressed="true"] { background: var(--raised); color: var(--ink); }
.td-looks { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; max-height: min(56vh, 540px); overflow-y: auto; scrollbar-width: thin; }
.td-looks label { display: grid; grid-template-columns: 84px minmax(0, 1fr); gap: 12px; align-items: center; padding: 6px; border: 1px solid transparent; border-radius: 8px; background: var(--sheet); cursor: pointer; transition: background-color 0.15s, border-color 0.15s; }
.td-looks label:hover { background: var(--raised); }
.td-looks label:has(input:checked) { border-color: var(--ink); }
.td-looks label:has(input:focus-visible) { outline: 2px solid var(--ink); outline-offset: 2px; }
.td-looks input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.td-looks img, .td-looks .blank-still { display: block; width: 84px; height: 84px; object-fit: contain; border-radius: 4px; background: var(--back, var(--well)); }
.td-looks b { display: block; font-weight: 600; overflow-wrap: anywhere; }
.td-looks b::first-letter { text-transform: uppercase; }
.td-looks small { color: var(--soft); font-size: 0.88rem; }
.td-side h2, .td-sec h2 { margin: 0; font-size: 1rem; font-weight: 600; }
.td-side p { margin: 4px 0 12px; color: var(--soft); font-size: 0.92rem; }
.td-side .td-acts { display: grid; gap: 8px; margin-top: 12px; }
.td-side .td-err, .td-err { color: var(--danger); }
.td-empty { margin-top: 24px; padding: 20px 16px; background: var(--sheet); border-radius: 8px; max-width: 64ch; }
.td-empty p { margin: 0; color: var(--soft); }
.td-empty .td-bar { margin-top: 12px; }
.td-sec { margin-top: 32px; }
.td-head { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; justify-content: space-between; }
.td-out { display: grid; gap: 28px; margin-top: 16px; }
.td-out h3 { margin: 0; font-size: 0.95rem; font-weight: 600; }
.td-out .td-head p { margin: 0; color: var(--soft); font-size: 0.9rem; }
.td-files { list-style: none; margin: 10px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 14px 12px; }
.td-files .thumb { aspect-ratio: 1; background: var(--back, var(--well)); }
.td-files a { display: block; text-decoration: none; font-size: 0.86rem; }
.td-files a:hover span:last-child { color: var(--ink); }
.td-files span:last-child { display: block; margin-top: 4px; color: var(--soft); font-variant-numeric: tabular-nums; }
.td-film { display: grid; grid-template-columns: minmax(0, 300px) minmax(0, 1fr); gap: 16px 20px; align-items: start; margin-top: 10px; }
.td-film video { display: block; width: 100%; border-radius: 6px; background: var(--back, var(--well)); }
.td-film ul { list-style: none; margin: 0; padding: 0; }
.td-film li { padding: 8px 0; border-top: 1px solid var(--rule); font-size: 0.93rem; }
.td-film li:first-child { border-top: 0; padding-top: 0; }
.td-film li small { display: block; color: var(--soft); font-size: 0.88rem; }
@media (max-width: 1080px) {
  .td-view { grid-template-columns: minmax(0, 1fr); }
  .td-looks { grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); max-height: none; }
}
@media (max-width: 760px) {
  .td-stage { height: min(56vh, 100vw); }
  .td-film { grid-template-columns: minmax(0, 1fr); }
}
`
const STATE_LABEL = { done: 'Done', current: 'Up next', todo: 'Not started' }
const APPROVAL_LABEL = { waiting: 'Pick one', stale: 'Changed, pick again' }
const FINISH = { chrome: 'Chrome', gold: 'Gold', satin: 'Satin metal', clay: 'Clay', plastic: 'Soft plastic', glass: 'Glass' }
const enc = encodeURIComponent
const media = (slug, rel, v, more = '') => `/3d-media/${enc(slug)}/${rel}?v=${enc(v ?? '')}${more}`
const thumb = (slug, rel, v) => media(slug, rel, v, '&thumb=1')
const size = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`)
// The job's own background behind its transparent pictures, or a plain well when it has none.
const back = (color) => (/^#[0-9a-f]{3,8}$/i.test(color ?? '') ? `--back:${color}` : null)

const style = (el) => { if (!document.getElementById('td-style')) document.head.append(el('style', { id: 'td-style' }, STYLE)) }

// ═══ #/3d ═════════════════════════════════════════════════════════
export async function viewList(ctx) {
  const { $, el, api, shell, fatal, ago, faded } = ctx
  shell()
  style(el)
  document.title = '3D · Motion studio'
  const [{ res: jr, body: list }, { res: br, body: briefs }] = await Promise.all([api('/api/3d/jobs'), api('/api/3d/briefs')])
  if (!jr.ok || !br.ok) return fatal('Couldn’t read <code>3d/</code>. Restart <code>node studio.mjs</code>.')
  const page = $('#page')
  page.append(el('div', { class: 'page-head' }, [
    el('div', {}, [el('h1', {}, '3D'), el('p', { class: 'lede' }, 'Objects you can turn and tap, with stills and loops made from the same piece.')]),
    el('a', { class: 'button primary', href: '#/3d/brief/new' }, 'New 3D brief'),
  ]))
  if (list.length) page.append(el('ul', { class: 'td-jobs' }, list.map((j) => el('li', {}, el('a', { href: `#/3d/${enc(j.slug)}` }, [
    el('div', { class: 'thumb', style: j.cover && back(j.back) }, j.cover ? faded(el('img', { src: thumb(j.slug, j.cover, j.updated), alt: '', loading: 'lazy' })) : null),
    el('div', { class: 'fname' }, j.title),
    el('div', { class: 'fmeta' }, [j.asks ? el('span', { class: 'ask' }, 'Pick a look') : j.current ? `Next: ${j.current}` : 'Delivered', j.updated ? ` · ${ago(j.updated)}` : '']),
  ])))))
  const waiting = briefs.filter((b) => !b.job)
  if (!list.length && !waiting.length) {
    page.append(el('div', { class: 'empty', style: 'margin-top:24px' }, 'No 3D jobs yet. Write a brief: describe the object, drop your inspirations, and tick what you need.'))
    return
  }
  if (!waiting.length) return
  page.append(el('section', { style: 'margin:36px 0 0' }, [el('h2', { class: 'dash-h' }, 'Briefs to start'), el('ul', { class: 'rows' }, waiting.map((b) => el('li', { class: 'row' }, [
    el('div', {}, [el('div', { class: 'name' }, el('a', { href: `#/3d/brief/${enc(b.slug)}` }, b.title || b.slug)), el('div', { class: 'meta' }, `Not started · saved ${ago(b.modified)}`)]),
    el('div'),
    el('div', { class: 'acts' }, el('button', { type: 'button', onclick: (e) => start(ctx, b.slug, e.currentTarget) }, 'Start job')),
  ])))]))
}

async function start({ post }, slug, btn) {
  btn.disabled = true
  const { res, body } = await post('/api/3d/jobs', { slug })
  if (res.status === 201 || res.status === 409) { location.hash = `#/3d/${enc(slug)}`; return }
  btn.disabled = false
  alert(body.error || `Couldn’t start the job (${res.status}).`)
}

// ═══ #/3d/<slug> ══════════════════════════════════════════════════
export async function viewJob(ctx, slug) {
  const { $, el, api, post, shell, fatal, escHtml, ago, agentPane, gateTrack, gateMark, faded, onLeave } = ctx
  shell()
  style(el)
  document.title = `${slug} 3D · Motion studio`
  const base = `/api/3d/jobs/${enc(slug)}`
  const first = await api(base)
  if (!first.res.ok) return fatal(`${escHtml(first.body.error || 'Job not found.')} <a href="#/3d">Back to 3D</a>`)
  let job = first.body

  const head = el('header', { class: 'film-head' }), track = el('div'), viewBox = el('div'), out = el('div')
  const list = el('ol', { class: 'gates' }), pane = agentPane(slug, { base: '/api/3d/jobs' }), side = el('div', { class: 'work-side' })
  const agent = el('div', { class: 'handoff run-box' }, pane)
  $('#page').append(head, track, viewBox, out, el('div', { class: 'work' }, [el('div', { class: 'work-main' }, [agent, list]), side]))
  const toTerminal = () => { pane.reattach?.(); agent.scrollIntoView({ block: 'start' }) }

  // The next step without an agent: render the looks, or check and export.
  const nextLabel = () => (job.next === 'export' ? 'Check and export' : 'Render the looks')
  async function runNext() {
    const { res, body } = await post(`${base}/terminal`, { recheck: true, cols: 100, rows: 30 })
    if (!res.ok) return body.error || `Couldn’t start it (${res.status}).`
    toTerminal()
  }
  const nextButton = (cls = '') => el('button', { type: 'button', class: cls, onclick: async (e) => {
    const b = e.currentTarget
    b.disabled = true
    const why = await runNext()
    b.disabled = false
    if (why) alert(why)
  } }, nextLabel())

  const edits = await import('./edit-panels.mjs')
  const parts = () => ['object', job.outputs.some((o) => o !== 'images') && 'motion', job.outputs.includes('interactive') && 'touch'].filter(Boolean)
  const notes = edits.notesPanel({ el, api, post, ago }, { base, kind: 'object', parts, onSent: toTerminal })
  side.append(notes.box, edits.contentPanel({ el, api }, { base, recheckLabel: nextLabel, onRecheck: runNext }).box)
  const ask = edits.askChanges({ el, post }, { base, what: 'looks', placeholder: 'What should change? “Rounder edges.” “Show me one in matte black.”',
    sent: 'Sent. The agent renders new looks for you to pick from.', onSent: toTerminal })

  // ── The viewer: a big picture, the looks beside it, and the live piece on request ──
  let look = null, view = null, live = false
  const stage = el('div', { class: 'td-stage' }), bar = el('div', { class: 'td-bar' }), looksBox = el('div', { class: 'td-side' })
  const viewer = el('div', { class: 'td-view' }, [el('div', {}, [stage, bar]), looksBox])
  const chosen = () => job.looks.find((l) => l.name === look)

  async function paintStage() {
    const l = chosen(), still = l.stills.find((s) => s.view === view) ?? l.stills[0]
    stage.setAttribute('style', back(job.back) ?? '')
    if (live) {
      const { res, body } = await api(`${base}/live`)
      if (!live || look !== l.name) return
      if (!res.ok) { live = false; alert(body.error || 'Couldn’t open it live.'); return paint() }
      const src = `${body.url}?look=${enc(l.name)}`
      if (stage.firstChild?.src !== src) stage.replaceChildren(el('iframe', { src, title: `${l.name}, live`, sandbox: 'allow-scripts allow-same-origin' }))
    } else {
      const src = media(slug, still.file, still.at)
      if (stage.firstChild?.getAttribute('src') !== src) stage.replaceChildren(faded(el('img', { src, alt: `${l.name}, ${still.view} view` })))
    }
    const press = (on, text, act) => el('button', { type: 'button', 'aria-pressed': String(on), onclick: () => { act(); paint() } }, text)
    bar.replaceChildren(el('div', { class: 'td-seg', role: 'group', 'aria-label': 'What to show' }, [
      ...l.stills.map((s) => press(!live && s === still, s.view, () => { view = s.view; live = false })),
      press(live, 'Live', () => { live = true }),
    ]))
    if (!live && job.looksOld) bar.append(el('span', { class: 'hint' }, 'This picture is older than the object. Live shows it as it is now.'))
    if (live) bar.append(el('button', { type: 'button', class: 'quiet', onclick: () => { stage.replaceChildren(); paintStage() } }, 'Reload'),
      el('span', { class: 'hint' }, job.outputs.includes('interactive') ? 'Drag it, tap it, move over it.' : 'Live is for looking. This job doesn’t deliver it.'))
  }

  const status = el('p', { class: 'td-err', role: 'status', hidden: true })
  async function pick() {
    const l = chosen()
    status.hidden = true
    const { res, body } = await post(`${base}/look`, { look: l.name, stamp: l.stamp })
    if (!res.ok) { status.textContent = body.error || `Not saved (${res.status}).`; status.hidden = false }
    await refresh(true)
  }
  async function unpick() {
    if (!confirm('Take your pick back? The export waits until you pick again.')) return
    await fetch(`${base}/look`, { method: 'DELETE' })
    await refresh(true)
  }

  function paintLooks() {
    const ready = job.looks.filter((l) => l.ready), done = job.picked === look
    const cards = el('ul', { class: 'td-looks', role: 'radiogroup', 'aria-label': 'Looks', style: back(job.back) }, ready.map((l) => el('li', {}, el('label', {}, [
      el('input', { type: 'radio', name: 'look', value: l.name, checked: l.name === look, onchange: () => { look = l.name; paint(); looksBox.querySelector('input:checked')?.focus() } }),
      el('img', { src: thumb(slug, l.stills[0].file, l.stills[0].at), alt: '' }),
      el('span', {}, [el('b', {}, l.name.replaceAll('-', ' ')), el('small', {}, job.picked === l.name ? 'Your pick' : l.material === l.name ? '' : FINISH[l.material] ?? l.material ?? '')]),
    ]))))
    looksBox.replaceChildren(
      el('h2', {}, job.picked ? 'The look' : 'Pick a look'),
      el('p', {}, job.picked ? 'You can still switch. The checks and the export then run again.' : 'Turn each one live before you decide. Your pick is what gets checked and delivered.'),
      cards,
      el('div', { class: 'td-acts' }, [
        done ? el('button', { type: 'button', class: 'quiet', onclick: unpick }, 'Take the pick back')
          : el('button', { type: 'button', class: 'primary', onclick: pick }, `${job.picked ? 'Switch to' : 'Pick'} ${look.replaceAll('-', ' ')}`),
        status,
      ]),
      ...(job.picked ? [] : [ask]))
  }

  function paint() {
    const ready = job.looks.filter((l) => l.ready)
    if (!ready.length) {
      viewBox.replaceChildren(el('div', { class: 'td-empty' }, [
        el('p', { class: job.error ? 'td-err' : '' }, job.error ? `job.json has a problem: ${job.error}` : 'No looks yet. Run the agent below: it reads your brief, builds the object and renders the looks for you to pick from.'),
        job.error ? null : el('div', { class: 'td-bar' }, [nextButton(), job.placeholder ? el('span', { class: 'hint' }, 'Nothing is built yet, so this only shows the placeholder block.') : null]),
      ]))
      return
    }
    if (!ready.some((l) => l.name === look)) look = job.picked && ready.some((l) => l.name === job.picked) ? job.picked : ready[0].name
    if (viewBox.firstChild !== viewer) viewBox.replaceChildren(viewer)
    paintLooks()
    paintStage()
  }

  // ── The delivery ──
  const save = (f, text) => el('a', { href: media(slug, `delivery/${f.name}`, job.delivery.at, '&download=1'), download: f.name }, text)
  const zipLink = (part, text) => el('a', { class: 'button', href: `/3d-media/${enc(slug)}/delivery.zip${part ? `?part=${part}` : ''}`, download: '' }, text)
  const group = (title, about, part, body) => el('div', {}, [el('div', { class: 'td-head' }, [el('div', {}, [el('h3', {}, title), el('p', {}, about)]), zipLink(part, `Download ${title.toLowerCase()}`)]), body])
  const film = (f) => el('video', { src: media(slug, `delivery/${f.name}`, job.delivery.at), controls: true, loop: true, muted: true, playsinline: true, preload: 'metadata' })
  function paintDelivery() {
    out.textContent = ''
    if (!job.delivery) return
    const of = (part) => job.delivery.files.filter((f) => f.part === part), at = job.delivery.at
    const images = of('images'), video = of('video'), play = of('interactive'), ending = (x) => video.find((f) => f.name.endsWith(x))
    const row = (f, text, about) => f && el('li', {}, [save(f, text), el('small', {}, `${about} · ${size(f.size)}`)])
    const preview = play.find((f) => !f.folder)
    out.append(el('section', { class: 'td-sec', style: back(job.back) }, [
      el('div', { class: 'td-head' }, [el('h2', {}, job.delivery.old ? 'Delivery (an older version)' : 'Delivery'), zipLink(null, 'Download everything')]),
      el('div', { class: 'td-out' }, [
        play.length ? group('Interactive', 'The live piece for a website, and a short film of someone using it to send in a chat.', 'interactive', el('div', { class: 'td-film' }, [
          preview ? film(preview) : null,
          el('ul', {}, [row(preview, 'Preview film', 'MP4, for WhatsApp or email'), el('li', {}, ['interactive/', el('small', {}, 'The folder to put on the site. The steps are in 3d/README.md.')])]),
        ])) : null,
        video.length ? group('Video', 'One loop, three files.', 'video', el('div', { class: 'td-film' }, [
          ending('.mp4') ? film(ending('.mp4')) : null,
          el('ul', {}, [row(ending('.mp4'), 'MP4', 'On the background colour, plays everywhere'), row(ending('.webm'), 'WebM', 'Transparent, for websites (not Safari)'), row(ending('.mov'), 'MOV', 'Transparent, for video editors')]),
        ])) : null,
        images.length ? group('Images', 'Transparent, except the ones marked “on colour”.', 'images', el('ul', { class: 'td-files' }, images.map((f) => el('li', {}, el('a', { href: media(slug, `delivery/${f.name}`, at, '&download=1'), download: f.name, title: `Download ${f.name}` }, [
          el('span', { class: 'thumb' }, faded(el('img', { src: thumb(slug, `delivery/${f.name}`, at), alt: '', loading: 'lazy' }))),
          el('span', {}, `${f.name.slice(slug.length + 1, -4).replace('-on-color', ', on colour').replace(/-(\d+x)/, ' $1').replace(/(\d)x(\d)/, '$1×$2')} · ${size(f.size)}`),
        ]))))) : null,
      ]),
    ]))
  }

  let last = '', lastLooks = '', lastDelivery = ''
  async function refresh(force = false) {
    const { res, body } = await api(base)
    if (!res.ok) return
    job = body
    const key = JSON.stringify(job) + Math.floor(Date.now() / 60000)
    if (!force && key === last) return
    last = key
    notes.refresh()
    head.innerHTML = `<a class="crumb" href="#/3d">3D</a><h1>${escHtml(slug)}</h1><p>${job.done} of ${job.gates.length} gates · <code>${escHtml(job.path)}</code> · <a href="#/3d/brief/${enc(slug)}">Brief</a></p>`
    track.replaceChildren(gateTrack(job.gates))
    list.replaceChildren(...job.gates.map((g) => el('li', { class: 'gate', id: `g-${g.id}`, 'data-state': g.state }, [
      gateMark(g),
      el('div', { class: 'gname' }, g.name),
      el('span', { class: `st${APPROVAL_LABEL[g.approval] ? ' ask' : ''}` }, (APPROVAL_LABEL[g.approval] ?? STATE_LABEL[g.state]) + (g.updated ? ` · ${ago(g.updated)}` : '')),
      el('div', { class: 'ev' }, el('code', {}, g.evidence)),
      g.note ? el('div', { class: 'gnote' }, g.note) : null,
      g.id === 'motion' && job.motion ? el('details', { class: 'gate-more' }, [el('summary', {}, 'Eight moments of the loop'), el('span', { class: 'review-img' }, el('img', { src: media(slug, 'loop.png', job.motion), alt: 'Eight moments of the loop', loading: 'lazy' }))]) : null,
      g.id === 'delivery' && job.next === 'export' ? el('div', { class: 'gacts' }, [nextButton(), el('span', { class: 'hint' }, 'No agent needed. Takes a minute or two.')]) : null,
    ])))
    // Only what changed is redrawn, so a poll never stops the live piece or a playing film.
    const looks = JSON.stringify([job.looks, job.picked, job.back, job.error, job.outputs, job.next, job.placeholder, job.looksOld])
    if (looks !== lastLooks) { lastLooks = looks; paint() }
    const made = JSON.stringify([job.delivery, job.back])
    if (made !== lastDelivery) { lastDelivery = made; paintDelivery() }
  }
  await refresh(true)
  const timer = setInterval(() => { if (!document.hidden) refresh().catch(() => {}) }, 4000)   // the studio may be restarting
  onLeave(() => clearInterval(timer))
}
