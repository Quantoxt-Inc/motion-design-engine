// Flat films without a browser: starts Skia workers and decides whether they may be used. They draw a film only after
// matching Chromium on moments spread over it. The two round a few edge pixels differently, so up to ROUNDING levels of
// 255 passes: nobody can see that. Anything more, in even one pixel, and Chromium draws the film.
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), ENGINE = join(HERE, '..');
const OPEN_MS = 30000, ROUNDING = 16;

// → { hash(times), frame(times), close() }. Calls must not overlap.
export async function startSkia(dir, { w, h }) {
  const child = spawn(process.execPath, ['--no-warnings', '--permission', '--allow-addons',
    `--allow-fs-read=${dir}`, `--allow-fs-read=${ENGINE}`, join(HERE, 'skia-worker.mjs')],
    { stdio: ['ignore', 'ignore', 'pipe', 'ipc', 'pipe'] });
  const pipe = child.stdio[4], size = w * h * 3;
  let waiting = null, buf = null, got = 0, err = '', dead = null;
  const settle = () => {
    if (!waiting) return;
    const { resolve, reject, reply, frame } = waiting;
    if (dead) { waiting = null; reject(new Error(dead)); }
    else if (reply?.error) { waiting = null; reject(new Error(reply.error)); }
    else if (reply && (!frame || reply.value !== 'ok')) { waiting = null; resolve(reply.value); }
    else if (reply && got === size) { waiting = null; const b = buf; buf = null; got = 0; resolve(b); }
  };
  child.stderr.on('data', (d) => { err = (err + d).slice(-2000); });
  pipe.on('data', (d) => { buf ??= Buffer.allocUnsafe(size); got += d.copy(buf, got); settle(); });
  child.on('message', (reply) => { if (waiting) { waiting.reply = reply; settle(); } });
  child.on('error', (e) => { dead = e.message; settle(); });
  child.on('close', (code) => { dead ??= `the Skia worker stopped (${err.trim().split('\n').find((l) => /Error|Cannot/.test(l)) ?? `exit ${code}`})`; settle(); });
  const ask = (m, frame = false) => new Promise((resolve, reject) => { waiting = { resolve, reject, frame }; if (dead) settle(); else child.send(m); });
  const close = () => { child.kill('SIGKILL'); };
  let timer;
  try {
    await Promise.race([ask({ open: { dir, engine: ENGINE, w, h } }), new Promise((_, j) => { timer = setTimeout(() => j(new Error('the film did not open in 30s')), OPEN_MS); })]);
  } catch (e) { close(); throw e; } finally { clearTimeout(timer); }
  return { hash: (times) => ask({ hash: times }), frame: (times) => ask({ frame: times }, true), close };
}

// Two moments a second, 8 to 120 of them, off the round numbers so they land in the middle of movement too.
export const proofTimes = (from, dur) => {
  const n = Math.min(120, Math.max(8, Math.round(dur * 2)));
  return Array.from({ length: n }, (_, i) => from + (dur * (i + 0.37)) / n);
};

// Does this worker paint what the Chromium page paints? Returns null, or the first difference.
export async function whyNotSkia(worker, page, times) {
  const [mine, theirs] = await Promise.all([worker.hash(times), page.evaluate(async (times) => {
    const c = document.querySelector('#c'), g = c.getContext('2d'), list = [];
    for (const t of times) {
      await window.seek(t);
      const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', g.getImageData(0, 0, c.width, c.height).data));
      list.push([...sum].map((b) => b.toString(16).padStart(2, '0')).join(''));
    }
    return list;
  }, times)]);
  for (const [i, t] of times.entries()) {
    if (mine[i] === theirs[i]) continue;
    const [a, b] = await Promise.all([worker.frame([t]), page.evaluate(async (t) => {
      await window.seek(t);
      const c = document.querySelector('#c'), { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
      let s = '';
      for (let i = 0; i < data.length; i += 32768) s += String.fromCharCode(...data.subarray(i, i + 32768));
      return btoa(s);
    }, t)]);
    if (a === 'see-through') return `the canvas is see-through at ${t.toFixed(2)}s`;
    const rgba = Buffer.from(b, 'base64');
    for (let p = 0, q = 0; p < a.length; p += 3, q += 4) {
      if (Math.abs(a[p] - rgba[q]) > ROUNDING || Math.abs(a[p + 1] - rgba[q + 1]) > ROUNDING || Math.abs(a[p + 2] - rgba[q + 2]) > ROUNDING) return `it draws ${t.toFixed(2)}s differently`;
    }
  }
  return null;
}
