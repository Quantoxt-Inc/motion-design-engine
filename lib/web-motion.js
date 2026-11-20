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

// Colour tracks (F66). Browsers interpolate <color> values in Oklab by
// default (CSS Color 4 §12: the interpolation color space), so the
// replayer does the same: parse to sRGB, convert to Oklab, lerp, convert
// back. Alpha lerps linearly alongside. Anything that isn't a concrete
// color (var(), currentcolor, gradients, keywords the table misses) is
// NOT a color: the caller falls back to a stepwise hold.
const NAMED_COLORS = {
  aliceblue: '#f0f8ff', antiquewhite: '#faebd7', aqua: '#00ffff', aquamarine: '#7fffd4',
  azure: '#f0ffff', beige: '#f5f5dc', bisque: '#ffe4c4', black: '#000000',
  blanchedalmond: '#ffebcd', blue: '#0000ff', blueviolet: '#8a2be2', brown: '#a52a2a',
  burlywood: '#deb887', cadetblue: '#5f9ea0', chartreuse: '#7fff00', chocolate: '#d2691e',
  coral: '#ff7f50', cornflowerblue: '#6495ed', cornsilk: '#fff8dc', crimson: '#dc143c',
  cyan: '#00ffff', darkblue: '#00008b', darkcyan: '#008b8b', darkgoldenrod: '#b8860b',
  darkgray: '#a9a9a9', darkgrey: '#a9a9a9', darkgreen: '#006400', darkkhaki: '#bdb76b',
  darkmagenta: '#8b008b', darkolivegreen: '#556b2f', darkorange: '#ff8c00',
  darkorchid: '#9932cc', darkred: '#8b0000', darksalmon: '#e9967a', darkseagreen: '#8fbc8f',
  darkslateblue: '#483d8b', darkslategray: '#2f4f4f', darkslategrey: '#2f4f4f',
  darkturquoise: '#00ced1', darkviolet: '#9400d3', deeppink: '#ff1493',
  deepskyblue: '#00bfff', dimgray: '#696969', dimgrey: '#696969', dodgerblue: '#1e90ff',
  firebrick: '#b22222', floralwhite: '#fffaf0', forestgreen: '#228b22', fuchsia: '#ff00ff',
  gainsboro: '#dcdcdc', ghostwhite: '#f8f8ff', gold: '#ffd700', goldenrod: '#daa520',
  gray: '#808080', grey: '#808080', green: '#008000', greenyellow: '#adff2f',
  honeydew: '#f0fff0', hotpink: '#ff69b4', indianred: '#cd5c5c', indigo: '#4b0082',
  ivory: '#fffff0', khaki: '#f0e68c', lavender: '#e6e6fa', lavenderblush: '#fff0f5',
  lawngreen: '#7cfc00', lemonchiffon: '#fffacd', lightblue: '#add8e6', lightcoral: '#f08080',
  lightcyan: '#e0ffff', lightgoldenrodyellow: '#fafad2', lightgray: '#d3d3d3',
  lightgrey: '#d3d3d3', lightgreen: '#90ee90', lightpink: '#ffb6c1', lightsalmon: '#ffa07a',
  lightseagreen: '#20b2aa', lightskyblue: '#87cefa', lightslategray: '#778899',
  lightslategrey: '#778899', lightsteelblue: '#b0c4de', lightyellow: '#ffffe0',
  lime: '#00ff00', limegreen: '#32cd32', linen: '#faf0e6', magenta: '#ff00ff',
  maroon: '#800000', mediumaquamarine: '#66cdaa', mediumblue: '#0000cd',
  mediumorchid: '#ba55d3', mediumpurple: '#9370db', mediumseagreen: '#3cb371',
  mediumslateblue: '#7b68ee', mediumspringgreen: '#00fa9a', mediumturquoise: '#48d1cc',
  mediumvioletred: '#c71585', midnightblue: '#191970', mintcream: '#f5fffa',
  mistyrose: '#ffe4e1', moccasin: '#ffe4b5', navajowhite: '#ffdead', navy: '#000080',
  oldlace: '#fdf5e6', olive: '#808000', olivedrab: '#6b8e23', orange: '#ffa500',
  orangered: '#ff4500', orchid: '#da70d6', palegoldenrod: '#eee8aa', palegreen: '#98fb98',
  paleturquoise: '#afeeee', palevioletred: '#db7093', papayawhip: '#ffefd5',
  peachpuff: '#ffdab9', peru: '#cd853f', pink: '#ffc0cb', plum: '#dda0dd',
  powderblue: '#b0e0e6', purple: '#800080', rebeccapurple: '#663399', red: '#ff0000',
  rosybrown: '#bc8f8f', royalblue: '#4169e1', saddlebrown: '#8b4513', salmon: '#fa8072',
  sandybrown: '#f4a460', seagreen: '#2e8b57', seashell: '#fff5ee', sienna: '#a0522d',
  silver: '#c0c0c0', skyblue: '#87ceeb', slateblue: '#6a5acd', slategray: '#708090',
  slategrey: '#708090', snow: '#fffafa', springgreen: '#00ff7f', steelblue: '#4682b4',
  tan: '#d2b48c', teal: '#008080', thistle: '#d8bfd8', tomato: '#ff6347',
  turquoise: '#40e0d0', violet: '#ee82ee', wheat: '#f5deb3', white: '#ffffff',
  whitesmoke: '#f5f5f5', yellow: '#ffff00', yellowgreen: '#9acd32',
};

