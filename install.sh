#!/usr/bin/env bash
# PERPLEX Studio Cross-Agent Installer (macOS / Linux)
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/pjgrspe/perplex-studio/main/install.sh | bash
#   curl -fsSL https://raw.githubusercontent.com/pjgrspe/perplex-studio/main/install.sh | bash -s -- --with-film
#   curl -fsSL https://raw.githubusercontent.com/pjgrspe/perplex-studio/main/install.sh | bash -s -- --global
# Re-running is upgrade-safe: skill files are refreshed, content-studio/brand/ is never touched, and existing
# film/ files (which you may have customized) are preserved unless you pass --force-film.
set -euo pipefail

SCOPE="project"
TARGET_DIR="$(pwd)"
WITH_FILM="false"
FORCE_FILM="false"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --global) SCOPE="global"; shift ;;
    --project) SCOPE="project"; shift ;;
    --target) TARGET_DIR="$2"; shift 2 ;;
    --with-film) WITH_FILM="true"; shift ;;
    --force-film) WITH_FILM="true"; FORCE_FILM="true"; shift ;;
    -h|--help)
      echo "Usage: install.sh [--project|--global] [--target DIR] [--with-film] [--force-film]"
      exit 0
      ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done

REPO_RAW_BASE="https://raw.githubusercontent.com/pjgrspe/perplex-studio/main"
SKILL_NAME="perplex-studio"

SCRIPT_DIR=""
if [[ -n "${BASH_SOURCE[0]:-}" && -f "${BASH_SOURCE[0]}" ]]; then
  MAYBE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  if [[ -f "$MAYBE_DIR/.agents/skills/$SKILL_NAME/SKILL.md" ]]; then
    SCRIPT_DIR="$MAYBE_DIR"
  fi
fi

