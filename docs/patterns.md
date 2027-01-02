# Motion patterns

## Pattern A — Product reel (default)
20s, 60fps, 9:16 first. Energy of a showreel. Structure: hook → product assembles →
3 feature moments (cursor drives) → 1 proof number → logo lockup + CTA.
Full spec: `_raw/quantoxt-inc-solo.md`. Route A (single index.html + seek(t)).

## Pattern B — Educational long-form
75-90s, 24fps, 1920x1080 with captions. Teach ONE cause-and-effect relationship
through story, not facts. Needs voiceover (ElevenLabs key in .env, 125-145 wpm).

### World
Torn paper, dry gouache, crayon, pencil texture. Coral, mustard, teal, cream,
charcoal + soft cardboard shadows. Stop-motion boil: shapes shift 1-2px every few
frames (seeded, deterministic — still pure seek(t)).
One mascot narrator; lock silhouette, eyes, scale, proportions (character sheet first).

### Seven scenes
Hook → familiar world → disruption → mechanism → discovery → consequence → recap.
Every scene must add new understanding. One primary visual idea per shot;
key transformations breathe.

### Per scene, specify
- Learning purpose (exact idea taught)
- Visual (composition, characters, objects, labels, camera)
- Motion (entrance, primary action, secondary reaction, exit)
- Voiceover (final spoken line, written for timing)
- Sound (music cue, ambience, synced tactile effects)
- Transition (the visible object that physically becomes the next scene)

### Narration rules
- Concrete language before technical terms.
- Never duplicate narration in on-screen text. Labels brief.
- Warm, precise, playful in presentation, rigorous about clarity.

### Delivery checklist
Concept → visual system → character sheet → timestamped storyboard →
final voiceover → transition map → sound plan → technical implementation →
complete build. Never stop at a mood board or partial prototype.

### Gates (same as Pattern A — non-negotiable)
Shotlist on beat grid → OK → contact sheet + strips → critique 4 rounds (8+) → full render.
Educational adds: voiceover timing pass (animatic at low res before polish).


## Real 3D devices (lib/device.js)
A phone, tablet or laptop with a screenshot on it, drawn by Three.js into its own WebGL canvas and copied onto the film's 2D canvas.
Measured 2026-11-04 in Playwright's headless Chromium (SwiftShader, no extra flags):
- Same pixels on a repeat draw, after other poses, and in a second browser (`lib/device.test.mjs`), so parallel rendering stays safe.
- About 0.6s per drawn pose at 1400–1500px, on one page. A pose equal to the last one (a hold) reuses the picture and costs nothing.
- With a graphics card (used by itself since 2027-01-02, `docs/parallel-render.md`) a 3D film rendered about 9x faster. The numbers here are software.
- At 60fps with `sub` 4 that is 240 poses per second of moving device, shared across the render workers. Not yet timed in a full film render: time a second first.
