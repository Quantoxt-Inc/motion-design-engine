// Stills to look at while working. Nothing here is a final: export.mjs makes those.
//   node 3d/render.mjs --dir 3d/jobs/<name> --looks   every look from every view → out/looks/<look>-<view>.png + out/looks.png
//   node 3d/render.mjs --dir 3d/jobs/<name> --loop    8 moments of the loop, in the chosen look → out/loop.png
// Sheets are drawn on the job's background colour. One row per look, in job.json order.
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { args, fail, loadJob, open, shot } from './lib/job.mjs'

const { opt, has } = args()
let loaded
try { loaded = loadJob(opt('dir')) } catch (e) { fail(e.message) }
const { dir, job, content } = loaded
if (has('looks') === has('loop')) fail('pass --looks or --loop')
const back = (content.color?.[job.background] ?? job.background ?? '#ffffff').replace('#', '0x')

const list = has('looks')
  ? job.looks.flatMap((l) => job.views.map((v) => ({ look: l.name, view: v.name, phase: 0, file: `${l.name}-${v.name}` })))
  : Array.from({ length: 8 }, (_, i) => ({ look: job.look ?? job.looks[0].name, phase: i / 8, file: `loop-${i}` }))
// Drawn beside the last ones and swapped in at the end, so nobody picks from half a set.
const target = join(dir, 'out', has('looks') ? 'looks' : 'loop'), folder = join(dir, 'out', has('looks') ? '.looks' : '.loop')
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })

const fit = (has('looks') ? 1024 : 512) / Math.max(job.image.w, job.image.h)
const w = Math.round(job.image.w * fit), h = Math.round(job.image.h * fit)
const st = await open(dir)
try {
  let at = null, now = null
  for (const s of list) {
    if (s.look !== now) { await at?.close(); at = await st.page({ w, h, look: s.look }); now = s.look }
    writeFileSync(join(folder, `${s.file}.png`), await shot(at.page, s))
    if (at.errors.length) throw new Error(at.errors[0])
  }
} catch (e) { await st.close(); rmSync(folder, { recursive: true, force: true }); fail(e.message) }
await st.close()

const cols = has('looks') ? job.views.length : 4, rows = list.length / cols
const cell = Math.round(w / 2), cellH = Math.round(h / 2)
const inputs = list.flatMap((s) => ['-i', join(folder, `${s.file}.png`)])
const sheet = join(dir, 'out', has('looks') ? 'looks.png' : 'loop.png')
// Laid on the colour at full size, then scaled: scaling a cut-out first drags black in along its edge.
// gbrp: overlay's default is YUV, which shifts the background colour (lib/color.mjs).
const steps = list.map((_, i) => `[${i ? `t${i - 1}` : 'bg'}][${i}]overlay=${(i % cols) * w}:${Math.floor(i / cols) * h}:format=gbrp[t${i}]`)
execFileSync('ffmpeg', ['-y', '-v', 'error', ...inputs, '-filter_complex',
  `color=${back}:s=${w * cols}x${h * rows}[bg];${steps.join(';')};[t${list.length - 1}]scale=${cell * cols}:${cellH * rows}:flags=area[out]`, '-map', '[out]', '-frames:v', '1', sheet])
rmSync(target, { recursive: true, force: true })
renameSync(folder, target)
console.log(`${list.length} stills → ${target}\nsheet → ${sheet}`)
