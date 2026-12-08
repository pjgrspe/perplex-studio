# Role 5: Code Editor & Renderer (`/perplex-studio render`)

## Mission
Build this campaign's own film module and render it. There are no preset layouts: every brand gets its own design, made with the [film kit](./film-kit.md). Read film-kit before you write any code.

## Inputs
- Active `brand.tokens.json` (campaign-local `<campaign>/brand.tokens.json` overrides `content-studio/brand/brand.tokens.json`)
- `<campaign>/02_storyboard.json`: the idea, and each slide's picture and motion in words
- `<campaign>/03_copy.json`
- `<campaign>/04_assets/*`

## Build the module
1. Set up once: `node "$SKILL/scripts/studio-film.mjs" start`.
2. Write the campaign in `film/src/films/<slug>/`. Use the brand's palette, type and logo. Keep the shared tools in `film/src/studio/` (`motion.tsx`, `fonts.tsx`, `Stage3D.tsx`).
3. Compose each format for its own frame. A 4:5 post, a 9:16 Reel and a 16:9 film are three layouts, not one layout scaled. Keep Reel text between 13% and 80% of the height and clear of the lower-right 140 px.
4. Register every composition in `film/src/Root.tsx` with a `<Composition>`.
5. List the ids in `02_storyboard.json` `film` ([campaign-schema](./campaign-schema.md)):
   ```json
   "film": { "posts": ["TahiPost1", "TahiPost2", "TahiPost3"], "reel": "TahiReel", "video": "TahiLaunch" }
   ```
   `posts` and `cards` hold one id per slide, in slide order. A post's PNG is its last frame, so end it settled, or set `stillFrame`.

The render script copies `04_assets/*` to `film/public/studio-assets/<campaignId>/`, so load them with `staticFile("studio-assets/<campaignId>/cover.jpg")`. If the campaign has `04_assets/soundtrack.wav`, play it inside the Reel or film with `<Audio>`.

## Render
```bash
node "$SKILL/scripts/validate-campaign.mjs" content-studio/campaigns/<campaign> --strict-assets
node "$SKILL/scripts/render-campaign.mjs" content-studio/campaigns/<campaign> --slides-only   # PNGs first
node "$SKILL/scripts/render-campaign.mjs" content-studio/campaigns/<campaign>                 # everything listed
```
`--cards-only`, `--reel-only` and `--video-16x9` render one format. `--slide N` renders post N and card N.

Outputs in `05_out/`: `slides/slide-NN.png`, `cards/card-NN.mp4`, `reel-9x16.mp4`, `launch-16x9.mp4`. Files render to a temp folder first, then copy in, so cloud-synced folders don't lock them.

## Visual gate
Look at every PNG before you render video. Then pull a 6 fps strip across each transition (`ffmpeg -ss <t> -t 2 -vf "fps=6,tile=6x2"`) and look at it. Check:
1. **Brand fit:** it looks like this business and could not belong to any other.
2. **Clarity:** the hook, the offer and the call to action read in under 2 seconds.
3. **Polish:** no clipped text, no orphan words, no broken assets, nothing popping or flickering between frames.

Then run `visual-critic.mjs audit <campaign>` and `bake-poster` ([motion-choreography](./motion-choreography.md)).
