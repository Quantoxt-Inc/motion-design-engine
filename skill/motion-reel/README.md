# Motion Reel (Pro)

Brand films rendered from code. Your agent builds the film in your project; the engine
it renders with lives on your machine. This zip is everything the agent needs.

## What's inside

- `SKILL.md` — the pipeline your agent follows (give it to the agent as its instructions).
- `engine.lock` — the engine version this was tested with. Don't edit it.
- `scripts/ensure-engine.sh` — installs the engine on first use, verifies it after.
- `premium/` (Pro only) — recipe sheet, brand presets, client-ready brief template.

## Requirements

- Node.js 20+, `ffmpeg`/`ffprobe`, git. The installer fetches the rest
  (~170 MB Chromium, one time) and tells you exactly what's missing if anything is.
- A coding agent with shell access (Claude Code, OpenCode, Codex CLI, Cursor…).
- Render budget: roughly 20–45 min per film-minute per format. Time 1s first.

## Install (2 minutes, human)

1. Unzip anywhere **outside** your film project (or keep it in the store's downloads —
   it is only read at setup).
2. Tell your agent: *"Follow `path/to/SKILL.md`. Its supporting files
   (`engine.lock`, `scripts/ensure-engine.sh`) are next to it."*
3. The agent runs the installer, scaffolds `./motion/<name>/` in your project, and takes it
   from there. Your approvals happen in chat ("approved") — no accounts, no studio.

## Updates

- The engine is free and public; the skill pins its tested version, so updates never
  break a film in progress. New zips of this pack include new `premium/` material and a
  new pin — re-unzip, point the agent at the new `SKILL.md`, done.
- Support and update notices come through the store page you bought from.

## Rules worth knowing upfront

- Films use your real product UI, logos and copy. No real screenshots = no film.
- You approve the shotlist before any code, and the primary render before other formats.
- You cannot hear the mix from the agent's checks — listen to the final encode yourself.
