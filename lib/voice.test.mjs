// Voiceover logic with a fake API: no network, no key, no credits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plan, words, place, speak, account, levelTake, speechLevel } from './voice.mjs';

const cfg = (lines, o = {}) => ({ voice: 'abc123', lines, ...o });
const align = (text, start = 0.1, per = 0.05) => ({ characters: [...text], character_start_times_seconds: [...text].map((_, i) => start + i * per), character_end_times_seconds: [...text].map((_, i) => start + (i + 1) * per) });
const reply = (status, body) => ({ ok: status < 300, status, json: async () => body });

test('plan reports every mistake at once, before anything is spent', () => {
  assert.throws(() => plan({ lines: [{ id: 'A b', t: 1, text: 'x' }, { id: 'ok', t: 0.5, text: ' ' }, { id: 'ok', t: 99, text: 'x' }] }, 20), (e) => {
    for (const m of [/voice id/, /lowercase/, /time order/, /no text/, /used twice/, /inside the film/]) assert.match(e.message, m);
    return true;
  });
  assert.throws(() => plan(cfg([]), 20), /empty/);
});

test('a take is cached by what is said and how, never by when', () => {
  const k = (l, o) => plan(cfg([{ id: 'a', t: 1, text: 'Hello', ...l }], o), 20)[0].key;
  assert.equal(k({}), k({ t: 5, id: 'b' }));
  for (const other of [k({ text: 'Hello!' }), k({}, { voice: 'zzz' }), k({}, { settings: { speed: 1.1 } }), k({}, { model: 'eleven_v4' })]) assert.notEqual(other, k({}));
});

test('the first word lands on t; words are on the film clock; overruns are named', () => {
  assert.deepEqual(words(align('Hi you', 0, 1)), [{ text: 'Hi', from: 0, to: 2 }, { text: 'you', from: 3, to: 6 }]);
  const lines = plan(cfg([{ id: 'a', t: 1, text: 'Hi you' }, { id: 'b', t: 3, text: 'Bye now' }]), 4);
  const takes = new Map([[lines[0].key, { alignment: align('Hi you', 0.25) }], [lines[1].key, { alignment: align('Bye now', 0.1) }]]);
  const ok = place(lines, takes, 4);
  assert.deepEqual([ok.lines[0].start, ok.lines[0].from, ok.lines[0].words[1]], [0.75, 1, { text: 'you', from: 1.15, to: 1.3 }]);
  assert.deepEqual(ok.problems, []);
  takes.set(lines[0].key, { alignment: align('Hi you', 0, 0.5) });
  assert.match(place(lines, takes, 3.2).problems.join('\n'), /"a" is spoken until 4\.00s but "b" starts at 3\.00s[\s\S]*"b".*film ends at 3\.20s/);
});

test('speak sends the documented request; busy is retried, other errors are not and never show the key', async () => {
  const line = plan(cfg([{ id: 'a', t: 0, text: 'Hi' }], { settings: { stability: 0.4 } }), 5)[0], calls = [];
  const fetch = async (url, o) => { calls.push([url, o]); return calls.length < 3 ? reply(429, {}) : reply(200, { audio_base64: Buffer.from('mp3').toString('base64'), alignment: align('Hi') }); };
  const r = await speak('SECRET', line, { fetch, wait: async () => {} });
  assert.equal(r.audio.toString(), 'mp3'); assert.equal(calls.length, 3);
  const [url, o] = calls[0];
  assert.equal(url, 'https://api.elevenlabs.io/v1/text-to-speech/abc123/with-timestamps?output_format=mp3_44100_128');
  assert.equal(o.headers['xi-api-key'], 'SECRET');
  assert.deepEqual(JSON.parse(o.body), { text: 'Hi', model_id: 'eleven_multilingual_v2', seed: 1, voice_settings: { stability: 0.4 } });
  let n = 0;
  await assert.rejects(account('SECRET', { fetch: async () => { n++; return reply(401, { detail: { status: 'quota_exceeded', message: 'Not enough credits' } }); } }),
    (e) => e.status === 401 && e.code === 'quota_exceeded' && /Not enough credits/.test(e.message) && !e.message.includes('SECRET'));
  assert.equal(n, 1);
  await assert.rejects(speak('K', line, { fetch: async () => reply(200, { audio_base64: 'aGk=', alignment: null }) }), /no word timings for "a"/);
});

test('takes 13 dB apart end up at the same level, peaks stay under the ceiling, pauses do not count', () => {
  const SR = 48000, peak = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  // Half a second of tone, a pause, a tone again; `spike` adds short peaks like hard consonants.
  const take = (amp, spike = 0) => Float32Array.from({ length: SR * 2 }, (_, i) => (i > SR * 0.5 && i < SR * 1.2 ? 0 : amp * Math.sin(i * 0.05) + (i % 9000 < 40 ? spike : 0)));
  const loud = take(0.5), quiet = take(0.11), spiky = take(0.1, 0.8), all = [loud, quiet, spiky].map((x) => levelTake(x, SR));
  assert.ok(all[0].before - all[1].before > 12);
  for (const l of all) assert.ok(Math.abs(l.after - -18) < 0.5, `${l.after}`);
  for (const x of [loud, quiet, spiky]) assert.ok(peak(x) <= 10 ** (-2 / 20) + 1e-4, `${peak(x)}`);
  assert.ok(Math.abs(speechLevel(loud, SR) - speechLevel(loud, SR, 0, SR * 0.5)) < 0.5);
  const silent = new Float32Array(SR);
  assert.equal(levelTake(silent, SR).after, -Infinity); assert.equal(peak(silent), 0);
});
