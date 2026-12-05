# Film Kit (`studio-film.mjs`)

Use this for any film, Reel, explainer, animated ad, poster or carousel that should look directed rather than filled in. It is the way the studio's own showcase was made.

Films are React components rendered by **PERPLEX Render**, the studio's own engine (in `$SKILL/scripts/engine`). They import their tools from `@perplex/frames` (`Composition`, `Sequence`, `AbsoluteFill`, `Img`, `Audio`, `OffthreadVideo`, `useCurrentFrame`, `interpolate`, `spring` and the rest).

## Set up (once per project)
```bash
node "$SKILL/scripts/studio-film.mjs" start    # adds remotion/ with the kit; never overwrites existing files
```
It installs React, esbuild and TypeScript (about 40 MB). Rendering also needs FFmpeg and a Chrome, Chromium or Edge already on the machine. If `start` reports that no browser was found, tell the user the size it prints (about 130 MB) and ask; on a yes, run `studio-film.mjs start --yes` to download Google's Chrome for Testing headless shell into `~/.perplex-studio/chrome`. If it reports FFmpeg missing, tell the user in one line why it's needed (it encodes the video) and the size, and ask. On a yes, `studio-film.mjs start --yes` installs it for them: a ready-made build into `~/.perplex-studio/ffmpeg` (checked against its published SHA-256 on Windows and Linux), or `brew install ffmpeg` on a Mac with Homebrew. No admin rights needed. One `--yes` covers both Chrome and FFmpeg, so ask about both in one message.

## Brand first: ask before you design
If `content-studio/brand/brand.tokens.json` exists, use it and skip to the next section.

