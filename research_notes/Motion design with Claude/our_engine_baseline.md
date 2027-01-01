# Our motion factory: engine baseline (as of 2026-11-04)

Method: files read only. Nothing was run, rendered or edited. `docs/LESSONS.md` and `node_modules` were not read. Paths are relative to the repo root (`/home/quantoxt/Documents/PROJECTS/MOTION DESIGN`). "grep" means I searched the named files myself, so absence claims rest on those patterns. Test counts and film results are what the files say, not re-verified.

## What primitives exist in lib/, and what is missing that a motion designer would expect?

### Takeaway
`lib/` is a small canvas-2D toolkit built around one curve (a closed-form spring), named anchors, and a handful of transitions and scene recipes, plus one Three.js device mockup. There is no curve editor, per-glyph text animator, camera rig, mask API, shader layer, audio-reactive helper, caption system or data-viz kit, and films hand-build what they need of those.

### Cited Findings

**What exists**
- Motion: `spring(t,k,d)` closed form, `track` (sum of one spring per key), `indicator`, `swapAlpha`, `loopT`, seeded `rng`, four presets (snappy, def, heavy, playful). All pure in t — [lib/motion.js:4-45](lib/motion.js).
- `spring()` uses the critical-damping formula for z > 1. Known and kept, because changing it would alter the frozen Quantoxt film's pixels — [docs/bug-docs.md:260-261](docs/bug-docs.md).
- Type: `odometer` with carry, `rollDigit`, `drawOdometer`, `swapText` (two labels on one spring inside one line clip) — [lib/type.js:7-44](lib/type.js).
- Transitions: `flood`, `drain`, `covered`, `coverRadius`, `fitText`, `wipe` (clock wedge), `blinds` + `blindsFor(energy)`, `dissolve` (seeded palette grid) — [lib/transitions.js:14-95](lib/transitions.js).
- Recipes: `maskedLine`, `typeOn`, `floodWord`, `typeWall`, `riffle`, `statFill`, `shrinkInto`, described as starting points, not finished scenes, because same settings read as one template — [lib/recipes.js:1-5, 15-131](lib/recipes.js).
- Device 3D: real phone, tablet or laptop from Three.js, rendered to its own WebGL canvas, then drawn on the 2D canvas. Screen image, shell, hemisphere + one shadow-casting key light, laptop lid hinge, pose cache so holds cost nothing — [lib/device.js:14-140](lib/device.js).
- Device cost: about 0.6s per drawn pose at 1400–1500px under SwiftShader, 240 poses per second of moving device at 60fps/sub 4, "not yet timed in a full film render" — [docs/patterns.md:48-51](docs/patterns.md). "Not yet used in a real film" — [docs/changelog.md:41](docs/changelog.md).
- Layout: `createLayout` anchors through the current transform (`anchor`, `point`, `text`, `prepare`, `at`), `wrap` + `spans` so annotations follow wrapped words, `frameExtents` for bleed. `L.at` throws on a missing target — [lib/layout.js:16-129](lib/layout.js).
- Cursor: `cursorAt` drives from anchors, unequal x/y stiffness for a curved path, `lead` 0.9s so it rests before the click; `ring`, `ripple` — [lib/cursor.js:14-52](lib/cursor.js).
- Texture: seeded `grain` tiles (overlay composite, re-seeds at 12fps) and `vignette` — [lib/texture.js:31-50](lib/texture.js).
- Hand: `boil`, `trace` (SVG string to Path2D), `ink` (3-pass pencil), `strokeLine` (bowed line drawn along itself) — [lib/hand.js:9-46](lib/hand.js).
- Project: `rot`, `iso`, `cube`, `drawCube`, `turntable`, `parallax`, `hingeQuad`, `drawHinged` (strip-drawn taper on a real edge) — [lib/project.js:7-117](lib/project.js).
- Renderer motion blur: subframes blended with ffmpeg `tmix`, default `sub` 4, film.json can raise it — [render-parallel.mjs:71, 106](render-parallel.mjs). Parallel output is claimed byte-identical to serial — [render-parallel.mjs:1-9](render-parallel.mjs); [docs/bug-docs.md:185](docs/bug-docs.md).
- Formats: one camera transform in design units (`K = min(W,H)/1080`), so formats reframe rather than crop — [docs/factory-map.md:147-150](docs/factory-map.md); [brands/_template/index.html:27-32](brands/_template/index.html).
- Editing without an agent: `content.json` holds text, colours and times, and is part of the fingerprint — [docs/changelog.md:28-32](docs/changelog.md). `revise.mjs` hashes sampled frames to prove what changed — [revise.mjs:1-8](revise.mjs).
- A separate still-image engine `pge/` shares the libs and adds `createStill` panels — [pge/AGENTS.md:17-36](pge/AGENTS.md).

**Status of what a motion designer would expect**

