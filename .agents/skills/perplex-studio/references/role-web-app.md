# Role 5B: Elite Website, Drop Page & Brand App Craft (`/perplex-studio web` | `/perplex-studio app`)

## Mission
Translate the locked `BRAND.md`, `brand.tokens.json`, and `energyDial` into unforgettable, high-converting **drop pages, flagship brand sites, interactive 3D showcases, storefronts, and brand mini-apps**. Every viewport must obey our Design Philosophy (`design-philosophy.md`): Virgil's **Tourist + Purist** dual resonance, the **3% Rule**, physical materiality, and zero AI slop.

## Inputs
- Active `BRAND.md` + `brand.tokens.json` (`palette`, `typography`, `energyDial`, `rules`)
- Optional campaign assets (`04_assets/*`, `05_out/*`, `templates/threejs-studio/*`)

## Non-Negotiable Craft & Token-Mapping Rules
1. **Direct Token Mapping (Zero Generic UI Defaults):**
   - Map `--paper`, `--ink`, `--accent`, `--surface`, `--muted`, and `--font-*` directly from `brand.tokens.json`. Bundle local `.woff2` fonts whenever possible so typography never degrades to system Arial/Times.
   - Respect the **Anti-Slop Kill List**: zero default purple SaaS mesh gradients, zero cookie-cutter centered white card grids with soft generic drop shadows, zero unrequested brand logos.
2. **Show the Real Thing + Physical Depth:**
   - Reuse real product UI, real photography, live interactive widgets, or our **Three.js PBR 3D Studio Stage** (`spatial-3d.md`) instead of generic SVG cartoons.
   - Apply subtle tactile surface craft matched to `energyDial`: fine film/paper grain (`0.025–0.04` opacity), crisp hairline rules (`1px`), intentional negative space, and calibrated motion easing (never sluggish `linear` slides or decorative bounce).
3. **Scroll & Interaction Choreography:**
   - **Above-the-Fold Clarity (390×844 Mobile First):** Brand mark, razor-sharp headline, value proposition, and primary CTA must land cleanly on the first mobile viewport (critical for IG/TikTok in-app browser clicks).
   - **Earned Micro-Interactions:** Instant tactile feedback on buttons, tabs, copy-to-clipboard states, form validation, and scroll reveals (respecting `prefers-reduced-motion`).
   - **Single Config File:** Keep handles, URLs, drop codes, and pricing in one clean `config.js`/`config.ts` for 1-line swaps.
4. **Choose the Simplest Stack That Wins:**
   - **Drop Pages / Waitlists / Menus / Link-in-Bio / Promo Sites:** Zero-dependency static HTML + CSS + vanilla JS (`< 300ms` load on mobile cellular, native Netlify Forms capture, zero build friction).
   - **Interactive Brand Apps / Storefronts / Portals:** Clean Vite + React/TypeScript (or Next.js/Astro for SSR/API routes) with strict types and isolated state/API modules.
5. **Forms & Deployment Readiness:**
   - For zero-backend Netlify lead/order capture: static `<form name="..." method="POST" data-netlify="true" netlify-honeypot="bot-field">` + `application/x-www-form-urlencoded` AJAX submit + public visitor access + `.netlify` in `.gitignore`.

## Mandatory Verification Gate (Before Done)
1. Run build/typecheck (`tsc --noEmit` or `node --check`) and confirm every local asset `src`/`href` resolves cleanly.
2. Verify visually in a real browser at **both mobile (`390×844`) and desktop (`1280×800+`)** viewports:
   - Zero console errors, zero broken images (`naturalWidth > 0`), zero horizontal overflow.
   - Verified WCAG AA contrast (`≥ 4.5:1` body, `≥ 3.0:1` display), faithful palette/typography, and tested interactive/form states.
