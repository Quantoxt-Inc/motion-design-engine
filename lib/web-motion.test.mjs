// Unit tests for web-motion.js: pure functions of t, no browser. The same
// cases run here and in DESIGN-ENGINE test/bridge.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bezier, linearPoints, stepsEase, parseCssColor, mixColor, parseCssEasing, easingFn, play } from './web-motion.js';
import { spring } from './motion.js';

// Independent cubic-bezier reference (plain bisection, 60 rounds) to
// cross-check the Newton-Raphson solver above.
function refBezier(p, x) {
  const [x1, y1, x2, y2] = p;
  const cx = (s) => 3 * x1 * s * (1 - s) * (1 - s) + 3 * x2 * s * s * (1 - s) + s * s * s;
  const cy = (s) => 3 * y1 * s * (1 - s) * (1 - s) + 3 * y2 * s * s * (1 - s) + s * s * s;
  let lo = 0, hi = 1;
  for (let i = 0; i < 60; i++) { const s = (lo + hi) / 2; if (cx(s) < x) lo = s; else hi = s; }
  return cy((lo + hi) / 2);
}

test('bezier: endpoints, identity, a known CSS value, Newton matches bisection', () => {
  assert.ok(Math.abs(bezier([0, 0, 1, 1])(0.37) - 0.37) < 1e-9);
  assert.equal(bezier([0.25, 0.1, 0.25, 1])(0), 0);
  assert.equal(bezier([0.25, 0.1, 0.25, 1])(1), 1);
  // cubic-bezier(.25,.1,.25,1) at x=0.5 is the textbook ~0.8024.
  assert.ok(Math.abs(bezier([0.25, 0.1, 0.25, 1])(0.5) - 0.8024) < 0.003);
  for (const p of [[0.25, 0.1, 0.25, 1], [0.16, 1, 0.3, 1], [0.42, 0, 0.58, 1], [0, 0, 0.58, 1], [0.55, 0.06, 0.68, 0.19]]) {
    let prev = 0;
    for (let i = 0; i <= 20; i++) {
      const x = i / 20, v = bezier(p)(x);
      assert.ok(Math.abs(v - refBezier(p, x)) < 1e-4, `p=${p} x=${x}`);
      assert.ok(v >= prev - 1e-9, `monotonic p=${p}`);
      prev = v;
    }
  }
});

test('linearPoints: clamps and midpoints', () => {
  const f = linearPoints([[0, 40], [0.18, 0], [1, 0]]);
  assert.equal(f(-0.5), 40);
  assert.equal(f(0), 40);
  assert.ok(Math.abs(f(0.09) - 20) < 1e-9);
  assert.equal(f(0.18), 0);
  assert.equal(f(2), 0);
});

test('stepsEase: holds then jumps', () => {
  assert.equal(stepsEase(1, 'end')(0.5), 0);
  assert.equal(stepsEase(1, 'end')(1), 1);
  assert.equal(stepsEase(2, 'end')(0.25), 0);
  assert.equal(stepsEase(2, 'end')(0.75), 0.5);
  assert.equal(stepsEase(2, 'start')(0), 0);
  assert.equal(stepsEase(2, 'start')(0.25), 0.5);
});

test('parseCssEasing + easingFn: names, functions, spring on real time', () => {
  assert.deepEqual(parseCssEasing('ease'), { type: 'cubic-bezier', p: [0.25, 0.1, 0.25, 1] });
  assert.deepEqual(parseCssEasing('cubic-bezier(0, 0, 1, 1)'), { type: 'cubic-bezier', p: [0, 0, 1, 1] });
  assert.deepEqual(parseCssEasing('steps(2, start)'), { type: 'steps', n: 2, pos: 'start' });
  assert.deepEqual(parseCssEasing('linear'), { type: 'linear' });
  assert.equal(easingFn('ease-out')(0.5), bezier([0, 0, 0.58, 1])(0.5));
  assert.equal(easingFn({ type: 'linear' })(0.3), 0.3);
  assert.equal(easingFn(null)(0.3), 0.3);
  // Spring easing runs on absolute segment seconds, like track() in motion.js.
  assert.equal(easingFn({ type: 'spring', k: 200, d: 14 }, 2)(0.25), spring(0.5, 200, 14));
});

