/**
 * PERPLEX Render runtime: a frame-driven React runtime with the component and hook surface our films
 * use (Composition, Sequence, Freeze, AbsoluteFill, Img, Audio, OffthreadVideo, useCurrentFrame,
 * useVideoConfig, delayRender, continueRender, staticFile, registerRoot) plus the pure math.
 *
 * The bundler aliases the module name the films import to this file, so the films compile unchanged.
 * Written clean-room from the behaviour the films rely on (and measured black-box against reference frames).
 *
 * Time model: the host sets one absolute frame for the whole tree. A Sequence shifts it by `from`
 * and only renders its children while the shifted frame is inside [0, durationInFrames). A Freeze
 * pins the frame its children see. useCurrentFrame() = (pinned frame or absolute frame) minus the
 * sum of enclosing Sequence offsets since the nearest Freeze.
 */
import React, { createContext, forwardRef, useCallback, useContext, useLayoutEffect, useRef } from "react";
import { Easing, interpolate, interpolateColors, measureSpring, spring } from "./math.mjs";

export { Easing, interpolate, interpolateColors, measureSpring, spring };

// ─────────────────────────────────────────────── render blocking

type Handle = number;
const pending = new Map<Handle, { label: string; since: number; timeout: number }>();
let nextHandle = 1;
let wake: (() => void)[] = [];
const notify = () => {
  const w = wake;
  wake = [];
  for (const f of w) f();
};

/** Hold the current frame until continueRender(handle) is called. */
export function delayRender(label?: string, opts?: { timeoutInMilliseconds?: number; retries?: number }): Handle {
  const h = nextHandle++;
  pending.set(h, { label: label ?? `handle ${h}`, since: performance.now(), timeout: opts?.timeoutInMilliseconds ?? 30000 });
  return h;
}

export function continueRender(handle: Handle): void {
  if (pending.delete(handle)) notify();
}

/** Abort the render with an error (shown by the renderer). */
export function cancelRender(err: unknown): never {
  const e = err instanceof Error ? err : new Error(String(err));
  (window as unknown as { __renderError?: string }).__renderError = e.stack ?? e.message;
  throw e;
}

/** Resolve once nothing holds the frame, fonts are in and pending layout work has run. */
export async function settle(): Promise<void> {
  // let effects scheduled by the commit run before counting holds
  await new Promise<void>((r) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => r();
    c.port2.postMessage(0);
  });
  for (;;) {
    if (pending.size === 0) {
      await document.fonts.ready;
      if (pending.size === 0) return;
    }
    await new Promise<void>((r) => {
      wake.push(r);
      setTimeout(r, 250);
    });
    const now = performance.now();
    for (const [, p] of pending) {
      if (now - p.since > p.timeout) throw new Error(`delayRender "${p.label}" was not continued within ${p.timeout} ms`);
    }
  }
}

export const __pendingLabels = () => [...pending.values()].map((p) => p.label);

// ─────────────────────────────────────────────── files

/** A path inside the public folder, as served by the renderer (public files sit at the site root). */
export function staticFile(p: string): string {
  if (/^(https?:|data:|blob:)/.test(p)) return p;
  return "/" + p.replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/");
}

// ─────────────────────────────────────────────── time

export type VideoConfig = { id: string; width: number; height: number; fps: number; durationInFrames: number; defaultProps: Record<string, unknown>; props: Record<string, unknown> };

type Timeline = {
  /** frame pinned by the nearest Freeze, or null to follow the absolute frame */
  fixed: number | null;
  /** sum of Sequence `from` values since the nearest Freeze (or the root) */
  offset: number;
  /** absolute frame at which this subtree's frame 0 plays, for audio placement */
  absStart: number;
  /** absolute window [lo, hi) during which this subtree is on screen, for audio trimming */
  lo: number;
  hi: number;
  frozen: boolean;
};

export const ConfigContext = createContext<VideoConfig | null>(null);
export const FrameContext = createContext<number>(0);
export const TimelineContext = createContext<Timeline>({ fixed: null, offset: 0, absStart: 0, lo: -Infinity, hi: Infinity, frozen: false });

export function useCurrentFrame(): number {
  const abs = useContext(FrameContext);
  const tl = useContext(TimelineContext);
  return (tl.fixed ?? abs) - tl.offset;
}

export function useVideoConfig(): VideoConfig {
  const c = useContext(ConfigContext);
  if (!c) throw new Error("useVideoConfig() must be used inside a composition");
  return c;
}

// ─────────────────────────────────────────────── layout

