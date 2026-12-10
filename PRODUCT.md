# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Primary: founders launching a product.** Mostly non-technical, many direct-to-consumer brands, anywhere in the world (paying in USD). They have the product and the photos, not the time or the design team. Their job: get a launch film, Reels and posts that look world-class, fast, at a known price, without calls or agencies.
- **Secondary: people who build with AI agents** (Claude Code and similar) and want the free, open-source toolkit the studio runs on.
- **After booking: the same founder as a client,** working through their private project page: sending photos, picking an idea, reviewing a draft, downloading files.

## Product Purpose
PERPLEX Studio is a one-person design studio, directed by Patrick Jason Gorospe, that makes launch films, Reels and posts in days, quoted per launch. It runs on its own toolkit (the perplex-studio skill and PERPLEX Render, its own video engine), which is free and open source. The website's job is to turn a founder's first visit into a booked, paid slot, and then to carry the whole job (files, ideas, draft, final) without calls. Success: five paying clients by 28 Feb 2027; a booked slot every week after that.

## Positioning
- The founder line, used across the site: "Short on time? Hire the studio. Short on tools? Take ours, free."
- The client's real product is never redrawn: their own photos, with the world made around them.
- Every job starts with 2 or 3 ideas pitched to the client before anything is made.
- Prices are fixed and public, and the date is promised: refund if no idea is right, or if we miss the date.
- The studio's taste is written down as rules anyone can read in the open toolkit.

## Operating Context
- Founders arrive from Instagram, TikTok, Product Hunt (12 Jan 2027 launch), direct outreach and the free toolkit; many on phones.
- Booking (from 11 Dec 2026, quote mode): no prices on the site. The client picks what they need and what they have and sends a request; the studio replies within a day with a quote, an order link in pesos (PH) or dollars (abroad). They pay by GCash or bank transfer (the studio confirms it by hand on the order, then the private project page opens, `/p/#<link>`), or by card or PayPal where it's live. `PRICES=show` on the Pages project brings the price list and self-serve checkout back.
- The studio works from `/studio/` (jobs, stages, refunds, start dates). The clock starts when photos arrive and pauses while the job waits on the client.
- Emails from studio@perplextheworld.com (Brevo) for bookings and updates; a mailing list for launch news.
- The CEO works on this in evenings alongside a day job; delivery promises must survive that.

## Capabilities and Constraints
- **Packages (locked 9 Dec 2026; hidden from the site since 11 Dec while the studio sells in the Philippines by quote). Founding prices for the first five clients, full price shown crossed out:**
  - Launch film: $250 (full $400). 15 to 30 s, 9:16 and 16:9, idea, script, licensed music. 3 working days.
  - Launch kit: $650 (full $1,200). A film, 3 Reels and 6 posts from one world, a 2-week calendar with captions. 7 working days.
  - Monthly studio: $490/mo (full $900). 4 Reels and 12 posts a month, calendar and captions. Two clients at a time. By request (no self-serve checkout) until monthly billing exists.
- Terms: one round of changes; the clock starts when photos arrive; the client sends a clean high-res product photo, logo and fonts; no filming, posting or ad spend.
- Promise: full refund if none of the ideas is right; if late, 25% back for up to 2 working days, then a full refund and they keep the work. The clock counts working days (Mon to Fri, Philippine time). Drafts are watermarked until delivery. Monthly: each month stands alone.
- Websites, 3D and app store pages appear in the work but are not packaged: "bigger jobs, ask us".
- Static site in `docs/` on Cloudflare Pages, Pages Functions in `functions/` (booking, PayPal, project pages, signup). Published with `node tools/site.mjs publish`.
- Payments: GCash and bank transfer (details in the studio's Settings, shown only on a priced order link), confirmed by hand; PayPal Business for clients abroad (setup pending).
- Undecided: the CEO's photo for the site; part B of the project page (idea picking, timed draft notes, watermark).

## Brand Commitments
- Name: PERPLEX Studio, "Perplex the world". Started as PERPLEX Clothing Co. by the CEO at 16 in Pampanga.
- Naming: "the studio" is always the people you hire; "the toolkit" is the free download; PERPLEX Render is named once, inside the toolkit section.
- Credits read "Directed by PERPLEX". The CEO's name and face go on the studio.
- Voice: plain, short, warm, confident; no hype, no AI clichés, no jargon or internal codes.
- Keep the established look (confirmed 9 Dec 2026): charcoal and paper with lime, Archivo, the drawn-globe hero ("the world being designed").

## Evidence on Hand
- The work: `docs/gallery/` and `docs/gallery/media/`, films, Reels, posters and a live site for brands the studio invented (Tessel, Sandlark, Veyra, Halden, Oro, Ninth Room, Linden Row, Pelloway, Orrolo, Ferro and more). Every brand is fictional and labelled so.
- The Spokewell Reel, made by the toolkit from one message in about 40 minutes.
- The open rulebook: `.agents/skills/perplex-studio/references/lessons.md`.
- None yet: paying clients, testimonials, client work, press. Never invent them.

## Product Principles
1. Prove with the work, then price it: a founder sees what they'd get before what it costs.
2. One path, two doors: every page leads to booking a slot; the free toolkit is the honest second door.
3. Fixed and visible: prices, dates, terms and the promise are stated up front, never "contact us for a quote".
4. No calls needed: everything a client does happens on the site.
5. A person directs it: the studio is a named human with taste, not a tool.