install_file() {
  local repo_rel="$1"
  local dest="$2"
  local allow_overwrite="$3"

  if [[ -f "$dest" && "$allow_overwrite" != "true" ]]; then
    echo "  [skip] $dest already exists (preserved)"
    return
  fi

  local dest_dir="${dest%/*}"
  [[ -d "$dest_dir" ]] || mkdir -p "$dest_dir"
  if [[ -n "$SCRIPT_DIR" ]]; then
    # Installing into the clone itself (e.g. `./install.sh` from the repo root): source IS the destination.
    if [[ "$SCRIPT_DIR/$repo_rel" -ef "$dest" ]]; then
      echo "  [same] $dest"
      return
    fi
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
    "scripts/absorb-brand.mjs" \
    "scripts/studio-picker.mjs" \
    "scripts/validate-campaign.mjs" \
    "scripts/render-campaign.mjs" \
    "scripts/detect-engines.mjs" \
    "scripts/studio-sfx.mjs" \
    "scripts/studio-film.mjs" \
    "scripts/engine/browser.mjs" \
    "scripts/engine/bundle.mjs" \
    "scripts/engine/chrome.mjs" \
    "scripts/engine/ffmpeg.mjs" \
    "scripts/engine/frames.mjs" \
    "scripts/engine/mix.mjs" \
    "scripts/engine/preview.mjs" \
    "scripts/engine/render.mjs" \
    "scripts/engine/runtime/host.tsx" \
    "scripts/engine/runtime/index.tsx" \
    "scripts/engine/runtime/math.mjs" \
    "scripts/engine/server.mjs" \
    "scripts/studio-voice.mjs" \
    "scripts/studio-beat.mjs" \
    "scripts/studio_voice.py" \
    "scripts/visual-critic.mjs" \
    "scripts/film-qa.mjs" \
    "scripts/light-lint.mjs" \
    "scripts/logo-check.mjs" \
    "scripts/gen-video.mjs" \
    "scripts/gen-image.mjs" \
    "scripts/ink-press.mjs" \
    "scripts/ink-press.py" \
    "scripts/table-compose.mjs" \
    "scripts/table-compose.py" \
    "scripts/text-mask.mjs" \
    "scripts/fetch-foley.mjs" \
    "scripts/film-path.mjs" \
    "scripts/taste-calibrate.mjs" \
    "references/story-editor.md" \
    "references/studio-team.md" \
    "references/creative-director.md" \
    "references/premium-bar.md" \
    "references/film-path.md" \
    "references/drawn-film.md" \
    "scripts/drawn-film.mjs" \
    "templates/drawn/drawn-kit.js" \
    "templates/drawn/film.html" \
    "references/design-philosophy.md" \
    "references/ideation-craft.md" \
    "references/quality-budget.md" \
    "references/taste-craft.md" \
    "references/words-in-world.md" \
    "references/motion-choreography.md" \
    "references/film-kit.md" \
    "references/motion-craft.md" \
    "references/layout-craft.md" \
    "references/type-craft.md" \
    "references/logo-craft.md" \
    "references/lessons.md" \
    "references/rules.md" \
    "references/lessons-archive.md" \
    "references/spatial-3d.md" \
    "references/ai-cinema.md" \
    "references/engine-adapters.md" \
    "references/role-taste.md" \
    "references/brand-file-schema.md" \
    "references/campaign-schema.md" \
    "references/role-strategist.md" \
    "references/role-creative.md" \
    "references/role-copywriter.md" \
    "references/role-visuals.md" \
    "references/role-editor.md" \
    "references/role-web-app.md" \
    "references/role-funnel.md" \
    "references/role-social.md" \
    "templates/beat/kit.json" \
    "templates/beat/example-trap.mjs" \
    "templates/voices/voices.json" \
    "templates/voices/june.wav" \
    "templates/voices/wes.wav" \
    "templates/film/package.json" \
    "templates/film/tsconfig.json" \
    "templates/film/types/perplex-frames/index.d.ts" \
    "templates/film/types/perplex-frames/math.d.ts" \
    "templates/film/types/perplex-frames/package.json" \
    "templates/film/public/fonts/IBMPlexMono-400.woff2" \
    "templates/film/public/fonts/IBMPlexMono-500.woff2" \
    "templates/film/public/fonts/IBMPlexMono-600.woff2" \
    "templates/film/public/fonts/InstrumentSerif-400.woff2" \
    "templates/film/public/fonts/InstrumentSerif-400i.woff2" \
    "templates/film/public/fonts/Inter-400.woff2" \
    "templates/film/public/fonts/Inter-500.woff2" \
    "templates/film/public/fonts/Inter-600.woff2" \
    "templates/film/public/fonts/InterTight-600.woff2" \
    "templates/film/public/fonts/InterTight-700.woff2" \
    "templates/film/src/index.ts" \
    "templates/film/src/Root.tsx" \
    "templates/film/src/studio/contact-sheet.tsx" \
    "templates/film/src/studio/fonts.tsx" \
    "templates/film/src/studio/motion.tsx" \
    "templates/film/src/studio/Stage3D.tsx" \
    "templates/threejs-studio/index.html" \
    "templates/threejs-studio/glass-bottle.html" \
    "templates/threejs-studio/vendor/three.js" \
    "templates/blender-studio/studio_stage.py" \
    "templates/cinema/shot-sheet.example.json"; do
    install_file ".agents/skills/$SKILL_NAME/$rel" "$skill_dir/$rel" "true"
  done
}

echo "Installing PERPLEX Studio (/perplex-studio) — scope: $SCOPE..."

