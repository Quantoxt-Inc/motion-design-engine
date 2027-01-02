// Both systems are tried on either one: what differs takes the system as an argument.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startable, onPath, slashed } from './system.mjs';

const env = { Path: 'C:\\Windows;C:\\Users\\Ada B\\npm', ComSpec: 'C:\\Windows\\system32\\cmd.exe' };
const has = (...files) => (f) => files.includes(f);
const windows = (file, args, ...files) => startable(file, args, { windows: true, env, exists: has(...files) });

test('a path is written with /', () => {
  assert.equal(slashed('assets\\refs\\a.png', '\\'), 'assets/refs/a.png');
  assert.equal(slashed('odd\\name.png', '/'), 'odd\\name.png', 'a \\ can be in a name elsewhere');
});

test('elsewhere a program is started as it is', () => {
  assert.deepEqual(startable('claude', ['a b'], { windows: false }), { file: 'claude', args: ['a b'] });
  assert.deepEqual(startable('bash', ['-lc', 'x'], { windows: false }), { file: 'bash', args: ['-lc', 'x'] });
});

test('on Windows an .exe is started by itself, before a .cmd of the same name', () => {
  assert.equal(onPath('claude', { env, exists: has() }), null);
  assert.deepEqual(windows('claude', ['a b'], 'C:\\Windows\\claude.exe', 'C:\\Windows\\claude.cmd'), { file: 'C:\\Windows\\claude.exe', args: ['a b'] });
  assert.deepEqual(windows('claude', ['a b']), { file: 'claude', args: ['a b'] }, 'not there: the error names it');
});

test('on Windows what npm installed goes through cmd, and so does a line for a shell', () => {
  assert.deepEqual(windows('claude', ['--name', 'x', 'follow a. Say "hi" 100%'], 'C:\\Users\\Ada B\\npm\\claude.cmd'),
    { file: env.ComSpec, args: `/d /s /c ""C:\\Users\\Ada B\\npm\\claude.cmd" "--name" "x" "follow a. Say 'hi' 100""` });
  assert.deepEqual(windows('bash', ['-lc', 'node a.mjs && node b.mjs "c d"']), { file: env.ComSpec, args: '/d /s /c "node a.mjs && node b.mjs "c d""' });
});
