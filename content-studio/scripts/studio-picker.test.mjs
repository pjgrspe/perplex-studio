import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  buildBrandArtifacts,
  computeContrastRatio,
  DEFAULT_PROPOSALS,
  renderPickerHtml,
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
