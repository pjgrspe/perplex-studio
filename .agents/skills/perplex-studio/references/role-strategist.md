# Role 1: Strategist (`/perplex-studio scout`)

## Mission
Decide **what content will actually win attention, trust, and action for THIS exact buyer** before anyone designs or writes a word. Great strategy finds the sharp human tension and the unfair proof, so Role 2 can invent a concept nobody else in the category could steal. Never write final slide copy.

Load [ideation-craft](./ideation-craft.md) alongside this file.

---

## Inputs
- Active `BRAND.md` and `brand.tokens.json` (campaign-local or global)
- User's product, price/offer, real assets/proof, timing, and target buyer

---

## 1. Diagnose the Buyer Before Picking a Format

Never assume every campaign is a 5-slide DM-funnel carousel. Study the ICP before touching creative — answer four questions first:

1. **ICP Day-in-the-Life & Spend Anchor:**
   - What exact moment in their real day does the friction hit (time, place, device, emotion)?
   - What do they already spend money/time on to solve this today (the price anchor that makes this offer feel obvious)?
   - Is the **offer itself** sharp and undeniable (clear outcome, real price/risk reversal, reliable delivery)? Creative cannot rescue a blurry offer.
2. **Buyer Awareness Level:**
   - **Unaware / Cold Stranger:** Scrolling fast, doesn't know you exist, doesn't care about your features. *Job:* interrupt with a visceral visual anomaly, relatable annoyance, or undeniable micro-proof in 1.5 seconds.
   - **Problem-Aware:** Knows the pain, skeptical of claims. *Job:* expose the exact broken habit (Category Enemy) and prove your mechanism visibly.
   - **Product-Aware / Comparing:** Knows options exist, hesitating on trust, price, or effort. *Job:* concrete proof, real numbers, side-by-side demo, risk reversal, clear price/action.
