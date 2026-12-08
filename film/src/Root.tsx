import { Composition } from "@perplex/frames";

// Each campaign or film registers its own compositions here.
// Build them in src/films/<slug>/ with the film kit, then add one <Composition> per format, for example:
//   <Composition id="TahiPost1" component={TahiPost1} durationInFrames={90} fps={30} width={1080} height={1350} />
// render-campaign.mjs renders the ids a campaign lists in 02_storyboard.json `film`.

export const FilmsRoot = () => <></>;
