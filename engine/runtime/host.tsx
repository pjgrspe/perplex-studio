/**
 * PERPLEX Render host page. Bundled in front of a film's entry file. When the entry calls registerRoot:
 *   1. renders the root once with a collector, so every <Composition> reports itself without drawing
 *      (window.__compositions)
 *   2. if the page URL has ?comp=<id>, mounts that composition at its own size, with its default props merged
 *      with window.__perplexProps (set by the renderer before the page loads) or ?props=<json>, and with
 *      calculateMetadata applied (window.__selected holds the final size, fps and length)
 *   3. defines window.draw(frame): sets the frame synchronously, then resolves once every delayRender
 *      hold, image decode, video seek and font load is done
 *   4. sets document.body.dataset.ready = "1"
 */
import React, { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { CollectContext, ConfigContext, FrameContext, onRoot, settle, __pendingLabels, type Registered, type VideoConfig } from "./index";

type Meta = { id: string; width: number; height: number; fps: number; durationInFrames: number; defaultProps: Record<string, unknown> };
type W = Window & {
  __compositions?: Meta[];
  __selected?: Meta & { props: Record<string, unknown> };
  __perplexProps?: Record<string, unknown>;
  __renderError?: string;
  __pending?: () => string[];
  draw?: (frame: number) => Promise<void>;
};
const w = window as unknown as W;
w.__pending = __pendingLabels;

const fail = (e: unknown) => {
  const err = e instanceof Error ? e : new Error(String(e));
  w.__renderError = err.stack ?? err.message;
  console.error(err);
};
window.addEventListener("error", (e) => fail(e.error ?? e.message));
window.addEventListener("unhandledrejection", (e) => fail(e.reason));

function collect(Root: React.ComponentType): Registered[] {
  const found = new Map<string, Registered>();
  const el = document.createElement("div");
  el.style.display = "none";
  document.body.appendChild(el);
  const root = createRoot(el);
  flushSync(() =>
    root.render(
      <CollectContext.Provider value={(c) => found.set(c.id, c)}>
        <Root />
      </CollectContext.Provider>,
    ),
  );
  root.unmount();
  el.remove();
  return [...found.values()];
}

type CalcMeta = (o: { props: Record<string, unknown>; defaultProps: Record<string, unknown>; compositionId: string; abortSignal: AbortSignal }) =>
  | Promise<Partial<Omit<Meta, "id" | "defaultProps">> & { props?: Record<string, unknown> }>
  | (Partial<Omit<Meta, "id" | "defaultProps">> & { props?: Record<string, unknown> });

/** A composition's size, fps, length and props once calculateMetadata (if any) has seen the props. */
async function resolve(c: Registered, props: Record<string, unknown>): Promise<Meta & { props: Record<string, unknown> }> {
  const defaultProps = (c.defaultProps ?? {}) as Record<string, unknown>;
  const base = { id: c.id, width: c.width, height: c.height, fps: c.fps, durationInFrames: c.durationInFrames, defaultProps, props };
  const calc = c.calculateMetadata as CalcMeta | undefined;
  if (typeof calc !== "function") return base;
  const m = (await calc({ props, defaultProps, compositionId: c.id, abortSignal: new AbortController().signal })) ?? {};
  const pick = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : d);
  return {
    ...base,
    width: Math.round(pick(m.width, c.width)),
    height: Math.round(pick(m.height, c.height)),
    fps: pick(m.fps, c.fps),
    durationInFrames: Math.round(pick(m.durationInFrames, c.durationInFrames)),
    props: m.props ?? props,
  };
}

function givenProps(q: URLSearchParams): Record<string, unknown> {
  if (w.__perplexProps && typeof w.__perplexProps === "object") return w.__perplexProps;
  return JSON.parse(q.get("props") ?? "{}");
}

onRoot(async (Root) => {
  try {
    const comps = collect(Root);
    const q = new URLSearchParams(location.search);
    const id = q.get("comp");
    // the list shows what each composition is with its default props
    w.__compositions = await Promise.all(
      comps.map(async (c) => {
        const r = await resolve(c, (c.defaultProps ?? {}) as Record<string, unknown>).catch(() => null);
        const d = r ?? { id: c.id, width: c.width, height: c.height, fps: c.fps, durationInFrames: c.durationInFrames, defaultProps: (c.defaultProps ?? {}) as Record<string, unknown> };
        return { id: d.id, width: d.width, height: d.height, fps: d.fps, durationInFrames: d.durationInFrames, defaultProps: d.defaultProps };
      }),
    );
    if (!id) {
      w.draw = async () => {};
      document.body.dataset.ready = "1";
      return;
    }
    const comp = comps.find((c) => c.id === id);
    if (!comp) throw new Error(`no composition "${id}"; have: ${comps.map((c) => c.id).join(", ")}`);
    let Component = comp.component;
    if (!Component && comp.lazyComponent) Component = (await comp.lazyComponent()).default as React.ComponentType<Record<string, unknown>>;
    const sel = await resolve(comp, { ...(comp.defaultProps ?? {}), ...givenProps(q) });
    const props = sel.props;
    w.__selected = sel;
    const config: VideoConfig = { id: sel.id, width: sel.width, height: sel.height, fps: sel.fps, durationInFrames: sel.durationInFrames, defaultProps: sel.defaultProps, props };

    document.documentElement.style.cssText = `margin:0;padding:0;width:${sel.width}px;height:${sel.height}px;overflow:hidden;`;
    document.body.style.cssText = `margin:0;padding:0;width:${sel.width}px;height:${sel.height}px;overflow:hidden;`;
    // films are laid out for border-box sizing everywhere (measured: padded, fixed-width lines centre on it)
    const sheet = document.createElement("style");
    sheet.textContent = "*, *::before, *::after { box-sizing: border-box; }";
    document.head.appendChild(sheet);
    const box = document.createElement("div");
    box.id = "perplex-stage";
    box.style.cssText = `position:relative;width:${sel.width}px;height:${sel.height}px;overflow:hidden;`;
    document.body.appendChild(box);

    let setFrame: (f: number) => void = () => {};
    const start = Number(q.get("frame") ?? 0);
    const Stage: React.FC = () => {
      const [frame, set] = useState(start);
      setFrame = set;
      return (
        <ConfigContext.Provider value={config}>
          <FrameContext.Provider value={frame}>
            <Component {...props} />
          </FrameContext.Provider>
        </ConfigContext.Provider>
      );
    };
    const root = createRoot(box);
    flushSync(() => root.render(<Stage />));
    await settle();
    w.draw = async (frame: number) => {
      if (w.__renderError) throw new Error(w.__renderError);
      flushSync(() => setFrame(frame));
      await settle();
      if (w.__renderError) throw new Error(w.__renderError);
    };
    document.body.dataset.ready = "1";
  } catch (e) {
    fail(e);
  }
});
