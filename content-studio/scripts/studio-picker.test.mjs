import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  buildBrandArtifacts,
  computeContrastRatio,
  NO_PROPOSALS_MESSAGE,
  parseArgs,
  PREVIEW_CSP,
  renderPickerHtml,
  resolveMediaPath,
  startPickerServer,
} from "./studio-picker.mjs";

const PICKER = path.join(path.dirname(fileURLToPath(import.meta.url)), "studio-picker.mjs");

/** Directions without previews, like absorb-brand's detected brand. */
const PLAIN_PROPOSALS = {
  brandName: "Heel & Sole",
  directions: [
    { id: "keep", name: "Keep your current brand", idea: "Exact colours and fonts.", recommended: true, palette: { paper: "#F4EFE6", ink: "#1B1712", accent: "#B4532A" } },
    { id: "dark", name: "Dark edition", rationale: "Same accent on a dark ground.", palette: { paper: "#111111", ink: "#F5F4F0", accent: "#B4532A" } },
  ],
};

test("computeContrastRatio calculates WCAG ratios accurately", () => {
  assert.equal(computeContrastRatio("#FFFFFF", "#000000"), 21);
  assert.ok(computeContrastRatio("#FAF3E6", "#1E1113") > 14);
  assert.ok(computeContrastRatio("#EEEEEE", "#FFFFFF") < 1.5);
});

test("buildBrandArtifacts outputs valid white-label brand tokens and BRAND.md", () => {
  const { tokens, brandMarkdown, selectionRecord } = buildBrandArtifacts({
    directionId: "warm-artisanal-food",
    directionName: "Warm Artisanal Promo",
    brandName: "Harbor Bakery",
    handle: "harborbakery",
    product: "Weekend Sourdough Box",
    price: "$7",
    dmKeyword: "bread!",
    palette: { paper: "#FAF3E6", ink: "#1E1113", accent: "#A81C3B" },
    typographyPreset: "heritage-editorial",
    photoGrade: "full-color",
    format: "3-slide-promo",
    quoteAccent: false,
    showPriceSeal: true,
    customInstructions: "Make $7 huge on Slide 1",
    antiReferences: "No orange, no monochrome streetwear quotes",
  });

  assert.equal(tokens.brandName, "Harbor Bakery");
  assert.equal(tokens.handle, "@harborbakery");
  assert.equal(tokens.palette.accent, "#A81C3B");
  assert.equal(tokens.rules.quoteAccent, false);
  assert.equal(tokens.rules.showPriceSeal, true);
  assert.equal(tokens.visualAnchor.photoFilter, "contrast(1.06) saturate(1.08)");
  assert.equal(selectionRecord.dmKeyword, "BREAD");
  assert.ok(brandMarkdown.includes("Make $7 huge on Slide 1"));
  assert.match(brandMarkdown, /No orange, no monochrome streetwear quotes/);
});

test("locking a proposal with only palette + customTypography invents nothing", () => {
  const { tokens, brandMarkdown } = buildBrandArtifacts({
    directionId: "stall",
    directionName: "Market Stall",
    brandName: "Bibingka Puto Bumbong Since 1987",
    handle: "",
    palette: { paper: "#F6EBD9", ink: "#2A1A12", accent: "#C2412D" },
    typographyPreset: "",
    customTypography: { display: "'Shrikhand', cursive", sans: "'Karla', sans-serif" },
  });
  const all = JSON.stringify(tokens) + brandMarkdown;
  assert.equal(tokens.handle, "");
  assert.doesNotMatch(all, /@bibingka/i);
  assert.match(brandMarkdown, /\*\*Handle:\*\* none yet/);
  assert.equal(tokens.energyDial, "");
  assert.equal(tokens.motion.bpm, null);
  assert.doesNotMatch(all, /commercial/i);
  assert.match(brandMarkdown, /Creative Energy Dial:\*\* not set/);
  assert.equal(tokens.typography.mono, "'Karla', sans-serif");
  assert.equal(tokens.typography.editorial, "'Shrikhand', cursive");
  assert.doesNotMatch(all, /IBM Plex|Instrument Serif|Existing Repo Fonts/);
  assert.match(brandMarkdown, /Shrikhand \(display\) \+ Karla \(text\)/);
  assert.doesNotMatch(all, /editorial studio/i);
  assert.equal(tokens.visualAnchor.stylePrefix, "Real photos of this business, zero text, zero watermarks");
  assert.doesNotMatch(all, /FOLLOW FOR MORE|check your DM requests|"BRAND"|"DROP"/);
  for (const hex of ["#8E8E98", "#767672", "#DDD7CE", "#26262C", "#2D2A2E"]) assert.ok(!all.includes(hex), `stock grey ${hex}`);
  assert.ok(computeContrastRatio(tokens.palette.surface, tokens.palette.ink) >= 4.5);
});