test('spring (from ./motion.js): starts at 0, overshoots underdamped, settles at 1', () => {
  assert.equal(spring(0), 0);
  assert.equal(spring(-1), 0);
  assert.ok(spring(0.35, 200, 14) > 1, 'underdamped overshoots');
  assert.ok(Math.abs(spring(5, 170, 26) - 1) < 1e-3, 'settles');
});

const LIN = { duration: 2, delay: 0.5, iterations: 2, direction: 'normal', fill: 'none', trigger: { type: 'load', at: 0 }, tracks: [{ prop: 'x', keys: [[0, 0], [1, 100]], easing: { type: 'cubic-bezier', p: [0, 0, 1, 1] } }] };

test('play: trigger.at + delay, linear ramp, finite end yields {} under fill none', () => {
  assert.deepEqual(play(LIN, 0.25), {}, 'before delay');
  assert.deepEqual(play(LIN, 0.5), { x: 0 }, 'starts at delay');
  assert.deepEqual(play(LIN, 1.5), { x: 50 });
  assert.deepEqual(play(LIN, 2.5), { x: 0 }, 'second iteration restarts');
  assert.deepEqual(play(LIN, 4.5), {}, 'after the run, fill none');
  assert.ok(Math.abs(play(LIN, 4.499).x - 99.95) < 1e-4);
});

test('play: iterations infinite loops; delay + stagger index shift siblings', () => {
  const loop = { ...LIN, delay: 0, iterations: 'infinite' };
  assert.deepEqual(play(loop, 6.0), { x: 0 }, 'loop restarts every duration');
  assert.deepEqual(play(loop, 7.0), { x: 50 });
  const stag = { ...LIN, delay: 0, iterations: 1, stagger: { each: 0.25, order: 'dom' } };
  assert.deepEqual(play(stag, 0.5, 2), { x: 0 }, 'index 2 starts 0.5 s later');
  assert.deepEqual(play(stag, 0.25, 2), {}, 'not started for index 2');
  assert.ok(Math.abs(play(stag, 0.25, 0).x - 12.5) < 1e-4);
});

test('play: direction reverse / alternate, fill both holds the frames', () => {
  const rev = { ...LIN, delay: 0, iterations: 1, direction: 'reverse' };
  assert.deepEqual(play(rev, 0), { x: 100 });
  assert.deepEqual(play(rev, 2), {}, 'fill none at the exact end');
  const fwd = { ...LIN, delay: 0, iterations: 1, fill: 'both' };
  assert.deepEqual(play(fwd, -1), { x: 0 }, 'backwards fill shows the first frame');
  assert.deepEqual(play(fwd, 99), { x: 100 }, 'forwards fill holds the last frame');
  const alt = { ...LIN, delay: 0, iterations: 2, direction: 'alternate' };
  assert.deepEqual(play(alt, 1), { x: 50 });
  assert.deepEqual(play(alt, 3), { x: 50 }, 'second iteration runs backwards');
  const altrev = { ...LIN, delay: 0, iterations: 2, direction: 'alternate-reverse' };
  assert.deepEqual(play(altrev, 0), { x: 100 }, 'starts from the end');
});

test('play: multi-key tracks ease per segment; keyEasings win; non-numeric steps', () => {
  const anim = {
    duration: 1.8, delay: 0, iterations: 'infinite', direction: 'normal', fill: 'none', trigger: { type: 'loop' },
    tracks: [{ prop: 'translateY', unit: 'px', keys: [[0, 40], [0.18, 0], [1, 0]], easing: { type: 'cubic-bezier', p: [0.25, 0.1, 0.25, 1] }, keyEasings: [[0, 'cubic-bezier(.2,.9,.3,1.2)']] }],
  };
  // First segment uses its own key easing, not the track default.
  const u = 0.09, frac = u / 0.18;
  assert.ok(Math.abs(play(anim, u * 1.8).translateY - (40 - 40 * bezier([0.2, 0.9, 0.3, 1.2])(frac))) < 1e-6);
  assert.equal(play(anim, 0.18 * 1.8).translateY, 0);
  assert.equal(play(anim, 1.8).translateY, 40, 'infinite loop wraps');
  const stepped = { duration: 1, delay: 0, iterations: 1, trigger: {}, tracks: [{ prop: 'visibility', keys: [[0, 'visible'], [1, 'hidden']], easing: { type: 'linear' } }] };
  assert.equal(play(stepped, 0.5).visibility, 'visible');
  assert.equal(play(stepped, 0).visibility, 'visible');
});

