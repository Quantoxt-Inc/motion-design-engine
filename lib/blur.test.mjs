import { test } from 'node:test';
import assert from 'node:assert/strict';
import { average } from './blur.mjs';
import { limitFont, parseRange } from './font-range.mjs';
import { rng } from './motion.js';

test('the average rounds like ffmpeg, on still rows and moving ones', () => {
  const r = rng(3), w = 31, h = 9;
  for (const n of [1, 3, 4, 8, 16]) {
    const pics = Array.from({ length: n }, () => Buffer.from(Array.from({ length: w * h * 4 }, (_, i) => (i % 4 === 3 ? 255 : Math.floor(r() * 256)))));
    for (const p of pics) pics[0].copy(p, 0, 0, w * 4 * 3);   // three still rows
    const out = average(pics, w, h);
    for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) {
      assert.equal(out[i * 3 + c], Math.floor(pics.reduce((a, p) => a + p[i * 4 + c], 0) / n + 0.5));
    }
  }
});

test('a see-through pixel is refused, still or moving', () => {
  const solid = Buffer.alloc(4 * 4 * 4, 255), hole = Buffer.from(solid);
  hole[7] = 254;
  assert.equal(average([hole, hole], 4, 4), null);
  assert.equal(average([solid, hole], 4, 4), null);
});

test('unicode-range: single characters, spans and wildcards', () => {
  assert.deepEqual(parseRange('U+20A6, u+0-7f,U+4??'), [[0x20a6, 0x20a6], [0, 0x7f], [0x400, 0x4ff]]);
  assert.throws(() => parseRange('naira'), /can't read/);
  assert.equal(limitFont(Buffer.from('wOF2aaaaaaaaaaaa'), 'U+20A6'), null, 'a compressed font is not for this');
});
