import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { gpuMode, pickBrowser, uses3d } from './browser.mjs';

const film = (files, run) => {
  const dir = mkdtempSync(join(tmpdir(), 'gpu-'));
  try {
    for (const [f, text] of Object.entries(files)) { mkdirSync(join(dir, f, '..'), { recursive: true }); writeFileSync(join(dir, f), text); }
    run(dir);
  } finally { rmSync(dir, { recursive: true, force: true }); }
};

test('only a film whose own code draws 3D asks for the graphics card', () => {
  film({ 'index.html': "import { createDevice } from './lib/device.js';" }, (d) => assert.equal(uses3d(d), true));
  film({ 'index.html': "import './assets/cast.js'", 'assets/cast.js': "import * as THREE from 'three'" }, (d) => assert.equal(uses3d(d), true));
  film({ 'index.html': "c.getContext('webgl2')" }, (d) => assert.equal(uses3d(d), true));
  film({ 'index.html': "fillText('three things')", 'docs/a.js': "from 'three'", 'out/b.js': 'createDevice' }, (d) => assert.equal(uses3d(d), false));
  assert.equal(uses3d(resolve(import.meta.dirname, '../brands/_template')), false);
});

test('the flag beats film.json, which beats the code', () => {
  film({ 'index.html': 'createDevice()' }, (d) => {
    assert.equal(gpuMode(undefined, {}, d), 'auto');
    assert.equal(gpuMode(null, { gpu: false }, d), 'off');
    assert.equal(gpuMode('on', { gpu: false }, d), 'on');
    assert.equal(gpuMode('off', { gpu: true }, d), 'off');
    assert.throws(() => gpuMode('yes', {}, d), /use on, off or auto/);
  });
  film({ 'index.html': '' }, (d) => { assert.equal(gpuMode(undefined, {}, d), 'off'); assert.equal(gpuMode('auto', { gpu: true }, d), 'auto'); });
});

// Playwright's default browser paints in software, so it stands in for a computer without a card.
test('without a card: auto falls back to a browser that works, on refuses', async () => {
  const { launch, card } = await pickBrowser('auto', {});
  assert.equal(card, null);
  await (await launch()).close();
  await assert.rejects(pickBrowser('on', {}), /no usable graphics card/);
  assert.equal((await pickBrowser('auto', { channel: 'no-such-browser' })).card, null, 'a browser that will not start');
});
