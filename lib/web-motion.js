// Web-motion replayer: evaluate a design-engine motion.json animation as a pure
// function of film time. Render-contract safe: no CSS transitions, no rAF, no
// state carried between calls, seeded noise nowhere needed. Springs come from
// ./motion.js so there is exactly one spring model.
//
// Motion model copied from DESIGN-ENGINE lib/motion/* @ d360a38 (standalone copy, never imported from that project):
// motion.json recap — keys use normalized time 0-1 inside `duration`;
// `trigger.at` + `delay` + index*`stagger.each` place the animation on the page
// timeline; transform props are split (translateX/Y, scale, rotate), never a
// matrix; values are numbers in the track's unit. A track carries one `easing`
// plus optional per-segment `keyEasings` ([[keyTime, cssEasing], ...]).
import { spring } from './motion.js';

// Cubic bezier with control points p = [x1, y1, x2, y2] (P0 = 0, P3 = 1),
// the same curve browsers use for `cubic-bezier()`. Returns f(x): the eased
// value at linear progress x. Newton-Raphson on X(s) = x (8 rounds from
// s = x), bisection fallback (24 rounds) where the slope is ~0.
export function bezier(p) {
  const [x1, y1, x2, y2] = p;
  const cx = (s) => 3 * x1 * s * (1 - s) * (1 - s) + 3 * x2 * s * s * (1 - s) + s * s * s;
  const cy = (s) => 3 * y1 * s * (1 - s) * (1 - s) + 3 * y2 * s * s * (1 - s) + s * s * s;
  const dx = (s) => 3 * (1 - s) * (1 - s) * x1 + 6 * (1 - s) * s * (x2 - x1) + 3 * s * s * (1 - x2);
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let s = x;
    for (let i = 0; i < 8; i++) {
      const err = cx(s) - x;
      if (Math.abs(err) < 1e-7) return cy(s);
      const d = dx(s);
      if (Math.abs(d) < 1e-6) break;
      s -= err / d;
    }
    let lo = 0, hi = 1;
    s = x;
    for (let i = 0; i < 24; i++) {
      s = (lo + hi) / 2;
      const v = cx(s);
      if (Math.abs(v - x) < 1e-7) break;
      if (v < x) lo = s; else hi = s;
    }
    return cy(s);
  };
}

// Piecewise-linear interpolation over sorted [[x, value], ...] points.
// Clamps outside the range. Used for fitted `linear()` sample tracks.
export function linearPoints(points) {
  const pts = [...points].sort((a, b) => a[0] - b[0]);
  return (x) => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (x <= pts[i][0]) {
        const [x0, v0] = pts[i - 1], [x1, v1] = pts[i];
        return x1 > x0 ? v0 + (v1 - v0) * ((x - x0) / (x1 - x0)) : v1;
      }
    }
    return pts[pts.length - 1][1];
  };
}

// CSS steps(n, pos): n holds per unit progress, jumping at the start or end
// of each hold. pos is 'end' (default) or 'start'.
export function stepsEase(n = 1, pos = 'end') {
  const k = Math.max(1, Math.round(n));
  return (frac) => {
    if (frac <= 0) return 0;
    if (frac >= 1) return 1;
    const q = frac * k;
    return (pos === 'start' ? Math.min(Math.floor(q) + 1, k) : Math.floor(q)) / k;
  };
}

const NAMED = {
  linear: [0, 0, 1, 1],
  ease: [0.25, 0.1, 0.25, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
};

// A CSS easing (name, cubic-bezier(...), steps(...), linear) or a motion.json
// easing object ({ type: 'cubic-bezier', p } | { type: 'linear' } |
// { type: 'steps', n, pos } | { type: 'spring', k, d }) into one progress
// function f(frac). `absLen` is the segment's absolute length in seconds and
// only matters for springs, which run on real time like track() in motion.js.
export function parseCssEasing(s) {
  const m = /^\s*cubic-bezier\(\s*([-\d.e]+)\s*,\s*([-\d.e]+)\s*,\s*([-\d.e]+)\s*,\s*([-\d.e]+)\s*\)\s*$/.exec(s);
  if (m) return { type: 'cubic-bezier', p: [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])] };
  const st = /^\s*steps\(\s*(\d+)\s*(?:,\s*(start|end|jump-start|jump-end))?\s*\)\s*$/.exec(s);
  if (st) return { type: 'steps', n: Number(st[1]), pos: st[2] === 'start' || st[2] === 'jump-start' ? 'start' : 'end' };
  if (/^\s*linear\s*$/.exec(s)) return { type: 'linear' };
  const name = String(s).trim().toLowerCase();
  if (NAMED[name]) return { type: 'cubic-bezier', p: NAMED[name] };
  return { type: 'linear' };
}

