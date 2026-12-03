import { Composition } from "remotion";
import {
  DEFAULT_BRAND_TOKENS,
  DEFAULT_SLIDE,
  PerplexReel9x16,
  PerplexSlideCard,
} from "./studio/StudioCompositions";
import type { ReelCampaignProps, SingleSlideProps } from "./studio/types";

export const RemotionRoot = () => {
  const defaultSlideProps: SingleSlideProps = {
    brand: DEFAULT_BRAND_TOKENS,
    navTabs: ["Strategy", "Brand", "Copy", "Visuals", "Code"],
    slide: DEFAULT_SLIDE,
  };
  const defaultReelProps: ReelCampaignProps = {
    brand: DEFAULT_BRAND_TOKENS,
    navTabs: ["Strategy", "Brand", "Copy", "Visuals", "Code"],
    slides: [DEFAULT_SLIDE],
    framesPerSlide: 110,
  };

  return (
    <>
      <Composition
        id="PerplexSlideCard"
        component={PerplexSlideCard}
        durationInFrames={150}
        fps={30}
        width={1080}
        height={1350}
        defaultProps={defaultSlideProps}
      />
      <Composition
        id="PerplexLaunch16x9"
        component={PerplexSlideCard}
        durationInFrames={150}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultSlideProps}
      />
      <Composition
        id="PerplexReel9x16"
        component={PerplexReel9x16}
        durationInFrames={770}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={defaultReelProps}
        calculateMetadata={({ props }) => {
          const slideCount = Array.isArray(props.slides) ? props.slides.length : 1;
          const perSlide = typeof props.framesPerSlide === "number" ? props.framesPerSlide : 110;
          return {
            durationInFrames: Math.max(90, slideCount * perSlide),
          };
        }}
      />
    </>
  );
};
