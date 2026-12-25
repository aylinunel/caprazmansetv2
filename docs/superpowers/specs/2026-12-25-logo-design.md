# New logo and thumbnail: design

Status: look approved by the owner on 25 Dec 2026. This document is waiting for approval. Nothing is built or published.

Reference drawings are in [`2026-12-25-logo-design/`](2026-12-25-logo-design/). `mockup.html` plays the slice; the SVG files
are the approved drawings at rest. The mockup is a throwaway: copy the shapes from it, not its code.

## Why

The current logo is flat and does not show what the site does. The new one cuts the headline in two, red above and blue
below: the same story, told two ways.

## Goals

- One logo family that looks the same in light and dark.
- A 3D look, and a fast slice that opens like scissors.
- Readable in the header, the footer and the browser tab.
- A proper preview image (thumbnail) for the published page.

**Not included:** changes to page layout, site colours or fonts; the frozen `public/` build; the frozen Final CM artifact.

**It has failed if** the name is hard to read in the header, the motion delays or distracts readers, or the page gets
noticeably heavier.

## The logos

| Logo | Where | Drawing |
|---|---|---|
| **B1**, the sliced Ç block with the name beside it | Header, thumbnail | `lockup-light.svg`, `lockup-dark.svg` |
| **C**, the whole name on a sliced nameplate | Footer, posters, social posts | `nameplate-light.svg`, `nameplate-dark.svg` |
| **Ç block alone** | Square spaces | `mark-light.svg`, `mark-dark.svg` |
| **Icon**, a simplified block | Browser tab | `icon.svg` |

What they share:

- A pale plate with black letters and a thick black outline, tilted slightly (B1 3°, C about 2°).
- The top half casts a red shadow, which also fills the cut. The bottom half casts a blue one.
- C's letters also have red and blue 3D edges.

| Colour | Light | Dark |
|---|---|---|
| Plate | `#FFFDF7` | `#F5F0E3` |
| Letters on the plate, outline | `#1B1813` | `#1B1813` |
| Name beside B1 | `#1B1813` | `#F5F0E3` |
| Red, top half | `#E8556B` | `#E8556B` |
| Blue, bottom half | `#4586EE` | `#4586EE` |

- **Contrast:** letters on the plate are at least 15.5:1. Red and blue on the plate are at least 3.1:1, enough for shapes but
  not for small text.
- **Smallest sizes:** B1 with the name 205 px wide, C 300 px wide. Below that, use the block or the icon.
- **Dots:** only around the edges of the thumbnail and behind the footer, very faint, never inside a logo.
- **Meaning:** on this site red marks left-leaning outlets and blue right-leaning ones. The logo uses both equally and must
  never appear in one colour only.

## The slice

| | B1 | C |
|---|---|---|
| Top half | moves 9 right, 4 up; turns 5° anticlockwise | moves 9 right, 2 up; turns 1.8° anticlockwise |
| Bottom half | moves 9 left, 3 down; turns 2.5° clockwise | moves 9 left, 2 down; turns 1° clockwise |

- Distances are in drawing units. Both halves pivot at the left edge of their own drawing box, level with the cut, as in the approved mockup.
- The halves take 0.16 s, `cubic-bezier(.23,1,.32,1)`. A faint blue-to-pink highlight sweeps in with them over 0.2 s.
- **Header:** plays when a mouse is over the logo, with a smaller opening so it never touches the menu. It does not play on
  touch screens, where a tap goes to the home page.
- **Footer:** plays once, opening and closing, when the page stops scrolling with the whole logo on screen. It also opens under a mouse.
- **Reduced motion:** the logo stays still.
- **If scripts or libraries fail:** every logo is still visible, at rest.

## Approaches considered

1. **Draw the logo directly in the page (chosen).** Inline SVG, coloured by the site's theme. It can slice on hover, and one
   drawing replaces the separate light and dark files. It adds a few KB of markup.
2. **Keep image files, as today.** The smallest change, but an image cannot react to a hover, so the header slice would be
   lost.