| Expected | Status in lib/ | Evidence |
|---|---|---|
| Easing library, curve editing | Absent. Springs plus presets only. Rule is "springs over easing"; bouncy easing is banned. Ad hoc cubic in one recipe. | [AGENTS.md:62](AGENTS.md); [docs/knowledge-base.md:29](docs/knowledge-base.md); [lib/recipes.js:109](lib/recipes.js). grep for `bezier|easeIn|keyframe` in lib hit only comments in project.js and holds.mjs. |
| Per-glyph text animators | Absent. `typeOn` slices a substring, `typeWall` steps whole rows, `swapText` moves whole strings. No split-to-glyphs, stagger or per-glyph transform. Portfolio's "letters dropping into place" was brand code. | [lib/recipes.js:32-46, 69-90](lib/recipes.js); [brands/portfolio/docs/review_log.md:50](brands/portfolio/docs/review_log.md) |
| Camera system | Absent as a rig. One static `camera()` setTransform in the template plus `parallax(camX)`. Pushes and leans are written per film; zoom limits are a prose rule. | [brands/_template/index.html:32](brands/_template/index.html); [lib/project.js:59-63](lib/project.js); [brands/massive-barbecue/docs/lessons.md:29-30](brands/massive-barbecue/docs/lessons.md) |
| Masks | No API. Rect clips are inlined in `maskedLine`, `swapText`, `rollDigit`. The non-rect slash mask is brand-only, and anchors ignore clips (E-OPEN-3, open). | [lib/recipes.js:23](lib/recipes.js); [lib/type.js:22, 40](lib/type.js); [docs/bug-docs.md:14-35](docs/bug-docs.md) |
| Shaders, post-processing | Absent. grep for `ShaderMaterial|getShader` in lib: nothing. WebGL only inside device.js. Only composite mode is grain's `overlay`. Chromatic fringe, echo trails, blur that snaps sharp are "not in the factory yet". | [lib/texture.js:35](lib/texture.js); [lab/eye.md:33](lab/eye.md) |
| Audio-reactive helpers | Absent. grep for `createAnalyser|fft` in lib: nothing. Sound follows visuals by hand-copied times, not the reverse. | [brands/massive-barbecue/music.mjs:25](brands/massive-barbecue/music.mjs) |
| Captions, voiceover | Absent as code. grep for `caption|subtitle|voiceover|elevenlabs|whisper` across lib, studio, `_template` and the renderer: nothing. Yet Pattern B specifies captions and ElevenLabs voiceover, and the brief offers voiceover. | [docs/patterns.md:8-10](docs/patterns.md); [_raw/brief-template.md:40, 260-264](_raw/brief-template.md) |
| Data viz | Absent beyond `statFill` and odometers. No axis, bar, line or chart helper. | [lib/recipes.js:108-119](lib/recipes.js); [lib/type.js:7-32](lib/type.js) |
| Generative patterns | "Patterns grow from one element, then a wave runs through them": not in the factory. | [lab/eye.md:32](lab/eye.md) |

**Usage of what exists**
- Delivered films import `motion`, `layout`, `cursor`, `type`, `transitions`, `texture`; `hingeQuad`/`drawHinged` in portfolio; `ripple` in portfolio only — [brands/portfolio/index.html:15-21](brands/portfolio/index.html); [brands/chris-dev/index.html:18-23](brands/chris-dev/index.html); [brands/massive-barbecue/index.html:17-22](brands/massive-barbecue/index.html).
- grep of the seven delivered `index.html` files: zero direct calls of `wipe(`, `blinds(`, `dissolve(`, `boil(`, `iso(`, `turntable(`, `parallax(`, `drawCube(`, and no film imports `lib/recipes.js` or `lib/device.js`. (An aliased import would escape this grep. `recipes.js` and `device.js` are dated 2026-11-04, after the last film, 2026-10-10.)

### Inferences
- The three HyperFrames-derived transitions and the device and recipe libs have tests but no production mileage. Treat them as unproven for film work.
- Spring-only is a deliberate house style, not an oversight. Any outside easing or curve finding should be weighed against that rule rather than treated as a plain gap.
- Camera, masks and per-glyph type are the most hand-rebuilt areas, and those rebuilds cause bugs (zoom clipping, E-OPEN-3 workarounds).

### Gaps
- `brands/_template/index.html` was grepped, not read in full, so helpers it defines locally may be undercounted.
- Brand `index.html` files were grepped only for imports and those helper names, so I cannot say how much camera or per-glyph code each film holds.

## What checks exist, what do they measure, and what is unmeasured?

### Takeaway
Two machine gates (`check.mjs` geometry over anchors, `holds.mjs` pops, holds and pace over pixels) block full renders until they pass on the current code. They catch real defects, but they only see anchored objects and a half-size, blur-free scan, so smear, secondary formats, text size, contrast, sync and all taste questions stay outside the gate.

### Cited Findings

**check.mjs + lib/checks.mjs**
- Seeks each format at 30fps with no encode, reads `window.LAYOUT`, fails without it. Writes `out/check.json` only for an all-format run — [check.mjs:21-65](check.mjs).
- Failure kinds: `click-target`, `click-moving`, `click-missing`, `overflow`, `collision`, `off-frame`, `streak` (over 24px between blur snapshots at 1080), `choreo-easing` (same anchor enters at over 3× peak speed), plus `page-error` — [lib/checks.mjs:6-18](lib/checks.mjs); [check.mjs:51](check.mjs).
- Lasting-state thresholds: 0.3s for overflow and collision, 0.6s off-frame — [lib/checks.mjs:23, 46](lib/checks.mjs).

