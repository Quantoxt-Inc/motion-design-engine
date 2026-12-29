import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { attention, briefs, delivery, deliveryFiles, job, jobSettings, jobs, mediaPath, pickLook, recheckJob, reviseJob, runGuard, scaffold, unpickLook } from './jobs.mjs'
import { createLive, liveFile } from './live.mjs'
import { fingerprint } from '../lib/state.mjs'
import { addNote } from '../../studio/edits.mjs'
import { parse, readBack, serialize, slugFor } from '../../studio/brief.mjs'

const ENGINE = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const template = readFileSync(join(ENGINE, 'brief-template.md'), 'utf8')
const read = (f) => JSON.parse(readFileSync(f, 'utf8'))
function brief(title, ticks = [], answers = {}) {
  let md = template.replace('# Brief: ____', `# Brief: ${title}`)
  for (const t of ticks) { assert.ok(md.includes(`- [ ] ${t}`), t); md = md.replace(`- [ ] ${t}`, `- [x] ${t}`) }
  for (const [label, v] of Object.entries(answers)) { assert.ok(md.includes(`**${label}:** ____`), label); md = md.replace(`**${label}:** ____`, `**${label}:** ${v}`) }
  return md
}
async function setup(t, name = 'cup', ticks = ['Images', 'Video'], answers) {
  const root = mkdtempSync(join(tmpdir(), 'three-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, '3d', 'briefs'), { recursive: true })
  cpSync(join(ENGINE, '_template'), join(root, '3d', '_template'), { recursive: true })
  writeFileSync(join(root, '3d', 'briefs', `${name}.md`), brief(name, ticks, answers))
  const made = await scaffold(root, name), dir = join(root, '3d', 'jobs', name)
  return { root, name, dir, made }
}
const put = (dir, f, text = 'x') => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), text) }
const stills = (dir) => { for (const l of ['chrome', 'clay', 'glass']) for (const v of ['front', 'low']) put(dir, `out/looks/${l}-${v}.png`); put(dir, 'out/looks.png') }
const gate = async (root, name, id) => (await job(root, name)).gates.find((g) => g.id === id)
const pick = async (root, name, look) => pickLook(root, name, look, (await job(root, name)).looks.find((l) => l.name === look).stamp)
const passed = (dir) => put(dir, 'out/check.json', JSON.stringify({ ok: true, failures: [], fingerprint: fingerprint(dir), at: '2026-01-01T00:00:00.000Z' }))

test('the brief sets the outputs, looks, shape, loop length and colours', () => {
  const s = jobSettings(brief('Cup', ['Images', 'Interactive', 'Gold', 'Soft plastic', 'Wide', '6s'], { 'Brand colour (hex)': 'FA0', 'Background colour (hex)': '#112233' }))
  assert.deepEqual(s.job, { outputs: ['images', 'interactive'], looks: [{ name: 'gold', material: 'gold' }, { name: 'plastic', material: 'plastic', color: 'brand' }],
    image: { w: 1920, h: 1080 }, loop: { w: 1920, h: 1080, seconds: 6 } })
  assert.deepEqual(s.color, { brand: '#ffaa00', background: '#112233' })
  // One finish, or a colour that isn't one, changes nothing: the agent decides.
  assert.deepEqual(jobSettings(brief('Cup', ['Images', 'Gold'], { 'Brand colour (hex)': 'kind of teal' })), { outputs: ['images'], job: { outputs: ['images'] }, color: {} })
})

test('starting a job needs a brief and an output, and never overwrites', async (t) => {
  const { root, dir, made } = await setup(t, 'cup', ['Images', '8s'], { 'Brand colour (hex)': '#00ff00' })
  assert.equal(made.status, 201)
  const set = read(join(dir, 'job.json'))
  assert.deepEqual([set.outputs, set.loop.seconds, set.loop.fps, set.looks.length], [['images'], 8, 30, 3])
  assert.equal(read(join(dir, 'content.json')).color.brand, '#00ff00')
  assert.equal((await scaffold(root, 'cup')).status, 409)
  assert.equal((await scaffold(root, 'nope')).status, 404)
  writeFileSync(join(root, '3d', 'briefs', 'empty.md'), brief('empty'))
  assert.equal((await scaffold(root, 'empty')).status, 400)
  assert.ok(!existsSync(join(root, '3d', 'jobs', 'empty')))
  assert.deepEqual((await briefs(root)).map((b) => [b.slug, b.job]).sort(), [['cup', true], ['empty', false]])
})

