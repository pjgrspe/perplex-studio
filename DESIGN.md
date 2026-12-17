---
name: PERPLEX Studio
description: Perplex the world with us. Make the world look twice. Films, brands and websites, and how we make each one. Free tools to make your own.
colors:
  charcoal: "#0b0b0b"
  paper: "#f5f4ef"
  lime: "#d4ff3a"
  stone: "#ebe9e1"
  ink-grey: "#66645d"
  line: "#d9d6cc"
  dim: "#a5a297"
  ash: "#a9a59a"
  rule-dark: "#3a3935"
  edge-dark: "#4a4843"
  field-dark: "#161616"
  hover-dark: "#2a2926"
  hero-ink: "#fff3df"
  card-white: "#ffffff"
  moss: "#4d5c12"
  alert-red: "#b3261e"
typography:
  hero:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "min(5.5vw, 13.5vh)"
    fontWeight: 800
    lineHeight: 0.88
    letterSpacing: "-0.035em"
    fontVariation: "\"wdth\" 100"
  display:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(min(44px, 10.8vw), 7vw, 128px)"
    fontWeight: 800
    lineHeight: 0.9
    letterSpacing: "-0.045em"
    fontVariation: "\"wdth\" 112"
  price:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(56px, 6vw, 104px)"
    fontWeight: 800
    lineHeight: 0.9
    letterSpacing: "-0.045em"
    fontVariation: "\"wdth\" 112"
  headline:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(32px, 3vw, 52px)"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "-0.035em"
    fontVariation: "\"wdth\" 112"
  title:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(24px, 2.1vw, 34px)"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-0.02em"
  lead:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(19px, 1.5vw, 25px)"
    fontWeight: 400
    lineHeight: 1.4
  body:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "19px"
    fontWeight: 650
    lineHeight: 1
  caption-mono:
    fontFamily: "ui-monospace, Cascadia Mono, Consolas, monospace"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.04em"
rounded:
  thumb: "8px"
  media: "10px"
  chip: "14px"
  panel: "20px"
  desk: "22px"
  card: "28px"
  button: "30px"
  pill: "99px"
spacing:
  gutter: "clamp(20px, 5vw, 96px)"
  section: "clamp(84px, 10vw, 180px)"
  row-gap: "clamp(12px, 1.4vw, 24px)"
  block: "clamp(40px, 5vw, 80px)"
components:
  button-primary:
    backgroundColor: "{colors.charcoal}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    padding: "0 32px"
    height: "60px"
  button-primary-hover:
    backgroundColor: "{colors.hover-dark}"
  button-on-dark:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.charcoal}"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    padding: "0 32px"
    height: "60px"
  button-ghost:
    textColor: "{colors.charcoal}"
    rounded: "{rounded.button}"
    padding: "0 32px"
    height: "60px"
  desk-chip:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.charcoal}"
    rounded: "{rounded.chip}"
    padding: "12px 14px"
  desk-chip-selected:
    backgroundColor: "{colors.charcoal}"
    textColor: "{colors.paper}"
    rounded: "{rounded.chip}"
    padding: "12px 14px"
  booking-desk:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.charcoal}"
    rounded: "{rounded.desk}"
    padding: "10px"
    width: "min(640px, 100%)"
  package-tag:
    textColor: "#d8d5cb"
    rounded: "{rounded.pill}"
    padding: "3px 10px"
  rate-card:
    backgroundColor: "{colors.stone}"
    textColor: "{colors.charcoal}"
    rounded: "{rounded.card}"
    padding: "clamp(24px, 3vw, 48px)"
  rate-card-lead:
    backgroundColor: "{colors.charcoal}"
    textColor: "{colors.paper}"
    rounded: "{rounded.card}"
    padding: "clamp(24px, 3vw, 48px)"
  input-dark:
    backgroundColor: "{colors.field-dark}"
    textColor: "{colors.paper}"
    rounded: "{rounded.chip}"
    padding: "15px 16px"
  live-pill:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.charcoal}"
    rounded: "{rounded.pill}"
    padding: "5px 12px"
---

# Design System: PERPLEX Studio

## Overview

**Creative North Star: "The Desk on the Globe"**

