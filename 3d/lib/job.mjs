// Shared by the 3D tools: command line, and a job opened headless. The files side is in state.mjs.
import { pickBrowser } from '../../lib/browser.mjs'
import { serve } from '../../lib/serve.mjs'
import { ROOT } from './state.mjs'

export * from './state.mjs'

export function args(argv = process.argv.slice(2)) {
  const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d }
  return { opt, has: (k) => argv.includes(`--${k}`) }
}

export function fail(message, code = 2) { console.error(message); process.exit(code) }

export async function open(dir) {
  const server = await serve(dir, [ROOT])
  const browsers = []
  const { launch } = await pickBrowser(args().opt('gpu', 'auto'))   // the graphics card when there is one
  let queue = Promise.resolve()
  // Building the reflections takes every core, so pages load one at a time.
  const inTurn = (load) => { const mine = queue.then(load); queue = mine.catch(() => {}); return mine }
  return {
    url: server.url,
    /** A page on the job. With `look` it is the exact-frame stage, without it the live one (`sharp`: with full reflections). */
    page: ({ w, h, look, reduced = false, sharp = false }) => inTurn(async () => {
      // A browser each: pages in one browser share a single graphics process, so they would only queue.
      const browser = await launch()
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