test("direction-authored energy, tempo, motion and photo style are what get locked", () => {
  const { tokens, brandMarkdown } = buildBrandArtifacts({
    brandName: "Wrenwater",
    music: "Felt piano, 76 BPM",
    palette: { paper: "#F4E9D6", ink: "#0D1826", accent: "#F2A65A" },
    customTypography: { display: "Georgia, serif", sans: "Arial, sans-serif", mono: "Consolas, monospace" },
    motion: "Slow drift across the water",
    photoStyle: "Dusk light on the harbour, zero text",
  });
  assert.equal(tokens.motion.bpm, 76, "bpm read from the music line");
  assert.equal(tokens.motion.character, "Slow drift across the water");
  assert.equal(tokens.visualAnchor.stylePrefix, "Dusk light on the harbour, zero text");
  assert.equal(tokens.typography.mono, "Consolas, monospace");
  assert.match(brandMarkdown, /Tempo:\*\* 76 BPM/);
  const dialed = buildBrandArtifacts({ brandName: "W", energyDial: "tactile", bpm: 88, palette: tokens.palette }).tokens;
  assert.equal(dialed.energyDial, "tactile");
  assert.equal(dialed.motion.bpm, 88);
});

test("studio-picker HTTP server serves UI and locks art direction to disk", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-picker-test-"));
  let lockedPayload = null;
  const { server, url, lockToken } = await startPickerServer({
    outDir: tmpDir,
    proposals: PLAIN_PROPOSALS,
    port: 0,
    onLocked: (payload) => {
      lockedPayload = payload;
    },
  });

  try {
    const htmlRes = await fetch(url);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /Pick a <em>look<\/em> for Heel &amp; Sole/);
    assert.match(html, /Lock this look/);

    const postRes = await fetch(`${url}/api/lock`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Studio-Token": lockToken },
      body: JSON.stringify({
        directionId: "warm-artisanal-food",
        directionName: "Warm Artisanal Promo",
        brandName: "Holiday Kakanin",
        product: "Sourdough Box",
        price: "$7",
        dmKeyword: "BREAD",
        palette: { paper: "#FAF3E6", ink: "#1E1113", accent: "#A81C3B" },
        typographyPreset: "heritage-editorial",
        photoGrade: "full-color",
        format: "3-slide-promo",
        quoteAccent: false,
        showPriceSeal: true,
        customInstructions: "Warm golden parol bokeh",
        antiReferences: "No streetwear quotes",
      }),
    });

    assert.equal(postRes.status, 200);
    const json = await postRes.json();
    assert.equal(json.ok, true);
    assert.ok(lockedPayload);
    assert.ok(fs.existsSync(path.join(tmpDir, "brand.tokens.json")));
    assert.ok(fs.existsSync(path.join(tmpDir, "BRAND.md")));
    assert.ok(fs.existsSync(path.join(tmpDir, "art-direction-selection.json")));

    const savedTokens = JSON.parse(
      fs.readFileSync(path.join(tmpDir, "brand.tokens.json"), "utf8")
    );
    assert.equal(savedTokens.brandName, "Holiday Kakanin");
    assert.ok(!Object.keys(savedTokens).some((k) => /^style/i.test(k)), "brand tokens no longer name a preset style");
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("picker page: client JS parses, no preset directions, no network fonts, swatch card for directions without a preview", () => {
  const html = renderPickerHtml(PLAIN_PROPOSALS, { nonce: "n", lockToken: "t" });
  const script = html.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(() => new Function(script));
  for (const preset of ["Warm Artisanal", "High-Fashion Monochrome", "Sharp Builder", "Bold Street", "Menu &amp; Order", "Menu & Order", "$12", "price seal", "quotation accent", '"INFO"']) {
    assert.ok(!html.includes(preset), `preset leftover in page: ${preset}`);
  }
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic/);
  assert.doesNotMatch(html, /[\u2013\u2014]/, "no em or en dashes in page copy");
  assert.match(html, /2 directions for Heel &amp; Sole/);
  assert.match(html, /mock = el\("div", "mock"\)/, "directions without a preview get a swatch card");
  assert.match(html, /const why = d\.idea \|\| d\.rationale/);
  assert.match(html, /id="adjust-btn"/);
  assert.match(html, /id="in-type"/);
});

