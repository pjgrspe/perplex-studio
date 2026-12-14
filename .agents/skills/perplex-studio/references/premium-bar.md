# The premium bar

Everything the studio makes is premium work. **Nothing may look cheap, look AI-made, or look like the usual slop.** This is not a style. It holds for every brand and every look, loud or quiet. Every role works to it, and the Quality Control reviewer enforces it before the user sees anything.

## What premium is
- **Restraint.** Fewer things, each one deliberate. One idea, one look, one accent.
- **Real things.** Real footage, the client's real work and product, real places, real materials with real light. Generated pictures only where nothing real exists, and then indistinguishable from a photograph or a crafted illustration.
- **Typographic craft.** Chosen faces (never the default), set by hand: spacing, line breaks, sizes in clear steps, nothing touching.
- **Considered motion.** Every move has a reason and an ease chosen for its job. Landed type is still. Cuts land on the music or on motion.
- **Produced sound.** A real track that builds, a directed voice, effects only on visible actions, mixed so the voice sits on top.
- **Finish.** Nothing jumps, flickers, clips, bands or blurs by accident. Pause anywhere and the frame holds up as a poster.

## Slop: reject on sight
Any one of these fails the piece until it's fixed.

**Picture**
- Decorative gradients, glows, light leaks, lens flares and blobs placed to "add atmosphere".
- Purple-to-pink, teal-and-orange, neon-on-dark, glassmorphism as a default look.
- Grain, scan lines, VHS or CRT filters laid over everything as a crutch, rather than a deliberate grade. (A deliberate, stylized grade is fine; the crutch is the default.)
- Stock-feeling filler: smiling people at laptops, handshakes, abstract particle backgrounds, floating 3D shapes, globe-and-network lines.
- Small pictures centred on empty ground; pictures on blurred copies of themselves; mockups floating at an angle.
- The client's work cropped to fill the frame. Show the whole piece, on a clean ground, as big as it fits.
- Anything shown bigger than its source (soft, blocky, banded).

**AI tells** (in generated stills and video)
- Perfect symmetry and centred everything; impossibly clean, empty sets.
- Plastic, waxy or over-smooth skin and surfaces; everything glossy.
- Flat studio light where the scene has a real light source; no contact shadows.
- Garbled or near-real lettering, logos and labels; small print that melts.
- Meaningless props: objects that look like products but aren't any product.
- Hands, faces and bodies that are almost right.
- Video: things that morph, swim, melt or change shape; smoke and liquid that behave like cartoons; a camera that glides with no weight.
- The default "cinematic" look applied without a reason: teal shadows, orange highlights, haze, a sun flare. A grade chosen for the film is welcome.

**Motion**
- Titles that fade or blur in; every element sliding up the same way.
- Breathing, floating or pulsing loops on text and UI.
- The same transition on every cut; crossfades between unrelated shots; whips that play as hard cuts.
- Slow pushes on stills as the only motion (a slideshow).
- Template moves: spinning logos, bouncing icons, particle bursts, typewriter text with a blinking cursor by default.

**Type and layout**
- Default and overused faces as display type.
- More than two typefaces; random sizes; text touching edges or each other; orphan words.
- Captions straight on a busy picture with no band; small print under 30 px at 1080.
- Centred-everything layouts repeated scene after scene.

**Words**
- AI clichés: unlock, elevate, seamless, journey, empower, game-changer, revolutionize, delve, "in a world where", "imagine a world", "it's not just X, it's Y".
- Dashes; claims with no proof; three-adjective lists; lines that describe what the picture already shows.

**Sound**
- Generic corporate stock beds; epic trailer clichés by default; music that never builds.
- Stream-generated music that wanders; a robotic or mismatched voice; gaps in narration.
- The same whoosh on every cut; noise and vinyl-stop effects; anything clipping or too loud.

## The client's own taste
For any client with a taste profile (`content-studio/taste/profile.md`), the profile wins where it differs from this file's defaults, except on what makes work look cheap or AI-made.

## How it's enforced
- **Every role** reads this file with its own brief and rejects slop in its own craft before handing anything on.
- **Generated assets** are checked by the Art Director against the AI tells before they're used. In `assets.json`, every `generate` item needs `"qc": "pass"` and the name of who checked it.
- **The Quality Control review.** A fresh reviewer (Opus, files and frames only) goes through the render at 1 frame a second, plus every transition at 12 frames a second, against every line of this file. It writes `qc-review.md` with the "## " headings Picture, AI tells, Motion, Type and layout, Words, Sound, Verdict. A single slop finding makes the verdict FIX. The review step can't be approved without its PASS.
- When the user calls something cheap or AI-looking, the thing they named is added to this list the same day.
