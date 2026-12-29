// Geometry checks over a film's anchors (lib/layout.js). Pure: frames in, failures out. Used by check.mjs.
//
// frames: [{ t, anchors: [{ name, x, y, w, h, parent, bleed }] }] sampled at `fps`.
// clicks: [{ t, target }] from window.EVENTS.clicks. frame = { w, h } canvas size.
//
// Failures:
//   click-target   the cursor tip isn't inside the target as drawn at the click time
//   click-moving   the cursor is still travelling at the click (it should land ≥0.4s early)
//   click-missing  a click without a target name, or its target/cursor wasn't drawn then
//   overflow       a child sticks out of its parent for ≥ `persist` seconds (text out of a chip)
//   collision      two solid anchors (every L.text, plus { solid: true }) overlap for ≥ `persist` seconds,
//                  unless one contains the other through the parent chain (a label in its chip)
//   clipped        text at rest with ≥10% of its width or height cut off by its L.clip (not bleed)
//   off-frame      an anchor is cut by the frame edge for ≥ `edge` seconds (not bleed; entries cross it briefly)
//   streak         an anchor moves so fast that the renderer's motion blur (film fps × sub snapshots a second)
//                  shows it as separate see-through copies instead of one smooth smear: more than `gap` px
//                  (at 1080 on the short side) between snapshots. Needs blur: { fps, sub }.
//   choreo-easing  one anchor enters at wildly different speeds across the film (max peak > 3× min peak):
//                  mixed easings read as a mistake, not variety.
// Anchors drawn inside L.clip are judged by their visible part (`vis`); speeds use the full box.
// Passing through an edge or a parent briefly (entries, exits, swaps) is motion, not a bug: only
// states that last are reported.
import { inside, contains, seen as visible } from './layout.js';

