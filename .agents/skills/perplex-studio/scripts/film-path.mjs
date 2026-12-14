#!/usr/bin/env node
/**
 * PERPLEX Studio: the film path. One film goes through fixed steps; each step writes one file, and the next step
 * will not start until the one before it passes its checks and the user has approved it.
 *
 *   brief  → brief.md      who it's for, where it runs, what it must do, the proof, length, references
 *   story  → story.md      clichés killed, 2–3 pitches, the pick, the story, the reveal, the replay moment
 *   look   → look.md       2 to 4 looks, 3 rough frames each in looks/<name>/, and the user's pick
 *   board  → board.json    every shot: time, picture, words, spoken line, sound, the cut and its cause
 *   sound  → sound.json    the music arc, the voice and every line, silences, every sound effect
 *   assets → assets.json   what exists, what to make or capture, cost against the agreed limit
 *   edit                   the film, built only from board.json + sound.json + assets.json
 *   review → review.md     checks + a fresh-eyes review; only then is the film shown
 *
 *   film-path.mjs new <slug> [--size quick]        start a film in content-studio/films/<slug>/. quick: a post, or a Reel
 *                                                   under 20 s with no voice (brief, look, edit, review)
 *   film-path.mjs status <slug>                     each step: missing, written, passing, approved, changed
 *   film-path.mjs check <slug> <step>               the step's checks (exit 1 on any FAIL)
 *   film-path.mjs approve <slug> <step> --quote "<the user's words>"   record the user's yes (checks must pass)
 *   film-path.mjs approve <slug> <step> --auto --quote "<where they said no questions>"   when the user said "you decide"
 *   film-path.mjs gate <slug> <step>                exit 0 only if every earlier step is approved and unchanged
 *   film-path.mjs looks <slug>                      write looks.html: every look's frames behind one switcher (keys 1 to 4)
 *   film-path.mjs reject <slug> --quote "<words>" [--version v3]   note a version the user turned down
 *   film-path.mjs premise <slug> --assumed "…" --test "…" --instead "…"
 *                                                   after 2 rejections: what every version took for granted, how you
 *                                                   checked it, what changes. No render, drafts included, until then
 *   film-path.mjs show <slug>                       write storyboard.html (the board as a page to approve)
 *   film-path.mjs animatic <slug>                   write animatic.html: the board played in time with the voice and music,
 *                                                   real footage where it exists, style frames (picture.preview) where not
 *   film-path.mjs voice <slug> --takes a.wav,b.wav  split recorded takes into one file per line (at the longest pauses), tighten
 *                                                   pauses inside lines, set each line's real length, and move a line later
 *                                                   only where it would overlap the one before
 *   film-path.mjs crit <slug>                       collect every reviewer's fixes into decisions.md for the Creative Director
 *   film-path.mjs check <slug> decisions            every note decided (ACCEPT, ADAPT or REJECT) with why
 *
 * An approval is tied to the file's contents: change an approved file and every later step needs approving again.
 * Exit codes: 0 ok · 1 checks failed or gate closed · 2 bad arguments or missing files.
 */
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const STEPS = ["brief", "story", "look", "board", "sound", "assets", "edit", "review"];
/** Small pieces (a post, or a Reel under 20 s with no voice) skip the script, board and sound files, never the look or the review. */
export const QUICK = ["brief", "look", "edit", "review"];
export const FILES = { brief: "brief.md", story: "story.md", look: "look.md", board: "board.json", sound: "sound.json", assets: "assets.json", review: "review.md" };
export const KINDS = ["archive", "ai", "work", "ui", "type", "3d", "live", "photo"];
export const ARC_ROLES = ["intro", "build", "break", "drop", "ride", "outro", "silence"];
export const ASSET_SOURCES = ["have", "archive", "generate", "capture", "shoot", "make"];
export const ASSET_STATUS = ["todo", "doing", "done", "blocked"];
/** Title entrances that read as generated; a title needs a designed entrance (CEO note "text-anim"). */
export const BANNED_ENTRANCES = ["fade", "fade-in", "blur", "blur-in", "fade-up", "slide-up", "opacity"];
const WPS = 2.5; // narration words per second, for estimating a line's length
const MAX_VOICE_GAP = 3.5; // seconds without voice in a narrated film, outside a planned silence (CEO note "voice-gaps")

export const HEADINGS = {
  brief: ["Who", "Where it runs", "What it must do", "Proof", "Length", "Must say", "References"],
  story: ["Clichés", "Pitches", "Pick", "Story", "Reveal", "Replay moment", "Only us"],
  look: ["Looks", "Pick"],
  review: ["Checks", "Against the board", "Against the references", "Against the notes", "Verdict"],
  qc: ["Picture", "AI tells", "Motion", "Type and layout", "Words", "Sound", "Verdict"],
  flow: ["Clarity", "Hook", "The question", "Escalation", "Surprises", "Payoff", "Replay moment", "Weakest moments", "Verdict"],
};

class UsageError extends Error {}
const r2 = (x) => Math.round(x * 100) / 100;
const words = (t) => String(t || "").trim().split(/\s+/).filter(Boolean).length;
const finding = (status, rule, msg) => ({ status, rule, msg });
const mmss = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;

/** Markdown sections: heading → body text. */
export function sections(md) {
  const out = {};
  let cur = null;
  for (const line of String(md).split(/\r?\n/)) {
    const m = /^##\s+(.+?)\s*$/.exec(line);
    if (m) { cur = m[1]; out[cur] = ""; continue; }
    if (cur) out[cur] += line + "\n";
  }
  return out;
}

