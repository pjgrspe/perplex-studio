# Motion Craft: Directed, Not Generated

Load this with [motion-choreography](./motion-choreography.md) for every film, Reel or animated card. Choreography sets the arc, timing budgets and audio. This file sets the *motion language*: how things enter, leave, hand off and land. Primitives live in `src/studio/motion.tsx` in the film folder (missing? run `studio-film.mjs start`). Use them instead of hand-rolling `interpolate` for every move. Spacing, fit and type-inside-shapes rules live in [layout-craft](./layout-craft.md).

Distilled from measured launch-film breakdowns (HyperFrames motion doctrine, video-shotcraft shot cards, published motion guides for agents, Emil Kowalski's choreography rules, Apple's "Don't Blink"). Numbers are at 30fps.

---

## 1. Write the shot plan before any code

Put the plan at the top of the composition as a comment: one line per beat range, plus every **seam** (the moment one shot hands to the next) and **what on screen causes it**. If you cannot name the cause, the seam will read as a template slide change.

```
//   0-4   tune-in   camera tight on the dial, travels up to the halo as the needle finds 101.7
//   4     seam      crash zoom INTO the halo; the verse world grows out of it (same Z sign)
//   8     seam      dead half-beat of silence, 3f dip, hard hit: shake + flash
//   12    seam      cut the curve: line A accelerates out left, line B keeps the vector in
```

Cast every element as **lead** (travels most, anchors the frame), **support** (shorter travel, starts as the lead settles) or **decoration** (no travel; fades or inks in place). One entrance per container: never animate a parent in *and* stagger its children.

## 2. Seams (scene transitions)

Pick **3–5 kinds per film**: one primary for 60–70% of seams plus accents. At most a third may be plain hard cuts. Two different worlds never crossfade. There is no exit animation before a seam: **the transition is the exit**, outgoing and incoming animate around the same frame.

| Seam | Use for | Mechanics (`motion.tsx`) |
|---|---|---|
| **Cut the Curve** (default) | Most handoffs between lines and scenes | `cutTheCurve(t, cut, {dx:-230})`: exit accelerates `poly(5)`-in over 10f, travels only ~12% of the frame, fades only in its last 30%; entry keeps the same vector and decelerates `poly(5)`-out over 13f from opacity 0.35. Hard switch, no overlap. Wrap both in `<SpeedBlur>`. |
| **Zoom-through** | Pushing *into* a world (into a ring, a button, a screen) | `zoomThrough(t, cut)`: exit grows 1→1.2 with blur; entry grows 0.75→1 on expo-out. **Z-sign law:** a growing exit is answered by an entry that also grows. A shrinking exit answered by a grow-from-small entry is the most common violation. |
| **Pull** (inverse zoom-through) | Arrivals and payoffs (the product, the cover) | `zoomThrough(t, cut, {pull:true})`: entry retracts 1.25→1. |
| **Crash zoom** | Entering the next world through the hero object | `crashZoom(t, hit)`: 7f pull-back of ~3.5% as anticipation, then a 6f ease-in push to 2.4–7x. Blur only the push, never the shake that follows. |
| **Rack focus** | Two states of the same surface; end cards | `rackFocus(t, cut)`: blur peaks 8–14px, swap on the peak frame, ~1.06 lens breathing. Max once every 8s. |
| **Light-leak burn** | A warm, emotional turn | `leakBurn(t, cut)` + `<LeakOverlay>`: intensity climbs t² into the cut, decays after, and the page itself overexposes (`grade`). Light alone reads as a sticker. |
| **Whip** | Full-frame worlds handing over at speed (two Reels, two products) | Both worlds move as one: outgoing `translate(-p·W)`, incoming `translate((1-p)·W)`, the same `EASE.quintInOut` over 9f centred on the cut, each wrapped in `<SpeedBlur>` (gain ~0.12, max 40px). Anything on top that belongs to the outgoing world (a caption, a prompt) rides the same move. Use this, not Cut the Curve, when both sides fill the frame: a partial travel there shows black gaps and a dim fade. |
| **Iris** | The click or circle that caused it | `iris(t, start, dur, x, y, r)` as a `clip-path` on the incoming scene, opened from the causing point. |
| **Dip cut** | Making a hard cut read deliberate (slow films only; in fast montage a dip reads as flicker) | `dip(t, cut)`: darken the outgoing frame ~40% for its last 3 frames. |
| **Colour flood** | Same hero, new mood | Hero stays put, ground changes over ~12f with `EASE.travel` (`interpolateColors`). |
| **Match cut** | Text or shape continuity | Both sides ride one `EASE.match` (0.85,0,0.15,1) curve over ~2s; swap content on the 50% speed peak, same value on both sides. |

