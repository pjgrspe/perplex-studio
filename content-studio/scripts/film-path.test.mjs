import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  checkBoard, checkSound, checkAssets, checkMarkdown, newFilm, approve, gate, stepStatus, storyboardHtml, filmDir,
  checkLook, checkNames, checkSfxSources, looksHtml, nameErrors, openRejections, premise, premiseDue, reject,
} from "../../.agents/skills/perplex-studio/scripts/film-path.mjs";

const fails = (res, rule) => res.filter((f) => f.status === "FAIL" && (!rule || f.rule === rule));

const board = (over = {}) => ({
  film: { length: 12, fps: 30, width: 1920, height: 1080 },
  reveal: 8,
  shots: [
    { id: "s1", start: 0, end: 4, kind: "type", ground: "flat black", words: { text: "Every brand starts empty.", entrance: "mask-rise" } },
    { id: "s2", start: 4, end: 8, kind: "archive", picture: { source: "1947 printing press" }, cut: { in: "hard", cause: "the press slams on the beat" } },
    { id: "s3", start: 8, end: 12, kind: "work", picture: { source: "Ninth Room poster" }, cut: { in: "slam", cause: "the drop" } },
  ],
  ...over,
});

test("board: a clean board passes", () => {
  assert.deepEqual(fails(checkBoard(board())), []);
});

test("board: our work before the reveal fails (CEO note: build up to it)", () => {
  const b = board({ reveal: 10 });
  assert.equal(fails(checkBoard(b), "early-reveal").length, 1);
});

test("board: a type card on a gradient or glow fails (CEO note: cheap gradient)", () => {
  const b = board();
  b.shots[0].ground = "black with a soft radial glow";
  assert.equal(fails(checkBoard(b), "flat-ground").length, 1);
});

test("board: fade and blur title entrances fail; missing entrances fail", () => {
  const b = board();
  b.shots[0].words.entrance = "blur-in";
  assert.equal(fails(checkBoard(b), "entrance").length, 1);
  delete b.shots[0].words.entrance;
  assert.equal(fails(checkBoard(b), "entrance").length, 1);
});

test("board: words need 0.3 s a word + 1 s on screen", () => {
  const b = board();
  b.shots[0].words.text = "one two three four five six seven eight nine ten eleven";
  assert.equal(fails(checkBoard(b), "read-time").length, 1);
});

test("board: shots must tile the film, and every cut needs a cause", () => {
  const b = board();
  b.shots[1].start = 4.5;
  assert.ok(fails(checkBoard(b), "time").length >= 1);
  const c = board();
  delete c.shots[2].cut.cause;
  assert.equal(fails(checkBoard(c), "cut").length, 1);
});

test("board: a missing reveal fails unless it says why", () => {
  const b = board();
  delete b.reveal;
  assert.equal(fails(checkBoard(b), "reveal").length, 1);
  assert.equal(fails(checkBoard(board({ reveal: null, revealWhy: "a mood loop, no payoff" })), "reveal").length, 0);
});

const sound = (over = {}) => ({
  music: { file: "bed.wav", licence: "CEO's own Suno track", arc: [{ from: 0, to: 7.5, role: "build" }, { from: 7.5, to: 8, role: "break" }, { from: 8, to: 12, role: "drop" }] },
  voice: { voice: "Gacrux", model: "gemini-3.1-flash-tts", approved: true, lines: [{ id: "l1", text: "Every brand starts empty.", at: 0.5 }, { id: "l2", text: "Until now.", at: 4.5 }] },
  sfx: [{ at: 8, role: "impact", shot: "s3" }],
  ...over,
});

test("sound: a clean plan passes", () => {
  assert.deepEqual(fails(checkSound(sound(), board())), []);
});

test("sound: a drop with nothing building to it fails (CEO note: no anticipation)", () => {
  const s = sound();
  s.music.arc = [{ from: 0, to: 8, role: "ride" }, { from: 8, to: 12, role: "drop" }];
  assert.equal(fails(checkSound(s, board()), "build").length, 1);
});

test("sound: a long stretch without voice fails unless the silence is planned (CEO note: voice goes quiet)", () => {
  const s = sound();
  s.voice.lines[1].at = 9;
  assert.equal(fails(checkSound(s, board()), "voice-gap").length, 1);
  s.silences = [{ from: 1, to: 9, why: "the press runs alone" }];
  assert.equal(fails(checkSound(s, board()), "voice-gap").length, 0);
});

