// node sfx.mjs --dir <film-dir> [cues.json out/sfx.wav]
// Positional paths resolve against --dir (default: cwd), so both work:
//   node sfx.mjs --dir ./motion/acme
//   node sfx.mjs --dir ./motion/acme cues.json out/sfx.wav
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const DIR = resolve(opt('dir', '.'));
const rest = argv.filter((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
const inDir = (p) => resolve(DIR, p);
const SR = 48000, cues = JSON.parse(readFileSync(inDir(opt('cues', rest[0] ?? 'cues.json')), 'utf8'));
const buf = new Float32Array(Math.ceil((cues.reduce((m, c) => Math.max(m, c.t), 0) + 2) * SR));

let s = 42; const noise = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2147483648 - 1;
const VOICES = {
  click:  [0.05, t => Math.sin(2 * Math.PI * 1800 * t) * Math.exp(-t * 90) * 0.5],
  pop:    [0.15, t => Math.sin(2 * Math.PI * (600 + 900 * t) * t) * Math.exp(-t * 30) * 0.4],
  thump:  [0.50, t => Math.sin(2 * Math.PI * (90 - 60 * t) * t) * Math.exp(-t * 9) * 0.9],
  whoosh: [0.35, t => noise() * Math.sin(Math.PI * Math.min(1, t / 0.35)) * 0.25],
  tick:   [0.03, t => Math.sin(2 * Math.PI * 3200 * t) * Math.exp(-t * 220) * 0.25],
};
for (const c of cues) {
  if (!VOICES[c.type]) throw new Error(`unknown cue type "${c.type}" at t=${c.t} (have: ${Object.keys(VOICES).join(', ')})`);
  const [len, fn] = VOICES[c.type], start = Math.floor(c.t * SR);
  for (let i = 0; i < len * SR && start + i < buf.length; i++) buf[start + i] += fn(i / SR) * (c.gain ?? 1);
}

const n = buf.length, b = Buffer.alloc(44 + n * 2);
b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8);
b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
b.write('data', 36); b.writeUInt32LE(n * 2, 40);
for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, buf[i])) * 32767), 44 + i * 2);
writeFileSync(inDir(opt('out', rest[1] ?? 'out/sfx.wav')), b);