**Stillness before the climax:** hold 0.3–0.75s of near-stillness between the setup and the hit. Pair it with a silence in the score (an empty `layers: []` section in the cue sheet). The hit itself is a zero-duration set: never ease a hit.

## 3. Kinetic type

Vary entrances between phrases. Never give every line the same mask-rise.

| Technique | When | Mechanics |
|---|---|---|
| **Waterfall** | Drop lines, headlines with weight | `waterfall(t, at, roles)`: opacity is a binary set (no fade); anchors travel 70px over 5.5f, normal 45px, light 36px, all `poly(5)`-out; each word starts as the previous settles, gaps shrink x0.84. |
| **Blur-in** (no translate) | Serif display lines, end cards | `blurIn(t, at, 6, 10)`: focus pulls sharp in place. Replaces the generic rise. |
| **Ink-up** | Body copy, quiet lines | `inkUp(t, at)`: colour from pale tint to ink, no movement. |
| **Karaoke fill** | Lyrics, voiceover captions | A dim copy plus a lit copy masked by `karaokeMask(p)`; time each word to the sung or spoken syllable, not an even split. Nothing moves. |
| **Slot roll** | A word that searches for itself | `slotRoll(t, starts)`: a masked wheel steps through options (0.7 quint-out + 0.3 back-out); neighbours blur and dim; accent colour only on the landed word. Pre-size the slot to the widest option so the line never reflows. |
| **Per-letter** | Names, wordmarks | 1–1.5f stagger, `blurIn` per letter with opacity 0.3→1. |
| **Chromatic split** | One glitch word per film | `rgbSplit(t, at)`: offsets re-roll every 2f from a deterministic hash under a 1→0 envelope, then clamp to 0. Never `Math.random()`. |
| **Type that acts out its meaning** | The hero line | The word *does* what it says: "static" glitches, "sings" tunes through a wheel, "closed" stamps shut. One per film. |

Rules: a landed line stays **dead still**. No breathing, floating or creeping. Never use kinetic type on a punchline; land the whole line at once. Hold time is `0.5s + 0.3s per word`, and at least 2s on the last line.

## 4. Camera

One wrapper owns all camera transforms: `camera(t, keys)` + `<Cam>`. The shape is **establish → travel → arrive**: travel segments use `EASE.travel`, and the arrival key uses `EASE.arrive`. Scale interpolates in log space so zooms feel even.

- **Parallax:** `<Cam depth={0.5}>` for back layers and `depth={1.4}` for foreground, during travel only, never as idle drift. Back layers get a slight blur and lower contrast.
- **Nudge** (`nudgeEased`): a slow-fast-slow group slide that covers 10% of the distance in the first 20% of the time, 65% in the next 18%, then a 62% tail. Reveal new content during the burst.
- **Impact shake:** `shake(t, at, 14, 1.8)` is `amp * e^(-t/tau)` and dries in about 6f. Above ~20px it reads as a glitch. Shake only on real impacts, at most 3 per film.
- **Handheld drift** (`smoothNoise`) only on 3D stages or footage, never on titles or UI.
- **Banned:** a slow creeping push late in a scene, and Ken Burns on every still.

## 5. Easing and springs

