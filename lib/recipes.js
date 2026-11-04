// Scene recipes: moves that already worked in our films, as pure functions of t, in design units, anchored for check.mjs.
// See them at docs/recipes/sheet.png. Regenerate with `node shots.mjs contact --dir docs/recipes`.
//
// Starting points, never finished scenes. Change the words, sizes, timing and colours, and say in the shotlist which you
// adapted. Two films built from the same recipes at the same settings look like one template, which is the thing to avoid.
//
//   t is local to the scene, in seconds (0 = the scene starts). `sink` and `out` are spring progress you drive yourself,
//   so an exit can land on your beat grid: spring(t - EXIT, 220, 30).
//   Every word goes through g.fillText at its real place, with L.text while it is at rest.
import { spring, track, clamp } from './motion.js';
import { flood, covered, fitText } from './transitions.js';

// Portfolio's mtext. One line rises through its own mask and sinks back into it. Never a fade.
// rise, sink: spring progress 0→1. Set g.font and g.fillStyle first (or pass font, color).
export function maskedLine(g, L, name, str, x, y, { size, rise = 1, sink = 0, font, color, align = 'left', solid = true } = {}) {
  if (rise <= 0.001 || sink >= 0.999) return;
  g.save();
  if (font) g.font = font.replace('{size}', size);
  if (color) g.fillStyle = color;
  g.textAlign = align; g.textBaseline = 'alphabetic';
  const h = size * 1.28, w = g.measureText(str).width + size;
  const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w + size / 2 : x - size / 2;
  g.beginPath(); g.rect(left, y - size * 0.98, w, h); g.clip();
  const dy = (1 - rise) * h - sink * h;
  if (solid && rise > 0.995 && sink < 0.005) L.text(g, name, str, x, y, { align, baseline: 'alphabetic' });
  g.fillText(str, x, y + dy);
  g.restore();
}

// Chris Dev's and portfolio's typing. One glyph per `per` seconds (use your 32nd note), a caret that stops at the end.
// Returns the time typing ends, so the next beat can land on it.
export function typeOn(g, L, name, str, t, x, y, { size, per = 0.06, font, color, caret }) {
  const n = clamp(Math.floor(t / per), 0, str.length), shown = str.slice(0, n);
  g.save();
  if (font) g.font = font.replace('{size}', size);
  if (color) g.fillStyle = color;
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  // The anchor is the whole line from the first glyph: the room it will take, so a collision shows before it happens.
  L.text(g, name, str, x, y, { align: 'left', baseline: 'alphabetic' });
  if (n > 0) g.fillText(shown, x, y);
  if (t >= 0) {
    g.fillStyle = caret ?? g.fillStyle;
    g.fillRect(x + g.measureText(shown).width + size * 0.06, y - size * 0.8, Math.max(4, size * 0.07), size * 0.96);
  }
  g.restore();
  return str.length * per;
}

// Portfolio's WEB. and Unburn's flood: the object the eye is on grows past every edge and becomes the background, then one
// word fills the width with a tiny companion line under it. from: { x, y, r } the object it grows out of.
// Draw the old scene first. Returns { covered }: once true, stop drawing the old scene.
export function floodWord(g, L, F, t, { from, color, ink, word, sub, font, subFont, subSize = 40, width = 0.86, name = 'flood', k = 150, d = 24, sink = 0, wordAt = 0.45 }) {
  const p = spring(t, k, d);
  flood(g, p, F, from.x, from.y, color, from.r ?? 0);
  if (!covered(p)) return { covered: false };
  g.save();
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = ink;
  const size = fitText(g, word, F.width * width, font);
  const y = size * 0.3;
  maskedLine(g, L, `${name}.word`, word, 0, y, { size, rise: spring(t - wordAt, 170, 26), sink, align: 'center' });
  if (sub) maskedLine(g, L, `${name}.sub`, sub, 0, y + size * 0.28 + subSize, { size: subSize, font: subFont, color: ink, rise: spring(t - wordAt - 0.3, 170, 26), sink, align: 'center' });
  g.restore();
  return { covered: true };
}

