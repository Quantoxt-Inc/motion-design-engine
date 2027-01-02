// One render worker without a browser. Started by lib/skia.mjs with Node's permission model on: a film can read its own
// folder and the engine's, and can't write files or start programs.
// Messages in: { open }, { hash: times }, { frame: times }. Frames leave as raw rgb24 on fd 4, answers as messages.
import { createHash } from 'node:crypto';
import { Socket } from 'node:net';
import { average } from './blur.mjs';
import { openFilm } from './skia-page.mjs';

const proc = process, out = new Socket({ fd: 4, readable: false, writable: true });
let film, g, w, h;
const pixels = async (t) => { await film.seek(t); const { data } = g.getImageData(0, 0, w, h); return Buffer.from(data.buffer, data.byteOffset, data.length); };
const jobs = {
  async open({ dir, engine, ...size }) {
    ({ w, h } = size);
    film = await openFilm(dir, engine, size);
    g = film.canvas.getContext('2d');
  },
  async hash(times) { const list = []; for (const t of times) list.push(createHash('sha256').update(await pixels(t)).digest('hex')); return list; },
  async frame(times) {
    const pics = [];
    for (const t of times) { const p = await pixels(t), last = pics.at(-1); pics.push(last?.equals(p) ? last : p); }
    const rgb = average(pics, w, h);
    if (!rgb) return 'see-through';
    await new Promise((r, j) => out.write(rgb, (e) => (e ? j(e) : r())));
    return 'ok';
  },
};
proc.on('message', async (m) => {
  const [job] = Object.keys(m);
  try { proc.send({ value: await jobs[job](m[job]) }); } catch (e) { proc.send({ error: e.message }); }
});
