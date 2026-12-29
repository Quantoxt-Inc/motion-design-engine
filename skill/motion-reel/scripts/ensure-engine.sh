#!/usr/bin/env bash
# Install / verify / update the motion-reel engine. Idempotent: safe to run at the start of every film.
#   bash ensure-engine.sh                 install the engine.lock tag if missing, doctor the machine
#   bash ensure-engine.sh --update        install the newest tag and rewrite engine.lock
#   bash ensure-engine.sh --prune         delete engine tags older than the current one
# Prints MOTION_ENGINE=<path> on success (eval it or export it by hand).
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOCK="$SKILL_DIR/engine.lock"
HOME_DIR="${MOTION_ENGINE_HOME:-$HOME/.motion-engine}"
REPO="https://github.com/Quantoxt-Inc/motion-design-engine.git"

die() { echo "ensure-engine: $*" >&2; exit 1; }

want=""
if [[ "${1:-}" == "--update" ]]; then
  tag="$(git ls-remote --tags --sort=-v:refname "$REPO" 2>/dev/null | head -1 | sed 's/.*refs\/tags\///;s/\^{}$//')"
  [[ -n "$tag" ]] || die "could not list tags (network/git?). Pass a tag via: MOTION_TAG=vX.Y.Z bash ensure-engine.sh"
  echo "$tag" > "$LOCK"
  want="$tag"
elif [[ "${1:-}" == "--prune" ]]; then
  want="$(cat "$LOCK" 2>/dev/null || true)"
  [[ -n "$want" ]] || die "no engine.lock to prune against"
  for d in "$HOME_DIR"/*/; do
    [[ -d "$d" && "$(basename "$d")" != "$want" ]] && rm -rf "$d" && echo "pruned $(basename "$d")"
  done
  echo "MOTION_ENGINE=$HOME_DIR/$want"
  exit 0
else
  want="${MOTION_TAG:-$(cat "$LOCK" 2>/dev/null || true)}"
  [[ -n "$want" ]] || die "no tag: engine.lock is missing and MOTION_TAG is unset"
fi

ENGINE="$HOME_DIR/$want"

# ── Doctor: Node, ffmpeg, git/tar for install ──
node_major="$(node -v 2>/dev/null | sed 's/v\([0-9]*\).*/\1/')" || node_major=""
[[ -n "$node_major" && "$node_major" -ge 20 ]] || die "Node.js 20+ is required (found: $(node -v 2>/dev/null || echo none)). Install it, then re-run."
command -v ffmpeg >/dev/null || die "ffmpeg is required and was not found. Install it (e.g. apt/brew), then re-run."
command -v ffprobe >/dev/null || die "ffprobe is required (it ships with ffmpeg) and was not found. Reinstall ffmpeg, then re-run."

# ── Install the tag if missing ──
if [[ ! -f "$ENGINE/.ready" ]]; then
  mkdir -p "$HOME_DIR"
  rm -rf "$ENGINE"
  if command -v git >/dev/null; then
    git clone --depth 1 --branch "$want" "$REPO" "$ENGINE" >&2 || die "clone of tag $want failed"
  elif command -v curl >/dev/null && command -v tar >/dev/null; then
    mkdir -p "$ENGINE"
    curl -fsSL "https://github.com/Quantoxt-Inc/motion-design-engine/archive/refs/tags/$want.tar.gz" \
      | tar -xz -C "$ENGINE" --strip-components=1 || die "tarball fetch of tag $want failed"
  else
    die "neither git nor curl+tar is available; install git, then re-run"
  fi
  (cd "$ENGINE" && npm ci --omit=optional >&2) || die "npm ci failed in $ENGINE"
  if ! (cd "$ENGINE" && node -e "const {chromium}=require('playwright');process.exit(require('fs').existsSync(chromium.executablePath())?0:1)" 2>/dev/null); then
    echo "installing Playwright Chromium (one time, ~170 MB)…" >&2
    (cd "$ENGINE" && npx playwright install chromium >&2) || die "playwright chromium install failed"
  fi
  date -u +%FT%TZ > "$ENGINE/.ready"
fi

# ── Doctor: Chromium present ──
if ! (cd "$ENGINE" && node -e "const {chromium}=require('playwright');process.exit(require('fs').existsSync(chromium.executablePath())?0:1)" 2>/dev/null); then
  die "Chromium is missing for $ENGINE. Run: (cd $ENGINE && npx playwright install chromium)"
fi

echo "MOTION_ENGINE=$ENGINE"
