// importDesignEngine: read a design-engine output folder (motion.json +
// refs/*.frames.png + refs.md) as design references. Tmp fixture stands in
// for an engine output folder — no live sites in tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { importDesignEngine } from './refs.mjs';

function engineDir() {
  const dir = mkdtempSync(join(tmpdir(), 'de-import-'));
  mkdirSync(join(dir, 'refs'));
  const motion = {
    site: 'treg.to',
    animations: [
      { id: 'kf:gateway-flow', duration: 3.5, iterations: 'infinite', trigger: { type: 'loop' }, frames: 'refs/kf:gateway-flow.frames.png', tracks: [{ prop: 'stroke-dashoffset', keys: [[0, 100], [1, 0]], easing: { type: 'cubic-bezier', p: [0, 0, 1, 1] } }] },
      { id: 'wa:div-keywall', duration: 1.45, iterations: 1, trigger: { type: 'load', at: 0 }, frames: 'refs/wa:div-keywall.frames.png', tracks: [{ prop: 'opacity', keys: [[0, 1], [1, 0.18]], easing: { type: 'linear' } }] },
      // Sheet file missing on disk.
      { id: 'kf:ghost', duration: 1, iterations: 1, trigger: { type: 'load' }, frames: 'refs/kf:ghost.frames.png', tracks: [{ prop: 'opacity', keys: [[0, 0], [1, 1]] }] },
      // No tracks: not replayable, skipped without a warning.
      { id: 'kf:notracked', duration: 1, trigger: { type: 'load' }, frames: 'refs/kf:notracked.frames.png', tracks: [] },
    ],
  };
  writeFileSync(join(dir, 'motion.json'), JSON.stringify(motion));
  writeFileSync(join(dir, 'refs', 'kf:gateway-flow.frames.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]));
  writeFileSync(join(dir, 'refs.md'), [
    '# Frame sheets', '',
    '- kf:gateway-flow: refs/kf:gateway-flow.frames.png · 7 frames · spacing 0.583 s · sheet 1092x252',
    '- wa:div-keywall: refs/wa:div-keywall.frames.png · 6 frames · spacing 0.290 s · sheet 1092x374',
    '',
  ].join('\n'));
  return dir;
}

test('importDesignEngine: sheets with tracks and files import, rest warn or skip', async () => {
  const dir = engineDir();
  try {
    const { site, sheets, warnings } = await importDesignEngine(dir);
    assert.equal(site, 'treg.to');
    assert.equal(sheets.length, 1, 'only the animation with tracks AND a sheet file imports');
    assert.deepEqual(sheets[0], {
      id: 'kf:gateway-flow',
      file: 'refs/kf:gateway-flow.frames.png',
      frames: 7,
      every: 0.583,
      duration: 3.5,
      trigger: 'loop',
      iterations: 'infinite',
      note: 'loop animation, 3.5 s x infinite: stroke-dashoffset. Take the motion grammar (rhythm, easing, stagger); the style guide decides the rest.',
    });
    assert.deepEqual(warnings, [
      'wa:div-keywall: sheet refs/wa:div-keywall.frames.png missing',
      'kf:ghost: sheet refs/kf:ghost.frames.png missing',
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('importDesignEngine: missing refs.md still imports, with a warning', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'de-import-'));
  mkdirSync(join(dir, 'refs'));
  writeFileSync(join(dir, 'motion.json'), JSON.stringify({
    site: 'x',
    animations: [{ id: 'a', duration: 1, trigger: { type: 'load' }, frames: 'refs/a.frames.png', tracks: [{ prop: 'opacity', keys: [[0, 0], [1, 1]] }] }],
  }));
  writeFileSync(join(dir, 'refs', 'a.frames.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  try {
    const { sheets, warnings } = await importDesignEngine(dir);
    assert.equal(sheets.length, 1);
    assert.equal(sheets[0].frames, null);
    assert.deepEqual(warnings, ['refs.md unreadable: frame counts unknown', 'a: no refs.md line']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
