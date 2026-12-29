// Named anchors: one source of truth for where things are on screen.
// Drawing code names each target where it draws it; cursors, ink, underlines and checks read the
// record instead of retyping coordinates. Rects are in canvas pixels, through the CURRENT transform
// (camera, scale, scroll, rotation → axis-aligned bounding box), so they match what was painted.
//
//   const L = createLayout();
//   function draw(t) { L.begin(t); … L.anchor(g, 'unlock', x, y, w, h); … }
//   window.ready = (async () => { …fonts…; await L.prepare(draw, CLICKS.map((c) => c.t)); })();
//   const target = L.at('unlock', 24.0);   // { x, y, w, h, cx, cy } as drawn at t = 24.0
//   window.LAYOUT = L;                       // check.mjs reads it
//
// prepare() draws the film once at each listed time before the first seek and caches the anchors.
// That's deterministic, so the film stays a pure function of t and parallel rendering stays safe.

// Local rect (x, y, w, h) through matrix m ({a,b,c,d,e,f}) → axis-aligned rect.
export function boxThrough(m, x, y, w, h) {
  const pts = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([px, py]) => [m.a * px + m.c * py + m.e, m.b * px + m.d * py + m.f]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

// --- clips: convex polygons in screen pixels ---
const through = (m, [x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
const side = ([ax, ay], [bx, by], [px, py]) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);

// A clip shape as corner points: { x, y, w, h, r? } (rounded corners measured as square), { cx, cy, r } or { points } (convex).
function shapePoints(s) {
  if (Array.isArray(s.points) && s.points.length > 2) return s.points;
  if ([s.cx, s.cy, s.r].every(Number.isFinite)) return Array.from({ length: 64 }, (_, i) => [s.cx + s.r * Math.cos(i * Math.PI / 32), s.cy + s.r * Math.sin(i * Math.PI / 32)]);
  if ([s.x, s.y, s.w, s.h].every(Number.isFinite)) return [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w, s.y + s.h], [s.x, s.y + s.h]];
  throw new Error('L.clip: shape must be { x, y, w, h, r? }, { cx, cy, r } or { points: [[x, y], …] }');
}
// The shape on screen, wound so that inside is always side() >= 0 (a mirrored transform flips it).
function clipPolygon(m, shape) {
  const pts = shapePoints(shape).map((p) => through(m, p)), n = pts.length;
  const turns = pts.map((p, i) => side(p, pts[(i + 1) % n], pts[(i + 2) % n]));
  if (turns.some((v) => v > 1e-6) && turns.some((v) => v < -1e-6)) throw new Error('L.clip: points must be convex (split the shape into convex parts)');
  return turns.some((v) => v < -1e-6) ? pts.reverse() : pts;
}
// Part of polygon `poly` inside convex `clip` (Sutherland-Hodgman).
function cutPolygon(poly, clip) {
  let out = poly;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i], b = clip[(i + 1) % clip.length], src = out;
    out = [];
    src.forEach((p, k) => {
      const q = src[(k + 1) % src.length], sp = side(a, b, p), sq = side(a, b, q);
      if (sp >= 0) out.push(p);
      if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) { const f = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); }
    });
  }
  return out;
}
function bounds(poly) {
  if (poly.length < 3) return { x: 0, y: 0, w: 0, h: 0 };
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys);
  const w = Math.max(...xs) - x, h = Math.max(...ys) - y;
  return w < 1 || h < 1 ? { x, y, w: 0, h: 0 } : { x, y, w, h };   // under a pixel: nothing readable painted
}
// What is visible of an anchor: its own rect, or the part its clips leave (w = h = 0 when fully hidden).
export const seen = (a) => a.vis ?? a;

export const inside = (p, r, pad = 0) => p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad;
export const contains = (outer, r, pad = 0.5) =>
  r.x >= outer.x - pad && r.y >= outer.y - pad && r.x + r.w <= outer.x + outer.w + pad && r.y + r.h <= outer.y + outer.h + pad;

