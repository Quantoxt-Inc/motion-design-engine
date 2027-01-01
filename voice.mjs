// Voiceover: <film>/voice.json → ElevenLabs → out/voice.wav (finalize.mjs lays it over the music and dips the music under it).
//   node voice.mjs --setup                     save your API key (typed hidden; kept outside this repo, readable only by you)
//   node voice.mjs --account                   credits left
//   node voice.mjs --voices [--search warm]    voices on your account
//   node voice.mjs --dir <film-dir> --audition <id>,<id>,<id>   the first line in up to 4 voices → out/audition/<name>.mp3, for the
//                                              human to pick by ear. The chosen take is cached, so it isn't paid for twice
//   node voice.mjs --dir <film-dir> --dry      what would be generated, and how many characters it costs. Spends nothing
//   node voice.mjs --dir <film-dir>            generate. Takes are cached in out/voice/: only new or changed lines are paid for
// voice.json: { "voice": "<voice id>", "model"?, "settings"?: { "stability", "speed", … }, "seed"?, "gain"?: dB,
//               "lines": [{ "id": "hook", "t": 0.5, "text": "…" }] }     t = when the first word is heard
// Writes voice.timing.json next to it: every word with its time in the film, for captions and for cutting to the voice.
// Exit 0 = done, 1 = a line doesn't fit its time, 2 = can't run.
import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { account, levelTake, place, plan, speak, voices } from './lib/voice.mjs';

const args = process.argv.slice(2), has = (k) => args.includes('--' + k);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const die = (msg) => { console.error(msg); process.exit(2); };
// Outside the repo on purpose: it's public, and the render server serves files from the engine root.
const KEY_FILE = join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'motion-studio', 'elevenlabs.key');
const key = () => process.env.ELEVENLABS_API_KEY?.trim() || (existsSync(KEY_FILE) && readFileSync(KEY_FILE, 'utf8').trim())
  || die('No ElevenLabs key. The human runs this once in a terminal: node voice.mjs --setup');
const left = (a) => `${a.tier} plan: ${(a.character_limit - a.character_count).toLocaleString('en')} of ${a.character_limit.toLocaleString('en')} credits left`;

