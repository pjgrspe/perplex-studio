# Campaign File Schemas (`01_brief.json`, `02_storyboard.json`, `03_copy.json`)

What the scripts actually read and enforce. `validate-campaign.mjs` = **V**, `visual-critic.mjs` = **C**, `render-campaign.mjs` = **R**. Other fields are notes for the people and agents on the campaign; the scripts ignore them.

## `01_brief.json` (Role 1)
| Field | Type | Rule |
|---|---|---|
| `proofArtifacts` | string[] | **Required, ≥ 1** (V). Real, showable proof: screenshots, product, receipts. |
| `dmKeyword` | string | Optional. Single uppercase token `^[A-Z0-9]+$` (V); when set, `caption.txt` must contain it (V). |
| `buyerAwareness`, `primaryFriction`, `contentRole`, `tensionTriangle`, `clichesKilled` | string / object / string[] | Optional strategy context read by Roles 2–3 (see [role-strategist](./role-strategist.md)). |

## `02_storyboard.json` (Role 2, then Role 5 adds `film`)
```json
{
  "campaignId": "002-spring-drop",
  "idea": "Linen that stays cool: the shirt drying on a line in full sun, then worn at noon.",
  "aspectRatio": "4:5",
  "fps": 30,
  "cardDurationSec": 5,
  "reelFramesPerSlide": 150,
  "film": { "posts": ["DropPost1", "DropPost2"], "reel": "DropReel", "video": "DropLaunch" },
  "slides": [
    { "index": 1, "id": "cover", "asset": "cover.jpg", "layout": "Shirt on a line against white sky; headline on the clothes peg tag.",
      "durationSec": 6, "reelTextBox": { "yTop": 300, "yBottom": 1400, "xRight": 900 } },
    { "index": 2, "id": "price", "asset": "fold.jpg", "layout": "Folded shirt on a table; the price is the shop's paper tag." }
  ]
}
```
| Field | Default | Rule |
|---|---|---|
| `slides[].index` | | **Required**, 1-based and sequential (V). |
| `slides[].id` | | **Required**, unique; the join key to `03_copy.json` (V, C). |
| `slides[].layout` | | Optional text note: the picture and the motion in words (V checks it is text). |
| `qualityBudget` | | Optional object: the spend the user approved (`level`, `approvedBy`, `upgrades`, `limit`); see [quality-budget](./quality-budget.md). Missing = warning (V). |
| `conceptEngine`, `replayMoment`, `worldRules`, `slides[].shotScale`, `slides[].theTurn`, `slides[].audioEvent` | | Optional creative-direction notes read by Roles 3–5 (see [role-creative](./role-creative.md)). |
| `slides[].asset`, `secondaryAsset` | | File names inside `04_assets/`; missing = warning, error with `--strict-assets` (V). |
| `film` | | The campaign's own composition ids, built with the [film kit](./film-kit.md) and registered in `film/src/Root.tsx` (V checks the shape, **R requires it**). |
| `film.posts` | | One id per slide, in slide order. Each renders to `05_out/slides/slide-NN.png` (R). |
| `film.cards` | | One id per slide. Each renders to `05_out/cards/card-NN.mp4` (R). |
| `film.reel` | | One id. Renders to `05_out/reel-9x16.mp4` (R). |
| `film.video` | | One id. Renders to `05_out/launch-16x9.mp4` (R). |
| `film.stillFrame` | last frame | Frame for the post PNGs: one number, or one per post (R). |
| `film.entry` | `src/index.ts` | Entry file inside `film/` (R). |
| `fps` | 30 | Reading-time math (C). |
| `cardDurationSec` / `slides[].durationSec` | 5 | How long each card shows its copy, for the reading-time check (C). |
| `reelFramesPerSlide` | 110 | How long each Reel beat shows its copy, for the reading-time check (C). |
| `soundtrack` | `soundtrack.wav` | File in `04_assets/`; staged for the compositions to play with `<Audio>` (R). |
| `slides[].reelTextBox` | | Optional `{ yTop, yBottom, xRight }` px at 1080x1920; checked against the 9:16 safe zone (C). |

At least one of `posts`, `cards`, `reel` or `video` is required. Name the timing fields to match what the compositions really do, so the reading-time check measures the real film.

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
