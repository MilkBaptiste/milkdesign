# 1A Direction: intake, thesis and storyboard

Load when: starting a site (`milk start`) or rebuilding one (`milk redesign`, which also loads 1R). Websites for small businesses only; apps, dashboards and decks are out of scope.

The job of this file: decide what the site is for, who walks into it and what it must refuse to look like, before any pixel exists. Direction is cheap on day one and ruinous to change on day five. Spend the time here.

## Intake

Read first, ask second. The owner is busy and the client is busier. Every question you ask that the files already answer costs trust.

- **Use what exists first.** Read the current site, client emails and notes, and any notes the owner already has before asking anything. Why: a question the files answer tells the owner you did not look. (review)
- **Ask once, 8 questions at most.** Ask only what is still missing, in one message, never as a drip over several turns. Why: a second round of questions restarts the client's patience clock and the first answer was usually enough. (review)
- **Never invent a fact.** Hours, licences, years in business, prices and guarantees come from the client or stay as `[needs: x]` in the storyboard. Why: a made-up fact on a small business site becomes the owner's legal problem. (review)

The 8 questions, in this order, skipping any already answered: (1) what the business does and which services pay the bills; (2) the one job of the page: call, quote, book, visit, buy or contact; (3) who visits and where they are when they do; (4) what is real: photos, reviews, licences, insurance, years; (5) service area: towns, radius, no-go zones; (6) two local competitors; (7) brand elements that must stay; (8) deadline and who signs off.

- **Skip the message when the brief answers 1, 2 and any contact.** Write the rest as `[needs: x]` and carry on. Why: an intake message the brief makes unnecessary is a wasted owner touch. (review)

## Visitor scene

Write one paragraph, in plain words, about a single real visit. The scene decides light or dark, type size, how loud the action is and how much has to fit above the fold.

Cover: who, where, which device, the light around them, their stress level, the time of day, and whether they have one hand or two. A homeowner standing in a flooded kitchen at 11 pm with 14 percent battery and one thumb needs a different page from a wedding florist's client on a sofa on Sunday morning with a coffee.

- **Decide light or dark here.** The scene picks the paper, not taste. Bright sun or a day shift means light paper. A phone at night or a calm evening browse can justify dark. Why: scene-led contrast is the only dark mode that survives real use. (review)
- **Name the worst device.** Write down the smallest phone and slowest connection in the scene and build for that first. Why: the best case never needs your help. (review)

## Thesis

One sentence that says what the site is for and how it should feel, then a short "must not look like" list.

Format: "A [trade] site that [does this for this visitor], and feels [two honest adjectives]." Example shape only: "A bike repair site that gets a commuter a drop-off time in two taps, and feels workshop-plain and fast."

- **One sentence, then 3 to 5 refusals.** The refusal list names concrete looks, such as "a stock pastel hero" or "a dark neon dashboard", not moods. Why: a refusal can be checked on a screenshot and a mood cannot. (review)
- **Adjectives must cost something.** "Modern, clean, professional" cost nothing and describe every site. Pick words that rule things out. Why: if a word cannot exclude a design it is filler. (review)

## AI-default clusters

A generic model, asked for a site with no strong brief, lands on one of five looks. Each cluster is a bundle: paper, display face and accent arrive together. When all three of a cluster appear, the site reads as a default and the visitor feels it before reading a word.

| # | Cluster, in our words | Giveaway bundle |
|---|---|---|
| 1 | Warm paper, high-contrast serif, clay accent | Cream background, big serif headline with one soft italic word, terracotta button |
| 2 | Near-black, one neon accent, glow | Black page, a single lime or cyan accent, soft colored halo behind cards |
| 3 | Newspaper hairlines, italic serif, tiny mono labels | Thin rules everywhere, italic display, uppercase micro labels with numbers |
| 4 | Rounded card kit, soft gray shadow, violet-to-blue gradient | White cards on pale gray, 16px radii, gradient headline or button |
| 5 | Flat ink boxes, hard offset shadows, heavy condensed type | Thick black outlines, shadow offset 6px, loud yellow or pink fill |

Four more tells travel with the clusters: icon-tile card grids, a hero stat strip (three big numbers under the headline), decorative glass panels, and the default section order of hero, three cards, testimonials, FAQ, closing banner. The last of these has its own rule in 1E.

- **Break every cluster on purpose.** If paper, display face and accent match all three parts of one cluster, change at least one part and write the reason from the brief in the design file. Why: a decision leaves a trace in the evidence, a default leaves none. [check: tell-default-cluster]
- **Mixing two clusters is not a fix.** Cream paper with a neon accent is still two defaults stacked. Change the thing the client's own evidence points to. Why: the tell is the habit, not the count. (review)

## Similar-prompt test

Before the thesis is final, write down what a generic model would build for "a [trade] website" on all 12 axes: paper, display, body, accent, hero, nav, CTA, heading alignment, width, rhythm, close and scene sequence. These are the axes `4A` tracks across the portfolio and `4B_axes.json` lists the values. Record the guess as `direction.genericGuess` in the design file, then count matches against your plan into `direction.guessMatches`.

- **3 or more matches means revise.** If the plan matches the guess on 3 or more of the 12 axes, change the plan and state in one line what changed and why. Why: three shared axes is where a stranger cannot tell your site from the template. (review)
- **Skeleton matches count double in your head.** Matching on hero, nav and CTA is worse than matching on paper, display and accent. Why: the skeleton is what a visitor feels before reading (1Q). (review)
- **Write the guess down.** An unwritten test is always passed, and `4A check` rejects a design that matches its own guess on 3 or more axes. Why: the reviewer checks your count. (review)

## Competitor test

Put a competitor's logo over your plan, in the header and on the hero. Squint.

