# Example Studio Starter Kit (Lead Magnet)

## What You Get
1. **Brand file template** (`BRAND.md` + `brand.tokens.json`): three colors, type pairing, voice rules.
2. **Copy checklist**: word budgets, one accent word per headline, no dashes, no cliches.
3. **Five-role workflow**: Strategist, Creative Director, Copywriter, Visual Director, Editor.

## Quick Start
```bash
# 1. Set your colors and wordmark
edit content-studio/brand/brand.tokens.json

# 2. Check the campaign copy
node content-studio/scripts/validate-campaign.mjs content-studio/campaigns/001-example-content-team

# 3. Build the compositions named in 02_storyboard.json film (film kit), then render them
node content-studio/scripts/render-campaign.mjs content-studio/campaigns/001-example-content-team
```
