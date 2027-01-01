#!/usr/bin/env bash
# Install / verify the motion-reel engine. Idempotent: safe to run at the start of every film.
#   bash ensure-engine.sh                 install the latest engine if missing, doctor the machine
#   bash ensure-engine.sh --prune         delete every engine version except the current one
# Each version gets its own folder, named after its commit, so an update never changes a folder a film is using.
# Offline, it uses the last version installed.
# Prints MOTION_ENGINE=<path> on success (eval it or export it by hand).
set -euo pipefail

HOME_DIR="${MOTION_ENGINE_HOME:-$HOME/.motion-engine}"
CURRENT="$HOME_DIR/current"
BRANCH="master"
REPO="https://github.com/Quantoxt-Inc/motion-design-engine"
API="https://api.github.com/repos/Quantoxt-Inc/motion-design-engine/commits/$BRANCH"

die() { echo "ensure-engine: $*" >&2; exit 1; }

if [[ "${1:-}" == "--prune" ]]; then
  want="$(cat "$CURRENT" 2>/dev/null || true)"
  [[ -n "$want" && -f "$HOME_DIR/$want/.ready" ]] || die "no current engine to keep; run without --prune first"
  for d in "$HOME_DIR"/*/; do
    [[ "$(basename "$d")" == "$want" ]] || { rm -rf "$d"; echo "pruned $(basename "$d")"; }
  done
  echo "MOTION_ENGINE=$HOME_DIR/$want"
  exit 0
fi
[[ -z "${1:-}" ]] || die "unknown option: $1"

# ── Doctor: Node, ffmpeg, git/tar for install ──
node_major="$(node -v 2>/dev/null | sed 's/v\([0-9]*\).*/\1/')" || node_major=""
[[ -n "$node_major" && "$node_major" -ge 20 ]] || die "Node.js 20+ is required (found: $(node -v 2>/dev/null || echo none)). Install it, then re-run."
command -v ffmpeg >/dev/null || die "ffmpeg is required and was not found. Install it (e.g. apt/brew), then re-run."
command -v ffprobe >/dev/null || die "ffprobe is required (it ships with ffmpeg) and was not found. Reinstall ffmpeg, then re-run."

# ── Find the latest commit ──
sha=""
if command -v git >/dev/null; then
  sha="$(git ls-remote "$REPO.git" "refs/heads/$BRANCH" 2>/dev/null | cut -f1)" || sha=""
elif command -v curl >/dev/null && command -v tar >/dev/null; then
  sha="$(curl -fsSL -H 'Accept: application/vnd.github.sha' "$API" 2>/dev/null)" || sha=""
else
  die "neither git nor curl+tar is available; install git, then re-run"
fi
if [[ "$sha" =~ ^[0-9a-f]{40}$ ]]; then
  want="${sha:0:12}"
else
  want="$(cat "$CURRENT" 2>/dev/null || true)"
  [[ -n "$want" && -f "$HOME_DIR/$want/.ready" ]] || die "could not reach GitHub and no engine is installed yet. Check the network, then re-run."
  echo "ensure-engine: could not reach GitHub, using the installed engine $want" >&2
fi
ENGINE="$HOME_DIR/$want"

# ── Install it if missing ──
if [[ ! -f "$ENGINE/.ready" ]]; then
  rm -rf "$ENGINE"
  mkdir -p "$ENGINE"
  if command -v git >/dev/null; then
    (cd "$ENGINE" && git init -q && git fetch -q --depth 1 "$REPO.git" "$sha" && git checkout -q FETCH_HEAD) >&2 || die "download of engine $want failed"
  else
    curl -fsSL "$REPO/archive/$sha.tar.gz" | tar -xz -C "$ENGINE" --strip-components=1 || die "download of engine $want failed"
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

echo "$want" > "$CURRENT"
echo "MOTION_ENGINE=$ENGINE"
