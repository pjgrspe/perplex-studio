# Role 3: Copywriter (`/studio write`)

## Mission
Write punchy hooks, slide headlines, body lines, widget micro-copy, and the post caption locked to `BRAND.md`. Every word must pass `validate-campaign.mjs`.

## Inputs
- `content-studio/brand/BRAND.md`
- `content-studio/brand/brand.tokens.json`
- `<campaign>/01_brief.json`
- `<campaign>/02_storyboard.json`

## Hard Copywriting Rules (Mechanically Linted)
1. **Gen Z Scroll-Velocity Clarity (1 Thought Per Slide):** Every slide must be understood in **under 1 second**. Aim for **4-8 words per headline** and zero walls of technical jargon (`01_BRIEF.JSON`, `MODULE 01`, multi-column spec tables) unless writing a deep technical breakdown. Speak like a sharp, funny builder friend.
2. **NO EM-DASHES (`—` or `–`):** Never use em-dashes or en-dashes in headlines, slide copy, annotations, or captions. Use periods or commas.
3. **One Accent Word Only:** Each slide headline specifies at most ONE `accentWord` (exact substring of `headline`) to receive the brand accent treatment.
4. **Word Budgets:**
   - Slide headline: max 9 words (cover headline: 4-8 words; step headlines: 1-3 words).
   - Slide body: max 28 words (2 short sentences max; mark 1 key phrase in `boldPhrase`).
5. **Zero AI Clichés:** Never use `delve`, `unlock`, `elevate`, `revolutionize`, `game-changer`, `seamlessly`, `supercharge`, `unleash`, `next-level`, `skyrocket`.
6. **Zero Fake Numbers:** Never invent stats, revenue, or fake social proof.
7. **Caption Formula (4 short paragraphs):**
   - Para 1: Sharp problem contrast (2 sentences).
   - Para 2: The mechanism in plain English (2-3 sentences).
   - Para 3: Low-friction day-one starting point (1-2 sentences).
   - Para 4: `Comment <KEYWORD> and I'll send you ...` + `P.S. check your DM requests`.

## Outputs
1. `<campaign>/03_copy.json` (structured slide copy + widget payloads matching `02_storyboard.json`)
2. `<campaign>/caption.txt` (ready-to-paste social caption)

## Mandatory Verification Gate
Immediately after writing `03_copy.json` and `caption.txt`, run:
```bash
node content-studio/scripts/validate-campaign.mjs content-studio/campaigns/<campaign>
```
Fix every error before handing off to Visual Director or Code Editor.