// Text box from the context's current font, alignment and baseline (what fillText would paint).
export function textRect(g, str, x, y) {
  const m = g.measureText(str);
  const left = x - m.actualBoundingBoxLeft, top = y - m.actualBoundingBoxAscent;
  return [left, top, m.actualBoundingBoxLeft + m.actualBoundingBoxRight, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent];
}

export function createLayout() {
  let live = new Map(), now = 0, preparing = false, clips = [], covers = 0;
  const cache = new Map();   // t → Map(name → anchor)
  const key = (t) => t.toFixed(4);

  const L = {
    // Start a frame: forget the previous frame's anchors.
    begin(t) { live = new Map(); now = t; clips = []; covers = 0; },

    // Clip to a shape while draw() runs, so checks see only what is visible. Use it instead of g.save() + g.clip():
    //   L.clip(g, { x, y, w, h }, () => { g.translate(0, (1 - rise) * h); L.text(g, 'title', …); g.fillText(…); });
    // Shapes: { x, y, w, h, r? }, { cx, cy, r }, { points } (convex), in the current transform. Clips nest.
    // An anchor drawn inside keeps its full box (at() and the cursor read that) and gets `vis`, the visible part.
    // { cover: true }: the clipped scene paints its own opaque background over what was drawn before (a flood, a drain,
    // a slash wipe). Earlier anchors wholly under it count as hidden, and nothing in it collides with what is under it.
    clip(g, shape, draw, { cover = false } = {}) {
      const poly = clipPolygon(g.getTransform(), shape), id = cover ? ++covers : 0;
      if (cover) for (const a of live.values()) {
        if (!(a.w > 0 && a.h > 0)) continue;
        (a.under ??= []).push(id);
        const v = seen(a), corners = [[v.x, v.y], [v.x + v.w, v.y], [v.x, v.y + v.h], [v.x + v.w, v.y + v.h]];
        if (corners.every((p) => poly.every((q, i) => side(q, poly[(i + 1) % poly.length], p) >= 0))) a.vis = { x: v.x, y: v.y, w: 0, h: 0 };
      }
      g.save();
      clips.push({ poly, id });
      try {
        g.beginPath();
        if (shape.points) { shape.points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }
        else if (shape.cx !== undefined) g.arc(shape.cx, shape.cy, shape.r, 0, Math.PI * 2);
        else if (shape.r) g.roundRect(shape.x, shape.y, shape.w, shape.h, shape.r);
        else g.rect(shape.x, shape.y, shape.w, shape.h);
        g.clip();
        return draw();
      } finally { clips.pop(); g.restore(); }
    },

    // Name a rect drawn in the current transform. opts: { parent: 'name', bleed: true, solid: true }
    // parent = this must sit inside that anchor (labels in chips, text in cards).
    // bleed  = allowed past the frame edge (marquees, walls).
    // solid  = nothing else solid may sit on it (text is always solid): check.mjs reports collisions.
    anchor(g, name, x, y, w, h, opts = {}) {
      const m = g.getTransform();
      const r = { name, ...boxThrough(m, x, y, w, h), parent: opts.parent ?? null, bleed: !!opts.bleed, solid: !!opts.solid };
      if (clips.length && w > 0 && h > 0) {
        const quad = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map((p) => through(m, p));
        r.vis = bounds(clips.reduce((poly, c) => cutPolygon(poly, c.poly), quad));
        const on = clips.filter((c) => c.id).map((c) => c.id);
        if (on.length) r.on = on;
      }
      live.set(name, r);
      return r;
    },
    // Same, for a point (the cursor tip): w = h = 0.
    point(g, name, x, y, opts) { return L.anchor(g, name, x, y, 0, 0, opts); },
    // Same, for text about to be drawn with fillText(str, x, y) under the current font.
    // opts.align / opts.baseline set g.textAlign / g.textBaseline first (and leave them set), so the box is measured
    // with the alignment the following fillText uses. Without them, set alignment BEFORE calling L.text.
    text(g, name, str, x, y, opts = {}) {
      if (opts.align) g.textAlign = opts.align;
      if (opts.baseline) g.textBaseline = opts.baseline;
      return L.anchor(g, name, ...textRect(g, str, x, y), { ...opts, solid: true });
    },

    async prepare(draw, times) {
      preparing = true;   // frames drawn here are measured, never shown: at() may be asked before it can answer
      try { for (const t of times) { draw(t); cache.set(key(t), live); } } finally { preparing = false; }
      live = new Map();
    },
    // An anchor as drawn at time t (t must have been prepared). Throws loudly: a missing target
    // is a bug, never a silent (0, 0).
    at(name, t) {
      const frame = cache.get(key(t));
      if (!frame && preparing) return { name, x: 0, y: 0, w: 0, h: 0, cx: 0, cy: 0 };
      if (!frame) throw new Error(`layout: t=${t} was not prepared (add it to L.prepare)`);
      const r = frame.get(name);
      if (!r) throw new Error(`layout: no anchor "${name}" drawn at t=${t} (have: ${[...frame.keys()].join(', ') || 'none'}). `
        + `If it hands off at exactly t (hidden by \`t >= ${t}\`), hand off strictly after it (\`t > ${t}\`) or click later.`);
      return r;
    },
    // This frame's anchors (for check.mjs).
    live: () => [...live.values()],
    get t() { return now; },
  };
  return L;
}