// Props whose values are a single <color> (CSS Color 4: interpolated in
// Oklab). `background` counts only when the whole value parses as one
// color; shorthands with layers/urls fall back to a stepwise hold.
export const COLOR_PROPS = new Set([
  'color', 'background', 'background-color',
  'border-color', 'border-top-color', 'border-right-color',
  'border-bottom-color', 'border-left-color',
  'outline-color', 'stroke', 'fill', 'stop-color', 'flood-color',
  'lighting-color', 'column-rule-color', 'text-decoration-color', 'caret-color',
]);

function hexToRgba(hex) {
  let h = hex.replace(/^#/, '');
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
  if (h.length !== 6 && h.length !== 8) return null;
  const n = parseInt(h, 16);
  if (!Number.isFinite(n)) return null;
  const r = (n >>> (h.length === 8 ? 24 : 16)) & 255;
  const g = (n >>> (h.length === 8 ? 16 : 8)) & 255;
  const b = (n >>> (h.length === 8 ? 8 : 0)) & 255;
  const a = h.length === 8 ? (n & 255) / 255 : 1;
  return [r / 255, g / 255, b / 255, a];
}

function numOrPct(s, scale) {
  s = s.trim();
  if (s.endsWith('%')) {
    const v = Number(s.slice(0, -1));
    return Number.isFinite(v) ? (v / 100) * scale : null;
  }
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
}

function hueToDeg(s) {
  s = s.trim().toLowerCase();
  if (s.endsWith('turn')) { const v = Number(s.slice(0, -4)); return Number.isFinite(v) ? v * 360 : null; }
  if (s.endsWith('rad')) { const v = Number(s.slice(0, -3)); return Number.isFinite(v) ? (v * 180) / Math.PI : null; }
  if (s.endsWith('grad')) { const v = Number(s.slice(0, -4)); return Number.isFinite(v) ? v * 0.9 : null; }
  const v = Number(s.replace(/deg$/, ''));
  return Number.isFinite(v) ? v : null;
}

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = Math.min(1, Math.max(0, s));
  l = Math.min(1, Math.max(0, l));
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
  return [r + m, g + m, b + m];
}

// parseCssColor: '#rgb' / rgb() / hsl() / named keyword → [r, g, b, a]
// (0–1 sRGB + alpha), or null when it isn't a concrete color.
export function parseCssColor(v) {
  if (typeof v !== 'string') return null;
  const s = v.trim().toLowerCase();
  if (!s) return null;
  if (s === 'transparent') return [0, 0, 0, 0];
  if (s[0] === '#') return hexToRgba(s);
  if (Object.hasOwn(NAMED_COLORS, s)) return hexToRgba(NAMED_COLORS[s]);
  let m = /^(rgba?|hsla?)\(\s*(.+?)\s*\)$/.exec(s);
  if (!m) return null;
  const fn = m[1], body = m[2];
  // Space syntax: 'r g b / a' or 'r g b'; comma syntax: 'r, g, b[, a]'.
  let parts, alpha = 1;
  if (body.includes(',')) {
    parts = body.split(',').map((p) => p.trim());
    if (parts.length === 4) {
      alpha = parts[3].endsWith('%') ? numOrPct(parts[3], 1) : Number(parts[3]);
      if (!Number.isFinite(alpha)) return null;
      parts = parts.slice(0, 3);
    }
    if (parts.length !== 3) return null;
  } else {
    const [front, slash] = body.split('/').map((p) => (p || '').trim());
    if (slash !== undefined && slash !== '') {
      alpha = numOrPct(slash, 1);
      if (!Number.isFinite(alpha)) return null;
    }
    parts = front.split(/\s+/);
    if (parts.length !== 3) return null;
  }
  if (fn[0] === 'r') {
    const c = parts.map((p) => numOrPct(p, 255));
    if (c.some((x) => x === null)) return null;
    return [c[0] / 255, c[1] / 255, c[2] / 255, Math.min(1, Math.max(0, alpha))];
  }
  const h = hueToDeg(parts[0]);
  const sl = [numOrPct(parts[1], 1), numOrPct(parts[2], 1)];
  if (h === null || sl.some((x) => x === null)) return null;
  const [r, g, b] = hslToRgb(h, sl[0], sl[1]);
  return [r, g, b, Math.min(1, Math.max(0, alpha))];
}

