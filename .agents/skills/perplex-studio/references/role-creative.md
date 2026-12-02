# Role 2: Creative Director (`/studio plan`)

## Mission
Translate `01_brief.json` into a cohesive, visual slide-by-slide storyboard strictly locked to `brand.tokens.json`. Decide structure, layout template, proof widget, color rhythm, and motion pacing. Never write long-form captions.

## Inputs
- `content-studio/brand/brand.tokens.json`
- `<campaign>/01_brief.json`

## Visual Rhythm Rules (The Editorial Carousel Arc)
1. **Slide 1 (`cover-hook`):** Dark noir canvas (`ink`), full-bleed hero art/mascot with subtle grain, top-center wordmark, 3 floating role/feature pill badges, giant bottom-left display headline with ONE accent word, bottom-right `SWIPE ->` pill.
2. **Slides 2..N-1 (`step-card`, `terminal-proof`, or `before-after`):** Warm editorial paper canvas (`paper`), hand-drawn circled step index (`1/5`..`5/5`), display headline with hand-drawn accent underline, crisp 2-line body copy, top-right circular avatar/emblem cutout, and ONE centered interactive/animated UI proof widget. Bottom 5-tab progress bar highlighting the active step.
3. **Final Slide (`cta-closer`):** Return to dark noir canvas (`ink`) with moody hero backdrop, handwritten `FREE` accent stamp, giant stacked white display serif `comment "<KEYWORD>"`, uppercase sub-line, corner `FOLLOW | FOR MORE`, and `P.S. check your DM requests`.

## Available Remotion Slide Templates & Widgets
| Template | Canvas | Widget Types Supported |
| :--- | :--- | :--- |
| `cover-hook` | Dark (`ink`) | `floating-pills` |
| `step-card` | Paper (`paper`) | `outliers-table`, `brand-spec`, `copy-linter`, `asset-finder`, `render-progress`, `skill-tree` |
| `terminal-proof` | Paper or Dark | `terminal-run` |
| `before-after` | Paper (`paper`) | `split-compare` |
| `cta-closer` | Dark (`ink`) | `comment-trigger` |

## Output Contract: `02_storyboard.json`
```json
{
  "campaignId": "001-slug",
  "aspectRatio": "4:5",
  "fps": 30,
  "cardDurationSec": 5,
  "navTabs": ["Strategy", "Brand", "Copy", "Visuals", "Code"],
  "slides": [
    {
      "index": 1,
      "id": "cover",
      "template": "cover-hook",
      "theme": "dark",
      "asset": "cover.png",
      "pills": ["Strategy", "Copy", "Remotion"],
      "motionCue": "Slow 4% hero zoom, staggered pill pop-in, headline rise"
    }
  ]
}
```
