# Story editor: is it entertaining?

The checks in `film-path.mjs` catch mistakes. The story editor answers a different question: **would a stranger scrolling past stop, keep watching, and want to watch it again?** It reviews the storyboard before anything is made, because a dull plan only becomes a dull film.

## Who does it
A **fresh reviewer that did not write the board**. It reads only the files, never the chat that produced them, so it has no reason to defend a choice.
- **Claude Code:** start an Agent with `model: "opus"`. Give it the paths to `brief.md`, `story.md`, `board.json`, `sound.json` and any `grammar.json` references, and this file. Tell it to write `flow-review.md` beside them.
- **Agents without sub-agents:** finish the board, then start the review as a separate pass from the files alone. Re-read them; don't work from memory of writing them.

## What it reads first
Run `film-path.mjs show <slug>` and read `storyboard.html`. The pace strip shows how many new things reach the viewer each second, where it goes dead, and where the hook and reveal sit. Then read the board shot by shot **as a viewer with no context**, with the sound off and then with it on.

## The rubric (write one section per heading in `flow-review.md`)
Score each of the first six from 1 to 5 and quote the shot ids as evidence.

0. **Clarity.** A stranger can say what this film is about, and who it's from, within the first 5 seconds, and every line reads in one go with no decoding. Clever is not the same as clear: a metaphor the viewer has to work out, or a line they have to read twice, loses them. Score it from the Audience test (`audience.md`) when there is one. Below 4 is a FIX, whatever the other scores. Two clarity tests every time:
   - **Say it out loud.** Read every voice line aloud as a native speaker talking to a friend. A verbless fragment ("Then the care…"), a Q&A heading ("First: who's it for?"), a translated-sounding line, an agency stock phrase ("sweat the details") or insider jargon (coffee "not a farm", design "the mark") is a Clarity fail. Each line must follow from the one before; a list of steps is not a train of thought.
   - **The premise test.** A demo brand made for the film is an ordinary, believable business anyone gets in one second. If a line has to explain the premise or the name, the premise is wrong, not the line.
1. **Hook.** What happens in the first second, and in the first three? Would a thumb mid-scroll stop? A strong hook breaks the pattern of the feed: an image that doesn't belong, a line that raises a question, a sound before a picture, a contradiction. A logo, a slow fade-in or a title card announcing the topic is not a hook.
2. **The question.** What does the viewer want to know that keeps them to the end? Name it in one line. If there's no open question, there's no reason to stay.
3. **Escalation.** Does each beat raise the stakes, the pace or the scale over the last? List any beat that repeats an earlier one in a new costume (the same idea, a different picture). A plateau is where people leave.
4. **Surprises.** Is there a pattern break every 3 to 5 seconds: a change of scale, a turn in the line, a sound that lands, a cut that reverses expectation? Name at least one moment that does something the viewer didn't predict.
5. **Payoff.** Does the reveal answer the question? Does it land on the music's strongest moment? Is it bigger than everything before it?
6. **Replay moment.** Which exact moment would someone rewind or send to a friend? If you can't name one, the score is 1.
7. **Weakest moments.** The three weakest shots, each with a rewrite: what it becomes, and why that is better. Be concrete (a new picture, a new line, a different cut), never "make it more engaging".
8. **Verdict.** `PASS` only when every score, Clarity included, is 4 or 5. Otherwise `FIX`, with what to change first.

## Standards to judge against
- The CEO's reference films and their measured grammar (`grammar.json`, when there is one): shot lengths, how fast it cuts, how long words hold, where the music breaks.
- Nothing new for 4 seconds is dead air, unless the board marks the hold as deliberate and it earns it (a held breath before the reveal).
- The story builds up to the reveal. Showing the payoff early spends it.
- Entertaining is not the same as busy. Contrast is what makes a rhythm: quick cuts feel quick because something was held before them.

## After the review
The director (the agent that wrote the board) reworks the board from the review. It does not argue with it. The story editor reviews again from the files, until the verdict is `PASS`. Only then can the user see the board for approval. The rubric scores go into the board page the user reads.