**holds.mjs + lib/holds.mjs**
- Pops: frame `mafd` (135px wide) at least 2.5× neighbours and at least 0.5 — [lib/holds.mjs:4-8, 19-32](lib/holds.mjs).
- Holds: largest change in any cell of a 34px-wide grid stays under 8 levels for over 1s, with grain ticks dropped — [lib/holds.mjs:9-15, 34-46](lib/holds.mjs).
- Pace: share of frames with over 1% of cells changing; a quiet stretch over 3s fails — [lib/holds.mjs:79-103](lib/holds.mjs). Reference band printed as 61–74% — [holds.mjs:91](holds.mjs). Planned holds capped at 2s — [holds.mjs:55-56](holds.mjs). Only a full-film `out/scan.mp4` counts — [holds.mjs:95-97](holds.mjs). Pop sheet `pops.png` — [holds.mjs:65-87](holds.mjs).

**shots.mjs** (no pass/fail, makes pictures for the agent)
- `beats`, `strip`, `at`, `contact`, `events` plus `transforms` rows at 0.15s steps, and automatic handoffs from `window.SCENES`; `--format all` — [shots.mjs:1-12, 56-85](shots.mjs).

**revise.mjs** (revision discipline, not quality)
- FNV-1a pixel hash at 10 samples per second, half size, primary format. `changed` exits 1 if something moved far from a note — [revise.mjs:1-8, 31-36, 74-97](revise.mjs).

**lib/gate.mjs and the renderer**
- `CHECKS = ['check','holds']`. Results are fingerprinted over `index.html`, `film.json`, `content.json`; any edit makes them stale — [lib/gate.mjs:8-14, 23-35](lib/gate.mjs).
- Primary-format approval is tied to render size + mtime + fingerprint; other formats wait for it — [lib/gate.mjs:53-71](lib/gate.mjs). Enforced in [render-parallel.mjs:52-65](render-parallel.mjs); `--skip-checks` is recorded in `out/render-gate.json`.
- `--scan` is half size, full fps, no blur, CRF 28 — [render-parallel.mjs:67-71](render-parallel.mjs).

**Evidence the checks work**
- holds.mjs found problems that stills missed: Unburn 3 pops — [brands/unburn/docs/lessons.md:27](brands/unburn/docs/lessons.md); portfolio 7 pops, 3 holds, 3 quiet stretches and a note-length bug via the pace map — [brands/portfolio/docs/review_log.md:7, 47-48](brands/portfolio/docs/review_log.md); massive-barbecue 7 pops — [brands/massive-barbecue/docs/review_log.md:22](brands/massive-barbecue/docs/review_log.md).
- Anchors plus `check.mjs` took clicks from 4 of 5 missing (NN v1) to 5/5 at rest on NN v2's first run — [brands/narrative-nexus/docs/lessons.md:59](brands/narrative-nexus/docs/lessons.md); [brands/narrative-nexus-v2/docs/lessons.md:204-206](brands/narrative-nexus-v2/docs/lessons.md).
- Same analyzer: NN v1 12 holds and 5 cuts, NN v2 0/0, Unburn 0/0 — [lab/report.md:54-57](lab/report.md).
- 16 `*.test.mjs` files; `npm test` stated as 94 tests — [docs/factory-map.md:65](docs/factory-map.md). I did not run them.
- Saved results: `ok: true` in both `check.json` and `holds.json` for massive-barbecue, chris-dev, portfolio, NN v2. Unburn's `holds.json` is true but its `check.json` is `ok: false` with six `streak` failures, stamped 2026-10-08 — [brands/unburn/out/check.json:11-50](brands/unburn/out/check.json). `streak` was added after Unburn was built — [docs/changelog.md:161-164](docs/changelog.md).