- **If it still works unchanged, the plan is not owned.** Rework the signature, the hero or the sequence until swapping the logo breaks the page. Why: a site that fits two businesses sells neither. (review)
- **Check two competitors, not one.** Use the two from intake question 6. Why: one competitor can be an outlier and hide the local default. (review)

## Strategy choices

Three dials, set once, recorded in the design file. Boldness lives in one place: the signature (see 1B). Everything else stays calm enough that the signature can be seen.

| Dial | Values | Pick when |
|---|---|---|
| Color | quiet, led, cast, soaked (see 1D) | Quiet for facts-heavy trades; led or soaked when the brand already owns a hue |
| Density | airy, standard, dense | Airy for considered purchases; dense for price lists and many services |
| Motion | still, minimal, featured | Still is a full answer; featured means one moment and nothing else loud |

- **Pick one value per dial and defend it.** Record each in the design file with a one-line reason from the scene. Why: unrecorded choices drift back to the cluster default by scene 4. (review)
- **Featured motion needs a still twin.** Whatever moves must also exist as a still state. Why: reduced motion visitors and slow phones see the still one. (review)

## Storyboard method

The storyboard is the cheapest place to be wrong. Write it as `0C_storyboard.md` from `2C`, one entry per scene, in page order.

A scene is about one viewport at the owner's desktop size. Each scene declares its purpose (what the visitor learns or does), how it serves the page job, and its composition from 1E or the hero id from 1Q. Use real copy, never lorem ipsum and never "headline here".

```
[scene 2] Prices, 1 viewport
purpose: let a visitor self-qualify before calling
serves: job = call (price removes the fear of a surprise bill)
composition: price-set, anchor: the table
```

- **Never build before the storyboard is approved, and never commit before the commit phrase.** Lanes and stops are in SKILL.md. Why: a rebuilt hero costs a day, a rewritten storyboard ten minutes. (review)
- **One purpose per scene.** If a scene needs "and" to explain itself, split it. Why: scenes with two jobs do both badly. (review)
- **Real copy only.** Missing facts appear as `[needs: x]` in the storyboard and in the Known gaps list, nowhere else. Why: a placeholder that ships is a lie; a marker that never ships is a question. (review)
- **Ask the owner for gaps once.** List every `[needs: x]` item in the single storyboard message. Why: drip questions kill momentum. (review)
- **Wireframes only where they decide something.** Draw desktop and phone for scene 1 and the signature scene, and describe every other scene in a compact block. Why: twelve ASCII frames take an hour and change nothing. (review)
- **Wireframe the phone first.** Most local visits are on a phone. Why: a desktop-first layout adapts badly, a phone-first one grows gracefully. (review)
- **Print the closest existing site.** Run `4A gaps` before the storyboard and show which registered site this plan is nearest to and which axes it shares. Why: the portfolio rule in 1B needs a real number, not a feeling. (review)

## Facts and proof

Direction, Facts and Proof are written to the design file before the storyboard. Direction holds the job, scene, thesis, refusals and dials (under 120 words, readable aloud in 40 seconds). Every fact has a source: client said, document or public record. Proof is reviews with names, work photos, before and afters and counts that can be counted.

- **Rank proof by how hard it is to fake.** Own work photographed on site beats a named review, a named review beats a badge, and a badge beats an adjective. Lead with the highest rank the client has. Why: visitors discount whatever looks easy to fake. (review)
- **Mark show false.** A fact that should stay in the data but not appear on the page (a home address, a private mobile) is flagged `show: false` and never printed. Why: the design file is sometimes committed. (review)
- **Numbers come from counting.** "Over 500 jobs" needs a count, a date range or a ledger. Without one, say what is true and small: "since 2011". Why: round numbers with no source are the commonest lie on trade sites. (review)

## Fast failures

Most weak directions fail in one of these ways. Check them before the owner sees the thesis.

| Symptom | Likely cause | Fix |
|---|---|---|
| Thesis could be pasted onto another trade | Adjectives, not facts | Add one thing only this client has done or owns |
| Refusal list is all moods | No screenshot test | Rewrite each as a look you could point at |
| Scene paragraph says "customers" | No visit imagined | Name one person, one place, one hour |
| Plan matches the guess on 3 axes | Defaults crept in | Change one axis with a reason, record it |

## Direction record

Write the result under `direction` in `0B_milkdesign.json`, in this shape, key for key as in `2A`. `job` and `strategy` have their own keys.

```json
{
  "direction": {
    "scene": "homeowner, kitchen table, 8 pm, phone, one hand, mildly annoyed",
    "thesis": "A clock repair site that gets a worried owner a price and a drop-off time in one tap, and feels bench-plain and exact.",
    "refuse": ["stock clock-face art", "neon on black", "three icon cards"],
    "competitors": ["Harbour Street Clocks", "Tick and Spring"],
    "genericGuess": { "paper": "light-warm", "display": "transitional-serif", "body": "neo-grotesque", "accent": "blue",
      "hero": "split-even", "nav": "logo-links-button", "cta": "button-or-call", "headingAlign": "left-ragged",
      "width": "standard-container", "rhythm": "alternating", "close": "big-action", "sequence": ["lead-and-list", "gallery-run", "real-quote", "form-panel"] },
    "guessMatches": 1
  }
}
```

The example is shape only. Never reuse its words for a real client. If the two competitors are unknown, leave `competitors` as an empty list and list the gap in the storyboard; never put `[needs: x]` inside the data file, where the checker would read it as placeholder text.

## Handing off to the signature

Direction ends when the design file holds Direction, Facts and Proof and the owner has seen the thesis. In the fast lane `milk start` runs straight on into `milk signature` and `milk storyboard`. Do not begin the storyboard until a signature is recorded or the type-led fallback is declared in writing.