test('play: spring / steps / linear track types; null duration is not a function of t', () => {
  const sp = { duration: 1, delay: 0, iterations: 1, trigger: {}, tracks: [{ prop: 's', keys: [[0, 0], [1, 1]], easing: { type: 'spring', k: 200, d: 14 } }] };
  assert.equal(play(sp, 0.5).s, spring(0.5, 200, 14));
  const st = { duration: 1, delay: 0, iterations: 1, trigger: {}, tracks: [{ prop: 'o', keys: [[0, 0], [1, 1]], easing: { type: 'steps', n: 2, pos: 'end' } }] };
  assert.equal(play(st, 0.75).o, 0.5);
  assert.deepEqual(play({ duration: null, tracks: [{ prop: 'x', keys: [[0, 0], [1, 1]] }] }, 5), {}, 'scroll-linked maps need scrollY, not t');
  assert.deepEqual(play({ duration: 0, tracks: [] }, 0), {});
  assert.deepEqual(play({ duration: 1, iterations: 0, tracks: [] }, 0.5), {});
});

test('play: treg gateway-flow shape (loop 3.5 s, dashoffset 100→0 linear)', () => {
  const anim = { duration: 3.5, delay: 0, iterations: 'infinite', direction: 'normal', fill: 'none', trigger: { type: 'loop' }, stagger: { each: 0.001, order: 'dom' }, tracks: [{ prop: 'stroke-dashoffset', keys: [[0, 100], [1, 0]], easing: { type: 'cubic-bezier', p: [0, 0, 1, 1] } }] };
  assert.equal(play(anim, 0)['stroke-dashoffset'], 100);
  assert.equal(play(anim, 1.75)['stroke-dashoffset'], 50);
  assert.equal(play(anim, 3.5)['stroke-dashoffset'], 100, 'loop wraps exactly');
});

test('play: dusk ring shape (0.28 s ×2, rotate holds outside 0.25–0.75)', () => {
  const anim = { duration: 0.28, delay: 0, iterations: 2, direction: 'normal', fill: 'none', trigger: { type: 'load', at: 45.1 }, tracks: [{ prop: 'rotate', unit: 'deg', keys: [[0.25, -16], [0.75, -2]], easing: { type: 'cubic-bezier', p: [0.25, 0.1, 0.25, 1] } }] };
  assert.equal(play(anim, 45.1).rotate, -16, 'clamped to the first key before 0.25');
  assert.equal(play(anim, 45.1 + 0.28).rotate, -16, 'second iteration repeats');
  const mid = play(anim, 45.1 + 0.14).rotate;
  assert.ok(mid > -16 && mid < -2, `eased between, got ${mid}`);
});

test('parseCssColor: hex / rgb() / hsl() / named / transparent / var()', () => {
  assert.deepEqual(parseCssColor('#ff0000'), [1, 0, 0, 1]);
  assert.deepEqual(parseCssColor('#f00'), [1, 0, 0, 1]);
  assert.deepEqual(parseCssColor('#0000ff00'), [0, 0, 1, 0]);
  assert.deepEqual(parseCssColor('rgb(255, 0, 0)'), [1, 0, 0, 1]);
  assert.deepEqual(parseCssColor('rgba(0, 0, 255, 0.5)'), [0, 0, 1, 0.5]);
  assert.deepEqual(parseCssColor('rgb(100% 0% 0%)'), [1, 0, 0, 1]);
  assert.deepEqual(parseCssColor('rgb(255 0 0 / 50%)'), [1, 0, 0, 0.5]);
  assert.deepEqual(parseCssColor('hsl(0, 100%, 50%)'), [1, 0, 0, 1]);
  assert.deepEqual(parseCssColor('hsla(240, 100%, 50%, 0.25)'), [0, 0, 1, 0.25]);
  assert.deepEqual(parseCssColor('rebeccapurple'), [102 / 255, 51 / 255, 153 / 255, 1]);
  assert.deepEqual(parseCssColor('transparent'), [0, 0, 0, 0]);
  assert.equal(parseCssColor('var(--line)'), null, 'unresolvable without a DOM');
  assert.equal(parseCssColor('linear-gradient(red, blue)'), null);
  assert.equal(parseCssColor('currentcolor'), null);
  assert.equal(parseCssColor(''), null);
});

