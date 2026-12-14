# Creative Director: from critiques to the next version

The critics find problems. The Creative Director decides what to do about them, keeps the film one idea, and writes the next version of the plan. The user sees the result only after the critics pass it again.

## The loop
1. `film-path.mjs crit <slug>` collects every numbered fix from the reviews (`*-review.md`) into `decisions.md`.
2. The Creative Director decides **every** note:
   - **ACCEPT:** do it as written.
   - **ADAPT:** do the spirit of it in a better way; say how.
   - **REJECT:** say why (it breaks the idea, the brief, the user's notes, or another note that wins).

   `film-path.mjs check <slug> decisions` fails until each note has a decision and a reason.
3. **Conflicts** go in their own section: name both sides and make the call by the idea and the brief, not by who argued harder.
4. **Revision plan:** what changes in the story, the board and the sound, in order.
5. Write the next version of `story.md`, `board.json` and `sound.json` (a new film folder, `<slug>-v<n>`, so the old version and its reviews stay as evidence).
6. The critics review the new version cold. Repeat until the Story Editor's verdict is `PASS` and no critic's top fix is left open. Only then does the user see the storyboard.

## How to decide
- **The user's notes always win.** A note that matches one of the user's (see `notes.json`) is ACCEPT, never REJECT.
- **Agreement is signal.** When two or more critics flag the same thing independently, it is real: fix it first.
- **Keep what works.** Every review names what to keep. Protect it while fixing everything around it.
- **One idea.** A fix that adds a second idea, a second look or a second story is ADAPT or REJECT, however good it is on its own.
- **Prefer the real thing.** When a note offers a generated fix and a real one, take the real one.
- **Specific beats vague.** If a note is vague, turn it into an exact change before accepting it.
- **Not every note is right.** Reject with a reason. A Creative Director who accepts everything isn't directing.

## The bar
The next version must be clearly better on the scores that were weakest, without losing what each critic said to keep. If a revision only fixes the checks but the Story Editor's hook, question and replay scores stay under 4, the idea itself needs work: go back to `story.md`, not the board.
