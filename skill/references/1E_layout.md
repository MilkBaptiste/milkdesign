# 1E Layout: space, compositions, sequence and responsive

Load when: planning scenes, writing a storyboard, building a section, or fixing a layout that feels off.

## Contents

1. [Spacing](#spacing)
2. [Containers](#containers)
3. [Compositions](#compositions)
4. [Sequence](#sequence)
5. [Anchor rule](#anchor-rule)
6. [Hero](#hero)
7. [Surfaces](#surfaces)
8. [Radii and edges](#radii-and-edges)
9. [Responsive](#responsive)
10. [Squint test](#squint-test)
11. [Scene checklist](#scene-checklist)

Layout is the second thing a visitor judges, after the first second of a hero. Small business pages win by being orderly: one clear thing per screen, real content in each block, nothing nested for decoration.

## Spacing

Use a 4px base and a short ladder. Every gap, padding and margin comes from it.

| Step | px | Typical use |
|---|---|---|
| 1 | 4 | Icon to label |
| 2 | 8 | Tight pairs, chip padding |
| 3 | 12 | Label to field |
| 4 | 16 | Paragraph gap, card padding on phone |
| 5 | 24 | Card padding, list gap |
| 6 | 32 | Group gap |
| 7 | 48 | Section padding on phone, major group gap |
| 8 | 64 | Between headline block and content |
| 9 | 96 | Section padding, desktop |
| 10 | 128 | Section padding, desktop hero or feature scene |

- **Section padding is 72 to 160px on desktop, 48 to 96px on phone.** Why: tight sections feel like a list, loose ones lose the thread. (review)
- **Headings sit closer to what follows.** Give a heading about twice as much room before it as after it: 64px before, 24px after. Why: a heading belongs to what follows it. (review)
- **Space groups before you draw lines.** If two things are related, close the gap; if not, open it. Only add a divider when space cannot do it. Why: lines are cheap clutter. (review)
- **Off-ladder values need a reason.** A 13px padding is a mistake until proved otherwise. Why: a ladder is what makes spacing feel consistent. (review)

## Containers

- **Width comes from the width axis (1Q).** Narrow column, standard container, full-bleed bands, offset grid or mixed measure. Record the id in `axes.width` and the number as `--container`. Why: a fixed 1240px container under every site is part of the sameness. (review)
- **One width system per site.** Use it for every section. Why: shifting widths between scenes feels unfinished. (review)
- **Gutters are `clamp(16px, 4vw, 64px)`.** Why: 16px is the narrowest phone edge that still breathes, 64px is where a desktop wants it. (review)
- **At 1920 and above, gutters may grow; measure and grids do not.** Do not stretch columns or lines of text to fill a monitor. Why: wide text lines and big empty grids both lose the reader. (review)
- **Full-bleed is allowed for backgrounds and photos.** Content still sits in its measure. Why: a bleed with content inside is calm, a stretched grid is not. (review)

## Compositions

A composition is the arrangement of one scene. This is the starting list; invent a new one when the content asks and record it in the storyboard.

| Id | What it is | Good for |
|---|---|---|
| lead-and-list | One strong line, then a list beside it | Services, benefits |
| gallery-run | A row of 3 to 5 real photos, uneven widths | Work samples |
| fact-table | A ruled table of facts | Hours, areas, specs |
| process-line | Steps along a line | Booking, repair flow |
| comparison | Two columns, same rows | Options, packages |
| real-quote | A real customer quote with a face | Proof |
| map-and-towns | A route or area drawing with towns listed | Service area |
| before-after | Paired photos | Visible results |
| form-panel | The quote form as the scene | Conversion |
| big-line | One statement at section size | A promise, a number |
| price-set | A set of prices read like a menu | Pricing |
| strip | A thin line of proof, logos or badges | Credentials |

- **No two neighbouring scenes share a composition.** Why: repetition makes scenes blur into one long list. (review)
- **Use at most one icon-and-text grid per page, and only when each icon is a real object.** Three identical icon, heading and text tiles say nothing about the business. Show real work, real prices or real people. Why: icon tile grids are the loudest filler on small business pages. [check: tell-icon-card-grid]
- **No card inside a card.** If a box holds a box, remove the inner box and use space and a heading. Boxes nest 2 deep at most, and only for a real reason like a form field in a panel. Why: nested boxes double the borders and flatten the hierarchy. [check: tell-nested-cards]
- **Pick the composition from the content, not the other way round.** Count rows, items and photos first. Why: a table with 3 rows forced into cards loses scannability. (review)

## Sequence

Scene order is an axis in the signature registry. The default order of hero, three cards, testimonials, FAQ and closing banner is the loudest AI tell on the web: visitors have seen it a thousand times and read it as generic.

- **Order scenes by what this visitor needs next.** A customer with a flooded floor needs the phone, the area and the price before anything else. A florist's visitor needs a photo, then a way to order. Write the order as composition ids in `axes.sequence`, 4 or more. Why: the sequence is the page's silhouette, and 4A compares the whole sequence, not the first four. The default skeleton is flagged. [check: tell-default-skeleton]
- **Open with the proof of the job, not an introduction.** Why: a visitor decides in 5 seconds whether this business does what they need. (review)
- **Close with the action again, in a different form.** If the hero button is call, the close can be a contact sheet with address and form. Why: the second ask is for people who read down. (review)
- **FAQ placement follows doubt.** If the main doubt is price, FAQ comes after the price set; if it is trust, after proof. Why: an FAQ at the very end answers questions nobody is still asking. (review)

## Anchor rule

Every scene has one anchor, the single thing the eye lands on first. Without one the scene is a pile.

An anchor is one of:

1. One picture, diagram or map at least 300px high.
2. A set of 3 to 4 visuals or numbers that read as one object.
3. A list or table of 3 rows or more.
4. A statement set at section size, bigger than any other text in the scene.

- **Every scene names its anchor in the storyboard.** Why: a scene with no anchor has no entry point and no hierarchy. (review)
- **Everything else supports the anchor.** Captions and notes sit lighter and smaller than it. Why: two equal anchors fight. (review)

## Hero

- **Headline, one sentence and the job action are visible at 1280x720 and at 390x664.** No scrolling to find the button. Why: those are common small laptop and phone viewports, and the job action must be seen without scrolling. (review)
- **One hero composition per page, from 1Q.** Ten ids: work-photo-bleed, photo-stack, type-poster, signature-object, diagram, price-lead, proof-lead, form-lead, map-lead, texture-field. Record the pick as the `hero` axis. A headline and copy with one object beside them is the banned split-even hero, and a fact table is never the hero. Why: the hero is the biggest part of the skeleton. (review)
- **The signature is on this screen.** See 1B and 1Q. Why: the first screen is all some visitors see. (review)
- **Hero height is content, not viewport.** Use `min-height: 70svh` at most, never forced 100vh. Why: forced full-height heroes push the action below the fold on short windows. (review)
- **Never a slider.** Why: rotating heroes bury the offer and cost bytes. (review)
- **Phone hero puts the action in thumb reach.** Within the lower 40 percent of the first screen, or as a sticky bar. Why: thumbs, not eyes, are the limit. (review)

## Surfaces

- **Frosted glass: at most 2 on a page.** Use it for a sticky header or one overlay, never as a card style. Prefer solid surfaces. Why: blur costs paint time on phones and is a stock look. Many `backdrop-filter` panels are flagged. [check: tell-glass]
- **One elevation method per surface.** Border or shadow or tint, not all three. Why: stacked methods make the UI feel muddy. (review)
- **Shadows are small and tinted.** Y offset 2 to 8px, blur 8 to 24px, opacity 0.06 to 0.14 in the ink hue. Why: heavy gray shadows look like a kit. (review)

## Radii and edges

- **Radii are concentric.** Inner radius equals outer radius minus the padding between them: a 20px card with 12px padding holds an 8px image. Why: mismatched curves look like two parts glued together. (review)
- **One radius family per site.** Pick 0, 4, 8 or 16px and a pill for buttons if the signature needs it. Why: three radii fight. (review)
- **No colored stripe on one edge of a rounded card.** A thick left or top border in the accent on a rounded box is a template mark. Mark the card with a complete outline, a soft fill, or nothing. Why: it is the commonest dashboard-card flourish. [check: tell-side-stripe]
- **Hairlines are 1px, borders on controls 1.5 to 2px.** Why: controls need to hold 3 to 1 contrast, hairlines do not. (review)

## Responsive

Design the phone first, then widen. Check seven viewport widths, small to large: 320, 390, 768, 1024, 1280, 1440, 1920.

- **Breakpoints in rem, based on content.** Add a breakpoint where the layout breaks, not at a device. Why: devices change, content does not. (review)
- **Components use container queries.** A card that sits in two widths adapts to its own box. Why: components move between layouts. (review)
- **No horizontal scroll at any width.** Use `overflow-x: clip` on the root where needed, never `100vw` for widths. `100vw` includes the scrollbar and causes sideways scroll. Why: horizontal scroll is the loudest mobile bug. [check: css-root-overflow]
- **Full-height sections use `svh` or `dvh`, with a `vh` fallback first.** Write `min-height: 100vh;` then `min-height: 100svh;`. Why: on phones 100vh is taller than the visible screen. [check: css-vh-full]
- **Use logical properties.** `padding-block`, `margin-inline`, `inset-inline-start`. Why: it costs nothing and prepares a right-to-left or vertical edge case. (review)
- **Budget 30 percent text expansion.** French and longer translations grow lines; buttons and nav must survive it. Why: Canadian sites ship in two languages sooner or later. (review)
- **Safe-area insets for sticky bars.** `padding-bottom: max(16px, env(safe-area-inset-bottom))`. Why: the home bar covers buttons on phones. (review)
- **A sticky header needs `scroll-padding-top`.** Set it to the header height so anchors do not hide under it. Why: jumps land with the heading cut off. (review)
- **Images get an aspect ratio.** `aspect-ratio` plus `width` and `height`. Why: it prevents layout shift. (review)
- **Tables become lists, or scroll inside their own box.** Why: the page must never scroll sideways. (review)

## Squint test

Before showing a scene, look at the screenshot small or blurred. You should see one anchor, a clear order, groups by space and nothing that looks like a box inside a box. If two things compete, shrink one. If nothing stands out, enlarge the anchor.

## Scene checklist

Run this on every scene before an owner stop.

| Check | Pass when |
|---|---|
| Purpose | One verb names what the scene does |
| Anchor | One anchor, of the 4 types, named |
| Composition | Not the same as the previous scene |
| Spacing | All gaps on the ladder, padding in range |
| Text width | Paragraphs 60 to 72ch, none over 80ch |
| Phone | Checked at 320, 390 and 768 with no sideways scroll |
| Nesting | No box inside a box beyond 2 deep |
| Copy | Real words, no `[needs: x]` left in shipped markup |

- **Alignment is a decision.** Left edges line up down the page; centered text is for one short line, not paragraphs. Why: ragged centered paragraphs are hard to scan. (review)
- **Grids use named columns, not magic widths.** 12 columns on desktop, 4 on phone, with the gap from the ladder. Why: a named grid makes two scenes feel related. (review)
