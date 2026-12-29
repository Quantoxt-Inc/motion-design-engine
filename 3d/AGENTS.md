# 3D jobs: rules

You are building one 3D object in `3d/jobs/<job>/`. These rules replace the film rules in the root `AGENTS.md`.

## Engine and job
- Only write inside your job folder. `3d/lib/`, the tools, `lib/`, `studio/`, `pge/` and `brands/` are read-only to you, even
  for a one-line fix. Found an engine bug? Log it in `docs/bug-docs.md` (symptom, cause, proposed fix, `open`), work around it, and say so.
- Your job: `object.js` (the object), `job.json` (outputs, looks, views, loop), `content.json` (words and brand colours),
  `assets/` (logo, textures; `assets/refs/` for inspirations, never shipped), `docs/`, `out/`.

## The contract
`object.js` exports one function. It may be async.

```js
export default function build({ THREE, kit, root, look, color, content, asset, still }) {
  // add meshes to root
  return { fit, loop, live, tap }
}
```

- `fit: { width, height }`: the world size that must always stay in frame, moves included.
- `loop(phase)`: the idle motion. `phase` runs 0 to 1, and 1 must look exactly like 0. It is a pure function: set every value from
  `phase`, never add to the last one. No clocks, no `Math.random` (use `kit.rng(seed)`).
- `live({ dt, time, pointer, drag, still })`: runs after `loop` on live frames only. `pointer` is -1 to 1, `drag.dx/dy` is movement since
  the last frame. This one may remember things. Move other groups than `loop` does, so the two never fight.
- `tap()`: a click, a tap, Space or Enter.
- `still` is true when the visitor asked for reduced motion: nothing may move by itself, and a tap jumps to its end state.
- Use the `THREE` you are given. For anything else, `import` from `three/addons/…`.
- Load files with `asset('logo.svg')`. Every colour and word comes from `content.json`: `color('brand')` reads one.

`kit` has `material(finish, options)` (chrome, gold, satin, clay, plastic, glass), `letters`, `fromSvg`, `plate`, `roundedRect`,
`roundedProfile`, `smooth`, `ease`, `rng`. A logo always goes through `fromSvg`, never redrawn by eye.

## job.json
- `outputs`: any of `images`, `video`, `interactive`. Build only what is listed.
- `looks`: `{ name, material, color, options }`. `color` is a name from `content.json` or a hex. Offer three that really differ.
- `views`: `{ name, turn, tilt, roll }` in degrees. The first one is the resting pose of the live piece.
- `image`: `{ w, h, sizes }` (proportions, then pixel sizes of the long side). `loop`: `{ seconds, fps, w, h }`.
- `background`: a colour name or hex. `shadow: false` removes the ground shadow. `budget` raises a limit: say why in `docs/review_log.md`.

## Look
- Chunky and simple. Thick edges, generous bevels, one clear silhouette that reads at 64px.
- Shiny finishes need curved or bevelled faces: a large flat face shows one flat grey.
- One idea per object. At most two finishes. The brand colour goes on the object or the background, not both.
- Real weight: things that move have a wind-up, a landing and a small settle.
- No glow, no particles, no floating decoration that has no job.
- Take the grammar of an inspiration (its note says which part), never its content.

## The loop
1. Read `docs/brief.md` and every file in `assets/refs/`. List what is unclear as questions, and ask before building.
2. Build the object at rest. `render.mjs --looks`, open `out/looks.png`, fix, repeat. Then **stop: the human picks the look**. Never run `approve.mjs`.
3. Add `loop`, then `live` and `tap` if interactive is wanted. `render.mjs --loop`, open `out/loop.png`.
4. `check.mjs` until it passes.
5. Score 1 to 10 from the rendered pictures: silhouette at 64px, material, lighting, motion weight, match to the brief. Fix the 3 worst.
   Repeat until all are 8 or more. Log each round in `docs/review_log.md`.
6. `export.mjs`. Watch the preview film, open `interactive/index.html` over HTTP, then tell the human it is ready.
