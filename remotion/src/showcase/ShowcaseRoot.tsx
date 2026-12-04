import React from "react";
import { Composition } from "remotion";
import { StudioFontStyles } from "../studio/fonts";
import { HaldenFilm, HaldenPoster } from "./Halden";
import { HALO_FRAMES, HaloCover, HaloReel } from "./HaloStatic";
import { LAUNCH_FRAMES, PerplexLaunch } from "./Launch";
import { LedgerlyAd, LedgerlyTrailer } from "./Ledgerly";
import { NinthRoomPoster } from "./NinthRoom";
import { OroMenu, OroOrder, OroPoster } from "./Oro";
import { VOLT_FRAMES, VoltReel } from "./Volt";

/**
 * Gallery compositions (docs/gallery). Separate entry point from src/index.ts on purpose:
 * these are showcase pieces for fictional brands, not part of the white-label starter the
 * installers copy into user projects.
 *
 *   npx remotion render src/showcase/index.ts <CompositionId> out.mp4
 */
const withFonts = <P extends object>(C: React.ComponentType<P>) => {
  const Wrapped: React.FC<P> = (props) => (
    <>
      <StudioFontStyles />
      <C {...props} />
    </>
  );
  return Wrapped;
};

const HaldenPosterF = withFonts(HaldenPoster);
const HaldenFilmF = withFonts(HaldenFilm);
const OroPosterF = withFonts(OroPoster);
const OroMenuF = withFonts(OroMenu);
const OroOrderF = withFonts(OroOrder);
const VoltReelF = withFonts(VoltReel);
const NinthRoomF = withFonts(NinthRoomPoster);
const LedgerlyTrailerF = withFonts(LedgerlyTrailer);
const LedgerlyAdF = withFonts(LedgerlyAd);
const PerplexLaunchF = withFonts(PerplexLaunch);
const HaloCoverF = withFonts(HaloCover);
const HaloReelF = withFonts(HaloReel);

export const ShowcaseRoot: React.FC = () => (
  <>
    <Composition id="HaldenPosterDark" component={HaldenPosterF} width={1080} height={1350} fps={30} durationInFrames={1} defaultProps={{ variant: "dark" as const }} />
    <Composition id="HaldenPosterLight" component={HaldenPosterF} width={1080} height={1350} fps={30} durationInFrames={1} defaultProps={{ variant: "light" as const }} />
    <Composition id="HaldenFilm" component={HaldenFilmF} width={1920} height={1080} fps={30} durationInFrames={300} />
    <Composition id="OroPoster" component={OroPosterF} width={1080} height={1350} fps={30} durationInFrames={90} />
    <Composition id="OroMenu" component={OroMenuF} width={1080} height={1350} fps={30} durationInFrames={60} />
    <Composition id="OroOrder" component={OroOrderF} width={1080} height={1350} fps={30} durationInFrames={60} />
    <Composition id="VoltReel" component={VoltReelF} width={1080} height={1920} fps={30} durationInFrames={VOLT_FRAMES} />
    <Composition id="NinthRoom01" component={NinthRoomF} width={1080} height={1350} fps={30} durationInFrames={90} defaultProps={{ index: 0 as const }} />
    <Composition id="NinthRoom02" component={NinthRoomF} width={1080} height={1350} fps={30} durationInFrames={90} defaultProps={{ index: 1 as const }} />
    <Composition id="NinthRoom03" component={NinthRoomF} width={1080} height={1350} fps={30} durationInFrames={90} defaultProps={{ index: 2 as const }} />
    <Composition id="LedgerlyTrailer" component={LedgerlyTrailerF} width={1920} height={1080} fps={30} durationInFrames={300} />
    <Composition id="PerplexLaunch" component={PerplexLaunchF} width={1920} height={1080} fps={30} durationInFrames={LAUNCH_FRAMES} />
    <Composition id="HaloCover" component={HaloCoverF} width={1080} height={1080} fps={30} durationInFrames={1} />
    <Composition id="HaloReel" component={HaloReelF} width={1080} height={1920} fps={30} durationInFrames={HALO_FRAMES} />
    <Composition id="LedgerlyAd" component={LedgerlyAdF} width={1080} height={1350} fps={30} durationInFrames={1} />
  </>
);
