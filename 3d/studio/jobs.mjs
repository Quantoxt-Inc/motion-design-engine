// 3D jobs, server side: briefs in 3d/briefs/, jobs in 3d/jobs/<slug>/ scaffolded from 3d/_template/, gate status read from
// the files the tools write, and the human's pick of a look. Mirrors pge/studio/jobs.mjs.
import { cp, readFile, writeFile, readdir, stat, mkdir } from 'node:fs/promises'
import { existsSync, readdirSync, mkdirSync, cpSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { slashed } from '../../lib/system.mjs'
import { parse, readBack, briefTitle } from '../../studio/brief.mjs'
import { createRefs } from '../../studio/refs.mjs'
import { openNotes, writeNotesMd } from '../../studio/edits.mjs'
import { approveLook, blockers, fingerprint, json, readJob } from '../lib/state.mjs'

export const BRIEFS = '3d/briefs', JOBS = '3d/jobs'
const jobDir = (root, slug) => join(root, JOBS, slug)
const mtime = async (p) => { try { return (await stat(p)).mtime.toISOString() } catch { return null } }
const read = async (p) => { try { return await readFile(p, 'utf8') } catch { return null } }
const folders = async (d) => { try { return (await readdir(d, { withFileTypes: true })).filter((x) => x.isDirectory()).map((x) => x.name) } catch { return [] } }

// The stills no longer show the object as it is. A pick only edits job.json, so that file doesn't count.
const time = (dir, f) => { try { return statSync(join(dir, f)).mtimeMs } catch { return 0 } }
const looksOld = (dir) => existsSync(join(dir, 'out', 'looks.png')) && Math.max(time(dir, 'object.js'), time(dir, 'content.json')) > time(dir, 'out/looks.png')

/** job.json as the tools read it, or why it can't be read (an agent may be halfway through writing it). */
function settings(dir) {
  try { return { job: readJob(json(join(dir, 'job.json')) ?? {}) } } catch (e) { return { error: e.message } }
}

export async function briefs(root) {
  let names = []
  try { names = (await readdir(join(root, BRIEFS))).filter((f) => f.endsWith('.md')) } catch {}
  const list = await Promise.all(names.map(async (f) => {
    const slug = f.slice(0, -3), file = join(root, BRIEFS, f)
    return { slug, title: briefTitle(await readFile(file, 'utf8')), modified: (await stat(file)).mtime, job: existsSync(jobDir(root, slug)) }
  }))
  return list.sort((a, b) => b.modified - a.modified)
}

/** Every job, newest activity first, with the still that stands for it. */
export async function jobs(root) {
  const list = await Promise.all((await folders(join(root, JOBS))).map(async (slug) => {
    const j = await job(root, slug)
    const look = j.looks.find((l) => l.name === j.picked && l.ready) ?? j.looks.find((l) => l.ready)
    return { slug, title: briefTitle((await read(join(jobDir(root, slug), 'docs', 'brief.md'))) ?? '') || slug,
      current: j.gates.find((g) => g.state === 'current')?.name ?? null, asks: j.gates.some((g) => ['waiting', 'stale'].includes(g.approval)),
      cover: look?.stills[0].file ?? null, back: j.back, delivered: !!j.delivery, updated: j.updated }
  }))
  return list.sort((a, b) => String(b.updated).localeCompare(String(a.updated)))
}

/** One job: its gates, its looks, what was picked and what was delivered. */
export async function job(root, slug) {
  const dir = jobDir(root, slug)
  if (!existsSync(dir)) return null
  const docs = (f) => join(dir, 'docs', f), out = (f) => join(dir, 'out', f)
  const { job: set, error } = settings(dir)
  const content = json(join(dir, 'content.json')) ?? {}
  const picked = json(docs('approvals.json'))?.look ?? null
  // The sheet is written last, so it says the stills are all there.
  const sheet = await mtime(out('looks.png'))
  const looks = await Promise.all((set?.looks ?? []).map(async (l) => {
    const stills = await Promise.all(set.views.map(async (v) => {
      const file = `looks/${l.name}-${v.name}.png`
      return { view: v.name, file, at: await mtime(out(file)) }
    }))
    return { name: l.name, material: l.material ?? null, ready: !!sheet && stills.every((s) => s.at), stamp: stills.map((s) => s.at).join(' '), stills }
  }))
  const ready = looks.some((l) => l.ready), agreed = !!set && !!picked && set.look === picked.name
  const moves = !!set && (set.outputs.includes('video') || set.outputs.includes('interactive'))
  const now = fingerprint(dir), checks = json(out('check.json')), made = json(out('delivery.json'))
  const files = await delivery(root, slug)
  const log = await read(docs('review_log.md')), rounds = (log?.match(/^##+\s*Round\b/gim) ?? []).length
  const stale = checks && checks.fingerprint !== now
  const list = [
    { id: 'brief', name: 'Brief', done: existsSync(docs('brief.md')), evidence: 'docs/brief.md', updated: await mtime(docs('brief.md')) },
    { id: 'look', name: 'Looks (you pick one)', done: agreed, evidence: 'out/looks/', updated: agreed ? picked.at : sheet,
      approval: agreed ? 'approved' : !ready ? 'missing' : picked ? 'stale' : 'waiting',
      note: agreed ? `You picked ${picked.name}.` : picked && ready ? `You picked ${picked.name}, but the job now says ${set?.look ?? 'nothing'}. Pick again.` : null },
    moves && { id: 'motion', name: 'Motion', done: agreed && existsSync(out('loop.png')), evidence: 'out/loop.png', updated: await mtime(out('loop.png')) },
    { id: 'checks', name: 'Machine checks', done: !!checks?.ok && !stale, evidence: 'out/check.json', updated: checks?.at ?? null,
      note: stale ? 'The job changed since the checks ran.' : checks && !checks.ok ? `Failed: ${checks.failures.join(' ')}` : null },
    { id: 'critique', name: 'Critique', done: rounds > 0, evidence: `docs/review_log.md (${rounds} round${rounds === 1 ? '' : 's'})`, updated: await mtime(docs('review_log.md')) },
    { id: 'delivery', name: 'Delivery', done: files.length > 0 && made?.fingerprint === now, evidence: 'out/delivery/', updated: made?.at ?? null,
      note: files.length && made?.fingerprint !== now ? 'The job changed after this was exported. The files below are the older version.' : null },
  ].filter(Boolean)
  let current = false
  for (const g of list) { g.state = g.done ? 'done' : current ? 'todo' : 'current'; if (!g.done) current = true }
  return { slug, path: `${JOBS}/${slug}/`, gates: list, done: list.filter((g) => g.done).length, updated: list.map((g) => g.updated).filter(Boolean).sort().at(-1) ?? null,
    // Still the scaffold's block: nothing has been built yet.
    placeholder: await read(join(dir, 'object.js')) === await read(join(root, '3d', '_template', 'object.js')),
    error: error ?? null, outputs: set?.outputs ?? [], shape: set ? { w: set.image.w, h: set.image.h } : { w: 1, h: 1 }, back: content.color?.[set?.background] ?? set?.background ?? null,
    looks, looksOld: looksOld(dir), picked: agreed ? picked.name : null, motion: existsSync(out('loop.png')) ? await mtime(out('loop.png')) : null,
    delivery: files.length ? { old: made?.fingerprint !== now, at: made?.at ?? null, files } : null,
    // What the button with no agent does next (recheckJob).
    next: agreed ? 'export' : 'looks' }
}

/** What export.mjs left in out/delivery/, sorted into the outputs it belongs to. The interactive folder counts as one item. */
export async function delivery(root, slug) {
  const dir = join(jobDir(root, slug), 'out', 'delivery')
  let entries = []
  try { entries = await readdir(dir, { withFileTypes: true }) } catch { return [] }
  const part = (n) => (n.endsWith('-preview.mp4') ? 'interactive' : n.endsWith('.png') ? 'images' : 'video')
  const list = []
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))) {
    if (e.isDirectory()) { if (e.name === 'interactive') list.push({ name: e.name, part: 'interactive', folder: true }) } else list.push({ name: e.name, part: part(e.name), size: (await stat(join(dir, e.name))).size })
  }
  return list
}