The site is one studio front desk set on a world being designed. A charcoal ground carries the drawn globe and the swipeable worlds; a paper desk sits on it with three packages, the next free start and one Book button; every page after that is proof for the choice and ends at the same desk. The system is built from two materials, charcoal and warm paper, with lime as a signal light that only switches on when something is live.

Density is generous and confident: huge, tight, wide Archivo headlines, short plain lines under them, pill buttons, and big rounded paper or charcoal slabs (rate cards, the promise, the desk) instead of thin bordered boxes. Work is shown as real media at its own aspect ratio, cropped edge to edge in softly rounded frames, labelled with what package it belongs to. Nothing is decorated for its own sake; depth is mostly tonal, with a single soft shadow under the desk where it floats on the globe.

The same vocabulary runs through every surface, from the persuasive pages (home, hire, gallery) to the operating ones (the client project page and the studio admin): the same step names, the same booking labels, the same chips and pills.

**Key Characteristics:**
- Charcoal (#0b0b0b) and paper (#f5f4ef) alternate by section; stone (#ebe9e1) is the quiet third ground.
- Lime (#d4ff3a) is a live-state signal plus the one lime closing band; never decoration.
- Archivo, self-hosted, one family for everything: display at weight 800 and 112% width.
- Pill buttons (30px radius), 14px chips, 20 to 28px slabs, 8 to 10px media frames.
- Headings stand alone: no kicker or eyebrow line above them.
- One booking vocabulary everywhere: "Book the film", "Book the kit", "Start monthly"; nav "Work, How it works, Free toolkit, Book a slot"; five steps "Book and pay, Send the photos, Pick an idea, Review the draft, Get the files".

## Colors

Two warm neutrals doing almost all the work, one acid-lime signal, and a ladder of warm greys between them.

### Primary
- **Signal Lime** (#d4ff3a): live state only. The dot before the next free start date on the booking desk, the tick on the chosen desk chip, the "now" step and live pills on the client project page, the studio's message marker, and the pressed stage and "your turn" tag in the admin. Its one structural use is the closing band (`.last`) on home and gallery, where the desk returns. Text on lime is charcoal; the input placeholder on lime is Moss (#4d5c12).

### Neutral
- **Charcoal** (#0b0b0b): the ground of the hero, the work, "How a job runs", the hire form and every page header; body text on paper; the primary button.
- **Warm Paper** (#f5f4ef): the page ground, the booking desk, the promise panel on charcoal, and the button on dark grounds.
- **Stone** (#ebe9e1): the quiet third ground: standard rate cards, the "who" band and the terms band on hire.
- **Ink Grey** (#66645d): secondary text on paper (descriptions, crossed-out full prices, footer, captions).
- **Line** (#d9d6cc): unselected chip borders, dividers and progress tracks on paper.
- **Dim** (#a5a297) and **Ash** (#a9a59a): secondary text on charcoal (work captions, step descriptions, lead rate card copy). Treat them as one role.
- **Rule Dark** (#3a3935) and **Edge Dark** (#4a4843): step-track rules and chip or field borders on charcoal.
- **Field Dark** (#161616): form fields, choice chips and the pay box on the charcoal booking form.
- **Hover Dark** (#2a2926): hover for the charcoal button; neutral pills on charcoal.
- **Hero Ink** (#fff3df): default text and button colour over the hero worlds; each world may set its own ink.
- **Card White** (#ffffff): working cards on the client project page and the admin.
- **Alert Red** (#b3261e): admin only, for "late" tags and destructive buttons.

### Named Rules
**The Live Light Rule.** Lime means "this is live, or this is yours, right now": a free date, a chosen package, the current step, a running clock. If the element would still be true tomorrow, it is not lime. The lime closing band is the single structural exception, and it is where the desk returns.

**The Two Grounds Rule.** Sections alternate charcoal and paper (stone as the quiet third). A new surface picks one of those grounds; it does not introduce a fourth.

## Typography

**Display Font:** Archivo (self-hosted variable `archivo.woff2`, weights 100 to 900, widths 62% to 125%), with Helvetica Neue, Arial, sans-serif
**Body Font:** Archivo, same file
**Label/Mono Font:** ui-monospace (Cascadia Mono, Consolas) for contact-sheet captions, calendar day codes and agent commands only

**Character:** One grotesque stretched wide and pulled tight for headlines and prices, and left plain and readable for everything else. The width axis, not a second family, is what makes the display voice.

### Hierarchy
- **Hero** (800, min(5.5vw, 13.5vh), 0.88, normal width, uppercase): the opening headline on home and gallery only, one line per span, set over the worlds.
- **Display** (800 at 112% width, clamp(min(44px, 10.8vw), 7vw, 128px), 0.9, -0.045em, balanced): every section headline and the h1 on hire and the project page.
- **Price** (800 at 112% width, clamp(56px, 6vw, 104px), 0.9): rate card prices; the full price sits beside it crossed out at 0.3em in Ink Grey.
- **Headline** (800 at 112% width, clamp(32px, 3vw, 52px), 0.95): package names on rate cards and case study names in the gallery.
- **Title** (700, clamp(24px, 2.1vw, 34px), 1.12): smaller headings inside sections.
- **Lead** (400, clamp(19px, 1.5vw, 25px), 1.4, max about 27em): the line under a section headline.
- **Body** (400, 18px, 1.5): running text; 17px on the project page.
- **Label** (650, 19px): buttons and strong inline labels; chip names at 750, 16px.
- **Caption Mono** (600, 11px, 0.04em, uppercase): only under contact-sheet thumbnails and in calendar strips; hidden below 560px.

### Named Rules
**The Wide Voice Rule.** Display, price and headline type is Archivo 800 at 112% width with negative tracking. Do not reach for another display face; the width axis is the brand.

**The Standalone Heading Rule.** A heading is never introduced by a small kicker or eyebrow line above it. Context goes in the lead line underneath.

## Layout

Full-bleed bands with a single fluid gutter (clamp(20px, 5vw, 96px)) and generous vertical padding (clamp(84px, 10vw, 180px) on home and gallery, clamp(80px, 9vw, 160px) on hire). The hero is one viewport tall (100svh, min 600px): headline at left, globe and worlds behind, the booking desk on the bottom of the content column. Two-column splits (who, how, hire top, hire booking form) collapse to one column at 900px; the home and gallery switch to their stacked phone layout at 760px or any portrait aspect under 4/5, where the world fills the top of the screen and the type sits on the world's own colour beneath it.

Work is laid out in rows whose items share a height: each piece flexes by its own aspect ratio (`--r`), so films, Reels and app previews sit side by side without cropping to a common shape. On phones rows become a two-column grid, with wide pieces spanning both.

The site's form is book-first: the desk opens the home page and closes it on lime, every gallery case ends in a "Book this" row, and the rate card repeats the three bookable packages with their contact sheets. "How a job runs" is a five-column track that becomes a numbered list on phones.

## Elevation & Depth

Flat and tonal. Depth comes from alternating charcoal, paper and stone grounds and from solid slabs placed on a contrasting ground (a paper promise on charcoal, a charcoal lead card among stone cards). The one real shadow belongs to the booking desk, which floats on the globe.

### Shadow Vocabulary
- **Desk lift** (`box-shadow: 0 18px 40px -18px rgb(0 0 0 / 0.55)`): the booking desk only, where it sits over the hero worlds.
- **Glass label** (`background: rgb(10 10 10 / 0.42); backdrop-filter: blur(10px)`): labels and the play tap that sit directly on moving media (the world dial, gallery "tap for sound").

### Named Rules
**The One Lift Rule.** Only the booking desk casts a shadow. Everything else separates by ground colour.

## Shapes

Soft, generous corners that scale with the object: 8px on contact-sheet thumbnails, 10px on media frames, 14px on chips and fields, 16 to 20px on command bars, promise panels and project cards, 22px on the desk, 28px on rate cards, and full pills (30px on a 60px button, 99px on tags). Borders are rare and functional: 2px on unselected desk chips (Line) and on the email field on lime, 1px on package tags, 4px top rules on the step track. Play marks are drawn as a CSS triangle, not an icon glyph.

## Components

> **15 Dec 2026:** the site no longer sells. The booking desk, package chips, package tag, rate card, step track and the Price type role are retired (kept in the code, off the public site). The newsletter signup ("Follow along") is the one call to action. Rebuild this file from the shipped site after the redesign.

### Buttons
Big, round and plain: one clear thing to press.
- **Shape:** full pill (30px radius, 60px tall; 56px inside the desk, 48px in "Book this" rows, 52px on the project page).
- **Primary:** charcoal fill, paper text, 650 weight at 19px, 0 32px padding.
- **On dark:** paper fill, charcoal text (hire top, rate card lead, header "Book a slot" pill).
- **Ghost:** transparent with a 2px inset ring in the current colour.
- **Hover / Focus:** charcoal deepens to Hover Dark (#2a2926); header pill dims with brightness(0.94); every focusable gets a 3px solid currentColor outline offset 4px.
- **Labels:** the booking verb names the package: "Book the film", "Book the kit", "Start monthly"; "Ask us" for bigger jobs.

### Chips (booking desk and hire form)
- **Style:** three equal package chips on paper, 14px radius, 2px Line border, bold name over a price-and-days line in Ink Grey.
- **State:** hover darkens the border to charcoal; chosen inverts to charcoal with paper text and a lime dot in the top-right corner (the lead chip is chosen by default). On the charcoal hire form the chips sit on Field Dark and the chosen one inverts to paper.

### Package tag
- **Style:** a small 1px-outlined pill under each work piece (14px, 650) naming the package it belongs to; dashed and dimmer for "Bigger job, ask us".

### Cards / Containers
- **Rate card:** 28px radius, stone ground, name and price column beside a contact sheet of what you get; the lead package is the charcoal card with a paper button.
- **Promise panel:** 20px radius, the opposite ground of its section.
- **Project page card:** white, 20px radius, 24px padding; the dark variant is charcoal.
- **Shadow Strategy:** none (see The One Lift Rule).

### Inputs / Fields
- **On charcoal (hire form):** Field Dark fill, 1.5px Edge Dark border, 14px radius, 15px 16px padding; focus swaps the border to paper.
- **On lime (signup):** pill, 60px tall, 2px charcoal border, transparent fill, Moss placeholder.
- **On paper (project page):** white fill, 1.5px Line border; focus turns it charcoal.

### Navigation
Logo (masked wordmark in current colour) then Work, How it works, Free toolkit, and "Book a slot" as a pill pushed right. 600 weight, underline on hover. Header sits on charcoal on every page; on phones the middle links drop and the pill stays.

### Booking Desk (signature)
The paper bar on the hero and again on the lime closing band: three package chips, then a row with "Next free start" and the live date (lime dot ringed in charcoal), and the Book button whose label follows the chosen chip. 640px max, 22px radius, the only shadowed element. On phones the button goes full width.

### Step Track (signature)
The five steps, always named Book and pay, Send the photos, Pick an idea, Review the draft, Get the files. On home: big 112% numerals over a 4px top rule. On the project page: a compact five-column track where done steps are paper, the current step is lime, and the rest are Rule Dark.

## Do's and Don'ts

### Do:
- **Do** keep every surface on charcoal (#0b0b0b), paper (#f5f4ef) or stone (#ebe9e1), and reserve lime (#d4ff3a) for live state and the closing desk band.
- **Do** set display type in Archivo 800 at 112% width with negative tracking, from the self-hosted file.
- **Do** end every persuasive page and every work piece in a booking action with the package already named.
- **Do** use the exact labels: "Book the film", "Book the kit", "Start monthly"; nav "Work, How it works, Free toolkit, Book a slot"; steps "Book and pay, Send the photos, Pick an idea, Review the draft, Get the files".
- **Do** show work at its own aspect ratio in 10px-rounded frames, rows sharing a height.

### Don't:
- **Don't** put a kicker or eyebrow line above a heading.
- **Don't** use lime for decoration, static emphasis or code colouring; if it is not live, it is not lime.
- **Don't** add shadows beyond the booking desk lift.
- **Don't** introduce a second display family or a system display face.
- **Don't** rename the steps or the booking labels on one surface only.