test("picker refuses to start without directions", async () => {
  await assert.rejects(startPickerServer({ outDir: os.tmpdir(), proposals: { directions: [] }, port: 0 }), /3 or 4 directions/);
  await assert.rejects(startPickerServer({ outDir: os.tmpdir(), port: 0 }), /3 or 4 directions/);
});

test("picker serves its bundled fonts from the skill and nothing else", async () => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-picker-fonts-"));
  const { server, url } = await startPickerServer({ outDir, proposals: PLAIN_PROPOSALS, port: 0 });
  try {
    const csp = (await fetch(url)).headers.get("content-security-policy");
    assert.match(csp, /font-src 'self'/);
    assert.doesNotMatch(csp, /googleapis|gstatic/);
    const font = await fetch(`${url}/fonts/Inter-400.woff2`);
    assert.equal(font.status, 200);
    assert.equal(font.headers.get("content-type"), "font/woff2");
    await font.arrayBuffer();
    assert.equal((await fetch(`${url}/fonts/secret.woff2`)).status, 404);
    assert.equal((await fetch(`${url}/fonts/..%2F..%2Fpackage.json`)).status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

test("studio-picker --help prints usage and exits 0 without serving", () => {
  for (const flag of ["--help", "-h"]) {
    const r = spawnSync(process.execPath, [PICKER, flag, "--no-open"], { encoding: "utf8", timeout: 15000 });
    assert.equal(r.status, 0, `${flag} should exit 0 (stderr: ${r.stderr})`);
    assert.match(r.stdout, /Usage: node studio-picker\.mjs --proposals/);
    assert.doesNotMatch(r.stdout, /running at/);
  }
});

test("studio-picker without --proposals exits 2 with one clear line and never serves", () => {
  const r = spawnSync(process.execPath, [PICKER, "--no-open"], { encoding: "utf8", timeout: 15000 });
  assert.equal(r.status, 2);
  assert.equal(r.stderr.trim(), NO_PROPOSALS_MESSAGE);
  assert.match(r.stderr, /3 or 4 directions made for this business/);
  assert.doesNotMatch(r.stdout, /running at/);
});

test("studio-picker rejects unknown flags, missing values and empty proposals with exit 2", () => {
  const bad = spawnSync(process.execPath, [PICKER, "--bogus"], { encoding: "utf8", timeout: 15000 });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /Unknown option: --bogus/);
  assert.match(bad.stderr, /Usage:/);
  assert.match(parseArgs(["--proposals"]).error, /needs a value/);
  assert.equal(parseArgs(["--proposals", "p.json", "--no-open"]).values["--proposals"], "p.json");

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-picker-empty-"));
  try {
    const file = path.join(dir, "p.json");
    fs.writeFileSync(file, JSON.stringify({ brandName: "X", directions: [] }));
    const empty = spawnSync(process.execPath, [PICKER, "--proposals", file, "--no-open"], { encoding: "utf8", timeout: 15000 });
    assert.equal(empty.status, 2);
    assert.match(empty.stderr, /No directions in/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ---------- Preview mode: agent-made previews of the real deliverable ----------

/** A minimal valid 16-bit PCM wav (silence), big enough to range over. */
function silentWav(samples = 4000) {
  const data = Buffer.alloc(samples * 2);
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(44100, 24);
  h.writeUInt32LE(88200, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

function makePreviewProject() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-preview-test-"));
  const dir = path.join(root, "proposals");
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, "a.html"), "<!DOCTYPE html><h1>Cross the harbour for £3</h1>");
  fs.writeFileSync(path.join(dir, "b.html"), "<!DOCTYPE html><h1>Timetable</h1>");
  fs.writeFileSync(path.join(dir, "a.wav"), silentWav());
  fs.writeFileSync(path.join(root, "secret.html"), "<h1>outside</h1>");
  const proposals = {
    brandName: "Wrenwater",
    price: "£3 a ride",
    directions: [
      { id: "dusk", name: "Harbour Dusk", idea: "The evening route.", music: "Felt piano, 76 BPM", preview: "a.html", sound: "a.wav", palette: { paper: "#F4E9D6", ink: "#0D1826", accent: "#F2A65A" } },
      { id: "table", name: "Timetable", preview: "b.html", previewAspect: "4:5", palette: { paper: "#F2EFE6", ink: "#111111", accent: "#FFC700" } },
      { id: "escape", name: "Escape", preview: "../secret.html", sound: "../a.wav", palette: { paper: "#FFFFFF", ink: "#000000", accent: "#FF0000" } },
    ],
  };
  return { root, dir, proposals };
}

test("resolveMediaPath rejects traversal, absolute paths outside, wrong extensions and oversize files", () => {
  const { root, dir } = makePreviewProject();
  try {
    assert.ok(resolveMediaPath(dir, "a.html", "preview").path);
    assert.ok(resolveMediaPath(dir, "a.wav", "sound").path);
    assert.match(resolveMediaPath(dir, "../secret.html", "preview").error, /inside the proposals folder/);
    assert.match(resolveMediaPath(dir, path.join(root, "secret.html"), "preview").error, /inside the proposals folder/);
    assert.match(resolveMediaPath(dir, "a.wav", "preview").error, /\.html/);
    assert.match(resolveMediaPath(dir, "a.html", "sound").error, /\.wav/);
    assert.match(resolveMediaPath(dir, "missing.html", "preview").error, /not found/);
    fs.writeFileSync(path.join(dir, "big.html"), Buffer.alloc(2 * 1024 * 1024 + 1, 32));
    assert.match(resolveMediaPath(dir, "big.html", "preview").error, /larger than/);
    assert.match(resolveMediaPath(null, "a.html", "preview").error, /no proposals folder/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("preview mode: sandboxed iframes, previews served with their own CSP, sound supports Range", async () => {
  const { root, dir, proposals } = makePreviewProject();
  const outDir = path.join(root, "brand");
  const { server, url, lockToken, mediaWarnings } = await startPickerServer({ outDir, proposals, proposalsDir: dir, port: 0 });
  try {
    // the escaping direction is dropped with a warning, never served
    assert.equal(mediaWarnings.length, 2);
    const pageRes = await fetch(url);
    const csp = pageRes.headers.get("content-security-policy");
    assert.match(csp, /frame-src 'self'/);
    assert.match(csp, /media-src 'self'/);
    const html = await pageRes.text();
    assert.match(html, /Pick a look for Wrenwater/);
    assert.match(html, /Lock this look/);
    assert.doesNotMatch(html, /\u2014/, "no em dashes in page copy");
    assert.doesNotMatch(html, /secret\.html/);
    // the iframe sandbox allows scripts only: never same-origin, so a preview cannot read the lock token
    assert.match(html, /setAttribute\("sandbox", "allow-scripts"\)/);
    assert.doesNotMatch(html, /allow-same-origin/);
    const script = html.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1];
    assert.doesNotThrow(() => new Function(script));

    const prev = await fetch(`${url}/preview/0`);
    assert.equal(prev.status, 200);
    const pcsp = prev.headers.get("content-security-policy");
    assert.equal(pcsp, PREVIEW_CSP);
    assert.match(pcsp, /default-src 'none'/);
    assert.match(pcsp, /sandbox allow-scripts/);
    assert.doesNotMatch(pcsp, /connect-src/);
    assert.match(await prev.text(), /Cross the harbour/);
    assert.equal((await fetch(`${url}/preview/2`)).status, 404, "traversal preview is not served");
    assert.equal((await fetch(`${url}/sound/2`)).status, 404);
    assert.equal((await fetch(`${url}/preview/9`)).status, 404);
    assert.equal((await fetch(`${url}/preview/..%2F..%2Fsecret.html`)).status, 404);

    const size = fs.statSync(path.join(dir, "a.wav")).size;
    const full = await fetch(`${url}/sound/0`);
    assert.equal(full.status, 200);
    assert.equal(full.headers.get("content-type"), "audio/wav");
    assert.equal(full.headers.get("accept-ranges"), "bytes");
    assert.equal((await full.arrayBuffer()).byteLength, size);
    const part = await fetch(`${url}/sound/0`, { headers: { Range: "bytes=100-199" } });
    assert.equal(part.status, 206);
    assert.equal(part.headers.get("content-range"), `bytes 100-199/${size}`);
    assert.equal((await part.arrayBuffer()).byteLength, 100);
    const tail = await fetch(`${url}/sound/0`, { headers: { Range: "bytes=-10" } });
    assert.equal(tail.status, 206);
    assert.equal((await tail.arrayBuffer()).byteLength, 10);
    const bad = await fetch(`${url}/sound/0`, { headers: { Range: `bytes=${size + 5}-` } });
    assert.equal(bad.status, 416);
    await bad.arrayBuffer();

    // lock still requires the token, and records the direction's idea and music
    const payload = { directionId: "dusk", directionName: "Harbour Dusk", idea: "The evening route.", music: "Felt piano, 76 BPM", brandName: "Wrenwater", palette: proposals.directions[0].palette };
    const denied = await fetch(`${url}/api/lock`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    assert.equal(denied.status, 403);
    await denied.arrayBuffer();
    const ok = await fetch(`${url}/api/lock`, { method: "POST", headers: { "Content-Type": "application/json", "X-Studio-Token": lockToken }, body: JSON.stringify(payload) });
    assert.equal(ok.status, 200);
    await ok.arrayBuffer();
    const sel = JSON.parse(fs.readFileSync(path.join(outDir, "art-direction-selection.json"), "utf8"));
    assert.equal(sel.directionId, "dusk");
    assert.equal(sel.idea, "The evening route.");
    assert.equal(sel.music, "Felt piano, 76 BPM");
    assert.match(fs.readFileSync(path.join(outDir, "BRAND.md"), "utf8"), /\*\*Music:\*\* Felt piano/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("previews that do not resolve fall back to swatch cards, not a different picker", async () => {
  const { root, dir, proposals } = makePreviewProject();
  for (const d of proposals.directions) d.preview = "../secret.html";
  const { server, url } = await startPickerServer({ outDir: path.join(root, "brand"), proposals, proposalsDir: dir, port: 0 });
  try {
    const page = await (await fetch(url)).text();
    assert.match(page, /Pick a <em>look<\/em> for Wrenwater/);
    assert.doesNotMatch(page, /secret\.html/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(root, { recursive: true, force: true });
  }
});