if [[ "$SCOPE" == "project" ]]; then
  install_skill_to_dir "$TARGET_DIR/.agents/skills/$SKILL_NAME"
  install_skill_to_dir "$TARGET_DIR/.claude/skills/$SKILL_NAME"
  install_file ".claude/commands/studio.md" "$TARGET_DIR/.claude/commands/studio.md" "true"

  install_file "content-studio/scripts/absorb-brand.mjs" "$TARGET_DIR/content-studio/scripts/absorb-brand.mjs" "true"
  install_file "content-studio/scripts/validate-campaign.mjs" "$TARGET_DIR/content-studio/scripts/validate-campaign.mjs" "true"
  install_file "content-studio/scripts/render-campaign.mjs" "$TARGET_DIR/content-studio/scripts/render-campaign.mjs" "true"
  install_file "content-studio/scripts/studio-picker.mjs" "$TARGET_DIR/content-studio/scripts/studio-picker.mjs" "true"
  install_file "content-studio/scripts/detect-engines.mjs" "$TARGET_DIR/content-studio/scripts/detect-engines.mjs" "true"
  install_file "content-studio/scripts/studio-sfx.mjs" "$TARGET_DIR/content-studio/scripts/studio-sfx.mjs" "true"
  install_file "content-studio/scripts/studio-voice.mjs" "$TARGET_DIR/content-studio/scripts/studio-voice.mjs" "true"
  install_file "content-studio/scripts/studio-beat.mjs" "$TARGET_DIR/content-studio/scripts/studio-beat.mjs" "true"
  install_file "content-studio/scripts/studio-film.mjs" "$TARGET_DIR/content-studio/scripts/studio-film.mjs" "true"
  install_file "content-studio/scripts/visual-critic.mjs" "$TARGET_DIR/content-studio/scripts/visual-critic.mjs" "true"
  install_file "content-studio/scripts/film-qa.mjs" "$TARGET_DIR/content-studio/scripts/film-qa.mjs" "true"

  # Leave content-studio/brand/ clean (zero pre-baked branding) so /perplex-studio absorb or /perplex-studio init locks YOUR brand
  mkdir -p "$TARGET_DIR/content-studio/brand"

  if [[ "$WITH_FILM" == "true" ]]; then
    for rel in \
      "film/package.json" \
      "film/tsconfig.json" \
      "film/types/perplex-frames/index.d.ts" \
      "film/types/perplex-frames/math.d.ts" \
      "film/types/perplex-frames/package.json" \
      "film/public/fonts/InstrumentSerif-400.woff2" \
      "film/public/fonts/InstrumentSerif-400i.woff2" \
      "film/public/fonts/InterTight-600.woff2" \
      "film/public/fonts/InterTight-700.woff2" \
      "film/public/fonts/Inter-400.woff2" \
      "film/public/fonts/Inter-500.woff2" \
      "film/public/fonts/Inter-600.woff2" \
      "film/public/fonts/IBMPlexMono-400.woff2" \
      "film/public/fonts/IBMPlexMono-500.woff2" \
      "film/public/fonts/IBMPlexMono-600.woff2" \
      "film/src/index.ts" \
      "film/src/Root.tsx" \
      "film/src/studio/fonts.tsx" \
      "film/src/studio/motion.tsx" \
      "film/src/studio/Stage3D.tsx" \
      "film/src/studio/contact-sheet.tsx"; do
      install_file "$rel" "$TARGET_DIR/$rel" "$FORCE_FILM"
    done
  fi

  echo ""
  echo "Done! Installed /perplex-studio into $TARGET_DIR (clean white-label workspace)"
  echo "  Existing repo? Run '/perplex-studio absorb' (or 'node .agents/skills/perplex-studio/scripts/absorb-brand.mjs . --open-picker') to preserve your brand."
  echo "  New brand?     Run '/perplex-studio init' (or 'node .agents/skills/perplex-studio/scripts/studio-picker.mjs') to lock a fresh direction."
  if [[ "$WITH_FILM" == "true" ]]; then
    echo "  Film kit: run 'node .agents/skills/perplex-studio/scripts/studio-film.mjs start' to enable PNG/MP4/Reel/16:9 rendering with PERPLEX Render."
    if [[ "$FORCE_FILM" != "true" ]]; then
      echo "  Existing film/ files were preserved. Pass --force-film to overwrite them with the latest starter."
    fi
  else
    echo "  Tip: pass --with-film to also install the film kit (the film/ folder; rendered by PERPLEX Render)."
  fi
else
  install_skill_to_dir "$HOME/.gemini/config/skills/$SKILL_NAME"
  install_skill_to_dir "$HOME/.claude/skills/$SKILL_NAME"
  install_skill_to_dir "$HOME/.codex/skills/$SKILL_NAME"
  install_file ".claude/commands/studio.md" "$HOME/.claude/commands/studio.md" "true"
  echo ""
  echo "Done! Installed /perplex-studio globally:"
  echo "  Antigravity / Gemini: $HOME/.gemini/config/skills/$SKILL_NAME"
  echo "  Claude Code:          $HOME/.claude/skills/$SKILL_NAME (+ /perplex-studio command)"
  echo "  Codex:                $HOME/.codex/skills/$SKILL_NAME"
fi
