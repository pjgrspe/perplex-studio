# Rules and what enforces them

A written rule gets skipped; a check doesn't. When the client corrects something:
1. Fix it.
2. Find its row here, or add one.
3. If it's a repeat and the row says "eye", turn it into a check in the same change, at the strongest level that works: the tool refuses, then a FAIL, then a WARN. Prove the check fails on the real mistake.

| The correction | Enforced by |
|---|---|
| No finished render before the plan is approved | `drawn-film.mjs` `renderGate` (refuses) |
| Pick the look from 2 to 4 before boarding or paying for critics | `film-path.mjs` `looks` (closes the board step) |
| "Skip it, I'm in a hurry" isn't "you decide" | `film-path.mjs` `HANDS_OVER`, `film-path.mjs` `alwaysAsk` (refuses) |
| Two versions turned down: question what they share, not the settings | `film-path.mjs` `premiseDue` (refuses every render, drafts too) |
| The brand's name is written one way | `drawn-film.mjs` `pageNames` (refuses), `film-path.mjs` `nameErrors` (FAIL) |
| Sound effects are real recordings, not made in code | `film-path.mjs` `sfx-source` (FAIL at assets) |
| Every claim comes from a confirmed fact; no promised days | `film-path.mjs` `truth` (FAIL) |
| Our own work isn't shown before the reveal | `film-path.mjs` `early-reveal` (FAIL) |
| No fade or blur titles; no words on a glow or gradient | `film-path.mjs` `entrance`, `film-path.mjs` `flat-ground` (FAIL) |
| Words stay up long enough to read | `film-path.mjs` `read-time` (FAIL) |
| Every cut has a cause | `film-path.mjs` `cut` (FAIL) |
| The voice doesn't vanish; one voice for the whole film | `film-path.mjs` `voice-gap`, `film-path.mjs` `voice` (FAIL) |
| The music builds to its drop | `film-path.mjs` `build` (FAIL) |
| No frozen, black or silent stretches in the render | `film-qa.mjs` `hold`, `film-qa.mjs` `blank`, `film-qa.mjs` `dropout` (FAIL) |
| Music is cleared before anything is published | `film-path.mjs` `licence` (FAIL at review) |
| The picture shows what the word says ("Logos" shows a logo) | eye: read each spoken noun against its frame on the sheet |
| Photos stay sharp: nothing shown far above its own pixels | eye: compare each photo's scale with its size |
| Never belittle the client's own past or work | eye: read the script as the client's proudest customer |
| Every piece is a new idea, not the last one remixed | eye: no pitch names anything from the previous film |
| On-screen typing runs at thumb speed | eye: median gap 0.11 s or more |

Rows marked "eye" are the to-do list. Delete a row once its mistake can't happen any more.
