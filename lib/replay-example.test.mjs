// Fake-2D-context tests for the command-beam replay recipe (no browser).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandBeam, GATEWAY_FLOW } from './replay-example.js';

function ctx() {
  const calls = [];
  return {
    calls,
    set strokeStyle(v) { calls.push(['strokeStyle', v]); },
    set lineWidth(v) { calls.push(['lineWidth', v]); },
    set lineCap(v) { calls.push(['lineCap', v]); },
    set lineDashOffset(v) { calls.push(['lineDashOffset', v]); },
    save() { calls.push(['save']); },
    restore() { calls.push(['restore']); },
    beginPath() { calls.push(['beginPath']); },
    moveTo(x, y) { calls.push(['moveTo', x, y]); },
    lineTo(x, y) { calls.push(['lineTo', x, y]); },
    stroke() { calls.push(['stroke']); },
    setLineDash(d) { calls.push(['setLineDash', d]); },
  };
}

const offsetOf = (g) => g.calls.find(([k]) => k === 'lineDashOffset')[1];

test('GATEWAY_FLOW keeps the captured shape', () => {
  assert.equal(GATEWAY_FLOW.duration, 3.5);
  assert.equal(GATEWAY_FLOW.iterations, 'infinite');
  assert.deepEqual(GATEWAY_FLOW.tracks[0].keys, [[0, 100], [1, 0]]);
});

test('commandBeam: the measured offset flows 100→0 each 3.5 s loop', () => {
  const a = ctx(), b = ctx(), c = ctx(), d = ctx();
  assert.equal(commandBeam(a, 0), 100);
  assert.equal(commandBeam(b, 1.75), 50);
  assert.equal(commandBeam(c, 3.5), 100, 'loop wraps exactly');
  assert.ok(Math.abs(commandBeam(d, 7.0 + 0.875) - 75) < 1e-6, 'third loop, quarter through');
  assert.equal(offsetOf(a), -100, 'canvas dash offset follows the value');
  assert.equal(offsetOf(b), -50);
  assert.deepEqual(a.calls.filter(([k]) => k === 'setLineDash'), [['setLineDash', [18, 14]]]);
  assert.deepEqual(a.calls[0], ['save']);
  assert.deepEqual(a.calls.at(-1), ['restore']);
});
