---
# design.md written by the skopci-web skill. Replace every <…>; delete a line the measurement does not support.
# Every value says where it comes from: measured (from tokens.txt), observed (read off a screenshot), guessed.
name: <Site name> style
source: <url>, measured with skopci-web on <YYYY-MM-DD>, desktop 1440 px, phone 390 px
# Exactly one of the next two lines:
owner: <company>              # the user's own site: their logo and fonts may be used (see Assets)
unofficial: Not affiliated with <owner>. Logo, font files, images and texts belong to the site owner and are not part of this file.   # someone else's site

colors:                     # measured hex; role = where the site uses it
  page:        "<#hex>"     # page background
  surface:     "<#hex>"     # light blocks / tiles
  surface-dark: "<#hex>"    # dark blocks / tiles
  text:        "<#hex>"     # main text on light
  text-muted:  "<#hex>"     # secondary text
  text-on-dark: "<#hex>"    # text on dark blocks
  action:      "<#hex>"     # primary button background
  action-hover: "<#hex>"    # primary button under the mouse
  link:        "<#hex>"     # text links on light
  link-on-dark: "<#hex>"    # text links on dark
  # add a role only if the site has it (border, accent, error)

fonts:
  display: "<font name>"    # headings; name only, files not copied
  text:    "<font name>"    # body
  fallback: "system-ui, -apple-system, 'Segoe UI', sans-serif"

type:                       # size / weight / line-height / letter-spacing, desktop -> phone
  display: "<56px / 600 / 60px / -0.28px -> 40px …>"
  h2:      "<…>"
  h3:      "<…>"
  lead:    "<…>"
  body:    "<…>"
  small:   "<…>"
  nav:     "<…>"

radius:
  block:  "<0px>"           # sections and tiles (LAYOUT lines)
  button: "<980px>"         # pill or px
  card:   "<…>"             # only if the site has smaller cards

spacing:
  block-gap:      "<12px>"  # between side-by-side tiles and between stacked blocks
  outer-margin:   "<12px>"  # tiles to the window edge (full-width blocks: 0)
  heading-top:    "<56px desktop, 39px phone>"   # block top edge to its heading
  button-padding: "<11px 21px>"

blocks:                     # the repeating patterns of the page, from LAYOUT lines + screenshots
  <pattern-name>:           # e.g. hero-full, tile-half, gallery
    size: "<1440 x 692 desktop, 390 x 500 phone>"
    background: "<surface | surface-dark | photo collage>"
    copy: "<centred, from 56px to 215px: heading, one line, two buttons>"
    picture: "<box 33-55% of width, 50-60% of height, under the copy, 20-60px above the bottom>"
  # one entry per pattern the site repeats; not one per block

motion:                     # from MOTION-1440; "none" where the site has none
  button-hover: "<background #0071e3 -> #0076df, instant>"
  secondary-hover: "<…>"
  link-hover: "<color 0.32s cubic-bezier(0.4, 0, 0.6, 1)>"
  tile-hover: "<none>"
  reveal-on-scroll: "<none | opacity 0 -> 1, translateY 20px, 0.7s ease>"
  running: "<carousel every 4.2s; looping muted video in 2 tiles>"
  reduced-motion: "keep colour changes and short fades; no movement, loops, autoplay or auto-advance"
---

# <Site name> style

<Own site: "Design of <url>, for building new pages that match it." Someone else's site: "Unofficial analysis of <url>. Use it to build new pages in this style; do not copy the site itself.">

## How to use this file

Build only from this file. Values in the frontmatter are measured unless marked otherwise; put them into CSS custom properties and use only those. The prose below says how the site combines them. Content (names, prices, dates, testimonials) comes from the person you build for, never from this file.

## Color
<2-4 sentences: which colour does what, how light and dark blocks alternate, where the one action colour appears, what is never used.>

## Typography
<2-4 sentences: the scale, how big the display text is against body, weights, tight or loose tracking, how sizes shrink on the phone.>

## Layout
<One short paragraph per block pattern: what it is for, how it looks, the copy position and the picture box, how patterns follow each other down the page, what changes on the phone. Mark what you read off a screenshot as (observed).>

## Pictures
<What the site shows in its picture boxes (product photos on plain backgrounds, a collage, video). Then the rule for a new page: draw a visual for the new topic in HTML, CSS or SVG of the same size and position, or make the block only as tall as its copy. Never use the site's images.>

## Components
<Buttons (primary, secondary, how they change under the mouse), links, navigation bar, tiles or cards. Only components the site has.>

## Motion
<What moves by itself, what responds to the mouse, what appears on scroll, with the measured durations and easings. What to do with reduced motion. Do not add motion the site does not have.>

## Assets (own site) or Do not copy (someone else's site)
Own site: where the logo, favicon and font files are (URLs from the measurement), and which of them a new page may use.
Someone else's site: do not copy the logo (use the new owner's name or logo), font files (font names only, with the fallback), images and videos, texts and slogans.

## Provenance
- Measured: <which groups of values>
- Observed from screenshots: <which statements>
- Guessed: <which values, and why the measurement does not have them>
