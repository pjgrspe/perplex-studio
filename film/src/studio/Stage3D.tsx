import React, { useEffect, useMemo, useRef } from "react";
import { continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "@perplex/frames";

/**
 * A three.js page as a shot. The page sets document.body.dataset.ready = "1" when it can be drawn, then either
 *   - defines window.draw(seconds): the page stays open and is asked for each frame. Use this for any real set.
 *   - or draws the moment in its ?t=<seconds>: simple, but the page reloads for every frame.
 *
 *   <Stage3D src="3d/glass-bottle.html" query="brand=Mora" at={(sec) => sec * 0.5} />
 *
 * End window.draw with renderer.getContext().readPixels(0, 0, 1, 1, 6408, 5121, new Uint8Array(4)) so the
 * frame is finished before it is captured. Heavy sets: studio-film.mjs render <Id> --concurrency 2.
 */
export const Stage3D: React.FC<{ src: string; query?: string; at?: (sec: number) => number; style?: React.CSSProperties }> = ({ src, query = "", at = (s) => s, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ref = useRef<HTMLIFrameElement>(null);
  const t = at(frame / fps);
  const url = (sec: number) => `${staticFile(src)}?${query ? query + "&" : ""}t=${sec.toFixed(4)}`;
  const first = useMemo(() => url(t), [src, query]); // eslint-disable-line react-hooks/exhaustive-deps
  const handle = useMemo(() => delayRender(`3D frame ${t.toFixed(4)}`, { timeoutInMilliseconds: 180000 }), [t, src, query]);
  useEffect(() => {
    let raf = 0;
    const want = url(t);
    const shown = () => requestAnimationFrame(() => requestAnimationFrame(() => continueRender(handle)));
    const go = () => {
      const w = ref.current?.contentWindow as (Window & { draw?: (sec: number) => void }) | null;
      const ready = w?.document.body?.dataset.ready === "1";
      if (w && ready && w.draw) {
        w.draw(t);
        return shown();
      }
      if (w && ready && w.location.href.endsWith(want.slice(want.indexOf("?")))) return shown();
      if (w && ready) w.location.replace(want);
      raf = requestAnimationFrame(go);
    };
    go();
    return () => {
      cancelAnimationFrame(raf);
      continueRender(handle);
    };
  }, [handle]); // eslint-disable-line react-hooks/exhaustive-deps
  return <iframe ref={ref} src={first} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, ...style }} />;
};
