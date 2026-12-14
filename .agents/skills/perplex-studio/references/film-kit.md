# Film Kit (`studio-film.mjs`)

Use this for any film, Reel, explainer, animated ad, poster or carousel that should look directed rather than filled in.

Films are React components rendered by **PERPLEX Render**, the studio's own engine (in `$SKILL/scripts/engine`). They import their tools from `@perplex/frames` (`Composition`, `Sequence`, `AbsoluteFill`, `Img`, `Audio`, `OffthreadVideo`, `useCurrentFrame`, `interpolate`, `spring` and the rest).

## Set up (once per project)
```bash
node "$SKILL/scripts/studio-film.mjs" start    # adds film/ with the kit; never overwrites existing files
```
It installs React, esbuild and TypeScript (about 40 MB). Rendering also needs FFmpeg and a Chrome, Chromium or Edge already on the machine. If `start` reports that no browser was found, tell the user the size it prints (about 130 MB) and ask; on a yes, run `studio-film.mjs start --yes` to download Google's Chrome for Testing headless shell into `~/.perplex-studio/chrome`. If it reports FFmpeg missing, tell the user in one line why it's needed (it encodes the video) and the size, and ask. On a yes, `studio-film.mjs start --yes` installs it for them: a ready-made build into `~/.perplex-studio/ffmpeg` (checked against its published SHA-256 on Windows and Linux), or `brew install ffmpeg` on a Mac with Homebrew. No admin rights needed. One `--yes` covers both Chrome and FFmpeg, so ask about both in one message.

## Brand first: ask before you design
If `content-studio/brand/brand.tokens.json` exists, use it and skip to the next section.