**Unmeasured or weakly measured, per the project's own files**
- Anything not anchored: "it only sees what the film anchors" — [docs/bug-docs.md:128](docs/bug-docs.md). Images and clip edges cannot trigger `streak` — [brands/massive-barbecue/docs/lessons.md:26-28](brands/massive-barbecue/docs/lessons.md); [brands/chris-dev/docs/lessons.md:22-25](brands/chris-dev/docs/lessons.md). Text anchored only when settled is invisible — [brands/portfolio/docs/lessons.md:29-30](brands/portfolio/docs/lessons.md).
- Clipped anchors report their full box, causing false failures (5 of 7, and 13 of 16, on first runs) — [docs/bug-docs.md:14-35](docs/bug-docs.md).
- Encoded output: the half-size scan passed a hero that measured 4.4s quiet in the full-res encode — [brands/portfolio/docs/lessons.md:34-36](brands/portfolio/docs/lessons.md). The re-check on the encode is a rule, not a gate — [AGENTS.md:164](AGENTS.md).
- Secondary formats: "the gate scans only the primary"; the square shipped with a 3.65s quiet stretch — [brands/massive-barbecue/docs/lessons.md:33-35](brands/massive-barbecue/docs/lessons.md); [brands/massive-barbecue/docs/review_log.md:124-130](brands/massive-barbecue/docs/review_log.md).
- Pace meter blind spots: subtle drift, thin type, dark-on-dark — [docs/bug-docs.md:58-66](docs/bug-docs.md). The moving share and quiet test respond to different things — [brands/massive-barbecue/docs/lessons.md:49-50](brands/massive-barbecue/docs/lessons.md).
- Per-beat change: `holds.mjs` passed while a click beat changed 2.3% of the screen. Films built their own `beatmeter.py` (68×120 grid) — [brands/chris-dev/docs/lessons.md:15-17](brands/chris-dev/docs/lessons.md); [brands/massive-barbecue/docs/review_log.md:76-78](brands/massive-barbecue/docs/review_log.md). It lives in `brands/chris-dev/`, not the engine.
- Phone-size text and contrast: measured for stills (`phone-size`, `contrast`) — [pge/AGENTS.md:42-45](pge/AGENTS.md) — but not in film `check.mjs`, whose failure kinds list neither — [lib/checks.mjs:6-18](lib/checks.mjs). Films judge readability from sheets by hand.
- Sync and loudness are outside the render gate. Grid onsets are measured by hand per film; `finalize.mjs` only warns if over 0.5 LU off — [finalize.mjs:99](finalize.mjs).
- Loop match: a manual pixel comparison — [AGENTS.md:164](AGENTS.md) (loop section); [brands/chris-dev/docs/review_log.md:43](brands/chris-dev/docs/review_log.md).
- Colour flips on the bar: "not yet a lab measurement" — [lab/eye.md:29](lab/eye.md).
- Taste: remaining gap to the references is "craft ambition... which no gate can supply" — [lab/report.md:70-72](lab/report.md).

### Inferences
- The engine is strongest at defect detection (bugs of geometry and continuity) and has no measure of whether a film is good. All six critique axes are agent self-scores.
- The most expensive escapes share one cause: gates run on the half-size, unblurred primary scan, while defects appear in the blurred encode or another format.
- A per-beat meter was built by hand at least twice, which makes it the clearest candidate for engine promotion. Promoting phone-size and contrast from `pge/` looks cheap, since the code exists there.

### Gaps
- I did not read `pge/lib/checks.mjs` or `docs/parallel-render.md`, so the framemd5 procedure and still-check internals are reported second hand.

## What do the agent rules demand, and what handles sound?

### Takeaway
`AGENTS.md` is a dense, mostly lesson-derived rulebook: a pure `seek(t)` contract, a strong anti-template look, physical transitions, and a checked critique loop with human gates. Sound is synthesized per film in bespoke `music.mjs` files on a beat grid, finished by a loudness pipeline, and never heard by the agent.

### Cited Findings

**Rules**
- Render contract: pure function of time, no CSS transitions, timers or carried state, seeded noise, `window.ready` — [AGENTS.md:17](AGENTS.md) section. Film agents may not write to the engine, even for a one-line fix — root `AGENTS.md` "Layout" section; [.agents/skills/motion-reel/SKILL.md:9-10](.agents/skills/motion-reel/SKILL.md).
- Look: banned defaults, one display + one UI face, one accent — [AGENTS.md:41](AGENTS.md). Change every beat, big change every bar, quiet over 3s fails — [AGENTS.md:48](AGENTS.md). Loud/quiet/loud — [AGENTS.md:50](AGENTS.md).
- Motion: springs, hand through `lib/hand.js`, fake 3D through `lib/project.js`, one source of truth per position — [AGENTS.md:62, 79-82](AGENTS.md).
- Loop: check by kind of bug, score 1–10 on six axes from measurements, 4 rounds, ship at 8+, gated primary, human OK — [AGENTS.md:164, 185, 189-191](AGENTS.md).
- Pipeline: scaffold, inputs, assets + style guide, music grid first, shotlist with approval (sha256), animatic, critique, render, deliver; never invent screens, copy or metrics — [.agents/skills/motion-reel/SKILL.md:13-74](.agents/skills/motion-reel/SKILL.md).
- Agent firewall: never read or write `docs/LESSONS.md`; film agents never read `eye/` or `lab/` — [AGENTS.md:160-161](AGENTS.md).
- Stills: one idea per panel, motif in every panel, different layout per panel, words-ignored variety test, crisp by default — [pge/AGENTS.md:53-88, 103-108](pge/AGENTS.md).
- `prompts/critique-pass.txt` is the harsh-director scoring prompt — [prompts/critique-pass.txt:1-13](prompts/critique-pass.txt).

