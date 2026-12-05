import React from "react";
import { Composition } from "remotion";
import { StudioFontStyles } from "../studio/fonts";
import { FERRO_FRAMES, FerroPreview, FerroShot } from "./Ferro";
import { HALDEN_FRAMES, HaldenFilm, HaldenPoster } from "./Halden";
import { HALO_FRAMES, HaloAd, HaloReel } from "./HaloRadio";
import { LAUNCH_FRAMES, PerplexLaunch } from "./Launch";
import { LedgerlyAd, LedgerlyTrailer } from "./Ledgerly";
import { NINTH_FRAMES, NinthRoomPoster, NinthRoomTeaser } from "./NinthRoom";
import { OroMenu, OroOrder, OroPoster } from "./Oro";
import { LINDEN_FRAMES, LindenCover, LindenPlan, LindenReel } from "./Linden";
import { BRASK_FRAMES, BraskPoster, BraskReel } from "./Brask";
import { PELLOWAY_FRAMES, PellowayAd, PellowayExplainer } from "./Pelloway";
import { SANDLARK_FRAMES, SandlarkReel, SandlarkTicket } from "./Sandlark";
import { TESSEL_FRAMES, TesselCard, TesselLaunch } from "./Tessel";
import { VEYRA_HERO_FRAMES, VeyraHero, VeyraIngredients, VeyraResults, VeyraRitual, VeyraShop } from "./Veyra";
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
const LindenReelF = withFonts(LindenReel);
const LindenCoverF = withFonts(LindenCover);
const LindenPlanF = withFonts(LindenPlan);
const BraskReelF = withFonts(BraskReel);
const BraskPosterF = withFonts(BraskPoster);
const PellowayExplainerF = withFonts(PellowayExplainer);
const PellowayAdF = withFonts(PellowayAd);
const SandlarkReelF = withFonts(SandlarkReel);
const SandlarkTicketF = withFonts(SandlarkTicket);
const OroMenuF = withFonts(OroMenu);
const OroOrderF = withFonts(OroOrder);
const VoltReelF = withFonts(VoltReel);
const NinthRoomF = withFonts(NinthRoomPoster);
const NinthRoomTeaserF = withFonts(NinthRoomTeaser);
const LedgerlyTrailerF = withFonts(LedgerlyTrailer);
const LedgerlyAdF = withFonts(LedgerlyAd);
const PerplexLaunchF = withFonts(PerplexLaunch);
const HaloAdF = withFonts(HaloAd);
const HaloReelF = withFonts(HaloReel);
const TesselLaunchF = withFonts(TesselLaunch);
const TesselCardF = withFonts(TesselCard);
const VeyraHeroF = withFonts(VeyraHero);
const VeyraIngredientsF = withFonts(VeyraIngredients);
const VeyraRitualF = withFonts(VeyraRitual);
const VeyraResultsF = withFonts(VeyraResults);
const VeyraShopF = withFonts(VeyraShop);
const FerroPreviewF = withFonts(FerroPreview);
const FerroShotF = withFonts(FerroShot);