function askHidden(q) {
  if (!process.stdin.isTTY) die('Run --setup yourself in a terminal: it asks for the key without showing it.');
  return new Promise((done) => {
    process.stdout.write(q);
    let s = '';
    process.stdin.setRawMode(true).setEncoding('utf8').on('data', (d) => {
      for (const c of d.replace(/\x1b\[20[01]~/g, '')) {
        if (c === '\x03') { process.stdout.write('\n'); process.exit(130); }
        if (c === '\r' || c === '\n') { process.stdin.setRawMode(false).pause(); process.stdout.write('\n'); return done(s.trim()); }
        s = c === '\x7f' ? s.slice(0, -1) : s + c;
      }
    });
  });
}

async function main() {
  if (has('setup')) {
    const k = await askHidden('Paste your ElevenLabs API key (it stays hidden), then Enter: ');
    if (!k) die('Nothing pasted, nothing saved.');
    let note;
    try { note = left(await account(k)); } catch (err) {
      if (err.code !== 'missing_permissions') die(`${err.message}\nNot saved.`);
      note = 'the key has no User read access, so credits can\'t be shown';
    }
    mkdirSync(dirname(KEY_FILE), { recursive: true, mode: 0o700 });
    writeFileSync(KEY_FILE, k + '\n', { mode: 0o600 }); chmodSync(KEY_FILE, 0o600);
    return console.log(`Saved to ${KEY_FILE}. ${note}.`);
  }
  if (has('account')) return console.log(left(await account(key())));
  if (has('voices')) {
    const r = await voices(key(), opt('search'));
    for (const v of r.voices) console.log(`${v.voice_id}  ${v.name}  ${[v.category, ...Object.values(v.labels ?? {})].filter(Boolean).join(', ')}${v.preview_url ? `\n    ${v.preview_url}` : ''}`);
    return console.log(`${r.voices.length} voice(s)${r.has_more ? ', more exist: narrow it with --search' : ''}`);
  }

  const DIR = resolve(opt('dir', '.')), OUT = join(DIR, 'out'), CACHE = join(OUT, 'voice');
  const json = (f) => { try { return JSON.parse(readFileSync(join(DIR, f), 'utf8')); } catch (err) { return die(`${join(DIR, f)}: ${err.code === 'ENOENT' ? 'not found' : err.message}`); } };
  const dur = json('film.json').dur ?? 20;
  const file = (k, ext) => join(CACHE, `${k}.${ext}`), cached = (l) => existsSync(file(l.key, 'mp3')) && existsSync(file(l.key, 'json'));
  const generate = async (k, l) => {       // saved at once: a failure never loses a paid take
    const r = await speak(k, l);
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(file(l.key, 'tmp'), r.audio); renameSync(file(l.key, 'tmp'), file(l.key, 'mp3'));
    writeFileSync(file(l.key, 'json'), JSON.stringify({ text: l.text, voice: l.voice, model: l.model, alignment: r.alignment }));
  };

  if (has('audition')) {
    const ids = [...new Set((opt('audition') ?? '').split(',').filter(Boolean))], cfg = json('voice.json'), k = key();
    if (!ids.length || ids.length > 4) die('--audition takes 1 to 4 voice ids, separated by commas');
    const names = new Map((await voices(k)).voices.map((v) => [v.voice_id, v.name])), unknown = ids.filter((id) => !names.has(id));
    if (unknown.length) die(`not on this account: ${unknown.join(', ')} (see --voices)`);
    mkdirSync(join(OUT, 'audition'), { recursive: true });
    for (const id of ids) {
      let l;
      try { [l] = plan({ ...cfg, voice: id, lines: (cfg.lines ?? []).slice(0, 1) }, dur); } catch (err) { die(err.message); }
      if (l.text.length > 300) die('the first line is over 300 characters: audition with a shorter one');
      if (!cached(l)) await generate(k, l);
      const to = join(OUT, 'audition', `${names.get(id).split(' - ')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-')}.mp3`);
      copyFileSync(file(l.key, 'mp3'), to);
      console.log(`${names.get(id)} (${id}) → ${to}`);
    }
    return;
  }

  let lines;
  try { lines = plan(json('voice.json'), dur); } catch (err) { die(err.message); }
  const todo = [...new Map(lines.filter((l) => !cached(l)).map((l) => [l.key, l])).values()], chars = todo.reduce((n, l) => n + l.text.length, 0);
  console.log(`${lines.length} line(s): ${todo.length} to generate (${chars} characters), the rest cached`);
  if (has('dry')) return;
  const max = Number(opt('max', 2000));   // about two minutes of speech: a typo shouldn't empty the month's credits
  if (!(chars <= max)) die(`${chars} characters is over the ${max} limit for one run. If that's intended: --max ${chars}`);

  const k = todo.length ? key() : null;
  for (const l of todo) {
    await generate(k, l);
    console.log(`  ${l.id}: generated`);
  }

  const takes = new Map(lines.map((l) => [l.key, JSON.parse(readFileSync(file(l.key, 'json'), 'utf8'))]));
  const { lines: placed, problems } = place(lines, takes, dur);
  for (const l of placed) console.log(`  ${l.from.toFixed(2)}–${l.to.toFixed(2)}s  ${l.id}: ${l.text}`);
  if (problems.length) { console.error(`Doesn't fit, out/voice.wav not written:\n  - ${problems.join('\n  - ')}`); process.exit(1); }
  // As long as the film: finalize muxes with -shortest, so a short track would cut the picture.
  const SR = 48000, track = new Float32Array(Math.round(dur * SR)), levels = [];
  for (const l of placed) {
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file(l.key, 'mp3'), '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1e9 });
    const x = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), at = Math.round(l.start * SR);
    const { before, after } = levelTake(x, SR, Math.round((l.from - l.start) * SR), Math.min(x.length, Math.round((l.to - l.start) * SR)));
    if (after === -Infinity) die(`"${l.id}" is silent: delete ${file(l.key, 'mp3')} and run again (it is paid for again)`);
    for (let i = 0; i < x.length && at + i < track.length; i++) track[at + i] += x[i];
    levels.push(after);
    console.log(`  ${l.id}: level ${after >= before ? '+' : ''}${(after - before).toFixed(1)} dB`);
  }
  const spread = Math.max(...levels) - Math.min(...levels);
  if (spread > 3) console.warn(`WARNING: lines are still ${spread.toFixed(1)} dB apart (${placed[levels.indexOf(Math.min(...levels))].id} is the quietest): listen to it`);
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-c:a', 'pcm_s16le', join(OUT, 'voice.wav')],
    { input: Buffer.from(track.buffer) });
  writeFileSync(join(DIR, 'voice.timing.json'), JSON.stringify({ lines: placed.map(({ id, text, from, to, words }) => ({ id, text, from, to, words })) }, null, 1) + '\n');
  console.log(`→ out/voice.wav, voice.timing.json`);
}
main().catch((err) => die(err.message));
