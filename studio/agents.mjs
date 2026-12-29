// The coding agents the studio can start. Each one opens in a real terminal with the job's brief as its first message,
// and stays open so it can ask questions. One entry here is all it takes to add another.
// start(prompt, { id, name }) → arguments; name is the session's name, e.g. advert-3d. resume(id) → arguments, for agents that can continue a session by its id.
// ids: 'ours' = we choose the session's id at the start; 'found' = the agent makes it, and the studio finds it afterwards.
// Options checked against each agent's own docs on 2026-12-29. Codex, Claude and OpenCode were installed here; the rest weren't.
import { execFile } from 'node:child_process';
import { readdir, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ICONS } from './agent-icons.mjs';

// Claude agents (films and images) run on Opus 5.6 at low effort, resumed ones too: both flags are passed on every start,
// so the person's own Claude defaults don't change how films are made. Every other agent uses its own settings.
export const CLAUDE_MODEL = 'claude-opus-5-6';
export const CLAUDE_EFFORT = 'low';
const claudeSetup = ['--model', CLAUDE_MODEL, '--effort', CLAUDE_EFFORT];

export const AGENTS = [
  { id: 'claude', name: 'Claude Code', by: 'Anthropic', bin: 'claude', ids: 'ours', url: 'https://code.claude.com', install: 'npm install -g @anthropic-ai/claude-code',
    start: (p, { id, name }) => ['--session-id', id, '--name', name, ...claudeSetup, p], resume: (id) => ['--resume', id, ...claudeSetup] },
  { id: 'codex', name: 'Codex', by: 'OpenAI', bin: 'codex', ids: 'found', url: 'https://github.com/openai/codex', install: 'npm install -g @openai/codex',
    start: (p) => [p], resume: (id) => ['resume', id],
    hint: 'The first time, Codex asks if you trust this folder: answer it in the terminal.' },
  // OpenCode has no effort flag: its model and variant ("high") are set in the factory's opencode.json (project config,
  // read because agents run from the factory root). OpenCode 2 ignores OPENCODE_CONFIG/_CONTENT, so it can't be per-session.
  { id: 'opencode', name: 'OpenCode', by: 'Open source', bin: 'opencode', ids: 'found', url: 'https://opencode.ai', install: 'npm install -g opencode-ai',
    start: (p) => ['--prompt', p], resume: (id) => ['--session', id],
    hint: 'OpenCode fills in the prompt: click the terminal and press Enter to send it.' },
  { id: 'gemini', name: 'Gemini CLI', by: 'Google', bin: 'gemini', url: 'https://geminicli.com', install: 'npm install -g @google/gemini-cli', start: (p) => ['-i', p] },
  { id: 'copilot', name: 'Copilot CLI', by: 'GitHub', bin: 'copilot', ids: 'ours', url: 'https://docs.github.com/en/copilot/how-tos/copilot-cli', install: 'npm install -g @github/copilot',
    start: (p, { id, name }) => ['--session-id', id, '--name', name, '-i', p], resume: (id) => ['--session-id', id] },
  { id: 'qwen', name: 'Qwen Code', by: 'Alibaba', bin: 'qwen', url: 'https://github.com/QwenLM/qwen-code', install: 'npm install -g @qwen-code/qwen-code@latest', start: (p) => ['-i', p] },
  { id: 'vibe', name: 'Mistral Vibe', by: 'Mistral', bin: 'vibe', ids: 'ours', url: 'https://github.com/mistralai/mistral-vibe', install: 'curl -LsSf https://mistral.ai/vibe/install.sh | bash',
    start: (p, { id }) => ['--session-id', id, p], resume: (id) => ['--resume', id] },
  { id: 'goose', name: 'Goose', by: 'Open source', bin: 'goose', ids: 'ours', url: 'https://github.com/block/goose',
    start: (p, { id }) => ['run', '-n', id, '-s', '-t', p], resume: (id) => ['session', '--resume', '-n', id] },
  { id: 'droid', name: 'Droid', by: 'Factory', bin: 'droid', url: 'https://docs.factory.ai/reference/cli-reference', install: 'npm install -g droid', start: (p) => [p] },
  { id: 'kiro', name: 'Kiro CLI', by: 'AWS', bin: 'kiro-cli', url: 'https://kiro.dev/docs/cli/', start: (p) => ['chat', p] },
  { id: 'auggie', name: 'Auggie', by: 'Augment Code', bin: 'auggie', url: 'https://docs.augmentcode.com/cli/reference', install: 'npm install -g @augmentcode/auggie', start: (p) => [p] },
];
const BY_ID = new Map(AGENTS.map((a) => [a.id, a]));
export const agent = (id) => BY_ID.get(id) ?? null;

// ── Which ones are on this computer ──
// `--version` has to answer: a name on the PATH can be a stub that only says how to install the real thing.
const answers = (bin) => new Promise((ok) => { execFile(bin, ['--version'], { timeout: 10000 }, (err) => ok(!err)).stdin?.end(); });
export const KEEP = 60_000;
export function createAgentList({ probe = answers, now = Date.now } = {}) {
  let at = -Infinity, found = null;
  return async ({ fresh = false } = {}) => {
    if (!found || fresh || now() - at > KEEP) { at = now(); found = Promise.all(AGENTS.map((a) => probe(a.bin))); }
    const on = await found;
    return AGENTS.map(({ id, name, by, url, install, hint, ids }, i) => ({ id, name, by, url, install: install ?? null, hint: hint ?? null, icon: ICONS[id] ?? null, resumes: !!ids, installed: on[i] }));
  };
}

// ── Codex sessions ──
// Codex picks its own session id and writes ~/.codex/sessions/<y>/<m>/<d>/rollout-….jsonl: the first line has the id and
// folder, the messages follow. Only files from this folder touched in the last day are opened.
export const codexFiles = (home = process.env.CODEX_HOME || join(homedir(), '.codex')) => {
  const files = new Map();
  const lines = async (file) => (await readFile(file, 'utf8')).split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
  return {
    list: async (cwd) => {
      const root = join(home, 'sessions'), out = [];
      const names = (await readdir(root, { recursive: true }).catch(() => [])).filter((n) => n.endsWith('.jsonl')).sort().slice(-40);
      for (const n of names) {
        const file = join(root, n);
        if (Date.now() - (await stat(file)).mtimeMs > 86_400_000) continue;
        const meta = (await lines(file)).find((l) => l.type === 'session_meta')?.payload;
        if (!meta?.id || meta.cwd !== cwd) continue;
        files.set(meta.id, file);
        out.push({ id: meta.id, created: Date.parse(meta.timestamp), directory: meta.cwd });
      }
      return out;
    },
    // What the person asked, not the rules and folder notes Codex sends itself first.
    firstMessage: async (_cwd, id) => (await lines(files.get(id))).filter((l) => l.payload?.role === 'user')
      .flatMap((l) => l.payload.content ?? []).map((c) => c.text ?? '').find((t) => t.startsWith('follow ')) ?? '',
  };
};