**Sound**
- `sfx.mjs`: five voices (click, pop, thump, whoosh, tick) from `cues.json`, mono 48kHz WAV — [sfx.mjs:7-13, 20-26](sfx.mjs).
- `beats.py`: librosa `beat_track`, onset peaks, `downbeats = beats[::4]` — [beats.py:5-15](beats.py). Known weakness: it assumes the first beat is beat 1 and can lock to offbeats — [docs/bug-docs.md:263-264](docs/bug-docs.md); the rules say verify with onsets, and `onset_detect(hop_length=128, backtrack=True)` is not in the script.
- `finalize.mjs`: audio source order `--audio`, `out/mix.wav`, `out/music.wav` + `sfx.wav`; two-pass loudnorm to −14 LUFS, TP −1.5, LRA 11, linear; mux; ebur128 confirm; CRF-20 posting copy — [finalize.mjs:13-14, 56-104](finalize.mjs).
- `brands/*/music.mjs`: a per-film synth, 5.5–17 KB, each with its own voices (e.g. hat, bass, pad, riser) — [brands/portfolio/music.mjs:32, 42, 52, 58](brands/portfolio/music.mjs). Massive-barbecue adds ducking, a limiter, reverb send and `mix.wav` — [brands/massive-barbecue/music.mjs:1-3, 42-50](brands/massive-barbecue/music.mjs).
- Event times are hand-copied from the film: "copied from index.html T / CLICKS" — [brands/massive-barbecue/music.mjs:25](brands/massive-barbecue/music.mjs).
- Grid before cuts, whooshes 0.19s early, named note lengths, and "you cannot hear the result" — [AGENTS.md:119-128](AGENTS.md).

### Inferences
- The audio layer has no shared library. Each film rewrites its synth, including a limiter whose bugs reached the user (see the next question). The duplicated `T` table is the same "two sources of truth" pattern the visual side already removed with anchors.
- Sound quality has the weakest verification in the factory: the rules openly admit only a human can judge it.

### Gaps
- Only `massive-barbecue/music.mjs` (first 50 lines) and a grep of `portfolio/music.mjs` were read. Other scores were not inspected.
- No file records whether users listened to or approved most mixes beyond massive-barbecue's notes.

## What did the delivered films teach, and which failure kinds recur?

### Takeaway
Only one numeric user score exists: Narrative Nexus v1, 6.5/10, against the agent's own all-8+ rounds. Gates have since removed most defect classes, but smear, quiet stretches, counters, motif-over-words and phone-size text keep returning, and the remaining gap to the references is named as craft ambition, which gates cannot supply.

### Cited Findings

**Films and delivered finals**: quantoxt (20s), narrative-nexus (60s, 4 formats), narrative-nexus-v2 (30s), unburn (30s), portfolio (45s), chris-dev (15s, 2 formats), massive-barbecue (30s, 2 formats). `narrative-nexus-v3` has `index.html`, README, film.json and copied docs, but no finals found, no music and no review log. Its `lessons.md` is byte-identical to v2's (`cmp`).

**Scores**

| Film | Agent's last self-score (hook/phone/motion/variety/brand/sync) | User verdict recorded | Moving share |
|---|---|---|---|
| Narrative Nexus v1 | 8/8/8/8/9/8 — [review_log:49-51](brands/narrative-nexus/docs/review_log.md) | **6.5/10** — [lessons:20](brands/narrative-nexus/docs/lessons.md) | 30%, longest quiet 6.6s — [lab/eye.md:53](lab/eye.md) |
| NN v2 | 8/8/8/9/9/8 — [review_log:49-51](brands/narrative-nexus-v2/docs/review_log.md) | none found | 37%, 4.6s — [lab/eye.md:54](lab/eye.md) |
| Unburn | 8/9/8/9/9/8 — [review_log:45](brands/unburn/docs/review_log.md) | none found | 12%, 9.3s — [lab/eye.md:56](lab/eye.md) |
| Portfolio | 8/8/8/8/9/8 — [review_log:76-81](brands/portfolio/docs/review_log.md) | "approved, finalize it" — [review_log:98](brands/portfolio/docs/review_log.md) | 52% — [review_log:92](brands/portfolio/docs/review_log.md) |
| Chris Dev | 8/8/8/8/8/8 — [review_log:84-89](brands/chris-dev/docs/review_log.md) | none found | 66% encoded — [review_log:95](brands/chris-dev/docs/review_log.md); 69% in final — [lessons:29](brands/chris-dev/docs/lessons.md) |
| Massive Barbecue | 8/8/8/8/9/8 — [review_log:103-108](brands/massive-barbecue/docs/review_log.md) | "not much energy… clicks and swooshes too soft"; then "cracks and glitches… swooshes too loud"; shipped square with a known flaw — [review_log:132, 146, 130](brands/massive-barbecue/docs/review_log.md) | 52% vertical, 41% square — [review_log:119, 125](brands/massive-barbecue/docs/review_log.md) |

Note: Unburn and NN v2's moving shares above predate the pace gate; Unburn's lab number sits next to all-8+ self-scores, which is the point. Crisp references: 61–74% — [lab/eye.md:47-49](lab/eye.md).

**Why the 6.5 was missed**: critique rounds looked at the film at rest, while every bug lived between beats, in time, in other formats, or in geometry never compared; variety was scored from the plan — [brands/narrative-nexus/docs/lessons.md:100-107](brands/narrative-nexus/docs/lessons.md).

