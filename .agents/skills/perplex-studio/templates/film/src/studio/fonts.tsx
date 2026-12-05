import React, { useEffect, useState } from "react";
import { continueRender, delayRender, staticFile } from "@perplex/frames";

const FONT_DEFINITIONS = [
  { family: "Instrument Serif", weight: 400, style: "normal", file: "fonts/InstrumentSerif-400.woff2" },
  { family: "Instrument Serif", weight: 400, style: "italic", file: "fonts/InstrumentSerif-400i.woff2" },
  { family: "Inter Tight", weight: 600, style: "normal", file: "fonts/InterTight-600.woff2" },
  { family: "Inter Tight", weight: 700, style: "normal", file: "fonts/InterTight-700.woff2" },
  { family: "Inter", weight: 400, style: "normal", file: "fonts/Inter-400.woff2" },
  { family: "Inter", weight: 500, style: "normal", file: "fonts/Inter-500.woff2" },
  { family: "Inter", weight: 600, style: "normal", file: "fonts/Inter-600.woff2" },
  { family: "IBM Plex Mono", weight: 400, style: "normal", file: "fonts/IBMPlexMono-400.woff2" },
  { family: "IBM Plex Mono", weight: 500, style: "normal", file: "fonts/IBMPlexMono-500.woff2" },
  { family: "IBM Plex Mono", weight: 600, style: "normal", file: "fonts/IBMPlexMono-600.woff2" },
] as const;

export const StudioFontStyles: React.FC = () => {
  const [handle] = useState(() => delayRender("Loading studio fonts"));

  useEffect(() => {
    let active = true;
    const finish = () => {
      if (active) {
        active = false;
        continueRender(handle);
      }
    };

    if (typeof document === "undefined" || !("fonts" in document)) {
      finish();
      return;
    }

    Promise.all(
      FONT_DEFINITIONS.map((f) =>
        document.fonts.load(`${f.style} ${f.weight} 16px "${f.family}"`)
      )
    )
      .then(() => document.fonts.ready)
      .then(finish)
      .catch(finish);

    return () => {
      finish();
    };
  }, [handle]);

  const css = FONT_DEFINITIONS.map(
    (f) => `@font-face {
  font-family: '${f.family}';
  font-style: ${f.style};
  font-weight: ${f.weight};
  font-display: block;
  src: url('${staticFile(f.file)}') format('woff2');
}`
  ).join("\n");

  return <style>{css}</style>;
};

/** Load the studio fonts around a composition. */
export const withFonts = <P extends object>(C: React.ComponentType<P>) => {
  const Wrapped: React.FC<P> = (props) => (
    <>
      <StudioFontStyles />
      <C {...props} />
    </>
  );
  return Wrapped;
};