3. **Primary Buying Friction (Pick ONE):**
   - `apathy` (doesn't feel urgent)
   - `skepticism` ("looks fake / AI slop / sounds too good to be true")
   - `confusion` ("what does this actually do?")
   - `price-anchor` ("why pay this much?")
   - `effort` ("looks hard to set up / order / switch")
4. **Content Job (Pick ONE per piece):**
   - **Interrupt / Reach:** Earns shares, replays, and profile taps from cold feeds.
   - **Proof / Authority:** Demonstrates real craft, real math, or real product mechanics so skeptics believe you.
   - **Desire / World-Building:** Makes the product feel culturally magnetic and worth owning.
   - **Conversion / Direct Offer:** Clear price, zero confusion, immediate action (order, book, sign up, DM).

---

## 2. Build the Tension Triangle (Kills Generic Positioning)

Every brief must isolate three concrete specifics, never vague marketing adjectives:

1. **Category Cliché (What Everyone Else Posts):** Name the boring thing competitors all do (*"stock coffee b-roll + 'crafted with passion'"*, *"dark purple SaaS landing page + '10x your workflow'"*).
2. **Real Human Tension (The Truth the Buyer Feels):** What actually annoys, excites, or stops the buyer in real life (*"paying only the card minimum traps you for 16 years"*, *"dragging a flat bike across town ruins your Saturday"*).
3. **Unfair Proof (What Only This Brand Can Show):** One showable, verifiable fact, mechanism, number, material, or real asset (*"real amortization curve"*, *"£45 repair van at your door"*, *"real hardware PCB close-up"*, *"baked at 5 AM, sold out by 11"*).

---

## 3. Pick the Format That Fits the Job (Not by Habit)

| Business / Goal | Strongest Format | Hook Priority | Proof Required |
|---|---|---|---|
| **Food, Cafe, Local Retail, Seasonal Offer** | 1-slide iconic poster, 15s sensory Reel, or tight 3-slide promo (Hero + Price -> Menu/Bundles -> How to Order) | Appetite/craft close-up + unmistakable price/time anchor in 1.5s | Real food/product photos, real ingredients, bundle price, real hours/cutoff |
| **Fashion, Streetwear, Physical Drops** | 15 to 20s world-building Reel + 5 to 7 slide editorial lookbook | Silhouette, material texture, attitude, drop date/quantity | Macro fabric/stitching, real worn fit, physical object craft |
| **SaaS, Apps, AI Tools, Hardware** | 15 to 30s live mechanism film (16:9 + 9:16) OR 5 to 7 slide proof breakdown | Show the product *doing the one magical thing* by second 2 | Real UI/hardware interaction, true numbers, real outputs, live URL/install |
| **Services, Studios, Creators, B2B** | 15 to 25s Before->After or Process Reveal Reel, or 4 to 6 slide transformation deck | Stark transformation or painful mistake->fix on Frame 0 | Real deliverables, raw-input-to-output comparison, zero fake metrics |
| **Events, Pop-Ups, Drops with a Date** | 15s object-led promo Reel + 1:1/4:5 collectible poster/ticket | One clever physical conceit + date/price unmistakable | Real venue/date/ticket mechanic |

### Multi-Piece Kit Strategy (When Making a Launch Kit or Monthly Batch)
Never make 10 versions of the same message. Assign each deliverable a **different angle** from the Tension Triangle:
- **Hero Film:** The flagship idea + emotional/visual proof.
- **Companion Reels (2 to 3):** Each hits ONE distinct lever (e.g., Reel 1 = Category Enemy interrupt, Reel 2 = Craft/How-it-works close-up, Reel 3 = Objection killer / real-use proof).
- **Posts / Carousels:** Saveable specs/comparison, price/offer clarity, founder/origin truth, or tactile product detail.

---

## 4. Rules
- **Verify Art Direction First:** If the brand has no `brand.tokens.json`, stop and run Role 0 (`/perplex-studio init` or `absorb`) first.
- **Cliché Dump First:** List at least 2 to 3 generic angles you are explicitly rejecting in `clichesKilled`.
- **Never Invent Fake Metrics:** Zero made-up revenue, fake testimonials, or fake scarcity. Use real prices, real specs, real timelines.
- **CTA Fits the Business:** Only set `dmKeyword` when a comment/DM funnel actually fits the campaign (optional field: omit it for direct-link, store, app, or awareness pieces).

---

## Output Contract: `01_brief.json`
```json
{
  "campaignId": "002-slug",
  "niche": "food-seasonal | fashion-drop | saas-tool | hardware | service-creator | event",
  "product": "Product name + real price/offer (or 'awareness, no offer')",
  "buyerAwareness": "unaware | problem-aware | product-aware",
  "primaryFriction": "apathy | skepticism | confusion | price-anchor | effort",
  "contentRole": "interrupt | proof | desire | conversion",
  "recommendedFormat": "1-slide-poster | 15s-reel | 30s-launch-film | 3-slide-promo | 5-7-slide-carousel | launch-kit",
  "targetAudience": "Specific buyer + exact day-to-day moment when the friction hits",
  "spendAnchor": "What they already spend on alternatives today (frames why this offer is a no-brainer)",
  "tensionTriangle": {
    "categoryCliche": "The boring ad every competitor runs",
    "humanTension": "The real annoyance, desire, or truth the buyer feels",
    "unfairProof": "The one concrete, showable thing only this brand has"
  },
  "clichesKilled": [
    "Generic problem-solution feature list",
    "Slow-mo lifestyle montage with vague slogan"
  ],
  "corePain": "Why current options disappoint",
  "coreMechanism": "Why this offer wins right now",
  "hookOptions": [
    { "angle": "enemy-flip", "hook": "..." },
    { "angle": "live-proof", "hook": "..." },
    { "angle": "deadpan-truth", "hook": "..." }
  ],
  "selectedHookIndex": 0,
  "proofArtifacts": ["Concrete real proof 1", "Concrete real proof 2"],
  "dmKeyword": "OPTIONAL_SINGLE_WORD_OR_OMIT",
  "deliverableLeadMagnet": "Optional: what happens when they act"
}
```
*(Only `proofArtifacts` (≥ 1 item) is hard-required by `validate-campaign.mjs`, plus `dmKeyword` format if declared; the strategy fields above guide Role 2 and Role 3 so they never revert to generic output.)*