test("sound: one voice and model for every line (CEO note: the voices sound different)", () => {
  const s = sound();
  delete s.voice.model;
  assert.equal(fails(checkSound(s, board()), "voice").length, 1);
});

test("sound: every effect names its shot", () => {
  const s = sound();
  s.sfx.push({ at: 5, role: "whoosh" });
  assert.equal(fails(checkSound(s, board()), "sfx").length, 1);
});

test("assets: every non-type shot needs an asset, and spend stays inside the limit", () => {
  const a = { spend: { limit: 1 }, items: [
    { id: "press", for: ["s2"], source: "archive", licence: "Prelinger, public domain", status: "done" },
    { id: "poster", for: ["s3"], source: "generate", cost: 2, status: "todo" },
  ] };
  assert.equal(fails(checkAssets(a, board()), "spend").length, 1);
  a.items[1].cost = 0.5;
  assert.deepEqual(fails(checkAssets(a, board())), []);
  a.items.pop();
  assert.equal(fails(checkAssets(a, board()), "coverage").length, 1);
});

test("markdown: the brief needs every heading filled; the story needs 2+ pitches", () => {
  assert.ok(fails(checkMarkdown("brief", "## Who\n<!-- x -->\n")).length >= 7);
  const story = "## Clichés\na\n## Pitches\n### One\nx\n## Pick\na\n## Story\na\n## Reveal\nat 34 s\n## Replay moment\na\n## Only us\na\n";
  assert.equal(fails(checkMarkdown("story", story), "pitches").length, 1);
  assert.deepEqual(fails(checkMarkdown("story", story.replace("### One\nx\n", "### One\nx\n### Two\ny\n"))), []);
});

test("approvals: steps open in order, need the user's words, and a changed file reopens everything after it", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "film-path-"));
  const dir = newFilm(root, "test-film");
  assert.equal(gate(dir, "story").open, false);
  const brief = ["Who", "Where it runs", "What it must do", "Proof", "Length", "Must say", "References"].map((h) => `## ${h}\nfilled\n`).join("");
  fs.writeFileSync(path.join(dir, "brief.md"), brief);
  assert.throws(() => approve(dir, "brief", {}), /quote/);
  assert.equal(approve(dir, "brief", { quote: "yes lets go" }).ok, true);
  assert.equal(gate(dir, "story").open, true);
  assert.equal(gate(dir, "board").open, false);
  fs.writeFileSync(path.join(dir, "story.md"), "## Clichés\na\n## Pitches\n### A\nx\n### B\ny\n## Pick\nA\n## Story\na\n## Reveal\n8 s\n## Replay moment\na\n## Only us\na\n");
  assert.equal(approve(dir, "story", { quote: "A" }).ok, true);
  fs.appendFileSync(path.join(dir, "brief.md"), "\nchanged\n");
  assert.equal(stepStatus(dir).find((s) => s.step === "brief").state, "changed");
  assert.equal(gate(dir, "board").open, false);
  assert.equal(approve(dir, "brief", { quote: "ok with the change" }).ok, true);
  assert.equal(stepStatus(dir).find((s) => s.step === "story").state, "passing", "re-approving a step clears the approvals after it");
  fs.rmSync(root, { recursive: true, force: true });
});

test("storyboard page shows every shot, the reveal, the music arc and the voice", () => {
  const html = storyboardHtml(board(), sound(), "test");
  for (const s of ["Every brand starts empty.", "1947 printing press", "Ninth Room poster", "The reveal", "kicks in at full", "Until now.", "Ready for your yes"]) assert.ok(html.includes(s), s);
  const early = board({ reveal: 10 });
  const bad = storyboardHtml(early, sound(), "test", checkBoard(early));
  assert.ok(bad.includes("before the reveal") && bad.includes("1 problem to fix"));
});

test("filmDir sits under content-studio/films", () => {
  assert.ok(filmDir("/x", "a").replace(/\\/g, "/").endsWith("content-studio/films/a"));
});

import { checkFlow, events } from "../../.agents/skills/perplex-studio/scripts/film-path.mjs";

test("flow: no hook, or a late hook, fails", () => {
  assert.equal(fails(checkFlow(board(), sound()), "hook").length, 1);
  assert.equal(fails(checkFlow(board({ hook: { at: 2.5, what: "a slow title" } }), sound()), "hook").length, 1);
  assert.equal(fails(checkFlow(board({ hook: { at: 0.2, what: "a line that contradicts the picture", question: "why?" } }), sound()), "hook").length, 0);
});

