import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AGENTS, codexFiles, createAgentList, KEEP } from './agents.mjs';
import { command, createTerminals } from './terminal.mjs';

const root = mkdtempSync(join(tmpdir(), 'agents-'));
test.after(() => rmSync(root, { recursive: true, force: true }));
const go = 'follow brands/acme/docs/brief.md';

test('every agent gets the brief as one argument, and starts without a shell', () => {
  assert.equal(new Set(AGENTS.map((a) => a.id)).size, AGENTS.length);
  for (const a of AGENTS) {
    const c = command(a.id, 'acme', null, { agentSession: 'u-1' });
    assert.equal(c.file, a.bin);
    assert.equal(c.args.filter((x) => x === go).length, 1, a.id);
    assert.equal(!!a.resume, !!a.ids, `${a.id}: resuming needs a session id`);
    if (a.ids === 'ours') assert.ok(c.args.includes('u-1'), `${a.id} is told its id`);
  }
  assert.deepEqual(command('codex', 'acme').args, [go]);
  assert.deepEqual(command('codex', 'acme', null, { resume: 'x' }).args, ['resume', 'x']);
  assert.deepEqual(command('goose', 'acme', null, { agentSession: 'n' }).args, ['run', '-n', 'n', '-s', '-t', go]);
  assert.equal(command('gemini', 'acme', null, { resume: 'x' }), null);
});

test('installed means it answers; the answer is kept for a minute', async () => {
  let asked = 0, t = 0;
  const list = createAgentList({ now: () => t, probe: async (bin) => { asked++; return bin === 'codex'; } });
  assert.deepEqual((await list()).filter((a) => a.installed).map((a) => a.id), ['codex']);
  await list(); assert.equal(asked, AGENTS.length);
  await list({ fresh: true }); assert.equal(asked, AGENTS.length * 2);
  t = KEEP + 1; await list(); assert.equal(asked, AGENTS.length * 3);
});

test('Codex: its own session file is found by folder and first message, then resumed', async () => {
  const home = join(root, 'codex'), day = join(home, 'sessions', '2026', '12', '29');
  mkdirSync(day, { recursive: true }); mkdirSync(join(root, 'brands', 'acme', 'out'), { recursive: true });
  const spawned = [], spawn = (file, args) => { const p = { file, args, onData() {}, onExit(f) { p.exit = (c) => f({ exitCode: c }); }, write() {}, kill() {} }; spawned.push(p); return p; };
  const t = createTerminals({ root, spawn, codex: codexFiles(home), watchEvery: 10 });
  t.start('acme', { runner: 'codex' });
  const say = (text) => ({ type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'text', text }] } });
  const file = (id, cwd, text) => writeFileSync(join(day, `rollout-${id}.jsonl`), [{ type: 'session_meta', payload: { id, cwd, timestamp: new Date().toISOString() } }, say('# AGENTS.md: see brands/acme/'), say(text)].map((l) => JSON.stringify(l)).join('\n') + '\n{"half');
  file('other-folder', '/elsewhere', go); file('other-job', root, 'follow brands/beta/docs/brief.md');
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(t.history('acme')[0].agentSession, null);
  file('mine', root, go);
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(t.history('acme')[0].agentSession, 'mine');
  spawned[0].exit(0);
  assert.equal(t.start('acme', { resume: t.history('acme')[0].id }).status, 201);
  assert.deepEqual(spawned[1].args, ['resume', 'mine']);
  spawned[1].exit(0);
});
