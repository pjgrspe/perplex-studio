# Film Kit (`studio-film.mjs`)

Use this for any film, Reel, explainer, animated ad, poster or carousel that should look directed rather than filled in. It is the way the studio's own showcase was made.

## Set up (once per project)
```bash
node "$SKILL/scripts/studio-film.mjs" start    # adds remotion/ with the kit; never overwrites existing files
```
Tell the user first: it downloads a few hundred MB, plus about 110 MB for the renderer's own Chrome on the first render. No FFmpeg or other software is needed.

## Brand first, quickly
Use the project's `content-studio/brand/brand.tokens.json` if it exists. If there is none and the user wants to choose, run `init`. If they said "you decide", do not open the picker: choose a palette, type and voice that fit this business and nobody else, and write them at the top of the film file. Save them to `content-studio/brand/BRAND.md` so the next piece matches.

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
2. **Shot plan** by beats, as a comment at the top of `remotion/src/films/<Name>.tsx` ([motion-craft](./motion-craft.md) §1). Pick a BPM whose beat is a whole number of frames: `bpm = 1800 / framesPerBeat` at 30 fps.
3. **Build** with `src/studio/motion.tsx` and `withFonts` from `src/studio/fonts`. For 3D use `<Stage3D>`: any three.js page in `public/` (load `3d/vendor/three.js`; no network needed). Real sets define `window.draw(seconds)` so the page stays open. Put the words on real surfaces in the scene (a wall, a van, a sign) rather than floating over it.
   **Fonts:** every brand gets its own. Download an open-licence `.woff2` (Google Fonts or `@fontsource` on npm) into `public/films/<name>/` and load it the way `Sandlark.tsx` does with `DisplayFont`.
4. **Register** it in `src/Root.tsx` with a `<Composition>`.
5. **Score** it: put `audio-cues.json` in `public/films/<name>/` ([motion-choreography](./motion-choreography.md)). The kit turns it into `soundtrack.wav` by itself. Run `studio-film.mjs key <name>` so it does not sound like your last film. Play it with `<Audio src={staticFile("films/<name>/soundtrack.wav")} />`.
6. **Check** it, fix it, check again (below).
7. **Render.** Add `--voice` for a narrated copy when there is a `voiceover.json` beside the score ([engine-adapters](./engine-adapters.md) §4).

## Check before showing anyone
```bash
node "$SKILL/scripts/studio-film.mjs" check <Id>                  # about 40 frames across the film, numbered
node "$SKILL/scripts/studio-film.mjs" check <Id> --frames 84,85,86,87   # every frame of one transition
node "$SKILL/scripts/studio-film.mjs" still <Id> --frame 240      # full size
node "$SKILL/scripts/studio-film.mjs" render <Id>                 # heavy 3D: add --concurrency 2
node "$SKILL/scripts/visual-critic.mjs" inspect-video --video remotion/out/<Id>.mp4   # needs FFmpeg; skip it if absent
```
Open the sheet and look at it. Then look at one full-size frame per scene, and at every frame of each fast move. Go through [lessons](./lessons.md). Expect two or three rounds: the first version always has text touching something, a label over the picture, or a claim the picture does not support.

Remotion is free for individuals and companies of up to 3 people. Larger companies need their own license: https://remotion.dev/license
