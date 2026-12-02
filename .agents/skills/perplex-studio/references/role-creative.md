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

## Style Packs (Cohesive Campaign Direction — Never Mix Random Clashing Visuals)
Pick ONE cohesive visual world per campaign in `02_storyboard.json` (`"stylePack"`), ensuring every image shares the exact same photographic grade, contrast, and lighting:
- **`arthouse-monochrome` (Default — High-Fashion 35mm Monograph):** Unified 35mm silver-gelatin B&W studio photography + alternating dark obsidian & gallery-bone layouts + bold oversized team/subject titles (`Inter Tight` + `Instrument Serif` italic crimson-quoted hero word) + editorial galley-proof redline specimen (`arthouse-cover`, `arthouse-gallery-plate`, `arthouse-split-editorial`, `arthouse-manuscript`, `arthouse-ink-poster`, `arthouse-monolith`, `arthouse-cta`). Zero clip-art SVG overlays.
- **`technical-spec` (Deep-Dive Engineering):** Hairline gallery-white spec cards + interactive UI proof widgets (`cover-hook`, `step-card`, `terminal-proof`, `before-after`, `cta-closer`).

## Available Remotion Slide Templates
| Template | Best For | Style |
| :--- | :--- | :--- |
| `arthouse-cover` | Slide 1 scroll-stopper (4-8 words) | Full-bleed 35mm monochrome portrait + editorial serif accent + crisp swipe bar |
| `arthouse-gallery-plate` | Hero role / subject showcase on gallery bone | Light bone poster + oversized hero title + framed 1.5px exhibition plate |
| `arthouse-split-editorial` | Visual tactile macro + bold statement | 58% top full-bleed 35mm macro + 42% deep obsidian editorial panel |
| `arthouse-manuscript` | Copywriting / anti-slop / editing proof | Archival cotton galley proof redlining robotic clichés into human copy live |
| `arthouse-ink-poster` | Wide gallery fashion spread | Large upper framed 35mm photograph + bottom bone typography block |
| `arthouse-monolith` | Code / automation / output flex | Full-bleed monochrome sculpture + razor-thin 2px crimson frame-counter hairline |
| `arthouse-cta` | High-velocity comment trigger | Centered official monogram + giant italic keyword + razor-sharp crimson rule |
| `cover-hook` / `step-card` | Technical deep-dive breakdowns | Architectural hairline spec sheets + proof widgets |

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