export function check(frames, { clicks = [], frame, fps, cursor = 'cursor', persist = 0.3, edge = 0.6, settle = 0.1, still = 0.01, overlap = 2, blur = null, gap = 24 }) {
  const failures = [];
  const at = (t) => frames.reduce((best, f) => (Math.abs(f.t - t) < Math.abs(best.t - t) ? f : best), frames[0]);
  const get = (f, name) => f.anchors.find((a) => a.name === name);

  for (const c of clicks) {
    const t = typeof c === 'number' ? c : c.t, target = typeof c === 'number' ? null : c.target;
    if (!target) { failures.push({ kind: 'click-missing', t, msg: `click at ${t}s has no target: use { t, target: '<anchor>' }` }); continue; }
    const f = at(t), tip = get(f, cursor), full = get(f, target), box = full && visible(full);
    if (!tip || !box) { failures.push({ kind: 'click-missing', t, msg: `at ${t}s ${!tip ? `no "${cursor}" anchor` : ''}${!tip && !box ? ' and ' : ''}${!box ? `no "${target}" anchor` : ''} was drawn` }); continue; }
    if (full.vis && !(box.w > 0 && box.h > 0)) {
      failures.push({ kind: 'click-target', t, msg: `click at ${t}s: "${target}" is hidden by a clip then` });
    } else if (!inside(tip, box)) {
      const dx = tip.x < box.x ? tip.x - box.x : tip.x > box.x + box.w ? tip.x - box.x - box.w : 0;
      const dy = tip.y < box.y ? tip.y - box.y : tip.y > box.y + box.h ? tip.y - box.y - box.h : 0;
      failures.push({ kind: 'click-target', t, msg: `click at ${t}s misses "${target}" by (${Math.round(dx)}, ${Math.round(dy)})px` });
    }
    const before = get(at(t - settle), cursor);
    const moved = before ? Math.hypot(tip.x - before.x, tip.y - before.y) : 0;
    if (moved > still * Math.min(frame.w, frame.h)) {
      failures.push({ kind: 'click-moving', t, msg: `cursor still moving at the ${t}s click (${Math.round(moved)}px in the last ${settle}s): land ≥0.4s before` });
    }
  }

  // Lasting states: overflow and off-frame, reported once per run with its start and length.
  const need = { streak: 1, clipped: Math.max(1, Math.round(persist * fps)), overflow: Math.max(1, Math.round(persist * fps)), collision: Math.max(1, Math.round(persist * fps)), 'off-frame': Math.max(1, Math.round(edge * fps)) };
  const runs = new Map();   // key → { kind, start, n, msg }
  const flush = (key, r) => { if (r.n >= need[r.kind]) failures.push({ kind: r.kind, t: r.start, dur: +(r.n / fps).toFixed(2), msg: r.msg, px: r.px }); runs.delete(key); };
  const grid = frames.filter((x) => x.grid !== false);
  const step = blur ? gap * Math.min(frame.w, frame.h) / 1080 : Infinity;   // px between blur snapshots, scaled to the frame
  const same = (p, q) => ['x', 'y', 'w', 'h'].every((d) => Math.abs(p[d] - q[d]) < 0.5);
  grid.forEach((f, k) => {
    const seen = new Set();
    const hit = (key, kind, msg, px = 0) => {
      seen.add(key);
      const r = runs.get(key);
      if (r) { r.n++; r.px = Math.max(r.px, px); } else runs.set(key, { kind, start: f.t, n: 1, msg, px });
    };
    for (const a of f.anchors) {
      const v = visible(a);
      if (a.vis && !(v.w > 0 && v.h > 0)) continue;   // fully hidden by its clip
      if (a.vis && a.solid && !a.bleed && (v.w < a.w * 0.9 || v.h < a.h * 0.9)) {
        const b = k ? get(grid[k - 1], a.name) : null;
        if (grid.length === 1 || (b && same(a, b) && same(v, visible(b))))
          hit(`v:${a.name}`, 'clipped', `"${a.name}" rests partly cut off by its clip (${Math.round(v.w)}×${Math.round(v.h)} of ${Math.round(a.w)}×${Math.round(a.h)}px visible; { bleed: true } if intended)`);
      }
      if (a.parent) {
        const p = get(f, a.parent);
        if (p && !contains(p, v)) hit(`o:${a.name}`, 'overflow', `"${a.name}" sticks out of "${a.parent}"`);
      }
      const cut = v.w + v.h > 0 && (v.x < -0.5 || v.y < -0.5 || v.x + v.w > frame.w + 0.5 || v.y + v.h > frame.h + 0.5);
      const gone = v.x + v.w <= 0 || v.y + v.h <= 0 || v.x >= frame.w || v.y >= frame.h;   // fully off: not visible, not a bug
      if (!a.bleed && cut && !gone) hit(`f:${a.name}`, 'off-frame', `"${a.name}" is cut by the frame edge (mark it { bleed: true } if intended)`);
    }
    const solid = f.anchors.filter((a) => a.solid && visible(a).w > 0 && visible(a).h > 0);
    const covers = (a, b) => a.on?.some((id) => b.under?.includes(id));   // a sits in an opaque scene drawn over b
    const kin = (a, b) => { for (let p = a.parent, n = 0; p && n < 20; p = get(f, p)?.parent, n++) if (p === b.name) return true; return false; };
    for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) {
      const a = solid[i], b = solid[j];
      if (kin(a, b) || kin(b, a) || covers(a, b) || covers(b, a)) continue;
      const p = visible(a), q = visible(b);
      const ox = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x), oy = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y);
      if (ox > overlap && oy > overlap) hit(`c:${a.name}|${b.name}`, 'collision', `"${a.name}" and "${b.name}" overlap (${Math.round(ox)}×${Math.round(oy)}px)`);
    }
    const prev = grid[k - 1];
    if (prev && blur) for (const a of f.anchors) {
      if (a.name === cursor || !(a.w > 0 && a.h > 0)) continue;
      const b = get(prev, a.name);
      if (!b) continue;
      const v = visible(a), onScreen = v.w > 0 && v.h > 0 && v.x + v.w > 0 && v.y + v.h > 0 && v.x < frame.w && v.y < frame.h;
      const per = Math.hypot(a.cx - b.cx, a.cy - b.cy) / ((f.t - prev.t) * blur.fps * blur.sub);
      if (onScreen && per > step) hit(`s:${a.name}`, 'streak', a.name, Math.round(per));
    }
    for (const [key, r] of runs) if (!seen.has(key)) flush(key, r);
  });
  for (const [key, r] of [...runs]) flush(key, r);
  // Choreography audit (HyperFrames animation-map pattern, reimplemented over anchors): every
  // entrance of the same anchor should use one easing. An anchor that slams in once and drifts
  // in the next time reads as a mistake, not variety. Compares peak speeds of distinct motion
  // runs; flags max/min > 3 (runs below the noise floor don't count).
  // Not entrances, so not counted: teleports (a swap re-creates the anchor across the frame —
  // a step over `teleport` px closes the run and starts a new one), blips (< 3 grid steps),
  // and ambient anchors (5+ runs: flicker/ember, not choreography).
  {
    const short = Math.min(frame.w, frame.h), noise = still * 2 * short, teleport = short * 0.25;
    const byName = new Map();
    for (const f of grid) for (const a of f.anchors) {
      if (!(a.w > 0 && a.h > 0)) continue;
      if (!byName.has(a.name)) byName.set(a.name, []);
      byName.get(a.name).push(f);
    }
    for (const [name, fs] of byName) {
      const goneAt = (k) => {
        const a = fs[k].anchors.find((x) => x.name === name);
        return !a || a.x + a.w <= 0 || a.y + a.h <= 0 || a.x >= frame.w || a.y >= frame.h;
      };
      const peaks = [];
      let peak = 0, len = 0, moving = false;
      const close = (k) => {
        // A run that ends off-frame is an exit (exits are fast by design) — not an entrance.
        if (moving && len >= 3) {
          let exit = false;
          for (let j = k; j < Math.min(fs.length, k + 15) && !exit; j++) exit = goneAt(j);
          if (!exit) peaks.push(peak);
        }
        peak = 0; len = 0; moving = false;
      };
      for (let k = 1; k < fs.length; k++) {
        const dt = fs[k].t - fs[k - 1].t;
        const a = fs[k].anchors.find((x) => x.name === name), b = fs[k - 1].anchors.find((x) => x.name === name);
        if (!a || !b) { close(k); continue; }   // scene cut: the anchor left and came back
        const d = Math.hypot(a.cx - b.cx, a.cy - b.cy), v = dt > 0 ? d / dt : 0;
        if (d > teleport) { close(k); continue; }   // a swap, not an easing
        if (v > noise / dt) { moving = true; peak = Math.max(peak, v); len++; }
        else close(k);
      }
      close(fs.length);
      if (peaks.length < 2 || peaks.length > 4) continue;
      const lo = Math.min(...peaks), hi = Math.max(...peaks);
      if (hi > 3 * lo) failures.push({ kind: 'choreo-easing', t: null, msg: `"${name}" enters at ${peaks.length} different speeds (fastest ${Math.round(hi)}px/s, slowest ${Math.round(lo)}px/s): use one easing for all its entrances` });
    }
  }
  // One streak line per moment: everything that smears within 0.25s of each other is one exit.
  const out = [];
  for (const f of failures.sort((a, b) => a.t - b.t)) {
    if (f.kind !== 'streak') { out.push(f); continue; }
    const g = out.findLast((x) => x.kind === 'streak' && f.t - x.t <= 0.25);
    if (g) { g.names.push(f.msg); g.px = Math.max(g.px, f.px); g.dur = +Math.max(g.dur, f.t + f.dur - g.t).toFixed(2); }
    else out.push({ ...f, names: [f.msg] });
  }
  for (const f of out) if (f.kind === 'streak') {
    f.msg = `${f.names.map((n) => `"${n}"`).join(', ')} jump up to ${f.px}px between blur snapshots and smear into separate copies: `
      + `turn into the next scene instead of flying off, or shorten/slow the move, or raise film.json "sub"`;
    delete f.names;
  }
  for (const f of out) delete f.px;
  return out;
}