/** Files to zip, all of them or one part. → [{ name (inside the zip), file }] */
export async function deliveryFiles(root, slug, part = null) {
  const dir = join(jobDir(root, slug), 'out', 'delivery'), list = []
  for (const f of await delivery(root, slug)) {
    if (part && f.part !== part) continue
    if (!f.folder) { list.push({ name: `${slug}/${f.name}`, file: join(dir, f.name) }); continue }
    for (const e of await readdir(join(dir, f.name), { recursive: true, withFileTypes: true }))
      if (e.isFile()) { const file = join(e.parentPath, e.name); list.push({ name: `${slug}/${slashed(file.slice(dir.length + 1))}`, file }) }
  }
  return list
}

/** A picture or film under out/ the browser may load. */
export function mediaPath(root, slug, rel) {
  if (typeof rel !== 'string' || !/^(loop\.png|looks\/[a-z0-9-]+\.png|delivery\/[a-z0-9-]+\.(png|mp4|mov|webm))$/.test(rel)) return null
  const file = join(jobDir(root, slug), 'out', rel)
  return existsSync(file) ? file : null
}

// ── Starting a job ──
const FINISHES = { chrome: 'chrome', gold: 'gold', 'satin metal': 'satin', clay: 'clay', 'soft plastic': 'plastic', glass: 'glass' }
const hex = (s) => { const m = String(s ?? '').trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i); return m ? `#${(m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]).toLowerCase()}` : null }

