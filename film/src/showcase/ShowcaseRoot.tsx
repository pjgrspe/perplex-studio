import React from "react";
import { Composition } from "@perplex/frames";
import { withFonts } from "../studio/fonts";
import { CIRCLE_FRAMES, LOOP_FRAMES, OneCircle, OneWorld } from "./OneCircle";
import { WORLD_REEL_FRAMES, WorldReel } from "./WorldReel";
import { PERPLEX_REEL_FRAMES, PerplexReel } from "./PerplexReel";
import { PERPLEX_PH_FRAMES, PerplexPH } from "./PerplexPH";
import { ExamplesRoot } from "./ExamplesRoot";
import { HALDEN_FRAMES, HaldenFilm, HaldenPoster } from "./Halden";
import { HALO_FRAMES, HaloAd, HaloReel } from "./HaloRadio";
import { LAUNCH_FRAMES, PerplexLaunch } from "./Launch";
import { LedgerlyAd, LedgerlyTrailer } from "./Ledgerly";
import { NINTH_FRAMES, NinthRoomPoster, NinthRoomTeaser } from "./NinthRoom";
import { LINDEN_FRAMES, LindenCover, LindenPlan, LindenReel } from "./Linden";
import { BRASK_FRAMES, BraskPoster, BraskReel } from "./Brask";
import { VOLT_FRAMES, VoltReel } from "./Volt";

/**
 * Gallery compositions (docs/gallery). Separate entry point from src/index.ts on purpose:
 * these are showcase pieces for fictional brands, not part of the white-label starter the
 * installers copy into user projects.
 *
 *   npx remotion render src/showcase/index.ts <CompositionId> out.mp4
 */
const HaldenPosterF = withFonts(HaldenPoster);
const HaldenFilmF = withFonts(HaldenFilm);
const LindenReelF = withFonts(LindenReel);
const LindenCoverF = withFonts(LindenCover);
const LindenPlanF = withFonts(LindenPlan);
const BraskReelF = withFonts(BraskReel);
const BraskPosterF = withFonts(BraskPoster);
const VoltReelF = withFonts(VoltReel);
const NinthRoomF = withFonts(NinthRoomPoster);
const NinthRoomTeaserF = withFonts(NinthRoomTeaser);
const LedgerlyTrailerF = withFonts(LedgerlyTrailer);
const LedgerlyAdF = withFonts(LedgerlyAd);
const PerplexLaunchF = withFonts(PerplexLaunch);
const HaloAdF = withFonts(HaloAd);
const HaloReelF = withFonts(HaloReel);

const OneCircleF = withFonts(OneCircle);
const OneWorldF = withFonts(OneWorld);
const WorldReelF = withFonts(WorldReel);
const PerplexReelF = withFonts(PerplexReel);
const PerplexPHF = withFonts(PerplexPH);

export const ShowcaseRoot: React.FC = () => (
  <>
    <ExamplesRoot />
    <Composition id="OneCircleWide" component={OneCircleF} width={1920} height={1080} fps={30} durationInFrames={CIRCLE_FRAMES} />
    <Composition id="PerplexPH" component={PerplexPHF} width={1920} height={1080} fps={30} durationInFrames={PERPLEX_PH_FRAMES} />
    <Composition id="PerplexReel" component={PerplexReelF} width={1080} height={1920} fps={30} durationInFrames={PERPLEX_REEL_FRAMES} />
    <Composition id="WorldReel" component={WorldReelF} width={1080} height={1920} fps={30} durationInFrames={WORLD_REEL_FRAMES} />
    <Composition id="OneWorldWide" component={OneWorldF} width={1920} height={1080} fps={30} durationInFrames={LOOP_FRAMES} defaultProps={{ k: 0 }} />
    <Composition id="OneWorldTall" component={OneWorldF} width={1080} height={1920} fps={30} durationInFrames={LOOP_FRAMES} defaultProps={{ k: 0 }} />
    <Composition id="OneCircleTall" component={OneCircleF} width={1080} height={1920} fps={30} durationInFrames={CIRCLE_FRAMES} />
    <Composition id="HaldenPosterDark" component={HaldenPosterF} width={1080} height={1350} fps={30} durationInFrames={1} defaultProps={{ variant: "dark" as const }} />
    <Composition id="HaldenPosterLight" component={HaldenPosterF} width={1080} height={1350} fps={30} durationInFrames={1} defaultProps={{ variant: "light" as const }} />
    <Composition id="HaldenFilm" component={HaldenFilmF} width={1920} height={1080} fps={30} durationInFrames={HALDEN_FRAMES} />
    <Composition id="LindenReel" component={LindenReelF} width={1080} height={1920} fps={30} durationInFrames={LINDEN_FRAMES} />
    <Composition id="LindenCover" component={LindenCoverF} width={1080} height={1350} fps={30} durationInFrames={1} />
    <Composition id="LindenPlan" component={LindenPlanF} width={1080} height={1350} fps={30} durationInFrames={1} />
    <Composition id="BraskReel" component={BraskReelF} width={1080} height={1920} fps={30} durationInFrames={BRASK_FRAMES} />
    <Composition id="BraskPoster" component={BraskPosterF} width={1080} height={1350} fps={30} durationInFrames={1} />
    <Composition id="VoltReel" component={VoltReelF} width={1080} height={1920} fps={30} durationInFrames={VOLT_FRAMES} />
    <Composition id="NinthRoom01" component={NinthRoomF} width={1080} height={1350} fps={30} durationInFrames={90} defaultProps={{ index: 0 as const }} />
    <Composition id="NinthRoom02" component={NinthRoomF} width={1080} height={1350} fps={30} durationInFrames={90} defaultProps={{ index: 1 as const }} />
    <Composition id="NinthRoom03" component={NinthRoomF} width={1080} height={1350} fps={30} durationInFrames={90} defaultProps={{ index: 2 as const }} />
    <Composition id="NinthRoomTeaser" component={NinthRoomTeaserF} width={1080} height={1920} fps={30} durationInFrames={NINTH_FRAMES} />
    <Composition id="LedgerlyTrailer" component={LedgerlyTrailerF} width={1920} height={1080} fps={30} durationInFrames={300} />
    <Composition id="PerplexLaunch" component={PerplexLaunchF} width={1920} height={1080} fps={30} durationInFrames={LAUNCH_FRAMES} />
    <Composition id="HaloAd" component={HaloAdF} width={1080} height={1350} fps={30} durationInFrames={1} />
    <Composition id="HaloReel" component={HaloReelF} width={1080} height={1920} fps={30} durationInFrames={HALO_FRAMES} />
    <Composition id="LedgerlyAd" component={LedgerlyAdF} width={1080} height={1350} fps={30} durationInFrames={1} />
  </>
);
