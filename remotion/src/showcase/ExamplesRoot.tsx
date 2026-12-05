import React from "react";
import { Composition } from "@perplex/frames";
import { withFonts } from "../studio/fonts";
import { FERRO_FRAMES, FerroPreview, FerroShot } from "./Ferro";
import { OroMenu, OroOrder, OroPoster } from "./Oro";
import { PELLOWAY_FRAMES, PellowayAd, PellowayExplainer } from "./Pelloway";
import { SANDLARK_FRAMES, SandlarkReel, SandlarkTicket } from "./Sandlark";
import { SPOKEWELL_FRAMES, SpokewellReel } from "./Spokewell";
import { TESSEL_FRAMES, TesselCard, TesselLaunch } from "./Tessel";
import { VEYRA_HERO_FRAMES, VeyraHero, VeyraIngredients, VeyraResults, VeyraRitual, VeyraShop } from "./Veyra";

/**
 * Finished pieces for fictional brands, one per kind of work. They ship with the skill as source to
 * learn from: read the shot plan at the top of a file, then write your own film. Do not reskin them.
 */

const OroPosterF = withFonts(OroPoster);
const PellowayExplainerF = withFonts(PellowayExplainer);
const PellowayAdF = withFonts(PellowayAd);
const SandlarkReelF = withFonts(SandlarkReel);
const SandlarkTicketF = withFonts(SandlarkTicket);
const OroMenuF = withFonts(OroMenu);
const OroOrderF = withFonts(OroOrder);
const TesselLaunchF = withFonts(TesselLaunch);
const TesselCardF = withFonts(TesselCard);
const VeyraHeroF = withFonts(VeyraHero);
const VeyraIngredientsF = withFonts(VeyraIngredients);
const VeyraRitualF = withFonts(VeyraRitual);
const VeyraResultsF = withFonts(VeyraResults);
const VeyraShopF = withFonts(VeyraShop);
const FerroPreviewF = withFonts(FerroPreview);
const FerroShotF = withFonts(FerroShot);
const SpokewellReelF = withFonts(SpokewellReel);

export const ExamplesRoot: React.FC = () => (
  <>
    <Composition id="PellowayExplainer" component={PellowayExplainerF} width={1920} height={1080} fps={30} durationInFrames={PELLOWAY_FRAMES} />
    <Composition id="PellowayAd" component={PellowayAdF} width={1080} height={1350} fps={30} durationInFrames={1} />
    <Composition id="SandlarkReel" component={SandlarkReelF} width={1080} height={1920} fps={30} durationInFrames={SANDLARK_FRAMES} />
    <Composition id="SandlarkTicket" component={SandlarkTicketF} width={1080} height={1080} fps={30} durationInFrames={1} />
    <Composition id="SpokewellReel" component={SpokewellReelF} width={1080} height={1920} fps={30} durationInFrames={SPOKEWELL_FRAMES} />
    <Composition id="OroPoster" component={OroPosterF} width={1080} height={1350} fps={30} durationInFrames={90} />
    <Composition id="OroMenu" component={OroMenuF} width={1080} height={1350} fps={30} durationInFrames={60} />
    <Composition id="OroOrder" component={OroOrderF} width={1080} height={1350} fps={30} durationInFrames={60} />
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
  </>
);