/** Brief → what goes into job.json and content.json. */
export function jobSettings(md) {
  let model, state
  try { model = parse(md); ({ state } = readBack(model, md)) } catch { return { outputs: [], job: {}, color: {} } }
  // The filled brief has no blanks left, so the answers are read off its lines.
  const answer = (label) => md.match(new RegExp(`^\\*\\*${label}[^*]*\\*\\*[ \\t]*(.*)$`, 'mi'))?.[1].replace(/^_+$/, '').trim() ?? ''
  const blocks = model.sections.flatMap((s) => s.blocks)
  const ticked = (label) => (blocks.find((b) => b.type === 'choice' && b.label?.toLowerCase().startsWith(label))?.options ?? [])
    .filter((o) => state.checks?.[o.line]).map((o) => o.parts.map((p) => p.text ?? '').join('').toLowerCase())
  const outputs = ticked('outputs').map((t) => t.match(/^(images|video|interactive)\b/)?.[1]).filter(Boolean)
  const job = {}, color = {}
  if (outputs.length) job.outputs = outputs
  const finishes = ticked('finish').map((t) => FINISHES[t]).filter(Boolean)
  // One look per ticked finish. With a single one, the three looks are the agent's to design.
  if (finishes.length > 1) job.looks = finishes.map((f) => ({ name: f, material: f, ...(['clay', 'plastic'].includes(f) ? { color: 'brand' } : {}) }))
  const size = ticked('shape')[0]?.match(/(\d{3,4})\s*[×x]\s*(\d{3,4})/)
  if (size) { const w = Number(size[1]), h = Number(size[2]); job.image = { w, h }; job.loop = { w, h } }
  const seconds = ticked('length')[0]?.match(/^(\d+)s/)
  if (seconds) job.loop = { ...job.loop, seconds: Number(seconds[1]) }
  const brand = hex(answer('Brand colour')), background = hex(answer('Background colour'))
  if (brand) color.brand = brand
  if (background) color.background = background
  return { outputs, job, color }
}

/** Copies 3d/_template to 3d/jobs/<slug>, with the brief, its references and its settings. */
export async function scaffold(root, slug) {
  const brief = join(root, BRIEFS, `${slug}.md`), dest = jobDir(root, slug)
  if (!existsSync(brief)) return { status: 404, error: `${BRIEFS}/${slug}.md doesn't exist. Save the brief first.` }
  if (existsSync(dest)) return { status: 409, error: `${JOBS}/${slug}/ already exists.`, exists: true }
  const md = await readFile(brief, 'utf8'), set = jobSettings(md)
  if (!set.outputs.length) return { status: 400, error: 'Tick what you need in the brief first: images, video or interactive.' }
  await mkdir(join(root, JOBS), { recursive: true })
  await cp(join(root, '3d', '_template'), dest, { recursive: true })
  await writeFile(join(dest, 'docs', 'brief.md'), md)
  await refs.copyInto(root, slug, dest)
  const change = async (name, fn) => { const f = join(dest, name), o = JSON.parse(await readFile(f, 'utf8')); fn(o); await writeFile(f, `${JSON.stringify(o, null, 2)}\n`) }
  await change('job.json', (j) => Object.assign(j, set.job, { image: { ...j.image, ...set.job.image }, loop: { ...j.loop, ...set.job.loop } }))
  await change('content.json', (c) => { Object.assign(c.color, set.color) })
  return { status: 201, path: `${JOBS}/${slug}/` }
}

export const refs = createRefs({ briefs: BRIEFS, targets: async (root, slug) => (existsSync(jobDir(root, slug)) ? [jobDir(root, slug)] : []) })

// ── The pick ──
/** stamp: the stills the human was looking at, so new ones can't be approved unseen. */
export async function pickLook(root, slug, look, stamp) {
  const j = await job(root, slug)
  if (!j) return { status: 404, error: `${JOBS}/${slug}/ doesn't exist.` }
  const l = j.looks.find((x) => x.name === look)
  if (!l?.ready) return { status: 400, error: 'That look isn’t rendered yet.' }
  if (l.stamp !== stamp) return { status: 409, error: 'This look was rendered again since you opened it. Look at the new one, then pick.' }
  const why = approveLook(jobDir(root, slug), look)
  return why ? { status: 400, error: why } : { status: 200 }
}
export async function unpickLook(root, slug) {
  const file = join(jobDir(root, slug), 'docs', 'approvals.json')
  const { look, ...rest } = json(file) ?? {}
  if (!look) return { status: 404, error: 'No look is picked.' }
  await writeFile(file, `${JSON.stringify(rest, null, 2)}\n`)
  return { status: 200 }
}

