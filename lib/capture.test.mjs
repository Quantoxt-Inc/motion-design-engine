// Raw canvas capture must give the encoder the same bytes as PNG screenshots, and step aside when it can't.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { meanTable } from './capture.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', 'render-parallel.mjs');

test('meanTable rounds like tmix: half goes up', () => {
  const four = meanTable(4);
  assert.deepEqual([four[0], four[1], four[2], four[6], four[1020]], [0, 0, 1, 2, 255]);
  assert.equal(meanTable(1)[137], 137);
});

// A small film. `fill` paints the background, `extra` is HTML beside the canvas.
const html = (fill, extra = '') => `<!doctype html><style>*{margin:0}canvas{display:block}</style><canvas id="c" width="160" height="120"></canvas>${extra}
<script>const g = c.getContext('2d'); window.ready = Promise.resolve();
window.seek = (t) => { g.clearRect(0, 0, 160, 120); ${fill}; g.fillStyle = 'rgba(240,90,20,.7)'; g.beginPath(); g.arc(20 + t * 300, 60.3, 17.7, 0, 7); g.fill(); g.fillStyle = '#123'; g.fillText('blur ' + t.toFixed(3), 30, 30); };</script>`;
const SOLID = "g.fillStyle = '#e9ece8'; g.fillRect(0, 0, 160, 120)";

function render(page, ...flags) {
  const dir = mkdtempSync(join(tmpdir(), 'capture-'));
  try {
    mkdirSync(join(dir, 'out'));
    writeFileSync(join(dir, 'index.html'), page);
    const r = spawnSync(process.execPath, [SCRIPT, '--dir', dir, '--w', '160', '--h', '120', '--fps', '30', '--dur', '0.3',
      '--workers', '2', '--out', 'out/x.mp4', ...flags], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return { log: r.stdout + r.stderr, file: readFileSync(join(dir, 'out', 'x.mp4')) };
  } finally { rmSync(dir, { recursive: true }); }
}

for (const sub of ['1', '4', '6']) {
  test(`raw and png captures encode to the same file (sub ${sub})`, () => {
    const raw = render(html(SOLID), '--sub', sub), png = render(html(SOLID), '--sub', sub, '--capture', 'png');
    assert.match(raw.log, /capture: raw canvas/);
    assert.match(png.log, /capture: png/);
    assert.ok(raw.file.equals(png.file));
  });
}

test('a page with more than the canvas falls back to screenshots', () => {
  const page = html(SOLID, '<p style="position:fixed;top:60px;left:9px">over it</p>');
  const r = render(page);
  assert.match(r.log, /png screenshots, slower \(the page has more than the canvas \(<p>\)\)/);
  assert.ok(r.file.equals(render(page, '--capture', 'png').file));
});

test('a canvas that turns see-through partway starts over with screenshots', () => {
  const page = html(`if (t < 0.05 || t > 0.1) { ${SOLID} }`);
  const r = render(page, '--capture', 'auto');
  assert.match(r.log, /capture: raw canvas[\s\S]*see-through pixels/);
  assert.ok(r.file.equals(render(page, '--capture', 'png').file));
});
