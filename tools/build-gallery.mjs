#!/usr/bin/env node
// Rebuilds gallery assets from code in film/src/showcase into the website repo's gallery/media folder.
//
//   cd film && npm install && cd ..   (react, react-dom, esbuild: films render on PERPLEX Render, engine/)
//   node tools/build-gallery.mjs [--out "../PERPLEX WEB/docs/gallery/media"] [filter...]
//   node tools/build-gallery.mjs tessel halden
//
// Needs FFmpeg on PATH. The Halden 3D plates in film/public/showcase/halden were captured
// from templates/threejs-studio/index.html (?t=..&cam=..&hud=0) with a headless browser.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Renderer } from "../engine/render.mjs";

const here = path.dirname(fs.realpathSync(fileURLToPath(import.meta.url)));
const root = path.resolve(here, "..");
const filmDir = path.join(root, "film");

const rawArgs = process.argv.slice(2);
let outArg = process.env.GALLERY_OUT || null;
const filters = [];
for (let i = 0; i < rawArgs.length; i++) {
  if (rawArgs[i] === "--out" && rawArgs[i + 1]) {
    outArg = rawArgs[++i];
  } else {
    filters.push(rawArgs[i]);
  }
}
const media = outArg ? path.resolve(root, outArg) : path.resolve(root, "../PERPLEX WEB/docs/gallery/media");

/** still: frame to export as .webp; video: also export .mp4 (with audio if the composition has it). */
const PIECES = [
  { name: "halden-poster-dark", id: "HaldenPosterDark", still: 0 },
  { name: "halden-poster-light", id: "HaldenPosterLight", still: 0 },
  { name: "halden-film", id: "HaldenFilm", still: 345, video: true, strip: [40, 100, 125, 160, 200, 262, 300, 340, 430] },
  { name: "linden-reel", id: "LindenReel", still: 150, video: true, strip: [20, 70, 150, 215, 260, 330, 380, 440, 480, 580] },
  { name: "linden-cover", id: "LindenCover", still: 0 },
  { name: "linden-plan", id: "LindenPlan", still: 0 },
  { name: "pelloway-explainer", id: "PellowayExplainer", still: 680, video: true, voice: "pelloway", strip: [10, 70, 120, 180, 250, 300, 380, 490, 580, 680, 735, 860] },
  { name: "pelloway-ad", id: "PellowayAd", still: 0 },
  { name: "sandlark-reel", id: "SandlarkReel", still: 20, video: true, long: 1920, voice: "sandlark", strip: [10, 85, 108, 130, 180, 240, 262, 300, 345, 470] },
  { name: "sandlark-ticket", id: "SandlarkTicket", still: 0 },
  { name: "spokewell-reel", id: "SpokewellReel", still: 20, video: true, concurrency: 2, strip: [20, 75, 130, 200, 235, 270, 310, 355, 470] },
  { name: "brask-reel", id: "BraskReel", still: 120, video: true, strip: [10, 70, 100, 125, 160, 230, 262, 300, 345, 420, 500] },
  { name: "brask-poster", id: "BraskPoster", still: 0 },
  { name: "oro-poster", id: "OroPoster", still: 89, video: true },
  { name: "oro-menu", id: "OroMenu", still: 59 },
  { name: "oro-order", id: "OroOrder", still: 59 },
  { name: "volt-reel", id: "VoltReel", still: 120, video: true, strip: [40, 75, 130, 200, 255, 300, 345, 400, 470] },
  { name: "ninth-room-01", id: "NinthRoom01", still: 89, video: true },
  { name: "ninth-room-02", id: "NinthRoom02", still: 89 },
  { name: "ninth-room-03", id: "NinthRoom03", still: 89 },
  { name: "ninth-room-teaser", id: "NinthRoomTeaser", still: 120, video: true, strip: [20, 70, 82, 120, 165, 180, 205, 260] },
  { name: "ledgerly-trailer", id: "LedgerlyTrailer", still: 218, video: true, strip: [55, 110, 160, 200, 230, 285] },
  { name: "ledgerly-ad", id: "LedgerlyAd", still: 0 },
  { name: "halo-ad", id: "HaloAd", still: 0 },
  { name: "halo-reel", id: "HaloReel", still: 330, video: true, strip: [20, 60, 120, 165, 200, 250, 330, 400] },
  { name: "tessel-launch", id: "TesselLaunch", still: 330, video: true, strip: [30, 70, 140, 230, 300, 340, 400, 470, 560] },
  { name: "tessel-card", id: "TesselCard", still: 0 },
  { name: "veyra-01-hero", id: "VeyraHero", still: 120, video: true },
  { name: "veyra-02-ingredients", id: "VeyraIngredients", still: 0 },
  { name: "veyra-03-ritual", id: "VeyraRitual", still: 0 },
  { name: "veyra-04-results", id: "VeyraResults", still: 0 },
  { name: "veyra-05-shop", id: "VeyraShop", still: 0 },
  { name: "ferro-preview", id: "FerroPreview", still: 290, video: true, strip: [20, 100, 175, 240, 330, 400, 462, 560] },
  { name: "ferro-shot-1", id: "FerroShot1", still: 0 },
  { name: "ferro-shot-2", id: "FerroShot2", still: 0 },
  { name: "ferro-shot-3", id: "FerroShot3", still: 0 },
  { name: "perplex-launch", id: "PerplexLaunch", still: 620, video: true, strip: [30, 120, 210, 270, 330, 390, 460, 520, 620] },
  // Product Hunt hero film (16:9, 48 s, 1440 frames, one beat = 12 frames), the gallery's featured piece.
  // still = the settled end card (beat 112); strip = one frame per section: hook, asks, picker, build,
  // critic, result, range x2, end card. Check them against the final cut.
  { name: "perplex-ph", id: "PerplexPH", still: 1344, video: true, strip: [48, 168, 360, 600, 720, 840, 1032, 1176, 1344] },
];

