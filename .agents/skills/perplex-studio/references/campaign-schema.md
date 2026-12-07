# Campaign File Schemas (`01_brief.json`, `02_storyboard.json`, `03_copy.json`)

What the scripts actually read and enforce. `validate-campaign.mjs` = **V**, `visual-critic.mjs` = **C**, `render-campaign.mjs` = **R**. Unlisted fields are passed through to the film templates untouched.

## `01_brief.json` (Role 1)
| Field | Type | Rule |
|---|---|---|
| `proofArtifacts` | string[] | **Required, ≥ 1** (V). Real, showable proof: screenshots, product, receipts. |
| `dmKeyword` | string | Optional. Single uppercase token `^[A-Z0-9]+$` (V); when set, `caption.txt` must contain it (V). |

## `02_storyboard.json` (Role 2)
```json
{
  "campaignId": "002-spring-drop",
  "aspectRatio": "4:5",
  "fps": 30,
  "cardDurationSec": 5,
  "reelFramesPerSlide": 150,
  "soundtrack": "soundtrack.wav",
  "navTabs": ["Drop", "Fabric", "Fit", "Price", "Order"],
  "slides": [
    { "index": 1, "id": "cover", "template": "cover-hook", "theme": "dark", "asset": "cover.jpg",
      "durationSec": 6, "reelTextBox": { "yTop": 300, "yBottom": 1400, "xRight": 900 } }
  ]
}
```
| Field | Default | Rule |
|---|---|---|
| `slides[].index` | | **Required**, 1-based and sequential (V). |
| `slides[].id` | | **Required**, unique; the join key to `03_copy.json` (V, C, R). |
| `slides[].template` | | **Required**, one of the templates in `validate-campaign.mjs` `VALID_TEMPLATES` (V). Add bespoke templates there + in `src/studio/types.ts` in the film folder. |
| `slides[].asset`, `secondaryAsset`, `avatar` | | File names inside `04_assets/`; missing = warning, error with `--strict-assets` (V). |
| `fps` | 30 | Card, reel and reading-time math (C, R). |
| `cardDurationSec` / `slides[].durationSec` | 5 | Card MP4 length; per-slide value wins (C, R). |
| `reelFramesPerSlide` | 110 | Frames per 9:16 reel beat (C, R). |
| `soundtrack` | `soundtrack.wav` | File in `04_assets/` mixed into the reel (R). |
| `aspectRatio` | | `"16:9"` (or every slide `launch-video-16x9`) renders scenes + `launch-16x9.mp4` (R). |
| `slides[].reelTextBox` | | Optional `{ yTop, yBottom, xRight }` px at 1080x1920; checked against the 9:16 safe zone (C). |

## `03_copy.json` (Role 3)
```json
{
  "slides": [
    { "id": "cover", "eyebrow": "SPRING 01", "headline": "Linen that breathes.", "accentWord": "breathes.",
      "subline": "Cut for 34 degree afternoons.", "body": "Three colors. One honest price.",
      "boldPhrase": "One honest price.", "swipeLabel": "SWIPE ->" }
  ]
}
```
| Field | Rule |
|---|---|
| `slides[].id` | **Required**. Exactly one entry per storyboard slide, no extras (V). |
| `headline` | ≤ `rules.maxWordsPerHeadline` (9) words (V). |
| `accentWord` | One word, verbatim substring of `headline` (V). |
| `body` | ≤ `rules.maxWordsPerSlideBody` (28) words (V). |
| `boldPhrase` | Verbatim substring of `body` (V). |
| every string | No em/en dashes, no `rules.bannedPhrases` (V). |
| `headline` + `subline` + `body` | Reading time: words × 0.3s ≤ window − 0.5s for **both** the card and the reel beat (C). Eyebrows/labels are not counted. |

**Reading-time quick math (30fps, 0.3s/word):** a 5s card fits 15 words; a 110-frame reel beat fits 10 words; each extra word needs +9 reel frames. When the critic fails it prints the exact `reelFramesPerSlide` / `durationSec` needed.