3. **Animate with the site's GSAP library.** It allows richer motion, but the header would then need a library to load for
   something plain CSS can do. The footer already uses GSAP to start on scroll, and keeps doing so.

Approach 1 is the author's recommendation. The owner approves it by approving this document.

## What changes

| Part | Today | After |
|---|---|---|
| `site/logo.json` | `h`, `hd` and `cmp` as image data | New drawings for B1 and C, and a new `cmp` |
| Header (`site/js/app.js`, brand link) | Two images, one per theme | One inline SVG. The link keeps its label "Çapraz Manşet, giriş" |
| Footer (`site/js/app.js`, `.xfoot-lg`) | Old logo, three dots and a ring | C, with faint dots behind it |
| Footer motion (`site/js/v7/motion.js`, `MOTION_K.foot`) | Dots merge, a ring is drawn | The slice, once |
| Compare page mark (`compareMark`) | Old sliced mark | The new block. It still recolours each half to match the two outlets |
| Styles (`site/styles.css`, `.xlogo`, `.xfoot-*`) | Image sizes, light/dark switching | Inline SVG sizes, colours and the slice |
| Tab icon (`site/head.html`) | Old icon | `icon.svg` |
| Thumbnail | None set | Two 1200×630 images, light and dark, with their link tags added by `scripts/final_cm.py` |

- The thumbnail shows B1 and the tagline "Aynı olay, farklı manşet." in Newsreader, the site's own font.
- The compare page must keep the exact values `#E8556B` and `#4586EE` in `cmp`, because the code finds and replaces them.

## Credits

The style draws on these MIT-licensed elements. Their credit lines go in a comment at the top of the code that uses them:

- From Uiverse.io by doniaskima - https://uiverse.io/doniaskima/wise-goat-6 - Copyright (c) doniaskima (doniaskima)
- From Uiverse.io by dopekid_9309 - https://uiverse.io/dopekid_9309/tiny-dog-80 - Copyright (c) dopekid_9309 (Brian Mutugi)
- From Uiverse.io by EcheverriaJesus - https://uiverse.io/EcheverriaJesus/chilly-donkey-13 - Copyright (c) EcheverriaJesus (Jesus)
- From Uiverse.io by Wlidha09 - https://uiverse.io/Wlidha09/slimy-newt-90 - Copyright (c) Wlidha09
- From Uiverse.io by muhammad_2418 - https://uiverse.io/muhammad_2418/good-sloth-53 - Copyright (c) faizanullah1999 (Faizan Ullah), muhammad_2418 (Muhammad Hashim)
- From Uiverse.io by SelfMadeSystem - https://uiverse.io/SelfMadeSystem/smart-termite-74 - Copyright (c) SelfMadeSystem (SelfMadeSystem)

## How we will know it works

- All the checks in `CLAUDE.md` pass, including the page lint and smoke tests.
- Screenshots at 390 px and desktop width, in light and dark, show the header, footer, compare page and tab icon with nothing
  cut off or overlapping, including while sliced.
- The logo link works with a keyboard and shows its focus outline, and its touch area is at least 44 px high.
- With reduced motion on, nothing moves. With the libraries blocked, both logos still show.

## Publishing

Building this does not publish it. Refreshing CM_Final_v2, which is public, needs the owner's separate go-ahead.

## Left to the builder

- How the SVG is split between `logo.json` and `app.js`.
- The exact size of the smaller header opening.
- How long the footer logo stays open before it closes, as long as the whole motion ends within 5 seconds.
- Known limit: at 16 px the icon shows the red cut and blue shadow, but the Ç is hard to read. Improve it if a simpler
  drawing helps.

## Added by the owner, 2026-12-25: 3D menu titles

The menu titles have plain letters, black in light and white (the site's cream) in dark. A clicked title gets a slight red edge above
right and blue edge below right, after tiny-dog-80, and keeps it while its page is open. The name beside the block shows the same edges
only while it is pressed. The letters keep full contrast; a paper-coloured gap keeps them crisp.