export function easingFn(easing, absLen = 1) {
  const e = typeof easing === 'string' ? parseCssEasing(easing) : (easing ?? { type: 'linear' });
  if (e.type === 'cubic-bezier' && Array.isArray(e.p)) return bezier(e.p);
  if (e.type === 'steps') return stepsEase(e.n ?? 1, e.pos ?? 'end');
  if (e.type === 'spring') return (frac) => spring(Math.max(0, frac) * absLen, e.k ?? 170, e.d ?? 26);
  return (frac) => frac;
}

const numOf = (v) => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const m = /^(-?\d+(?:\.\d+)?(?:e-?\d+)?)/.exec(v.trim());
    if (m) return Number(m[1]);
  }
  return null;
};

// The easing for the segment starting at key time t0: a keyEasings entry
// [[keyTime, cssEasing], ...] wins over the track-level easing, mirroring how
// CSS applies each keyframe's own easing to the segment after it.
function segmentEasing(track, t0) {
  if (Array.isArray(track.keyEasings)) {
    const hit = track.keyEasings.find(([kt]) => Math.abs(kt - t0) < 1e-9);
    if (hit) return hit[1];
  }
  return track.easing;
}

function trackValue(track, u, duration) {
  const keys = [...track.keys].sort((a, b) => a[0] - b[0]);
  if (!keys.length) return undefined;
  const first = keys[0], last = keys[keys.length - 1];
  if (u <= first[0]) return first[1];
  if (u >= last[0]) return last[1];
  for (let i = 1; i < keys.length; i++) {
    const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
    if (u <= t1) {
      const frac = t1 > t0 ? (u - t0) / (t1 - t0) : 1;
      const e = easingFn(segmentEasing(track, t0), Math.max(t1 - t0, 1e-9) * duration)(frac);
      const n0 = numOf(v0), n1 = numOf(v1);
      if (n0 === null || n1 === null) return frac >= 1 ? v1 : v0;
      return n0 + (n1 - n0) * e;
    }
  }
  return last[1];
}

// play(anim, t, index = 0): every track's value at film time t (seconds).
// Honours trigger.at + delay, stagger.each for sibling `index`, iterations
// (a count, 'infinite', or null = 1) and direction (normal/reverse/alternate/
// alternate-reverse). Fill 'backwards'/'both' shows the first frame before
// start, 'forwards'/'both' the last frame after the end; otherwise times
// outside the run yield {}. Animations with no positive duration
// (scroll-linked maps, untimed rAF recorders) are not functions of t and
// yield {}. Values are numbers in each track's unit.
export function play(anim, t, index = 0) {
  const dur = anim.duration;
  if (!(dur > 0)) return {};
  const each = anim.stagger?.each ?? 0;
  const start = (anim.trigger?.at ?? 0) + (anim.delay ?? 0) + index * each;
  const iters = anim.iterations === 'infinite' ? Infinity
    : (typeof anim.iterations === 'number' ? anim.iterations : 1);
  if (!(iters > 0)) return {};
  const elapsed = t - start;
  const fill = anim.fill ?? 'none';
  const dir = anim.direction ?? 'normal';
  const atIter = (k, u) => {
    const rev = dir === 'reverse'
      || (dir === 'alternate' && k % 2 === 1)
      || (dir === 'alternate-reverse' && k % 2 === 0);
    const uu = rev ? 1 - u : u;
    const out = {};
    for (const track of anim.tracks ?? []) {
      const v = trackValue(track, uu, dur);
      if (v !== undefined) out[track.prop] = v;
    }
    return out;
  };
  if (elapsed < 0) {
    if (fill === 'backwards' || fill === 'both') return atIter(0, 0);
    return {};
  }
  if (elapsed >= dur * iters) {
    if (fill === 'forwards' || fill === 'both') {
      const k = Math.max(0, Math.ceil(iters) - 1);
      return atIter(k, 1);
    }
    return {};
  }
  const k = Math.floor(elapsed / dur);
  return atIter(k, elapsed / dur - k);
}
