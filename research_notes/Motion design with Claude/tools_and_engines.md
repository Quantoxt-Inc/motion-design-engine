# Tools and engines for agent-driven motion graphics and video (as of 2026-11-04)

Conventions in these notes:
- **[doc]** = vendor technical documentation or source code. **[claim]** = vendor marketing or a blog. **[2nd]** = third party.
- Star counts, push dates and licences were read from the GitHub API on 2026-11-04.
- Nothing was installed or run. Files were read through `gh api`, WebFetch and curl.

## 1. Architecture of each engine: scene format, timing, agent edit operation, render and determinism, audio, licence and price

### Takeaway
Four edit models exist, and they sort the field better than the product categories do:
- **Source files patched by a coding agent:** Remotion, HyperFrames, claude-motion, Revideo, Motion Canvas, Manim, Diffusion Studio, Rive CLI.
- **Typed operation batches against a hosted document:** invideo `edit_timeline`, Raylight `apply_edits`, HyperFrames `timeline apply`.
- **Script execution inside a host app:** After Effects MCPs, Blender MCP.
- **Natural-language delegation to a vendor's agent or generator:** Rendley `edit_video`, Hera `create_video`, Raylight productions.

Only HyperFrames documents a byte-identical render path, and that is Docker only. Remotion and HyperFrames both rely on "motion is a pure function of time", enforced by rules rather than by the runtime.

### Cited Findings

