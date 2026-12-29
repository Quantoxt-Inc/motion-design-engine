// Shared by the 3D tools: load a job, open it headless, and the two gates (checks passed, look approved).
import { chromium } from 'playwright'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { serve } from '../../lib/serve.mjs'

export const ENGINE = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const ROOT = resolve(ENGINE, '..')
export const OUTPUTS = ['images', 'video', 'interactive']

export function args(argv = process.argv.slice(2)) {
  const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d }
  return { opt, has: (k) => argv.includes(`--${k}`) }
}

export function fail(message, code = 2) { console.error(message); process.exit(code) }

/** Fills in defaults and refuses a job.json that can't work. Pure. */
export function readJob(raw) {
  const job = {
    outputs: ['images'], shadow: true, budget: {}, ...raw,
    views: raw.views ?? [{ name: 'front', turn: -30, tilt: 16 }],
    image: { w: 1, h: 1, sizes: [2048, 1024, 512], ...raw.image },
    loop: { seconds: 4, fps: 30, w: 1080, h: 1080, ...raw.loop },
  }
  const names = (list) => list.map((x) => x.name)
  const plain = /^[a-z0-9-]+$/
  if (!job.looks?.length) throw new Error('job.json needs "looks": [{ "name", "material", "color" }]')
  if (!job.outputs.length || job.outputs.some((o) => !OUTPUTS.includes(o))) throw new Error(`job.json "outputs" can hold ${OUTPUTS.join(', ')}`)
  for (const n of [...names(job.looks), ...names(job.views)]) if (!plain.test(n ?? '')) throw new Error(`job.json: "${n}" is not a usable name (a-z, 0-9 and -)`)
  if (job.look && !names(job.looks).includes(job.look)) throw new Error(`job.json "look" is "${job.look}", but looks has ${names(job.looks).join(', ')}`)
  if (job.loop.w % 2 || job.loop.h % 2) throw new Error('job.json "loop" w and h must be even numbers')
  if (!Number.isInteger(job.loop.seconds * job.loop.fps)) throw new Error('job.json "loop": seconds × fps must be a whole number of frames')
  return job
}

/** --dir 3d/jobs/<name>, or just <name>. */
export function loadJob(given) {
  if (!given) throw new Error('pass --dir 3d/jobs/<name>')
  let dir = resolve(given)
  if (!existsSync(join(dir, 'job.json')) && /^[a-z0-9-]+$/.test(given)) dir = join(ENGINE, 'jobs', given)
  if (!existsSync(join(dir, 'job.json'))) throw new Error(`${dir}/job.json not found`)
  const job = readJob(JSON.parse(readFileSync(join(dir, 'job.json'), 'utf8')))
  const content = JSON.parse(readFileSync(join(dir, 'content.json'), 'utf8'))
  return { dir, name: basename(dir), job, content }
}

export async function open(dir) {
  const server = await serve(dir, [ROOT])
  const browsers = []
  let queue = Promise.resolve()
  // Building the reflections takes every core, so pages load one at a time.
  const inTurn = (load) => { const mine = queue.then(load); queue = mine.catch(() => {}); return mine }
  return {
    url: server.url,
    /** A page on the job. With `look` it is the exact-frame stage, without it the live one (`sharp`: with full reflections). */
    page: ({ w, h, look, reduced = false, sharp = false }) => inTurn(async () => {
      // A browser each: pages in one browser share a single graphics process, so they would only queue.
      const browser = await chromium.launch()
      browsers.push(browser)
      const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference' })
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
      await page.goto(`${server.url}3d/lib/page.html${look ? `?render&look=${look}` : `?paused${sharp ? '&sharp' : ''}`}`)
      try {
        await page.waitForFunction(() => window.ready, null, { timeout: 60000, polling: 100 })
        await page.evaluate(async () => { await window.ready })
      } catch (e) { throw new Error(`the object did not load: ${errors[0] ?? e.message}`) }
      if (look) await page.evaluate(([w, h]) => window.stage.resize(w, h), [w, h])
      return { page, errors, close: () => browser.close() }
    }),
    async close() { await Promise.all(browsers.map((b) => b.close())); server.close() },
  }
}

/** Paints one exact frame and returns it as a PNG with a transparent background. */
export async function shot(page, frame) {
  const data = await page.evaluate((f) => { window.stage.paint(f); return window.stage.canvas.toDataURL('image/png') }, frame)
  return Buffer.from(data.slice(data.indexOf(',') + 1), 'base64')
}

// Everything that can change a pixel: the object, its settings, its words and colours, its assets.
function files(dir, at = '') {
  return readdirSync(join(dir, at), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap((e) => (e.isDirectory() ? files(dir, join(at, e.name)) : [join(at, e.name)]))
}
export function fingerprint(dir) {
  const h = createHash('sha256')
  for (const f of files(dir)) {
    if (/^(out|docs|assets\/refs)\//.test(f)) continue
    h.update(f).update('\0').update(readFileSync(join(dir, f)))
  }
  return h.digest('hex').slice(0, 16)
}

export function writeChecks(dir, result) {
  mkdirSync(join(dir, 'out'), { recursive: true })
  writeFileSync(join(dir, 'out', 'check.json'), `${JSON.stringify({ ...result, fingerprint: fingerprint(dir), at: new Date().toISOString() }, null, 2)}\n`)
}

const json = (file) => { try { return JSON.parse(readFileSync(file, 'utf8')) } catch { return null } }

/** What still blocks the export: a list of sentences, empty when it may run. */
export function blockers(dir, job) {
  const out = []
  const approved = json(join(dir, 'docs', 'approvals.json'))?.look
  if (!approved) out.push('No look is approved yet. Render the looks, let the human pick, then run approve.mjs.')
  else if (approved.name !== job.look) out.push(`The approved look is "${approved.name}" but job.json "look" is "${job.look}".`)
  const checks = json(join(dir, 'out', 'check.json'))
  if (!checks) out.push('The checks have not run. Run check.mjs.')
  else if (checks.fingerprint !== fingerprint(dir)) out.push('The checks are old: the job changed since they ran. Run check.mjs again.')
  else if (!checks.ok) out.push('The checks failed. Fix what out/check.json lists.')
  return out
}
