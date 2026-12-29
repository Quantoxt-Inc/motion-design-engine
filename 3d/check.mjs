// Machine checks for a 3D job. Writes out/check.json; export.mjs refuses to run until it passes on the current files.
//   node 3d/check.mjs --dir 3d/jobs/<name>
// Every job: loads clean, same pixels on a repeat, inside its triangle and draw-call budget, not empty, not cut off in any view.
// Video: the loop closes and really moves. Interactive: reacts to a tap or drag, fits a phone, honours reduced motion, light to load.
// Exit 0 = passed, 1 = failures, 2 = could not run.
import { args, fail, loadJob, open, writeChecks } from './lib/job.mjs'
import { checkLive, checkLoop, checkObject } from './lib/checks.mjs'
import { measure } from './lib/measure.mjs'
import { bundle } from './lib/bundle.mjs'

const { opt } = args()
let loaded
try { loaded = loadJob(opt('dir')) } catch (e) { fail(e.message) }
const { dir, job } = loaded
if (!job.look) fail('job.json has no "look" yet: the human picks one first (see approve.mjs)')
const wants = (o) => job.outputs.includes(o)
const define = `window.measure = ${measure}`

const st = await open(dir)
const facts = {}

async function exact() {
  const fit = 480 / Math.max(job.image.w, job.image.h)
  const { page, errors, close } = await st.page({ w: Math.round(job.image.w * fit), h: Math.round(job.image.h * fit), look: job.look })
  await page.evaluate(define)
  // keep: remember these pixels. against: how much differs from the ones remembered under that name.
  const look = (frame, { keep, against } = {}) => page.evaluate(([frame, keep, against]) => {
    window.stage.paint(frame)
    const { px, ...m } = window.measure({ canvas: window.stage.canvas, before: against })
    if (keep) (window.kept ??= {})[keep] = px
    return m
  }, [frame, keep, against])

  const phases = wants('video') || wants('interactive') ? [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875] : [0]
  const frames = []
  for (const v of job.views) for (const phase of v === job.views[0] ? phases : [0]) {
    frames.push({ where: `view "${v.name}" at ${phase * 100}% of the loop`, ...await look({ phase, view: v.name }) })
  }
  const stats = await page.evaluate(() => window.stage.stats())
  await look({ phase: 0.37 }, { keep: 'a' })
  await look({ phase: 0.81 })
  const again = await look({ phase: 0.37 }, { against: 'a' })
  Object.assign(facts, stats)
  const failures = checkObject({ frames, ...stats, repeat: again.changed === 0, errors }, job.budget)

  if (wants('video')) {
    await look({ phase: 0 }, { keep: 'start' })
    // paint() wraps 1 back to 0, so step just short of the end and ask that it is no bigger a jump than the first step.
    const step = 1 / (job.loop.seconds * job.loop.fps)
    const first = (await look({ phase: step }, { against: 'start' })).changed
    const last = (await look({ phase: 1 - step }, { against: 'start' })).changed
    let moves = 0
    for (const phase of phases.slice(1)) moves = Math.max(moves, (await look({ phase }, { against: 'start' })).changed)
    failures.push(...checkLoop({ seam: last > first * 3 + 0.01 ? last : 0, moves }))
  }
  await close()
  return failures
}

async function interactive() {
    const { kilobytes } = await bundle(loaded)
    facts.kilobytes = Math.round(kilobytes)
    const seen = { frames: [], errors: [], interactive: [], reacts: [], kilobytes }
    const screen = async ([where, w, h]) => {
      const live = await st.page({ w, h })
      await live.page.evaluate(define)
      const got = await live.page.evaluate(() => {
        const { stage } = window.live
        const m = () => { const { px, ...r } = window.measure({ canvas: stage.canvas, before: 'rest' }); return { px, r } }
        const run = (act) => {
          act?.()
          for (let i = 0; i < 12; i++) { if (act) stage.drag.dx += 0.02; stage.step(1 / 30) }
        }
        run()
        window.kept = { rest: m().px }
        // How much the idle loop alone changes in the same time. The visitor's act has to beat that.
        const own = (() => { run(); return m().r.changed })()
        window.kept = { rest: m().px }
        run(() => stage.tap())
        const { r } = m()
        return { interactive: stage.interactive, reacts: r.changed > Math.max(own * 1.1, 0.005), edge: r.edge }
      })
      seen.interactive.push(got.interactive)
      seen.reacts.push(got.reacts)
      seen.frames.push({ where, edge: got.edge })
      seen.errors.push(...live.errors)
      await live.close()
    }
    const calm = async () => {
    const quiet = await st.page({ w: 195, h: 422, reduced: true })
    await quiet.page.evaluate(define)
    seen.calm = await quiet.page.evaluate(() => {
        const { stage } = window.live
      for (let i = 0; i < 30; i++) stage.step(1 / 30)
      window.kept = { rest: window.measure({ canvas: stage.canvas }).px }
      for (let i = 0; i < 30; i++) stage.step(1 / 30)
      return window.measure({ canvas: stage.canvas, before: 'rest' }).changed < 0.001
    })
    await quiet.close()
    }
    // Half-size screens: framing depends only on the proportions, and they draw four times faster.
    await Promise.all([screen(['phone', 195, 422]), screen(['laptop', 640, 400]), calm()])
    return checkLive({ ...seen, interactive: seen.interactive.every(Boolean), reacts: seen.reacts.every(Boolean) }, job.budget)
}

let failures
try {
  failures = (await Promise.all([exact(), wants('interactive') ? interactive() : []])).flat()
} catch (e) {
  failures = [{ kind: 'page-error', msg: e.message }]
} finally { await st.close() }

const ok = !failures.length
writeChecks(dir, { ok, facts, failures })
console.log(`${loaded.name}: ${ok ? 'passed' : `${failures.length} failure(s)`}  ${JSON.stringify(facts)}`)
for (const f of failures) console.log(`  [${f.kind}] ${f.msg}`)
process.exit(ok ? 0 : 1)
