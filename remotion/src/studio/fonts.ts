import { continueRender, delayRender, staticFile } from "remotion";

let fontsLoaded = false;
let loadPromise: Promise<void> | null = null;

const FONT_DEFINITIONS = [
  { family: "Inter Tight", weight: "600", file: "fonts/InterTight-600.woff2" },
  { family: "Inter Tight", weight: "700", file: "fonts/InterTight-700.woff2" },
  { family: "Inter", weight: "400", file: "fonts/Inter-400.woff2" },
  { family: "Inter", weight: "500", file: "fonts/Inter-500.woff2" },
  { family: "Inter", weight: "600", file: "fonts/Inter-600.woff2" },
  { family: "IBM Plex Mono", weight: "400", file: "fonts/IBMPlexMono-400.woff2" },
  { family: "IBM Plex Mono", weight: "500", file: "fonts/IBMPlexMono-500.woff2" },
  { family: "IBM Plex Mono", weight: "600", file: "fonts/IBMPlexMono-600.woff2" },
] as const;

export function ensureStudioFontsLoaded(): void {
  if (fontsLoaded || typeof document === "undefined") return;

  if (!loadPromise) {
    const handle = delayRender("Loading PERPLEX Studios bundled .woff2 fonts");
    loadPromise = Promise.all(
      FONT_DEFINITIONS.map(async (f) => {
        const face = new FontFace(f.family, `url(${staticFile(f.file)}) format('woff2')`, {
          weight: f.weight,
          style: "normal",
        });
        const loaded = await face.load();
        document.fonts.add(loaded);
      })
    )
      .then(() => {
        fontsLoaded = true;
        continueRender(handle);
      })
      .catch(() => {
        // Fallback gracefully if FontFace fails in a non-browser context
        fontsLoaded = true;
        continueRender(handle);
      });
  }
}