export function checkMarkdown(step, md) {
  const s = sections(md);
  const res = [];
  for (const h of HEADINGS[step]) {
    const body = s[h];
    if (body == null) res.push(finding("FAIL", "heading", `"## ${h}" is missing`));
    else if (!body.replace(/<!--[\s\S]*?-->/g, "").trim()) res.push(finding("FAIL", "heading", `"## ${h}" is empty`));
  }
  if (step === "story" && s.Pitches) {
    const n = (s.Pitches.match(/^###\s+/gm) || []).length;
    if (n < 2) res.push(finding("FAIL", "pitches", `${n} pitch under "## Pitches": write 2 or 3 as "### " headings, from different concept engines`));
  }
  if (step === "story" && s.Reveal && !/\d/.test(s.Reveal)) res.push(finding("WARN", "reveal", `"## Reveal" names no time: say when the payoff lands (seconds or bar)`));
  if ((step === "review" || step === "flow" || step === "qc") && s.Verdict && !/\b(PASS|FIX)\b/.test(s.Verdict)) res.push(finding("FAIL", "verdict", `"## Verdict" must say PASS or FIX`));
  return res;
}

/** The storyboard. The contract every worker builds from. */
export function checkBoard(board) {
  const res = [];
  const f = board?.film || {};
  const L = Number(f.length), fps = Number(f.fps) || 30, frame = 1 / fps;
  if (!(L > 0)) res.push(finding("FAIL", "film", "film.length (seconds) is missing"));
  if (!(f.width > 0 && f.height > 0)) res.push(finding("FAIL", "film", "film.width and film.height are missing"));
  if (board?.reveal === undefined) res.push(finding("FAIL", "reveal", `"reveal" is missing: the second the payoff lands, or null with "revealWhy"`));
  else if (board.reveal === null && !board.revealWhy) res.push(finding("FAIL", "reveal", `reveal is null: say why in "revealWhy"`));
  const shots = Array.isArray(board?.shots) ? board.shots : [];
  if (!shots.length) { res.push(finding("FAIL", "shots", "no shots")); return res; }
  const ids = new Set();
  let prevEnd = 0;
  shots.forEach((s, i) => {
    const at = `shot ${s.id ?? i + 1}`;
    if (!s.id) res.push(finding("FAIL", "shot", `shot ${i + 1} has no id`));
    else if (ids.has(s.id)) res.push(finding("FAIL", "shot", `${at}: id used twice`));
    ids.add(s.id);
    if (!(s.end > s.start)) res.push(finding("FAIL", "time", `${at}: end must be after start`));
    if (Math.abs(s.start - prevEnd) > frame) res.push(finding("FAIL", "time", `${at} starts at ${s.start} s but the shot before ends at ${r2(prevEnd)} s: shots must tile the film with no gaps or overlaps`));
    prevEnd = s.end;
    if (!KINDS.includes(s.kind)) res.push(finding("FAIL", "kind", `${at}: kind "${s.kind}" is not one of ${KINDS.join(", ")}`));
    if (!s.picture?.source && s.kind !== "type") res.push(finding("FAIL", "picture", `${at}: picture.source is missing (what is on screen and where it comes from)`));
    if (i > 0) {
      if (!s.cut?.in) res.push(finding("FAIL", "cut", `${at}: cut.in is missing (how it arrives)`));
      if (!s.cut?.cause) res.push(finding("FAIL", "cut", `${at}: cut.cause is missing (what on screen or in the sound causes the cut)`));
    }
    const tags = s.tags || [];
    if (typeof board.reveal === "number" && (tags.includes("work") || s.kind === "work") && s.start < board.reveal - frame)
      res.push(finding("FAIL", "early-reveal", `${at}: our work shows at ${mmss(s.start)}, before the reveal at ${mmss(board.reveal)}. Hold it back until the reveal`));
    if (s.kind === "type" && /gradient|glow|vignette|light/i.test(String(s.ground || "")))
      res.push(finding("FAIL", "flat-ground", `${at}: the words sit on a glow or gradient ("${s.ground}"). Use a flat background`));
    const w = s.words;
    if (w?.text) {
      const ent = String(w.entrance || "").toLowerCase();
      if (!ent) res.push(finding("FAIL", "entrance", `${at}: words have no entrance (name a move from the motion vocabulary)`));
      else if (BANNED_ENTRANCES.includes(ent)) res.push(finding("FAIL", "entrance", `${at}: "${w.entrance}" is a fade or blur; titles get a designed entrance`));
      const from = w.at ?? s.start, until = w.out ?? s.end, need = r2(0.3 * words(w.text) + 1);
      if (until - from < need - 1e-6) res.push(finding("FAIL", "read-time", `${at}: "${w.text}" is up ${r2(until - from)} s; ${words(w.text)} words need ${need} s`));
    }
    if (s.line != null && typeof s.line !== "string") res.push(finding("FAIL", "line", `${at}: "line" is the id of a line in sound.json`));
  });
  if (L > 0 && Math.abs(prevEnd - L) > frame) res.push(finding("FAIL", "time", `the last shot ends at ${r2(prevEnd)} s but the film is ${L} s`));
  if (f.bpm > 0) {
    const half = 30 / f.bpm;
    // beatOffset: where the first beat falls (s), or [{ from, offset }] when sections of the track sit on different grids
    const offs = Array.isArray(f.beatOffset) ? [...f.beatOffset].sort((x, y) => x.from - y.from) : [{ from: 0, offset: Number(f.beatOffset) || 0 }];
    const phase = (t) => offs.filter((o) => o.from <= t + 1e-6).pop()?.offset ?? 0;
    const off = shots.slice(1).filter((s) => { const k = (s.start - phase(s.start)) / half; return Math.abs(k - Math.round(k)) * half > frame * 1.01 && !s.cut?.offBeat; });
    if (off.length) res.push(finding("WARN", "beat", `${off.length} cut${off.length > 1 ? "s don't" : " doesn't"} land on the beat (${off.map((s) => s.id).join(", ")}): move ${off.length > 1 ? "them" : "it"} onto the beat, or note why (cut.offBeat)`));
  }
  const same = shots.filter((s, i) => i > 0 && s.cut?.in && s.cut.in === shots[i - 1].cut?.in && s.cut.in !== "hard");
  const kinds = new Set(shots.slice(1).map((s) => s.cut?.in).filter(Boolean));
  if (shots.length > 6 && kinds.size < 3) res.push(finding("WARN", "seams", `${kinds.size} kinds of cut across ${shots.length} shots: use 3 to 5 kinds, each caused by something on screen`));
  if (same.length > shots.length / 2) res.push(finding("WARN", "seams", `the same transition repeats back to back ${same.length} times`));
  return res;
}

/** Every moment something new reaches the viewer: a cut, words arriving, a line starting, a sound, a music change. */
export function events(board, sound) {
  const ev = [];
  for (const s of board?.shots || []) {
    ev.push({ t: s.start, what: `cut to ${s.id}` });
    if (s.words?.text) ev.push({ t: s.words.at ?? s.start, what: `words: ${s.words.text}` });
    for (const b of s.beats || []) ev.push({ t: b.at, what: b.what });
  }
  for (const l of sound?.voice?.lines || []) ev.push({ t: l.at, what: `line: ${l.text}` });
  for (const e of sound?.sfx || []) ev.push({ t: e.at, what: `sound: ${e.role}` });
  for (const a of sound?.music?.arc || []) ev.push({ t: a.from, what: `music ${a.role}` });
  return ev.filter((e) => Number.isFinite(e.t)).sort((a, b) => a.t - b.t);
}

export const DEAD_AIR = 4; // seconds with nothing new: the viewer's thumb moves
export const HOOK_BY = 1.0; // the hook lands inside the first second

/** Flow and pacing: the measurable half of "is it entertaining". The story editor judges the rest. */
export function checkFlow(board, sound) {
  const res = [];
  const L = Number(board?.film?.length) || 0;
  const shots = board?.shots || [];
  const h = board?.hook;
  if (!h?.what) res.push(finding("FAIL", "hook", `"hook" is missing: what grabs the viewer in the first second, and why they keep watching`));
  else if (!(h.at <= HOOK_BY)) res.push(finding("FAIL", "hook", `the hook lands at ${h.at ?? "?"} s; it must land inside the first ${HOOK_BY} s`));
  if (h?.what && !h.question) res.push(finding("WARN", "hook", `the hook opens no question: say what the viewer wants to know that keeps them to the end ("hook.question")`));
  const ev = events(board, sound);
  const pts = [0, ...ev.map((e) => e.t), L].sort((a, b) => a - b);
  for (let i = 1; i < pts.length; i++) {
    const gap = pts[i] - pts[i - 1];
    if (gap > DEAD_AIR + 1e-6) {
      const inPlannedHold = (board.holds || []).some((q) => q.from <= pts[i - 1] + 0.05 && q.to >= pts[i] - 0.05 && q.why);
      if (!inPlannedHold) res.push(finding("FAIL", "dead-air", `nothing new for ${gap.toFixed(1)} s (${mmss(pts[i - 1])}–${mmss(pts[i])}): add a beat (something moves, arrives or changes), or mark the hold in "holds" with why`));
    }
  }
  if (shots.length >= 6) {
    const lens = shots.map((s) => s.end - s.start);
    const mean = lens.reduce((a, b) => a + b, 0) / lens.length;
    const cv = Math.sqrt(lens.reduce((a, b) => a + (b - mean) ** 2, 0) / lens.length) / mean;
    if (cv < 0.3) res.push(finding("WARN", "monotone", `the shots are all about the same length (${mean.toFixed(1)} s): mix quick cuts with held moments so the rhythm has contrast`));
  }
  if (typeof board?.reveal === "number" && board.reveal > 6) {
    const rate = (a, b) => ev.filter((e) => e.t >= a && e.t < b).length / Math.max(0.1, b - a);
    const third = board.reveal / 3, early = rate(0, third), late = rate(board.reveal - third, board.reveal);
    if (late < early * 0.9) res.push(finding("WARN", "escalation", `the lead-up slows down before the reveal (${early.toFixed(1)} → ${late.toFixed(1)} new things a second): build pace and pressure into it`));
  }
  for (const s of shots) {
    const inside = ev.filter((e) => e.t > s.start + 0.05 && e.t < s.end - 0.05).length;
    if (s.end - s.start > 6 && !inside && !s.picture?.motion) res.push(finding("WARN", "long-hold", `shot ${s.id}: ${(s.end - s.start).toFixed(1)} s with nothing new inside it; give it a beat or a move ("beats" or "picture.motion")`));
  }
  return res;
}

/** Facts the client confirmed (## F1 … headings in content-studio/brand/facts.md). */
export function loadFacts(root) {
  const p = path.join(root, "content-studio", "brand", "facts.md");
  if (!fs.existsSync(p)) return null;
  return new Set([...fs.readFileSync(p, "utf8").matchAll(/^##\s+(F\d+)\b/gm)].map((m) => m[1]));
}

/** Truth: every line that says something about the studio cites a confirmed fact. Lines that only describe the picture or the world set "claim": false. */
export function checkTruth(sound, board, facts) {
  const res = [];
  if (!facts) return [finding("FAIL", "truth", "content-studio/brand/facts.md is missing: confirm the facts with the client before writing any claim")];
  const spoken = (sound?.voice?.lines || []).map((l) => ({ where: `line ${l.id}`, text: l.text, claim: l.claim, facts: l.facts }));
  const shown = (board?.shots || []).filter((s) => s.words?.text).map((s) => ({ where: `shot ${s.id}`, text: s.words.text, claim: s.words.claim, facts: s.words.facts }));
  for (const x of [...spoken, ...shown]) {
    if (x.claim === false) continue;
    const ids = Array.isArray(x.facts) ? x.facts : [];
    if (!ids.length) res.push(finding("FAIL", "truth", `${x.where} "${x.text}": cite the confirmed fact it rests on ("facts": ["F2"]), or mark it "claim": false if it says nothing about the studio`));
    for (const id of ids) if (!facts.has(id)) res.push(finding("FAIL", "truth", `${x.where} cites ${id}, which is not in facts.md`));
  }
  const promise = /\b(\d+|one|two|three|four|five|six|seven)\s+(days?|weeks?|hours?)\b|overnight|guarantee/i;
  for (const x of [...spoken, ...shown]) if (promise.test(x.text) && !(x.facts || []).some((f) => f === "F4")) res.push(finding("FAIL", "truth", `${x.where} "${x.text}" promises a time; only F4 covers timing, and it forbids numbers`));
  return res;
}

// ── names, sound sources, looks and rejections: corrections that used to be notes, now checks ────────

/** How the brand's name is written: content-studio/brand/names.json, { "names": [{ "write": "ACME", "allow": ["acme the world"] }] }. */
export function loadNames(root) {
  const p = path.join(root, "content-studio", "brand", "names.json");
  return fs.existsSync(p) ? readJson(p).names || [] : [];
}
/** Every place a text writes the name another way. "allow" holds phrases where the lowercase word is meant (a verb, a motto); handles and URLs are skipped. */
export function nameErrors(text, names) {
  const t = String(text ?? "").replace(/[|\n]/g, " "), out = [];
  for (const { write, allow = [] } of names) {
    const low = t.toLowerCase(), re = new RegExp(`(?<![\\w@/.#-])${write.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w/-]|\\.\\w)`, "gi");
    for (const m of t.matchAll(re)) {
      if (m[0] === write) continue;
      if (allow.some((a) => { const i = a.toLowerCase().indexOf(write.toLowerCase()); return i >= 0 && low.startsWith(a.toLowerCase(), m.index - i); })) continue;
      out.push({ found: m[0], write, near: t.slice(Math.max(0, m.index - 20), m.index + write.length + 20).trim() });
    }
  }
  return out;
}
export function checkNames(board, names) {
  const texts = (board?.shots || []).flatMap((s) => [s.words?.text, s.label?.text].filter(Boolean).map((t) => [s.id, t]));
  return texts.flatMap(([id, t]) => nameErrors(t, names).map((e) => finding("FAIL", "name", `shot ${id}: "${e.near}" writes the brand as "${e.found}"; write "${e.write}"`)));
}

/** Every planned sound effect has a real recording behind it before the edit starts. */
export function checkSfxSources(sound) {
  return (sound?.sfx || []).flatMap((e, i) => {
    const at = `sfx ${i + 1} (${e.role || "no role"})`;
    if (!e.file || !e.source) return [finding("FAIL", "sfx-source", `${at}: needs "file" and "source" (the recording's page and licence)`)];
    if (/synth|generated|in code|numpy|sine|white noise/i.test(e.source) && !e.approved) return [finding("FAIL", "sfx-source", `${at}: a made-up sound ("${e.source}"). Use a real recording of that object, or set "approved" to the client's words after they heard it`)];
    return [];
  });
}

const lookFolder = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** The style frames of one look, in order. */
const lookFrames = (dir, name) => { const d = path.join(dir, "looks", lookFolder(name)); return fs.existsSync(d) ? fs.readdirSync(d).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).sort().map((f) => `looks/${lookFolder(name)}/${f}`) : []; };
export const lookNames = (md) => [...String(sections(md).Looks || "").matchAll(/^###\s+(.+?)\s*$/gm)].map((m) => m[1]);
/** Two to four looks, three real frames each, and the client's pick, before anything is boarded. */
export function checkLook(dir, md) {
  const res = checkMarkdown("look", md), names = lookNames(md), pick = (sections(md).Pick || "").toLowerCase();
  if (names.length < 2 || names.length > 4) res.push(finding("FAIL", "looks", `${names.length} look(s) under "## Looks": show 2 to 4 as "### " headings, so the client compares instead of reacting to one`));
  for (const n of names) { const k = lookFrames(dir, n).length; if (k < 3) res.push(finding("FAIL", "looks", `"${n}" has ${k} frame(s) in looks/${lookFolder(n)}/: make 3 (the opening, the turn, the end), with the real words and pictures`)); }
  if (names.length && pick.trim() && !names.some((n) => pick.includes(n.toLowerCase()))) res.push(finding("FAIL", "looks", `"## Pick" names none of the looks: ${names.join(", ")}`));
  return res;
}
export function looksHtml(dir, md, title) {
  const L = lookNames(md).map((n) => ({ n, f: lookFrames(dir, n) }));
  return `<!doctype html><meta charset="utf-8"><title>${esc(title)}: pick a look</title><style>
body{margin:0;background:#111;color:#eee;font:16px system-ui;height:100vh;display:flex;flex-direction:column}nav{display:flex;gap:8px;padding:14px;flex-wrap:wrap}button{font:600 16px system-ui;padding:10px 18px;border:0;border-radius:99px;background:#2a2a2a;color:#eee;cursor:pointer}button[aria-pressed=true]{background:#eee;color:#111}
main{flex:1;min-height:0;display:flex;gap:14px;justify-content:center;padding:0 14px 14px}section{display:none;gap:14px;height:100%;min-width:0}section.on{display:flex}img{height:100%;max-width:32vw;object-fit:contain;min-width:0}</style>
<nav>${L.map((l, i) => `<button data-i="${i}">${i + 1}. ${esc(l.n)}</button>`).join("")}</nav><main>${L.map((l) => `<section>${l.f.map((f) => `<img src="${f}" alt="${esc(l.n)}">`).join("")}</section>`).join("")}</main>
<script>const b=[...document.querySelectorAll('button')],s=[...document.querySelectorAll('section')];let k=0;const go=i=>{k=(i+b.length)%b.length;b.forEach((x,j)=>x.setAttribute('aria-pressed',j===k));s.forEach((x,j)=>x.classList.toggle('on',j===k))};b.forEach((x,i)=>x.onclick=()=>go(i));addEventListener('keydown',e=>{if(e.key==='ArrowRight')go(k+1);if(e.key==='ArrowLeft')go(k-1);if(+e.key>0&&+e.key<=b.length)go(e.key-1)});go(0)</script>`;
}

/** How many rejections of one film may share an assumption before it has to be written down and tested. */
export const MAX_REJECTIONS = 2;
/** Rejections since the last premise or the last approval. */
export function openRejections(dir) {
  const st = loadState(dir), last = Math.max(0, ...(st.premises || []).map((p) => Date.parse(p.at)), ...Object.values(st.approvals || {}).map((a) => Date.parse(a.at)));
  return (st.rejections || []).filter((r) => Date.parse(r.at) >= last);
}
export const premiseDue = (dir) => openRejections(dir).length >= MAX_REJECTIONS;
export function reject(dir, quote, version) {
  if (!quote?.trim()) throw new UsageError("--quote is required: the client's own words");
  const st = loadState(dir);
  (st.rejections ||= []).push({ quote: quote.trim(), version: version || null, at: new Date().toISOString() });
  saveState(dir, st);
  return openRejections(dir).length;
}
export function premise(dir, { assumed, test, instead }) {
  for (const [k, v] of Object.entries({ assumed, test, instead })) if (!v?.trim()) throw new UsageError(`--${k} is required: ${{ assumed: "the one sentence every rejected version took for granted", test: "what you looked at to check it, and what it showed", instead: "what changes because of it (the method, not the settings)" }[k]}`);
  const st = loadState(dir);
  (st.premises ||= []).push({ assumed, test, instead, after: openRejections(dir).map((r) => r.quote), at: new Date(Date.now() + 1).toISOString() });
  saveState(dir, st);
}

/** The sound plan, checked against the board. */
/** Seconds of true silence allowed right before a drop: a breath, not a stall. */
export const MAX_BREATH = 0.6;
const notCleared = (lic) => /not\s*cleared|sample[s]?\s*only|audition[s]?\s*only/i.test(String(lic || ""));

export function checkSound(sound, board) {
  const res = [];
  const L = Number(board?.film?.length) || Number(sound?.length) || 0;
  const m = sound?.music;
  if (!m) res.push(finding("FAIL", "music", `"music" is missing (or set it to { "none": "why" })`));
  else if (!m.none) {
    if (!m.file && !(m.candidates?.length)) res.push(finding("FAIL", "music", "music.file is missing (or list candidates for the user to pick by ear)"));
    if (m.file && !m.licence) res.push(finding("FAIL", "licence", "music.licence is missing: where it is from and what it allows"));
    if (m.file && notCleared(m.licence)) res.push(finding("WARN", "licence", "the music is not cleared for publishing: fine for samples and animatics; the review step refuses it"));
    const arc = Array.isArray(m.arc) ? m.arc : [];
    if (!arc.length) res.push(finding("FAIL", "arc", "music.arc is missing: the sections with their role (build, break, drop…)"));
    let prev = 0;
    arc.forEach((a, i) => {
      if (!ARC_ROLES.includes(a.role)) res.push(finding("FAIL", "arc", `arc ${i + 1}: role "${a.role}" is not one of ${ARC_ROLES.join(", ")}`));
      if (Math.abs(a.from - prev) > 0.05) res.push(finding("FAIL", "arc", `arc ${i + 1} starts at ${a.from} s; the section before ends at ${r2(prev)} s`));
      prev = a.to;
    });
    if (arc.length && L && Math.abs(prev - L) > 0.05) res.push(finding("FAIL", "arc", `the arc ends at ${r2(prev)} s; the film is ${L} s`));
    const drop = arc.findIndex((a) => a.role === "drop");
    if (drop > 0 && !arc.slice(0, drop).some((a) => a.role === "build" || a.role === "break"))
      res.push(finding("FAIL", "build", "the drop has no build or break before it: the music must earn the drop"));
    if (drop === 0) res.push(finding("FAIL", "build", "the film opens on the drop: nothing builds anticipation"));
    const before = drop > 0 ? arc[drop - 1] : null;
    if (before && before.role === "silence" && before.to - before.from > MAX_BREATH + 1e-6)
      res.push(finding("WARN", "breath", `${r2(before.to - before.from)} s of dead silence before the drop feels like a stall: keep the true silence to a breath (≤ ${MAX_BREATH} s) and muffle the music before it`));
    if (typeof board?.reveal === "number" && drop >= 0 && Math.abs(arc[drop].from - board.reveal) > 1.0)
      res.push(finding("WARN", "build", `the drop (${arc[drop].from} s) and the reveal (${board.reveal} s) are more than 1 s apart`));
  }
  const v = sound?.voice;
  const lines = Array.isArray(v?.lines) ? v.lines : [];
  if (lines.length) {
    if (!v.voice || !v.model) res.push(finding("FAIL", "voice", "voice.voice and voice.model are missing: one voice and one model for every line"));
    if (!v.approved) res.push(finding("WARN", "voice", "voice.approved is not set: the user should hear the voice before the edit"));
    const ids = new Set();
    const spans = lines.map((ln) => {
      if (!ln.id || ids.has(ln.id)) res.push(finding("FAIL", "line", `line "${ln.text}" needs a unique id`));
      ids.add(ln.id);
      const dur = Number(ln.length) || words(ln.text) / WPS;
      return { id: ln.id, from: Number(ln.at), to: Number(ln.at) + dur, est: !ln.length };
    }).sort((a, b) => a.from - b.from);
    spans.forEach((s, i) => {
      if (!(s.from >= 0) || (L && s.to > L + 0.05)) res.push(finding("FAIL", "line", `line ${s.id} runs ${r2(s.from)}–${r2(s.to)} s, outside the film`));
      if (i && s.from < spans[i - 1].to - 0.05) res.push(finding("FAIL", "line", `line ${s.id} starts before line ${spans[i - 1].id} ends${s.est ? " (estimated at 2.5 words/s: set length once recorded)" : ""}`));
    });
    const quiet = (sound.silences || []).map((q) => [q.from, q.to]);
    /** The longest stretch of a gap that no planned silence covers. */
    const uncovered = (a, b) => {
      let longest = 0, t = a;
      for (const [x, y] of quiet.filter(([x, y]) => y > a && x < b).sort((p, q) => p[0] - q[0])) { longest = Math.max(longest, Math.min(x, b) - t); t = Math.max(t, y); }
      return Math.max(longest, b - t);
    };
    for (let i = 1; i < spans.length; i++) {
      const a = spans[i - 1].to, b = spans[i].from;
      if (uncovered(a, b) > MAX_VOICE_GAP) res.push(finding("FAIL", "voice-gap", `${r2(b - a)} s without voice between ${spans[i - 1].id} and ${spans[i].id} (${r2(a)}–${r2(b)} s): add a line, or plan the silence in "silences" with why`));
    }
    (sound.silences || []).forEach((q) => { if (!q.why) res.push(finding("FAIL", "silence", `silence ${q.from}–${q.to} s has no "why"`)); });
    const used = new Set((board?.shots || []).map((s) => s.line).filter(Boolean));
    for (const id of used) if (!ids.has(id)) res.push(finding("FAIL", "line", `the board uses line "${id}", which sound.json does not have`));
  }
  const sfx = Array.isArray(sound?.sfx) ? sound.sfx : [];
  const shotIds = new Set((board?.shots || []).map((s) => s.id));
  sfx.forEach((e, i) => {
    if (!(e.at >= 0) || (L && e.at > L)) res.push(finding("FAIL", "sfx", `sfx ${i + 1} at ${e.at} s is outside the film`));
    if (!e.role) res.push(finding("FAIL", "sfx", `sfx ${i + 1} has no role (whoosh, click, impact, riser…)`));
    if (!e.shot || !shotIds.has(e.shot)) res.push(finding("FAIL", "sfx", `sfx ${i + 1} (${e.role}) names no shot from the board: every sound has a cause on screen`));
  });
  if (!sfx.length && !(sound?.sfxNone)) res.push(finding("WARN", "sfx", `no sound effects: plan them on the visible actions, or set "sfxNone" with why`));
  const target = Number(sound?.loudness ?? -14);
  if (target > -9 || target < -24) res.push(finding("FAIL", "loudness", `loudness target ${target} LUFS is out of range (-14 for social)`));
  return res;
}

/** The asset list, checked against the board and the agreed spend. */
export function checkAssets(assets, board) {
  const res = [];
  const items = Array.isArray(assets?.items) ? assets.items : [];
  const covered = new Set();
  items.forEach((a, i) => {
    const at = `asset ${a.id ?? i + 1}`;
    if (!a.id) res.push(finding("FAIL", "asset", `asset ${i + 1} has no id`));
    if (!ASSET_SOURCES.includes(a.source)) res.push(finding("FAIL", "asset", `${at}: source "${a.source}" is not one of ${ASSET_SOURCES.join(", ")}`));
    if (!ASSET_STATUS.includes(a.status)) res.push(finding("FAIL", "asset", `${at}: status "${a.status}" is not one of ${ASSET_STATUS.join(", ")}`));
    if (a.source === "generate" && !(a.cost >= 0)) res.push(finding("FAIL", "cost", `${at}: generated assets need a cost estimate`));
    if (a.source === "generate" && a.status === "done" && !(a.qc === "pass" && a.qcBy)) res.push(finding("FAIL", "ai-qc", `${at}: a generated asset needs "qc": "pass" and "qcBy" (checked against the AI tells in premium-bar.md) before it is used`));
    if (a.source === "archive" && !a.licence) res.push(finding("FAIL", "licence", `${at}: archive footage needs its licence or source page`));
    (a.for || []).forEach((id) => covered.add(id));
  });
  for (const s of board?.shots || []) if (s.kind !== "type" && !covered.has(s.id)) res.push(finding("FAIL", "coverage", `shot ${s.id} has no asset: list where its picture comes from`));
  const spend = items.reduce((t, a) => t + (Number(a.cost) || 0), 0);
  const lim = assets?.spend?.limit, limit = typeof lim === "number" && Number.isFinite(lim) ? lim : undefined;
  if (spend > 0 && !(limit >= 0)) res.push(finding("FAIL", "spend", `the assets cost about ${r2(spend)} and no spend.limit is set: agree a limit with the user`));
  else if (limit >= 0 && spend > limit + 1e-6) res.push(finding("FAIL", "spend", `the assets cost about ${r2(spend)}, over the agreed limit of ${limit}`));
  return res;
}

// ── critiques → the Creative Director's decisions ─────────────────────────────────────────────────

const FIX_HEADINGS = /^(fixes|weakest moments|weakest frames|worst moves)/i;

/** The numbered fixes in one review file: the top-level "N." items under a fixes-style heading. */
export function reviewItems(md) {
  const out = [];
  let on = false, cur = null;
  for (const line of String(md).split(/\r?\n/)) {
    const h = /^##\s+(.+)/.exec(line);
    if (h) { on = FIX_HEADINGS.test(h[1]); if (cur) { out.push(cur); cur = null; } continue; }
    if (!on) continue;
    const m = /^(\d+)\.\s+(.*)/.exec(line);
    if (m) { if (cur) out.push(cur); cur = m[2]; }
    else if (cur && line.trim()) cur += " " + line.trim();
  }
  if (cur) out.push(cur);
  return out.map((t) => t.replace(/\*\*/g, "").trim());
}

export function decisionsTemplate(reviews) {
  let n = 0;
  const blocks = [];
  for (const [who, items] of reviews) for (const it of items) {
    n++;
    blocks.push(`### D${n} · ${who}\n> ${it}\n\nDecision: \nWhy: \n`);
  }
  return `# Decisions\n\nThe Creative Director decides every note: ACCEPT, ADAPT (say how) or REJECT (say why). Notes that agree count once; notes that conflict are settled under Conflicts by the idea and the brief.\n\n## Conflicts\n<!-- where reviewers disagree, and the call -->\n\n## Notes\n\n${blocks.join("\n")}\n## Revision plan\n<!-- what changes in story, board and sound, in order -->\n`;
}

export function checkDecisions(md) {
  const res = [];
  const s = sections(md);
  for (const h of ["Conflicts", "Notes", "Revision plan"]) {
    if (s[h] == null) res.push(finding("FAIL", "heading", `"## ${h}" is missing`));
    else if (h !== "Notes" && !s[h].replace(/<!--[\s\S]*?-->/g, "").trim()) res.push(finding("FAIL", "heading", `"## ${h}" is empty`));
  }
  const blocks = String(md).split(/^### /m).slice(1);
  if (!blocks.length) res.push(finding("FAIL", "notes", "no notes to decide: run crit first"));
  for (const b of blocks) {
    const id = b.split(/\s/)[0];
    const d = /^Decision:\s*(\S.*)$/m.exec(b)?.[1] || "";
    const why = /^Why:\s*(\S.*)$/m.exec(b)?.[1] || "";
    if (!/^(ACCEPT|ADAPT|REJECT)\b/.test(d)) res.push(finding("FAIL", "decision", `${id}: Decision must start with ACCEPT, ADAPT or REJECT`));
    if (!why) res.push(finding("FAIL", "decision", `${id}: Why is empty`));
  }
  return res;
}

// ── files and approvals ───────────────────────────────────────────────────────────────────────────

export const filmDir = (root, slug) => path.join(root, "content-studio", "films", slug);
const hash = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 16);
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { throw new UsageError(`${path.basename(file)} is not valid JSON: ${e.message}`); } };
const loadState = (dir) => { try { return JSON.parse(fs.readFileSync(path.join(dir, "state.json"), "utf8")); } catch { return { approvals: {} }; } };
const saveState = (dir, st) => fs.writeFileSync(path.join(dir, "state.json"), JSON.stringify(st, null, 2) + "\n");

/** Run a step's checks from its files on disk. */
export function checkStep(dir, step) {
  if (step === "decisions") {
    const dp = path.join(dir, "decisions.md");
    return fs.existsSync(dp) ? checkDecisions(fs.readFileSync(dp, "utf8")) : [finding("FAIL", "missing", "decisions.md is not written yet: run crit")];
  }
  const file = FILES[step];
  if (!file) return [finding("FAIL", "step", `"${step}" has no file of its own`)];
  const p = path.join(dir, file);
  if (!fs.existsSync(p)) return [finding("FAIL", "missing", `${file} is not written yet`)];
  if (step === "review") {
    const res = checkMarkdown(step, fs.readFileSync(p, "utf8"));
    const qp = path.join(dir, "qc-review.md");
    if (!fs.existsSync(qp)) res.push(finding("FAIL", "quality", "qc-review.md is missing: the Quality Control reviewer checks the render against premium-bar.md"));
    else {
      res.push(...checkMarkdown("qc", fs.readFileSync(qp, "utf8")));
      if (!/\bPASS\b/.test(sections(fs.readFileSync(qp, "utf8")).Verdict || "")) res.push(finding("FAIL", "quality", "Quality Control found cheap, AI-looking or slop work: fix every finding and review again"));
    }
    const sp = path.join(dir, FILES.sound);
    const mus = fs.existsSync(sp) ? readJson(sp)?.music : null;
    if (mus?.file && notCleared(mus.licence)) res.push(finding("FAIL", "licence", "the music is not cleared for publishing (music.licence): license it, or swap in a cleared track, before the film goes out"));
    return res;
  }
  if (step === "look") return checkLook(dir, fs.readFileSync(p, "utf8"));
  if (file.endsWith(".md")) return checkMarkdown(step, fs.readFileSync(p, "utf8"));
  const board = fs.existsSync(path.join(dir, FILES.board)) ? readJson(path.join(dir, FILES.board)) : null;
  if (step === "board") {
    const b = readJson(p), sp = path.join(dir, FILES.sound);
    const res = [...checkBoard(b), ...checkFlow(b, fs.existsSync(sp) ? readJson(sp) : null), ...checkNames(b, loadNames(path.resolve(dir, "..", "..", "..")))];
    const fr = path.join(dir, "flow-review.md");
    if (!fs.existsSync(fr)) res.push(finding("FAIL", "story-editor", "flow-review.md is missing: the story editor (a fresh reviewer) reviews the board before approval"));
    else for (const f of checkMarkdown("flow", fs.readFileSync(fr, "utf8"))) res.push(f);
    if (fs.existsSync(fr) && !/\bPASS\b/.test(sections(fs.readFileSync(fr, "utf8")).Verdict || "")) res.push(finding("FAIL", "story-editor", "the story editor's verdict is not PASS: rework the board and review again"));
    return res;
  }
  if (step === "sound") {
    const root = path.resolve(dir, "..", "..", "..");
    return [...checkSound(readJson(p), board), ...checkTruth(readJson(p), board, loadFacts(root))];
  }
  if (step === "assets") { const sp = path.join(dir, FILES.sound); return [...checkAssets(readJson(p), board), ...checkSfxSources(fs.existsSync(sp) ? readJson(sp) : null)]; }
  return [];
}

/** Each step's state: missing | written | failing | passing | approved | changed. */
export function stepStatus(dir) {
  const st = loadState(dir);
  return STEPS.map((step) => {
    const file = FILES[step];
    if (!file) return { step, state: "—" };
    const p = path.join(dir, file);
    // films started before the look step existed go on without it
    if (!fs.existsSync(p)) return { step, state: (step === "look" && !st.looks) || (st.size === "quick" && !QUICK.includes(step)) ? "—" : "missing" };
    const ap = st.approvals[step];
    if (ap) return { step, state: ap.hash === hash(p) ? "approved" : "changed", approval: ap };
    let fails = 0;
    try { fails = checkStep(dir, step).filter((f) => f.status === "FAIL").length; } catch { fails = 1; }
    return { step, state: fails ? "failing" : "passing", fails };
  });
}

/** Is every step before `step` approved and unchanged? */
export function gate(dir, step) {
  const i = STEPS.indexOf(step);
  if (i < 0) throw new UsageError(`unknown step "${step}": ${STEPS.join(", ")}`);
  const blocked = stepStatus(dir).slice(0, i).filter((s) => s.state !== "approved" && s.state !== "—");
  if (i >= STEPS.indexOf("look") && premiseDue(dir)) blocked.push({ step: "premise", state: `due after ${openRejections(dir).length} rejections: run film-path.mjs premise` });
  return { open: blocked.length === 0, blocked };
}

/** Words that really hand a decision over. "Skip it", "I'm in a hurry" and "just render" are not among them. */
const HANDS_OVER = /\b(you|u) (decide|choose|pick)\b|\b(your|ur) (call|choice|pick)\b|\bup to (you|u)\b|\bno questions\b|\bdon'?t ask\b/i;
/** Steps this brand never hands over: content-studio/brand/process.json, { "alwaysAsk": ["look"] }. */
const alwaysAsk = (dir) => { const p = path.join(path.resolve(dir, "..", "..", ".."), "content-studio", "brand", "process.json"); return fs.existsSync(p) ? readJson(p).alwaysAsk || [] : []; };

export function approve(dir, step, { quote, auto }) {
  if (!FILES[step]) throw new UsageError(`"${step}" has nothing to approve`);
  if (!quote || !String(quote).trim()) throw new UsageError(`--quote is required: the user's own words of approval${auto ? " (or where they said no questions)" : ""}`);
  if (auto && alwaysAsk(dir).includes(step)) return { ok: false, why: `this brand always picks the ${step} itself, even in a hurry. Show it now, rough and fast, and ask for the pick` };
  if (auto && !HANDS_OVER.test(quote)) return { ok: false, why: `"${String(quote).trim()}" doesn't hand the decision over. --auto is only for words like "you decide"; wanting it fast means show the ${step} sooner, not skip it` };
  const g = gate(dir, step);
  if (!g.open) return { ok: false, why: `approve the earlier steps first: ${g.blocked.map((b) => `${b.step} (${b.state})`).join(", ")}` };
  const fails = checkStep(dir, step).filter((f) => f.status === "FAIL");
  if (fails.length) return { ok: false, why: `${FILES[step]} fails ${fails.length} check(s); fix them first` };
  const st = loadState(dir);
  st.approvals[step] = { hash: hash(path.join(dir, FILES[step])), quote: String(quote).trim(), auto: !!auto, at: new Date().toISOString() };
  // Approving a step again invalidates everything after it.
  for (const later of STEPS.slice(STEPS.indexOf(step) + 1)) delete st.approvals[later];
  saveState(dir, st);
  return { ok: true };
}

const TEMPLATES = {
  brief: `# Brief: {slug}

## Who
<!-- who buys or books, in one line; what they already believe -->

## Where it runs
<!-- the feed, the frame (9:16, 16:9), with or without sound -->

## What it must do
<!-- one job: get a booking, sell out a date, explain a price, launch -->

## Proof
<!-- the one real thing that proves the claim: the product, the place, the numbers, the work -->

## Length
<!-- seconds, set before any words are written -->

## Must say
<!-- the offer, the call to action, the link; or "no offer, just awareness" -->

## References
<!-- films or posts the user gave, with what to take from each (grammar, not content) -->
`,
};

export function newFilm(root, slug, size = "full") {
  if (!["full", "quick"].includes(size)) throw new UsageError(`--size "${size}": full or quick`);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) throw new UsageError(`slug "${slug}": lowercase letters, digits and hyphens`);
  const dir = filmDir(root, slug);
  fs.mkdirSync(dir, { recursive: true });
  const p = path.join(dir, FILES.brief);
  if (!fs.existsSync(p)) fs.writeFileSync(p, TEMPLATES.brief.replace("{slug}", slug));
  if (!fs.existsSync(path.join(dir, "state.json"))) saveState(dir, { looks: true, size, approvals: {} });
  return dir;
}

// ── storyboard page: a two-column script (picture | sound), one row per shot, in plain words ──────────

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const KIND_WORDS = { archive: "Old film footage", ai: "AI-made shot", work: "Our work", ui: "Website or app on screen", type: "Words on screen", "3d": "3D scene", live: "Filmed footage", photo: "Photo" };
const CUT_WORDS = { hard: "straight cut", whip: "whip pan", slam: "slams in", "tv-off": "the picture switches off like an old TV", punch: "punches in", swish: "quick swish", flash: "white flash", iris: "circle opens", match: "match cut", morph: "morphs from the last shot" };
const ROLE_WORDS = { intro: "intro", build: "building up", break: "cuts out", drop: "kicks in at full", ride: "rolling", outro: "winding down", silence: "silence" };
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}${t % 1 ? "." + String(Math.round((t % 1) * 10)) : ""}`;
const isImg = (f) => /\.(png|jpe?g|webp|gif|avif)$/i.test(f);
const isVid = (f) => /\.(mp4|webm|mov)$/i.test(f);

/** Which shot a finding is about, from its message ("shot <id>: …"). */
export function findingShot(f) { const m = /^shot (\S+?)(?::|\s)/.exec(f.msg); return m ? m[1] : null; }

/** A strip of bars: how many new things reach the viewer each second, with the hook and the reveal marked. */
function paceStrip(board, sound) {
  const L = Math.ceil(Number(board.film?.length) || 1);
  const ev = events(board, sound);
  const per = Array.from({ length: L }, (_, i) => ev.filter((e) => e.t >= i && e.t < i + 1).length);
  const max = Math.max(3, ...per);
  const bars = per.map((n, i) => `<i style="height:${Math.max(2, (100 * n) / max)}%;${n === 0 ? "background:#e0a39a" : ""}" title="${i}–${i + 1} s: ${n} new"></i>`).join("");
  const mark = (t, label, cls) => `<b class="${cls}" style="left:${(100 * t) / L}%">${label}</b>`;
  return `<div class="pace"><div class="pl">Pace: new things each second (red = nothing new)</div><div class="bars">${bars}${board.hook ? mark(board.hook.at || 0, "hook", "hk") : ""}${typeof board.reveal === "number" ? mark(board.reveal, "reveal", "rvm") : ""}</div></div>`;
}

export function storyboardHtml(board, sound, title, findings = []) {
  const L = Number(board.film?.length) || 1;
  const lines = Object.fromEntries((sound?.voice?.lines || []).map((l) => [l.id, l]));
  const arc = sound?.music?.arc || [];
  const reveal = typeof board.reveal === "number" ? board.reveal : null;
  const byShot = {};
  for (const f of findings) { const id = findingShot(f); if (id) (byShot[id] ||= []).push(f); }
  const loose = findings.filter((f) => !findingShot(f));
  const linesIn = (s) => (sound?.voice?.lines || []).filter((l) => l.at >= s.start - 0.05 && l.at < s.end - 0.05);
  const musicAt = (t) => arc.find((a) => t >= a.from - 0.01 && t < a.to);
  const sfxIn = (s) => (sound?.sfx || []).filter((e) => e.shot === s.id);
  const pic = (s) => {
    const f = s.picture?.file;
    if (f && isImg(f)) return `<img src="${esc(f)}">`;
    if (f && isVid(f)) return `<video src="${esc(f)}#t=${Number(s.picture.at) || 1}" muted preload="metadata"></video>`;
    if (s.kind === "type") {
      const g = /white/i.test(s.ground || "") ? "#fff" : "#000";
      return `<div class="card" style="background:${g};color:${g === "#fff" ? "#111" : "#fff"}">${esc(s.words?.text || s.picture?.source || "")}${/gradient|glow|light/i.test(s.ground || "") ? '<span class="glow"></span>' : ""}</div>`;
    }
    return `<div class="ph">${esc(KIND_WORDS[s.kind] || s.kind)}</div>`;
  };
  let prevRole = null;
  const rows = board.shots.map((s, i) => {
    const isWork = s.kind === "work" || (s.tags || []).includes("work");
    const voice = linesIn(s).map((l) => `<p class="vo">“${esc(l.text)}”</p>`).join("");
    const m = musicAt(s.start);
    const music = m && m.role !== prevRole ? `<p class="mu">Music ${esc(ROLE_WORDS[m.role] || m.role)}${m.note ? `: ${esc(m.note)}` : ""}</p>` : "";
    if (m) prevRole = m.role;
    const fx = sfxIn(s).map((e) => esc(e.role)).join(", ");
    const issues = (byShot[s.id] || []).map((f) => `<p class="${f.status === "FAIL" ? "bad" : "warn"}">${esc(f.msg.replace(/^shot \S+?:\s*/, "").replace(/^shot \S+\s/, ""))}</p>`).join("");
    const revealRow = reveal != null && s.start <= reveal + 0.01 && s.end > reveal + 0.01 && i > 0 && Math.abs(s.start - reveal) < 0.05
      ? `<tr class="rv"><td colspan="3">The reveal (${clock(reveal)})</td></tr>` : "";
    return `${revealRow}<tr class="${isWork ? "work" : ""}${issues.includes('class="bad"') ? " hasbad" : ""}">
  <td class="t">${clock(s.start)}<span>${(s.end - s.start).toFixed(1)} s</span></td>
  <td class="pic">${pic(s)}</td>
  <td class="txt">
    <p class="see">${esc(s.picture?.source || (s.kind === "type" ? "" : KIND_WORDS[s.kind]))}${s.picture?.notes ? `. ${esc(s.picture.notes)}` : ""}</p>
    ${s.words?.text && s.kind !== "type" ? `<p class="words">Words on screen: <b>${esc(s.words.text)}</b></p>` : ""}
    ${i > 0 && s.cut?.in ? `<p class="cut">Comes in: ${esc(CUT_WORDS[s.cut.in] || s.cut.in)}${s.cut.cause ? `, ${esc(s.cut.cause)}` : ""}</p>` : ""}
    <div class="snd">${voice}${music}${fx ? `<p class="fx">Sound: ${fx}</p>` : ""}</div>
    ${issues}
  </td></tr>`;
  }).join("\n");
  const nBad = findings.filter((f) => f.status === "FAIL").length;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}: storyboard</title><style>
body{margin:0;background:#f4f3ef;color:#1b1b1b;font:16px/1.5 system-ui,sans-serif}
main{max-width:1100px;margin:0 auto;padding:40px 32px 100px}
h1{font-size:30px;margin:0}.sub{color:#77736a;margin:4px 0 6px}
.sum{margin:18px 0 26px;padding:14px 18px;border-radius:10px;background:${nBad ? "#fbe9e7" : "#e8f3e3"};color:${nBad ? "#8a2318" : "#2c5a1f"}}
table{width:100%;border-collapse:collapse}td{vertical-align:top;padding:16px 12px;border-top:1px solid #dedbd2}
.t{width:70px;font-weight:600;font-variant-numeric:tabular-nums}.t span{display:block;font-weight:400;color:#9a968c;font-size:13px}
.pic{width:320px}.pic img,.pic video,.ph,.card{width:320px;aspect-ratio:16/9;object-fit:cover;border-radius:6px;display:block;background:#ddd}
.ph{display:flex;align-items:center;justify-content:center;color:#77736a;font-size:14px;background:#e4e1d8}
.card{position:relative;display:flex;align-items:center;justify-content:center;text-align:center;font-size:15px;padding:0 20px;box-sizing:border-box;overflow:hidden}
.glow{position:absolute;inset:0;background:radial-gradient(ellipse at 35% 45%,rgba(120,120,135,.45),transparent 60%)}
.txt p{margin:0 0 6px}.see{font-size:17px}.words b{font-weight:600}.cut,.mu,.fx{color:#77736a;font-size:14px}
.vo{font-style:italic;color:#3b3478;font-size:17px}
.bad{color:#b3261e;font-size:14px;font-weight:500}.bad:before{content:"✕ "}.warn{color:#9a6b00;font-size:14px}.warn:before{content:"! "}
tr.work .t{box-shadow:inset 4px 0 #6a9a3a}tr.hasbad td{background:#fdf3f1}
tr.rv td{padding:10px 12px;background:#1b1b1b;color:#d4ff3a;font-weight:600;letter-spacing:.04em;text-transform:uppercase;font-size:13px}
.pace{margin:0 0 28px}.pl{font-size:13px;color:#77736a;margin-bottom:6px}.bars{position:relative;display:flex;align-items:flex-end;gap:2px;height:70px;border-bottom:1px solid #cfcbc1}
.bars i{flex:1;background:#8c8778;border-radius:2px 2px 0 0}.bars b{position:absolute;top:-4px;bottom:-16px;border-left:2px solid;font-size:11px;padding-left:4px;line-height:1}
.hk{border-color:#2a6fdb;color:#2a6fdb}.rvm{border-color:#1b1b1b;color:#1b1b1b}
.key{font-size:13px;color:#77736a}.key i{display:inline-block;width:10px;height:10px;background:#6a9a3a;margin:0 4px 0 0;border-radius:2px}
</style></head><body><main>
<h1>${esc(title)}</h1>
<p class="sub">${clock(L)} long · ${board.shots.length} shots${reveal != null ? ` · the reveal lands at ${clock(reveal)}` : ""}</p>
<p class="key"><i></i>Our work · each row is one shot, read top to bottom · left: what you see · right: what you hear</p>
<div class="sum">${nBad ? `${nBad} problem${nBad > 1 ? "s" : ""} to fix before this can be approved (marked in red below).` : "No problems found. Ready for your yes."}${loose.map((f) => `<br>${esc(f.msg)}`).join("")}</div>
${paceStrip(board, sound)}
<table>${rows}</table>
</main></body></html>`;
}

// ── animatic: the board played in real time, so the user can judge the film before it is built ──────

/** A media file as a path relative to the film folder; files from elsewhere are copied into media/ so the animatic is self-contained. */
const toUrl = (f, dir) => {
  if (!f) return null;
  if (/^https?:/.test(f)) return f;
  const abs = f.startsWith("file:///") ? decodeURIComponent(f.slice(8)) : path.resolve(dir, f);
  const rel = path.relative(dir, abs);
  if (!rel.startsWith("..") && !path.isAbsolute(rel)) return rel.split(path.sep).map(encodeURIComponent).join("/");
  const name = path.basename(abs), dest = path.join(dir, "media", name);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (fs.existsSync(abs) && (!fs.existsSync(dest) || fs.statSync(dest).size !== fs.statSync(abs).size)) fs.copyFileSync(abs, dest);
  return "media/" + encodeURIComponent(name);
};
const toPath = (f, dir) => !f ? null : f.startsWith("file:///") ? decodeURIComponent(f.slice(8)) : path.resolve(dir, f);

/** Mix the music and every recorded line into one track, the music ducked under the voice. */
export function mixAnimaticAudio(board, sound, dir, ffmpeg = "ffmpeg") {
  const L = Number(board.film?.length) || 60;
  const ins = [], fl = [];
  const musicPath = toPath(sound?.music?.file, dir);
  const music = musicPath && fs.existsSync(musicPath) ? musicPath : null;
  if (music) ins.push(music);
  const lines = (sound?.voice?.lines || []).filter((l) => l.file && fs.existsSync(toPath(l.file, dir)));
  lines.forEach((l, i) => { ins.push(toPath(l.file, dir)); const ms = Math.round(l.at * 1000); fl.push(`[${i + (music ? 1 : 0)}]aresample=48000,adelay=${ms}|${ms},apad=whole_dur=${L}[v${i}]`); });
  if (!ins.length) return null;
  const out = path.join(dir, "animatic-audio.wav");
  const vmix = lines.length ? `${lines.map((_, i) => `[v${i}]`).join("")}amix=inputs=${lines.length}:normalize=0,asplit=2[vo][sc]` : null;
  let graph;
  if (music && lines.length) graph = `[0]aresample=48000,volume=0.8[m];${fl.join(";")};${vmix};[m][sc]sidechaincompress=threshold=0.015:ratio=8:attack=25:release=380[md];[md][vo]amix=inputs=2:normalize=0:weights=1 1.25,loudnorm=I=-14:TP=-1.2,atrim=0:${L}[out]`;
  else if (music) graph = `[0]aresample=48000,loudnorm=I=-14:TP=-1.2,atrim=0:${L}[out]`;
  else graph = `${fl.join(";")};${lines.map((_, i) => `[v${i}]`).join("")}amix=inputs=${lines.length}:normalize=0,loudnorm=I=-16:TP=-1.5,atrim=0:${L}[out]`;
  const args = ["-loglevel", "error", "-y", ...ins.flatMap((f) => ["-i", f]), "-filter_complex", graph, "-map", "[out]", out];
  const r = spawnSync(ffmpeg, args, { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`ffmpeg could not mix the animatic audio: ${(r.stderr || "").slice(0, 300)}`);
  return out;
}

export function animaticHtml(board, sound, dir, title, audioFile) {
  const W = board.film?.width || 1920, H = board.film?.height || 1080, L = Number(board.film?.length) || 60;
  const ground = (g) => /white/i.test(g || "") ? "#fff" : /#([0-9a-f]{6})/i.test(g || "") ? "#" + /#([0-9a-f]{6})/i.exec(g)[1] : "#000";
  const media = (f, cls, style = "") => {
    const u = toUrl(f, dir);
    return /\.(mp4|webm|mov)$/i.test(f) ? `<video class="${cls}" src="${esc(u)}" muted playsinline preload="auto" style="${style}"></video>` : `<img class="${cls}" src="${esc(u)}" style="${style}">`;
  };
  const shots = board.shots.map((s, i) => {
    const p = s.picture || {};
    let inner = "";
    if (p.preview) inner = /\.(html?)$/i.test(p.preview) ? `<iframe class="fill" src="${esc(toUrl(p.preview, dir))}"></iframe>` : media(p.preview, "fit");
    else if (p.previewHtml) inner = `<div class="fill">${p.previewHtml.replace(/file:\/\/\/[^"')\s]+/g, (u) => toUrl(u, dir))}</div>`;
    else if (p.files?.length) {
      const lay = p.layout || "row";
      inner = `<div class="multi ${esc(lay)}">${p.files.map((f) => `<div class="cell">${media(f, "fit")}</div>`).join("")}</div>`;
    } else if (p.file) inner = media(p.file, "fit");
    else if (s.kind !== "type") inner = `<div class="todo">${esc(KIND_WORDS[s.kind] || s.kind)}<span>${esc(p.source || "")}</span></div>`;
    const w = s.words?.text && !p.ownWords ? `<div class="words" data-at="${s.words.at ?? s.start}">${esc(s.words.text)}</div>` : "";
    const notes = (s.beats || []).map((b) => `<div class="note" data-at="${b.at}">${esc(b.what)}</div>`).join("");
    return `<section class="shot" data-start="${s.start}" data-end="${s.end}" data-media-at="${Number(p.at) || 0}" style="background:${ground(s.ground)}">${inner}${w}<div class="notes">${notes}</div><div class="tag">${esc(s.id)}</div></section>`;
  }).join("\n");
  const subs = (sound?.voice?.lines || []).map((l) => `<div class="sub" data-at="${l.at}" data-out="${l.at + (Number(l.length) || words(l.text) / WPS) + 0.3}">${esc(l.text)}</div>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}: animatic</title><style>
@font-face{font-family:"Film";src:local("Hanken Grotesk SemiBold"),local("Hanken Grotesk");font-weight:600}
*{box-sizing:border-box}body{margin:0;background:#111;color:#eee;font:15px/1.4 system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;min-height:100vh}
#wrap{position:relative;width:min(96vw,calc((100vh - 120px)*${W / H}));aspect-ratio:${W}/${H};margin-top:16px;overflow:hidden;background:#000}
#stage{position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0}
.shot{position:absolute;inset:0;display:none;overflow:hidden}.shot.on{display:block}
.fill{position:absolute;inset:0;width:100%;height:100%;border:0}
.fit{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.multi{position:absolute;inset:60px 60px 180px;display:flex;gap:28px;align-items:flex-end;justify-content:center}
.multi.grid3{display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);inset:90px 330px 90px;gap:22px;align-items:stretch}
.cell{position:relative;flex:1;height:100%}.cell .fit{object-fit:contain}
.todo{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#888;font-size:40px;padding:0 200px;text-align:center}.todo span{font-size:24px;margin-top:20px;color:#666}
.words{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center;font:600 84px "Film",system-ui,sans-serif;letter-spacing:-.03em;color:#fff;opacity:0;text-shadow:0 2px 20px rgba(0,0,0,.5);padding:0 120px}
.shot[style*="#d6d6d6"] .words,.shot[style*="#fff"] .words{color:#8a8a8a;text-shadow:none}
.notes{position:absolute;left:40px;top:34px;max-width:900px}
.note{display:none;background:rgba(212,255,58,.92);color:#111;font:600 22px system-ui;padding:8px 14px;border-radius:6px;margin-bottom:8px}
.tag{position:absolute;right:30px;top:26px;font:500 18px ui-monospace,monospace;color:rgba(255,255,255,.45)}
.sub{position:absolute;left:0;right:0;top:900px;text-align:center;font:500 38px system-ui;color:#fff;display:none;z-index:5}
.sub span{background:rgba(0,0,0,.6);padding:6px 16px;border-radius:6px}
#bar{width:min(96vw,calc((100vh - 120px)*${W / H}));display:flex;gap:12px;align-items:center;padding:12px 0}
button{font:inherit;background:#d4ff3a;color:#111;border:0;border-radius:8px;padding:8px 18px;font-weight:600;cursor:pointer}
input[type=range]{flex:1}#t{font-variant-numeric:tabular-nums;width:90px;text-align:right}
label{color:#aaa;font-size:13px;display:flex;gap:6px;align-items:center}
</style></head><body>
<div id="wrap"><div id="stage">${shots}${subs.replace(/>([^<]+)</g, "><span>$1</span><")}</div></div>
<div id="bar"><button id="play">Play</button><input id="seek" type="range" min="0" max="${L}" step="0.01" value="0"><span id="t">0:00.0</span><label><input type="checkbox" id="shownotes" checked> notes</label><label><input type="checkbox" id="showsubs"> subtitles</label></div>
${audioFile ? `<audio id="au" src="${esc(toUrl(audioFile, dir))}" preload="auto"></audio>` : ""}
<script>
const L=${L},au=document.getElementById('au'),stage=document.getElementById('stage'),wrap=document.getElementById('wrap');
const fit=()=>stage.style.transform='scale('+wrap.clientWidth/${W}+')';addEventListener('resize',fit);fit();
let t=+(new URLSearchParams(location.hash.slice(1)).get('t')||0),playing=false,last=performance.now();if(au)au.currentTime=t;
const shots=[...document.querySelectorAll('.shot')];
function now(){return au&&!au.paused?au.currentTime:t}
function draw(){const T=now();document.getElementById('t').textContent=Math.floor(T/60)+':'+(T%60).toFixed(1).padStart(4,'0');document.getElementById('seek').value=T;
const sn=document.getElementById('shownotes').checked,ss=document.getElementById('showsubs').checked;
for(const s of shots){const a=+s.dataset.start,b=+s.dataset.end,on=T>=a&&T<b;s.classList.toggle('on',on);
 for(const v of s.querySelectorAll('video')){if(on){const want=(+s.dataset.mediaAt)+(T-a);if(Math.abs(v.currentTime-want)>0.25)v.currentTime=want;if(playing&&v.paused)v.play().catch(()=>{});if(!playing&&!v.paused)v.pause();}else if(!v.paused)v.pause();}
 for(const w of s.querySelectorAll('.words'))w.style.opacity=T>=+w.dataset.at?1:0;
 for(const x of s.querySelectorAll('[data-show]')){const r=T-a,a2=+x.dataset.show,b2=x.dataset.hide!=null?+x.dataset.hide:1e9;x.style.visibility=r>=a2&&r<b2?'visible':'hidden';}
 const ns=[...s.querySelectorAll('.note')];ns.forEach((n,i)=>{const at=+n.dataset.at,nx=ns[i+1]?+ns[i+1].dataset.at:b;n.style.display=sn&&on&&T>=at&&T<Math.min(nx,at+2.2)?'block':'none';});}
for(const u of document.querySelectorAll('.sub'))u.style.display=ss&&T>=+u.dataset.at&&T<+u.dataset.out?'block':'none';}
function loop(){const n=performance.now();if(playing&&!(au&&!au.paused))t=Math.min(L,t+(n-last)/1000);if(au&&!au.paused)t=au.currentTime;last=n;if(t>=L){playing=false;document.getElementById('play').textContent='Play';}draw();requestAnimationFrame(loop);}
document.getElementById('play').onclick=()=>{playing=!playing;document.getElementById('play').textContent=playing?'Pause':'Play';if(t>=L)t=0;if(au){au.currentTime=t;playing?au.play():au.pause();}};
document.getElementById('seek').oninput=e=>{t=+e.target.value;if(au)au.currentTime=t;};
addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();document.getElementById('play').click();}});
loop();
</script></body></html>`;
}

// ── voice: recorded takes → one file per line, placed on its real length ──────────────────────────

/** Silences in a take, as [start, end] seconds. */
function silences(file, ffmpeg = "ffmpeg") {
  const r = spawnSync(ffmpeg, ["-i", file, "-af", "silencedetect=noise=-40dB:d=0.35", "-f", "null", "-"], { encoding: "utf8" });
  const out = [];
  let start = null;
  for (const m of (r.stderr || "").matchAll(/silence_(start|end): ([\d.]+)/g)) {
    if (m[1] === "start") start = +m[2]; else if (start != null) { out.push([start, +m[2]]); start = null; }
  }
  return out;
}

const duration = (file) => Number(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }).stdout) || 0;

/** Split points: the n-1 longest pauses inside the speech, in time order. */
export function splitPoints(sil, total, n) {
  const inner = sil.filter(([a, b]) => a > 0.05 && b < total - 0.05);
  return inner.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0])).slice(0, n - 1).sort((x, y) => x[0] - y[0]);
}

/** Place lines on their real lengths: keep each planned time, move later only to clear the line before. */
export function placeLines(lines, gap = 0.12) {
  let prev = -Infinity;
  for (const l of lines) {
    if (l.planned == null) l.planned = l.at;
    l.at = Math.round(Math.max(l.planned, prev + gap) * 1000) / 1000;
    prev = l.at + (Number(l.length) || 0);
  }
  return lines;
}

export function voiceFromTakes(dir, takes, ffmpeg = "ffmpeg") {
  const sp = path.join(dir, FILES.sound), sound = readJson(sp), lines = sound.voice?.lines || [];
  const segs = [];
  let li = 0;
  const per = Math.ceil(lines.length / takes.length);
  takes.forEach((take, ti) => {
    const want = ti === takes.length - 1 ? lines.length - li : Math.min(per, lines.length - li);
    const total = duration(take), sil = silences(take, ffmpeg);
    const lead = sil.find(([a]) => a <= 0.05)?.[1] ?? 0, tail = sil.find(([, b]) => b >= total - 0.05)?.[0] ?? total;
    const cuts = splitPoints(sil, total, want);
    if (cuts.length < want - 1) throw new UsageError(`${path.basename(take)}: found ${cuts.length + 1} spoken parts for ${want} lines; record with longer pauses between lines`);
    let from = lead;
    for (const [a, b] of [...cuts, [tail, total]]) { segs.push({ take, from, to: a }); from = b; }
    li += want;
  });
  fs.mkdirSync(path.join(dir, "vo"), { recursive: true });
  lines.forEach((l, i) => {
    const sg = segs[i], a = Math.max(0, sg.from - 0.06), d = sg.to + 0.08 - a, out = path.join(dir, "vo", `${l.id}.wav`);
    const r = spawnSync(ffmpeg, ["-loglevel", "error", "-y", "-ss", String(a), "-t", String(d), "-i", sg.take, "-af",
      `silenceremove=stop_periods=-1:stop_duration=0.32:stop_threshold=-40dB,afade=t=in:d=0.02,areverse,afade=t=in:d=0.05,areverse,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000`, "-ac", "2", out], { encoding: "utf8" });
    if (r.status !== 0) throw new Error(`could not cut line ${l.id}: ${(r.stderr || "").slice(0, 200)}`);
    l.file = `vo/${l.id}.wav`;
    l.length = Math.round(duration(out) * 1000) / 1000;
  });
  placeLines(lines);
  fs.writeFileSync(sp, JSON.stringify(sound, null, 1));
  return lines;
}

// ── CLI ───────────────────────────────────────────────────────────────────────────────────────────

function print(results) {
  for (const f of results) console.log(`${f.status.padEnd(4)} ${f.rule.padEnd(12)} ${f.msg}`);
  const fails = results.filter((f) => f.status === "FAIL").length;
  if (!results.length) console.log("PASS all checks");
  return fails;
}

async function main(argv) {
  const [cmd, slug, step] = argv;
  const opt = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
  const root = path.resolve(opt("--root") || ".");
  if (!cmd || cmd === "--help" || cmd === "-h") {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0].replace(/^#!.*\n\/\*\*\n?/, "").replace(/^ \* ?/gm, ""));
    return 0;
  }
  if (!slug) throw new UsageError("name the film: film-path.mjs <command> <slug>");
  if (cmd === "new") { const d = newFilm(root, slug, opt("--size")); console.log(`started ${path.relative(root, d)}: write brief.md, then check and approve it`); return 0; }
  const dir = filmDir(root, slug);
  if (!fs.existsSync(dir)) throw new UsageError(`no film "${slug}" in ${path.relative(root, path.dirname(dir)) || "."}: run new first`);
  if (cmd === "status") {
    for (const s of stepStatus(dir)) console.log(`${s.step.padEnd(7)} ${s.state}${s.fails ? ` (${s.fails} failing)` : ""}${s.approval ? `  “${s.approval.quote}”${s.approval.auto ? " [auto]" : ""}` : ""}`);
    const next = STEPS.find((s) => !gate(dir, s).open || (FILES[s] && stepStatus(dir).find((x) => x.step === s).state !== "approved"));
    if (next) console.log(`next: ${next}`);
    return 0;
  }
  if (cmd === "check") { if (!step) throw new UsageError("name the step to check"); return print(checkStep(dir, step)) ? 1 : 0; }
  if (cmd === "gate") {
    if (!step) throw new UsageError("name the step you are about to start");
    const g = gate(dir, step);
    if (g.open) { console.log(`open: ${step} may start`); return 0; }
    console.log(`closed: ${step} waits for ${g.blocked.map((b) => `${b.step} (${b.state})`).join(", ")}`);
    return 1;
  }
  if (cmd === "approve") {
    if (!step) throw new UsageError("name the step to approve");
    const out = approve(dir, step, { quote: opt("--quote"), auto: argv.includes("--auto") });
    console.log(out.ok ? `approved ${step}` : `not approved: ${out.why}`);
    return out.ok ? 0 : 1;
  }
  if (cmd === "looks") {
    const lp = path.join(dir, FILES.look);
    if (!fs.existsSync(lp)) throw new UsageError('look.md is not written yet: "## Looks" with 2 to 4 "### " looks, and "## Pick"');
    const md = fs.readFileSync(lp, "utf8"), out = path.join(dir, "looks.html");
    fs.writeFileSync(out, looksHtml(dir, md, opt("--title") || slug));
    console.log(`wrote ${path.relative(root, out)}: ${lookNames(md).map((n) => `${n} (${lookFrames(dir, n).length} frames)`).join(", ")}`);
    return 0;
  }
  if (cmd === "reject") {
    const n = reject(dir, opt("--quote"), opt("--version"));
    console.log(`noted. ${n} rejection(s) since the last approval${n >= MAX_REJECTIONS ? ": stop. Before another version, write down what they all assumed and test it: film-path.mjs premise" : ""}`);
    return 0;
  }
  if (cmd === "premise") { premise(dir, { assumed: opt("--assumed"), test: opt("--test"), instead: opt("--instead") }); console.log("premise recorded: rendering is open again"); return 0; }
  if (cmd === "animatic") {
    const board = readJson(path.join(dir, FILES.board)), sp = path.join(dir, FILES.sound);
    const snd = fs.existsSync(sp) ? readJson(sp) : null;
    let audio = null;
    try { audio = snd ? mixAnimaticAudio(board, snd, dir) : null; } catch (e) { console.error(`[warn] ${e.message}`); }
    const out = path.join(dir, "animatic.html");
    fs.writeFileSync(out, animaticHtml(board, snd, dir, opt("--title") || slug, audio));
    const missing = (snd?.voice?.lines || []).filter((l) => !l.file).length;
    console.log(`wrote ${path.relative(root, out)}${audio ? " with sound" : " (no sound: set music.file and voice lines' file)"}${missing ? `; ${missing} line(s) have no recording yet` : ""}`);
    return 0;
  }
  if (cmd === "voice") {
    const t = opt("--takes");
    if (!t) throw new UsageError("--takes a.wav,b.wav: the recorded takes, in line order");
    const takes = t.split(",").map((f) => path.resolve(dir, f.trim()));
    for (const f of takes) if (!fs.existsSync(f)) throw new UsageError(`no take ${f}`);
    const lines = voiceFromTakes(dir, takes);
    for (const l of lines) console.log(`${String(l.at.toFixed(2)).padStart(6)} +${l.length.toFixed(2)}${l.at - l.planned > 0.01 ? `  (moved ${(l.at - l.planned).toFixed(2)} s later)` : ""}  ${l.text}`);
    return 0;
  }
  if (cmd === "crit") {
    const reviews = fs.readdirSync(dir).filter((f) => /-review\.md$/.test(f)).sort()
      .map((f) => [f.replace(/-review\.md$/, "").replace(/^flow$/, "story-editor").replace(/^ad$/, "art-director").replace(/^motion$/, "motion-designer"), reviewItems(fs.readFileSync(path.join(dir, f), "utf8"))]);
    if (!reviews.length) throw new UsageError("no *-review.md files in the film folder");
    const out = path.join(dir, "decisions.md");
    if (fs.existsSync(out) && !argv.includes("--force")) throw new UsageError("decisions.md already exists (add --force to start it again)");
    fs.writeFileSync(out, decisionsTemplate(reviews));
    console.log(`wrote decisions.md: ${reviews.map(([w, it]) => `${it.length} from ${w}`).join(", ")}`);
    return 0;
  }
  if (cmd === "show") {
    const bp = path.join(dir, FILES.board);
    if (!fs.existsSync(bp)) throw new UsageError("board.json is not written yet");
    const sp = path.join(dir, FILES.sound);
    const board = readJson(bp), snd = fs.existsSync(sp) ? readJson(sp) : null;
    const findings = [...checkBoard(board), ...checkFlow(board, snd), ...(snd ? checkSound(snd, board) : [])];
    const html = storyboardHtml(board, snd, opt("--title") || slug, findings);
    const out = path.join(dir, "storyboard.html");
    fs.writeFileSync(out, html);
    console.log(`wrote ${path.relative(root, out)}`);
    return 0;
  }
  throw new UsageError(`unknown command "${cmd}"`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  main(process.argv.slice(2)).then((c) => process.exit(c), (e) => {
    console.error(`[err] ${e.message}`);
    process.exit(e instanceof UsageError ? 2 : 1);
  });
}