const selected = PIECES.filter((p) => !filters.length || filters.some((f) => p.name.includes(f)));
if (!selected.length) {
  console.error(`No gallery piece matches ${filters.join(", ")}`);
  process.exit(2);
}

// 1. Soundtracks are generated, not stored: studio-sfx renders each cue sheet deterministically.
const sfx = path.join(root, ".agents/skills/perplex-studio/scripts/studio-sfx.mjs");
for (const brand of ["halden", "volt", "ledgerly", "launch", "halo", "tessel", "ferro", "ninth", "brask", "linden", "pelloway", "sandlark", "spokewell"]) {
  const dir = path.join(filmDir, "public/showcase", brand);
  execFileSync(process.execPath, [sfx, "--cue-sheet", path.join(dir, "audio-cues.json"), "--out", path.join(dir, "soundtrack.wav")], { stdio: "inherit" });
  // layer.mjs: real recorded parts (studio-beat) under the piece's own score, never instead of it
  const layer = path.join(dir, "layer.mjs");
  if (fs.existsSync(layer)) {
    const synth = path.join(dir, "soundtrack-synth.wav");
    const parts = path.join(dir, "soundtrack-layer.wav");
    fs.renameSync(path.join(dir, "soundtrack.wav"), synth);
    execFileSync(process.execPath, [path.join(path.dirname(sfx), "studio-beat.mjs"), "render", layer, "--out", parts], { stdio: "inherit" });
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", synth, "-i", parts, "-filter_complex", "[1]volume=0.5[d];[0][d]amix=inputs=2:normalize=0,acompressor=threshold=0.25:ratio=2.5:attack=8:release=120:makeup=1.3,alimiter=limit=0.89", "-ar", "44100", "-c:a", "pcm_s16le", path.join(dir, "soundtrack.wav")]);
    fs.rmSync(synth); fs.rmSync(parts);
    console.log(`layer  ${brand}: real parts mixed under the score`);
  }
}

// The Product Hunt film: a real-sample score (studio-beat) with the boss2 narrator mixed in. The spoken clips are
// cached locally in ph-hero/voice, so no voice model runs; the brand voice comes from PERPLEX HQ.
{
  const dir = path.join(filmDir, "public/showcase/ph-hero");
  const music = path.join(dir, "score.wav");
  execFileSync(process.execPath, [path.join(path.dirname(sfx), "studio-beat.mjs"), "render", path.join(dir, "score.mjs"), "--out", music], { stdio: "inherit" });
  const brand = process.env.PERPLEX_HQ_BRAND ?? path.resolve(root, "../PERPLEX HQ/content-studio/brand");
  execFileSync(process.execPath, [path.join(path.dirname(sfx), "studio-voice.mjs"), "make", path.join(dir, "voiceover.json"), "--music", music, "--brand", brand, "--out", path.join(dir, "soundtrack.wav")], { stdio: "inherit" });
  fs.rmSync(music);
}