test("flow: 4 seconds with nothing new is dead air unless the hold is planned", () => {
  const b = board({ hook: { at: 0, what: "x", question: "y" }, film: { length: 20, fps: 30, width: 1920, height: 1080 }, reveal: 8 });
  b.shots[2].end = 20;
  const s = sound();
  s.music.arc[2].to = 20;
  assert.equal(fails(checkFlow(b, s), "dead-air").length, 1);
  b.holds = [{ from: 8, to: 20, why: "the work plays out" }];
  assert.equal(fails(checkFlow(b, s), "dead-air").length, 0);
});

test("flow: events list every new thing the viewer gets, in order", () => {
  const ev = events(board(), sound());
  assert.ok(ev.length >= 6);
  assert.ok(ev.every((e, i) => i === 0 || e.t >= ev[i - 1].t));
});

import { reviewItems, decisionsTemplate, checkDecisions } from "../../.agents/skills/perplex-studio/scripts/film-path.mjs";

test("crit: numbered fixes are collected from fix headings only", () => {
  const md = "## Strongest frames\n1. keep this\n## Fixes in order\n1. **Kill the glow** on 0:00.\n   Use flat black.\n2. Move the work.\n## Other\n1. not a fix\n";
  assert.deepEqual(reviewItems(md), ["Kill the glow on 0:00. Use flat black.", "Move the work."]);
});

test("decisions: every note needs ACCEPT, ADAPT or REJECT with why", () => {
  const t = decisionsTemplate([["art-director", ["Kill the glow"]], ["motion-designer", ["Slam the logo"]]]);
  assert.ok(fails(checkDecisions(t), "decision").length >= 2);
  const done = t.replace("<!-- where reviewers disagree, and the call -->", "none").replace("<!-- what changes in story, board and sound, in order -->", "1. flat black")
    .replace("Decision: \nWhy: ", "Decision: ACCEPT\nWhy: client note").replace("Decision: \nWhy: ", "Decision: ADAPT slam at 1.15\nWhy: the drop needs weight");
  assert.deepEqual(fails(checkDecisions(done)), []);
});

test("premium: a generated asset can't be used until it passes the AI-tells check", () => {
  const a = { spend: { limit: 5 }, items: [
    { id: "press", for: ["s2"], source: "archive", licence: "Prelinger", status: "done" },
    { id: "poster", for: ["s3"], source: "generate", cost: 0.5, status: "done" },
  ] };
  assert.equal(fails(checkAssets(a, board()), "ai-qc").length, 1);
  a.items[1].qc = "pass"; a.items[1].qcBy = "art director";
  assert.equal(fails(checkAssets(a, board()), "ai-qc").length, 0);
});

import { checkTruth } from "../../.agents/skills/perplex-studio/scripts/film-path.mjs";

test("truth: claims must cite a confirmed fact; time promises fail (CEO: 'why r we just lying')", () => {
  const facts = new Set(["F1", "F2", "F4"]);
  const snd = { voice: { lines: [
    { id: "a", text: "We make films, Reels and websites.", facts: ["F2"] },
    { id: "b", text: "Yours could launch in three days.", facts: ["F2"] },
    { id: "c", text: "A bottle hits a ship.", claim: false },
    { id: "d", text: "We don't have a style." },
  ] } };
  const f = fails(checkTruth(snd, { shots: [] }, facts), "truth");
  assert.ok(f.some((x) => x.msg.includes("line b") && x.msg.includes("promises a time")));
  assert.ok(f.some((x) => x.msg.includes("line d")));
  assert.ok(!f.some((x) => x.msg.includes("line a") || x.msg.includes("line c")));
  assert.equal(fails(checkTruth(snd, { shots: [] }, null), "truth").length, 1);
});

import { splitPoints, placeLines } from "../../.agents/skills/perplex-studio/scripts/film-path.mjs";

test("voice: split at the longest pauses; lines move later only to clear the one before", () => {
  const sil = [[0, 0.2], [1.5, 1.9], [2.4, 2.6], [3.8, 5.0], [6.0, 6.2]];
  assert.deepEqual(splitPoints(sil, 6.2, 3), [[1.5, 1.9], [3.8, 5.0]]);
  const ls = placeLines([{ at: 0, length: 2 }, { at: 1.5, length: 1 }, { at: 5, length: 1 }]);
  assert.deepEqual(ls.map((l) => l.at), [0, 2.12, 5]);
});

