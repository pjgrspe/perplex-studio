import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateCampaign } from "./validate-campaign.mjs";

const BRAND_TOKENS = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "brand",
  "brand.tokens.json"
);

function makeTempCampaign({ copyOverride = {}, captionOverride = null, storyboardOverride = {} } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-studio-test-"));
  fs.writeFileSync(
    path.join(dir, "01_brief.json"),
    JSON.stringify({
      campaignId: "999-test",
      dmKeyword: "STUDIO",
      proofArtifacts: ["Real folder tree"],
    })
  );
  fs.writeFileSync(
    path.join(dir, "02_storyboard.json"),
    JSON.stringify({
      campaignId: "999-test",
      slides: [
        { index: 1, id: "cover", layout: "Folder tab headline on charcoal" },
        { index: 2, id: "step-1" },
        { index: 3, id: "cta" },
      ],
      film: { posts: ["TestPost1", "TestPost2", "TestPost3"], reel: "TestReel" },
      ...storyboardOverride,
    })
  );
  const baseCopy = {
    slides: [
      {
        id: "cover",
        headline: "How to build a content team in code",
        accentWord: "code",
      },
      {
        id: "step-1",
        headline: "Strategist",
        body: "Finds real topics that work. Maps your product into one sharp angle.",
        boldPhrase: "one sharp angle",
      },
      {
        id: "cta",
        headline: "STUDIO",
        subline: "AND I WILL SEND YOU THE STARTER KIT",
      },
    ],
    ...copyOverride,
  };
  fs.writeFileSync(path.join(dir, "03_copy.json"), JSON.stringify(baseCopy));
  fs.writeFileSync(
    path.join(dir, "caption.txt"),
    captionOverride ??
      'Most chats forget your brand rules.\n\nComment STUDIO and I will send you the kit.\n\nP.S. check your DM requests'
  );
  return dir;
}

test("passes a clean on-brand campaign", () => {
  const dir = makeTempCampaign();
  const res = validateCampaign({ campaignDir: dir, brandTokensPath: BRAND_TOKENS });
  assert.equal(res.ok, true, `Expected pass, got errors: ${res.errors.join("; ")}`);
});

test("rejects em-dashes in slide body and caption", () => {
  const dir = makeTempCampaign({
    copyOverride: {
      slides: [
        { id: "cover", headline: "Build a content team", accentWord: "team" },
        { id: "step-1", headline: "Copywriter", body: "No fluff — just clear sentences." },
        { id: "cta", headline: "STUDIO" },
      ],
    },
    captionOverride: "Bad copy — comment STUDIO.\n\nP.S. check your DM requests",
  });
  const res = validateCampaign({ campaignDir: dir, brandTokensPath: BRAND_TOKENS });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes("em-dash")));
});

test("rejects banned AI cliché words", () => {
  const dir = makeTempCampaign({
    copyOverride: {
      slides: [
        { id: "cover", headline: "Unlock your content engine", accentWord: "engine" },
        { id: "step-1", headline: "Copywriter", body: "Seamlessly elevate every post." },
        { id: "cta", headline: "STUDIO" },
      ],
    },
  });
  const res = validateCampaign({ campaignDir: dir, brandTokensPath: BRAND_TOKENS });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes('cliché "unlock"')));
  assert.ok(res.errors.some((e) => e.includes('cliché "seamlessly"')));
});

test("rejects multi-word accentWord", () => {
  const dir = makeTempCampaign({
    copyOverride: {
      slides: [
        { id: "cover", headline: "Build a content team in code", accentWord: "content team" },
        { id: "step-1", headline: "Strategist", body: "Picks winning angles." },
        { id: "cta", headline: "STUDIO" },
      ],
    },
  });
  const res = validateCampaign({ campaignDir: dir, brandTokensPath: BRAND_TOKENS });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes("One accent word")));
});

