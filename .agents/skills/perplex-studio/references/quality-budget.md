# Quality Budget: The Best Output, at a Cost the User Chose

Aim for the best piece this idea can be, every time. Code, our own renderer and real photos are the base. When an upgrade would make the piece clearly better, propose it. Never spend credits, tokens or paid API calls without the user's yes.

## When
Once the idea is picked (after the Kill Room in [ideation-craft](./ideation-craft.md)), before building. Ask once per job, in the same message as the build plan. Ask again only if the plan changes the spend.

## What to offer
Run `detect-engines.mjs` first and offer only what is ready (or say what one would need to set up). For each upgrade, say in one line:
- **What the viewer would see differently.** Concretely: "the steam and window light are real instead of drawn", not "higher quality".
- **What it costs:** how many generations (stills, seconds of video, voice minutes) and the engine's price if you know it from its own docs or the user's plan. Never guess a price: when unknown, give the count and say the price is unknown.
- **The free way:** what you'd make without it, and how close that gets.

Upgrades worth offering, when the idea needs them:
- **AI stills** (Gemini image models, Nano Banana): worlds, environments, materials, hands, light plates, moodboards, backgrounds behind the real product.
- **AI video plates** (Gemini Omni, Veo, Higgsfield, Kling; see [ai-cinema](./ai-cinema.md)): atmosphere, liquid, steam, fabric, camera moves through a place.
- **3D** (Blender if installed, else the Three.js stage): product turntables, rooms, sun studies.
- **Voice** (ElevenLabs or another paid voice) when the free voice would sound flat for this brand.
- **More takes:** extra generations to pick the best one from, instead of keeping the first.

Never generate the client's product, logo, label or any words: those stay real and are composited in, and type is set in code ([ai-cinema](./ai-cinema.md), "The Studio Rule").

## How to ask
Give three levels and recommend one, with the reason in one sentence:
1. **Free:** our own tools only. Say what this gives up.
2. **Smart (usually the recommendation):** only the upgrades that change what the viewer sees in the replay moment or the first 1.5 seconds.
3. **Max:** every upgrade that helps, plus extra takes.

For each upgrade, also say **who generates it**:
- **The agent, by API** (when `detect-engines.mjs` shows the key): spends API credits; nothing for the user to do.
- **The user, in their own app** (Gemini, Google Flow, Higgsfield, or any tool they use on their own plan): no API credits, but it takes the user's time and the app's own limits. Offer this whenever the user has such a plan, or asks for prompts.

For a paid client job, compare the spend with what the order is worth, and say so ("about 6% of the order"). The director decides, never the client chat.

## After the answer
- Write it down: in a campaign, to the storyboard as `qualityBudget`; for a film, in the film's notes next to the idea. The shape: `{ "level": "free | smart | max", "approvedBy": "user", "upgrades": ["…"], "limit": "what was agreed, e.g. 12 stills and 20 s of video", "limitUsd": 20 }`. `limitUsd` is what you pass to `gen-video.mjs --limit` when you generate by API; the script won't go past it. `validate-campaign.mjs` warns when it is missing.
- Stay inside the limit. If a take fails and more are needed, ask before going over.
- Spend where it shows: explore cheap (stills first, then 3 to 5 s video takes at 480p), and spend the finishing resolution only on the picked shots. Price a plan with `gen-video.mjs --estimate` and `gen-image.mjs --estimate` before you offer it. On Higgsfield an exploration round of 20 stills costs under $0.15; a video take $0.25 (480p, 5 s) to $1 (1080p).
- **Price the chained one-take when the idea is one continuous action** ([ai-cinema](./ai-cinema.md) §2b): n shots × about $1.25 each (a 480p test at about $0.25, then the 1080p final at about $1.00 for 5 s), plus stills for the base plate. Four shots is about $5 to $6. Don't size the budget for one AI shot when the premium answer is a chain.
- **Posts are crops of the film's world** (frames of the same table, the same light), not a separate card style, so they cost nothing extra and match the film.
- Afterwards, say what was actually used.
- "You decide" from the user means **Smart**, within a limit you state in the same message.

## When the user generates: the prompt pack
Write `prompts.md` in the job or campaign folder. Direct it the way `ai-cinema.md` section 1b says: the product is sacred, the world is free, and at least half the shots show something a phone couldn't. It opens with an **exploration round** (10 to 15 quick takes across 3 or 4 worlds, for a contact sheet the user picks from), then the finished shots, one block per shot, each ready to paste:
- **Beat and technique:** which beat of the idea the shot serves (hook, answer, proof, reason, action), and how the real product stays exact: landing on the real photo as the last frame, ingredients, hiding the drift, or a plate we composite into.
- **Where:** which app and mode (e.g. "Google Flow, frames to video" or "Gemini, image").
- **Upload first:** the exact files to attach as references or first and last frames (the real product photo, the look still), by path.
- **The prompt**, in one paste-ready code block: subject and action, camera and lens, the one light direction, palette from `brand.tokens.json`, length and aspect ratio, and "no text, no logos, nothing printed on the product".
- **Takes:** how many to make, and what to pick between (e.g. "steam that rises, not swirls").
- **Save as:** the exact file name and folder (e.g. `04_assets/gen/shot-02-take-1.mp4`).

End the pack with **where labels are read**: the shots and moments where the product's print is legible, which must come from the real photo, so the check after generation knows where to look.

Keep every prompt self-contained: the app has none of this conversation. Then wait for the files, look at every take (stills and frames from each video), keep the best, and say which one and why. Build with them only after that. Never claim a generated file exists before the user has saved it.