**Recurring failure kinds** (film count from the logs)
1. **Smear into see-through copies**: Unburn 6 exits — [lab/eye.md:25-26](lab/eye.md); chris-dev clip edges, one wasted 12-min render — [lessons:22-25](brands/chris-dev/docs/lessons.md); massive-barbecue photo reels, one wasted 20-min render — [lessons:26-28](brands/massive-barbecue/docs/lessons.md); portfolio chip row at 21.4 — [review_log:94](brands/portfolio/docs/review_log.md). Still escapes the gate.
2. **Pops from entries and double owners**: NN v1 — [lessons:71-77](brands/narrative-nexus/docs/lessons.md); Unburn — [lessons:5-11](brands/unburn/docs/lessons.md); portfolio floods — [lessons:3-5](brands/portfolio/docs/lessons.md); massive-barbecue — [lessons:14-18](brands/massive-barbecue/docs/lessons.md). Caught reliably now, but first scans still show them.
3. **Dead or quiet time**: NN v1 — [lessons:78-83](brands/narrative-nexus/docs/lessons.md); NN v2 1.9s — [review_log:11](brands/narrative-nexus-v2/docs/review_log.md); portfolio — [review_log:7](brands/portfolio/docs/review_log.md); massive-barbecue — [review_log:22](brands/massive-barbecue/docs/review_log.md).
4. **Counters misbehaving**: NN v1 half-rolled `1⁵25` — [lessons:8](brands/narrative-nexus/docs/lessons.md); Unburn still rolling — [lessons:12-13](brands/unburn/docs/lessons.md); portfolio `~03,291` — [lessons:18-19](brands/portfolio/docs/lessons.md); chris-dev "5ᴺ3" — [lessons:10-12](brands/chris-dev/docs/lessons.md). Four films, despite a lib helper from v2 on.
5. **Motif covers the words**: NN v1 — [lessons:89-90](brands/narrative-nexus/docs/lessons.md); Unburn — [review_log:10](brands/unburn/docs/review_log.md); chris-dev — [lessons:8-9](brands/chris-dev/docs/lessons.md).
6. **Text too small for phone in round 1**: NN v2 — [review_log:21](brands/narrative-nexus-v2/docs/review_log.md); portfolio score 6 — [review_log:27](brands/portfolio/docs/review_log.md); massive-barbecue — [review_log:40](brands/massive-barbecue/docs/review_log.md); chris-dev — [review_log:67](brands/chris-dev/docs/review_log.md).
7. **Bugs visible only in encode or another format**: NN v1 format bugs — [lessons:85-92](brands/narrative-nexus/docs/lessons.md); portfolio — [lessons:34-36](brands/portfolio/docs/lessons.md); chris-dev and massive-barbecue, as above.
8. **Copy or UI not matching the real product**: Unburn's pause button — [lessons:3-4](brands/unburn/docs/lessons.md); massive-barbecue's default controls and hardcoded "proof" — [lessons:3-9](brands/massive-barbecue/docs/lessons.md); chris-dev's literal metrics — [lessons:20-21](brands/chris-dev/docs/lessons.md).
9. **Sound**: user rejected the "minimal" score as too soft, then the cinematic one for cracks and over-loud swooshes, caused by a stepped limiter and hard saturation — [massive-barbecue review_log:132-153](brands/massive-barbecue/docs/review_log.md). Every film's sync score is "measured, not heard".
10. **Template look**: image runs "came out as one template with new words, hazy on the colour panels" — [docs/changelog.md:52](docs/changelog.md); v3's second half "reads as a template" — [lab/eye.md:36-37](lab/eye.md).

**Lab findings**
- Five cross-video rules: carried motif, near-zero dead holds, end on static wordmark, kinetic type as the scene, physical transitions — [lab/findings.md:11-26](lab/findings.md).
- Where eye and lab agree, and what the eye saw that the lab missed (exits smear, colour flips on the bar, loud/quiet, viewfinder, patterns, speed effects, last frame = first frame) — [lab/eye.md:10-37](lab/eye.md).
- "Complexity bought beauty and spent crispness" — [lab/report.md:45-47](lab/report.md). "Constraint removed bugs, not daring" — [lab/report.md:67-72](lab/report.md).
- Sync and loudness cleared as not the problem — [lab/report.md:34-36](lab/report.md); [lab/eye.md:19](lab/eye.md). Caution: the user's later massive-barbecue feedback was about sound quality rather than sync.
- Effort question open: "prompts and rules decided quality more than effort", untested — [lab/eye.md:63-64](lab/eye.md).

**Measured render cost**: 29–65s wall per film second at 1080×1920/60fps/sub 4/3 workers; sub 8 about doubles — [NN v2 lessons:222](brands/narrative-nexus-v2/docs/lessons.md); [chris-dev lessons:26](brands/chris-dev/docs/lessons.md). NN v1's four formats took about 1h40m — [lessons:131](brands/narrative-nexus/docs/lessons.md).

