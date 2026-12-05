import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  buildBrandArtifacts,
  computeContrastRatio,
  DEFAULT_PROPOSALS,
  PREVIEW_CSP,
  renderPickerHtml,
  resolveMediaPath,
  startPickerServer,
} from "./studio-picker.mjs";

test("computeContrastRatio calculates WCAG ratios accurately", () => {
  assert.equal(computeContrastRatio("#FFFFFF", "#000000"), 21);
  assert.ok(computeContrastRatio("#FAF3E6", "#1E1113") > 14);
  assert.ok(computeContrastRatio("#EEEEEE", "#FFFFFF") < 1.5);
});

test("buildBrandArtifacts outputs valid white-label brand tokens and BRAND.md", () => {
  const { tokens, brandMarkdown, selectionRecord } = buildBrandArtifacts({
    directionId: "warm-artisanal-food",
    directionName: "Warm Artisanal Promo",
    stylePack: "commerce-promo",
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

test("studio-picker HTTP server serves UI and locks art direction to disk", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-picker-test-"));
  let lockedPayload = null;
  const { server, url, lockToken } = await startPickerServer({
    outDir: tmpDir,
    proposals: DEFAULT_PROPOSALS,
    port: 0,
    onLocked: (payload) => {
      lockedPayload = payload;
    },
  });

  try {
    const htmlRes = await fetch(url);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /ART-DIRECTION PICKER/);
    assert.match(html, /LOCK ART DIRECTION/);

    const postRes = await fetch(`${url}/api/lock`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Studio-Token": lockToken },
      body: JSON.stringify({
        directionId: "warm-artisanal-food",
        directionName: "Warm Artisanal Promo",
        stylePack: "commerce-promo",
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
    assert.equal(savedTokens.stylePack, "commerce-promo");
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("renderPickerHtml emits valid client JS and 5 distinct visual archetype stages", () => {
  const html = renderPickerHtml(DEFAULT_PROPOSALS);
  const scriptMatch = html.match(/<script[^>]*>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, "Expected inline <script> block");
  // Parse client JS mechanically to catch syntax errors before browser load
  assert.doesNotThrow(() => new Function(scriptMatch[1]));

  for (const marker of [
    "stage-editorial",
    "stage-hardware",
    "stage-commercial",
    "stage-kinetic",
    "stage-tactile",
    "aspect-16x9",
    "aspect-9x16",
    "replay-motion-btn",
  ]) {
    assert.ok(html.includes(marker), `Expected picker HTML to include ${marker}`);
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
    assert.doesNotMatch(html, /ART-DIRECTION PICKER/, "legacy campaign UI must not render in preview mode");
    assert.doesNotMatch(html, /\u2014/, "no em dashes in preview mode copy");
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

test("legacy proposals without previews still render the original picker", async () => {
  const html = renderPickerHtml(DEFAULT_PROPOSALS);
  assert.match(html, /ART-DIRECTION PICKER/);
  assert.doesNotMatch(html, /Pick a look/);
  // previews that do not resolve fall back to the legacy UI too
  const { root, dir, proposals } = makePreviewProject();
  for (const d of proposals.directions) d.preview = "../secret.html";
  const { server, url } = await startPickerServer({ outDir: path.join(root, "brand"), proposals, proposalsDir: dir, port: 0 });
  try {
    const page = await (await fetch(url)).text();
    assert.match(page, /ART-DIRECTION PICKER/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(root, { recursive: true, force: true });
  }
});
