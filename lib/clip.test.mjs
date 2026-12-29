// L.clip: anchors under a canvas clip report what is visible, so masked words don't raise false failures (E-OPEN-3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLayout } from './layout.js';
import { check } from './checks.mjs';

// Fake context: a real transform stack (save/restore), 10px-per-character text, and a log of path calls.
function ctx() {
  let m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const stack = [], log = [];
  const rec = (k) => (...a) => log.push([k, ...a]);
  return {
    log, depth: () => stack.length,
    getTransform: () => ({ ...m }),
    save() { stack.push(m); log.push(['save']); }, restore() { m = stack.pop(); log.push(['restore']); },
    translate(x, y) { m = { ...m, e: m.e + m.a * x + m.c * y, f: m.f + m.b * x + m.d * y }; },
    scale(x, y = x) { m = { ...m, a: m.a * x, b: m.b * x, c: m.c * y, d: m.d * y }; },
    rotate(q) { const c = Math.cos(q), s = Math.sin(q); m = { ...m, a: m.a * c + m.c * s, b: m.b * c + m.d * s, c: m.c * c - m.a * s, d: m.d * c - m.b * s }; },
    beginPath: rec('beginPath'), rect: rec('rect'), roundRect: rec('roundRect'), arc: rec('arc'),
    moveTo: rec('moveTo'), lineTo: rec('lineTo'), closePath: rec('closePath'), clip: rec('clip'),
    measureText: (s) => ({ width: s.length * 10, actualBoundingBoxLeft: 0, actualBoundingBoxRight: s.length * 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
  };
}
const frame = { w: 1000, h: 1000 }, fps = 30;
// Draw n frames, return what check() says about them.
const run = (draw, n = 30, o = {}) => {
  const g = ctx(), L = createLayout(), frames = [];
  for (let i = 0; i < n; i++) { L.begin(i / fps); draw(g, L, i); frames.push({ t: i / fps, anchors: L.live() }); }
  return check(frames, { frame, fps, ...o });
};
const kinds = (f) => f.map((x) => x.kind);
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≈ ${b}`);

test('a word sunk out of its mask does not collide with the line below or overflow its card', () => {
  const scene = (clip) => (g, L) => {
    L.anchor(g, 'card', 100, 90, 300, 40);
    const word = () => { g.translate(0, 40); L.text(g, 'line1', 'Unlock it', 110, 110, { parent: 'card' }); };
    if (clip) L.clip(g, { x: 100, y: 90, w: 300, h: 30 }, word); else { g.save(); word(); g.restore(); }
    L.text(g, 'line2', 'Every day', 110, 150);
  };
  assert.deepEqual(kinds(run(scene(false))).sort(), ['collision', 'overflow'], 'the same drawing without L.clip is reported');
  assert.deepEqual(run(scene(true)), []);
});

test('the anchor keeps its full box; vis is the visible part, through scale, nesting and rotation', () => {
  const g = ctx(), L = createLayout();
  L.begin(0); g.scale(2);
  L.clip(g, { x: 0, y: 0, w: 50, h: 50 }, () => L.clip(g, { x: 20, y: 0, w: 100, h: 100 }, () => L.anchor(g, 'a', 0, 0, 200, 20)));
  const a = L.live()[0];
  assert.deepEqual([a.x, a.w, a.cx], [0, 400, 200]);
  assert.deepEqual([a.vis.x, a.vis.y, a.vis.w, a.vis.h], [40, 0, 60, 40]);
  assert.equal(L.anchor(g, 'b', 0, 0, 10, 10).vis, undefined, 'the clip ends with its callback');
  const r = ctx(); L.begin(1); r.rotate(Math.PI / 4);   // a slash: a box in the corner of its bounding box is outside it
  L.clip(r, { x: -10, y: -300, w: 20, h: 600, r: 8 }, () => { r.rotate(-Math.PI / 4); L.anchor(r, 'corner', 100, 100, 50, 50); L.anchor(r, 'mid', -5, -5, 10, 10); });
  const [corner, mid] = L.live();
  assert.deepEqual([corner.vis.w, corner.vis.h], [0, 0]);
  near(mid.vis.w, 10);
});

test('circle and mirrored clips measure the right side', () => {
  const g = ctx(), L = createLayout();
  L.begin(0); g.scale(-1, 1);
  L.clip(g, { cx: 0, cy: 0, r: 100 }, () => { L.anchor(g, 'in', -20, -20, 40, 40); L.anchor(g, 'out', 90, 90, 40, 40); });
  const [i, o] = L.live();
  near(i.vis.w, 40); assert.equal(o.vis.w, 0);
});

test('real bugs still fail under a clip', () => {
  const both = (g, L) => L.clip(g, { x: 0, y: 0, w: 500, h: 500 }, () => { L.text(g, 'a', 'Hello there', 50, 50, { }); L.text(g, 'b', 'Hello again', 60, 52); });
  assert.deepEqual(kinds(run(both)), ['collision']);
  const chip = (g, L) => L.clip(g, { x: 0, y: 0, w: 500, h: 500 }, () => { L.anchor(g, 'chip', 50, 40, 60, 20); L.text(g, 'label', 'Too long for it', 55, 52, { parent: 'chip' }); });
  assert.deepEqual(kinds(run(chip)), ['overflow']);
  const cut = (g, L) => L.clip(g, { x: 0, y: 0, w: 100, h: 100 }, () => L.text(g, 'word', 'Cut off by the card', 10, 50));
  const f = run(cut);
  assert.deepEqual(kinds(f), ['clipped'], 'text resting half behind its mask');
  assert.match(f[0].msg, /"word"/);
  assert.deepEqual(kinds(run(cut, 1)), [], 'one film frame is not a resting state');
  assert.deepEqual(kinds(run(cut, 1, { fps: 1 })), ['clipped'], 'a still (one frame) is');
  const wall = (g, L) => L.clip(g, { x: 0, y: 0, w: 100, h: 100 }, () => L.text(g, 'wall', 'Cut off by the card', 10, 50, { bleed: true }));
  assert.deepEqual(run(wall), []);
});

test('a word rising through its mask is not "clipped"; a click on a hidden target misses', () => {
  const rise = (g, L, i) => L.clip(g, { x: 0, y: 40, w: 300, h: 12 }, () => { g.translate(0, Math.max(0, 12 - i * 0.6)); L.text(g, 'w', 'Rise', 10, 48); });
  assert.deepEqual(run(rise, 60), []);
  const hidden = (g, L) => { L.clip(g, { x: 0, y: 0, w: 50, h: 50 }, () => L.anchor(g, 'buy', 100, 100, 50, 50)); L.point(g, 'cursor', 120, 120); };
  assert.deepEqual(kinds(run(hidden, 30, { clicks: [{ t: 0.5, target: 'buy' }] })), ['click-target']);
});

test('cover: an opaque scene over another hides what is under it and never collides with it', () => {
  const scene = (cover) => (g, L) => {
    L.text(g, 'under', 'Old scene words', 100, 100);
    L.text(g, 'edge', 'Half covered old words', 420, 200);
    L.clip(g, { cx: 250, cy: 150, r: 240 }, () => { L.text(g, 'over', 'New scene', 110, 102); L.text(g, 'over2', 'New', 440, 202); }, { cover });
  };
  assert.deepEqual(kinds(run(scene(false))), ['collision', 'collision']);
  assert.deepEqual(run(scene(true)), []);
  const g = ctx(), L = createLayout(); L.begin(0); scene(true)(g, L);
  const by = Object.fromEntries(L.live().map((a) => [a.name, a]));
  assert.equal(by.under.vis.w, 0); assert.equal(by.edge.vis, undefined);
  const inside = (g, L) => L.clip(g, { cx: 250, cy: 150, r: 240 }, () => { L.text(g, 'a', 'Hello', 200, 100); L.text(g, 'b', 'Hello', 205, 102); }, { cover: true });
  assert.deepEqual(kinds(run(inside)), ['collision'], 'two texts inside the same cover still collide');
});

test('L.clip draws the real clip, balances save/restore even on a throw, and rejects bad shapes', () => {
  const g = ctx(), L = createLayout(); L.begin(0);
  assert.equal(L.clip(g, { x: 1, y: 2, w: 3, h: 4 }, () => 7), 7);
  assert.deepEqual(g.log, [['save'], ['beginPath'], ['rect', 1, 2, 3, 4], ['clip'], ['restore']]);
  assert.throws(() => L.clip(g, { x: 0, y: 0, w: 1, h: 1 }, () => { throw new Error('boom'); }), /boom/);
  assert.equal(g.depth(), 0);
  assert.equal(L.anchor(g, 'after', 500, 500, 10, 10).vis, undefined, 'no clip leaks after a throw');
  assert.throws(() => L.clip(g, { points: [[0, 0], [10, 0], [2, 2], [0, 10]] }, () => {}), /convex/);
  assert.throws(() => L.clip(g, { w: 10 }, () => {}), /shape/);
  assert.equal(g.depth(), 0);
});