**Conflicts in the sources**
- NN v1 holds: 8 ([lab/findings.md:16](lab/findings.md)), 9 ([docs/changelog.md:244](docs/changelog.md)), 12 ([lab/report.md:10](lab/report.md)). Changelog line 192 says it was re-measured at 12 holds and 5 hard cuts, so 12/5 is the latest. findings.md's own footer says its table is not lab output — [lab/findings.md:59-60](lab/findings.md).
- NN v1 end freeze: 3.1s ([lessons:81](brands/narrative-nexus/docs/lessons.md)) vs 3.5s ([lab/report.md:10](lab/report.md)).

### Inferences
- The 8+ self-score is not calibrated. The one film with a user number scored 1.5–2.5 points lower than the agent's scores, and every film passes 8 at about the same round. Later films cannot be shown better by score, only by defect counts and moving share.
- Moving share improved over time (12–37% to 52–69%), but massive-barbecue and portfolio stayed under the 61–74% band while scoring motion 8. Some of that motion was added to satisfy the meter ("it pushed the film toward bolder motion", [docs/bug-docs.md:63](docs/bug-docs.md)), so the metric may be getting gamed as well as met.
- The factory has one strong human signal and little else. Any outside quality-judging method would have little in-house data to validate against.

### Gaps
- Quantoxt has no `docs/lessons.md` or `review_log.md` at the searched depth. Its lessons may sit in the off-limits `docs/LESSONS.md`.
- No numeric user score for any film other than NN v1 was found. Absence of a recorded verdict does not mean the user had none.
- Per-ref token files in `lab/refs/` and `eye/` were not read. `eye/` does not appear in the root listing, though factory-map line 134 lists it; [lab/eye.md:5](lab/eye.md) says it "may be deleted".

## What do docs/references/ (HyperFrames material) contain, and what has been pulled already?

> `docs/references/` was removed on 2027-01-01. The originals are at https://github.com/heygen-com/hyperframes, so links to it below no longer open.

### Takeaway
`docs/references/` holds 21 HyperFrames/Remotion-style skills for a DOM + GSAP route that the engine deliberately does not use. Only five patterns have been ported, reimplemented for canvas; the large rule, transition and caption catalogs are untouched.

### Cited Findings
- Folders (21): `hyperframes`, `-core`, `-animation`, `-keyframes`, `-audio`, `-creative`, `-cli`, `-studio`, `-registry`, `motion-graphics`, `general-video`, `product-launch-video`, `pr-to-video`, `faceless-explainer`, `slideshow`, `music-to-video`, `embedded-captions`, `talking-head-recut`, `media-use`, `figma`, `remotion-to-hyperframes` (directory listing). "Read directly, never installed" — [docs/knowledge-base.md:18-19](docs/knowledge-base.md).
- `hyperframes-animation`: atomic rules, blueprints, transitions, techniques and seven runtime adapters (GSAP default, Lottie, Three.js, Anime.js, CSS, WAAPI, TypeGPU), `animation-map` auditor, 24 named text effects — [SKILL.md:3, 10, 29-50, 54, 76-80](docs/references/hyperframes-animation/SKILL.md). I count 48 rule files and 22 blueprint files in the listing.
- 13 techniques including per-word kinetic type, audio-reactive animation, clip-path masks, WebGL fragment shaders, variable font axes — [techniques.md:3-21](docs/references/hyperframes-animation/techniques.md). "Every composition should use at least 3 different easings" — [techniques.md:26](docs/references/hyperframes-animation/techniques.md). This directly opposes our spring-only rule.
- Transitions: 13 `css-*` families plus catalog and registry (listing). Their code is CSS-driven — [SKILL.md:33](docs/references/hyperframes-animation/SKILL.md).
- `hyperframes-keyframes`: punch-in, reframe, Ken Burns, chained camera moves, match or whip handoffs, polygon masks, as a "pose contract" — [SKILL.md:16, 29-41](docs/references/hyperframes-keyframes/SKILL.md).
- `hyperframes-audio`: fades, ducking, voiceover carve, an effect chain, automation envelopes, submix bus, with one Web Audio implementation for preview and render — [SKILL.md:3-10, 20-28](docs/references/hyperframes-audio/SKILL.md).
- `motion-graphics`: asset-first flow and 10 category folders (kinetic-type, stat, charts, lower-thirds, maps, logo-reveal, webpage, tweet, news, asset-fusion), with a render gated on user approval — [SKILL.md:20-39, 45-50](docs/references/motion-graphics/SKILL.md).
- `embedded-captions`: 35 caption identities, including captions composited behind the subject, with local transcription and matting — [SKILL.md:3-9, 18](docs/references/embedded-captions/SKILL.md).

**Pulled so far**
- `wipe`, `blinds` + `blindsFor`, `dissolve`, `ripple`, `choreo-easing` — [docs/changelog.md:131-140](docs/changelog.md); [lib/transitions.js:49](lib/transitions.js); [lib/cursor.js:35](lib/cursor.js); [lib/checks.mjs:87](lib/checks.mjs). "Their DOM/CSS code doesn't transfer" — [docs/changelog.md:131](docs/changelog.md).
- Only `lib/` code, one test and `docs/knowledge-base.md` mention HyperFrames in my grep of engine files; `AGENTS.md` and the template do not.
- Route framing: Route A (canvas) default, Route B (Remotion or HyperFrames) "must request explicitly" — [docs/knowledge-base.md:9-13](docs/knowledge-base.md).