export const ShowcaseRoot: React.FC = () => (
  <>
    <Composition id="HaldenPosterDark" component={HaldenPosterF} width={1080} height={1350} fps={30} durationInFrames={1} defaultProps={{ variant: "dark" as const }} />
    <Composition id="HaldenPosterLight" component={HaldenPosterF} width={1080} height={1350} fps={30} durationInFrames={1} defaultProps={{ variant: "light" as const }} />
    <Composition id="HaldenFilm" component={HaldenFilmF} width={1920} height={1080} fps={30} durationInFrames={HALDEN_FRAMES} />
    <Composition id="LindenReel" component={LindenReelF} width={1080} height={1920} fps={30} durationInFrames={LINDEN_FRAMES} />
    <Composition id="LindenCover" component={LindenCoverF} width={1080} height={1350} fps={30} durationInFrames={1} />
    <Composition id="LindenPlan" component={LindenPlanF} width={1080} height={1350} fps={30} durationInFrames={1} />
    <Composition id="BraskReel" component={BraskReelF} width={1080} height={1920} fps={30} durationInFrames={BRASK_FRAMES} />
    <Composition id="BraskPoster" component={BraskPosterF} width={1080} height={1350} fps={30} durationInFrames={1} />
    <Composition id="PellowayExplainer" component={PellowayExplainerF} width={1920} height={1080} fps={30} durationInFrames={PELLOWAY_FRAMES} />
    <Composition id="PellowayAd" component={PellowayAdF} width={1080} height={1350} fps={30} durationInFrames={1} />
    <Composition id="SandlarkReel" component={SandlarkReelF} width={1080} height={1920} fps={30} durationInFrames={SANDLARK_FRAMES} />
    <Composition id="SandlarkTicket" component={SandlarkTicketF} width={1080} height={1080} fps={30} durationInFrames={1} />
    <Composition id="OroPoster" component={OroPosterF} width={1080} height={1350} fps={30} durationInFrames={90} />
    <Composition id="OroMenu" component={OroMenuF} width={1080} height={1350} fps={30} durationInFrames={60} />
    <Composition id="OroOrder" component={OroOrderF} width={1080} height={1350} fps={30} durationInFrames={60} />
    <Composition id="VoltReel" component={VoltReelF} width={1080} height={1920} fps={30} durationInFrames={VOLT_FRAMES} />
    <Composition id="NinthRoom01" component={NinthRoomF} width={1080} height={1350} fps={30} durationInFrames={90} defaultProps={{ index: 0 as const }} />
    <Composition id="NinthRoom02" component={NinthRoomF} width={1080} height={1350} fps={30} durationInFrames={90} defaultProps={{ index: 1 as const }} />
    <Composition id="NinthRoom03" component={NinthRoomF} width={1080} height={1350} fps={30} durationInFrames={90} defaultProps={{ index: 2 as const }} />
    <Composition id="NinthRoomTeaser" component={NinthRoomTeaserF} width={1080} height={1920} fps={30} durationInFrames={NINTH_FRAMES} />
    <Composition id="LedgerlyTrailer" component={LedgerlyTrailerF} width={1920} height={1080} fps={30} durationInFrames={300} />
    <Composition id="PerplexLaunch" component={PerplexLaunchF} width={1920} height={1080} fps={30} durationInFrames={LAUNCH_FRAMES} />
    <Composition id="HaloAd" component={HaloAdF} width={1080} height={1350} fps={30} durationInFrames={1} />
    <Composition id="HaloReel" component={HaloReelF} width={1080} height={1920} fps={30} durationInFrames={HALO_FRAMES} />
    <Composition id="TesselLaunch" component={TesselLaunchF} width={1920} height={1080} fps={30} durationInFrames={TESSEL_FRAMES} />
    <Composition id="TesselCard" component={TesselCardF} width={1080} height={1350} fps={30} durationInFrames={1} />
    <Composition id="VeyraHero" component={VeyraHeroF} width={1080} height={1350} fps={30} durationInFrames={VEYRA_HERO_FRAMES} />
    <Composition id="VeyraIngredients" component={VeyraIngredientsF} width={1080} height={1350} fps={30} durationInFrames={1} />
    <Composition id="VeyraRitual" component={VeyraRitualF} width={1080} height={1350} fps={30} durationInFrames={1} />
    <Composition id="VeyraResults" component={VeyraResultsF} width={1080} height={1350} fps={30} durationInFrames={1} />
    <Composition id="VeyraShop" component={VeyraShopF} width={1080} height={1350} fps={30} durationInFrames={1} />
    <Composition id="FerroPreview" component={FerroPreviewF} width={886} height={1920} fps={30} durationInFrames={FERRO_FRAMES} />
    <Composition id="FerroShot1" component={FerroShotF} width={1290} height={2796} fps={30} durationInFrames={1} defaultProps={{ index: 0 }} />
    <Composition id="FerroShot2" component={FerroShotF} width={1290} height={2796} fps={30} durationInFrames={1} defaultProps={{ index: 1 }} />
    <Composition id="FerroShot3" component={FerroShotF} width={1290} height={2796} fps={30} durationInFrames={1} defaultProps={{ index: 2 }} />
    <Composition id="LedgerlyAd" component={LedgerlyAdF} width={1080} height={1350} fps={30} durationInFrames={1} />
  </>
);