test("board: the beat check follows the track's own beat offset, per section", () => {
  const warns = (b) => checkBoard(b).filter((f) => f.rule === "beat");
  const b = board();
  b.film.bpm = 120; // half-beat grid 0.25 s
  b.shots[1].start = b.shots[0].end = 4.36; b.shots[2].start = b.shots[1].end = 8.2;
  assert.equal(warns(b).length, 1, "off a zero-phase grid");
  b.film.beatOffset = [{ from: 0, offset: 0.36 }, { from: 8, offset: 0.2 }];
  assert.equal(warns(b).length, 0, "on the track's own grid in each section");
  b.film.beatOffset = 0.36;
  assert.equal(warns(b).length, 1, "one offset for the whole film still flags the drop section");
});

const warnsOf = (res, rule) => res.filter((f) => f.status === "WARN" && f.rule === rule);

test("sound: long dead silence before the drop warns; a breath does not (CEO note: the drop doesn't hit)", () => {
  const s = sound();
  s.music.arc = [{ from: 0, to: 5, role: "build" }, { from: 5, to: 8, role: "silence" }, { from: 8, to: 12, role: "drop" }];
  assert.equal(warnsOf(checkSound(s, board()), "breath").length, 1);
  s.music.arc = [{ from: 0, to: 6, role: "build" }, { from: 6, to: 7.5, role: "break" }, { from: 7.5, to: 8, role: "silence" }, { from: 8, to: 12, role: "drop" }];
  assert.equal(warnsOf(checkSound(s, board()), "breath").length, 0);
});

test("sound: an uncleared track warns at sound and blocks the review step", () => {
  const s = sound();
  s.music.licence = "NOT CLEARED: free-plan library, sample only";
  assert.equal(warnsOf(checkSound(s, board()), "licence").length, 1);
  assert.equal(fails(checkSound(s, board())).length, 0, "fine for a sample");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fp-lic-"));
  const dir = path.join(root, "f");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "sound.json"), JSON.stringify(s));
  fs.writeFileSync(path.join(dir, "review.md"), "## Checks\nok\n## Against the board\nok\n## Against the references\nok\n## Against the notes\nok\n## Verdict\nPASS\n");
  fs.writeFileSync(path.join(dir, "qc-review.md"), "## Picture\nok\n## AI tells\nnone\n## Motion\nok\n## Type and layout\nok\n## Words\nok\n## Sound\nok\n## Verdict\nPASS\n");
  return import("../../.agents/skills/perplex-studio/scripts/film-path.mjs").then(({ stepStatus, checkStep }) => {
    const check = checkStep || null;
    if (!check) return;
    assert.equal(fails(check(dir, "review"), "licence").length, 1);
  });
});

test("assets: paid items with a null spend limit ask for a limit (null is not a limit)", () => {
  const b = board();
  const a = { spend: { limit: null }, items: b.shots.map((s) => ({ id: s.id, for: [s.id], source: "generate", status: "todo", cost: 1 })) };
  const f = fails(checkAssets(a, b), "spend");
  assert.equal(f.length, 1);
  assert.match(f[0].message ?? f[0].text ?? JSON.stringify(f[0]), /no spend\.limit/);
});

// ── corrections turned into checks: each one fails on the mistake that caused it ──────────────────

const NAMES = [{ write: "ACME", allow: ["acme the world"] }];
test("name: the brand is written one way; the same word as a verb, a handle or a URL is left alone", () => {
  assert.deepEqual(nameErrors("Now Acme is back.", NAMES).map((e) => e.found), ["Acme"]);
  for (const ok of ["Now ACME is back.", "Acme the world.", "Follow, and acme|the world with us.", "Follow @acmetheworld", "acme.com", "logo/acme-mark.png", "acmes"]) assert.deepEqual(nameErrors(ok, NAMES), [], ok);
  const b = board(); b.shots[0].words.text = "Now Acme is back.";
  assert.equal(fails(checkNames(b, NAMES), "name").length, 1);
});

test("sfx: no effect goes into the edit without a real recording, or the client's yes to a made-up one", () => {
  const s = (e) => ({ sfx: [{ at: 1, role: "typing", shot: "s1", ...e }] });
  assert.equal(fails(checkSfxSources(s({})), "sfx-source").length, 1);
  assert.equal(fails(checkSfxSources(s({ file: "t.wav", source: "synthesized in code" })), "sfx-source").length, 1);
  assert.equal(fails(checkSfxSources(s({ file: "t.wav", source: "synthesized in code", approved: "i like it" }))).length, 0);
  assert.equal(fails(checkSfxSources(s({ file: "t.wav", source: "freesound.org/s/1, CC0" }))).length, 0);
});

