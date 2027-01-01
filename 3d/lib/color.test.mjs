import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { onFlat } from './color.mjs'

const clear = ['-f', 'lavfi', '-i', 'color=black@0:s=16x16:r=10:d=0.2,format=rgba']
const first = (graph, pix) => [...execFileSync('ffmpeg', ['-v', 'error', ...clear, '-filter_complex', graph, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', pix, '-'])]

test('the background colour comes out exact, in stills and in video', () => {
  for (const hex of ['ECECEC', 'FAF5E9', 'EA580C', '121212']) {
    const want = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
    assert.deepEqual(first(onFlat(`0x${hex}`, 16, 16), 'rgb24').slice(0, 3), want, hex)
  }
  const yuv = first(`${onFlat('0xECECEC', 16, 16, 10)},scale=out_color_matrix=bt709:out_range=tv,format=yuv420p`, 'yuv420p')
  assert.deepEqual([yuv[0], yuv[256], yuv[320]], [219, 128, 128])
})