test('mixColor: Oklab midpoint, endpoints, alpha', () => {
  // Red→blue halfway in Oklab is rgb(140, 83, 162): mauve, NOT the naive
  // sRGB-channel midpoint (128, 0, 128) purple. Constants from the CSS
  // Color 4 matrices (checked against Ottosson's reference values).
  assert.equal(mixColor(parseCssColor('#ff0000'), parseCssColor('#0000ff'), 0.5), 'rgb(140, 83, 162)');
  assert.notEqual(mixColor(parseCssColor('red'), parseCssColor('blue'), 0.5), 'rgb(128, 0, 128)');
  assert.equal(mixColor(parseCssColor('red'), parseCssColor('blue'), 0), 'rgb(255, 0, 0)');
  assert.equal(mixColor(parseCssColor('red'), parseCssColor('blue'), 1), 'rgb(0, 0, 255)');
  assert.equal(mixColor(parseCssColor('white'), parseCssColor('white'), 0.3), 'rgb(255, 255, 255)', 'same color holds');
  // Alpha lerps linearly alongside; channels match the opaque midpoint.
  assert.equal(mixColor(parseCssColor('rgba(255, 0, 0, 0)'), parseCssColor('rgba(0, 0, 255, 1)'), 0.5), 'rgba(140, 83, 162, 0.5)');
  assert.equal(mixColor(parseCssColor('transparent'), parseCssColor('white'), 1), 'rgb(255, 255, 255)');
  // Either side unparseable → stepwise hold (caller handles it).
  assert.equal(mixColor(parseCssColor('var(--line)'), parseCssColor('#fff'), 0.5), null);
  assert.equal(mixColor(null, parseCssColor('#fff'), 0.5), null);
});

test('play: colour tracks lerp in Oklab; var() holds stepwise', () => {
  const anim = {
    duration: 2, delay: 0, iterations: 1, direction: 'normal', fill: 'both', trigger: { type: 'load', at: 0 },
    tracks: [{ prop: 'border-color', keys: [[0, '#ff0000'], [1, '#0000ff']], easing: { type: 'linear' } }],
  };
  assert.equal(play(anim, 0)['border-color'], 'rgb(255, 0, 0)');
  assert.equal(play(anim, 1)['border-color'], 'rgb(140, 83, 162)', 'halfway is the Oklab midpoint');
  assert.equal(play(anim, 2)['border-color'], 'rgb(0, 0, 255)');
  // Omniroute-style: var() endpoints can't resolve → hold like before.
  const vars = {
    duration: 3.2, delay: 0.9, iterations: 1, direction: 'normal', fill: 'none', trigger: { type: 'load', at: 0 },
    tracks: [{ prop: 'border-color', keys: [[0, 'var(--line)'], [0.3, 'var(--accent-strong)'], [1, 'var(--line)']], easing: { type: 'linear' } }],
  };
  assert.equal(play(vars, 0.9)['border-color'], 'var(--line)');
  assert.equal(play(vars, 0.9 + 3.2 * 0.29)['border-color'], 'var(--line)', 'holds until the key');
  assert.equal(play(vars, 0.9 + 3.2 * 0.31)['border-color'], 'var(--accent-strong)');
  // Numeric props are untouched by the colour path (incl. opacity).
  const num = {
    duration: 1, delay: 0, iterations: 1, trigger: {},
    tracks: [{ prop: 'opacity', keys: [[0, 1], [1, 0.35]], easing: { type: 'linear' } }],
  };
  assert.ok(Math.abs(play(num, 0.5).opacity - 0.675) < 1e-9);
});
