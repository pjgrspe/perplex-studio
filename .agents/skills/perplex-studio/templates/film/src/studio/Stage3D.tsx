import React, { useCallback, useEffect, useRef, useState } from "react";
import { continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * A three.js page as a shot. The page must draw the moment given by ?t=<seconds> and set
 * document.body.dataset.ready = "1" when it has (both templates in threejs-studio do).
 *
 *   <Stage3D src="3d/glass-bottle.html" query="accent=%23F2A93B" at={(sec) => sec * 0.5} />
 */
export const Stage3D: React.FC<{ src: string; query?: string; at?: (sec: number) => number; style?: React.CSSProperties }> = ({ src, query = "", at = (s) => s, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ref = useRef<HTMLIFrameElement>(null);
  const t = at(frame / fps).toFixed(4);
  const url = `${staticFile(src)}?${query ? query + "&" : ""}t=${t}`;
  const [handle] = useState(() => new Map<string, number>());
  if (!handle.has(url)) handle.set(url, delayRender(`3D frame ${t}`));
  const done = useCallback(() => {
    const h = handle.get(url);
    if (h !== undefined) continueRender(h);
  }, [handle, url]);
  useEffect(() => {
    let raf = 0;
    const wait = () => {
      const doc = ref.current?.contentDocument;
      if (doc?.URL.endsWith(`t=${t}`) && doc.body?.dataset.ready === "1") requestAnimationFrame(() => requestAnimationFrame(done));
      else raf = requestAnimationFrame(wait);
    };
    wait();
    return () => {
      cancelAnimationFrame(raf);
      done();
    };
  }, [done, t]);
  return <iframe ref={ref} key={url} src={url} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, ...style }} />;
};
