// Voiceover through ElevenLabs: pure logic + API calls (fetch is passed in, so tests never touch the network).
// Used by voice.mjs. API facts: https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps
import { createHash } from 'node:crypto';

const API = 'https://api.elevenlabs.io';
export const MODEL = 'eleven_multilingual_v2';
const FORMAT = 'mp3_44100_128';   // the best format every plan has (192 kbps needs Creator, 44.1 kHz WAV needs Pro)

// voice.json → a checked plan. Throws one message listing everything wrong, before any credit is spent.
export function plan(cfg, dur) {
  const bad = [], seen = new Set(), lines = Array.isArray(cfg?.lines) ? cfg.lines : [];
  if (!/^[A-Za-z0-9]+$/.test(cfg?.voice ?? '')) bad.push('"voice" must be an ElevenLabs voice id (list them: node voice.mjs --voices)');
  if (!lines.length) bad.push('"lines" is empty: [{ "id": "hook", "t": 0.5, "text": "…" }]');
  lines.forEach((l, i) => {
    const at = `line ${i + 1}${l?.id ? ` ("${l.id}")` : ''}`;
    if (!/^[a-z0-9-]+$/.test(l?.id ?? '')) bad.push(`${at}: "id" must be lowercase letters, digits or dashes`);
    else if (seen.has(l.id)) bad.push(`${at}: the id is used twice`);
    seen.add(l?.id);
    if (typeof l?.text !== 'string' || !l.text.trim()) bad.push(`${at}: no text`);
    if (!Number.isFinite(l?.t) || l.t < 0 || l.t >= dur) bad.push(`${at}: "t" must be a time inside the film (0 to ${dur}s)`);
    if (i && l?.t <= lines[i - 1]?.t) bad.push(`${at}: lines must be in time order`);
  });
  if (bad.length) throw new Error(`voice.json:\n  - ${bad.join('\n  - ')}`);
  const base = { voice: cfg.voice, model: cfg.model ?? MODEL, settings: cfg.settings ?? null, seed: cfg.seed ?? 1 };
  return lines.map((l) => {
    const req = { ...base, text: l.text.trim() };
    // The hash names the cached take: change a word and only that line is paid for again; moving it in time is free.
    return { id: l.id, t: l.t, ...req, key: createHash('sha256').update(JSON.stringify(req)).digest('hex').slice(0, 16) };
  });
}

// Character timings → words [{ text, from, to }], seconds from the start of the take.
export function words(al) {
  const out = [];
  let cur = null;
  al.characters.forEach((c, i) => {
    if (/^\s*$/.test(c)) { cur = null; return; }
    if (!cur) out.push(cur = { text: '', from: al.character_start_times_seconds[i], to: 0 });
    cur.text += c; cur.to = al.character_end_times_seconds[i];
  });
  return out;
}

// Put takes on the film's clock: `t` is when the first word is heard, whatever silence the take starts with.
// takes: Map key → { alignment }. Returns { lines, problems } (a line running into the next one or past the end).
export function place(lines, takes, dur) {
  const r3 = (v) => Math.round(v * 1000) / 1000, problems = [];
  const placed = lines.map((l) => {
    const w = words(takes.get(l.key).alignment), lead = w[0].from, start = Math.max(0, l.t - lead), off = start;
    return { id: l.id, text: l.text, key: l.key, start: r3(start), from: r3(off + lead), to: r3(off + w.at(-1).to),
      words: w.map((x) => ({ text: x.text, from: r3(off + x.from), to: r3(off + x.to) })) };
  });
  placed.forEach((l, i) => {
    const next = placed[i + 1], limit = next ? next.from : dur;
    if (l.to > limit) problems.push(`"${l.id}" is spoken until ${l.to.toFixed(2)}s but ${next ? `"${next.id}" starts at` : 'the film ends at'} ${limit.toFixed(2)}s: cut about ${Math.ceil((l.to - limit) * 2.5)} word(s) or move it`);
  });
  return { lines: placed, problems };
}

