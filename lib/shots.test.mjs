// shots.mjs refuses bad times before it opens a browser or writes anything.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SHOTS = fileURLToPath(new URL('../shots.mjs', import.meta.url));

test('strip and at stop with a usage line when a time is missing or not a number', () => {
  const dir = mkdtempSync(join(tmpdir(), 'shots-'));
  try {
    for (const a of [['strip'], ['strip', '1'], ['strip', 'a', '2'], ['strip', '1', '2', 'x'], ['strip', '1', '2', '0'], ['at'], ['at', '1', 'x']]) {
      const r = spawnSync(process.execPath, [SHOTS, ...a, '--dir', dir], { encoding: 'utf8' });
      assert.equal(r.status, 2, a.join(' '));
      assert.match(r.stderr, /^Usage: node shots\.mjs (strip|at) /, a.join(' '));
    }
    assert.equal(existsSync(join(dir, 'out')), false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
