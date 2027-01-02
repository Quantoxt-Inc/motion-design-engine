// lib/device.js in a real headless browser: the same pixels on a repeat draw, after a hold, and in a second browser.
// That is what parallel rendering depends on. Once in software and, when this computer has one, once on the graphics card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { pickBrowser } from './browser.mjs';
import { serve } from './serve.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = `<meta charset="utf-8"><canvas id="c" width="300" height="400"></canvas><script type="module">
import { createDevice } from './lib/device.js';
const g = document.getElementById('c').getContext('2d');
const s = Object.assign(document.createElement('canvas'), { width: 100, height: 200 });
const x = s.getContext('2d'); x.fillStyle = '#C8502B'; x.fillRect(0, 0, 100, 200); x.fillStyle = '#FFF'; x.fillRect(10, 10, 80, 40);
window.ready = (async () => { window.D = await createDevice({ kind: 'phone', screen: s, width: 140 }); })();
window.hash = (ry) => {
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#EEE'; g.fillRect(0, 0, 300, 400); g.translate(150, 200);
  window.D.draw(g, { width: 140, ry });
  const px = g.getImageData(0, 0, 300, 400).data; let h = 0x811c9dc5, red = 0;
  for (let i = 0; i < px.length; i += 4) { if (px[i] > 180 && px[i + 1] < 110) red++; for (let k = 0; k < 4; k++) { h ^= px[i + k]; h = Math.imul(h, 0x01000193); } }
  return { h: h >>> 0, red };
};
</script>`;

for (const mode of ['off', 'auto']) test(`a device draws the same pixels every time, in any browser (--gpu ${mode})`, async (t) => {
  const { launch, card } = await pickBrowser(mode);
  if (mode === 'auto' && !card) return t.skip('no graphics card');
  const dir = mkdtempSync(join(tmpdir(), 'device-'));
  writeFileSync(join(dir, 'index.html'), PAGE);
  const srv = await serve(dir, [ROOT]);
  const run = async () => {
    const b = await launch();
    try {
      const p = await b.newPage({ viewport: { width: 300, height: 400 } });
      const errors = []; p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(srv.url);
      await p.waitForFunction(() => window.ready);
      await p.evaluate(() => window.ready);
      assert.deepEqual(errors, []);
      return await p.evaluate(() => { const a = window.hash(0.4), held = window.hash(0.4), other = window.hash(-0.4), back = window.hash(0.4); return { a, held, other, back }; });
    } finally { await b.close(); }
  };
  try {
    const one = await run(), two = await run();
    assert.ok(one.a.red > 2000, 'the screenshot is on the screen');
    assert.equal(one.a.h, one.held.h, 'a hold (cached) matches');
    assert.equal(one.a.h, one.back.h, 'coming back to a pose matches, so there is no state between draws');
    assert.notEqual(one.a.h, one.other.h, 'the pose changes the picture');
    assert.deepEqual(one, two, 'a second browser paints the same pixels');
  } finally { srv.close(); rmSync(dir, { recursive: true, force: true }); }
});