// Loudness of the spoken parts of x between two samples, in dBFS: 50ms blocks within 20 dB of the loudest one. -Infinity if silent.
export function speechLevel(x, sr, from = 0, to = x.length) {
  const B = Math.round(0.05 * sr), blocks = [];
  for (let i = from; i < to; i += B) {
    const end = Math.min(i + B, to);
    let s = 0;
    for (let k = i; k < end; k++) s += x[k] * x[k];
    blocks.push(s / (end - i));
  }
  const top = blocks.reduce((m, v) => Math.max(m, v), 0), on = blocks.filter((v) => v > top / 100);
  return top ? 10 * Math.log10(on.reduce((s, v) => s + v, 0) / on.length) : -Infinity;
}

// Takes come back up to 13 dB apart, and finalize sets one gain for the whole track, so quiet lines sank under the music.
// This brings one take to the same speech level as the others, in place, with a limiter on the peaks. Limiting lowers the level
// a little, so it repeats. Returns { before, after } in dBFS. finalize sets the final loudness, so the target only leaves headroom.
const TARGET = -18, CEIL = 10 ** (-2 / 20);
export function levelTake(x, sr, from = 0, to = x.length) {
  const before = speechLevel(x, sr, from, to), LOOK = Math.round(0.003 * sr), REL = Math.round(0.06 * sr);
  if (before === -Infinity) return { before, after: before };
  const need = new Float32Array(x.length);
  for (let pass = 0; pass < 4; pass++) {
    const g = 10 ** ((TARGET - speechLevel(x, sr, from, to)) / 20);
    let env = 1;
    for (let k = x.length - 1; k >= 0; k--) { const pk = Math.abs(x[k]) * g; env = Math.min(pk > CEIL ? CEIL / pk : 1, env + (1 - env) / LOOK); need[k] = env; }
    env = 1;
    for (let k = 0; k < x.length; k++) { env = Math.min(need[k], env + (1 - env) / REL); x[k] *= g * env; }
  }
  return { before, after: speechLevel(x, sr, from, to) };
}

// --- API ---
async function call(key, path, { fetch: f = fetch, body, wait = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  for (let n = 0; ; n++) {
    let res;
    try {
      res = await f(API + path, { method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(60000),
        headers: { 'xi-api-key': key, ...(body && { 'content-type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }) });
    } catch (err) { throw new Error(`Couldn't reach ElevenLabs: ${err.cause?.code ?? err.name}`); }
    if (res.ok) return res.json();
    if (res.status === 429 && n < 3) { await wait(2000 * 2 ** n); continue; }   // busy: nothing was generated or charged
    const d = (await res.json().catch(() => ({}))).detail, code = d?.status ?? d?.code ?? '';
    const err = new Error(`ElevenLabs ${res.status}${code ? ` (${code})` : ''}: ${typeof d === 'string' ? d : d?.message ?? 'no details given'}`);
    err.status = res.status; err.code = code;
    throw err;
  }
}
export async function speak(key, l, o) {
  const r = await call(key, `/v1/text-to-speech/${l.voice}/with-timestamps?output_format=${FORMAT}`,
    { ...o, body: { text: l.text, model_id: l.model, seed: l.seed, ...(l.settings && { voice_settings: l.settings }) } });
  if (!r.audio_base64 || !r.alignment?.characters?.some((c) => c.trim())) throw new Error(`ElevenLabs returned no ${r.audio_base64 ? 'word timings' : 'audio'} for "${l.id}"`);
  return { audio: Buffer.from(r.audio_base64, 'base64'), alignment: r.alignment };
}
export const account = (key, o) => call(key, '/v1/user/subscription', o);
export const voices = (key, search, o) => call(key, `/v2/voices?page_size=100${search ? `&search=${encodeURIComponent(search)}` : ''}`, o);