/** Home's "Needs you": looks waiting for a pick, an agent that failed or was cut off. */
export async function attention(root, history = () => []) {
  const items = []
  for (const slug of await folders(join(root, JOBS))) {
    const g = (await job(root, slug)).gates.find((x) => x.id === 'look')
    if (g.approval === 'waiting' || g.approval === 'stale')
      items.push({ slug, object: true, kind: 'look', key: `look:${slug}:${g.approval}:${g.updated}`, text: g.approval === 'stale' ? '3D job: the picked look changed. Pick again.' : '3D looks are ready. Pick one.' })
    const last = history(slug)[0]
    if (last && (last.state === 'interrupted' || (last.state === 'exited' && last.exitCode !== 0 && last.exitCode !== 129)))
      items.push({ slug, object: true, kind: 'object-agent', key: `object-agent:${slug}:${last.id}`,
        text: last.state === 'interrupted' ? 'The 3D agent was cut off when the studio stopped.' : `The last run on this 3D job failed (code ${last.exitCode}).` })
  }
  return items
}

// ── Running something on a job that already has work (studio/terminal.mjs) ──
// A delivery that is about to be replaced is copied to out/backup-<time>/ first, with the files that made it.
function backup(dir) {
  const name = `out/backup-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`
  return { name, run: () => {
    const to = join(dir, name)
    mkdirSync(to, { recursive: true })
    for (const f of ['out/delivery', 'docs', 'object.js', 'job.json', 'content.json']) if (existsSync(join(dir, f))) cpSync(join(dir, f), join(to, f.replace('out/', '')), { recursive: true })
  } }
}
const delivered = (dir) => { try { return readdirSync(join(dir, 'out', 'delivery')).length > 0 } catch { return false } }

export function runGuard(root) {
  return (slug, history) => {
    const dir = jobDir(root, slug)
    if (delivered(dir)) {
      const b = backup(dir)
      return {
        message: `This job is delivered. A new agent reworks it and can replace the files. They are copied to ${JOBS}/${slug}/${b.name}/ first. Run a new agent anyway?`,
        note: `This job was delivered before. That version is backed up in ${b.name}/ (read it, never write to it). Read docs/ first, then rework the job under the current 3d/AGENTS.md rules.`,
        before: b.run,
      }
    }
    if (!history.length && !existsSync(join(dir, 'out', 'looks.png'))) return null
    return {
      message: 'An agent has already worked on this job. A new agent starts from the brief again, on top of that work. To continue where it stopped, use Resume instead. Run a new agent anyway?',
      note: 'This job already has work in it: read docs/ and out/ first and continue from the first unfinished step. Don’t redo finished ones.',
    }
  }
}

export function reviseJob(root) {
  return (slug) => {
    const dir = jobDir(root, slug)
    if (!openNotes(dir).length) return { status: 400, error: 'There are no open notes to send.' }
    writeNotesMd(dir, { kind: 'object', rel: `${JOBS}/${slug}` })
    const b = delivered(dir) ? backup(dir) : null
    return { target: 'docs/revisions.md', prompt: `follow ${JOBS}/${slug}/docs/revisions.md`, before: b?.run,
      note: b ? `The delivered version is backed up in ${b.name}/ (read it, never write to it).` : undefined }
  }
}

/** The next step with no agent: render the looks, or once one is picked, check and export. */
export function recheckJob(root) {
  return (slug) => {
    const dir = jobDir(root, slug), { job: set, error } = settings(dir), at = `--dir ${JOBS}/${slug}`
    if (error) return { status: 409, error: `job.json has a problem: ${error}` }
    if (json(join(dir, 'docs', 'approvals.json'))?.look?.name !== set.look || !set.look) return { line: `node 3d/render.mjs ${at} --looks` }
    const old = delivered(dir) && json(join(dir, 'out', 'delivery.json'))?.fingerprint !== fingerprint(dir)
    const looks = looksOld(dir) ? `node 3d/render.mjs ${at} --looks && ` : ''
    const loop = set.outputs.some((o) => o !== 'images') ? `node 3d/render.mjs ${at} --loop && ` : ''
    // Checks that still hold are not run twice.
    const check = blockers(dir, set).length ? `node 3d/check.mjs ${at} && ` : ''
    return { line: `${looks}${loop}${check}node 3d/export.mjs ${at}`, before: old ? backup(dir).run : undefined }
  }
}