// Word wrap with the context's current font. Returns lines with their character range in `text`,
// so annotations (underlines, highlights) can follow a phrase across line breaks.
export function wrap(g, text, maxW) {
  const lines = [];
  const words = [...text.matchAll(/\S+/g)];
  let cur = null;
  for (const w of words) {
    const start = w.index, end = w.index + w[0].length;
    if (cur && g.measureText(text.slice(cur.start, end)).width <= maxW) { cur.end = end; continue; }
    if (cur) lines.push(cur);
    cur = { start, end };
  }
  if (cur) lines.push(cur);
  return lines.map((l) => ({ ...l, text: text.slice(l.start, l.end), w: g.measureText(text.slice(l.start, l.end)).width }));
}

// Where a phrase sits in wrapped lines: one span per line it touches, x relative to the line start.
// `phrase` is a string (first occurrence) or a [start, end) character range. Throws if not found.
export function spans(g, text, lines, phrase) {
  let [a, b] = Array.isArray(phrase) ? phrase : [text.indexOf(phrase), text.indexOf(phrase) + phrase.length];
  if (a < 0) throw new Error(`spans: "${phrase}" not in text`);
  const out = [];
  lines.forEach((l, line) => {
    const s = Math.max(a, l.start), e = Math.min(b, l.end);
    if (s >= e) return;
    const x0 = g.measureText(text.slice(l.start, s)).width;
    out.push({ line, x0, x1: x0 + g.measureText(text.slice(s, e)).width });
  });
  return out;
}

// The frame in design units (origin at the centre, K = design → screen scale). Content stays in the
// 1080 safe box; anything meant to reach the frame edge (marquees, walls, wipes) is sized from these,
// never from the content box, so it bleeds in every format. Anchor it with { bleed: true }.
//   const F = frameExtents(W, H);
//   const m = F.across(40);   g.fillRect(m.x, y, m.w, 90);   // a marquee 40 units past both side edges
export function frameExtents(W, H, K = Math.min(W, H) / 1080) {
  const EX = W / 2 / K, EY = H / 2 / K;
  return {
    K, EX, EY, left: -EX, right: EX, top: -EY, bottom: EY, width: 2 * EX, height: 2 * EY,
    across: (pad = 0) => ({ x: -EX - pad, w: 2 * (EX + pad) }),   // full width, plus `pad` past each edge
    down: (pad = 0) => ({ y: -EY - pad, h: 2 * (EY + pad) }),     // full height, plus `pad` past each edge
  };
}