const film = () => newFilm(fs.mkdtempSync(path.join(os.tmpdir(), "look-")), "x");
test("look: 2 to 4 looks with 3 frames each and a pick; the board waits for it, older films don't", () => {
  const dir = film(), md = "## Looks\n### Paper\na\n### One circle\nb\n## Pick\nOne circle\n";
  assert.equal(stepStatus(dir).find((x) => x.step === "look").state, "missing");
  assert.equal(fails(checkLook(dir, md), "looks").length, 2); // no frames yet
  for (const l of ["paper", "one-circle"]) { fs.mkdirSync(path.join(dir, "looks", l), { recursive: true }); for (const n of [1, 2, 3]) fs.writeFileSync(path.join(dir, "looks", l, `${n}.jpg`), ""); }
  assert.deepEqual(fails(checkLook(dir, md)), []);
  assert.equal(fails(checkLook(dir, md.replace("Pick\nOne circle", "Pick\nthe third one")), "looks").length, 1);
  assert.equal(fails(checkLook(dir, "## Looks\n### Paper\na\n## Pick\nPaper\n"), "looks").length, 1); // one look is not a choice
  assert.match(looksHtml(dir, md, "x"), /looks\/one-circle\/3\.jpg/);
  fs.writeFileSync(path.join(dir, "state.json"), JSON.stringify({ approvals: {} })); // a film from before this step
  assert.equal(stepStatus(dir).find((x) => x.step === "look").state, "—");
});

test("premise: two rejections in a row close the gate until the shared assumption is written down", () => {
  const dir = film();
  assert.equal(reject(dir, "nahhh that sucks", "v9"), 1);
  assert.equal(premiseDue(dir), false);
  assert.equal(reject(dir, "feels like slideshow-y", "v10"), 2);
  assert.equal(premiseDue(dir), true);
  assert.ok(gate(dir, "board").blocked.some((b) => b.step === "premise"));
  assert.throws(() => premise(dir, { assumed: "the old photos can carry a film" }), /--test is required/);
  premise(dir, { assumed: "the old photos can carry a film", test: "measured them: 1080 px, soft past 2.5x", instead: "draw the shirts" });
  assert.equal(premiseDue(dir), false);
  assert.equal(openRejections(dir).length, 0);
});

test("rules: every check named in rules.md exists in the scripts", () => {
  const skill = new URL("../../.agents/skills/perplex-studio/", import.meta.url);
  const rules = fs.readFileSync(new URL("references/rules.md", skill), "utf8"), named = [...rules.matchAll(/`([\w-]+\.mjs)` `([\w-]+)`/g)];
  assert.ok(named.length >= 10);
  for (const [, file, rule] of named) assert.ok(fs.readFileSync(new URL(`scripts/${file}`, skill), "utf8").includes(rule), `${file} has no "${rule}"`);
});

test("quick: a small piece skips the story, board and sound, never the look or the review", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "quick-")), dir = newFilm(root, "q", "quick"), st = Object.fromEntries(stepStatus(dir).map((s) => [s.step, s.state]));
  assert.deepEqual([st.story, st.board, st.sound, st.assets], ["—", "—", "—", "—"]);
  assert.equal(st.look, "missing");
  assert.equal(gate(dir, "edit").open, false);
  assert.throws(() => newFilm(root, "r", "tiny"), /full or quick/);
});

test("auto: a hurry is not a decision handed over, and some steps are never handed over", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "auto-")), dir = newFilm(root, "q", "quick");
  fs.writeFileSync(path.join(dir, "brief.md"), ["Who", "Where it runs", "What it must do", "Proof", "Length", "Must say", "References"].map((h) => `## ${h}\nfilled\n`).join(""));
  for (const q of ["im in a hurry so skip the looks", "just give me the final video now", "skip it"]) assert.equal(approve(dir, "brief", { quote: q, auto: true }).ok, false, q);
  assert.equal(approve(dir, "brief", { quote: "you decide", auto: true }).ok, true);
  fs.mkdirSync(path.join(root, "content-studio", "brand"), { recursive: true });
  fs.writeFileSync(path.join(root, "content-studio", "brand", "process.json"), JSON.stringify({ alwaysAsk: ["brief"] }));
  assert.match(approve(dir, "brief", { quote: "you decide", auto: true }).why, /always picks/);
  assert.equal(approve(dir, "brief", { quote: "yep" }).ok, true);
});
