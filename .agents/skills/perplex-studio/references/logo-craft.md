# Logo craft

A logo is the smallest thing the brand makes and the one it uses most: the browser tab, the app icon, the corner of
every Reel, the sticker on the box. Design it the way an identity studio does: from what is true about this business,
in rounds the client picks from, drawn as real vector work, and tested at the sizes it will live at.

## 1. Discovery (before any drawing)
Write these down in the job notes. Each one rules something in or out.
- **The name.** What it means, how it's said, its letters (repeats, round or straight, a strong first letter?). Short names can carry a wordmark alone; long ones need a short form or a symbol.
- **One true thing.** Something specific about the product or the people that no competitor can claim: how it's made, where, by whom, what it does that others don't. A symbol comes from here, never from the category.
- **Where it must live.** Smallest use first: a 16 px browser icon, a 1 cm sticker, embroidery, a dark app icon, a sign. The mark must survive the smallest.
- **The neighbours.** Look at 5 to 10 competitors' marks. Note the category's clichés so you avoid them.
- **The personality in three words**, from the client's own answers (how it should feel, who it's for).

## 2. Concepts: five or six, each from a different starting point
Never five variations of one idea. Cover different territories, and give each a one-line reason tied to discovery:
1. **Wordmark:** the name itself, in a chosen or modified face, with one drawn detail that makes it theirs (a cut, a ligature, a swapped letter, a joined pair).
2. **Lettermark or monogram:** the initial(s), drawn as a shape that holds on its own at 16 px.
3. **Symbol from the one true thing:** a simple shape drawn from what they actually make or do, abstracted until it reads in one glance.
4. **Abstract mark from how the business behaves:** rhythm, connection, growth, precision, shown in geometry, not in a picture.
5. **Emblem or badge:** name and symbol locked inside a shape, for brands that live on labels, packaging, signage or uniforms.
6. **Wild card:** a less expected route the discovery supports (a found shape from their place, a typographic trick), clearly labelled as the bold option.

**Refuse:** clip-art and stock icons; light bulbs, gears, globes, swooshes, rockets, circuit traces, leaves, brains, chat bubbles, hexagons for "tech"; the category's own cliché (a fork for food, a camera for photos, a chip for electronics) unless the concept twists it into something only this brand could have; gradients and glows as the idea; more than two colours; text smaller than the mark can hold. If a concept could belong to a competitor by changing the name, throw it out.

## 3. Drawing
- **Vector, by hand, on a grid.** Write SVG directly or build it from shapes. Never trace an AI image and never ship a raster inside the SVG. Image models are for mood references only; they can't draw a clean, ownable mark.
- **Type:** start from a face chosen by the type-craft rules, then customise it: adjust spacing pair by pair (optical kerning, not the font's defaults), modify at least one letter, and outline the text (no live `<text>` in the final file).
- **Geometry:** consistent stroke weights; curves with few points; optical corrections (round letters overshoot the baseline a little, horizontal strokes sit thinner than vertical ones).
- **One colour first.** Every concept is shown in black on white in round 1. Colour comes in round 2, and the mark must still work in one colour.

## 4. Test every concept before anyone sees it
Run `node "$SKILL/scripts/logo-check.mjs" <mark.svg …> --photo <their product photo>` and look at the sheet it writes. It shows each mark at 16, 32, 64, 128 and 512 px, in one colour, reversed, on their photo and in the corner of a Reel, and it flags raster images, live text, too many colours, gradients and strokes that vanish when small. Fix every FAIL. Then, by eye: does it read at 16 px, does it hold reversed, could you draw it from memory after one look?

## 5. Rounds the client picks from
1. **Sketches:** the five or six concepts, black on white, each with its name, the one-line reason and a 32 px preview. Send them on the logo board in the client's chat. The client picks one, or asks to mix (e.g. "the letter of 2 with the shape of 4").
2. **The looks, each with its own refinement:** three looks, each finishing the chosen mark its own way (proportion and detail, colour, the horizontal and stacked lockups) with the type, colours and patterns built from it, shown on the client's product and sent on the looks board. Picking a look picks the finished mark. There is no separate refinement round: colour, weight and detail are look decisions, so they are shown inside the looks.

An extra logo round happens only when the client asks for one (e.g. "none of these" on the sketches, or a mix); then send it on the logo board as round 2.

## 6. The hand-over (the logo suite)
- **Versions:** primary, horizontal, stacked, symbol alone, favicon (simplified for 16 px if needed).
- **Colourways:** full colour, one colour black, one colour white (reversed), and on the brand's main background.
- **Files:** SVG (outlined, clean ids, no hidden layers), PNG at 512 / 1024 / 2048 px with transparent backgrounds, PDF, favicon `.ico` and `apple-touch-icon` 180 px.
- **Rules** (in the one-page guide): clear space (at least the cap height of the wordmark on every side), minimum size, colour values (hex, RGB, CMYK), what not to do (stretch, recolour, add effects, place on busy photos without a scrim).

Save the suite in the brand folder and point `brand.tokens.json` `logo.ink` and `logo.light` at the PNGs, so every film and post uses the real mark.
