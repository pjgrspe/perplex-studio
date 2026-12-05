// Types for "@perplex/frames", the PERPLEX Render runtime (engine/runtime/index.tsx). Generated from it with tsc; see tools/frames-types.mjs.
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
import React from "react";
import { Easing, interpolate, interpolateColors, measureSpring, spring } from "./math";
export { Easing, interpolate, interpolateColors, measureSpring, spring };
type Handle = number;
/** Hold the current frame until continueRender(handle) is called. */
export declare function delayRender(label?: string, opts?: {
    timeoutInMilliseconds?: number;
    retries?: number;
}): Handle;
export declare function continueRender(handle: Handle): void;
/** Abort the render with an error (shown by the renderer). */
export declare function cancelRender(err: unknown): never;
/** Resolve once nothing holds the frame, fonts are in and pending layout work has run. */
export declare function settle(): Promise<void>;
export declare const __pendingLabels: () => string[];
/** A path inside the public folder, as served by the renderer (public files sit at the site root). */
export declare function staticFile(p: string): string;
export type VideoConfig = {
    id: string;
    width: number;
    height: number;
    fps: number;
    durationInFrames: number;
    defaultProps: Record<string, unknown>;
    props: Record<string, unknown>;
};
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
export declare const ConfigContext: React.Context<VideoConfig>;
export declare const FrameContext: React.Context<number>;
export declare const TimelineContext: React.Context<Timeline>;
export declare function useCurrentFrame(): number;
export declare function useVideoConfig(): VideoConfig;
export declare const AbsoluteFill: React.ForwardRefExoticComponent<React.HTMLAttributes<HTMLDivElement> & React.RefAttributes<HTMLDivElement>>;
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
export declare const Sequence: React.FC<SequenceProps>;
/** Children see `frame` for as long as the Freeze is mounted. */
export declare const Freeze: React.FC<{
    frame: number;
    active?: boolean | ((f: number) => boolean);
    children?: React.ReactNode;
}>;
/** An <img> that holds the frame until it is loaded and decoded. */
export declare const Img: React.ForwardRefExoticComponent<React.ImgHTMLAttributes<HTMLImageElement> & {
    maxRetries?: number;
    pauseWhenLoading?: boolean;
    delayRenderTimeoutInMilliseconds?: number;
} & React.RefAttributes<HTMLImageElement>>;
export type AudioEntry = {
    src: string;
    startFrame: number;
    trimStartFrames: number;
    fromFrame: number;
    toFrame: number;
    volume: number;
    playbackRate: number;
};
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
export declare const Audio: React.FC<AudioProps>;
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
export declare const OffthreadVideo: React.FC<VideoProps>;
/** In this renderer a Video is drawn the same way as an OffthreadVideo (frame-exact, silent). */
export declare const Video: React.FC<VideoProps>;
export type CompositionProps<P = Record<string, unknown>> = {
    id: string;
    component?: React.ComponentType<P>;
    lazyComponent?: () => Promise<{
        default: React.ComponentType<P>;
    }>;
    width: number;
    height: number;
    fps: number;
    durationInFrames: number;
    defaultProps?: P;
    schema?: unknown;
    /** Called with the final props before rendering; may change size, fps, length or the props themselves. */
    calculateMetadata?: (o: {
        props: P;
        defaultProps: P;
        compositionId: string;
        abortSignal: AbortSignal;
    }) => CalculatedMetadata<P> | Promise<CalculatedMetadata<P>>;
};
export type CalculatedMetadata<P> = {
    width?: number;
    height?: number;
    fps?: number;
    durationInFrames?: number;
    props?: P;
};
export type Registered = Omit<CompositionProps, "calculateMetadata"> & {
    calculateMetadata?: unknown;
    component: React.ComponentType<Record<string, unknown>>;
};
export declare const CollectContext: React.Context<(c: Registered) => void>;
/** Declares a composition. Renders nothing; the host collects it and mounts one by id. */
export declare function Composition<P>(props: CompositionProps<P>): any;
/** Folder only groups compositions in an editor; here it passes children through. */
export declare const Folder: React.FC<{
    name: string;
    children?: React.ReactNode;
}>;
type RootListener = (root: React.ComponentType) => void;
export declare function registerRoot(root: React.ComponentType): void;
export declare function onRoot(l: RootListener): void;
export declare function getInputProps(): Record<string, unknown>;
