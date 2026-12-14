# The film path (`film-path.mjs`)

For a film that matters (a brand film, a launch, anything over about 20 s with a voice). Each step writes one file. The next step doesn't start until the checks pass and the client has said yes. For a quick Reel or poster, use [film-kit](./film-kit.md) alone.

```bash
node "$SKILL/scripts/film-path.mjs" new <slug>              # from the project root
node "$SKILL/scripts/film-path.mjs" check <slug> <step>     # brief, story, look, board, sound, assets, review
node "$SKILL/scripts/film-path.mjs" approve <slug> <step> --quote "<their exact words>"
node "$SKILL/scripts/film-path.mjs" animatic <slug>         # the plan, playing in time with voice and music
```

| Step | File | Settle it here, because later is expensive |
|---|---|---|
| Brief | `brief.md` | Who it's for, the one job, the proof |
| Story | `story.md` | The idea in one line, every spoken line read aloud, the reveal, the replay moment |
| Look | `look.md` | 2 to 4 looks as three rough frames each; the client picks one |
| Board | `board.json` | Every shot, its words, its cut and the cause of the cut |
| Sound | `sound.json` | Track, beat grid, voice, each line's time, each effect |
| Assets | `assets.json` | What exists, what to make, cost against the agreed limit |
| Edit | the film | Built only from the approved files |
| Review | `review.md` | Checks, then eyes that never saw it being made |

Roles and standards: [studio-team](./studio-team.md), [story-editor](./story-editor.md), [creative-director](./creative-director.md), [premium-bar](./premium-bar.md).

## The order that worked
1. **Words first.** Agree the script as plain sentences. If the film needs a demo brand, design the brand first and let the script follow it.
2. **Pick the look from rough frames.** Make 2 to 4 looks that differ in kind, not in colour. Give each three frames with the real words and pictures: the opening, the turn, the end. Put them in `looks/<name>/`, run `looks`, and open the page: keys 1 to 4 switch between them. Spend an hour here, not a day. **No critic reviews a look the client hasn't picked.**
3. **Animatic with a real voice and music.** Say clearly that it's rough. The client judges story and timing here, not finish.
4. **Finish one section completely** (the one the film lives or dies on) and show it. It sets the standard, and the client's notes on it apply to everything else.
5. **Bring every other section up to it,** one at a time, showing each.
6. **Lock the picture, then do the final voice and music.** Record the whole script in one voice and one take. Nudge picture timing to the voice, never the other way round.

## Working with the client's notes
- Short notes carry the most. "Ass", "messy", "janky", "pasted on" name a real fault: find the cause in the frame, say it in one line, fix it, show it. Don't defend, and don't offer five options.
- Log every version they turn down: `reject <slug> --quote "<their words>"`. After two in a row nothing renders, drafts included, until `premise` says what every version took for granted, how you checked it, and what changes. If each version of a film relied on the same old photos, the photos are the problem.
- A correction they've made before becomes a check, not another note: [rules](./rules.md).
- When a fix fails twice, change the method, not the settings (a tracked print that still looked pasted on became a new first frame; AI footage that never felt right became animation).
- "I like it, but…" means keep the idea and redo the execution. Leave every approved part untouched.
- When they say how they'd like it made ("animation instead of AI"), take it: it's usually better and cheaper.
- Open each version on their screen and give the time of each change.
- Record a yes in their words. "Its ok" on one scene approves that scene only.

## Beat grid
Cut to the chosen track's own beats: `film.beatOffset` in `board.json` is a number, or `[{"from": 0, "offset": 0.36}, {"from": 34.286, "offset": 0.286}]` when the track is edited. Before the drop: muffle the music, leave at most 0.6 s of silence, then a hard picture change on the same frame as the beat.

## Before publishing
A licensed track (an audition track is never published), a voice the client picked by ear, every claim in `facts.md`, every sound credited, and the client's yes to the finished film, separate from their yes to the picture.
