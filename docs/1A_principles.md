# 1A Design principles

These are the rules MilkDesign holds a small-business website to. Each one lives in full, with its reason, in [`skill/references/`](../skill/references). The checker enforces the ones that can be checked by machine; the rest are enforced by a fresh reviewer agent.

## 1. One page, one job
Every page does one thing: call, quote, book, visit, buy, contact, sign up or read. Every choice is judged against that job. The main action is first and uncontested. If the main action is missing, the checker fails the run (`job-action-missing`).

## 2. Two readers
A page is read by a person on a phone and by the AI assistant or search engine reading for them. So the business name, phone, hours, area and licence sit in visible text, not in images. They are identical everywhere they appear (page, JSON-LD, `llms.txt`). A mismatch fails the run (`reader-nap-mismatch`).

## 3. Design from a visit, not from a mood
Before any pixel, write one paragraph about one real visit: who, where, which device, the light, their stress, one hand or two. That scene picks light or dark paper, type size and how loud the action is. A thesis is one sentence, plus 3 to 5 concrete "must not look like" refusals. Adjectives such as "modern, clean, professional" are rejected because they exclude nothing.

## 4. One ownable signature, from the client's evidence
Each site gets one distinctive move taken from the client's own material: a photo, sign, invoice, vehicle, tool or phrase. Candidates are scored, a zero on "ownable" is a veto, and the signature reshapes one part of the first screen, no more. With no evidence at all, type-led is the last resort.

## 5. Refuse the default look
A generic model asked for a site lands on one of five bundles of paper, display face and accent. When all three of a bundle show up, the site reads as a default. The checker flags this (`tell-default-cluster`), and a portfolio registry flags a new site that drifts toward your last ones, including repeating a hero type used in the last two sites (`hero-cooldown`).

## 6. Facts are never invented
Hours, licences, years in business, prices and guarantees come from the client or stay as `[needs: x]` in the storyboard. Reviews and ratings need a source. A form must go somewhere real. Placeholder text, unsourced proof, fake-send forms and empty photo boxes on the first screen each fail the run.

## 7. Type
- Body text is 16px or more, set in `rem`, never `px`.
- The phone body never shrinks below the desktop body.
- Line height 1.5 to 1.7. Paragraphs capped in `ch`, not by the container.
- Light on dark: more line height, a touch more tracking, one weight lighter.

## 8. Color
- Every color is a token before it is used. Raw hex in a component is a bug.
- One accent, with a named job. Neutrals are tinted toward the accent hue. Tints come from `color-mix`.
- Pick the accent from client evidence (a van door, a sign, a brand pack), never from memory.
- Text passes 4.5 to 1 on its real background. The muted text token goes through the same test.

## 9. Layout
- Spacing comes from a ladder; off-ladder values need a reason.
- One width system per site. Cap the text, not the container.
- Section rhythm is chosen per site: padding, gutters and heading-to-content distance are decisions.

## 10. Motion
- One featured motion per page at most. Nothing over 800ms. Exits faster than entrances.
- No pulsing status dots, no animating to hide loading.
- Keyboard actions never animate. Decorative loops are cut first in a performance pinch.

## 11. Copy
- Take the voice from the client. Plain words, short sentences, sentence case.
- No long dashes in authored copy. No emoji as icons.
- Phone test and receipt test: the page still makes sense read aloud on a phone, and a stranger could tell what they would get.

## 12. Imagery
Real work photos first, then photos shot on site, then real captures of the product, then owner-licensed stock, then generated images, then a no-photo build. A fixed "six shots" ask tells the client exactly what to photograph. Never clip art.

## 13. Accessibility is built, not audited
Target is WCAG 2.2 AA. Native elements first, ARIA only to fill a gap. Nine accessibility problems are hard blocks, including missing alt text, unlabeled fields, hidden focus, blocked zoom and low text contrast.

## 14. Speed is a design input
Design for the slow case. Hero image goes in the HTML, the rest lazy-loads, fonts are self-hosted, and emergency pages (the ones people open in a crisis) get the strictest budget.

## 15. Review with fresh eyes
A reviewer agent that never saw the build transcript critiques the page, read-only, with no flattery. Nothing is committed before the owner's own approval phrase.
