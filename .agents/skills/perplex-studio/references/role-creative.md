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
3. **Bespoke-in-Code First:** Built-in style packs below are **starting archetypes**, NOT hard cages. When a user's brand calls for a custom layout (e.g., vintage Filipino Christmas poster, skincare bottle grid, minimalist café menu), spec the exact custom template name and visual composition in `02_storyboard.json` so Role 5 (Code Editor) authors it directly as a PERPLEX Render film.
4. **Header & Contrast Hygiene:** Match header text/logo polarity (`headerDark`) to the brightness behind the top edge of every slide's photo, and avoid duplicate logos on centered-monogram CTA slides.

## Built-In Starter Style Packs (Extend or Author Custom Templates Anytime)
- **`commerce-promo` (Food, Cafes, Holiday Promos, Local Retail):**
  - `promo-hero`: Full-bleed appetizing product photo + warm framed border + **prominent price badge (`$12`, `FREE`, etc.)** + festive/seasonal banner + bold inviting headline.
  - `promo-menu`: Warm clean Menu & Bundles card (dual product photos + itemized single/box pricing + add-ons/ingredients).
  - `promo-order`: Warm "How to Order" closer (product banner + numbered order steps + hours/delivery info + bold DM/Order CTA bar).
- **`editorial-lookbook` (Fashion, Streetwear, Agency, Luxury Brands):**
  - `arthouse-cover`, `arthouse-gallery-plate`, `arthouse-split-editorial`, `arthouse-cinema-bleed`, `arthouse-ink-poster`, `arthouse-monolith`, `arthouse-cta`.
- **`technical-spec` (Dev Tools & Engineering Breakdowns):**
  - `cover-hook`, `step-card`, `terminal-proof`, `before-after`, `cta-closer`.

## Output Contract: `02_storyboard.json`
```json
{
  "campaignId": "002-slug",
  "stylePack": "commerce-promo",
  "aspectRatio": "4:5",
  "fps": 30,
  "cardDurationSec": 5,
  "slides": [
    {
      "index": 1,
      "id": "hero",
      "template": "promo-hero",
      "theme": "dark",
      "asset": "cover.jpg",
      "motionCue": "Gentle 4% warm zoom, price badge spring pop, headline rise"
    }
  ]
}
```
