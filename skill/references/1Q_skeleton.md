# 1Q Skeleton: the parts of a page that make two sites look alike

Load when: running `milk signature` or `milk storyboard`, or when a built page feels like a site you have seen.

## Contents

1. [Paint and skeleton](#paint-and-skeleton)
2. [Hero compositions](#hero-compositions)
3. [Nav forms](#nav-forms)
4. [CTA patterns](#cta-patterns)
5. [Body faces](#body-faces)
6. [Heading alignment](#heading-alignment)
7. [Width and rhythm](#width-and-rhythm)
8. [Signature on the first screen](#signature-on-the-first-screen)
9. [Starting values](#starting-values)
10. [Same-trade rule](#same-trade-rule)

## Paint and skeleton

Paint is what a page is coloured and lettered in: paper, display face, body face, accent. Skeleton is how it is built: hero, nav, CTA, heading alignment, width, rhythm, close and scene sequence. A test run built three sites for three businesses with different paint and one skeleton: a top bar with two links and a filled button, a two-column hero, a button plus "or call", the same body sans, tinted band, left-aligned headings. A stranger saw one generator.

- **Choose the skeleton first.** Read the visitor scene and the job, pick the eight skeleton values, then pick paint. Why: paint is cheap to change and a skeleton is not. (review)
- **Every value comes from `scripts/4B_axes.json`.** Run `4A gaps` to see unused values and the `describe` line for each. Why: a value you cannot name is a default. (review)
- **At most 2 generic values.** Generic: hero split-even or fact-sheet (banned), nav logo-links-button, CTA button-or-call, body neo-grotesque or system-sans, heading left-ragged, width standard-container, rhythm alternating, close big-action. Why: a page of defaults is the template. (review)
- **Record the reason for each skeleton choice in one line.** It comes from the scene, the job or the signature, never from taste. Why: the reviewer fills the 8-item skeleton checklist against it (1P). (review)

Three made-up shapes, to show the size of the difference. They are not answers.
- Boat canvas maker, quote by measuring visit: hero `diagram` (a hull plan with each cover labelled), nav `index-row`, CTA `signature-action` (a measuring slip), body `slab-text`, headings `numbered`, width `offset-grid`.
- One-person piano tuner, jobs by phone: hero `type-poster`, nav `phone-strip`, CTA `number-as-button`, body `oldstyle-serif`, headings `centered`, width `narrow-column`.
- Orchard shop that wants visits: hero `map-lead` (the orchard rows), nav `bottom-dock`, CTA `text-link-arrow`, body `rounded-sans`, headings `hanging-margin`, width `full-bleed-bands`.

## Hero compositions

Ten ids. Pick one, record it as `axes.hero`, and draw the first screen from it.

- **`work-photo-bleed`**. Desktop: one real job photo runs edge to edge, headline on a calm patch, action under it. Phone: photo takes the top two thirds, headline on a solid band below.
  Use when: the client has one strong, well-lit job photo. Must not collapse into: the same photo in a rounded box beside the text.
- **`photo-stack`**. Desktop: three photos of one kind of work overlap on a diagonal, the headline crosses the lowest one. Phone: two photos in a strip, headline beneath.
  Use when: several modest photos beat one hero. Must not collapse into: a tidy three-up gallery grid.
- **`type-poster`**. Desktop: the headline fills the width at poster size, one line of body, the action, no image. Phone: headline breaks to 3 or 4 lines, action in a dock.
  Use when: no photos yet, or one line is stronger than any picture ("Pianos tuned in your front room."). Must not collapse into: a centred title and subtitle on a plain field.
- **`signature-object`**. Desktop: the signature object (a tag, a slip, a cut profile) is built at scale and holds the headline and the action. Phone: it keeps its shape at full width.
  Use when: the signature reshapes the first screen. Must not collapse into: the object as a small picture beside text. It must hold the words.
- **`diagram`**. Desktop: a labelled line drawing of the real thing the client works on, headline set over it, labels as real text. Phone: crops to the one labelled part, with the labels as a list below.
  Use when: the client explains parts, steps or zones. Must not collapse into: a row of stock icons.
- **`price-lead`**. Desktop: the price or range is the first and largest line, what it includes in a ruled list beside it. Phone: price, then the list, then the action.
  Use when: price is the first question and the client will state it. Must not collapse into: a row of three pricing cards.
- **`proof-lead`**. Desktop: one real customer line or result at headline size with name, place and date; the pitch is a smaller line under it. Phone: same order.
  Use when: trust is the main doubt and a real quote exists with permission. Must not collapse into: a star row or a carousel. It needs a `data-proof` id. A promised photo that has not arrived is a framed `data-pending-photo` slot with the shot caption (1I).
- **`form-lead`**. Desktop: the form is open on the first screen with 5 fields or fewer, a promise above it, the phone number beside it. Phone: one-line promise, then the form.
  Use when: the job is quote or book and visitors arrive ready. Must not collapse into: a form floating in a card over a photo. On a 390x844 screen the first field must be visible without scrolling: shrink the headline, and move the nav to a `phone-strip` or a dock. A promise about photos with no photo yet gets a framed `data-pending-photo` slot with the shot caption (1I), never an empty void.
- **`map-lead`**. Desktop: the service area or route is drawn over 60 percent of the screen, towns as text labels, the headline names two places. Phone: the map crops to the nearest town, the towns listed under it.
  Use when: where the client goes is the question. Must not collapse into: an embedded interactive map.
- **`texture-field`**. Desktop: the client's real material (a weave, a grain, a worn paint) fills the screen and the headline sits on a solid panel inside it. Phone: a texture band above the panel.
  Use when: the material is the craft and finished photos are scarce. Must not collapse into: a stock grain behind loose text.

- **Rotate the hero type from site to site.** Do not reach for the same hero twice in a row. Before choosing, run `4A gaps` and read the hero types to avoid. Do not default to a drawn or built "pretend physical object" (`signature-object`) just because the signature is a thing. Walk this list in order and take the first that is true: the client has a strong real photo, so `work-photo-bleed`; the headline is the best asset, so `type-poster`; where they go is the question, so `map-lead`; the job is a quote or booking, so `form-lead`; price is the first question, so `price-lead`; trust is the doubt, so `proof-lead`. Use `signature-object` only when no earlier line is true. Why: a re-run built every site with an object hero, and the reviewer saw one generator. `4A check` raises `hero-cooldown` when the hero repeats among the last 2 registered sites (`limits.heroCooldown`). (review)
- **"Text left, one object right" is split-even and banned.** A headline and copy in one column with a picture, card or form in the other is the stock hero, whatever the object is. Why: it was the hero of all three sites in the test. (review)
- **A fact table is never the hero.** Phone, hours and area may sit as a secondary strip below the anchor, never as the first thing. Why: a table in the hero is a safe default and tells the visitor nothing about who you are. [check: tell-hero-fact-table]
- **The hero holds the job action and the signature.** Everything else waits for scene 2. Why: the first screen is all some visitors see. (review)
- **Say each fact once on the first screen.** The same text of 8 characters or more three times in scene 1 ("8 am to 5 pm" in the strip, the hero, the card) is filler. Collapse identical rows into one line ("Tue to Sat, 8 am to 5 pm"). Why: repeats look like a layout holding nothing. [check: tell-repeat-first-screen]

## Nav forms

- **`top-links-quiet`**: three small text links and no button; the hero carries the action. Use for one-job pages. Collapses into the stock header if a filled button is added at the right.
- **`phone-strip`**: a thin strip with number and hours above the name and links. Use for urgent jobs. Collapses into it if the strip holds a slogan.
- **`bottom-dock`**: links and the action in a fixed bottom bar on phones, a plain top row on desktop. Use when most visits are one-thumb.
- **`side-rail`**: a narrow vertical rail at left holds the mark and links. Use for craft and portfolio sites. Needs a dock on phones.
- **`index-row`**: a numbered row of sections, like a contents line. Use when pages are few and named. Collapses into tabs if the numbers go.
- **`centered-mark`**: the name centred over one centred row of links. Use when the name itself is the brand.
- **`menu-sheet`**: one word opens a sheet of links and facts. Use for sparse pages. Never hide the action in it.
- **`no-nav`**: only the mark and the action. Use for a single page with a single job.
- **`logo-links-button`**: mark left, two or three links, a filled button right. Generic.
- **Link treatment varies by site.** Choose one: underline, weight, caps, colour change or a trailing arrow. Do not default to the same underline everywhere. `4A check` notes it when the last 3 sites and this one share underlined links. Why: a small tic repeated on every site is how a portfolio gets a house look. (review)
- **Header is not boilerplate.** A brand link, then 2 to 4 plain links, then one filled button at the far end is the default header of every template. Change at least the form, not only the colour. Why: it is the first thing a repeat visitor to two of your sites would notice. [check: tell-default-header]

## CTA patterns

- **`number-as-button`**: the phone number, set large, is the button. Use for call jobs. Collapses if a label is added beside it.
- **`signature-action`**: the action is built from the signature, such as a tag you tap or a slip you fill. Use when the signature reshapes the form or the number.
- **`inline-form`**: one field and one button in a single line. Use for sign-up and call-back jobs.
- **`split-choice`**: two equal choices, each with its cost in time ("Call, 2 minutes" and "Book a time"). Use when visitors split between talking and scheduling.
- **`text-link-arrow`**: a link with an arrow at body size or larger. Use for reading and portfolio pages.
- **`sticky-bar`**: a bar fixed at the screen edge. Use for phones and long pages.
- **`block-button`**: one full-width button at thumb height at the foot of the first screen.
- **`button-or-call`**: a filled button with "or call" and the number beside it. Generic. Pick it only on purpose.
- **A filled button beside "or call [number]" is the stock pair.** If both the button and the phone link are there, make one of them the action and fold the other into the nav or the close. Why: it appeared on every page of the test and signals no thought about this client's visitor. [check: tell-or-call-pair]

## Body faces

Choose from the axis, then choose a face that fits the structure (1C has the list). The display face and the body face differ in structure.

- **`humanist-sans`**: Source Sans 3, Atkinson Hyperlegible. **`geometric-sans`**: Albert Sans. **`rounded-sans`**: Onest, Barlow.
- **`transitional-serif`**: Source Serif 4, Newsreader. **`oldstyle-serif`**: Crimson Pro, Vollkorn. **`slab-text`**: Bitter, Zilla Slab at 18px or more.
- **`neo-grotesque`**: Public Sans, Hanken Grotesk. Generic unless the client's own print uses it.
- **`system-sans`**: the device stack, no file. Generic. Right for a page under 500 KB, and say so.
- **`mono-text`**: one free mono whose licence you can name; for ledger-like pages, short lines only.
- **One body face for a trade group is a tell.** Two sites in one trade group do not share a body face. Why: type is the cheapest difference there is. (review)

## Heading alignment

- **`left-ragged`**: flush left over ragged text. Generic.
- **`centered`**: headings and one short line centred, never paragraphs. Use for one-purpose pages.
- **`hanging-margin`**: headings sit in a left margin column and the text in the main column. Use for long, considered pages.
- **`offset-indent`**: each heading steps in further than the last. Use when sections are a sequence.
- **`numbered`**: every heading carries the client's own number or code. Use when the client numbers things.
- **`run-in`**: the heading runs into the first line as a bold lead-in. Use for dense, list-like pages. Markup: a real `h2` with `display: inline` followed by its paragraph; where a heading element is wrong (a list item, a card), use a `strong` lead-in inside the paragraph.

## Width and rhythm

Width replaces the fixed container in 1E. Set `--container` from the chosen id.

- **`narrow-column`**: 680 to 760px, one column. **`standard-container`**: 1100 to 1300px. Generic.
- **`full-bleed-bands`**: bands run edge to edge, each with its own inner measure of 60 to 72ch.
- **`offset-grid`**: container 1240px, content in the left 8 of 12 columns, the right left empty on purpose.
- **`mixed-measure`**: text columns at 60 to 72ch beside media up to 1400px.
- **Rhythm** is how bands change down the page. `steady`: one surface throughout. `alternating`: light and tinted bands in turn (generic). `crescendo`: each scene is denser than the last. `broken`: one scene breaks the grid on purpose. `editorial`: long and short scenes mixed like a magazine.

## Signature on the first screen

- **The signature shapes the first screen.** The reshaped working part sits in scene 1, or the hero is built from the signature. Mark the element that carries it with `data-signature`. An echo, a colour or a list marker in the first screen does not count. Why: below the fold it is invisible, and a signature nobody sees signs nothing. (see 1B)

## Starting values

- **`2E_base.css` is wrong on purpose.** Mid gray paper, black ink, gray accent and a "replace all" comment. Why: a pleasant default is the one that ships. [check: tell-base-unchanged]
- **Tokens come from the chosen axes.** Paper from the paper axis (1D numbers), faces from display and body, accent from the accent axis and the brand, `--container` from width. Write them in the first minutes of scene 1. Why: tokens set after the page are a description of it. (review)

## Same-trade rule

- **Same trade group, different skeleton.** Two sites in one trade group must differ on hero, nav and CTA, and share at most 2 skeleton axes. Any two sites share at most 3 skeleton axes and 5 of 12 overall. Why: local rivals share a town and visitors compare tabs. (review)
- **The check reads the built page, not the design file.** `4A check --site <publishDir>` fingerprints the built pages: header form, hero columns, hero media, CTA pair, h1 shape, body face, h2 alignment, width. Too many equal features inside one trade group fails. Why: declared axes were different and the built pages were not. (review)