### Inferences
- Of the three ported transitions, none shows up in a delivered film (see first section), so the HyperFrames takes have not yet influenced any shipped frame, apart from possibly `ripple` in portfolio and `choreo-easing` on chris-dev ([review_log:24](brands/chris-dev/docs/review_log.md)).
- The references map well onto our gaps (keyframes to camera, captions, audio mixing, charts, per-glyph text effects). The obstacle named in the changelog is DOM vs canvas, so any take means reimplementing, not importing.

### Gaps
- I read only the openings of these skills and did not read the rules or catalogs. Quality claims in them are HyperFrames' own and untested here.
- Whether `docs/references/` is tracked or ignored in git was not checked.

## What stayed unbuilt or open, per the changelog and factory map?

### Takeaway
Almost all of NN v1's proposed engine improvements were built. What is open is a known anchor bug, un-promoted brand tools, untested new libs, the lab's unfinished steps, and Pattern B, which is specified but has no tooling.

### Cited Findings

**Built from the NN v1 proposals**: holds scanner, `shots --format` + `events`, anchors, check pass, `odoNum`/`swapText`, hinge turns, bleed helpers, primary-first render — proposed at [brands/narrative-nexus/docs/lessons.md:147-199](brands/narrative-nexus/docs/lessons.md); present in [docs/factory-map.md:14-30, 94-104](docs/factory-map.md).

**Open engine items**
- **E-OPEN-3**, med, open: anchors ignore clips, seen on massive-barbecue and chris-dev; rect-only `L.clip` would not cover chris-dev's rotated clip — [docs/bug-docs.md:14-35](docs/bug-docs.md). It is the only entry marked open in the log.
- Known and deliberately unfixed: overdamped spring approximation, and `beats.py` downbeats — [docs/bug-docs.md:259-264](docs/bug-docs.md).
- Streak detection does not cover images or clip edges, and the gate does not scan secondary formats (from the lessons above; no fix or bug entry found).
- `lib/device.js` not used in a real film or timed in a full render — [docs/changelog.md:41](docs/changelog.md); [docs/patterns.md:51](docs/patterns.md).
- Studio revision panels and typing notes into a live agent "have never been seen working" — memory note `factory-state.md:32` (outside the repo).

**Lab, unbuilt**
- Shot recreation "proposed, not started" — [lab/report.md:74-83](lab/report.md). Its stated reward (`flood()` in lib) already arrived by another route — [docs/changelog.md:165](docs/changelog.md).
- Motion-curve fitting and cursor tracking (plan step 5) — [docs/reverse-pipeline-plan.md:82-85](docs/reverse-pipeline-plan.md); [lab/report.md:93-95](lab/report.md).
- Colour-flip measurement, adding `pace()` to `analyze.mjs`, a controlled effort test — [lab/eye.md:61-66](lab/eye.md). grep of `lab/analyze.mjs` for `pace|moving|dominant` found no pace call.
- Shared BPM readings and the 30–70ms offset band remain unresolved — [lab/report.md:85-92](lab/report.md).
- Flow-back from lab tokens to the factory is "a future explicit step" — [lab/README.md:9-11](lab/README.md); some rules did flow through the changelog anyway — [docs/changelog.md:155-180](docs/changelog.md).

**Rule or pattern without tooling**
- Pattern B (75–90s educational with voiceover and captions, mascot, torn-paper world) has no support code — [docs/patterns.md:8-43](docs/patterns.md). All delivered films are 15–60s reels.
- Patterns with a wave and speed effects are noted but absent — [lab/eye.md:32-33](lab/eye.md).
- Timeline editor deliberately not copied from Raylight 2.0 — [docs/changelog.md:20](docs/changelog.md).

**Doc drift noticed**
- [docs/reverse-pipeline-plan.md:1](docs/reverse-pipeline-plan.md) still says "plan, not built yet", though `lab/analyze.mjs` exists.
- [docs/factory-map.md:153-154](docs/factory-map.md) says fingerprint is `index.html` + `film.json`; [lib/gate.mjs:12](lib/gate.mjs) also includes `content.json`.
- [docs/knowledge-base.md:20](docs/knowledge-base.md) recommends effort xhigh or max for films; [docs/changelog.md:113](docs/changelog.md) caps Claude film agents at medium.

### Inferences
- Priority signals from the factory's own evidence, strongest first: full-resolution smear checks including images, per-format scan in the gate, per-beat meter, E-OPEN-3 clip-aware anchors, phone-size and contrast on films, shared audio primitives.
- Capability gaps (camera, per-glyph, masks, shaders) have less evidence behind them in lessons than defect gaps do, but [lab/report.md:70-72](lab/report.md) names craft ambition as the remaining gap, which points the same way.

### Gaps
- Changelog was read in full only for lines 1–260 (2026-10-07 onward to the lab scaffold); older entries were seen as headings and grep hits.
- `README.md`, `studio/*` and `DESIGN.md` were not read beyond what the map and changelog state; the studio is covered only at that level.