test("passes a 1-slide poster campaign without dmKeyword", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-studio-single-"));
  fs.writeFileSync(
    path.join(dir, "01_brief.json"),
    JSON.stringify({
      campaignId: "998-poster",
      proofArtifacts: ["First-harvest ceremonial Uji matcha"],
    })
  );
  fs.writeFileSync(
    path.join(dir, "02_storyboard.json"),
    JSON.stringify({
      campaignId: "998-poster",
      slides: [{ index: 1, id: "poster" }],
    })
  );
  fs.writeFileSync(
    path.join(dir, "03_copy.json"),
    JSON.stringify({
      slides: [
        {
          id: "poster",
          headline: "FIRST HARVEST ONLY.",
          subline: "Uji Ceremonial Matcha Bar",
          body: "Cold-whisked to order this weekend.",
        },
      ],
    })
  );
  fs.writeFileSync(
    path.join(dir, "caption.txt"),
    "Cold-whisked Uji matcha all weekend at Shibuya pop-up. Link in bio for directions."
  );

  const res = validateCampaign({ campaignDir: dir, brandTokensPath: BRAND_TOKENS });
  assert.equal(res.ok, true, `Expected 1-slide poster to pass, got: ${res.errors.join("; ")}`);
});

test("still enforces dmKeyword in caption.txt when declared in 01_brief.json", () => {
  const dir = makeTempCampaign({
    captionOverride: "Great new release, check our bio link.",
  });
  const res = validateCampaign({ campaignDir: dir, brandTokensPath: BRAND_TOKENS });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes('DM trigger keyword "STUDIO"')));
});

test("film: the campaign's own composition ids are checked for shape", () => {
  const bad = (film) => validateCampaign({ campaignDir: makeTempCampaign({ storyboardOverride: { film } }), brandTokensPath: BRAND_TOKENS });
  let res = bad({});
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes("at least one of posts, cards, reel or video")));
  res = bad({ posts: ["OnlyOne"] });
  assert.ok(res.errors.some((e) => e.includes("has 1 ids but the storyboard has 3 slides")));
  res = bad({ reel: "not an id" });
  assert.ok(res.errors.some((e) => e.includes("film.reel is not a composition id")));
  res = bad({ posts: ["A", "B", "C"], stillFrame: [1, 2] });
  assert.ok(res.errors.some((e) => e.includes("stillFrame has 2 frames but posts has 3")));
  res = bad({ video: "Launch", stillFrame: 40 });
  assert.equal(res.ok, true, res.errors.join("; "));
});

test("slides need no template; an unknown old template field is ignored", () => {
  const dir = makeTempCampaign({ storyboardOverride: { slides: [{ index: 1, id: "cover", template: "anything" }, { index: 2, id: "step-1" }, { index: 3, id: "cta" }] } });
  const res = validateCampaign({ campaignDir: dir, brandTokensPath: BRAND_TOKENS });
  assert.equal(res.ok, true, res.errors.join("; "));
});

test("warns on generic infomercial hooks, throat-clearing, and generic launch openers", () => {
  const dir = makeTempCampaign({
    copyOverride: {
      slides: [
        { id: "cover", headline: "Tired of slow design teams?", accentWord: "slow" },
        { id: "step-1", headline: "Introducing Apex", body: "In today's digital landscape, speed wins." },
        { id: "cta", headline: "STUDIO", subline: "Ready to level up your brand" },
      ],
    },
  });
  const res = validateCampaign({ campaignDir: dir, brandTokensPath: BRAND_TOKENS });
  assert.equal(res.ok, true, `Warnings should not fail validation: ${res.errors.join("; ")}`);
  assert.ok(res.warnings.some((w) => w.includes("infomercial hook")));
  assert.ok(res.warnings.some((w) => w.includes("generic launch opener")));
  assert.ok(res.warnings.some((w) => w.includes("throat-clearing")));
  assert.ok(res.warnings.some((w) => w.includes("generic CTA filler")));
});

test("warns when the brief and storyboard skip the ideation method", () => {
  const dir = makeTempCampaign({});
  const res = validateCampaign({ campaignDir: dir, brandTokensPath: BRAND_TOKENS });
  assert.equal(res.ok, true, res.errors.join("; "));
  assert.ok(res.warnings.some((w) => w.includes("clichesKilled")));
  assert.ok(res.warnings.some((w) => w.includes("conceptEngine")));
  assert.ok(res.warnings.some((w) => w.includes("replayMoment")));
  assert.ok(res.warnings.some((w) => w.includes("qualityBudget")));
});
