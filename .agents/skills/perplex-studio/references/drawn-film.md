# Drawn films (`drawn-film.mjs`)

Use this when the client picks an illustrated or animated look: flat characters, a pencil drawing itself, a logo built letter by letter, an animated ad. It's free, sharp at any size, and every frame can be changed. For real products, food, people and places use real photos, footage or 3D ([film-kit](./film-kit.md)). Drawing one of those needs the client's pick, quoted in `story.md`.

**The idea:** the whole film is one function, `frame(t)`, that returns the picture for second `t`. Nothing is recorded live, so every frame renders the same each time, one moment can be fixed without touching the rest, and only the changed seconds need re-rendering.

```bash
node "$SKILL/scripts/drawn-film.mjs" start content-studio/films/<slug>/build     # the kit and a mechanics test page
node "$SKILL/scripts/drawn-film.mjs" sheet <page.html> --at 1,2.4,2.6,5           # look at moments before rendering
node "$SKILL/scripts/drawn-film.mjs" render <page.html> --out film.mp4 --audio mix.wav
node "$SKILL/scripts/drawn-film.mjs" render <page.html> --out part.mp4 --from 11 --to 14   # only the part that changed
```
Keep fonts, pictures and the page in one folder: the page can't read files above it. Film clips go in as numbered stills (`ffmpeg -ss … -vf fps=30 clip/c%03d.jpg`), one picture per frame.

## What the kit gives you (`Kit`)
| Need | Use |
|---|---|
| A move from a to b | `out(span(t, a, b))`; `inOut` for camera moves; `inn` for exits |
| Something landing or popping | `spring(t - start, 2.5, 9)`; stagger a group by 0.035 to 0.11 s |
| Captions | `words()`: each word rises out of a hard mask, 0.12 s apart. Never fades or blur-ins |
| A fast slide | `whip(body, speed(fn, t), "x")`: blur along the move only, from its real speed |
| Cards near captions | `within()`: the cards move inside a window and never cross the words |
| A pencil | `strokes()`, `ink()`, `graphite()`, `hand()` |

## Make it look drawn by a person
What made the first pencil look machine-made: a stiff clip-art pencil, even lines, a handwriting *font*, stick figures, line icons. What fixed it:
- **Line:** grain inside the stroke, width that follows pressure, a slight redraw 8 times a second (`graphite`).
- **Hand:** slows on curves, lifts and arcs between strokes, its shadow spreads as it lifts (`hand`).
- **Subject:** one real drawing that builds (a person, an object), in the order someone would draw it, each part landing on the word that names it.
- **A reason:** the pencil does something in the story (crosses out the clichés, draws the idea). A pencil drawing an icon is a cliché itself.
- **Anatomy:** a hand holding an object needs an arm that comes from the body, fingers that wrap around the front, and the object's outline broken where the hand covers it. Look at it at full size; it's the first thing people notice.

## Make it look directed
- **Shapes become each other.** The best moments here were one shape changing meaning: a circle is a glasses lens, the two lenses are the two o's of the logo, the last circle opens into the end card. List every shape in the film and look for these before adding a transition.
- **Finished things drop in; only ideas get drawn.** Show the category's clichés as finished products, so the viewer recognises them at once.
- **One style for the whole film.** When one scene looks better than the rest, rebuild the rest up to it.
- **Crowded frame?** When subject, ground and background share a colour, nothing reads. Plain ground, one sun, fewer things with space between them, then flip the colour for the next shot.
- **Characters blink by squashing** shut and popping open in 2 or 3 frames. Morphing eyelids look janky, and a half-shut curve reads as a smile.
- **The client's logo is not a character.** It arrives clean and holds still: no blink, squash or wobble, unless they ask.

## The client's own name
Read the client's real brand file before setting one letter (the film folder's copy may be a placeholder). Their logo file, their typeface on every caption that speaks for them, their colours. The demo or product brand inside the film keeps its own type.

## Sound effects
One sound per visible action, placed at the moment of contact (a spring lands about 0.1 s after it starts; a whoosh is loudest at the fastest frame). Use real recordings under CC0 and keep a `CREDITS.md` ([motion-choreography](./motion-choreography.md)). Pencil sounds last exactly as long as each stroke. Keep effects about 15 to 25 dB under the voice.

## Check before showing
1. `sheet` at every cut, landing and caption change, and 2 or 3 frames *inside* every fast move.
2. On the sheet: no words over busy shapes, nothing clipped by a mask, groups centred by measuring (not by eye), even gaps on both sides of a logo set inside a line.
3. Captions stay up until the voice has finished the line.
4. Render, then open the MP4 and compare one flat colour with the design value.
5. Save each version under a new name: the last one may still be open in the client's player.
6. Say plainly what you couldn't check (you can't hear the mix), and what is still a placeholder.

When the client locks the picture, copy the film and everything it was made from into `locked/<version>/`, read-only, with their words in the log.