test('gates: looks wait for the human, then checks and delivery follow the files', async (t) => {
  const { root, dir } = await setup(t)
  assert.equal((await gate(root, 'cup', 'look')).approval, 'missing')
  assert.deepEqual(await attention(root), [])
  stills(dir)
  assert.equal((await gate(root, 'cup', 'look')).approval, 'waiting')
  assert.deepEqual((await attention(root)).map((n) => [n.kind, n.object]), [['look', true]])
  assert.equal((await pick(root, 'cup', 'clay')).status, 200)
  assert.equal(read(join(dir, 'job.json')).look, 'clay')
  assert.equal((await job(root, 'cup')).picked, 'clay')
  assert.deepEqual(await attention(root), [])

  passed(dir)
  assert.ok((await gate(root, 'cup', 'checks')).done)
  put(dir, 'out/delivery/cup-loop.mp4')
  put(dir, 'out/delivery.json', JSON.stringify({ fingerprint: fingerprint(dir) }))
  assert.ok((await gate(root, 'cup', 'delivery')).done)
  writeFileSync(join(dir, 'object.js'), '// edited')
  assert.match((await gate(root, 'cup', 'checks')).note, /changed/)
  assert.ok(!(await gate(root, 'cup', 'delivery')).done)
  assert.ok((await job(root, 'cup')).delivery.old)

  // An agent that swaps the look afterwards sends it back to the human.
  writeFileSync(join(dir, 'job.json'), JSON.stringify({ ...read(join(dir, 'job.json')), look: 'glass' }))
  assert.equal((await gate(root, 'cup', 'look')).approval, 'stale')
  assert.equal((await unpickLook(root, 'cup')).status, 200)
  assert.equal((await gate(root, 'cup', 'look')).approval, 'waiting')
})

test('a look rendered again after you opened it is not approved unseen', async (t) => {
  const { root, dir } = await setup(t)
  stills(dir)
  const seen = (await job(root, 'cup')).looks[0].stamp
  utimesSync(join(dir, 'out/looks/chrome-front.png'), 1, 1)
  assert.equal((await pickLook(root, 'cup', 'chrome', seen)).status, 409)
  assert.equal((await pickLook(root, 'cup', 'wood', seen)).status, 400)
  assert.ok(!existsSync(join(dir, 'docs', 'approvals.json')))
})

test('an images-only job has no motion gate; a broken job.json is reported, not thrown', async (t) => {
  const { root, dir } = await setup(t, 'cup', ['Images'])
  assert.equal(await gate(root, 'cup', 'motion'), undefined)
  writeFileSync(join(dir, 'job.json'), '{ "looks": [')
  const j = await job(root, 'cup')
  assert.match(j.error, /looks/)
  assert.equal((await jobs(root)).length, 1)
  assert.equal(recheckJob(root)('cup').status, 409)
})

test('delivery: sorted by output, zipped by part, and only pictures and films are served', async (t) => {
  const { root, dir } = await setup(t)
  for (const f of ['cup-front-512x512.png', 'cup-front-2048x2048.png', 'cup-loop.webm', 'cup-preview.mp4', 'interactive/object.js', 'interactive/assets/a.svg', '.thumbs/a.webp']) put(dir, `out/delivery/${f}`)
  assert.deepEqual((await delivery(root, 'cup')).map((f) => [f.name, f.part]), [['cup-front-512x512.png', 'images'], ['cup-front-2048x2048.png', 'images'], ['cup-loop.webm', 'video'], ['cup-preview.mp4', 'interactive'], ['interactive', 'interactive']])
  assert.deepEqual((await deliveryFiles(root, 'cup', 'interactive')).map((f) => f.name).sort(), ['cup/cup-preview.mp4', 'cup/interactive/assets/a.svg', 'cup/interactive/object.js'])
  assert.equal((await deliveryFiles(root, 'cup')).length, 6)
  assert.ok(mediaPath(root, 'cup', 'delivery/cup-loop.webm'))
  for (const f of ['delivery/../../job.json', 'delivery/interactive/object.js', 'check.json', 'looks/../../docs/brief.md']) assert.equal(mediaPath(root, 'cup', f), null)
})

