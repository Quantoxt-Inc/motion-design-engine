// What differs between Windows and the other systems: how a path is written, and how a program that npm installed is started.
import { existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { sep, win32 } from 'node:path';

// A path inside a job the way the engine writes it everywhere: with /. Windows hands out \.
export const slashed = (path, from = sep) => (from === '/' ? path : path.replaceAll(from, '/'));

// Is this file inside that folder? Both as node:path gives them.
export const inside = (file, dir) => file.startsWith(dir + sep);

const WINDOWS = process.platform === 'win32';
// Windows looks a variable up whatever its letters are (it is usually Path); a copy of process.env doesn't.
const pathOf = (env) => Object.entries(env).find(([k]) => k.toUpperCase() === 'PATH')?.[1] ?? '';

// Where a program is on a Windows PATH: an .exe, or the .cmd that npm makes for what it installs. null when it isn't there.
export function onPath(name, { env = process.env, exists = existsSync } = {}) {
  for (const dir of pathOf(env).split(win32.delimiter).filter(Boolean)) {
    for (const end of ['.exe', '.cmd']) if (exists(win32.join(dir, name + end))) return win32.join(dir, name + end);
  }
  return null;
}

// Within quotes cmd still fills in %NAME%, and a " would end them. Neither is in what the studio writes (paths, ids, one sentence).
const quoted = (x) => `"${String(x).replaceAll('"', "'").replaceAll('%', '')}"`;

// How to start a program. → { file, args }, with args as one string where cmd has to read it as it is written.
// Windows starts only an .exe by itself: a .cmd goes through cmd, and so does a line that is for a shell.
export function startable(file, args, { windows = WINDOWS, env = process.env, exists } = {}) {
  if (!windows) return { file, args };
  const shell = env.ComSpec ?? 'cmd.exe';
  if (file === 'bash' && args[0] === '-lc') return { file: shell, args: `/d /s /c "${args[1]}"` };
  const at = onPath(file, { env, exists });
  if (at?.endsWith('.cmd')) return { file: shell, args: `/d /s /c "${[at, ...args].map(quoted).join(' ')}"` };
  return { file: at ?? file, args };
}

// execFile for a program that may be a .cmd. Same arguments, same callback.
export function runFile(file, args, options, done) {
  const s = startable(file, args), line = typeof s.args === 'string';
  return execFile(s.file, line ? [s.args] : s.args, { windowsHide: true, ...options, ...(line && { windowsVerbatimArguments: true }) }, done);
}
