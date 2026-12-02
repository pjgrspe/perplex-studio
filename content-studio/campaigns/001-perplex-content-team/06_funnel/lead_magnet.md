# PERPLEX Studios Starter Kit (Free Lead Magnet)

## What You Get Inside
1. **Cross-Agent `/studio` Skill (`.agents/skills/perplex-studio/`)**
   - Works natively in Claude Code (`/studio`), Antigravity/Gemini, Codex, and Cursor.
   - Splits content work into 6 lazy-loaded playbooks: Strategist, Creative Director, Copywriter, Visual Director, Code Editor, and Funnel Packager.
2. **Single Source of Truth Brand Files (`BRAND.md` + `brand.tokens.json`)**
   - Lock your 3-color palette, typography, grain, wordmark, and voice rules once.
3. **Mechanical Copy Linter (`validate-campaign.mjs`)**
   - Zero-dependency Node script that fails the build if an em dash, banned AI cliché, double accent word, or oversized slide body sneaks into your copy.
4. **Remotion Carousel & Reel Templates**
   - Render 1080x1350 static PNG slides, 30fps animated MP4 carousel cards, and 1080x1920 Reels directly from JSON.

## 3-Minute Quick Start
```bash
# 1. Customize your 3 colors + wordmark
edit content-studio/brand/brand.tokens.json

# 2. Validate your campaign copy mechanically
node content-studio/scripts/validate-campaign.mjs content-studio/campaigns/001-perplex-content-team

# 3. Render PNG slides + animated MP4 cards + 9:16 Reel
node content-studio/scripts/render-campaign.mjs content-studio/campaigns/001-perplex-content-team
```
