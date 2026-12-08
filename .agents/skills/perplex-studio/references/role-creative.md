# Role 2: Creative Director (`/perplex-studio plan`)

## Mission
Design a cohesive, **niche-authentic** slide-by-slide visual system locked to the active brand's `brand.tokens.json`. Never force one brand's signature look (like streetwear quotation marks or developer spec tables) onto an unrelated business like food, wellness, or local retail.

## Inputs
- Active `BRAND.md` and `brand.tokens.json`
- `<campaign>/01_brief.json`

## Visual Direction Principles (Universal Across All Niches)
1. **Form Follows the Business:**
   - **Selling Food / Retail / Local Offers:** Lead with appetite/product appeal, **big unmistakable price seal on Slide 1**, clear itemized menu/bundles, and effortless ordering steps. Zero pretentious art-gallery jargon (`PLATE 01`, streetwear `" "` quotes, monospace industrial codes).
   - **Fashion / Editorial Brand Story:** Strong photographic pacing, sculptural display hierarchy, intentional negative space, cohesive lookbook framing.
   - **SaaS / Builder Showcase:** Clear role/step hero titles (`84-92px`) + crisp plain-English takeaway (`30-34px`), real artifact proof, zero wall-of-text jargon.
2. **One Cohesive Visual World:** Every slide in a campaign MUST belong to the exact same visual shoot and color universe. Never mix clashing art styles or slap fake SVG clip-art stickers on top of real photography.
3. **Every Campaign Gets Its Own Design:** There are no preset layouts. Describe this campaign's idea, each slide's picture and its motion in words, specific to this business (a vintage Filipino Christmas poster, a skincare bottle grid, a café menu chalked on a wall). Role 5 (Code Editor) builds it as the campaign's own film module with the [film kit](./film-kit.md).
4. **Header & Contrast Hygiene:** Match header text and logo polarity to the brightness behind the top edge of every slide's photo, and avoid duplicate logos on centered-monogram CTA slides.

## Output Contract: `02_storyboard.json`
```json
{
  "campaignId": "002-slug",
  "idea": "One sentence: what is sold, to whom, and the one picture that proves it.",
  "aspectRatio": "4:5",
  "fps": 30,
  "cardDurationSec": 5,
  "slides": [
    {
      "index": 1,
      "id": "hero",
      "asset": "cover.jpg",
      "layout": "Overhead shot of the box on the counter, price written on the lid in the brand's hand.",
      "motionCue": "The lid lifts in the first half second; steam rises; the price settles last."
    }
  ]
}
```
`layout` and `motionCue` are plain notes for the editor. Role 5 adds the `film` list (the composition ids) when it builds the module; see [campaign-schema](./campaign-schema.md).