| Role | Ease |
|---|---|
| Arrival | `EASE.arrive` (0.16,1,0.3,1) or `EASE.arriveHard` (quint-out) |
| Exit / push-through | `EASE.exit` (quint-in): exits are 40–50% shorter than entries |
| Camera travel, colour floods | `EASE.travel` (cubic in-out) or `EASE.quintInOut` |
| Long holds that should stay alive | `extended`: 87% of the distance in the first 20% of the time, then creeps to the last frame. Use for 2.5s+ moves; start the next move at ~60%. |
| Linear | Only rotation, progress bars and karaoke sweeps |

Springs come from a damping ratio via `springOf(zeta, stiffness)`. 1.0 never overshoots; 0.7–0.85 reads premium; 0.5–0.6 is a stamp or toy. The raw default `spring()` (no config) is ζ 0.5 and is a generic tell. Only position and size may overshoot, never opacity or colour. No more than two tweens per scene share one ease and duration. Make the slowest scene about 3x slower than the fastest.

## 6. Finish

- **Motion blur on real velocity only:** `<SpeedBlur pos={fn}>` blurs along the axis of motion in proportion to measured speed and switches off on slow frames. `<MotionBlur samples shutter>` gives true sub-frame accumulation for spins and whips (cost scales with samples). Use it on 1–3 snapping moves per piece; never blur reads or fades. Peaks are 6–12px on text and 15–20px full-frame.
- **Flash:** `flash(t, cut)` is a short warm radial peak on a hit. Use one per film at most.
- **Time:** components that should respond to blur, ramps or stepped cadence read `useTime()`. `<TimeRemap map={rampTime(rate)}>` gives speed ramps that integrate rate so they never jump; ramp 1x → 0.2x into the hero moment, hold, then snap back on the hit. `<Posterize fps={12}>` gives a stop-motion or riso register.
- **Grain** stays on (`Grain`, 0.06–0.14 on dark). Use radial rather than full-screen linear gradients on dark grounds, because H.264 bands them.

## 7. Audio-picture sync beyond "punch on beat"

- Beats are `beat(i, bpm)` = `round(i * fpb)`. Never accumulate rounded beats.
- **Lay out the bars first.** A bar is 4 beats. Every seam sits on a bar line and every section lasts 2, 4 or 8 bars; write the timeline in bars, then fill in beats. A drop halfway through a bar makes the whole film feel off even when nobody can say why.
- Cuts go on beats, layout changes on bars, and energy changes on phrases. **Do not accent every beat**; accent bar downbeats and phrase turns.
- **Set up every drop:** thin the arrangement across the bar before it, take everything out for the last half beat (the gap), then land kick, bass and impact together on beat 1.
- A move that must land on a hit starts early (`leadIn`, ~3f). A reaction starts 0–1f after.
- Score and picture share the arrangement: `sections` in the cue sheet drop layers for verses, empty them for the pre-drop silence, and bring everything back on the hit. Each section restarts the phrase on its beat, risers land ON the hit, and an `end` button resolves under the end card (motion-choreography §4).
- Rotate SFX: never put the same whoosh on every cut.

## 8. Generic tells (reject in review)

- Every element fades and slides up; every scene enters the same way; a uniform stagger
- Crossfades between worlds; exits that finish before the cut; entries that start from rest
- Idle breathing, float or glow pulses on landed titles or UI; slow creep after landing
- Scale-punch on every beat; the same flash on every snare
- Bounce on UI, opacity or colour; the default `spring()` with no config
- Full off-screen push-slides; seams that ping-pong direction with no cause; Z-sign flips
- 20px blur on text; `Math.random()` anywhere in a render

## 9. Motion review gate

Before you share a render:

1. **Contact sheet at a 9-frame step** across the whole piece (`studio-film.mjs check <Id> --every 9`). Every seam should show a visibly different handoff.
2. **Frames −2/0/+2 around every seam.** No empty frame, no doubled text, and the vector continues across the cut.
3. **Sample each move at 0/25/50/75/100%.** At 50%, an ease-out should be past the midpoint.
4. **Every frame of every camera move** (a 1-frame strip, `select='between(n\,A\,B)'`). Text and pins must stay locked to what they label; sampled sheets hide single-frame glitches.
5. **Story with the words covered:** the beats should still read from motion and framing alone.
6. If it feels busy, remove a third of the motion.
