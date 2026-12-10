#!/usr/bin/env node
/**
 * PERPLEX Studio: real CC0 foley (Freesound), clean music (Pixabay), onset detection, and aligned cue sheets.
 *
 * Subcommands:
 *   node fetch-foley.mjs search "<query>" [--limit 8] [--json]
 *       Search Freesound filtered to Creative Commons 0 (CC0). Prints matches; downloads nothing.
 *
 *   node fetch-foley.mjs foley <soundId-or-url...> --out-dir <dir> [--wav] [--html <page.html>] [--yes]
 *       Verify CC0 licence on each Freesound page and download its public HQ preview MP3.
 *       Always prints the download list first; requires explicit --yes to download.
 *
 *   node fetch-foley.mjs music <pixabay-url...> --out-dir <dir> [--html <page.html>] [--yes]
 *       Inspect Pixabay track pages: reads contentUrl and "Content ID Registered" from ld+json/page,
 *       skips Content-ID-registered tracks, prints the clean list, and downloads only with --yes.
 *
 *   node fetch-foley.mjs onsets <audio-file> [--fps 30] [--threshold 0.35] [--min-gap 0.08] [--json]
 *       Detect transient onset times (seconds and frames) in any audio file via FFmpeg PCM.
 *
 *   node fetch-foley.mjs cue-sheet --spec <hits.json> --out <foley-cues.json> [--fps 30] [--duration <sec>]
 *                                  [--mix <foley.wav>] [--music <track.wav> --mix-out <final.wav>]
 *       Align each sound's detected onset to the requested frame/second, write a JSON cue sheet,
 *       and optionally render the FFmpeg foley track (and music+foley master mix).
 *
 * Rules:
 *   - Never spoofs browser headers to bypass blocks. If a remote server blocks automated fetches,
 *     the script prints the exact page URLs so you can download manually (or inspect saved HTML with --html).
 *   - Downloads always print the list and exit 2 unless --yes is explicitly passed.
 *
 * Exit codes: 0 success / --help, 2 bad arguments or missing --yes confirmation, 1 runtime/network error.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ffmpegPath } from "./engine/ffmpeg.mjs";

export class UsageError extends Error {}

const RATE = 44100;
const HONEST_HEADERS = { accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8" };

function decodeHtml(s) {
  return String(s ?? "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function slug(s) {
  return String(s ?? "audio")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64) || "audio";
}

async function fetchText(url) {
  const res = await fetch(url, { headers: HONEST_HEADERS, redirect: "follow" });
  const text = await res.text();
  if (res.status === 403 || res.status === 429 || /cf-browser-verification|Just a moment\.\.\./i.test(text)) {
    throw new Error(
      `remote server blocked automated access (${res.status}) for ${url}. ` +
      `We never spoof headers to bypass blocks; open the URL in a browser to verify/download manually, ` +
      `or save the page HTML and pass --html <file.html>.`
    );
  }
  if (!res.ok) throw new Error(`GET ${url}: HTTP ${res.status}`);
  return text;
}

// ─────────────────────────────────────────────── Freesound parsing

export function freesoundSearchUrl(query) {
  return `https://freesound.org/search/?q=${encodeURIComponent(query)}&f=${encodeURIComponent('license:"Creative Commons 0"')}`;
}

export function freesoundSoundUrl(idOrUrl) {
  if (/^https?:\/\//i.test(idOrUrl)) return idOrUrl;
  const m = /^(\d+)$/.exec(String(idOrUrl).trim());
  if (!m) throw new UsageError(`invalid Freesound sound ID or URL: ${idOrUrl}`);
  return `https://freesound.org/s/${m[1]}/`;
}

/** Parse Freesound search result HTML for sound IDs, titles, authors, and URLs. */
export function parseFreesoundSearch(html, limit = 8) {
  const seen = new Set();
  const out = [];
  const re = /href="(\/people\/([^/"']+)\/sounds\/(\d+)\/)"[^>]*>([^<]*)</gi;
  let m;
  while ((m = re.exec(html)) && out.length < limit) {
    const [, rel, author, id, rawTitle] = m;
    if (seen.has(id)) continue;
    const title = decodeHtml(rawTitle);
    if (!title || /^download|comments?$/i.test(title)) continue;
    seen.add(id);
    out.push({ id, title, author: decodeHtml(author), url: `https://freesound.org${rel}` });
  }
  // Fallback pattern: /s/<id>/ links
  if (!out.length) {
    const re2 = /href="(https?:\/\/freesound\.org)?(\/s\/(\d+)\/)"[^>]*>([^<]*)</gi;
    while ((m = re2.exec(html)) && out.length < limit) {
      const [, , rel, id, rawTitle] = m;
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({ id, title: decodeHtml(rawTitle) || `sound-${id}`, author: "", url: `https://freesound.org${rel}` });
    }
  }
  return out;
}

