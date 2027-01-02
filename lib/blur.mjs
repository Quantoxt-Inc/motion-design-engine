// The blur average for the Skia workers: several RGBA pictures in, one rgb24 picture out, with the same bytes as
// lib/capture.mjs (and so ffmpeg's tmix). Most of a film stands still between two samples, so a row that is the same
// in every sample is copied instead of averaged.
import { meanTable } from './capture.mjs';

// pics: `sub` Buffers of w * h * 4. Returns a Buffer of w * h * 3, or null when a pixel is see-through.
export function average(pics, w, h) {
  const n = pics.length, mean = meanTable(n), row = w * 4, out = Buffer.allocUnsafe(w * h * 3);
  const words = pics.map((p) => new Uint32Array(p.buffer, p.byteOffset, w * h)), first = words[0];
  const rb = new Uint32Array(w), ga = new Uint32Array(w), solid = 255 * n;
  for (let y = 0, o = 0; y < h; y++) {
    const at = y * row, i0 = y * w;
    let still = true;
    for (let k = 1; k < n && still; k++) still = pics[k] === pics[0] || pics[0].compare(pics[k], at, at + row, at, at + row) === 0;
    if (still) {
      for (let i = i0; i < i0 + w; i++, o += 3) {
        const p = first[i];
        if (p >>> 24 !== 255) return null;
        out[o] = p; out[o + 1] = p >>> 8; out[o + 2] = p >>> 16;
      }
      continue;
    }
    rb.fill(0); ga.fill(0);
    for (const p of words) for (let x = 0; x < w; x++) { const v = p[i0 + x]; rb[x] += v & 0xff00ff; ga[x] += (v >>> 8) & 0xff00ff; }
    for (let x = 0; x < w; x++, o += 3) {
      if (ga[x] >>> 16 !== solid) return null;
      out[o] = mean[rb[x] & 0xffff]; out[o + 1] = mean[ga[x] & 0xffff]; out[o + 2] = mean[rb[x] >>> 16];
    }
  }
  return out;
}