**Remotion (v4.0.540, 2026-11-02)**
- Scene format: React components. Inside a composition, get `fps` from `useVideoConfig()`, and drive animation with `useCurrentFrame()` and `interpolate()`. CSS `transition`/`animation` and Tailwind animation classes "will not render correctly" [doc] — [remotion-markup skill](https://github.com/remotion-dev/skills/blob/HEAD/skills/remotion-markup/SKILL.md)
- Timing: frames. Timeline structure comes from named `Track`, `TransitionSeries` and `Sequence`; each independently editable instance should be its own JSX node with inline timing props [doc] — [timeline-structure](https://github.com/remotion-dev/skills/blob/HEAD/skills/remotion-interactivity/timeline-structure.md)
- Agent edit: the agent patches TSX. Studio also "edits the JSX nodes that create timeline items". A schema marks which props Studio can edit, and types such as `number`, `color`, `translate` and `svg-path` are keyframable [doc] — [remotion-interactivity skill](https://github.com/remotion-dev/skills/blob/HEAD/skills/remotion-interactivity/SKILL.md)
- The markup skill tells agents not to overwrite surprising user edits: assume they were intentional or ask [doc] — [remotion-markup skill](https://github.com/remotion-dev/skills/blob/HEAD/skills/remotion-markup/SKILL.md)
- Render: multiple browser tabs render frames in parallel. Tabs share no state, so anything not driven by `useCurrentFrame()` breaks; the docs say a video that flickers has a threading problem or isn't waiting for assets [doc] — [flickering](https://github.com/remotion-dev/remotion/blob/HEAD/packages/docs/docs/flickering.mdx)
- Render: the skill says to use Remotion's bundled browser rather than a custom one [doc] — [remotion-render skill](https://github.com/remotion-dev/skills/blob/HEAD/skills/remotion-render/SKILL.md)
- Client-side rendering (`@remotion/web-renderer`) has been stable since 4.0.491. It encodes with WebCodecs through Mediabunny rather than FFmpeg, and supports only a subset of HTML elements [doc] — [client-side rendering](https://github.com/remotion-dev/remotion/blob/HEAD/packages/docs/docs/client-side-rendering/index.mdx)
- Agent surface: the hosted Remotion MCP server **was shut down on 2026-10-26**. Reasons given: stale data, Remotion paying the token costs, unreliable invocation by agents, duplication of `/remotion-docs` [doc] — [ai/mcp](https://github.com/remotion-dev/remotion/blob/HEAD/packages/docs/docs/ai/mcp.mdx)
- 13 skills ship: best-practices, create, markup, studio, render, maps, captions, saas, interactivity, docs, license, upgrade, multimedia [doc] — [Remotion skills docs](https://www.remotion.dev/docs/ai/skills)
- Plugins are maintained for Claude Code, Codex and Cursor, among others [doc] — [ai/plugins](https://github.com/remotion-dev/remotion/blob/HEAD/packages/docs/docs/ai/plugins.mdx)
- Licence: source-available. Free for individuals, for-profits with up to 3 employees, and non-profits. The file warns the licence will "slightly change" in 5.0 [doc] — [LICENSE.md](https://github.com/remotion-dev/remotion/blob/HEAD/LICENSE.md)
- Price: Creators $25/seat/month. Automators $0.01/render with a $100/month minimum. Enterprise from $500/month. Required at 4+ people — [remotion.pro/license](https://www.remotion.pro/license)
- Audio: the skill has rule files `audio.md`, `audio-visualization.md`, `sfx.md`, `voiceover.md`, `silence-detection.md`, and the repo has `@remotion/sfx`, `elevenlabs` and whisper packages [doc] — [remotion-markup directory](https://github.com/remotion-dev/skills/tree/HEAD/skills/remotion-markup); [packages](https://github.com/remotion-dev/remotion/tree/HEAD/packages)

**HyperFrames, HeyGen (v0.9.10, 2026-11-04; repo created 2026-03-10)**
- Scene format: plain HTML. `index.html` mounts scene files from `compositions/`, each wrapped in `<template>`. No build step. A paused GSAP timeline registers as `window.__timelines["<id>"]` [doc] — [format.md](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes/references/format.md)
- Timing is declared in data attributes, in seconds and local to the declaring file: `data-start`, `data-duration`, `data-track-index` (Studio lane only; paint order is `z-index`), `data-media-start`, `data-playback-rate`. Relative starts work (`data-start="intro + 0.5"`), but a typo silently resolves to 0 [doc] — [format.md](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes/references/format.md)
- Runtimes: GSAP, CSS keyframes, WAAPI, Lottie/dotLottie, anime.js v4. Three.js, WebGPU, p5 and canvas draw from `e.detail.time` in an `hf-seek` listener [doc] — [runtimes.md](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes/references/runtimes.md)
- Agent edit has two paths: patch the HTML, or use timeline verbs (`timeline move|trim|split|set|duplicate|delete <ref>` with `--plan --json`). `timeline apply plan.json` runs a batch and prints a `receipt`; `timeline undo receipt.json` reverts it. Overlaps and overruns are refused [doc] — [hyperframes-cli skill](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes-cli/SKILL.md)
- Human and agent history: `history begin --who <you>`, `history --since mine`, `history undo`. Marked as a trial in the skill source [doc] — [hyperframes-cli skill](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes-cli/SKILL.md)
- Render: seeks a paused timeline frame by frame in headless Chrome, encodes with FFmpeg. Targets: local, `--docker`, HeyGen cloud, AWS Lambda, Cloud Run [doc] — [hyperframes-cli skill](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes-cli/SKILL.md)
- Capture uses BeginFrame with a screenshot fallback; v0.9.6 skips the screenshot on frames the page reports unchanged [doc] — [changelog](https://hyperframes.heygen.com/changelog)
- Determinism: the contract bans `Date.now()`, unseeded `Math.random()`, network fetches, timers and `repeat: -1` [doc] — [hyperframes SKILL.md](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes/SKILL.md)
- Determinism: `render --docker` is annotated "byte-identical". Host GPU is `auto` locally and off in Docker [doc] — [preview-render.md](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes-cli/references/preview-render.md)
- Determinism: HeyGen's own guide warns that breaking the rules "fails quietly" — [HyperFrames vs Remotion guide](https://hyperframes.heygen.com/guides/hyperframes-vs-remotion)
- Audio: `<audio>` tags on the same timeline, with `data-volume` (up to +12 dB), `data-fade-in/out`, `data-automation` envelopes. Every `<audio>` needs an `id` or it is left out of the mix [doc] — [format.md](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes/references/format.md); [SKILL.md](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes/SKILL.md)
- Audio commands: `beats`, `normalize-audio`, `tts`, `transcribe`, and `media-use resolve` for music/SFX/voice [doc] — [hyperframes-cli skill](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes-cli/SKILL.md); [media-use](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/media-use/SKILL.md)
- Licence: Apache-2.0, "no per-render fees or commercial-use thresholds" — [repo](https://github.com/heygen-com/hyperframes)
- Paid layer: `reverse-any-video` is a "HyperFrames Pro feature", and cloud render of final cuts needs a paid plan [doc] — [reverse-any-video](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/reverse-any-video/SKILL.md); [changelog](https://hyperframes.heygen.com/changelog)

**Raylight (Frames of Motion Inc.; hosted, closed source)**
- Scene format: projects contain shots; shots contain layers, animations, camera moves and sounds. `get_project_overview` also returns the coordinate system, colors, fonts and media. The schema is not published in the docs I could read [doc] — [MCP docs](https://www.raylight.app/mcp/docs)
- Timing: "Add animation blocks to the timeline, drag their edges to set timing", rather than keyframe graphs [claim] — [raylight.app](https://www.raylight.app/)
- Agent edit: `apply_edits` runs up to 200 edits per call across layers, animations, cameras, lights, frames, sound and effects. Edits appear live and can be undone in the editor [doc] — [MCP docs](https://www.raylight.app/mcp/docs)
- `code_to_layers` converts React and Tailwind into layer operations; the code is "parsed, never executed" [doc] — [MCP docs](https://www.raylight.app/mcp/docs)
- Render: editing and rendering need the project open in a browser tab at raylight.app; the tab can sit in the background [doc, listing] — [mcp.so](https://mcp.so/servers/raylight)
- Render: `export_video` renders in the cloud (720p, 1080p, 4K; 24–60 fps), Pro and up. Timeouts: 60 s reads, 3 min renders, 4 min edit batches [doc] — [MCP docs](https://www.raylight.app/mcp/docs)
- Determinism: no determinism guarantee found. The docs do say stills use the real renderer, so what you see in a still is what exports, while preview renders may differ [doc] — [MCP docs](https://www.raylight.app/mcp/docs)
- Two entry points. The editor tools above, and a production pipeline: brief → free pitch (`shot.durationMs`, `beat`, `visual`, `text`, `voiceover`) → greenlight → render. Productions are 5–15 s at 60 credits/s (300–900 credits; 1 credit = 1 cent) [doc] — [llms-full.txt](https://www.raylight.app/llms-full.txt)
- Audio: `format.sound` toggles voiceover, music and SFX in productions; sound is an `apply_edits` target in the editor [doc] — [llms-full.txt](https://www.raylight.app/llms-full.txt); [MCP docs](https://www.raylight.app/mcp/docs)
- Price (yearly-billed monthly rate, monthly rate in brackets): Free $0; Hobby $12 ($15); Pro $24 ($29); Max $49 ($59); Team $239 ($299); Business $799 ($999); Enterprise from $10,000/yr — [pricing](https://www.raylight.app/pricing)
- MCP calls per week: 50 / 1,000 / 5,000 / unlimited for Free / Hobby / Pro / Max; over the cap each call costs 2 credits — [MCP docs](https://www.raylight.app/mcp/docs)
- Inconsistency: `get_import_report` documents After Effects and Figma imports, while the landing page marks the Figma plugin "Soon" — [MCP docs](https://www.raylight.app/mcp/docs); [raylight.app](https://www.raylight.app/)

**invideo connector (hosted; `https://mcp.invideo.io/mcp`)**
- Document: a project holds notebook pages, threads, sequences and timelines, all addressed by URL. "A URL is the handle", nothing is remembered between calls, and every result carries `next` advice [doc] — [MCP tools](https://docs.invideo.io/reference/mcp-tools.md)
- Timing: fields ending `_f` are frames at the timeline rate (may be fractional); `_seconds` fields are seconds; ranges are start-inclusive, end-exclusive [doc] — [edit operations](https://docs.invideo.io/reference/edit-operations.md)
- **Agent edit (the most rigorous protocol I found):** `edit_timeline` takes `timeline_id`, `expected_state_token`, `operations[]` and `dry_run`. Operations land all or none. A stale token is refused as a conflict. Retrying an identical request after a timeout is safe [doc] — [edit operations](https://docs.invideo.io/reference/edit-operations.md)
- "Explicit values only. ... There is no natural-language editing." `timeline_catalog` returns each op's exact fields on demand, and unknown ops and fields are refused [doc] — [edit operations](https://docs.invideo.io/reference/edit-operations.md)
- Op families: placement, cutting, tracks, text and captions, shapes, effects, transitions, color, audio and buses, keyframes, markers and guides, nesting, timelines, custom shaders (`add_custom_effect`, `add_custom_transition`) [doc] — [edit operations](https://docs.invideo.io/reference/edit-operations.md)
- History: `timeline_history` covers `checkpoint`, `restore`, `create_branch`, `declare_final` and more. `register` names an agent, and `message`/`inbox` connect agents in a project [doc] — [MCP tools](https://docs.invideo.io/reference/mcp-tools.md)
- Render: `export` format `video` renders a 1080p MP4; `premiere`, `final_cut`, `davinci` produce project files, and `import_timeline` round-trips XML and OTIO [doc] — [agents guide](https://docs.invideo.io/agents.md); [MCP tools](https://docs.invideo.io/reference/mcp-tools.md)
- Determinism and engine: not documented in the pages read.
- Audio: buses, sends, ducker, compressor, EQ, limiter; analysis through `media` ops [doc] — [edit operations](https://docs.invideo.io/reference/edit-operations.md); [MCP tools](https://docs.invideo.io/reference/mcp-tools.md)
- Price: edits and exports are free on every plan; generation, transcripts and paid stock cost credits. Plan prices vary by region and are on a separate page [doc] — [plans](https://docs.invideo.io/account/plans.md)
- A tool `import-claude-motion-from-url` imports an MP4 from Anthropic's Claude Motion [doc] — [MCP tools](https://docs.invideo.io/reference/mcp-tools.md)

**Rendley MCP (hosted; server source Apache-2.0)**
- Agent edit: delegation. `edit_video` starts a job on the Rendley Agent, `check_edit` polls, `cancel_edit` stops. Also `export_project`, `check_export`, and project and workspace tools [doc] — [rendley-mcp src/tools](https://github.com/rendleyhq/rendley-mcp/tree/HEAD/src/tools)
- Project format: the SDK serialises a project to JSON. Effects are WebGL/GLSL, and rendering runs on-device or on a self-hosted server with "multi-chunking" [claim] — [Rendley blog](https://rendley.com/blog/imgly-cesdk-alternative)
- Server implementation: Playwright Chrome, with `CPU_ONLY` for software WebGL (SwiftShader) [doc] — [rendley-mcp README](https://github.com/rendleyhq/rendley-mcp)
- Motion graphics: the connected model writes "editable motion-clip code", and "Rendley validates it" before placing it. Criteria are not stated. This path uses no Rendley credits [doc] — [capabilities](https://docs.rendley.com/mcp/capabilities/)
- Output: MP4 (H.264) or WebM (VP8), 360p to 4K [doc] — [capabilities](https://docs.rendley.com/mcp/capabilities/)
- Audio: mixing, voiceover, music, SFX, speech enhancement, dubbing [doc] — [capabilities](https://docs.rendley.com/mcp/capabilities/)
- Price: editing and exporting need a paid plan — [getting started](https://docs.rendley.com/mcp/getting-started/). SDK: Free (localhost, watermark per its FAQ), Pro $150/month, Enterprise custom; the blog's table and FAQ disagree on the watermark — [Rendley blog](https://rendley.com/blog/imgly-cesdk-alternative)
- Endpoint conflict: the README gives `https://mcp.rendley.com/mcp` — [repo](https://github.com/rendleyhq/rendley-mcp); the docs give `https://mcp.rendley.com/mcp/automation` — [getting started](https://docs.rendley.com/mcp/getting-started/)

**claude-motion, whaleyxbt (no releases; last push 2026-10-09)** — not an engine; a toolkit on top of Remotion. Unrelated to Anthropic's Claude Motion.
- Format: Remotion scenes, plus every beat as a named timestamp in `timeline.json`; scenes, sound and review all read it, so retiming retimes everything [doc] — [README](https://github.com/whaleyxbt/claude-motion)
- Four skills: `motion-design`, `review-loop`, `sound-design`, `web-sims` — [repo tree](https://github.com/whaleyxbt/claude-motion/tree/HEAD/.claude/skills)
- Second pipeline: one HTML page per sim with `render(t)` as a pure function of time, stepped by headless Chromium into ffmpeg, cited at 60 fps 1440×1800 — [README](https://github.com/whaleyxbt/claude-motion)
- Audio: stdlib-only Python synth (typing, clicks, whooshes, risers, impacts, pads), a mixer, and mastering to −14 LUFS with true peak under −2 dBFS; `beats.py` detects tempo, bars and drop — [README](https://github.com/whaleyxbt/claude-motion)
- Licence: MIT; Remotion's licence still applies underneath — [README](https://github.com/whaleyxbt/claude-motion)
- Its README still lists `@remotion/mcp` as an optional add-on, and that hosted server has since closed — [README](https://github.com/whaleyxbt/claude-motion); [ai/mcp](https://github.com/remotion-dev/remotion/blob/HEAD/packages/docs/docs/ai/mcp.mdx)

**Motion Canvas (v3.17.2, 2024-12-14)**
- Format: a TypeScript library using generators, plus an editor with real-time preview; aimed at vector animations synced to voice-over, not at replacing video editors — [docs](https://motioncanvas.io/docs/)
- Timing: `yield*` sequencing. `waitUntil` names a time event that is adjusted in the editor rather than as a hard-coded number in code — [time-events](https://github.com/motion-canvas/motion-canvas/blob/HEAD/packages/docs/docs/getting-started/time-events.mdx)
- Agent edit: rewrite or patch TS. I found no official agent skill or MCP. A third-party review also says it lacks Remotion's official skill and prompt workflow [2nd] — [eesel search result](https://www.eesel.ai/blog/claude-motion-alternatives)
- Render: FFmpeg exporter, described in its own docs as "still relatively new" — [video exporter](https://github.com/motion-canvas/motion-canvas/blob/HEAD/packages/docs/docs/getting-started/rendering/video.mdx)
- Licence: MIT — [repo](https://github.com/motion-canvas/motion-canvas)

**Revideo (v0.11.0, 2026-07-10; moved to `midrender/revideo`)**
- Format: a scene is a generator function (`makeScene2D('name', function* (view) { ... })`) with JSX nodes and `yield*` timing. "A scene is plain TypeScript, so Claude or Codex can produce one from a prompt." It is the engine behind Midrender — [README](https://github.com/midrender/revideo)
- Render: `renderVideo()`, a render endpoint from the CLI, serverless deployment such as Cloud Run, and worker-split parallel rendering (PR #74) — [README](https://github.com/midrender/revideo); [PR #74](https://github.com/midrender/revideo/pull/74)
- Audio: `<Video/>` and `<Audio/>` components with audio export and "frame-accurate synchronization" [claim] — [README](https://github.com/midrender/revideo)
- Telemetry on by default (PostHog; `DISABLE_TELEMETRY=true`). Licence MIT — [README](https://github.com/midrender/revideo)

**Theatre.js (npm `@theatre/core` 0.7.2; last repo push 2024-08-14)**
- Format: project state is a JSON object, kept in `localStorage` while the studio is open, exportable and loadable through `getProject`'s `state` option. A good data-model reference, but not a video renderer in the sources read — [Projects doc](https://www.theatrejs.com/docs/latest/manual/projects)
- Status: the README says development moved to a private repo ahead of 1.0; the public repo has had no push since August 2024 — [repo](https://github.com/theatre-js/theatre)
- I found no official MCP or agent tooling and no evidence of a 2.0 — [releases page](https://theatrejs.com/docs/latest/releases)
- GitHub reports Apache-2.0 for the repo — [repo](https://github.com/theatre-js/theatre)

**Manim (Community v0.22.1, 2026-10-27; 3b1b v1.7.2, 2024-12-13)**
- Format: Python. Animations are played by calling `Scene.play()`; sound is `add_sound(sound_file, time_offset, gain)` — [Scene reference](https://docs.manim.community/en/stable/reference/manim.scene.scene.Scene.html)
- Renderers: Cairo and OpenGL modules; a `--disable_caching` flag exists — [renderer dir](https://github.com/ManimCommunity/manim/tree/HEAD/manim/renderer); [config guide](https://docs.manim.community/en/stable/guides/configuration.html)
- Agent edit: rewrite the Python and re-render. The largest MCP (`abhiemj/manim-mcp-server`, 656 stars, last push 2025-05) has just `execute_manim_code(manim_code)` and `cleanup_manim_temp_dir(directory)` — [server source](https://github.com/abhiemj/manim-mcp-server/blob/HEAD/src/manim_server.py)
- Licence: MIT — [ManimCommunity/manim](https://github.com/ManimCommunity/manim)

**After Effects MCP servers (all community)**
- `Dakkshin/after-effects-mcp` (843 stars, MIT, last push 2026-04): direct verbs such as `setLayerKeyframe`, `setLayerExpression`, `batchSetLayerProperties`, `createCamera`, `setLayerMask`, through a bridge panel script — [README](https://github.com/Dakkshin/after-effects-mcp)
- `JUNKDOGE-JOE/after-effects-mcp` ("ae-mcp", v0.11.1, 91 stars, MIT): exactly 16 tools, a CEP extension plus a native AEGP plug-in. Writes go through `ae_exec` (ExtendScript) or `ae_nativeExec` (needs an operation key and an Undo group, then an independent readback) — [REFERENCE.md](https://github.com/JUNKDOGE-JOE/after-effects-mcp/blob/HEAD/docs/REFERENCE.md)
- ae-mcp's workflow: "read → execute → preview → correct → save for reuse". Successful scripts become replayable tools (`ae_toolSave`) — [README](https://github.com/JUNKDOGE-JOE/after-effects-mcp)
- Render and timing: the After Effects host itself. App cost $22.99/month (annual plan) [2nd] — [eesel](https://www.eesel.ai/blog/claude-motion-alternatives)

**Blender MCP (`ahujasid/mcp-for-blender`, formerly `blender-mcp`; community, MIT)**
- Architecture: a Blender addon runs a socket server; a Python MCP server talks to it — [README](https://github.com/ahujasid/mcp-for-blender)
- Agent edit: `execute_blender_code` runs arbitrary Python in Blender. Others include `get_scene_info`, `look`, `generate_3d`, `search_assets`, `import_asset` — [server.py](https://github.com/ahujasid/mcp-for-blender/blob/HEAD/src/blender_mcp/server.py)
- Price: free plus a Premium tier for hosted 3D generation (Meshy, Hunyuan3D, Tripo, Rodin) — [README](https://github.com/ahujasid/mcp-for-blender)

**Rive (official MCP and CLI; runtime MIT)**
- Two agent paths. The desktop Editor (Windows and macOS only) runs a local MCP at `http://127.0.0.1:9791/mcp`, editing artboards, hierarchy, bones, linear animations, state machines, keyframes, view models, Luau scripts and WGSL shaders [doc] — [Rive MCP](https://rive.app/docs/editor/ai/mcp)
- The MCP refuses and undoes edits that would make runtimes reject or crash on a file, e.g. two colors on one fill [doc] — [Rive MCP](https://rive.app/docs/editor/ai/mcp)
- The CLI path: `rive create` writes `AGENTS.md` and `CLAUDE.md`, and the agent writes **RML**, Luau and shaders into project files while a live preview rebuilds on save [doc] — [Working with AI Agents](https://rive.app/docs/cli/agents)
- Scripts are type-checked against definitions generated from the C++ engine — [Why Luau](https://rive.app/blog/why-scripting-runs-on-luau)
- Price: Free $0, Cadet $9, Voyager $32, Enterprise $120 per seat/month; the page has a yearly/monthly toggle and I could not tell which rate these are — [pricing](https://rive.app/pricing)
- Remotion (a `rive` package) and Revideo (`Rive.ts`) both embed Rive as a component — [Remotion packages](https://github.com/remotion-dev/remotion/tree/HEAD/packages); [Revideo components](https://github.com/midrender/revideo/tree/HEAD/packages/2d/src/lib/components)

**Lottie-based tools**
- Lottie Creator MCP (announced 2026-04-15): an agent "can create layers, adjust timing, generate variations, and run accessibility checks", and returns a dotLottie file [claim] — [LottieFiles blog](https://lottiefiles.com/blog/working-with-lottie-animations/your-ai-can-now-control-lottie-creator-heres-what-that-actually-means.md)
- The vendor advises naming layers (`left_arm`, `bg_circle`) because the AI reads them to understand structure, and importing your own SVGs because generated illustration is unpredictable [claim] — [same post](https://lottiefiles.com/blog/working-with-lottie-animations/your-ai-can-now-control-lottie-creator-heres-what-that-actually-means.md)
- A separate hosted LottieFiles MCP has four "workbench" tools over account data; it does not author animation. Limits: query depth 10, 1 MB responses, 30 s upstream [doc] — [LottieFiles MCP](https://docs.lottiefiles.com/en/platform/mcp)
- Runtime: `lottie-web` is at 5.13.0, npm metadata last modified 2025-05 — [npm](https://www.npmjs.com/package/lottie-web). `dotlottie-web` (Rust + WASM) is the active player, released 2026-11-02 — [repo](https://github.com/LottieFiles/dotlottie-web)

**Notable newcomers**
- **Anthropic Claude Motion** (beta, 2026-10-08): announced with Dashboards — [Anthropic post](https://claude.com/resources/articles/dashboards-and-motion). Secondary reporting: Team and Enterprise only, an artifact template, code-written animation with no video model, MP4 export, edits by chat or built-in editor, handoff to Adobe, Descript, HeyGen, Higgsfield, invideo, Luma, Runway [2nd] — [eesel](https://eesel.ai/blog/claude-motion)
- **Diffusion Studio editor** (MPL-2.0, last push 2026-10-18): the document is SolidJS JSX (`<stage>`, `<scene>`, `<video start end>`, `<text>`) mounted into an ECS. **Two-way:** every element has an `id`, so a canvas drag or a trim is written back to source as a prop. Agents use MCP or the identical `diffusion`/`dapi` CLI, and every result is one JSON object [doc] — [README](https://github.com/diffusionstudio/editor)
- Diffusion Studio licensing: `@diffusionstudio/core` on npm is under a separate non-commercial licence, so check licence scope before borrowing code [2nd search result] — [npm](https://npmjs.com/package/%40diffusionstudio%2Fcore)
- **Hera**: three MCP tools only: `create_video` (prompt, returns `video_id`), `get_video` (poll), `upload_file`. A prompt-level API with no timeline ops [doc] — [Hera MCP](https://docs.hera.video/mcp-server.md)
- **Twick** (546 stars, last push 2026-06, licence unrecognised by GitHub): "AI-powered video editor SDK built with React" — [repo](https://github.com/ncounterspecialist/twick)
- `virodeveloper/rive-mcp`: editor-less MCP working on `.riv` files, without Luau or Layout generation; 0 stars — [repo](https://github.com/virodeveloper/rive-mcp)

### Inferences
- invideo's edit protocol (state token, atomic batch, dry run, op catalog, idempotent retry) is the most directly borrowable design. It solves human-and-agent concurrent editing at the protocol level, and it applies to any JSON timeline.
- Remotion shutting its MCP in favour of skills, and HyperFrames being CLI-plus-skills, point to file-and-CLI as the winning shape for local engines. MCP survives where the document is hosted (Raylight, invideo, Rendley) or inside a host app (Rive, AE, Blender). This is a pattern from a small sample, not a measured trend.
- "Agent patches code" and "human drags in a GUI" are converging through write-back: Remotion Studio, Diffusion Studio and HyperFrames Studio all write to source. The enabling requirement is the same in each: stable ids and inline literal props.
- HyperFrames' byte-identical wording appears only on the Docker path. Treat local GPU renders as not byte-identical until tested.
- For a `window.seek(t)` canvas engine, Revideo and Motion Canvas are the closest architectures, but their stateful generators are harder to seek randomly than a pure `seek(t)`. I did not test this; it rests on general knowledge of generators.
- Theatre.js looks stalled, and Motion Canvas's code is close to it (last release 2024-12; recent commits are docs). Borrow ideas from them, not dependencies.

### Gaps
- Raylight's layer and animation schema and `apply_edits` op list are not in the public docs I could read; `get_editor_capabilities` needs a signed-in session, and `https://api.raylight.app/v1/openapi.json` was not fetched and appears to cover productions and webhooks per the docs index. `llms-full.txt` chunks read showed no such schema, with the final ~23k characters unread.
- Raylight, invideo, Rendley and Claude Motion publish no determinism guarantees or renderer internals in the pages read.
- Claude Motion's scene format and renderer are undocumented in what I reached; the help article's content did not extract, so those details rest on secondary reporting.
- HyperFrames plan prices: `hyperframes.heygen.com/pricing` returned 404; v0.9.10 shows the price via `hyperframes billing`. Not run.
- invideo regional prices, Rive and Lottie audio handling, and Rive video export were not established.
- Motion Canvas audio, its storage of time events (I recall `.meta` files, unverified), and Revideo/Motion Canvas determinism guarantees were not confirmed from docs.
- Theatre.js per-package licensing (I recall the studio package differing from core) was not verified.
- Autograph 2027 (Maxon) reportedly ships an MCP; the article could not be fetched, so this rests on one search result title — [Digital Production](https://digitalproduction.com/2026/10/15/autograph-2027-mcp-cinema-4d-compositing/).

## 2. Self-check tools given to agents

### Takeaway
HyperFrames has by far the deepest automated verification: browser-measured layout, contrast, motion-intent assertions and craft warnings, all in JSON with selectors and fixes. Raylight and invideo offer strong frame and audio inspection but thinner structural checks. Remotion ships best-practice skills and frame rendering with no layout auditor that I could find, which is the gap claude-motion fills with contact sheets.

### Cited Findings

**HyperFrames** — sources: [lint/check/snapshot reference](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes-cli/references/lint-validate-inspect.md), [motion.md](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes/references/motion.md), [CLI skill](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes-cli/SKILL.md)

| Tool | Returns |
|---|---|
| `lint [--json]` | Static findings: missing `data-composition-id`, overlapping tracks, unregistered timelines, GSAP/CSS transform conflicts, `audio_src_not_found`, `nested_clip_never_visible`, `font_family_without_font_face` |
| `check --json` | `{ok, browserSkipped, lint, runtime, layout, motion, contrast, craft, hdr, snapshots}`. Each finding has selector, `data-*` identity, source file, bbox, sample time. Flags: `--samples`, `--at`, `--at-transitions`, `--tolerance`, `--strict`, `--snapshots` |
| `check` runtime | Console errors, unhandled exceptions, failed network requests |
| `check` layout | Text overflow, clipped text, held overlaps and occlusion, `canvas_covered`, escaped children. Severity is persistence-aware: a transient at one sample is info, held issues gate |
| `check` contrast | WCAG AA at 5 grid points per text; measured vs required ratio and a `suggestedColor` |
| `check` craft (warnings) | `line_unread` (reading-time floor: 0.4 s for 1–2 words, else ¾ × (0.5 s + 0.3 s per word), so 3 words = 1.05 s and 6 words = 1.73 s; last line 2 s), `dead_stretch` (>3 s no change), `text_below_floor` (<2.6% of short side), `first_frame_empty`, `film_silent` |
| `check` audio | `audio_source_unreadable`, `audio_source_rejected`, `audio_starts_past_source_end`, `audio_clip_silent`, `audio_none` |
| `*.motion.json` sidecar | Assertions `appearsBy`, `before`, `staysInFrame`, `keepsMoving`, failing as `motion_appears_late`, `motion_out_of_order`, `motion_off_frame`, `motion_frozen`; a missing selector fails loudly as `motion_selector_missing` |
| `snapshot` | PNGs: `--at`, `--range`, `--composition`, `--zoom '#id'`, `--angle iso`, `--against ref.mp4`; `--review` gives beat sheet, seam strips and phone sheet |
| `keyframes --json` | Keyframes and motion paths (GSAP, CSS, anime.js): property, time, value, ease. `--shot motion.png` draws real element samples and the path |
| `timeline --json` | Clips with `absStart`, `absEnd`, file, nesting, `durationSource` |
| `compare`, `grade-compare`, `audio`, `beats` | Comparison and audio inspection (return shapes not read) |

**Raylight** — [MCP docs](https://www.raylight.app/mcp/docs)

| Tool | Returns |
|---|---|
| `render_stills` | Real rendered frames at chosen times, **with layer positions** |
| `render_filmstrip` | Strip of frames across a span, for pacing |
| `render_waveform` | Mix waveform and spectrogram with visual beats marked |
| `check_sync` | Exact offsets between sounds and the visual beats they should match |
| `get_shot_details` / `get_project_overview` | One shot in full / the whole project |
| `score_import_fidelity` | Frame-by-frame match of an import against its AE or Figma source |
| `get_import_report` | What an import kept editable and what it flattened |
| `get_design_guide` | Craft rules and template beat sheets |
| `get_editor_capabilities` | The server's own tool list |

**invideo** — [MCP tools](https://docs.invideo.io/reference/mcp-tools.md), [agents guide](https://docs.invideo.io/agents.md)

| Tool | Returns |
|---|---|
| `check_timeline` | Structural findings, each with what's wrong and how to fix; "does not judge the edit" |
| `capture` | Rendered frames at `at_seconds`, with every layer, effect and text |
| `get_timeline` | Modes `overview`, `window`, `collection`, `inspect`; short ids; `state_token` |
| `inspect_objects` | Every changeable property of given ids |
| `timeline_catalog` | Ops, effects, transitions and exact fields |
| `media` ops | `metadata`, `video.frames`, `audio.waveform`, `audio.loudness`, `audio.content`, `audio.onsets`, `audio.markers`, `audio.key`, `audio.sections`, `audio.beats`, `audio.transcript` |
| `generate` with `dry_run` | The price, with nothing started |

The guide says: "Never tell the person a video is done without looking at it." — [agents guide](https://docs.invideo.io/agents.md)

**Diffusion Studio** — [README](https://github.com/diffusionstudio/editor)

| Tool | Returns |
|---|---|
| `capture` | Frames as an export would produce them, by scene id; contact sheet or PNGs |
| `check` | Structural mistakes in a subtree: black-frame gaps, never-visible nodes, failed sources; stats |
| `probe`, `grab`, `filmstrip`, `waveform`, `transcribe`, `listen` | Media metadata, frames, grid, waveform with silence flagged, word transcript, multimodal Q&A |
| `screenshot`, `logs` | App window and console |

**After Effects (ae-mcp)** — [REFERENCE.md](https://github.com/JUNKDOGE-JOE/after-effects-mcp/blob/HEAD/docs/REFERENCE.md)
- `ae_previewFrame`: `time`/`times`, `range:{start,end,count}` with a contact-sheet grid, and `compare:{a,b,mode,threshold}` returning `changedRatio`, `changedPixels`, `meanAbsDiff`, `maxAbsDiff`, changed-region `bbox`.
- Others: `ae_read`, `ae_validateExpressions`, `ae_checkpoint`, `ae_revert`, `ae_execRecover`.

**Blender** — [server.py](https://github.com/ahujasid/mcp-for-blender/blob/HEAD/src/blender_mcp/server.py)
- `look`: one image. `mode`: `viewport`, `camera`, `angles`, or `frames` (a strip over the animation). `shading`: `solid`, `material`, `rendered`, `wireframe`, `xray`. Its docstring directs agents to `get_scene_info` for counts, sizes and positions.

**Rive** — [Working with AI Agents](https://rive.app/docs/cli/agents), [Rive MCP](https://rive.app/docs/editor/ai/mcp)
- `rive <dir> --verify`, `rive inspect --summary`, `rive <dir> --screenshot`, `rive docs`, `rive schema`.
- MCP: script diagnostics, recompile, test, code search, console output.

**Remotion**
- `npx remotion still`, and `render out/frames --frames=0,30,90` for several stills in one call — [remotion-render](https://github.com/remotion-dev/skills/blob/HEAD/skills/remotion-render/SKILL.md)
- WebMCP tools in Studio (from v4.0.518): selection, composition HTML, "current outlines of elements and their geometry", playhead, Studio error overlay, render jobs. Only ChatGPT Codex among major harnesses supports WebMCP — [webmcp](https://github.com/remotion-dev/remotion/blob/HEAD/packages/docs/docs/ai/webmcp.mdx)
- The repo has an ESLint plugin and a `skills-evals` package with `scenarios.ts` — [packages](https://github.com/remotion-dev/remotion/tree/HEAD/packages)

**claude-motion** — [README](https://github.com/whaleyxbt/claude-motion)
- `npm run sheet -- --video <mp4>`: contact sheet per beat (`--from 3 --to 5 --every 0.2` to scrub a transition). The agent reads it against a checklist: collisions, clipping, holds, safe area, phone readability. The check is the model looking, not a measurement.
- `npm run wave`: waveform with beat markers, LUFS and true peak.

**Rendley** — `check_edit` polls an edit job, and motion code is validated with no stated criteria — [src/tools](https://github.com/rendleyhq/rendley-mcp/tree/HEAD/src/tools); [capabilities](https://docs.rendley.com/mcp/capabilities/)

**Lottie Creator** — accessibility audit: contrast, excessive motion, WCAG, with suggested fixes [claim] — [LottieFiles blog](https://lottiefiles.com/blog/working-with-lottie-animations/your-ai-can-now-control-lottie-creator-heres-what-that-actually-means.md)

**Manim MCP** — no self-check tool; execute and return the video — [server source](https://github.com/abhiemj/manim-mcp-server/blob/HEAD/src/manim_server.py)

### Inferences
This project's engine has `check.mjs`, `holds.mjs`, `shots.mjs` and `--scan` (per the repo's `AGENTS.md`), so it already covers much of this. Candidates it may lack, by value:
- **Declared motion-intent assertions** (`*.motion.json`). A typo'd selector failing loudly is the subtle part worth copying.
- **Persistence-aware severity** (one-sample transient = info, held = gate). This should cut false positives on mid-flight frames.
- **Reading-time floor** with a formula per word count (`line_unread`), and `first_frame_empty`.
- **Contrast findings carrying a suggested fix**, which removes a screenshot round-trip.
- **Sound-to-visual offset as a tool result** (`check_sync`).
- **Numeric frame diff** with changed-region bbox (`ae_previewFrame compare`).
- **Stills that return layer geometry alongside pixels** (`render_stills`).

Agent-readable JSON with a fix hint per finding appears in every strong toolset, so it looks like the baseline for agents. Vision-only review (claude-motion) is the cheapest approach and can't catch what a measurement catches between sampled frames.

### Gaps
- Return schemas for Raylight tools beyond their one-line descriptions are not public in what I read.
- Exact return shapes of HyperFrames `compare`, `grade-compare` and `audio` were not read.
- Lottie Creator MCP tool names were not found; its setup guide is on Notion and was not extracted.

## 3. GitHub activity, skills repos and galleries

### Takeaway
Remotion and HyperFrames are both very active, and HyperFrames' star count passed Remotion's within eight months of its repo's creation. Motion Canvas and Theatre.js are effectively dormant. Stars are a weak signal here, and I did not check them for organic growth.

### Cited Findings
All from the GitHub API, 2026-11-04.

| Repo | Stars | Forks | Last push | Licence (per GitHub) | Latest release |
|---|---:|---:|---|---|---|
| [3b1b/manim](https://github.com/3b1b/manim) | 96,100 | 7,889 | 2026-09-09 | MIT | v1.7.2, 2024-12-13 |
| [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) | 78,495 | 7,224 | 2026-11-04 | Apache-2.0 | v0.9.10, 2026-11-04 |
| [remotion-dev/remotion](https://github.com/remotion-dev/remotion) | 70,519 | 5,805 | 2026-11-03 | custom | v4.0.540, 2026-11-02 |
| [ManimCommunity/manim](https://github.com/ManimCommunity/manim) | 42,219 | 3,282 | 2026-11-02 | MIT | v0.22.1, 2026-10-27 |
| [ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) | 33,232 | 3,010 | 2026-10-29 | MIT | none |
| [airbnb/lottie-web](https://github.com/airbnb/lottie-web) | 32,344 | 2,960 | 2025-09-01 | MIT | none via API |
| [motion-canvas/motion-canvas](https://github.com/motion-canvas/motion-canvas) | 19,677 | 888 | 2026-07-02 (docs) | MIT | v3.17.2, 2024-12-14 |
| [theatre-js/theatre](https://github.com/theatre-js/theatre) | 12,854 | 485 | 2024-08-14 | Apache-2.0 | none via API |
| [remotion-dev/skills](https://github.com/remotion-dev/skills) | 6,281 | 688 | 2026-11-02 | none listed | none |
| [midrender/revideo](https://github.com/midrender/revideo) | 4,174 | 220 | 2026-07-15 | MIT | none via API (0.11.0 on npm) |
| [diffusionstudio/editor](https://github.com/diffusionstudio/editor) | 3,464 | n/a | 2026-10-18 | MPL-2.0 | not read |
| [rive-app/rive-runtime](https://github.com/rive-app/rive-runtime) | 1,250 | 133 | 2026-11-04 | MIT | none via API |
| [LottieFiles/dotlottie-web](https://github.com/LottieFiles/dotlottie-web) | 938 | 59 | 2026-11-02 | MIT | dotlottie-react 0.21.1 |
| [Dakkshin/after-effects-mcp](https://github.com/Dakkshin/after-effects-mcp) | 843 | n/a | 2026-04-01 | MIT | not read |
| [whaleyxbt/claude-motion](https://github.com/whaleyxbt/claude-motion) | 816 | 103 | 2026-10-09 | MIT | none |
| [abhiemj/manim-mcp-server](https://github.com/abhiemj/manim-mcp-server) | 656 | n/a | 2025-05-19 | not read | not read |
| [ncounterspecialist/twick](https://github.com/ncounterspecialist/twick) | 546 | n/a | 2026-06-04 | custom | not read |
| [diffusionstudio/skills](https://github.com/diffusionstudio/skills) | 146 | n/a | 2026-10-22 | not read | not read |
| [diffusionstudio/open-projects](https://github.com/diffusionstudio/open-projects) | 127 | n/a | 2026-09-22 | MIT | not read |
| [JUNKDOGE-JOE/after-effects-mcp](https://github.com/JUNKDOGE-JOE/after-effects-mcp) | 91 | n/a | 2026-10-22 | MIT | v0.11.1 per README |
| [rendleyhq/rendley-mcp](https://github.com/rendleyhq/rendley-mcp) | 0 | n/a | 2026-07-20 | Apache-2.0 | not read |

Skills and galleries:
- HyperFrames skills upstream: `hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `media-use`, `figma`, `slideshow`, `remotion-to-hyperframes`, `reverse-any-video`, `style-sampling` — [skills dir](https://github.com/heygen-com/hyperframes/tree/HEAD/skills)
- `reverse-any-video` rebuilds a video as an editable project and checks the render against the original frame by frame — [skill](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/reverse-any-video/SKILL.md)
- HyperFrames gallery: `registry/blocks` has 210 entries, plus `registry/examples` — [registry](https://github.com/heygen-com/hyperframes/tree/HEAD/registry)
- Remotion skills source lives in `packages/skills`, mirrored to `remotion-dev/skills`; templates include `template-prompt-to-motion-graphics`, `template-prompt-to-video`, `template-vibe-code`, `template-music-visualization`, `template-audiogram`, `template-tiktok` — [packages](https://github.com/remotion-dev/remotion/tree/HEAD/packages)
- Community Rive skills: [BowTiedSwan/rive-skills](https://github.com/BowTiedSwan/rive-skills)
- Rendley's server source is public, but it fronts a hosted API — [repo](https://github.com/rendleyhq/rendley-mcp)
- Raylight has a template marketplace and "Inspiration" section — [raylight.app](https://www.raylight.app/)

**Local references are stale.** `docs/references/` in this project holds older skill folders such as `hyperframes-core`, `hyperframes-animation`, `hyperframes-creative`, `hyperframes-keyframes`, `hyperframes-audio`, `hyperframes-studio`. None of those names exist in the current [upstream skills dir](https://github.com/heygen-com/hyperframes/tree/HEAD/skills), which has consolidated into the nine listed above.

### Inferences
- HyperFrames releases extremely often (v0.8.210 to v0.9.10 falls within Oct 27 to Nov 4 in its [changelog](https://hyperframes.heygen.com/changelog)), so its interfaces should be treated as moving. `validate`, `inspect` and `layout` have already been deprecated into `check`.
- Copying HyperFrames' ideas is safer than depending on specifics, and any references here should be re-read at build time.

### Gaps
- I did not obtain star history, so I can't assess whether HyperFrames' growth reflects real use. Fork counts were not collected for repos found by search ("n/a").
- HyperFrames-derived third-party repos were not surveyed (`gh search` timed out).
- `lottie-web`, Theatre.js and `rive-runtime` tag or release cadence may differ from "latest release" API results.

## 4. Primitives shipped that a canvas engine may lack

### Takeaway
The main shipped assets are: HyperFrames' registry (shader transitions, charts, maps, UI mockups, lower thirds), Remotion's package ecosystem (transitions, captions, 3D, Skia, maps, audio visualisation), invideo's named effect, transition and audio-processor catalog, and Manim's math primitives. A pure canvas engine must hand-build most of them, but it can take the taxonomy, not the code.

### Cited Findings

| Category | Remotion | HyperFrames | invideo | Motion Canvas / Revideo | Manim |
|---|---|---|---|---|---|
| Text animation | `text-highlights`, `measuring-text`, `rounded-text-box`, `rough-notation` | `hw-*` handwriting, `code-typing`, `split-flap-board`, `fitTextFontSize` | `add_text`, `style_text_range` | `Txt`, `Code`, `CodeBlock`, `Latex` | text module, `transform_matching_parts` |
| Transitions | 20 presentations: `fade`, `slide`, `wipe`, `flip`, `iris`, `cube`, `crosswarp`, `film-burn`, `book-flip`, `ripple`, ... | `shader-transitions` package; `transitions-*` groups (3d, blur, cover, destruction, dissolve, distortion, grid, light, mechanical, push, radial, scale) | named list: `cross_zoom`, `cube_3d_rotation`, `glitch`, `light_leak`, ... | not in component list; [transitions doc](https://github.com/motion-canvas/motion-canvas/blob/HEAD/packages/docs/docs/getting-started/transitions.mdx) exists | `transform`, `fading` modules |
| Audio-reactive | `audio-visualization.md` rule, `template-music-visualization`, `template-audiogram` | `waveform`, `oscilloscope-trace`, `beat-freeze-cut` blocks, `beats` command | `beat_rock` effect, `audio.beats` | not seen | not seen |
| Captions | `@remotion/captions`, whisper packages, `remotion-captions` skill | `transcribe`, `captions.md`, `data-track-kind="captions"`, `--caption-zone` | `add_captions` and slide/fragment ops | not seen | not seen |
| Camera | not separately seen | `camera-dolly-zoom`, `whip-pan`, `rack-focus`, `snapshot --angle` | `dynamic_zoom`, `dynamic_anchor_zoom` | `Camera.ts` | not read |
| 3D | `@remotion/three`, `svg-3d-engine`, `3d.md` | Three.js/WebGPU via `hf-seek`; `product-turntable`, `code-3d-extrude` | "3D tools" per plans page | Revideo's README shows a custom-projected cube | `three_d` module |
| Shaders | `@remotion/effects`, `skia`, `noise`, `html-in-canvas.md` | `plasma`, `voronoi`, `gabor-noise`, `godrays`, `liquid-metal`, ... | `add_custom_effect`, `add_custom_transition` | `effects.mdx` | `shaders` dir |
| Data viz | not seen as a named package | `data-chart`, `bar-chart-race`, `heatmap`, `us-map*`, `world-map`, `flowchart` | not seen | `Grid`, `Spline`, `Ray` | `graphing`, `table`, `matrix`, `vector_field` |
| Maps | `remotion-maps` skill, `maptiler`; Mapbox, MapLibre, CesiumJS | `us-map-*`, `spain-map`, `nyc-paris-flight` | not seen | none seen | none |
| Motion blur | `@remotion/motion-blur` | `--page-motion-blur` existed, removed from cloud render in v0.9.7 | not seen | not seen | not read |
| Templates | 21 `template-*` packages | `registry/examples`, style templates | briefs and catalogs | `examples` package | none read |
| UI and device | `mac-cursors`, `animated-emoji` | `vfx-iphone-device`, `ios26-liquid-glass`, `macos-notification`, `slack-notification-ad`, `lt-*` lower thirds | stock search | none | none |

Sources for the table: [Remotion packages](https://github.com/remotion-dev/remotion/tree/HEAD/packages), [Remotion presentations](https://github.com/remotion-dev/remotion/tree/HEAD/packages/transitions/src/presentations), [remotion-markup rules](https://github.com/remotion-dev/skills/tree/HEAD/skills/remotion-markup), [HyperFrames blocks](https://github.com/heygen-com/hyperframes/tree/HEAD/registry/blocks), [HyperFrames runtimes](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes/references/runtimes.md), [invideo operations](https://docs.invideo.io/reference/edit-operations.md), [invideo plans](https://docs.invideo.io/account/plans.md), [Motion Canvas components](https://github.com/motion-canvas/motion-canvas/tree/HEAD/packages/2d/src/lib/components), [Revideo components](https://github.com/midrender/revideo/tree/HEAD/packages/2d/src/lib/components), [Manim mobjects](https://github.com/ManimCommunity/manim/tree/HEAD/manim/mobject), [Manim animations](https://github.com/ManimCommunity/manim/tree/HEAD/manim/animation), [Manim renderer](https://github.com/ManimCommunity/manim/tree/HEAD/manim/renderer).

"Not seen" means not present in the listings I read, not proof of absence. Names come from directory listings; I did not read each implementation.

Other points:
- Raylight's named primitives are 3D product mockups, camera moves, focus and bloom, sound, and saved effect styles and components (8 on Free, 200 on paid) — [raylight.app](https://www.raylight.app/); [pricing](https://www.raylight.app/pricing)
- Rendley's are keyframes, transitions, LUT/color grade, karaoke captions, brand kit and multi-format variants — [capabilities](https://docs.rendley.com/mcp/capabilities/)
- HyperFrames' main skill says: before hand-writing a named effect, transition, caption style, chart or card, search the registry — [SKILL.md](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes/SKILL.md)
- Media sourcing as a single verb: `media-use resolve --type <type> --intent "..."` prints one line (`resolved <id> → <path>`), keeps a ledger, and renders never fetch — [media-use](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/media-use/SKILL.md)
- Remotion's repo has a `gsap` package, so GSAP appears on both leading code engines (implementation not read) — [packages](https://github.com/remotion-dev/remotion/tree/HEAD/packages)

### Inferences
Most useful for a canvas engine, in the order I would consider them:
1. **A transition library as named recipes.** The union of Remotion's 20 and HyperFrames' 13 transition groups is a ready taxonomy; shaders need a WebGL path or canvas equivalents.
2. **Karaoke and caption helpers from word-timed transcripts**, including HyperFrames' documented whisper pitfalls (invented "Thank you." over silence; translation by the `small.en` default).
3. **Audio-reactive helpers** driven by precomputed beats, onsets and bands rather than live analysis, which stays compatible with a pure `seek(t)`.
4. **Data viz driven from a tween's `onUpdate`, not the library's own transitions** (HyperFrames' rule), which translates directly to `seek(t)`.
5. Device and UI mockups are high-volume in product videos but are also the lowest-craft items to copy, and copying block artwork needs a licence check.

### Gaps
- I did not diff these lists against this project's `lib/`, so "may lack" is unconfirmed; the writer should check `lib/recipes.js` and `docs/recipes/`.
- HyperFrames block licensing and `registry/components` contents were not read.
- Rive and Lottie primitives were not surveyed in detail since their model is authored assets.

## 5. Benchmarks and render speed

### Takeaway
No neutral same-composition benchmark exists that I could find. The only numbers are vendor-run, and none are like-for-like. Budget your own measurement.

### Cited Findings
| Number | Conditions | Type | Source |
|---|---|---|---|
| 80 s video rendered in 15 s; 2 h video in 12 min | Remotion Lambda, warm functions, us-east-1, ARM64, 2048 MB; 2 h run with `--frames-per-lambda=1080` | Vendor, reproducible per its README | [Remotion Lambda](https://cloudrun.remotion.dev/lambda) |
| ~$0.01 per minute of video | Same setup, `--frames-per-lambda=12`, excludes S3 and transfer | Vendor estimate | [Remotion Lambda](https://cloudrun.remotion.dev/lambda) |
| "up to 200x" concurrency | Lambda | Vendor marketing | [Remotion Lambda](https://cloudrun.remotion.dev/lambda) |
| Agent to MP4: Remotion 12 min 30 s, 10 TS files, 1,037 lines, ~950 MB `node_modules`, no sound; HyperFrames 11 min 50 s, 4 HTML files, 822 lines, nothing installed, music + 5 SFX | 15 s 1080p launch video, Claude Code (Opus 5.5), one run each. Measures agent wall-clock, not render. HeyGen says "a single run decides nothing about quality" | Vendor-run, competitor-authored | [HyperFrames guide](https://hyperframes.heygen.com/guides/hyperframes-vs-remotion) |
| "A 30 s film renders in a minute or two" | Local, unspecified hardware | Vendor guidance | [CLI skill](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes-cli/SKILL.md) |
| 60 fps doubles render time; each worker's Chrome ~256 MB | HyperFrames options table | Vendor docs | [preview-render.md](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes-cli/references/preview-render.md) |
| Example timing line: `compile 0.7s · setup 1.1s · capture 8.1s · encode 5.8s` | An illustrative format example, composition unknown, not a benchmark | Vendor docs | [preview-render.md](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes-cli/references/preview-render.md) |
| Software GPU + screenshot capture is "the slow path" on Linux | No figure given | Vendor docs | [CLI skill](https://github.com/heygen-com/hyperframes/blob/HEAD/skills/hyperframes-cli/SKILL.md) |
| Render limits: 3 min per render call, 4 min per edit batch | Raylight tool timeouts | Vendor docs | [MCP docs](https://www.raylight.app/mcp/docs) |

Also available: `hyperframes benchmark [--runs N] [--json]` runs local configs across fps, quality and workers, so it can produce numbers for your own machine — [benchmark.ts](https://github.com/heygen-com/hyperframes/blob/HEAD/packages/cli/src/commands/benchmark.ts). Not run, per the constraints.

### Inferences
- Browser-capture engines all pay the same bottleneck: screenshot per frame, then encode. Differences between Remotion and HyperFrames locally are likely to come from capture path (BeginFrame), GPU and worker count rather than authoring model. This is reasoning, not measurement.
- HyperFrames v0.9.6's skip-unchanged-frames capture is a cheap idea for any frame-stepped renderer, since a hold need not re-encode a recaptured frame. It may interact with a grain layer, which changes every frame.
- This project's rule to time 1 s of film and multiply is still the only reliable estimate.

### Gaps
- No published speed figures for Raylight, invideo, Rendley, Revideo, Motion Canvas, Manim, Blender or AE MCP paths were found.
- Search summaries mentioned two anecdotes: a blogger's 30 s 1080p at ~3 min local vs ~25 s on Remotion Lambda, and a HeyGen engineer's 60 s vs 162 s plus a 4 min build. I did not trace these to a primary page; do not cite them as data.
- No determinism test results (for example framemd5 comparisons) from any vendor were found.