If it does not, **stop and ask before any setup or design**, in one short message. Ask only what changes the film and can't be read from the brief:
1. **Existing brand?** "Do you already have a logo, colours, a website or an Instagram I should match?" If they have one, use it (`absorb` for a repo or site, or the files they send). Never invent a brand over a real one. Skip this question if the brief already says "no brand yet".
2. **Direction:** "Want to pick the look? I'll open a page with 3 or 4 directions made for your business. Or I can decide." If they want to pick, write 3 or 4 directions that are genuinely different and specific to this business. For each one, write a preview page showing the film's key frame for THIS business (the real subject, headline and price) in that direction's palette and type, animated subtly if cheap; and if the kit is installed, render an 8-bar loop of its music with `studio-beat.mjs` (a tiny arrangement in that direction's genre). Reference them as `preview` and `sound` in the proposals (format in `brand-file-schema.md`), then run `init` (`studio-picker.mjs --proposals p/proposals.json`) and wait for the lock. Offer picking first and don't label "you decide" as recommended: choosing their own look is the moment a new user feels the studio is theirs, and it takes a minute.
3. **Anything missing that the film must say,** such as the offer, the call to action or the link. Ask only if the brief doesn't already give it.
4. **Music, always.** Offer finished, produced tracks first: "I'll find 3 or 4 finished tracks you can use legally and cut each one to the film, so you can pick by ear. Or send your own, or post it with Instagram's in-app music and I'll leave it silent. Or I'll compose an original." Don't ask the kit download question unless they choose an original and `studio-beat.mjs status` says it isn't installed (about 20 MB, `studio-beat.mjs kit --yes` on a yes).

Then **pitch the idea before you build** (step 1 of "Make the film" below): 2 or 3 ideas, one recommended, and the user's yes. After that yes, decide the shots, type and music yourself and don't ask again until you show the result.

**Skip the questions only when** the user said "you decide" or "no questions", or when nobody can answer (a headless run). In that case choose a palette, type and voice that fit this business and nobody else, and say in your reply that you chose them.

Either way, save the result to `content-studio/brand/BRAND.md` and `brand.tokens.json` so the next piece matches.

## Pictures: use the real thing first
In this order:
1. **The client's own photos and footage**, from their own website and accounts only. Anyone else's posts (visitors, influencers, press) are reference, never material. Before using a clip, look at every frame for a watermark or another company's logo; crop it out or drop the clip. Edited Reels already contain cuts: run scene detection (`ffmpeg -vf "select='gt(scene,0.25)',showinfo"`) and trim inside one shot.
2. **Photos only?** Never a slideshow. Move inside them: a slow push to a detail, parallax between a cut-out subject and its background, a mask that opens onto the next photo. Each photo gets a different move.
3. **Nothing usable?** Pick by what must be believed. A thing people buy or a place they go: build it in 3D. An app or a number: make the real interface or chart. A printed or handmade thing: draw it with its real material.

**Drawing in code needs a material and a tradition.** Flat vector shapes with default gradients are what generic AI animation looks like; never ship them as the picture. Draw after a real reference (the brand's own art, or a craft that belongs to the business: ink and colour on paper, print texture, real light in 3D), with grain, line and shading. Characters need a rig (breathe, blink, cloth and hair in wind, a walk) and a different pose in every shot. Flat cut-outs of the brand's art slid past a camera read as stickers, not animation. For any drawn character, show the user a 5 s style test before the full film.

**Check every photo's pixel size before laying it out.** Never show a photo larger than its source; up to 2x only with the dither softened first and gentle moves. Posts saved from social media are often 300 to 600 px crops of flattened posters: if that's all there is, ask the client for the original photos in one line before building, and say what the piece will lose without them.

**A brand device gets its real material.** When an object carries the film (a plate, a ticket, a bag), draw it as the object: a shaded rim, a contact shadow, the surface it sits on. A round crop of a photo with a thin ring is a template, not a plate. Paper, wood and fabric come from a real texture image or fine noise grain, never a repeating CSS stripe or gradient pattern, which reads as fake up close.

**Never draw the product, food included.** Vector shapes, canvas painting or CSS, however much shading, grain and light you add, read as fake and cheap. Show the real thing: the client's photo, a `<Stage3D>` render with real materials, or a marked photo placeholder (a framed slot that says what to shoot, e.g. "PHOTO: bibingka on banana leaf, top-down, morning light"), with the layout designed around that photo and a one-line ask for it. Drawing is allowed only when the client picked an illustrated look in the picker. **No photos yet? Never deliver a film of empty slots.** A placeholder may fill at most a third of any frame, so type, real textures and the brand's objects (a sign, a stamp, a ticket) carry every frame on their own. If the idea needs the food or product full-frame, make the stills and the shot list now and the Reel when the photos arrive, and say so in one line; or use an image engine the user has set up (`engines`), marked as a stand-in.

**A real product in a generated world.** When the idea needs places that don't exist and the user can generate pictures (an image engine from `engines`, or the Gemini app and Flow in their browser), ask them to make as many stills and clips as the idea needs: generating is cheap for them, so never shrink the idea to fit the pictures you happen to have. Give each prompt in plain words, ready to paste, one per shot, with what to attach and the file name to save it as; name shots by what they show, not codes. Every prompt asks for 9:16 and one light source from one side (models light a product flat, like a studio shot, unless told otherwise); every video prompt adds "nothing printed on the product moves or changes, no people, steady light: no flicker, no light changes", and the clip is downloaded at 1080p. **Never trust a model with the print, label or logo:** it redraws them slightly wrong. Generate the object blank, cut the real print from the client's flat photo (divide by the cotton or paper colour to get an ink layer) and multiply it onto the generated object, so it takes that scene's light and is always the real design. Check every file against the real product before building, and keep the camera locked in any clip you composite onto.

**Research costs the user's tokens.** Look at 3 or 4 of the client's posts to learn their look; don't download every one.

## Start from what they need, not from a finished film
There are no example films to copy. Before choosing a format, answer four things from the brief and the client's own material:
- **Who buys, and where they will see it** (a Reel on a phone, a poster on a wall, an app store page).
- **What they need it to do:** get a booking, sell out a date, explain a price, launch a product.
- **The one picture that proves the claim,** taken from this business: its product, its place, its numbers, its customers.
- **The format that follows:** sometimes a film, often a poster, a carousel or one still. Don't make a film because the kit makes films.

Methods that make work look directed, whatever the brief:
- One object or idea carries the whole piece; each scene shows it from a new side.
- Every cut is caused by something on screen (a hand, a turn, a fold, a number landing), never a fade between unrelated scenes.
- Real data and real geometry: every number on a chart is calculated, paper folds like paper, light comes from one place.
- Words live on real surfaces in the scene (a wall, a sign, a screen), not floating on top: the default for every film, with the rules, the slop signature and table composition in [words-in-world](./words-in-world.md).
- One continuous camera beats a stack of slides when the place is the product.

## Words in the audience's own language
Write the way the audience talks to each other, not the way a textbook or a translation app writes. In Metro Manila that is usually Taglish: English and Tagalog mixed mid-sentence, short, a little teasing ("Bago ka mag-kape, dito ka muna."). Never write the line in English and translate it: formal or literary words (kadalasan, sinimulan, buong taon, ipaayos) are the giveaway. Use the client's own words from the brief, their signs and their posts first. In the hand-off, list every line that is not in English with a plain English gloss and ask the client to change any that don't sound like them; never call that copy final until they have read it.

## Light
Default UI lighting (the same soft shadow straight down under every card, a round shine in a corner, stacked border rings, a glow in the middle of the frame) makes real objects look like app components. Light the scene like a photographer:
- **One light, decided first.** Where it is (low dawn sun from the left, a bare bulb above the cart), its colour, hard or soft. Put it in one constant and derive every shadow and highlight from it.
- **Shadows in two parts:** a tight dark contact shadow where the object touches the surface, and a cast shadow that falls away from the light, longer and softer the further the object stands off the surface. Tint shadows with the scene's colour, never pure black.
- **Highlights follow the material.** Gloss gets a reflection band at the light's angle; paper and wood stay matte. No round shine blobs.
- **Objects show their life:** chips, scratches, fading, rust at the screws, from real texture images used as masks.
- When the objects are physical and the camera moves around them, build them as textured planes in `<Stage3D>` with a real light, and the shadows come for free.

`studio-film.mjs check` prints `WARN light:` lines for shadows with no direction, two light directions, black shadows and centred glows. Fix them, or tell the user why this film breaks the rule.

## Make the film
1. **Idea, pitched before anything is built.** Run [ideation-craft](./ideation-craft.md) first: dump 3 obvious category clichés, draw on concrete unfair facts (the real product, what is printed on it, real numbers, the founder's story, who buys), write 2 or 3 ideas from **different Concept Engines**, and score every one through the 5-point Kill Room. Each surviving idea gets:
   - a one-line story (a beginning, a turn and an end, not a list of shots);
   - the **moment a viewer would replay**, named;
   - why **only this brand** could make it (if it would suit any other brand, find another);
   - what it needs that doesn't exist yet (photos to shoot, pictures or clips to generate), and the cost.

   Brief the user in a few lines, say which one you'd make and why, and ask whether they agree. Build nothing until they say yes. Skip the pitch only when the user said "you decide" or "no questions", or nobody can answer; then pick one and say in one line which one and why. A list ("5 reasons", "1/5") is a fallback, not an idea. Stills with slow push-ins and text rising over them are a slideshow, not an idea.
   **Test the riskiest moment first.** When the idea hangs on one hard moment (a character coming alive, a match cut, a print being made), build only that moment as a 3 to 5 s test and show it before the full film.
   **Length before words.** Set the length first: a Reel is 15 to 30 s. Then write any voiceover to fit it (about 2.5 words a second, with the last line ending before the end card). Never stretch the picture to fit a long script: that is how a 44 s film ends on a 10 s frozen card.
   **Make what was asked.** One ad and a poster means one ad and a poster. Offer more in one line; don't make six.
   **Each format is composed for its own frame.** A 9:16 Reel is not the 4:5 post stretched: fill the tall frame (the subject big, type beside or over it), never a headline on top, a small picture in the middle and empty ground below. Pieces in one set add to each other (the Reel shows the change happening, the carousel answers the price question) rather than telling the same story twice.
2. **Shot plan** by bars and beats, as a comment at the top of `src/films/<Name>.tsx` in the film folder ([motion-craft](./motion-craft.md) §1). **Every scene is a different shot:** change the shot size, the angle or the subject at each seam (a wide of the place, a close-up of the product, the customer's point of view). Changing only the light or the words on one framing reads as one long shot. The first frame moves: something changes within half a second, because that is when people decide to stay. Cuts are clean: never a smeared blur between shots. The end card stays up long enough to read everything on it: at least 3 s after the last spoken word, 7 s at most, and it keeps moving (a drift, a light, the product still working).
   **Same brand, different layouts.** A film and a set of posts share the palette and type, not one template. If the headline sits in the same place over the same ground with a centred picture in scene after scene (or post after post), it reads as a template ad. Change the composition: full-bleed close-up, a wide from above, the person big with type beside them, type alone, a grid. Every scene keeps moving after it settles (a slow push, a spin, something arriving on the beat), and the call-to-action frame is filled to the bottom, not half empty.
   **Text on a phone:** subtitles and small print sit on a soft dark band or a scrim, never straight on a busy picture; small print is 30 px or more at 1080 wide. Place logo art by where its ink ends, not by its box, and match the sky behind a logo to the logo file's own background colour. Pick a BPM whose beat is a whole number of frames: `bpm = 1800 / framesPerBeat` at 30 fps.
3. **Build** with `src/studio/motion.tsx` and `withFonts` from `src/studio/fonts`. For 3D use `<Stage3D>`: any three.js page in `public/` (load `3d/vendor/three.js`; no network needed). Real sets define `window.draw(seconds)` so the page stays open. Put the words on real surfaces in the scene (a wall, a van, a sign) rather than floating over it.
   **Fonts:** every brand gets its own, chosen with [type-craft](./type-craft.md) (never the most-used free fonts as the display face). Download an open-licence `.woff2` (Google Fonts or `@fontsource` on npm) into `public/films/<name>/` and load it with an `@font-face` rule plus `delayRender` until `document.fonts.load` resolves, so no frame renders in a fallback font.
4. **Register** it in `src/Root.tsx` with a `<Composition>`.
5. **Music.** For a finished track (the default):
   - Find 2 to 4 that fit the brand in a library whose licence allows commercial use, and read the licence. Kevin MacLeod's incompetech (CC BY 4.0: a credit line in every caption) lists each track's BPM in `https://incompetech.com/music/royalty-free/pieces.json`. Never a commercial song: the platforms mute it.
   - Fit each one: `studio-beat.mjs fit <track.mp3> --length <film s> --bpm <the library's BPM> --film-bpm <film's BPM> --out <name>.wav`. It starts the cut on a downbeat with energy from the first second, nudges the tempo up to 8% so the beats land on the film's bar lines, and fades the last 1.6 s. Pass `--bpm` when the library lists it; the measured tempo is a guess on tracks without drums.
   - Put each under the picture (`ffmpeg -i film.mp4 -i <name>.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest pick-<name>.mp4`), run `studio-film.mjs qa` on each, and let the user pick by ear.
   - Write a `music-licence.md` in the delivery folder (title, artist, source page, licence link, credit line, the edit made) and put the credit in every caption that uses it.
   **An original score** ([motion-choreography](./motion-choreography.md) §4), when they ask for one or no track fits. With the sample kit installed, write `public/films/<name>/score.mjs` (pick the genre, tempo and instruments from the brand and the film first; read `$SKILL/templates/beat/example-trap.mjs` only for the file format, never copy its trap pattern; then run `studio-beat.mjs check` on it). Otherwise write `audio-cues.json` for the built-in synth and run `studio-film.mjs key <name>` so it does not sound like your last film. Either way the kit turns it into `soundtrack.wav` by itself. Play it with `<Audio src={staticFile("films/<name>/soundtrack.wav")} />`.
6. **Check** it, fix it, check again (below).
7. **Render.** Add `--voice` for a narrated copy when there is a `voiceover.json` beside the score ([engine-adapters](./engine-adapters.md) §4).

## Check before showing anyone
```bash
node "$SKILL/scripts/studio-film.mjs" preview <Id>                # a scrubber page (slider, play, frame number); edits reload it
node "$SKILL/scripts/studio-film.mjs" check <Id>                  # about 40 frames across the film, numbered
node "$SKILL/scripts/studio-film.mjs" check <Id> --frames 84,85,86,87   # every frame of one transition
node "$SKILL/scripts/studio-film.mjs" still <Id> --frame 240      # full size
node "$SKILL/scripts/studio-film.mjs" render <Id>                 # heavy 3D: add --concurrency 2; ends with the film checks
node "$SKILL/scripts/studio-film.mjs" qa out/<Id>.mp4             # the film checks on any video, e.g. a re-cut or a delivered copy
```
Open the sheet and look at it. Then look at one full-size frame per scene, and at every frame of each fast move. Go through [lessons](./lessons.md). **Check motion in motion, not in a sheet:** pull 6 frames a second across every transition and every action (`ffmpeg -ss <t> -t 2 -vf "fps=6,tile=6x2"`) and look for: a part that flickers or repeats faster than the eye can read it, an object that vanishes or pops between two states, a line or prop leaving the frame by accident, a hard cut to a new crop with no cause on screen, and a frame with no words between scenes. Any one of these reads as a bug. Expect two or three rounds: the first version always has text touching something, a label over the picture, or a claim the picture does not support.

**The film checks** (`film-qa.mjs`, run by every render) measure what a contact sheet hides: the length and any length in the file name, a still opening, empty dark frames, smeared stretches, frozen holds, the end card's length, a quiet first second, the sound dropping out, and an ending louder than the drop. Any film with words on screen also gets `--text <cues.json>` (one entry per text shot: `{ "text": "…", "settled": 3.2, "out": 6.0 }`, seconds), which fails a shot settled for less than 0.3 s per word + 1 s. A FAIL means fix and render again; never deliver over one. A WARN is a taste call: change it or tell the user why this film breaks the rule (a teaser that opens in silence: `--skip quiet-start`). The LOOK lines (watermarks, text on a phone, a frame any brand could own) are yours to check by eye.

## Deliver
Every fact, place and hashtag in a caption comes from a source you read (a location tag you can't confirm is a guess). Name files by what they are and their real length (`reel-legend-28s.mp4`; never "15s" on a 17 s film, never "3d" on flat cut-outs). Delete temp files and drafts from the delivery folder. Recommend the one piece you'd post first, and say why.

## Licences
PERPLEX Render is PERPLEX's own engine, so there is no renderer licence to buy or to mention, whatever the size of the user's company. Fonts, music samples, footage and pictures keep their own licences: use open-licence fonts and the kit's CC0 samples, and credit what asks for credit.
