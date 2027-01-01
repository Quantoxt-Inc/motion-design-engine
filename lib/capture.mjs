// Raw frame capture for render-parallel.mjs. The blur samples of one video frame are read straight from the
// film's canvas and averaged inside the page, so one picture per frame leaves Chromium instead of `sub` PNGs.
// The average uses the same rounding as ffmpeg's tmix, so the encoder gets the same bytes as with PNGs.
// See docs/parallel-render.md.

// How tmix rounds the mean of n 8-bit samples, for every possible sum.
export const meanTable = (n) => Uint8Array.from({ length: 255 * n + 1 }, (_, sum) => Math.floor(sum / n + 0.5));

// Runs in the page. Adds window.__capture(f, times): paints each time, averages, posts frame f as rgb24.
function install({ table, url }) {
  const c = document.querySelector('#c'), g = c.getContext('2d'), px = c.width * c.height;
  const mean = Uint8Array.from(table), n = (table.length - 1) / 255;
  const rb = new Uint32Array(px), ga = new Uint32Array(px), out = new Uint8Array(px * 3);   // two 16-bit sums per word
  window.__capture = async (f, times) => {
    rb.fill(0); ga.fill(0);
    for (const t of times) {
      await window.seek(t);
      const p = new Uint32Array(g.getImageData(0, 0, c.width, c.height).data.buffer);
      for (let i = 0; i < px; i++) { rb[i] += p[i] & 0xff00ff; ga[i] += (p[i] >>> 8) & 0xff00ff; }
    }
    const solid = 255 * n;
    for (let i = 0, o = 0; i < px; i++, o += 3) {
      if (ga[i] >>> 16 !== solid) return 'see-through';   // the page behind the canvas would show: only a screenshot has it
      out[o] = mean[rb[i] & 0xffff]; out[o + 1] = mean[ga[i] & 0xffff]; out[o + 2] = mean[rb[i] >>> 16];
    }
    // As a Blob: a bare typed array takes Chromium ~10x longer to send (224 ms against 24 ms, 1080x1920).
    const r = await fetch(`${url}?f=${f}`, { method: 'POST', body: new Blob([out]) });
    if (!r.ok) throw new Error(`frame ${f}: the renderer answered ${r.status}`);
    return 'ok';
  };
}
export const installCapture = (page, sub, url) => page.evaluate(install, { table: [...meanTable(sub)], url });

// Can this film be read from its canvas? Returns null, or the reason it needs screenshots.
// Besides the layout rules it compares real screenshots with the canvas, pixel by pixel, at `times`.
export async function whyNotRaw(page, cdp, { w, h, times }) {
  const layout = await page.evaluate(({ w, h }) => {
    const c = document.querySelector('#c');
    if (!(c instanceof HTMLCanvasElement)) return 'no <canvas id="c">';
    if (c.width !== w || c.height !== h) return `the canvas is ${c.width}x${c.height}, not ${w}x${h}`;
    const g = c.getContext('2d');
    if (!g) return 'the canvas is not 2d';
    if ((g.getContextAttributes?.().colorSpace ?? 'srgb') !== 'srgb') return 'the canvas is not sRGB';
    const other = [...document.body.querySelectorAll('*')].find((e) => e !== c && !/^(SCRIPT|STYLE|TEMPLATE|LINK|META)$/i.test(e.tagName));
    return other ? `the page has more than the canvas (<${other.tagName.toLowerCase()}>)` : null;
  }, { w, h });
  if (layout) return layout;
  for (const t of times) {
    await page.evaluate((t) => window.seek(t), t);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
    const diff = await page.evaluate(async ({ data, w, h }) => {
      const blob = await (await fetch(`data:image/png;base64,${data}`)).blob();
      const x = new OffscreenCanvas(w, h).getContext('2d');
      x.drawImage(await createImageBitmap(blob, { colorSpaceConversion: 'none' }), 0, 0);
      const a = new Uint32Array(x.getImageData(0, 0, w, h).data.buffer);
      const b = new Uint32Array(document.querySelector('#c').getContext('2d').getImageData(0, 0, w, h).data.buffer);
      let n = 0;
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++;
      return n;
    }, { data, w, h });
    if (diff) return `a screenshot differs from the canvas at ${t.toFixed(2)}s (${diff} pixels)`;
  }
  return null;
}