const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const linearToSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

function rgbToOklab([r, g, b]) {
  r = srgbToLinear(r); g = srgbToLinear(g); b = srgbToLinear(b);
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const mm = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
  const lp = Math.cbrt(l), mp = Math.cbrt(mm), sp = Math.cbrt(s);
  return [
    0.2104542553 * lp + 0.7936177850 * mp - 0.0040720468 * sp,
    1.9779984951 * lp - 2.4285922050 * mp + 0.4505937099 * sp,
    0.0259040371 * lp + 0.7827717662 * mp - 0.8086757660 * sp,
  ];
}

function oklabToRgb([L, a, b]) {
  const lp = L + 0.3963377774 * a + 0.2158037573 * b;
  const mp = L - 0.1055613458 * a - 0.0638541728 * b;
  const sp = L - 0.0894841775 * a - 1.2914855480 * b;
  const l = lp * lp * lp, m = mp * mp * mp, s = sp * sp * sp;
  return [
    linearToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s),
  ];
}

// mixColor(c0, c1, t): two parseCssColor() tuples (or null) → css color
// string, lerped in Oklab with a linear alpha. Either side null (var(),
// gradients, unknown keywords) → stepwise hold, like non-numeric tracks.
export function mixColor(c0, c1, t) {
  if (!c0 || !c1) return null;
  const tC = Math.min(1, Math.max(0, t));
  const L0 = rgbToOklab(c0), L1 = rgbToOklab(c1);
  const L = [0, 1, 2].map((i) => L0[i] + (L1[i] - L0[i]) * tC);
  const [r, g, b] = oklabToRgb(L).map((x) => Math.min(1, Math.max(0, x)));
  const R = Math.round(r * 255), G = Math.round(g * 255), B = Math.round(b * 255);
  const A = Math.round((c0[3] + (c1[3] - c0[3]) * tC) * 1000) / 1000;
  return A >= 1 ? `rgb(${R}, ${G}, ${B})` : `rgba(${R}, ${G}, ${B}, ${A})`;
}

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
  // Colour props return canonical rgb()/rgba() even at clamped keys, so
  // play() output has one type per prop (authored '#f00' in, 'rgb(…)' out).
  const canon = (v) => {
    if (!COLOR_PROPS.has(track.prop)) return v;
    const m = mixColor(parseCssColor(v), parseCssColor(v), 0);
    return m === null ? v : m;
  };
  if (u <= first[0]) return canon(first[1]);
  if (u >= last[0]) return canon(last[1]);
  for (let i = 1; i < keys.length; i++) {
    const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
    if (u <= t1) {
      const frac = t1 > t0 ? (u - t0) / (t1 - t0) : 1;
      const e = easingFn(segmentEasing(track, t0), Math.max(t1 - t0, 1e-9) * duration)(frac);
      // Colour props (stroke, border-color, color, background…): lerp in
      // Oklab like browsers do; single-var()/gradient endpoints can't
      // resolve without a DOM, so they hold stepwise like other
      // non-numeric tracks.
      if (COLOR_PROPS.has(track.prop)) {
        const mixed = mixColor(parseCssColor(v0), parseCssColor(v1), e);
        if (mixed !== null) return mixed;
        return frac >= 1 ? v1 : v0;
      }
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
// yield {}. Values are numbers in each track's unit, except colour props
// (stroke, border-color, color, background, …), which yield `rgb()/rgba()`
// strings lerped in Oklab like browsers.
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