// 3D sets load the same three.js the skill ships.
fs.cpSync(path.join(root, ".agents/skills/perplex-studio/templates/threejs-studio/vendor"), path.join(filmDir, "public/3d/vendor"), { recursive: true });

// 2. One bundle for every composition.
fs.mkdirSync(media, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "studio-gallery-"));
console.log("Bundling showcase entry...");
const entry = path.join(filmDir, "src/showcase/index.ts");
const renderer = new Renderer({ publicDir: path.join(filmDir, "public") });
const comps = Object.fromEntries((await renderer.list(entry)).map((c) => [c.id, c]));

const ff = (args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: "inherit" });

for (const piece of selected) {
  const composition = comps[piece.id];
  if (!composition) throw new Error(`no composition ${piece.id}`);
  const png = path.join(tmp, `${piece.name}.png`);
  const { shots: [shot] } = await renderer.stills({ entry, comp: piece.id, frames: [piece.still] });
  fs.writeFileSync(png, shot.buffer);
  ff(["-i", png, "-c:v", "libwebp", "-quality", "84", path.join(media, `${piece.name}.webp`)]);
  console.log(`still  ${piece.name}.webp`);

  if (piece.video && !process.env.STILLS_ONLY) {
    const raw = path.join(tmp, `${piece.name}.mp4`);
    const mixWav = path.join(tmp, `${piece.name}-mix.wav`);
    await renderer.render({ entry, comp: piece.id, out: raw, crf: 18, workers: Number(process.env.CONCURRENCY) || piece.concurrency || undefined, mixOut: mixWav });
    // audio from the uncompressed mix: re-encoding the raw file's AAC stacked a second encoder delay (about 44 ms late)
    const audioIn = fs.existsSync(mixWav) ? ["-i", mixWav, "-map", "0:v", "-map", "1:a"] : [];
    // Web delivery: cap the long edge at 1280, CRF 26, AAC 128k, moov atom up front for instant playback.
    const long = piece.long ?? 1280; // saturated red on blue needs full size: video halves colour resolution
    const scale = composition.width >= composition.height ? `scale=${long}:-2` : `scale=-2:${long}`;
    ff(["-i", raw, ...audioIn, "-vf", `${scale}:in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p`, "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-pix_fmt", "yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", path.join(media, `${piece.name}.mp4`)]);
    console.log(`video  ${piece.name}.mp4`);
    if (piece.voice) {
      // Same picture with the narrated mix. The spoken clips are committed, so no voice model is needed here.
      const dir = path.join(filmDir, "public/showcase", piece.voice);
      const mixed = path.join(tmp, `${piece.name}-voice.wav`);
      execFileSync(process.execPath, [path.join(path.dirname(sfx), "studio-voice.mjs"), "make", path.join(dir, "voiceover.json"), "--music", path.join(dir, "soundtrack.wav"), "--brand", dir, "--out", mixed], { stdio: "inherit" });
      ff(["-i", path.join(media, `${piece.name}.mp4`), "-i", mixed, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", path.join(media, `${piece.name}-voice.mp4`)]);
      console.log(`voice  ${piece.name}-voice.mp4`);
    }
    if (piece.strip) {
      // Contact strip: one frame per scene, side by side.
      const sel = piece.strip.map((n) => `eq(n\\,${n})`).join("+");
      ff(["-i", raw, "-vf", `select='${sel}',scale=360:-1,tile=${piece.strip.length}x1:padding=12:color=0x0d0d0c`, "-frames:v", "1", "-fps_mode", "vfr", "-c:v", "libwebp", "-quality", "84", path.join(media, `${piece.name}-strip.webp`)]);
      console.log(`strip  ${piece.name}-strip.webp`);
    }
  }
}

// 3. The raw 3D turntable (Three.js template output) goes in as its own piece.
if (!filters.length || filters.some((f) => "halden-turntable".includes(f))) {
  ff(["-i", path.join(filmDir, "public/showcase/halden/turntable.mp4"), "-vf", "scale=1280:-2", "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", path.join(media, "halden-turntable.mp4")]);
  ff(["-i", path.join(filmDir, "public/showcase/halden/macro.jpg"), "-c:v", "libwebp", "-quality", "84", path.join(media, "halden-turntable.webp")]);
}

await renderer.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`Gallery media written to ${media}`);
