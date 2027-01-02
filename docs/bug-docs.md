# Factory bug log

Every bug found and fixed in factory (engine) code: what broke, how it was proven, what changed, how the fix was verified.
Newest first. Brand-film bugs don't go here (they belong in that brand's review log).
Film agents only LOG here (marked `open`, with a proposed fix); they never edit engine code. Fixes are made outside film runs.

Format per entry: **ID · file · severity**, then Symptom / Cause / Fix / Verified.
Severity: **high** = breaks a real job · **med** = breaks a common option · **low** = edge case or docs.

---

## 2027-01-02 · Found while running the engine on Windows 11

### E-WIN-1 · paths, agents and two commands on Windows · high · fixed
- **Symptom:** on Windows 14 of 153 tests failed. Film pages did not load, agents installed by npm were "not installed", and a film stopped at `holds.mjs` or the cover.
- **Cause:** paths were compared with `/` only; `execFile` does not start a `.cmd`; a custom command went through `bash -lc`; `cp` does not exist there;
  the metadata filter of ffmpeg reads the `:` and `\` of a Windows path as its own signs.
- **Fix:** `lib/system.mjs` holds what differs (`slashed`, `inside`, `onPath`, `startable`, `runFile`), `lib/cover.mjs` copies the cover with Node, and
  `holds.mjs` runs ffmpeg in the folder of its output and names the file without a path.
- **Verified:** `lib/system.test.mjs`. All tests pass on Linux. In a Windows 11 virtual machine a film went from brief to finals in two formats, with a stand-in for the agent.
  Images and 3D jobs were not tried there.

## 2027-01-01 · Found while writing the contributor files

### `pge/_template/` empty folders · high · fixed
- **Symptom:** on a fresh clone every new image job fails with ENOENT on `docs/brief.md`, and 7 tests in `npm test` fail. Not seen here, because the folder exists on this machine.
- **Cause:** `pge/_template/docs/` is empty, and git doesn't store empty folders. `scaffold` in `pge/studio/jobs.mjs` writes into `docs/` without making it.
- **Fix:** a `.gitkeep` in `docs/`, as `3d/_template/` already has.
- **Verified:** a clean checkout of `origin/master` gave 137 pass, 7 fail; with `docs/.gitkeep` added, 144 pass, 0 fail.

## 2026-12-29 · Logged by the advert 3D run

### E-OPEN-6 · `3d/export.mjs` `onColor` · low · **fixed 2027-01-01**
- **Symptom:** the background of `advert-loop.mp4` is #E9EBE8, not the #ECECEC in `content.json`. Stored values are Y 218, U 127, V 127.
  Too small to see alone, but it can show as an edge when the film sits on a page of the same colour.
- **Cause:** `overlay` works in YUV unless told otherwise, so the colour is converted twice and rounded both times.
- **Fix:** the overlay works in RGB (`onFlat` in `3d/lib/color.mjs`). The on-colour stills and the looks sheet in `3d/render.mjs` had the same bug
  (#E9E9EA came out as #E8E8E8), so they are fixed too.
- **Verified:** `3d/lib/color.test.mjs` (4 colours exact, video Y 219 U 128 V 128). Exported a copy of `advert`: Y 219, was 218.
- **Workaround used:** none. The transparent WebM and MOV have no background, so they are not affected.

## 2026-12-25 · Logged by the kck film run

### E-OPEN-5 · `voice.mjs` / `finalize.mjs` line levels · med · **fixed 2027-01-01**
- **Symptom:** on `brands/kck` 3 of 9 voice lines could not be heard over the music, 1 was weak. Finalize still reported a correct -14 LUFS.
- **Cause:** ElevenLabs takes came back up to 12 dB apart (mean -12.3 to -25.8 dB). `voice.mjs` places them as they are, and `finalize.mjs` sets one gain
  from the whole track's loudness.
- **Fix:** `voice.mjs` brings every take to the same speech level as it places it (`levelTake` in `lib/voice.mjs`: pauses don't count, peaks are limited),
  and warns if lines still end up more than 3 dB apart. Cached takes stay as they came, so nothing is paid for again.
- **Verified:** new test in `lib/voice.test.mjs`. On copies of `kck` and `advert-video` with their cached takes: lines 0.0 dB apart, same word timings,
  finalize still lands on -14.0 LUFS. Nobody has listened to it yet.
- **Workaround used (brand only):** `brands/kck/tools/level-voice.mjs`, run after `voice.mjs`. Lines now within 1.1 dB.

### E-OPEN-4 · `shots.mjs strip` without times · low · **fixed 2027-01-01**
- **Symptom:** `node shots.mjs strip --dir brands/kck` writes a sheet of black cells, prints `NaN NaN …` as the times and exits 0.
- **Cause:** the start and end times are read with `Number()` and never checked.
- **Fix:** `strip` and `at` check their times before the browser opens, print a usage line and exit 2.
- **Verified:** `lib/shots.test.mjs`; a normal `strip` and `at` still work.
- **Workaround used:** `shots.mjs events` plus a 5-stills-a-second sheet made from `out/scan.mp4`.

## 2026-10-10 · Logged by the massive-barbecue film run

### E-OPEN-3 · `lib/layout.js` anchors under a clip / `check.mjs` · med · **fixed 2026-12-25**
- **Symptom:** on `brands/massive-barbecue`, the first `check.mjs` run reported 7 (vertical) / 9 (square) failures, of which
  5 / 7 were false: words rising into or sinking out of a line mask (the house "rise through a mask" entry and "sink back
  into the mask" exit) collided with the line below or overflowed their card while the clip hid them.
- **Cause:** `L.text` / `L.anchor` measure the glyph or rect through the current transform only. The canvas clip is not part
  of the record, so a word translated 100% out of its mask still reports its full box at the translated position.
- **Proposed fix:** a `L.clip(g, x, y, w, h)` (or an `opts.clip` on `anchor`) that pushes the clip rect through the transform,
  and `anchor()` intersects with the active clip stack. Zero-area results drop `parent` and are skipped by every check
  (they already are for streak and collision).
- **Workaround used (brand only):** the film's `masked()` helper keeps its own clip stack and cuts each text / box anchor to the
  visible part as it is drawn (`cutToMasks` in `brands/massive-barbecue/index.html`). A post-pass that re-cut every anchor after
  the clip was popped produced false `streak` reports on every rise (not understood yet; cutting at draw time does not), so
  boxes are cut where they are anchored.
- **Verified:** with the workaround, both formats pass (95 anchors, 7/7 clicks); the real bugs it left visible were fixed in the
  film (square cards cut by a lean zoom, tracker card cut by a push).
- **Seen again (brands/chris-dev, 2026-10-10), non-rectangular clips:** the film's floods/drains clip whole scenes to a
  *rotated* rounded rect (the logo's slash). 13 of the first 16 check failures were collisions between the scene inside the
  slash and the scene under it while the slash covered one of them. A rect-only `L.clip` wouldn't cover this; the fix
  needs `L.clip` to take a path (or a polygon) and test anchor corners against it.
  **Workaround (brand only):** in `draw()`, after each clipped scene, anchors it drew wholly outside the slash and anchors of
  earlier scenes wholly inside it are zeroed (`slashCover` / `hideAnchor` in `brands/chris-dev/index.html`). Partially
  covered anchors stay, so real overlaps still report. With it: both formats pass (48 anchors, 2/2 clicks).
- **Seen again (brands/quantoxt-inc, 2026-11-07), circular clip:** a `drain()` whose shrinking circle clips the old scene
  (FIXED. on ink) reported a collision with the next scene's sheet title for 0.33s. **Workaround (brand only):** the old
  scene's text is drawn with `{ solid: false }` once the drain starts. A path-aware `L.clip` would cover it.
- **Fix:** `L.clip(g, shape, draw, { cover })` in `lib/layout.js`: rect, rounded rect (measured square), circle or convex points, nested,
  through the current transform. An anchor drawn inside keeps its full box (`at()` and the cursor read that) and gets `vis`, the visible part.
  `check.mjs` and `pge/check.mjs` judge `vis`; speeds use the full box, so cutting makes no false `streak`. `{ cover: true }` is for a clipped scene that
  paints over the one below (flood, drain, slash). New failure `clipped`: text at rest with 10% or more of its width or height cut off,
  so hiding overflow behind a clip can't hide a real bug. The template uses `L.clip` for its line masks.
- **Verified (fix):** `lib/clip.test.mjs`, 7 tests, all failing before the fix. On a scratch copy of massive-barbecue with its workaround off:
  16 (vertical) and 19 (square) failures; with `L.clip` in its `masked()` helper: 0 and 0, same 95 anchors. The chris-dev copy passes with
  `L.clip` + `cover`, but the finished film also passes with its workaround off, so it proves no regression, not the fix: the slash and
  circle cases are proven by the unit tests. Five films' `check.mjs` output is unchanged, both image jobs pass, and the template's 540 scan
  frames are identical (framemd5).
- **Limits:** a bare `g.clip()` is still invisible to the checks. Finished films keep their workarounds.

---

## 2026-10-08 · Logged by the portfolio film run (fixed after the run)

### E-OPEN-1 · `shots.mjs events` (scene handoffs) · low · **fixed**
- **Symptom:** on `brands/portfolio`, `shots.mjs events` ran >10 min and wrote an 11216×16292 `transforms.png` (182 Mpx; PIL refuses
  to open it without lifting its bomb limit).
- **Cause:** handoffs come from every overlapping pair in `window.SCENES`. Layer scenes that span a whole section (cursor windows,
  flood overlays, a motif that lives 0→7.5s) make "handoff" windows of several seconds (0.00→7.50, 18.87→23.52), each shot at 0.15s steps.
- **Proposed fix:** cap a handoff row at ~1.2s around the later scene's `from` (or skip scenes flagged `{ layer: true }` in SCENES),
  and tile rows into several sheets above ~40 Mpx.
- **Workaround used:** declared `window.TRANSFORMS` for every real transform and shot targeted `strip` windows by hand.
- **Fix:** overlapping-scene handoff rows are capped at 1.2s after the later scene's `from`; scenes marked `{ layer: true }`
  are skipped (AGENTS.md now asks for the flag); transform rows are shot at half size and tiled 12 rows per sheet
  (`transforms.png`, `transforms_2.png`…), padding copies the row's last still instead of re-shooting it.
- **Verified:** scratch copy of portfolio (no layer flags, so worst case): 182 Mpx → 50 Mpx after the cap alone; with
  half size + 12-row sheets: 11.6 min → 2.4 min, 4 sheets of ≤14.3 Mpx. Template: unchanged rows (2.40→3.20, 6.40→7.30), 6s.
- **Also found:** on portfolio the burnt-in time labels were invisible (the film leaves canvas state set at the end of a
  frame, so a label drawn on its context was clipped away). Labels now go on an overlay canvas and the labelled still is
  a page screenshot of canvas + overlay; unlabelled stills (`at`) are still the canvas alone. Verified on both films.

### E-OPEN-2 · `holds.mjs` pace meter (quiet / moving) · low · **fixed (docs)**
- **Symptom:** dark-on-dark motion (a near-black screenshot window growing on the ink flood) and thin moving type (a 36px
  marquee) never register as motion, so a section full of real UI motion still failed "quiet over 3s".
- **Cause:** pace counts 34-cell-wide grid cells whose *area average* changes by >8 levels between encoded scan frames.
  Low-contrast or thin edges move the cell average by <8.
- **Proposed fix:** none needed for the gate (it pushed the film toward bolder motion, which read better), but the docs should say it:
  "the meter only sees big, high-contrast shapes moving ≥ ~1 source px/frame; subtle drift, thin type and dark-on-dark don't count."
- **Workaround used:** bolder motion inside the brand film (marquees, camera leans, big type), no engine change.
- **Fix:** documented in AGENTS.md's loop (what the meter can and can't see; carry dark floods with light type). Meter unchanged.

## 2026-10-08 · Studio UI fixes

### S-006 · `studio.mjs` transcript (`/terminal/log`) · med
- **Symptom:** "Read the transcript" showed only exit codes and a resume hint, nothing the agent did.
- **Cause:** it was built from `terminal.log`, which holds a full-screen app's redraws; stripping escape codes and redraws leaves almost nothing.
- **Fix:** `studio/transcript.mjs`: Claude sessions are read from Claude Code's own record (`~/.claude/projects/<cwd>/<session>.jsonl`): your messages, the agent's replies, one line per tool it ran, failed tools marked ✗. Resumed sessions show once. OpenCode/custom sessions fall back to the screen log.
- **Verified:** tests (3); Unburn's transcript went from 5 lines to 243 readable lines.

### S-005 · `studio/films.mjs` gates · med
- **Symptom:** the rail stayed on gate 2 (Assets & style guide) for every film, even after final delivery.
- **Cause:** the assets gate counted only files directly in `assets/`; agents put them in `assets/fonts/`, `assets/logo/`…, so it was never done and stayed "current".
- **Fix:** count files in subfolders too (also for the new-version note's asset count).
- **Verified:** narrative-nexus, -v2 and unburn now show assets done (unburn's current gate is Machine checks: its results are out of date with its final code).

### S-004 · `studio/app.mjs` film page previews, `render.mjs` / `render-parallel.mjs` · med
- **Symptom:** animatic and primary-render previews glitched and wouldn't play; the Library played fine.
- **Cause:** the film page rebuilt its gate list every few seconds while the agent worked (and once a minute anyway), making a new `<video>` each time, so playback restarted. Renders also wrote moov at the end of the file (no `+faststart`), unlike finalize's masters.
- **Fix:** preview `<video>` elements are kept across rebuilds (keyed by src); both renderers add `-movflags +faststart`.
- **Verified:** scratch template 6.0–7.5s: serial and parallel framemd5 identical, moov before mdat in both.

### S-003 · `studio/app.mjs` run page · med
- **Symptom:** after stopping an agent (or a studio restart), the run page only offered Run again / Run agent, no Resume; a brand's v1 agent was unreachable from the brief once v2 existed.
- **Cause:** the pane only knew the in-memory session; history (with resumable ids) was only on the Agents page. Brief rows link to the newest version only.
- **Fix:** `GET /api/films/:slug/terminal/history`; the pane shows Resume for the newest resumable session. The run page lists the brand's versions (v1, v2…) as links.
- **Verified:** endpoint returns unburn's history on a test server (port 4399, stopped after).

### S-002 · `studio/app.mjs` terminal · low
- **Symptom:** Shift+Enter in the terminal sent the message instead of a new line.
- **Cause:** xterm.js sends a plain CR for Enter with or without Shift.
- **Fix:** Shift+Enter sends ESC+CR (the newline Claude Code and OpenCode read).
- **Verified:** not tested in a browser (no browser testing): needs your check.

### S-001 · `studio/app.mjs` brief editor · low
- **Symptom:** Save on an unchanged brief was enabled; saving rewrote the file and the film then asked for a new version. Start film had no border.
- **Fix:** Save is disabled on an opened brief until something changes. Start film is a bordered button. The film page's agent status also updates now (it said "running" after the agent stopped).

## 2026-10-08 · Lessons follow-up

### F-002 · `render.mjs --out` · low
- **Symptom:** the serial renderer with `--out out/x.mp4 --dir <film>` failed ("Error opening output out/s.mp4"), then an EPIPE stack.
- **Cause:** U-001 was fixed only in `render-parallel.mjs`; the serial reference still resolved `--out` against the cwd.
- **Fix:** same rule as the parallel renderer: a relative `--out` lands inside `--dir`, unless it already points under it.
- **Verified:** scratch template, 7.0–7.5s (flood with the new grain): serial and parallel framemd5 identical (`a688b6fd…`).

### F-001 · `render-parallel.mjs --scan --from/--dur`, `holds.mjs` · high
- **Symptom:** checking a fix on a short window (`--scan --from 12 --dur 2`) overwrote the full `out/scan.mp4`, and a plain
  `holds.mjs` then scanned those 2 seconds as if they started at 0 and could write a passing `out/holds.json`: the render
  gate opened without the film having been scanned.
- **Cause:** drafts always wrote `scan.mp4`/`animatic.mp4`, and `holds.mjs` trusted any default-named file.
- **Fix:** partial drafts write `scan_<from>-<to>.mp4`; `holds.mjs` reads the window start from that name and writes the
  gate result only for `out/scan.mp4` starting at 0 with film.json's length.
- **Verified:** scratch template, `--scan --from 3 --dur 2` → `scan_3.00-5.00.mp4`; planted one-frame pop reported at
  4.000s with `pops.png`; that 2s file copied to `scan.mp4` → no `holds.json` written. Frame code untouched (output name only).

## 2026-10-08 · Narrative Nexus v2 build

### N-001 · `lib/checks.mjs` / `lib/layout.js` · med
- **Symptom:** v2's `03 / 06` index sat under the thumbnail row and the book title ran into `View details →`, and `check.mjs` passed both. Only stills caught them.
- **Cause:** the check only compared a child with its own parent. Text sitting on top of neighbouring text was invisible to it.
- **Fix:** every `L.text` anchor is now `solid`, and `L.anchor(…, { solid: true })` opts in. A new `collision` failure fires when two solid anchors overlap by more than 2px on both axes for ≥0.3s, unless one is inside the other through the parent chain.
- **Verified:** a planted overlap of 50×40px is reported. Apart, a label in its own chip, and a non-solid cursor all give 0 failures. v2 still passes (37 anchors, no false positives). **Limit:** it only sees what the film anchors. The v2 bug would have been caught only if the index and thumbs had been anchored.

### U-001 · `render-parallel.mjs --out` · low · fixed
- **Fix:** a relative `--out` resolves inside `--dir`. A path that already points under `--dir` from the cwd (the old workaround) still works. ffmpeg's stdin has an error handler, and the drain wait races ffmpeg's exit.
- **Verified:** run from `/tmp`, `--out out/x.mp4` lands in the brand's `out/`. The `brands/<name>/out/x.mp4` form still works. A bad path prints ffmpeg's "No such file or directory" plus `ffmpeg exited 254`, exits 1, and shows no EPIPE. framemd5 serial vs parallel (9.0–9.5s): 30/30 frames identical.

---

## 2026-10-07 · Unburn build

### U-001 · `render-parallel.mjs --out` · low · fixed 2026-10-08 (see above)
- **Symptom:** `--out out/x.mp4 --dir brands/<name>` crashed with a Node `EPIPE` stack. ffmpeg's real error ("No such file or directory") was buried above it.
- **Cause:** `--out` resolves against the process cwd, not `--dir` (the default output does use `--dir`). And the frame writer has no `error` handler on ffmpeg's stdin, so ffmpeg exiting early becomes an unhandled EPIPE.
- **Fix (not applied):** resolve a relative `--out` against `DIR`, and handle `ffmpeg.stdin` errors by reporting ffmpeg's exit code. Workaround: pass `--out brands/<name>/out/x.mp4`.
- **Verified:** reproduced 2026-10-07; workaround rendered fine.

---

## 2026-10-07 · Film Library work

### L-004 · `render-parallel.mjs --all-formats --animatic` · high
- **Symptom:** an animatic of every format overwrote the real renders: each draft was written to `silent_<format>.mp4`,
  and `finalize.mjs --all-formats` would then mux the half-size 15fps draft as the final.
- **Cause:** the `--all-formats` dispatcher always passed `--out silent_<format>.mp4`, whatever the mode.
- **Fix:** drafts land as `animatic_<format>.mp4` / `scan_<format>.mp4`; only full renders write `silent_<format>.mp4`.
- **Verified:** scratch copy, `--animatic --all-formats --formats square,wide --dur 0.5` → `animatic_square.mp4`,
  `animatic_wide.mp4`, no `silent_*` written. Frame code untouched (dispatch only), so no framemd5 re-check.

### L-003 · `finalize.mjs --all-formats` · low
- **Symptom:** an old plain `out/silent.mp4` next to `silent_vertical.mp4` (same size) both mapped to
  `<brand>-vertical-…mp4`: the file was finalized twice and whichever sorted last won, even if it was the stale one.
- **Cause:** L-001's `--all-formats` took every `silent*.mp4` without checking for duplicate outputs.
- **Fix:** renders are grouped by output name; the newest render wins and the skipped one is named in a warning.
- **Verified:** scratch brand with a stale `silent.mp4` (1 h older) next to `silent_wide.mp4`: warning printed,
  4 outputs, the wide master built from `silent_wide.mp4`.

### L-002 · `prompts/critique-pass.txt` · med
- **Symptom:** after L-001 renamed finals, the critique prompt's contact-sheet commands still read `out/final.mp4`,
  which new films no longer have: ffmpeg would fail at the critique step.
- **Cause:** the rename was applied to code and docs found by grep, but the first sweep missed `prompts/`.
- **Fix:** the commands take `F=out/<brand>-<format>-<W>x<H>.mp4` (or the silent render before finalize).
- **Verified:** repo-wide grep for `final.mp4` / `final_posting` now only hits the changelog, this log and
  the frozen quantoxt folder.

### L-001 · `finalize.mjs` · high
- **Symptom:** a film with several formats could only keep one finished file: every run wrote `out/final.mp4` and
  `out/final_posting.mp4`, so finalizing `silent_square.mp4` after `silent_vertical.mp4` silently overwrote the
  vertical master. The skill and template promise every ticked format.
- **Cause:** fixed output names, no notion of format, one `--video` per run.
- **Fix:** outputs are named `out/<brand>-<format>-<W>x<H>.mp4` (+ `-posting.mp4`), format from the render's name,
  film.json, or its shape. `--all-formats` finalizes every `out/silent*.mp4` with one loudness measurement.
- **Verified:** throwaway brand with `silent_vertical` + `silent_wide` → 4 distinct files, each −13.9 LUFS;
  single `silent.mp4` run picks the film.json format name (`landscape`) by size.

## 2026-10-07 · Full engine audit

Every bug below was reproduced with a failing test **before** the fix and re-run **after** it.
Renderer changes passed the byte-identical check (serial = parallel = `9f8a319e…`, unchanged from the first film).

### B-012 · `finalize.mjs` · high
- **Symptom:** crashed on every run: `SyntaxError: Unexpected end of JSON input` at the first step.
- **Cause:** ffmpeg prints loudnorm's JSON and the ebur128 summary to **stderr** at info level. The script ran with `-v error`
  and read **stdout**, so it got an empty string. It had never been run end-to-end.
- **Fix:** run ffmpeg via `spawnSync`, read stderr at info level, parse the last `{…}` block. Fail with the ffmpeg log
  if anything is missing. Warn if the result is >0.5 LU off −14.
- **Verified:** 3s clip → measured −13.38, delivered **−14.0 LUFS / −1.5 dBTP**.

### B-011 · `finalize.mjs` · high
- **Symptom:** required `out/mix.wav`, but no script in the factory creates it (skill: "sfx.mjs, then finalize").
- **Fix:** audio source order is `--audio` → `out/mix.wav` → `out/music.wav` (+ `out/sfx.wav` mixed on top, mono spread
  to stereo, `amix normalize=0`). Missing video/audio → clear message, exit 1. Relative `--video/--audio` resolve
  against `--dir`. Added `+faststart`.
- **Verified:** music + sfx only → `premix.wav` → **−14.2 LUFS**; empty dir → "no video … render first", exit 1.

### B-010 · `render-parallel.mjs`, `render.mjs`, `shots.mjs` · high
- **Symptom:** `seek is not a function`, render dies.
- **Cause:** renderers called `window.ready` / `seek` right after the `load` event. A module that finishes setup later
  (e.g. `await fetch('./film.json')`, which **`brands/_template/index.html` does**) hasn't defined them yet. Every new
  film from the template was exposed.
- **Fix:** `await page.waitForFunction(() => window.ready && typeof window.seek === 'function')` before the first use.
- **Verified:** test film with an 800 ms delay before defining `seek` renders in all three scripts.

### B-009 · `render.mjs` · high
- **Symptom:** exited 0 ("success") when ffmpeg refused to encode and no file was written.
- **Cause:** ffmpeg's exit code was awaited but never checked.
- **Fix:** non-zero ffmpeg exit → error message + exit 1.
- **Verified:** odd-width (201px) canvas → exit 1, previously exit 0.

### B-008 · `render-parallel.mjs` · med
- **Symptom:** `--animatic` on a 1350-wide film failed: `width not divisible by 2 (675x540)`.
- **Cause:** half size used `Math.ceil(w/2)`; yuv420p needs even dimensions.
- **Fix:** `half = (v) => Math.round(v / 4) * 2`.
- **Verified:** 1350×1080 → animatic **676×540**, exit 0.

### B-007 · `render-parallel.mjs` · med
- **Symptom:** `--all-formats --w 200` rendered every format at width 200 (format "b" 300×100 came out 200×100).
- **Cause:** the re-invocation passed the user's argv through; `indexOf('--w')` found the user's flag before the format's.
- **Fix:** strip `--w`, `--h`, `--out` and their values from the inherited args.
- **Verified:** format b → **300×100**.

### B-006 · `lib/serve.mjs` · med
- **Symptom:** `.svg` served as `application/octet-stream`; the browser won't decode it as an image.
- **Fix:** added MIME types: svg, css, jpg/jpeg, webp, gif, woff, ttf, otf, wav, mp3, mp4.
- **Verified:** `a.svg` → `image/svg+xml`.

### B-005 · `lib/serve.mjs` · med
- **Symptom:** one malformed URL (`%E0%A4%A`) crashed the server (unhandled `URI malformed`), killing a render.
- **Fix:** `decodeURIComponent` in try/catch → 400.
- **Verified:** malformed → 400, next request → 200.

### B-004 · `lib/hand.js` `strokeLine` · med
- **Symptom:** at p=0 it drew a dot (zero-length round-cap stroke). While growing, the curve changed shape. At p=1 the
  bow was gone (`sin(πp)` = 0), so it ended straight although documented as "slightly bowed".
- **Fix:** return at p≤0; one fixed quadratic (control point offset by `bow`), drawn as its first part via de Casteljau split.
- **Verified:** p=0 → nothing; p=0.5 ends at (50,−10), on the full curve; p=1 → `Q50 -20 100 0`, bowed.

### B-003 · `shots.mjs` · low
- **Symptom:** `strip a b 1` → time `NaN` (division by n−1 = 0).
- **Fix:** n ≤ 1 → `[a]`.
- **Verified:** `strip 0.1 0.2 1` → frame at 0.10.

### B-002 · `sfx.mjs` · low
- **Symptom:** empty cue list → `RangeError: Invalid typed array length: -Infinity`; unknown cue type →
  `undefined is not iterable`.
- **Fix:** length from `reduce(max, 0)`; unknown type → `unknown cue type "boom" at t=0.1 (have: click, pop, …)`.
- **Verified:** empty → 2.0s silent wav; typo → readable error.

### B-001 · docs · low
- `docs/patterns.md` Pattern B said "critique 3 rounds"; the studio rule is 4 (+ strips). Fixed.
- `_raw/brief-template.md` said "1920x1080 (16:16...)". Fixed to 16:9.

### Known, deliberately not fixed
- **`lib/motion.js` `spring()`** uses the critical-damping formula when z > 1 (slightly overdamped). It's an
  approximation, but the frozen Quantoxt film has springs at z ≈ 1.004–1.05, and changing it would change its pixels.
  Revisit only with a versioned spring (e.g. `springExact`).
- **`beats.py`** sets `downbeats = beats[::4]`, assuming the first detected beat is beat 1. librosa can lock onto offbeats
  (seen on Quantoxt). Verify against onsets.

---

## 2026-10-07 · New libs review (`lib/hand.js`, `lib/project.js`, template)

### A-004 · `lib/hand.js` `boil()` · high
- **Symptom:** throws on frame 0 for any film that boils at t=0.
- **Cause:** renderers sample t = −0.0125…−0.004 for motion blur → `floor(t·12) % n` = −1 → `variants[-1]` = undefined →
  `g.stroke(undefined)` throws.
- **Fix:** `((i % n) + n) % n`.
- **Verified:** t = −0.0125, −0.004 → valid variant; scratch film renders from frame 0.

### A-003 · `brands/_template/index.html` · high
- **Symptom:** frame 0 (the hook) about 75% darker than frame 1.
- **Cause:** no clamp on t; 3 of frame 0's 4 subframes fall before t=0, where no scene is active → blank.
- **Fix:** `t = clamp(t, 0, DUR - 1e-6)` in `draw()`. Also: title fade-in replaced with a mask roll and critically damped
  spring (the old one broke the "no fade" and "no overshoot on type" rules).
- **Verified:** frame-0 luma 34.8 vs frame-3 35.2.

### A-002 · `lib/project.js` `drawCube` shading · med
- **Symptom:** top face drawn darkest, bottom lightest, opposite faces in different shades.
- **Cause:** `shades[face % 3]` keyed shade to face index (top = index 3 → shade 0 = dark).
- **Fix:** shade by the rotated normal: up → light, x-facing → dark, z-facing → mid.
- **Verified:** top face drawn and lightest in **126/126** turntable poses.

### A-001 · `lib/project.js` `cube`/`drawCube` draw order · med
- **Symptom:** back faces would paint over front faces during a spin.
- **Cause:** painter sort by rotated z, but the iso camera looks along (1,1,1), not z.
- **Fix:** back-face culling by projected winding (exact for convex solids), no sort. **Note:** screen y points down, so
  front faces have *negative* shoelace area. The first attempt had the sign inverted and still passed a count-only test.
- **Verified:** exact visible face set equals `normal·(1,1,1) > 0` in **504/504** poses; turntable strip checked by eye.

---

## 2026-10-06 · First film (Quantoxt) build

### Q-002 · `docs/parallel-render.md` verify commands · low
- **Symptom:** re-running the framemd5 check silently compared stale hash files.
- **Cause:** `ffmpeg … -f framemd5 out.md5` without `-y` refuses to overwrite.
- **Fix:** added `-y`.

### Q-001 · `lib/serve.mjs` · high
- **Symptom:** Playwright `page.goto` failed with `Download is starting`.
- **Cause:** content type came from `extname('/')` = '' → octet-stream → the browser downloaded index.html.
- **Fix:** resolve `/` → `index.html` before picking the content type.