// pinned to all four edges with no explicit size, so padding and borders stay inside the box
const FILL: React.CSSProperties = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, display: "flex", flexDirection: "column" };

export const AbsoluteFill = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ style, ...rest }, ref) => (
  <div ref={ref} {...rest} style={{ ...FILL, ...style }} />
));
AbsoluteFill.displayName = "AbsoluteFill";

type SequenceProps = {
  from?: number;
  durationInFrames?: number;
  layout?: "absolute-fill" | "none";
  name?: string;
  style?: React.CSSProperties;
  className?: string;
  showInTimeline?: boolean;
  children?: React.ReactNode;
};

export const Sequence: React.FC<SequenceProps> = ({ from = 0, durationInFrames = Infinity, layout = "absolute-fill", style, className, children }) => {
  const parent = useContext(TimelineContext);
  const frame = useCurrentFrame();
  const local = frame - from;
  if (local < 0 || local >= durationInFrames) return null;
  const absStart = parent.absStart + from;
  const tl: Timeline = {
    fixed: parent.fixed,
    offset: parent.offset + from,
    absStart,
    lo: Math.max(parent.lo, absStart),
    hi: Math.min(parent.hi, absStart + durationInFrames),
    frozen: parent.frozen,
  };
  const body = <TimelineContext.Provider value={tl}>{children}</TimelineContext.Provider>;
  if (layout === "none") return body;
  return (
    <AbsoluteFill style={style} className={className}>
      {body}
    </AbsoluteFill>
  );
};

/** Children see `frame` for as long as the Freeze is mounted. */
export const Freeze: React.FC<{ frame: number; active?: boolean | ((f: number) => boolean); children?: React.ReactNode }> = ({ frame, active = true, children }) => {
  const parent = useContext(TimelineContext);
  const now = useCurrentFrame();
  const on = typeof active === "function" ? active(now) : active;
  if (!on) return <>{children}</>;
  return <TimelineContext.Provider value={{ ...parent, fixed: frame, offset: 0, frozen: true }}>{children}</TimelineContext.Provider>;
};

// ─────────────────────────────────────────────── media

type ImgProps = React.ImgHTMLAttributes<HTMLImageElement> & { maxRetries?: number; pauseWhenLoading?: boolean; delayRenderTimeoutInMilliseconds?: number };

/** An <img> that holds the frame until it is loaded and decoded. */
export const Img = forwardRef<HTMLImageElement, ImgProps>(({ maxRetries: _r, pauseWhenLoading: _p, delayRenderTimeoutInMilliseconds, onLoad, onError, src, ...rest }, outer) => {
  const ref = useRef<HTMLImageElement | null>(null);
  const setRef = useCallback(
    (el: HTMLImageElement | null) => {
      ref.current = el;
      if (typeof outer === "function") outer(el);
      else if (outer) outer.current = el;
    },
    [outer],
  );
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !src) return;
    const h = delayRender(`image ${src}`, { timeoutInMilliseconds: delayRenderTimeoutInMilliseconds });
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        continueRender(h);
      }
    };
    const decoded = () => el.decode().then(finish, finish);
    if (el.complete && el.naturalWidth > 0) decoded();
    else {
      el.addEventListener("load", decoded, { once: true });
      el.addEventListener("error", finish, { once: true });
    }
    return finish;
  }, [src, delayRenderTimeoutInMilliseconds]);
  return <img ref={setRef} src={src} onLoad={onLoad} onError={onError} {...rest} />;
});
Img.displayName = "Img";

export type AudioEntry = { src: string; startFrame: number; trimStartFrames: number; fromFrame: number; toFrame: number; volume: number; playbackRate: number };

type AudioProps = {
  src: string;
  volume?: number | ((f: number) => number);
  startFrom?: number;
  trimBefore?: number;
  endAt?: number;
  trimAfter?: number;
  playbackRate?: number;
  muted?: boolean;
  loop?: boolean;
};

/**
 * Audio draws nothing; it registers where its file plays on the absolute timeline into window.__audio,
 * and the renderer mixes those files after the frames are captured.
 */
