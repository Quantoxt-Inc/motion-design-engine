import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pickBrowser } from './browser.mjs';
import { serve } from './serve.mjs';
import { proofTimes, startSkia, whyNotSkia } from './skia.mjs';

// @napi-rs/canvas is optional: without it every film goes to Chromium.
const skip = await import('@napi-rs/canvas').then(() => false, () => 'no @napi-rs/canvas here');
const ENGINE = resolve(import.meta.dirname, '..'), TEMPLATE = join(ENGINE, 'brands/_template'), SIZE = { w: 1080, h: 1920 };
let root, browser;
before(async () => { root = mkdtempSync(join(tmpdir(), 'skia-')); browser = await (await pickBrowser('off')).launch(); });
after(async () => { await browser.close(); rmSync(root, { recursive: true, force: true }); });

const film = (name, script) => {
  const dir = join(root, name);
  mkdirSync(dir);
  writeFileSync(join(dir, 'index.html'), `<canvas id="c" width="108" height="192"></canvas><script type="module">const c = document.getElementById('c'), g = c.getContext('2d');\n${script}</script>`);
  return dir;
};
const compare = async (dir, { w, h }, times) => {
  const srv = await serve(dir, [ENGINE]), page = await browser.newPage({ viewport: { width: w, height: h } });
  const worker = await startSkia(dir, { w, h });
  try {
    await page.goto(`${srv.url}?w=${w}&h=${h}`);
    await page.waitForFunction(() => window.seek);
    await page.evaluate(() => window.ready);
    return await whyNotSkia(worker, page, times);
  } finally { worker.close(); await page.close(); srv.close(); }
};
const SMALL = { w: 108, h: 192 };

test('the template film looks the same from both', { skip }, async () => {
  assert.equal(await compare(TEMPLATE, SIZE, proofTimes(0, 4)), null);
});

test('a film that draws differently is refused', { skip }, async () => {
  const dir = film('two-faced', "window.seek = (t) => { g.fillStyle = t > 1 && navigator.userAgent.includes('skia') ? '#111' : '#eee'; g.fillRect(0, 0, 108, 192); };");
  assert.equal(await compare(dir, SMALL, [0.2, 0.8]), null);
  assert.match(await compare(dir, SMALL, [0.2, 1.5]), /draws 1\.50s differently/);
});

test('what Skia cannot do is refused with the reason', { skip }, async () => {
  const no = (name, script) => assert.rejects(startSkia(film(name, script), SMALL).then((w) => w.close()), name === 'size' ? /108x100/ : undefined);
  await no('size', 'c.height = 100; window.seek = () => {};');
  await no('dom', "document.querySelector('.title').remove(); window.seek = () => {};");
  await no('network', "await fetch('https://example.com/x.json'); window.seek = () => {};");
  await no('no-seek', 'g.fillRect(0, 0, 1, 1);');
});

test('a film gets no more of the computer than in a browser', { skip }, async () => {
  const secret = join(root, 'secret.txt');
  writeFileSync(secret, 'x');
  for (const [name, script] of [
    ['node-module', "await import('node:fs');"],
    ['process', 'process.exit();'],
    ['outside', `await fetch('file://${secret}');`],
    ['parent', "const r = await fetch('../secret.txt'); if (!r.ok) throw new Error('not found');"],
  ]) await assert.rejects(startSkia(film(name, `${script} window.seek = () => {};`), SMALL).then((w) => w.close()), undefined, name);
});

test('the same frame from two workers is the same bytes, and a see-through one is reported', { skip }, async () => {
  const [a, b] = await Promise.all([startSkia(TEMPLATE, SIZE), startSkia(TEMPLATE, SIZE)]);
  try {
    const times = [2, 2.005, 2.01, 2.015];
    await a.frame([0.5]);   // what was drawn before must not matter
    assert.ok((await a.frame(times)).equals(await b.frame(times)));
  } finally { a.close(); b.close(); }
  const w = await startSkia(film('glass', 'window.seek = () => { g.clearRect(0, 0, 108, 192); };'), SMALL);
  assert.equal(await w.frame([0]), 'see-through');
  w.close();
});