/** Parse a Freesound sound page: verify CC0 licence and locate the public HQ preview MP3 URL. */
export function parseFreesoundSoundPage(html, pageUrl = "") {
  const cc0Url = /creativecommons\.org\/publicdomain\/zero\/1\.0/i.test(html);
  const cc0Label = /Creative Commons 0|CC0 1\.0/i.test(html);
  const nonCc0 = /creativecommons\.org\/licenses\/(by|by-nc|sampling)/i.test(html);
  const isCc0 = (cc0Url || cc0Label) && !nonCc0;

  const hqMatch =
    /https:\/\/cdn\.freesound\.org\/previews\/\d+\/\d+_\d+-hq\.mp3/i.exec(html) ||
    /data-mp3=["'](https?:\/\/[^"']+-hq\.mp3)["']/i.exec(html) ||
    /property=["']og:audio["'][^>]*content=["'](https?:\/\/[^"']+\.mp3)["']/i.exec(html) ||
    /content=["'](https?:\/\/[^"']+\.mp3)["'][^>]*property=["']og:audio["']/i.exec(html);
  const previewUrl = hqMatch ? (hqMatch[1] || hqMatch[0]) : null;

  const titleMatch =
    /property=["']og:title["'][^>]*content=["']([^"']+)["']/i.exec(html) ||
    /<title>([^<]+)<\/title>/i.exec(html);
  const title = decodeHtml((titleMatch?.[1] || "").replace(/\s+by\s+.*$/i, "").replace(/^Freesound\s*-\s*/i, ""));

  const authorMatch =
    /\/people\/([^/"']+)\/sounds\/\d+\//i.exec(html) ||
    /by\s+([^<|]+?)\s*(?:\||$)/i.exec(titleMatch?.[1] || "");
  const author = decodeHtml(authorMatch?.[1] || "");

  const idMatch =
    /\/sounds\/(\d+)\//i.exec(html) ||
    /\/(\d+)(?:_\d+)?-hq\.mp3/i.exec(previewUrl || "") ||
    /\/s\/(\d+)\/?/i.exec(pageUrl);
  const id = idMatch ? idMatch[1] : "";

  return {
    id,
    title: title || (id ? `freesound-${id}` : "freesound"),
    author,
    pageUrl,
    isCc0,
    license: isCc0 ? "CC0 1.0 (verified on sound page)" : nonCc0 ? "Non-CC0 Creative Commons (rejected)" : "Unknown / unverified (rejected)",
    previewUrl,
  };
}

// ─────────────────────────────────────────────── Pixabay ld+json parsing

/** Extract all JSON-LD blocks from an HTML page. */
export function extractJsonLd(html) {
  const blocks = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    try {
      const parsed = JSON.parse(m[1].trim());
      if (Array.isArray(parsed)) blocks.push(...parsed);
      else if (Array.isArray(parsed?.["@graph"])) blocks.push(...parsed["@graph"]);
      else if (parsed && typeof parsed === "object") blocks.push(parsed);
    } catch {}
  }
  return blocks;
}

/** Parse a Pixabay track page: extract contentUrl, title, artist, and Content ID registration status. */
export function parsePixabayTrackPage(html, pageUrl = "") {
  const ld = extractJsonLd(html);
  const rec =
    ld.find((x) => x && typeof x === "object" && (x.contentUrl || x.audio?.contentUrl)) ||
    ld.find((x) => /MusicRecording|AudioObject/i.test(String(x?.["@type"] ?? ""))) ||
    null;

  const contentUrl = rec?.contentUrl || rec?.audio?.contentUrl || null;
  const title = decodeHtml(rec?.name || (/<title>([^<]+)<\/title>/i.exec(html)?.[1] || "").replace(/\s*\|.*$/, ""));
  const artist = decodeHtml(
    typeof rec?.byArtist === "string"
      ? rec.byArtist
      : rec?.byArtist?.name || (typeof rec?.author === "string" ? rec.author : rec?.author?.name || "")
  );

  const ldText = JSON.stringify(rec ?? ld);
  const explicitNoCid = /no content id|not content id registered|"contentIdRegistered"\s*:\s*false|"isContentId"\s*:\s*false/i.test(ldText + "\n" + html);
  const hasCid =
    !explicitNoCid &&
    (/Content ID Registered|"contentIdRegistered"\s*:\s*true|"isContentId"\s*:\s*true|"content_id"\s*:\s*true/i.test(ldText) ||
      /Content ID Registered/i.test(html));

  return {
    title: title || slug(pageUrl),
    artist,
    pageUrl,
    contentUrl,
    contentIdRegistered: hasCid,
    license: hasCid ? "Pixabay (Content ID Registered — skipped)" : "Pixabay Content License (no Content ID detected)",
  };
}

// ─────────────────────────────────────────────── Onset detection (FFmpeg PCM)

/** Decode any audio file to mono 44.1 kHz Float32Array via FFmpeg. */
export function decodeAudioMono(filePath, rate = RATE) {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) throw new UsageError(`audio file not found: ${filePath}`);
  const r = spawnSync(ffmpegPath(), ["-v", "error", "-i", abs, "-vn", "-ac", "1", "-ar", String(rate), "-f", "s16le", "-"], {
    maxBuffer: 1 << 28,
    windowsHide: true,
  });
  if (r.error || r.status !== 0 || !r.stdout?.length) {
    throw new Error(`FFmpeg could not decode ${filePath}: ${String(r.stderr || r.error?.message || "").trim()}`);
  }
  const s16 = new Int16Array(r.stdout.buffer, r.stdout.byteOffset, Math.floor(r.stdout.length / 2));
  const out = new Float32Array(s16.length);
  for (let i = 0; i < s16.length; i++) out[i] = s16[i] / 32768;
  return { pcm: out, rate, durationSec: out.length / rate };
}

/** Detect transient onsets in a mono Float32Array PCM buffer. */
export function detectOnsetsPcm(pcm, rate = RATE, { threshold = 0.35, minGapSec = 0.08, fps = 30 } = {}) {
  const hop = Math.max(1, Math.round(rate * 0.01)); // 10 ms resolution
  const n = Math.floor(pcm.length / hop);
  if (n < 2) return { primarySec: 0, primaryFrame: 0, onsets: [], durationSec: pcm.length / rate };

  const strength = new Float64Array(n);
  let prevLog = 0;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    let e = 0;
    let hi = 0;
    const base = i * hop;
    for (let j = 0; j < hop; j++) {
      const s = pcm[base + j];
      e += s * s;
      const d = s - (base + j > 0 ? pcm[base + j - 1] : 0);
      hi += d * d;
    }
    const lv = Math.log1p((e + hi * 2.0) * 800 / hop);
    const flux = Math.max(0, lv - prevLog);
    prevLog = lv;
    strength[i] = flux;
    if (flux > peak) peak = flux;
  }

  if (peak < 1e-6) return { primarySec: 0, primaryFrame: 0, onsets: [], durationSec: pcm.length / rate };

  const minGapFrames = Math.max(1, Math.round(minGapSec / 0.01));
  const onsets = [];
  let lastIdx = -minGapFrames;
  for (let i = 0; i < n; i++) {
    const norm = strength[i] / peak;
    if (norm < threshold) continue;
    const prev = i > 0 ? strength[i - 1] : 0;
    const next = i + 1 < n ? strength[i + 1] : 0;
    if (strength[i] >= prev && strength[i] >= next && i - lastIdx >= minGapFrames) {
      const sec = Math.round((i * hop / rate) * 1000) / 1000;
      onsets.push({ sec, frame: Math.round(sec * fps), strength: Math.round(norm * 1000) / 1000 });
      lastIdx = i;
    }
  }
  const primary = onsets[0] ?? { sec: 0, frame: 0, strength: 0 };
  return { primarySec: primary.sec, primaryFrame: primary.frame, onsets, durationSec: Math.round((pcm.length / rate) * 1000) / 1000 };
}

export function detectOnsetsFile(filePath, opts = {}) {
  const { pcm, rate } = decodeAudioMono(filePath);
  return detectOnsetsPcm(pcm, rate, opts);
}

// ─────────────────────────────────────────────── Cue sheet & FFmpeg mixing

/** Build an onset-aligned foley cue sheet from a hits spec. */
export function buildCueSheet(spec, baseDir = process.cwd(), { fps: fpsOverride, durationSec: durOverride } = {}) {
  const fps = Number(fpsOverride ?? spec.fps ?? 30);
  if (!(fps > 0)) throw new UsageError("fps must be positive");
  const hits = Array.isArray(spec) ? spec : Array.isArray(spec.hits) ? spec.hits : [];
  if (!hits.length) throw new UsageError("spec must contain a non-empty 'hits' array");

  const onsetCache = new Map();
  const cues = hits.map((h, i) => {
    if (!h.file) throw new UsageError(`hit #${i + 1} is missing 'file'`);
    const absFile = path.isAbsolute(h.file) ? h.file : path.resolve(baseDir, h.file);
    if (!fs.existsSync(absFile)) throw new UsageError(`hit #${i + 1}: audio file not found: ${h.file}`);

    let onsetSec;
    if (h.onsetSec != null) {
      onsetSec = Number(h.onsetSec);
    } else {
      if (!onsetCache.has(absFile)) onsetCache.set(absFile, detectOnsetsFile(absFile, { fps }).primarySec);
      onsetSec = onsetCache.get(absFile);
    }
    const targetSec = h.sec != null ? Number(h.sec) : h.frame != null ? Number(h.frame) / fps : NaN;
    if (!Number.isFinite(targetSec) || targetSec < 0) throw new UsageError(`hit #${i + 1} needs a non-negative 'frame' or 'sec'`);
    const startSec = Math.max(0, Math.round((targetSec - onsetSec) * 1000) / 1000);
    return {
      label: h.label || path.basename(absFile, path.extname(absFile)),
      file: absFile,
      targetFrame: h.frame != null ? Number(h.frame) : Math.round(targetSec * fps),
      targetSec: Math.round(targetSec * 1000) / 1000,
      onsetSec: Math.round(onsetSec * 1000) / 1000,
      startSec,
      volume: h.volume != null ? Number(h.volume) : 1.0,
    };
  });

  const maxTarget = Math.max(...cues.map((c) => c.targetSec)) + 1.5;
  const durationSec = Number(durOverride ?? spec.durationSec ?? Math.ceil(maxTarget * 100) / 100);
  return { fps, durationSec, cues };
}

/** Render an aligned cue sheet into a 48 kHz WAV via FFmpeg (and optionally mix with a music track). */
export function mixCueSheet(sheet, { foleyOut, musicPath, mixOut, musicVolume = 0.7 } = {}) {
  if (!sheet.cues.length) throw new UsageError("cue sheet has no cues");
  const absFoley = path.resolve(foleyOut);
  fs.mkdirSync(path.dirname(absFoley), { recursive: true });
  const args = ["-loglevel", "error", "-y"];
  for (const c of sheet.cues) args.push("-i", c.file);
  const fl = sheet.cues.map((c, i) => {
    const ms = Math.round(c.startSec * 1000);
    return `[${i}]adelay=${ms}|${ms},volume=${c.volume}[a${i}]`;
  });
  fl.push(`${sheet.cues.map((_, i) => `[a${i}]`).join("")}amix=inputs=${sheet.cues.length}:normalize=0,apad=whole_dur=${sheet.durationSec},atrim=0:${sheet.durationSec}[o]`);
  args.push("-filter_complex", fl.join(";"), "-map", "[o]", "-ar", "48000", absFoley);
  const r = spawnSync(ffmpegPath(), args, { encoding: "utf8", windowsHide: true });
  if (r.error || r.status !== 0) throw new Error(`FFmpeg foley mix failed: ${(r.stderr || r.error?.message || "").trim()}`);

  let absMix = null;
  if (musicPath && mixOut) {
    const absMusic = path.resolve(musicPath);
    if (!fs.existsSync(absMusic)) throw new UsageError(`music track not found: ${musicPath}`);
    absMix = path.resolve(mixOut);
    fs.mkdirSync(path.dirname(absMix), { recursive: true });
    const r2 = spawnSync(
      ffmpegPath(),
      [
        "-loglevel", "error", "-y",
        "-i", absMusic, "-i", absFoley,
        "-filter_complex", `[0]volume=${musicVolume}[m];[m][1]amix=inputs=2:normalize=0,alimiter=limit=0.9[o]`,
        "-map", "[o]", "-ar", "48000", absMix,
      ],
      { encoding: "utf8", windowsHide: true }
    );
    if (r2.error || r2.status !== 0) throw new Error(`FFmpeg master mix failed: ${(r2.stderr || r2.error?.message || "").trim()}`);
  }
  return { foleyOut: absFoley, mixOut: absMix };
}

// ─────────────────────────────────────────────── CLI

function parseFlags(argv) {
  const flags = {};
  const pos = [];
  const multi = new Set(["html"]);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--yes" || a === "--json" || a === "--wav" || a === "--help" || a === "-h") {
      flags[a.replace(/^-+/, "")] = true;
    } else if (a.startsWith("--")) {
      const k = a.slice(2);
      const v = argv[i + 1];
      if (v == null || v.startsWith("--")) throw new UsageError(`${a} needs a value`);
      if (multi.has(k)) (flags[k] ??= []).push(v);
      else flags[k] = v;
      i++;
    } else {
      pos.push(a);
    }
  }
  return { flags, pos };
}

async function downloadFile(url, dest) {
  const res = await fetch(url, { headers: HONEST_HEADERS, redirect: "follow" });
  if (res.status === 403 || res.status === 429) {
    throw new Error(`download blocked (${res.status}) for ${url}. Open it manually in a browser (we never spoof headers).`);
  }
  if (!res.ok) throw new Error(`GET ${url}: HTTP ${res.status}`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
}

export async function runCli(argv = process.argv.slice(2)) {
  try {
    const { flags, pos } = parseFlags(argv);
    if (flags.help || flags.h || !pos.length) {
      console.log(
        fs.readFileSync(fileURLToPath(import.meta.url), "utf8")
          .split("*/")[0]
          .replace(/^#!.*\n\/\*\*\n?/, "")
          .replace(/^ \* ?/gm, "")
      );
      return (process.exitCode = flags.help || flags.h ? 0 : 2);
    }

    const [cmd, ...rest] = pos;

    if (cmd === "search") {
      const query = rest.join(" ").trim();
      if (!query) throw new UsageError('search needs a query: fetch-foley.mjs search "rubber stamp"');
      const limit = flags.limit ? Number(flags.limit) : 8;
      const url = freesoundSearchUrl(query);
      const html = flags.html?.[0] ? fs.readFileSync(flags.html[0], "utf8") : await fetchText(url);
      const hits = parseFreesoundSearch(html, limit);
      if (flags.json) {
        console.log(JSON.stringify({ query, url, hits }, null, 2));
      } else {
        console.log(`Freesound CC0 search: ${url}`);
        if (!hits.length) console.log("No matches parsed.");
        for (const h of hits) console.log(`  ${h.id.padEnd(8)} ${h.title} (${h.author || "unknown"})  ${h.url}`);
      }
      return (process.exitCode = 0);
    }

    if (cmd === "foley") {
      const htmlFiles = flags.html ?? [];
      const targets = rest.length ? rest : htmlFiles;
      if (!targets.length) throw new UsageError("foley needs one or more Freesound IDs/URLs (or --html <file>)");
      const outDir = path.resolve(flags["out-dir"] ?? "sfx/freesound");
      const items = [];
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        let html, pageUrl;
        if (htmlFiles[i]) {
          html = fs.readFileSync(htmlFiles[i], "utf8");
          pageUrl = rest[i] ? freesoundSoundUrl(rest[i]) : htmlFiles[i];
        } else {
          pageUrl = freesoundSoundUrl(t);
          html = await fetchText(pageUrl);
        }
        const info = parseFreesoundSoundPage(html, pageUrl);
        items.push(info);
      }

      const okItems = [];
      for (const it of items) {
        if (!it.isCc0) {
          console.log(`SKIP [not CC0]: ${it.id || it.title} — ${it.license} (${it.pageUrl})`);
          continue;
        }
        if (!it.previewUrl) {
          console.log(`SKIP [no HQ preview]: ${it.id || it.title} (${it.pageUrl})`);
          continue;
        }
        const dest = path.join(outDir, `${it.id || slug(it.title)}.mp3`);
        okItems.push({ ...it, dest });
      }

      console.log(`\nFreesound CC0 download list (${okItems.length} verified):`);
      for (const it of okItems) {
        console.log(`  - [${it.id}] ${it.title} by ${it.author || "unknown"} | ${it.license}`);
        console.log(`    ${it.previewUrl} -> ${it.dest}`);
      }
      if (!okItems.length) throw new Error("no verified CC0 sounds with public HQ previews to download");
      if (!flags.yes) {
        console.error("\nNothing downloaded. Review the list above and re-run with --yes to download.");
        return (process.exitCode = 2);
      }

      const credits = [];
      for (const it of okItems) {
        await downloadFile(it.previewUrl, it.dest);
        const onset = detectOnsetsFile(it.dest, { fps: Number(flags.fps ?? 30) });
        let wavPath = null;
        if (flags.wav) {
          wavPath = it.dest.replace(/\.mp3$/i, ".wav");
          const r = spawnSync(ffmpegPath(), ["-loglevel", "error", "-y", "-i", it.dest, "-ar", "48000", wavPath], { encoding: "utf8", windowsHide: true });
          if (r.status !== 0) throw new Error(`FFmpeg wav convert failed for ${it.dest}: ${r.stderr}`);
        }
        credits.push({ id: it.id, title: it.title, author: it.author, license: it.license, pageUrl: it.pageUrl, previewUrl: it.previewUrl, file: path.basename(it.dest), onsetSec: onset.primarySec });
        console.log(`PASS: downloaded ${it.dest} (onset ${onset.primarySec}s)${wavPath ? ` + ${wavPath}` : ""}`);
      }
      fs.writeFileSync(path.join(outDir, "CREDITS.json"), JSON.stringify(credits, null, 2));
      return (process.exitCode = 0);
    }

    if (cmd === "music") {
      const htmlFiles = flags.html ?? [];
      const targets = rest.length ? rest : htmlFiles;
      if (!targets.length) throw new UsageError("music needs one or more Pixabay track URLs (or --html <file>)");
      const outDir = path.resolve(flags["out-dir"] ?? "music/pixabay");
      const items = [];
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        let html, pageUrl;
        if (htmlFiles[i]) {
          html = fs.readFileSync(htmlFiles[i], "utf8");
          pageUrl = rest[i] || htmlFiles[i];
        } else {
          pageUrl = t;
          html = await fetchText(pageUrl);
        }
        items.push(parsePixabayTrackPage(html, pageUrl));
      }

      const clean = [];
      for (const it of items) {
        if (it.contentIdRegistered) {
          console.log(`SKIP [Content ID Registered]: ${it.title} by ${it.artist || "unknown"} (${it.pageUrl})`);
          continue;
        }
        if (!it.contentUrl) {
          console.log(`SKIP [no contentUrl in ld+json]: ${it.title} (${it.pageUrl})`);
          continue;
        }
        const ext = path.extname(new URL(it.contentUrl).pathname) || ".mp3";
        const dest = path.join(outDir, `${slug(it.title)}${ext}`);
        clean.push({ ...it, dest });
      }

      console.log(`\nPixabay music download list (${clean.length} clean, Content-ID free):`);
      for (const it of clean) {
        console.log(`  - ${it.title} by ${it.artist || "unknown"} | ${it.license}`);
        console.log(`    ${it.contentUrl} -> ${it.dest}`);
      }
      if (!clean.length) throw new Error("no clean (non-Content-ID) Pixabay tracks with contentUrl found");
      if (!flags.yes) {
        console.error("\nNothing downloaded. Review the list above and re-run with --yes to download.");
        return (process.exitCode = 2);
      }

      const meta = [];
      for (const it of clean) {
        await downloadFile(it.contentUrl, it.dest);
        meta.push({ title: it.title, artist: it.artist, license: it.license, contentIdRegistered: false, pageUrl: it.pageUrl, contentUrl: it.contentUrl, file: path.basename(it.dest) });
        console.log(`PASS: downloaded ${it.dest}`);
      }
      fs.writeFileSync(path.join(outDir, "music-licence.json"), JSON.stringify(meta, null, 2));
      return (process.exitCode = 0);
    }

    if (cmd === "onsets") {
      const audioFile = rest[0];
      if (!audioFile) throw new UsageError("onsets needs an audio file: fetch-foley.mjs onsets stamp.mp3");
      const fps = Number(flags.fps ?? 30);
      const threshold = Number(flags.threshold ?? 0.35);
      const minGapSec = Number(flags["min-gap"] ?? 0.08);
      const r = detectOnsetsFile(audioFile, { fps, threshold, minGapSec });
      if (flags.json) {
        console.log(JSON.stringify({ file: path.resolve(audioFile), fps, ...r }, null, 2));
      } else {
        console.log(`PASS: ${path.basename(audioFile)} (${r.durationSec}s) — primary onset at ${r.primarySec}s (frame ${r.primaryFrame} @ ${fps} fps)`);
        for (const o of r.onsets.slice(0, 12)) console.log(`  ${o.sec.toFixed(3)}s  frame ${String(o.frame).padStart(4)}  strength ${o.strength}`);
      }
      return (process.exitCode = 0);
    }

    if (cmd === "cue-sheet") {
      const specPath = flags.spec ?? rest[0];
      const outPath = flags.out;
      if (!specPath || !outPath) throw new UsageError("cue-sheet requires --spec <hits.json> --out <foley-cues.json>");
      const absSpec = path.resolve(specPath);
      if (!fs.existsSync(absSpec)) throw new UsageError(`spec file not found: ${specPath}`);
      const spec = JSON.parse(fs.readFileSync(absSpec, "utf8").replace(/^\uFEFF/, ""));
      const sheet = buildCueSheet(spec, path.dirname(absSpec), {
        fps: flags.fps ? Number(flags.fps) : undefined,
        durationSec: flags.duration ? Number(flags.duration) : undefined,
      });
      const absOut = path.resolve(outPath);
      fs.mkdirSync(path.dirname(absOut), { recursive: true });
      fs.writeFileSync(absOut, JSON.stringify(sheet, null, 2) + "\n");
      console.log(`PASS: wrote ${sheet.cues.length} onset-aligned cues (${sheet.durationSec}s @ ${sheet.fps} fps) -> ${absOut}`);
      if (flags.mix) {
        const res = mixCueSheet(sheet, { foleyOut: flags.mix, musicPath: flags.music, mixOut: flags["mix-out"] });
        console.log(`PASS: mixed foley -> ${res.foleyOut}${res.mixOut ? ` + master -> ${res.mixOut}` : ""}`);
      }
      return (process.exitCode = 0);
    }

    throw new UsageError(`unknown command "${cmd}". Commands: search, foley, music, onsets, cue-sheet`);
  } catch (e) {
    console.error(e instanceof UsageError ? `[err] ${e.message}` : `[fail] ${e.message}`);
    return (process.exitCode = e instanceof UsageError ? 2 : 1);
  }
}

const real = (f) => { try { return fs.realpathSync(f); } catch { return path.resolve(f); } };
const isMain = Boolean(process.argv[1]) && real(process.argv[1]) === real(fileURLToPath(import.meta.url));
if (isMain) await runCli();
