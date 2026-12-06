# Gallery

Open `index.html`, or visit https://perplextheworld.com/gallery/, to see every piece with video and sound.
Every brand is fictional, and nothing in `media/` was drawn by hand or made by an image model.

| Kind of work | Piece | Source |
| --- | --- | --- |
| Launch films | Tessel | `remotion/src/showcase/Tessel.tsx` |
| Explainers with a narrator | Pelloway | `remotion/src/showcase/Pelloway.tsx` |
| Promos and Reels | Spokewell, Sandlark | `Spokewell.tsx` (3D set in `remotion/public/showcase/spokewell`), `Sandlark.tsx` |
| 3D | 8 Linden Row | `Linden.tsx`, scene in `scenes/linden.html` |
| Posters and print | Oro, Ninth Room | `Oro.tsx`, `NinthRoom.tsx` |
| Ads and carousels | Veyra | `Veyra.tsx` |
| App Store | Ferro | `Ferro.tsx` |
| Websites | Orrolo | `orrolo/index.html`, pictures from `scenes/orrolo.html` |
| Product films | Halden | `Halden.tsx`, frames from `templates/threejs-studio` |
| Also in the gallery | Brask, Volt, Halo, Ledgerly | their own `.tsx` files |
| The site's opening | One circle, many worlds | `OneCircle.tsx`, Earth in `docs/globe.js` (Natural Earth coastlines, `tools/build-coast.mjs`) |

Soundtracks come from `remotion/public/showcase/<brand>/audio-cues.json` via
`.agents/skills/perplex-studio/scripts/studio-sfx.mjs --cue-sheet`. The WAVs are regenerated on every build and are git-ignored.

The showcase compositions use their own entry (`remotion/src/showcase/index.ts`) and render on PERPLEX Render (`engine/`). They are not part of the white-label starter, so the installers never copy them into your project.

## Rebuild

```bash
cd remotion && npm install && cd ..
node docs/gallery/build.mjs                 # everything (FFmpeg required)
node docs/gallery/build.mjs volt ledgerly   # only matching pieces
STILLS_ONLY=1 node docs/gallery/build.mjs   # skip video renders
CONCURRENCY=2 node docs/gallery/build.mjs   # lower this if Chrome runs out of memory
```

To preview or tweak a piece interactively, run `node engine/preview.mjs --entry remotion/src/showcase/index.ts` from the repo root.

The Halden 3D plates are already committed. To re-capture them from the Three.js template:

```bash
npm i -g playwright-core
CHROME_PATH="/path/to/chrome" node docs/gallery/capture-3d.mjs
```

## Media

Videos, pictures and other large files are not on `main`. After cloning, run `node tools/site.mjs pull`. To put changes online, run `node tools/site.mjs publish`: it replaces the `site` branch, which Cloudflare Pages serves at https://perplextheworld.com.