export const Audio: React.FC<AudioProps> = ({ src, volume = 1, startFrom, trimBefore, endAt, trimAfter, playbackRate = 1, muted }) => {
  const tl = useContext(TimelineContext);
  const trimStart = trimBefore ?? startFrom ?? 0;
  const trimEnd = trimAfter ?? endAt;
  useLayoutEffect(() => {
    if (muted || tl.frozen) return;
    // the file's frame 0 plays at absStart - trimStart; it is heard while every enclosing Sequence is on screen
    const startFrame = tl.absStart - trimStart / playbackRate;
    const hi = trimEnd === undefined ? tl.hi : Math.min(tl.hi, tl.absStart + (trimEnd - trimStart) / playbackRate);
    const entry: AudioEntry = {
      src,
      startFrame,
      trimStartFrames: trimStart,
      fromFrame: tl.lo,
      toFrame: hi,
      volume: typeof volume === "function" ? volume(0) : volume,
      playbackRate,
    };
    const w = window as unknown as { __audio?: Record<string, AudioEntry> };
    w.__audio ??= {};
    w.__audio[JSON.stringify(entry)] = entry;
  }, [src, tl.absStart, tl.lo, tl.hi, tl.frozen, trimStart, trimEnd, playbackRate, muted, volume]);
  return null;
};

type VideoProps = Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string;
  startFrom?: number;
  trimBefore?: number;
  playbackRate?: number;
  volume?: number;
  muted?: boolean;
  transparent?: boolean;
  toneMapped?: boolean;
  delayRenderTimeoutInMilliseconds?: number;
};

/**
 * A video drawn as a still per frame: the renderer decodes the frame for the current time with FFmpeg
 * (GET /__perplex/frame) and the page shows it as an image, holding the render until it is decoded.
 * Frame-exact, any codec FFmpeg reads, and silent (audio comes from <Audio>).
 */
export const OffthreadVideo: React.FC<VideoProps> = ({ src, startFrom, trimBefore, playbackRate = 1, volume: _v, muted: _m, transparent: _t, toneMapped: _tm, delayRenderTimeoutInMilliseconds, ...rest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const trim = trimBefore ?? startFrom ?? 0;
  const time = Math.max(0, (trim + frame * playbackRate) / fps);
  const url = `/__perplex/frame?src=${encodeURIComponent(src)}&t=${time.toFixed(6)}`;
  // a clip that cannot be decoded stops the render (an empty tile is never what the film meant)
  const failed = useCallback(() => {
    (window as unknown as { __renderError?: string }).__renderError = `video frame could not be decoded: ${src} at ${time.toFixed(3)}s (is the file in the public folder?)`;
  }, [src, time]);
  return <Img src={url} delayRenderTimeoutInMilliseconds={delayRenderTimeoutInMilliseconds ?? 120000} {...rest} onError={failed} />;
};

/** In this renderer a Video is drawn the same way as an OffthreadVideo (frame-exact, silent). */
export const Video = OffthreadVideo;

// ─────────────────────────────────────────────── compositions

export type CompositionProps<P = Record<string, unknown>> = {
  id: string;
  component?: React.ComponentType<P>;
  lazyComponent?: () => Promise<{ default: React.ComponentType<P> }>;
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  defaultProps?: P;
  schema?: unknown;
  /** Called with the final props before rendering; may change size, fps, length or the props themselves. */
  calculateMetadata?: (o: { props: P; defaultProps: P; compositionId: string; abortSignal: AbortSignal }) => CalculatedMetadata<P> | Promise<CalculatedMetadata<P>>;
};

export type CalculatedMetadata<P> = { width?: number; height?: number; fps?: number; durationInFrames?: number; props?: P };

export type Registered = Omit<CompositionProps, "calculateMetadata"> & { calculateMetadata?: unknown; component: React.ComponentType<Record<string, unknown>> };
export const CollectContext = createContext<((c: Registered) => void) | null>(null);

/** Declares a composition. Renders nothing; the host collects it and mounts one by id. */
export function Composition<P>(props: CompositionProps<P>) {
  const collect = useContext(CollectContext);
  if (collect) collect(props as unknown as Registered);
  return null;
}

/** Folder only groups compositions in an editor; here it passes children through. */
export const Folder: React.FC<{ name: string; children?: React.ReactNode }> = ({ children }) => <>{children}</>;

type RootListener = (root: React.ComponentType) => void;
let registeredRoot: React.ComponentType | null = null;
const rootListeners: RootListener[] = [];

export function registerRoot(root: React.ComponentType): void {
  registeredRoot = root;
  for (const l of rootListeners) l(root);
}

export function onRoot(l: RootListener): void {
  if (registeredRoot) l(registeredRoot);
  else rootListeners.push(l);
}

export function getInputProps(): Record<string, unknown> {
  try {
    return JSON.parse(new URLSearchParams(location.search).get("props") ?? "{}");
  } catch {
    return {};
  }
}
