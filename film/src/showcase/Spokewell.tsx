import React from "react";
import { AbsoluteFill, Audio, staticFile } from "@perplex/frames";
import { Stage3D } from "../studio/Stage3D";

/**
 * SPOKEWELL: a bike repair van in Leeds that comes to your door. 9:16 Reel.
 * Made by an agent that had only this skill and a five-line brief.
 * Idea: one house front, two jobs. Upstairs you get on with your day; downstairs, in the van, your bike gets fixed.
 * Every word is painted on something real: the wall, the van, the van's hatch, a plate by the door.
 * Grid: 120 BPM, one beat = 15 frames. 32 beats = 480 frames = 16s. One continuous shot.
 *
 * Shot plan (beats)
 *   0      Yellow bike by the front door, flat and chain off. "Bike broken? Stay in." Saddle drops on 1, pedal on 2.
 *   3-5    seam: the van drives in across the wall and stops on 5. "Spokewell. Bike repair at your door."
 *   8-10   seam: the hatch swings up and becomes the next sign as the camera pulls back. "Get on with your day."
 *   10-16  Whole house. Laptop, then tea upstairs; saddle (12) and pedal (13) go back on downstairs. The sun crosses the street.
 *   16-21  seam: push into the open van. Chain snaps on (18), three pumps fill the tyre (20, 20.5, 21).
 *   21-23  seam: the hatch closes over the bike.
 *   23-24  seam: the van leaves and its tail uncovers the bike, fixed, and the price. 24 (hit)
 *   26     "Book online. Link in bio." lands by the door. 27 the door opens, you are still holding your tea.
 *
 * The set is three.js: public/showcase/spokewell (bike.js, street.js, film.js).
 */
export const SPOKEWELL_FRAMES = 32 * 15;

export const SpokewellReel: React.FC<{ muted?: boolean }> = ({ muted = false }) => (
  <AbsoluteFill style={{ background: "#964634" }}>
    <Stage3D src="showcase/spokewell/set.html" at={(sec) => sec * 30} />
    {muted ? null : <Audio src={staticFile("showcase/spokewell/soundtrack.wav")} />}
  </AbsoluteFill>
);
