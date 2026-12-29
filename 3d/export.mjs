// The delivery folder: everything the client gets → out/delivery/. Refused until a look is approved and the checks pass.
//   node 3d/export.mjs --dir 3d/jobs/<name>
// images       <job>-<view>-<W>x<H>.png (transparent), one per size, and one on the background colour if job.json has one
// video        <job>-loop.webm (transparent, for sites), .mov (transparent ProRes 4444, for editors), .mp4 (on the background, for chat)
// interactive  interactive/ (object.js, assets, poster, a demo page) and <job>-preview.mp4: a short film of it being used
import { cpSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, statSync, writeFileSync, readdirSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { join } from 'node:path'
import { args, blockers, fail, fingerprint, loadJob, open, shot } from './lib/job.mjs'
import { bundle } from './lib/bundle.mjs'

const { opt } = args()
let loaded
try { loaded = loadJob(opt('dir')) } catch (e) { fail(e.message) }
const { dir, name, job, content } = loaded
const stop = blockers(dir, job)
if (stop.length) fail(`Export refused.\n${stop.map((s) => `- ${s}`).join('\n')}`, 1)

const color = content.color?.[job.background] ?? job.background
const back = (color ?? '#ffffff').replace('#', '0x')
// Say which colour standard the file uses, or players guess and shift the brand colour.
const BT709 = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
// Video formats store colour at half size, so an edge would mix with the black behind transparent pixels. This spreads
// the object's own colour outward under the cut-out, and leaves the transparency as it was.
const CUTOUT = ['-filter_complex', '[0]format=gbrap,split=3[a][b][c];[b]premultiply=inplace=1,gblur=sigma=4,unpremultiply=inplace=1,format=gbrp[under];[under][a]overlay=format=gbrp[rgb];[c]alphaextract[alpha];[rgb][alpha]alphamerge,scale=out_color_matrix=bt709:out_range=tv', ...BT709]
const run = promisify(execFile)
const ffmpeg = (...a) => run('ffmpeg', ['-y', '-v', 'error', ...a])
// Built beside the last delivery and swapped in at the end, so a failed run never leaves half a folder.
mkdirSync(join(dir, 'out'), { recursive: true })
const work = mkdtempSync(join(dir, 'out', '.work-'))
const done = join(work, 'delivery')
mkdirSync(done)
const { w, h, fps, seconds } = job.loop

async function film(folder, frames, paint) {
  mkdirSync(folder)
  for (let i = 0; i < frames; i++) writeFileSync(join(folder, `${String(i).padStart(5, '0')}.png`), await paint(i))
  return ['-framerate', String(fps), '-i', join(folder, '%05d.png')]
}
const onColor = (input, out) => ffmpeg(...input, '-filter_complex', `color=${back}:s=${w}x${h}:r=${fps}[b];[b][0]overlay=shortest=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p`, ...BT709,
  '-c:v', 'libx264', '-crf', '16', '-preset', 'slow', '-movflags', '+faststart', out)

const started = Date.now(), print = fingerprint(dir)
const st = await open(dir)

// Loading an object is the slow part, so everything that needs exact frames shares this page.
let exact
async function at(W, H) {
  exact ??= await st.page({ w: W, h: H, look: job.look })
  await exact.page.evaluate(([W, H]) => window.stage.resize(W, H), [W, H])
  return exact.page
}

async function images() {
  for (const size of job.image.sizes) {
    const k = size / Math.max(job.image.w, job.image.h), W = Math.round(job.image.w * k), H = Math.round(job.image.h * k)
    const page = await at(W, H)
    for (const v of job.views) {
      const file = join(done, `${name}-${v.name}-${W}x${H}.png`)
      writeFileSync(file, await shot(page, { view: v.name }))
      if (color && size === Math.max(...job.image.sizes)) {
        await ffmpeg('-i', file, '-filter_complex', `color=${back}:s=${W}x${H}[b];[b][0]overlay`, '-frames:v', '1', file.replace('.png', '-on-color.png'))
      }
    }
  }
}

async function video() {
  const page = await at(w, h), frames = seconds * fps
  const input = await film(join(work, 'loop'), frames, (i) => shot(page, { phase: i / frames }))
  await Promise.all([
    ffmpeg(...input, ...CUTOUT, '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-crf', '20', '-b:v', '0', '-row-mt', '1', '-auto-alt-ref', '0', join(done, `${name}-loop.webm`)),
    ffmpeg(...input, ...CUTOUT, '-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le', join(done, `${name}-loop.mov`)),
    onColor(input, join(done, `${name}-loop.mp4`)),
  ])
}

async function interactive() {
  const folder = join(done, 'interactive')
  mkdirSync(folder)
  writeFileSync(join(folder, 'object.js'), (await bundle(loaded)).code)
  const assets = join(dir, 'assets')
  if (existsSync(assets)) {
    cpSync(assets, join(folder, 'assets'), { recursive: true, filter: (f) => !f.startsWith(join(assets, 'refs')) && !f.endsWith('.gitkeep') })
    if (!readdirSync(join(folder, 'assets')).length) rmSync(join(folder, 'assets'), { recursive: true })
  }
  writeFileSync(join(folder, 'poster.png'), await shot(await at(1024, 1024), {}))
  writeFileSync(join(folder, 'index.html'), demo())

  // Someone using it: the pointer wanders in, taps, then drags. Fixed steps, so it renders the same every time.
  const { page, close } = await st.page({ w, h, sharp: true })
  await page.evaluate(([w, h]) => { window.live.stage.resize(w, h) }, [w, h])
  const input = await film(join(work, 'preview'), 7 * fps, async (i) => {
    const data = await page.evaluate(([t, dt]) => {
      const { stage } = window.live, soft = (a, b) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x) }
      const here = soft(0.3, 1) - soft(6.2, 6.9)
      stage.pointer.x = Math.sin(t * 1.5) * 0.7 * here
      stage.pointer.y = Math.cos(t * 1.1) * 0.5 * here
      if (t <= 1.8 && t + dt > 1.8) stage.tap()
      stage.drag.active = t > 4 && t < 5
      if (stage.drag.active) stage.drag.dx += dt * 0.6
      stage.step(dt)
      return stage.canvas.toDataURL('image/png')
    }, [i / fps, 1 / fps])
    return Buffer.from(data.slice(data.indexOf(',') + 1), 'base64')
  })
  await close()
  await onColor(input, join(done, `${name}-preview.mp4`))
}

