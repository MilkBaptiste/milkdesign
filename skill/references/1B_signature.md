# 1B Signature: the one thing only this client has

Load when: running `milk signature`, after direction is recorded and before the storyboard.

## Contents

1. [What a signature is](#what-a-signature-is)
2. [Harvest from this client](#harvest-from-this-client)
3. [Text as evidence](#text-as-evidence)
4. [Score each candidate](#score-each-candidate)
5. [Reshape one working part](#reshape-one-working-part)
6. [Family starting list](#family-starting-list)
7. [Three method demos](#three-method-demos)
8. [Portfolio rule](#portfolio-rule)
9. [Recording the signature](#recording-the-signature)
10. [Check before the storyboard](#check-before-the-storyboard)
11. [The 6-shot photo ask](#the-6-shot-photo-ask)
12. [Anti-patterns](#anti-patterns)

## What a signature is

A signature is one visual or structural move, taken from this business's own world, that changes how one working part of the page looks and behaves. It is the only place the page is allowed to be loud. A reader who has seen the site once could pick it out of a lineup of ten trade sites.

A signature is not a logo treatment, a hero gradient, a mascot or a texture laid over a standard layout. It is evidence turned into a layout decision.

## Harvest from this client

Look at what the client already owns, not at what the trade usually does. Trade clichés belong to everyone, so nobody owns them.

Sources, in the order to look: the client's own photos of finished work, the sign on the building or van, invoices and quote sheets, tags and labels they stick on jobs, the tools and materials on the bench, phrases they say to customers, the street or town they work in.

- **List up to 7 things.** Each item needs a file path or a note in `signature.evidence` that says where it came from and what exactly was seen. Why: a thing you cannot point to is a thing you invented. (review)
- **No evidence at all means type-led, as the last resort.** Try Text as evidence first. If the harvest is still empty, go type-led: one strong face, a considered scale, real proof, and say so in the design file. Ask for the photos below and revisit. Why: a fake signature is worse than an honest plain site. (review)
- **Pick the living, particular item over static data.** Best: something named, changing or ritual that only this business has, such as a "clock of the week" chalked at a watch repairer's counter, a numbering stamp, a route sheet taped to a dash. Worst: hours, a service list, an address. Why: static facts are on every site, and living ones cannot be copied tomorrow. (review)
- **Quote the evidence in the client's units.** Millimetres, bay numbers, truck IDs, whatever they actually use. Why: the right vocabulary is half the design. (review)

## Text as evidence

Most fast-lane jobs arrive with a brief and an old site, no photos. Words and numbers are evidence too. Ten lines:

1. Read the brief, the old site, emails and voicemails. Copy every phrase the owner says twice.
2. List how they price: per hour, per metre, flat, by the pot. The unit is the client's own.
3. List their route or round: the order they visit towns, the day each is served.
4. List their numbering: job codes, bay numbers, batch numbers, sizes.
5. List the words they use that customers do not: a trade term, a nickname for a tool, a name for a mistake.
6. Pick the strongest item and ask what working part of the page it could rebuild: the price list as the pricing unit, the service area as the route, the form as the questions they ask first.
7. Write the phrase or number exactly as the owner says it, with where it came from, in `signature.evidence` as a `note`.
8. Score it like any candidate. A phrase everyone in the trade says scores 0 on ownable.
9. Build the working part from it: type, numbering and structure, with no drawn object needed.
10. Mark the result `data-signature` in scene 1 and name what it replaces.

## Score each candidate

Score every harvested item from 0 to 2 on each of five questions. Total out of 10.

| Question | 0 | 1 | 2 |
|---|---|---|---|
| Ownable: could a competitor use it unchanged? | Yes, any shop could | Close but needs tweaks | No, it is only this client's |
| Buildable in CSS or SVG first? | Needs custom raster or script | Mostly CSS plus one asset | Pure CSS or inline SVG |
| Speed cost | Over 50 KB or blocks render | 10 to 50 KB | Under 10 KB, no new request |
| Accessibility risk | Hides text or relies on motion | Needs care with contrast | Decorative or fully semantic |
| Ties to the job | Pretty only | Supports the job | Makes the job action easier |

- **Highest total wins; a tie goes to the cheapest** (lowest speed cost, then fewest new files). Why: the cheap one ships and survives edits. (review)
- **Spent-on-filler test.** If the signature only re-lays out facts already in the headline or nav (hours, area, a service list), it fails. It must carry new, specific content the visitor could not get elsewhere on the first screen. Why: a restyled fact table is still a fact table. (review)
- **A zero on ownable is a veto.** Drop any candidate that scores 0 there, whatever its total. Why: an unownable signature is a template with extra steps. (review)

## Reshape one working part

The signature must change one part of the page that does a job: the hero action block, the fact block, the service list, the quote form, the proof, or the gallery. It does not float above a standard skeleton as decoration.

Test: remove the signature. If the part still works exactly as before and only looks plainer, the signature was decoration. If the part becomes harder to use, you reshaped it correctly and must make sure it is still easy to use.

- **The signature shapes the first screen.** The reshaped part sits in scene 1, or the hero is built from the signature (hero id `signature-object`, see 1Q). An echo in the first screen does not count. Mark the element that carries it with `data-signature`. Why: a signature below the fold is invisible to most visitors and to the reviewer's first look. [check: tell-signature-late]
- **Reshape one part, no more.** Pick a single working part and rebuild how it is structured, ordered or labelled using the evidence. Why: one reshaped part is a signature; five is a theme park. (review)
- **At most 2 echoes.** An echo is a small repeat elsewhere: a selection color, a list marker, a focus ring shape, a divider. Never a third. Why: echoes tie the page together; more of them turn into wallpaper. (review)
- **Facts stay readable at rest.** Every price, hour and phone number must be visible text with normal contrast and no hover needed. Why: a signature that hides facts fails the visitor it was built for. (review)
- **Build it as a still first.** Layout and meaning must work with motion off, then add the one movement, if any. Why: reduced motion visitors see the still. (review)

## Family starting list

These 16 families are a starting list. Each has a speed tier, a how-to and an accessibility note in `4B_axes.json`, which the registry reads. Invent a new one when the evidence asks, and record it with its tier and accessibility note.

- **svg tier**: `trade-lettering` (the client's sign lettering redrawn), `light-pattern` (their real lighting as a still graphic), `signage` (their sign shapes and arrows), `diagram-overlay` (labelled drawing over a photo), `map-and-route` (service area or route as the layout).
- **css tier**: `material-swatch`, `measured-rule`, `work-order-document`, `photo-treatment`, `edge-and-cut`, `number-system`, `surface-texture`, `kinetic-type`, `transcript-text`, `before-after`, `color-event`.

## Three method demos

Each demo below is marked **method demo, spent**. Its id is in `4B spent`, and `4A check` rejects a design whose signature family, id or name equals a spent id or its name. They show the method on trades outside the owner's portfolio; copying the answer defeats the point. Evidence, scores, the reshaped part, 2 echoes.

**Method demo, spent: bike repair shop (id `spoke-tag-price-list`).**
Evidence: the cardboard spoke-tension tags the mechanic hangs on every bike, photographed in 3 files, with his handwritten fault codes and a 1 to 10 tension count.
Scores: ownable 2, buildable 2, speed 2, accessibility 2, job 1. Total 9.
Reshaped part: the service price list. Each service row becomes a tag, with the price in the tag's hang position and the fault code as the label.
Echoes: the tag's punched hole as the list marker; the string color as the selection color.

**Method demo, spent: locksmith (id `key-cut-fact-block`).**
Evidence: a key blank on the van's door sign and the cut depth chart pinned in the workshop.
Scores: ownable 1, buildable 2, speed 2, accessibility 2, job 2. Total 9.
Reshaped part: the fact block (hours, area, call button). Its top edge follows a real key-cut profile; hours become the cut depths, set out as a measured row.
Echoes: the serrated edge as a section divider; the brass sample color as the accent for the job action only.

**Method demo, spent: florist (id `order-slip-quote-form`).**
Evidence: the shop's handwritten order slip on carbon paper, with a pad stack photographed beside the till.
Scores: ownable 2, buildable 1, speed 1, accessibility 1, job 2. Total 7.
Reshaped part: the quote form. The form is set out as the slip, in the order the florist asks the questions, with each field label as the slip's printed line.
Echoes: the carbon-copy blue as the focus ring color; the slip number as the confirmation reference.

## Portfolio rule

Every site the owner builds is registered with `4A register`. A new site must stay away from the old ones. The 12 axes are in `4B_axes.json`: paper, display, body, accent (paint) and hero, nav, CTA, heading alignment, width, rhythm, close and sequence (skeleton).

- **Any two sites share at most 5 of 12 axes, and at most 3 of the 8 skeleton axes.** Why: past that the sites look like siblings and a client notices. (review)
- **Two sites in one trade group differ on hero, nav and CTA, and share at most 2 skeleton axes.** Why: local competitors share a town and their visitors compare tabs. (review)
- **At most 2 generic values per site.** The generic list is in 4B. Why: a page of defaults is the template. (review)
- **Never repeat a hero type within the last 2 registered sites, any trade (`limits.heroCooldown`).** The signature may be an object while the hero is a photo, big type, a map or a form. Why: the owner's sites kept getting an object hero, one after another. (review)
- **Never repeat a signature family within the last 3 registered sites, any trade (`limits.familyCooldown`).** Two sites in one trade group never share a family at all. Why: the owner's own portfolio started to look like one house formula when the same family came up twice in a row. (review)
- **Sequences are compared as a whole.** Two sequences count as shared when 3 or more scenes appear in the same order (gaps allowed) or the overlap is 60 percent or more of the combined set, and a sequence has at least 4 scenes. Why: reordering the first four scenes cannot hide a skeleton. (review)
- **The built page is checked too.** `4A check --site <publishDir>` compares the built skeleton with registered sites (1Q). Why: declared axes can differ while the build does not. (review)

## Recording the signature

Write the pick to `signature` in `0B_milkdesign.json` before the storyboard, key for key as in `2A`. `4A check` reads the family, id and name from it.

```json
{
  "signature": {
    "family": "number-system",
    "id": "slab-number-ledger",
    "name": "Slab number ledger",
    "description": "Every slab in the yard carries a chalked number; the price list is that numbering.",
    "evidence": [ { "what": "Yard photo: chalked slab numbers", "path": "intake/yard-slabs.jpg" }, { "what": "Owner says 'quote me by slab number'", "note": "phone call, 12 Nov" } ],
    "candidates": [
      { "name": "Slab number ledger", "evidence": ["yard-slabs.jpg"], "scores": { "ownable": 2, "buildable": 2, "speed": 2, "a11y": 2, "job": 2 }, "total": 10 },
      { "name": "Chisel-mark divider", "evidence": ["bench.jpg"], "scores": { "ownable": 1, "buildable": 2, "speed": 2, "a11y": 2, "job": 0 }, "total": 7 }
    ],
    "pick": "Slab number ledger",
    "reshapes": "service-list",
    "firstScreen": "The hero is a ruled ledger of numbered slabs with prices; row one holds the call action.",
    "replaces": "the three-card service row",
    "echoes": ["list-marker", "selection-color"],
    "perfTier": "css",
    "bytes": 0,
    "still": "The ledger is static text; no motion."
  }
}
```

- **Say what it costs.** `perfTier` (css or svg) and `bytes` of new files go in the record. Why: the performance budget in 1K is checked against it. (review)
- **Name what it replaces and what shows on the first screen.** `replaces` is the standard part it stands in for, `firstScreen` is where a visitor sees it without scrolling. Why: if nothing was replaced, nothing was reshaped. (review)
- **Record every candidate with its scores.** The pick is the highest total; a tie goes to the cheapest. Why: a pick with no trail cannot be audited. (review)

## Check before the storyboard

1. Evidence list has at least one entry with a path or a note.
2. The pick scores at least 7 of 10 and has no zero on ownable.
3. `signature.firstScreen` says where it shows on the first screen, and the plan marks it `data-signature`.
4. `4A gaps` was run before choosing (unused values, generic values, families to avoid, closest site).
5. `4A check` exits 0: shared axes within the limits, no same family in the trade group, not a spent demo.
6. The still version is described in one sentence.

If any line fails, fix it now. The storyboard builds on this and cannot repair it.

## The 6-shot photo ask

End the signature step with one message to the client asking for 6 photos taken on a phone, in daylight, no filters. Each shot has a name, used again in `data-pending-photo` (see 1I):

1. `place-or-vehicle`: the front of the business or the van, sign readable.
2. `person-at-work`: the owner or crew at work, face visible, with consent.
3. `work-in-progress`: a close-up of hands and tools mid-job.
4. `finished-job`: a finished job, whole, from 2 metres back.
5. `tool-or-material`: the tool or material behind the signature, from 20 cm away.
6. `texture-detail`: a texture, such as grain, metal, flour or fabric.

- **Ask for the shots, do not wait for them.** Build with the best existing photos or with the no-photo builds in 1I, and swap the new ones in later. Why: waiting for photos is how a two-day job becomes a month. (review)

## Anti-patterns

- **Trade clichés.** Matrix rain for IT, padlocks for locksmiths, neural-net art for anything with AI in it, spanners for every mechanic. Why: everyone reaches for them first. (review)
- **Borrowed evidence.** Using another business's tag, slip or sign. Why: it is not this client's, and it is a legal risk. (review)