test('the button with no agent: looks first, then only the checks that no longer hold, then export', async (t) => {
  const { root, dir } = await setup(t), next = () => recheckJob(root)('cup')
  assert.match(next().line, /render\.mjs .* --looks$/)
  stills(dir)
  await pick(root, 'cup', 'clay')
  assert.match(next().line, /--loop && node 3d\/check\.mjs .* && node 3d\/export\.mjs/)
  passed(dir)
  assert.doesNotMatch(next().line, /check\.mjs/)
  assert.equal(next().before, undefined)
  // Edited since the stills were made: those are drawn again too.
  assert.ok(!(await job(root, 'cup')).looksOld)
  utimesSync(join(dir, 'out/looks.png'), 1, 1)
  assert.ok((await job(root, 'cup')).looksOld)
  assert.match(next().line, /^node 3d\/render\.mjs .* --looks && /)
  put(dir, 'out/delivery/cup-loop.mp4', 'old')
  assert.equal(typeof next().before, 'function')
})

test('a delivered job is backed up before anything reworks it', async (t) => {
  const { root, dir } = await setup(t), guard = runGuard(root)
  assert.equal(guard('cup', []), null)
  stills(dir)
  assert.equal(guard('cup', []).before, undefined)
  put(dir, 'out/delivery/cup-loop.mp4', 'old')
  const g = guard('cup', [])
  g.before()
  assert.equal(readFileSync(join(dir, g.message.match(/out\/backup-[\dT-]+/)[0], 'delivery', 'cup-loop.mp4'), 'utf8'), 'old')
})

test('notes: about the looks before a pick, about a part after it', async (t) => {
  const { root, dir } = await setup(t), info = { kind: 'object', rel: '3d/jobs/cup' }
  assert.equal(reviseJob(root)('cup').status, 400)
  assert.equal(addNote(dir, { where: { plan: true }, text: 'rounder' }, { parts: true }, info).status, 201)
  assert.equal(addNote(dir, { where: { part: 'motion' }, text: 'slower' }, { parts: true }, info).status, 201)
  assert.equal(addNote(dir, { where: { part: 'toString' }, text: 'no' }, { parts: true }, info).status, 400)
  assert.equal(addNote(dir, { where: { part: 'motion' }, text: 'no' }, { panels: 3 }, info).status, 400)
  assert.equal(reviseJob(root)('cup').prompt, 'follow 3d/jobs/cup/docs/revisions.md')
  const md = readFileSync(join(dir, 'docs', 'revisions.md'), 'utf8')
  assert.match(md, /rounder[\s\S]*--looks[\s\S]*slower[\s\S]*check\.mjs/)
  assert.doesNotMatch(md, /pge|panel/)
})

test('a pasted client message keeps its lines through save and reopen', () => {
  const model = parse(template), line = model.lines.findIndex((l) => l.includes("client's own words"))
  const said = 'hi, i want a coin\n\n- it should spin\n- gold please'
  const md = serialize(model, { checks: {}, inputs: { [model.head.title.line]: ['Gold coin'], [line]: [said] } })
  assert.equal(md.split('\n').length, model.lines.length)
  const { state, missed } = readBack(model, md)
  assert.equal(missed, 0)
  assert.equal(state.inputs[line][0], said.replace('\n\n', '\n'))
  assert.equal(slugFor(model, state), 'gold-coin')
})

test('live preview: serves the job page and its files, nothing private, only to its own address', async (t) => {
  const { root, dir } = await setup(t)
  for (const ok of ['/3d/lib/page.html', '/3d/lib/stage.js', '/3d/node_modules/three/build/three.module.js', '/object.js', '/parts.js', '/job.json', '/content.json', '/assets/logo.svg']) assert.ok(liveFile(root, dir, ok), ok)
  for (const no of ['/docs/brief.md', '/docs/x.js', '/out/check.json', '/assets/refs/a.png', '/assets/../docs/brief.md', '/studio.mjs/../../x.js', '/3d/studio/jobs.mjs', '/3d/lib/job.mjs', '/package.json', '/.env']) assert.equal(liveFile(root, dir, no), null, no)
  const live = createLive({ root, studio: ['http://127.0.0.1:4321'] }), url = await live(dir)
  assert.equal(await live(dir), url)
  const got = await fetch(new URL('/job.json', url))
  assert.equal(got.status, 200)
  assert.equal(got.headers.get('access-control-allow-origin'), null)
  assert.match(got.headers.get('content-security-policy'), /frame-ancestors http:\/\/127\.0\.0\.1:4321/)
  assert.equal((await fetch(new URL('/job.json', url.replace('127.0.0.1', 'localhost')))).status, 421)
  assert.equal((await fetch(new URL('/docs/brief.md', url))).status, 404)
  assert.equal(await live(join(root, 'none')), null)
})
