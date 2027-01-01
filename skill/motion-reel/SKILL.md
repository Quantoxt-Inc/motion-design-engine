---
name: motion-reel
description: Make a product or showreel motion video rendered from code. Use when the user asks for a launch video, showreel, product reel, animated explainer or motion ad.
---

# Motion reel

Brand films rendered from code: an HTML canvas page that is a pure function of time,
rendered frame by frame to MP4 with synthesized music and SFX. Every film lives in its own
folder inside **your** project. The engine (renderer, checks, recipes) lives elsewhere and
is shared by every project — **never write to it**, never mix film files into it.

```
your-project/
  motion/<name>/      # the film: index.html, film.json, content.json, assets/, docs/, out/
$MOTION_ENGINE/       # the engine (installed once per machine, read-only for you)
```

All engine commands look like `node "$MOTION_ENGINE/<script>.mjs" --dir ./motion/<name> …`.
A relative `--out` stays inside `--dir`; without `--dir` a script works on the cwd.

## 0. Ensure the engine (every run)

The skill ships with one supporting file: `scripts/ensure-engine.sh`. If you received the skill as files, run the script where it sits.
If your agent delivered the files as text, recreate the layout in a temp dir first
(`skill/motion-reel/{SKILL.md,scripts/ensure-engine.sh}`), `chmod +x` the
script, then run it:

```sh
bash <skill-files>/scripts/ensure-engine.sh   # installs if missing, doctors the machine
export MOTION_ENGINE="…"                      # the path it prints
```

It installs the latest engine, and re-running is a no-op until a newer one is out. Each version
has its own folder: keep the `MOTION_ENGINE` path you started a film with until that film is done.
If it reports something missing (Node ≥ 20, `ffmpeg`/`ffprobe`, Chromium), install that
tool and re-run. It never installs anything with sudo itself.

## Pipeline

1. **Scaffold.** `cp -r "$MOTION_ENGINE/brands/_template" ./motion/<name>/`. All work
   happens inside it: `assets/`, `docs/style_guide.md`, `docs/shotlist.md`,
   `docs/review_log.md` (one `## Round N` heading per round), `out/animatic.mp4`,
   `out/silent*.mp4`, `out/<slug>-<format>-<W>x<H>.mp4` (written by finalize) +
   `contact.png` + `poster.png`. If the folder already exists with a brief, use it as is.
2. **Collect inputs first.** Product + URL/repo, duration, formats, brand colors + fonts,
   a reference (frame, video, or image folder), music (file or "synthesize").
   Ask the hero-metric question; never invent numbers — pull copy from the real
   site/repo and live stats from public APIs (note snapshot dates).
3. **Assets + style guide.** Gather real screenshots, logo, fonts into `./motion/<name>/assets/`.
   List what you found. Then write `docs/style_guide.md` from the reference
   (palette hex via script, type, texture, camera language, banned looks).
   Never redraw product UI or logos.
4. **Music grid first.** Synthesize the track or measure it (`beats.py` on a supplied file),
   write `beats.json`, verify with onsets. Every cut locks to this grid. Record
   dims/duration/bpm in `film.json` (renderers and stills read it — no hardcoded sizes).
5. **Shotlist.** Write `docs/shotlist.md` on the beat grid, with a loud/quiet mark and the scene-change
   type (flood, shrink, morph, mask) for every bar, surface brief-vs-site
   conflicts as questions, check every UI action a beat shows exists in the real product (grep the source), and WAIT for user OK before code.
   The OK is an explicit "approved" in chat. Any edit to the shotlist after approval
   (even a typo) needs a new approval before code continues. With no studio running,
   record it: `node "$MOTION_ENGINE/approve.mjs" --dir ./motion/<name> shotlist`.
6. **Build + animatic.** `index.html` with `window.seek(t)` + `window.ready`
   (explicit font loads + image decodes). Start from the template's `index.html`:
   camera transform in design units, scenes as `{from,to,draw}`, anchors from the engine's
   `lib/layout.js` (`L.anchor`/`L.text`, masks through `L.clip`), clicks as `{ t, target }` driven by `lib/cursor.js`, swaps and counters
   from `lib/type.js`, `window.EVENTS`/`TRANSFORMS` from the same constants. Springs from `lib/motion.js`.
   One motif object carries transitions; all exits one direction; overlap entries
   with exits. (`./lib/…` imports resolve through the engine — the renderers serve the
   engine root as a fallback, so films outside the engine still find them.)
   Render `--animatic` first and fix pacing while it's cheap.
7. **Critique.** All of these, on the animatic, before any full render:
   - `shots.mjs beats` (layout at rest) AND `shots.mjs strip` across EVERY scene handoff.
   - `shots.mjs events`: a still at every click and label swap, 0.15s steps across every
     transform (fine endpoints prove nothing about the middle). The film declares them in
     `window.EVENTS` / `window.TRANSFORMS`; scene handoffs come from `window.SCENES`.
   - `render-parallel.mjs --scan` then `holds.mjs`: one-frame pops and holds >1s where only
     grain moves. Look at `out/pops.png` (±3 frames per pop) before fixing. A fix can be
     checked on a window (`--scan --from 12 --dur 2`, then `holds.mjs --file
     out/scan_12.00-14.00.mp4`); only the full `--scan` counts for the gate.
   - `check.mjs` in every format: clicks land in their targets with the cursor at rest,
     no text overflows its parent, no two texts collide, nothing cut by the frame edge.
   - Every format: `shots.mjs events --format all` and stills at the hook, densest, and
     end moments. Phone test: source ÷ 3 ≈ 360px wide — body/UI text under ~40px source
     lands ≤13px on phone. Loop check: first and last frames match; end all motion by DUR − 0.15.
   Then score 1–10 from measurements (hook, phone readability, motion, variety, brand,
   sync) → log in `docs/review_log.md` → fix the 3 worst. Minimum 4 rounds, ship at 8+.
8. **Render.** Gated: `check.mjs` and `holds.mjs` must have passed on the current code
   (any edit to `index.html` or `film.json` re-opens the gate). Render the primary format
   (`film.json` formats[0]) first: `render-parallel.mjs --dir ./motion/<name> --workers 3
   --all-formats --formats <primary>`. Time 1s first, then quote. Show the user the render
   and wait for their OK in chat, then record it:
   `node "$MOTION_ENGINE/approve.mjs" --dir ./motion/<name> primary` — only then do the
   other formats render (`--formats <others>`). SFX via `sfx.mjs --dir ./motion/<name>`,
   then `finalize.mjs --all-formats` (two-pass loudnorm −14 LUFS + CRF-20 posting copy).
   `--skip-checks` exists for emergencies only: say why in the review log.
9. **Deliver.** `out/<slug>-<format>-<W>x<H>.mp4` per format (`-posting.mp4` alongside),
   `out/contact.png`, `out/poster.png`. Never rename finals by hand. Add what the run taught
   you to `docs/lessons.md` (read it before planning). Say what you'd improve next.

## Hard rules

- Pure `seek(t)`: no timers, no CSS transitions, no carried state, seeded noise only.
  Parallelism is only safe while this holds.
- Real product UI only. Never invent screens, copy, or metrics.
- Banned: corner labels, centered title on a gradient, everything fading in,
  meaningless hard cuts.
- You cannot hear the mix. Ask a human to listen.
- Found an engine bug? Work around it inside `./motion/<name>/` and say so in the
  review log. The installer picks up engine fixes the next time it runs.