try {
  const make = { images, video, interactive }
  for (const o of job.outputs) await make[o]()
  const out = join(dir, 'out', 'delivery')
  rmSync(out, { recursive: true, force: true })
  renameSync(done, out)
  // Which version of the job this is, so the studio can say when the delivery is old.
  writeFileSync(join(dir, 'out', 'delivery.json'), `${JSON.stringify({ look: job.look, fingerprint: print, at: new Date().toISOString() }, null, 2)}\n`)
  console.log(`delivery → ${out}  (${Math.round((Date.now() - started) / 1000)}s)`)
  for (const f of readdirSync(out, { recursive: true }).sort()) {
    const s = statSync(join(out, f))
    if (s.isFile()) console.log(`  ${f}  ${Math.max(1, Math.round(s.size / 1024))} KB`)
  }
} finally {
  await st.close()
  rmSync(work, { recursive: true, force: true })
}

function demo() {
  const label = (content.text?.label ?? name).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${label}</title>
<style>html,body{margin:0;height:100%;background:${color ?? '#fff'}}#object{height:100%}#object img{width:100%;height:100%;object-fit:contain}</style>
<div id="object"></div>
<script type="module">
// The same three lines work on any site. In Nuxt or Vue, call mount() in onMounted and dispose() in onBeforeUnmount.
const box = document.getElementById('object')
try {
  const { mount } = await import('./object.js')
  await mount(box)
} catch (error) {
  // No WebGL, or the script did not load: show the picture instead.
  console.warn(error)
  box.innerHTML = '<img src="poster.png" alt="${label}">'
}
</script>
</html>
`
}
