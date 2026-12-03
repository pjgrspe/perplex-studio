#!/usr/bin/env bash
set -euo pipefail

REPO_RAW_BASE="https://raw.githubusercontent.com/pjgrspe/perplex-studio/main"
SKILL_NAME="perplex-studio"
SCOPE="project"
TARGET_DIR="$(pwd)"
WITH_REMOTION="false"
FORCE="false"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --global) SCOPE="global"; shift ;;
    --project) SCOPE="project"; shift ;;
    --target) TARGET_DIR="$2"; shift 2 ;;
    --with-remotion) WITH_REMOTION="true"; shift ;;
    --force) FORCE="true"; shift ;;
    -h|--help)
      echo "Usage: install.sh [--project|--global] [--target DIR] [--with-remotion] [--force]"
      exit 0
      ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done

SCRIPT_DIR=""
if [[ -n "${BASH_SOURCE[0]:-}" && -f "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/.agents/skills/$SKILL_NAME/SKILL.md" ]]; then
  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fi

install_file() {
  local repo_rel="$1"
  local dest="$2"
  local allow_overwrite="$3"

  if [[ -f "$dest" && "$allow_overwrite" != "true" ]]; then
    echo "  [skip] $dest already exists (preserved)"
    return
  fi

  mkdir -p "$(dirname "$dest")"
  if [[ -n "$SCRIPT_DIR" ]]; then
    cp "$SCRIPT_DIR/$repo_rel" "$dest"
  else
    curl -fsSL "$REPO_RAW_BASE/$repo_rel" -o "$dest"
  fi
  echo "  [ok]   $dest"
}

install_skill_to_dir() {
  local skill_dir="$1"
  for rel in \
    "SKILL.md" \
    "references/role-taste.md" \
    "references/brand-file-schema.md" \
    "references/role-strategist.md" \
    "references/role-creative.md" \
    "references/role-copywriter.md" \
    "references/role-visuals.md" \
    "references/role-editor.md" \
    "references/role-web-app.md" \
    "references/role-funnel.md"; do
    install_file ".agents/skills/$SKILL_NAME/$rel" "$skill_dir/$rel" "true"
  done
}

echo "Installing PERPLEX Studios (/studio) — scope: $SCOPE..."

if [[ "$SCOPE" == "project" ]]; then
  install_skill_to_dir "$TARGET_DIR/.agents/skills/$SKILL_NAME"
  install_skill_to_dir "$TARGET_DIR/.claude/skills/$SKILL_NAME"
  install_file ".claude/commands/studio.md" "$TARGET_DIR/.claude/commands/studio.md" "true"

  install_file "content-studio/scripts/validate-campaign.mjs" "$TARGET_DIR/content-studio/scripts/validate-campaign.mjs" "true"
  install_file "content-studio/scripts/render-campaign.mjs" "$TARGET_DIR/content-studio/scripts/render-campaign.mjs" "true"
  install_file "content-studio/scripts/studio-picker.mjs" "$TARGET_DIR/content-studio/scripts/studio-picker.mjs" "true"
  install_file "content-studio/brand/BRAND.md" "$TARGET_DIR/content-studio/brand/BRAND.md" "$FORCE"
  install_file "content-studio/brand/brand.tokens.json" "$TARGET_DIR/content-studio/brand/brand.tokens.json" "$FORCE"

  if [[ "$WITH_REMOTION" == "true" ]]; then
    for rel in \
      "remotion/package.json" \
      "remotion/tsconfig.json" \
      "remotion/public/brand/perplex-logo-ink.png" \
      "remotion/public/brand/perplex-logo-light.png" \
      "remotion/public/fonts/InstrumentSerif-400.woff2" \
      "remotion/public/fonts/InstrumentSerif-400i.woff2" \
      "remotion/public/fonts/InterTight-600.woff2" \
      "remotion/public/fonts/InterTight-700.woff2" \
      "remotion/public/fonts/Inter-400.woff2" \
      "remotion/public/fonts/Inter-500.woff2" \
      "remotion/public/fonts/Inter-600.woff2" \
      "remotion/public/fonts/IBMPlexMono-400.woff2" \
      "remotion/public/fonts/IBMPlexMono-500.woff2" \
      "remotion/public/fonts/IBMPlexMono-600.woff2" \
      "remotion/src/index.ts" \
      "remotion/src/Root.tsx" \
      "remotion/src/studio/fonts.tsx" \
      "remotion/src/studio/types.ts" \
      "remotion/src/studio/EditorialChrome.tsx" \
      "remotion/src/studio/FoodPromoTemplates.tsx" \
      "remotion/src/studio/ShowcaseStyleTemplates.tsx" \
      "remotion/src/studio/ProofWidgets.tsx" \
      "remotion/src/studio/SlideRenderer.tsx" \
      "remotion/src/studio/StudioCompositions.tsx"; do
      install_file "$rel" "$TARGET_DIR/$rel" "true"
    done
  fi

  echo ""
  echo "Done! Installed PERPLEX Studios into $TARGET_DIR"
  echo "  Commands: /studio init | scout | plan | write | assets | render | package | verify | ship"
  if [[ "$WITH_REMOTION" == "true" ]]; then
    echo "  Remotion: run 'cd remotion && npm install' to enable PNG/MP4/Reel rendering."
  else
    echo "  Tip: pass --with-remotion to also install the Remotion carousel & 9:16 reel templates."
  fi
else
  install_skill_to_dir "$HOME/.gemini/config/skills/$SKILL_NAME"
  install_skill_to_dir "$HOME/.claude/skills/$SKILL_NAME"
  install_skill_to_dir "$HOME/.codex/skills/$SKILL_NAME"
  install_file ".claude/commands/studio.md" "$HOME/.claude/commands/studio.md" "true"

  echo ""
  echo "Done! Installed PERPLEX Studios globally for Antigravity/Gemini, Claude Code (/studio), and Codex."
fi