// Portfolio's swing. The word multiplied into a wall that bleeds off every edge, rows stepping in opposite directions.
// Rows are sized from the frame, not a box. steps: [time, …] when it steps one letter (speed these up for the loudest bar).
// colors: [a, b] for alternate rows. in, out: stagger rows in from the middle and back out.
export function typeWall(g, L, F, t, { word, font, size, steps, colors, pitch = 0.98, name = 'wall', out = -1 }) {
  const { EX, EY } = F;
  g.save();
  g.font = font.replace('{size}', size); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const row = `${word}  `, period = g.measureText(row).width, stepW = period / row.length;
  const moved = track(t, [[0, 0], ...steps.map((s, i) => [s, i + 1])], 380, 36), gap = size * pitch;
  const rows = Math.ceil(EY / gap) + 1, stag = 0.03;
  for (let d = -rows; d <= rows; d++) {
    const y = d * gap + size * 0.36, ad = Math.abs(d);
    const p = spring(t - ad * stag, 260, 30), sink = out < 0 ? 0 : spring(t - out - (rows - ad) * stag * 0.5, 260, 30);
    if (p <= 0.001 || sink >= 0.999) continue;
    const dir = d % 2 ? 1 : -1, shift = (((dir * moved * stepW) % period) + period) % period;
    g.save();
    g.beginPath(); g.rect(-EX - 10, y - size * 0.86, 2 * EX + 20, gap); g.clip();
    g.translate(0, (1 - p) * gap - sink * gap);
    g.fillStyle = colors[ad % 2];
    for (let x = -EX - period * 2 + shift; x < EX + period; x += period) g.fillText(row, x, y);
    if (p > 0.995 && sink < 0.005) L.anchor(g, `${name}.${d}`, -EX, y - size * 0.74, 2 * EX, size * 0.74, { bleed: true });
    g.restore();
  }
  g.restore();
}

// Portfolio's project stack. Cards turn over in place on their middle line, one per beat, and never fly across the frame.
// flips: [time, …]. drawFace(k): draws card k around (0, 0), and only one face is ever drawn (one owner per moment).
// Translate to where the card sits before calling. Returns the face showing.
export function riffle(g, t, flips, drawFace) {
  let k = 0, q = 1;
  flips.forEach((ft, i) => {
    const p = spring(t - ft + 0.04, 600, 49);
    if (p >= 0.5) k = i + 1;
    if (p > 0 && p < 0.999) q = Math.abs(1 - 2 * p);
  });
  if (q > 0.01) { g.save(); g.scale(1, q); drawFace(k, q > 0.999); g.restore(); }
  return k;
}

// Portfolio's "4 YEARS". A small number rolls up to its value on a ramp that lands exactly, then scales until it fills the
// frame, with its unit beside it and a tiny line under it. at: when it starts to grow. Everything else should already be gone.
export function statFill(g, L, F, t, { value, from = 0, rollEnd = 0.8, at = 1, unit, sub, font, subFont, ink, accent, small = 120, width = 0.74, name = 'stat', subSize = 40, sink = 0 }) {
  const land = clamp(t / rollEnd), eased = 1 - (1 - land) ** 3, v = Math.round(from + (value - from) * eased);
  const shown = String(v), grow = spring(t - at, 170, 22);
  g.save();
  g.textBaseline = 'alphabetic'; g.textAlign = 'center'; g.fillStyle = accent;
  const big = fitText(g, String(value), F.width * width, font), size = small + (big - small) * grow, y = size * 0.34;
  maskedLine(g, L, `${name}.n`, shown, 0, y, { size, font, color: accent, rise: spring(t, 260, 30), sink, align: 'center', solid: grow > 0.995 });
  const after = spring(t - at - 0.3, 170, 26);
  if (unit) maskedLine(g, L, `${name}.unit`, unit, 0, y + big * 0.16 + subSize * 2.1, { size: subSize * 2.1, font, color: ink, rise: after, sink, align: 'center' });
  if (sub) maskedLine(g, L, `${name}.sub`, sub, 0, y + big * 0.16 + subSize * 4, { size: subSize, font: subFont, color: ink, rise: spring(t - at - 0.5, 170, 26), sink, align: 'center' });
  g.restore();
}

// Chris Dev's and portfolio's "shrink before the burst". The whole scene collapses into the motif's rect instead of leaving the frame.
// p: spring progress 0→1. to: { x, y, s } where it ends and how big. draw(): the scene, drawn as usual.
export function shrinkInto(g, p, to, draw) {
  if (p >= 0.999) return;
  g.save();
  g.translate(to.x * p, to.y * p);
  const s = 1 + (to.s - 1) * p;
  g.scale(s, s);
  draw();
  g.restore();
}