If it does not, **stop and ask before any setup or design**, in one short message. Ask only what changes the film and can't be read from the brief:
1. **Existing brand?** "Do you already have a logo, colours, a website or an Instagram I should match?" If they have one, use it (`absorb` for a repo or site, or the files they send). Never invent a brand over a real one. Skip this question if the brief already says "no brand yet".
2. **Direction:** "Want to pick the look? I'll open a page with 3 or 4 directions made for your business. Or I can decide." If they want to pick, write 3 or 4 directions that are genuinely different and specific to this business. For each one, write a preview page showing the film's key frame for THIS business (the real subject, headline and price) in that direction's palette and type, animated subtly if cheap; and if the kit is installed, render an 8-bar loop of its music with `studio-beat.mjs` (a tiny arrangement in that direction's genre). Reference them as `preview` and `sound` in the proposals (format in `brand-file-schema.md`), then run `init` (`studio-picker.mjs --proposals p/proposals.json`) and wait for the lock. Offer picking first and don't label "you decide" as recommended: choosing their own look is the moment a new user feels the studio is theirs, and it takes a minute.
3. **Anything missing that the film must say,** such as the offer, the call to action or the link. Ask only if the brief doesn't already give it.
4. **Music, if the kit is not installed** (`studio-beat.mjs status`): "Want real recorded music (drums, strings, voices)? It's a one-time 20 MB download. Or I'll compose it with the built-in synth." On a yes, run `studio-beat.mjs kit --yes`.

Then decide everything else yourself (idea, shots, type, music) and don't ask again until you show the result.

**Skip the questions only when** the user said "you decide" or "no questions", or when nobody can answer (a headless run). In that case choose a palette, type and voice that fit this business and nobody else, and say in your reply that you chose them.

Either way, save the result to `content-studio/brand/BRAND.md` and `brand.tokens.json` so the next piece matches.

**No photos?** Pick by what must be believed. A thing people buy or a place they go: build it in 3D. An app or a number: make the real interface or chart. A printed or handmade thing: draw it flat, with its real material.

## Study one example before designing
Pick the closest one and read its source, starting with the shot plan in the comment at the top. Take the *method* (one idea, every seam caused by something on screen, real data). **Never reskin it:** each new brand gets its own idea, palette, type and motion.

| Work | Read | What it teaches |
|---|---|---|
| Product launch film | `Tessel.tsx` | A believable app UI, a drag that moves everything after it |
| Explainer with charts | `Pelloway.tsx` | One chart from start to finish; every frame is a real calculation |
| Event or promo Reel, ticket | `Sandlark.tsx` | Folding paper with real geometry and light; one object carries the film |
| Local service, 3D set | `Spokewell.tsx` | A whole street in 3D, one continuous shot, every word painted on something real |
| Posters and menus | `Oro.tsx` | Print texture and illustration from code |
| App Store video and screenshots | `Ferro.tsx` | Phone UI that tells a story |
| Product ads and carousel | `Veyra.tsx` | 3D product pictures used across a set |

They are in `remotion/src/showcase/`. `studio-film.mjs list` shows their names and sizes.

## Make the film
1. **Idea.** Write one sentence: what is sold, to whom, and the single picture that proves it. If the picture would suit any other brand, find another.
2. **Shot plan** by bars and beats, as a comment at the top of `remotion/src/films/<Name>.tsx` ([motion-craft](./motion-craft.md) §1). **Every scene is a different shot:** change the shot size, the angle or the subject at each seam (a wide of the place, a close-up of the product, the customer's point of view). Changing only the light or the words on one framing reads as one long shot. The end card keeps moving too (a drift, a light, the product still working); never hold a frozen frame for more than 2 seconds. Pick a BPM whose beat is a whole number of frames: `bpm = 1800 / framesPerBeat` at 30 fps.
3. **Build** with `src/studio/motion.tsx` and `withFonts` from `src/studio/fonts`. For 3D use `<Stage3D>`: any three.js page in `public/` (load `3d/vendor/three.js`; no network needed). Real sets define `window.draw(seconds)` so the page stays open. Put the words on real surfaces in the scene (a wall, a van, a sign) rather than floating over it.
   **Fonts:** every brand gets its own. Download an open-licence `.woff2` (Google Fonts or `@fontsource` on npm) into `public/films/<name>/` and load it the way `Sandlark.tsx` does with `DisplayFont`.
4. **Register** it in `src/Root.tsx` with a `<Composition>`.
5. **Score** it ([motion-choreography](./motion-choreography.md) §4). With the sample kit installed, write `public/films/<name>/score.mjs` (start from `$SKILL/templates/beat/example-trap.mjs`, pick a genre that fits the brand, and run `studio-beat.mjs check` on it). Otherwise write `audio-cues.json` for the built-in synth and run `studio-film.mjs key <name>` so it does not sound like your last film. Either way the kit turns it into `soundtrack.wav` by itself. Play it with `<Audio src={staticFile("films/<name>/soundtrack.wav")} />`.
6. **Check** it, fix it, check again (below).
7. **Render.** Add `--voice` for a narrated copy when there is a `voiceover.json` beside the score ([engine-adapters](./engine-adapters.md) §4).

## Check before showing anyone
```bash
node "$SKILL/scripts/studio-film.mjs" preview <Id>                # a scrubber page (slider, play, frame number); edits reload it
node "$SKILL/scripts/studio-film.mjs" check <Id>                  # about 40 frames across the film, numbered
node "$SKILL/scripts/studio-film.mjs" check <Id> --frames 84,85,86,87   # every frame of one transition
node "$SKILL/scripts/studio-film.mjs" still <Id> --frame 240      # full size
node "$SKILL/scripts/studio-film.mjs" render <Id>                 # heavy 3D: add --concurrency 2
node "$SKILL/scripts/visual-critic.mjs" inspect-video --video remotion/out/<Id>.mp4
```
Open the sheet and look at it. Then look at one full-size frame per scene, and at every frame of each fast move. Go through [lessons](./lessons.md). Expect two or three rounds: the first version always has text touching something, a label over the picture, or a claim the picture does not support.

## Licences
PERPLEX Render is PERPLEX's own engine, so there is no renderer licence to buy or to mention, whatever the size of the user's company. Fonts, music samples, footage and pictures keep their own licences: use open-licence fonts and the kit's CC0 samples, and credit what asks for credit.
