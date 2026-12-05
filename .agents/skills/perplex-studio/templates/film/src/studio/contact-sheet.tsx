import React from "react";
import { Composition, registerRoot } from "@perplex/frames";

/** Review sheet for studio-film.mjs check: many frames of one film in a single image, numbered. */
type Props = { shots: { frame: number; src: string }[]; cols: number; w: number; h: number };
const GAP = 8;
const LABEL = 26;

const Sheet: React.FC<Props> = ({ shots, cols, w, h }) => (
  <div style={{ width: "100%", height: "100%", background: "#111", display: "grid", gridTemplateColumns: `repeat(${cols}, ${w}px)`, gap: GAP, padding: GAP, boxSizing: "border-box", alignContent: "start" }}>
    {shots.map((s) => (
      <div key={s.frame} style={{ color: "#fff", font: "600 17px sans-serif" }}>
        <img src={s.src} width={w} height={h} style={{ display: "block" }} />
        <div style={{ height: LABEL, lineHeight: `${LABEL}px` }}>{s.frame}</div>
      </div>
    ))}
  </div>
);

registerRoot(() => (
  <Composition
    id="Sheet"
    component={Sheet}
    width={100}
    height={100}
    fps={30}
    durationInFrames={1}
    defaultProps={{ shots: [], cols: 1, w: 100, h: 100 } as Props}
    calculateMetadata={({ props }) => ({
      width: props.cols * (props.w + GAP) + GAP,
      height: Math.max(1, Math.ceil(props.shots.length / props.cols)) * (props.h + LABEL + GAP) + GAP,
    })}
  />
));
