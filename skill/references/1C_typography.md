# 1C Typography: sizes, measure, faces and loading

Load when: choosing or fixing type, in `milk build` for a named type problem, or during `milk tune`.

## Contents

1. [Sizes](#sizes)
2. [Leading](#leading)
3. [Measure](#measure)
4. [Scale](#scale)
5. [Families](#families)
6. [Tracking](#tracking)
7. [Wrapping](#wrapping)
8. [Loading](#loading)
9. [Details](#details)
10. [Headlines](#headlines)
11. [Overused faces](#overused-faces)
12. [Pairing](#pairing)
13. [Suggested faces](#suggested-faces)

Type is most of a small business site. Photos get skipped, type gets read. Get the numbers right and the page already looks considered.

## Sizes

- **Body is 16px or more.** Use 17 to 18px for reading-heavy pages such as guides and long service explainers. Everything else, including captions, labels and legal lines, is 12px or more. Why: below those sizes phones force a pinch and older eyes give up. [check: css-tiny-text]
- **Set sizes in rem, never px for text.** Why: visitors who raise their browser text size should see the page grow. (review)
- **Phone body never shrinks below desktop body.** Scale headings down at narrow widths, not paragraphs. Why: the phone is where most local visits happen. (review)
- **Fluid sizes use `clamp()` with a rem floor.** Example: `clamp(2rem, 1.2rem + 3.2vw, 4rem)` for an h1. Why: a fluid size with no floor collapses on small screens and ignores zoom. (review)

## Leading

- **Body line height is 1.5 to 1.7.** Display type runs 1.05 to 1.2. Between them, step down as the size goes up: 24px at about 1.35, 32px at about 1.25. Use a unitless value. Why: tight body lines tire the eye, loose display lines break a headline into pieces. Tight leading means under 1.3 on body text. [check: css-tight-leading]
- **Never set line height in px on text that can wrap or scale.** Why: it breaks when the visitor changes text size. (review)
- **Light on dark: line height +0.05, tracking +0.01em, one weight lighter.** Example: body 400 on light becomes 350 or the next lighter static on dark. Why: white text on black blooms and needs air. (review)

## Measure

| Target | Value |
|---|---|
| Body line length | 60 to 72ch |
| Minimum | 45ch |
| Maximum | 80ch |
| h1 | about 20ch |
| h2 | about 30ch |

- **Cap paragraphs with `max-width` in ch.** Use 66ch as the starting value. Why: a 120-character line makes the eye lose its place on the return sweep. (review)
- **Do not cap the container, cap the text.** A wide grid with narrow text columns is fine. Why: it keeps layout flexible while reading stays easy. (review)
- **Narrow columns stop at 45ch.** If a column drops below it, reflow the layout, do not shrink the type. Why: lines under 45 characters ragged badly and cost a word every line. (review)

## Scale

- **Pick one ratio from 1.2 to 1.333.** 1.25 suits most small business sites; 1.333 suits a loud headline. Heading steps must be at least 1.25x apart, so h2 over h3 is never a rounding error. Why: a close scale reads as muddy hierarchy. (review)
- **Use 5 sizes at most per page.** Body, small, h3, h2, h1. A display size for one hero line is the sixth and last. Why: more sizes mean no hierarchy. (review)
- **Check the squint.** Blur the page in your head or a screenshot; the three most important lines should still separate by size and weight alone. Why: hierarchy that needs color is fragile. (review)

## Families

- **2 families at most.** A third is allowed only as mono, and only as the declared signature material with evidence in 1B. Why: every extra family costs 20 to 60 KB and a decision nobody can defend. (review)
- **3 weights at most, far apart.** Example: 400, 600, 800. Never 400, 500, 600. Why: neighboring weights look like a rendering mistake. (review)
- **One family can be enough.** A well-drawn variable sans with a 400 and an 800 beats a mismatched pair. Why: pairs fail more often than singles. (review)

## Tracking

| Setting | Range |
|---|---|
| Display type | -0.01 to -0.03em, never tighter than -0.04em |
| Body and small text | 0 to +0.02em |
| Uppercase labels, 3 words or fewer | +0.04 to +0.1em |
| Uppercase runs | never over 40 characters |
| Light on dark | +0.01em |

- **Uppercase is for labels, not sentences.** Keep tracked capitals to 3 words or fewer and make them carry information: a price tier, a status, a hours state. A small tracked-caps tag above every heading is a habit, not information. Why: the stock eyebrow above a heading is the most copied flourish of the decade. [check: tell-eyebrow]
- **Never track lowercase body text wider than +0.02em.** Why: tracked lowercase reads like a legal notice. (review)
- **Negative tracking only on large type.** Under 24px, leave it at 0. Why: tight small type fills in at low resolution. (review)

## Wrapping

- **`text-wrap: balance` on headings, `pretty` on body.** Why: balance ends the one-word last line, pretty avoids a stranded final word. Both are harmless where unsupported. (review)
- **One styled word in a headline is a tell.** Italic or color on one word, as if for emphasis, is the stock look of a model-made page. Write the headline so it stands without a styled word, or style the whole line. Why: it announces "generated". [check: tell-italic-word]
- **Insert breaks with markup, not `<br>`.** Why: manual breaks wreck narrow screens. (review)

## Loading

- **Self-host woff2.** One file per style, subset to cover French characters (accents, ligatures, curly quotes) so Canadian bilingual copy never falls back. Why: third-party font hosts add a connection and a privacy question. (review)
- **`font-display: swap`, or `optional` with a metric-matched fallback.** Use `optional` for body on slow-network scenes. Why: swap avoids invisible text, optional avoids the jump. (review)
- **Tune the fallback.** Adjust with `size-adjust`, `ascent-override` or `font-size-adjust` so the swap shifts as little as possible. Why: the shift is Cumulative Layout Shift you caused. (review)
- **No network, no font files.** When the font files cannot be downloaded, choose faces that have good system fallbacks, name the stack (`Georgia, serif`, `system-ui, sans-serif`), add "font files" to the handoff's needs list, and never ship an `@font-face` that points at a file that is not in the folder. Why: a broken `@font-face` shows a flash of the wrong face on every visit. (review)
- **Preload at most 2 font files.** Only the ones used above the fold. Why: preloading everything defeats priority. (review)
- **Variable fonts when you need 3 weights.** One variable file usually weighs less than three statics. Why: fewer requests, smaller total. (review)

## Details

- **Tabular figures for prices, hours and phone numbers.** `font-variant-numeric: tabular-nums`. Why: columns of numbers must line up. (review)
- **Curly quotes and a true ellipsis.** Straight quotes and three dots look unfinished in display sizes. Why: it is the cheapest polish available. (review)
- **Non-breaking space in unit pairs.** `24&nbsp;h`, `$85&nbsp;/&nbsp;hr`, `10&nbsp;km`. Why: a unit alone on the next line looks like an error. (review)
- **No faux bold or italic.** Load the real style or do not use it. Why: synthesized styles distort letters. (review)
- **Quotes in French get their own marks.** If a French page exists, use guillemets with narrow spaces. Why: Canadian French readers notice. (review)

## Headlines

- **10 words and 60 characters or fewer.** Local pages name the service and the place: "Sail repair in Port Sallow, quoted today". Why: both the visitor and the search result need the town. (review)
- **Say what and where before who.** The business name belongs in the logo and the title tag, not in the h1 unless it is the offer. Why: visitors arrive with a need, not a brand. (review)
- **Verbs beat nouns.** "Get your lock fixed tonight" beats "Locksmith services". Why: the headline is the first action line. (review)

## Overused faces

Some faces are everywhere because they are the default of every generator and every template. They are not banned; they simply need a reason.

- **A face from the overused list needs a recorded reason.** The lists, overused and trendy, live in `3N_wordlists.json`. Reasons that count: the client already uses it in print, it is the best fit for their lettering by structure, or a license limit. System stacks are exempt when `budgets.fontFiles` is 0, since they cost nothing. Why: habit is not a reason. [check: tell-default-face]
- **Never choose one by default.** If you reach for a face without a reason you can say aloud, pick from the suggested list below. Why: the overlap of faces across the web is the commonest fingerprint of a template. (review)
- **Do not pair an overused sans with an overused serif.** That pairing is cluster 1 in 1A on its own. Why: it triggers the cluster tell before any color does. (review)

## Pairing

Pair by structure, not by mood. Compare three features and match or contrast on purpose.

| Feature | What to compare | Good move |
|---|---|---|
| Width | Narrow, regular or wide letterforms | Pair wide with regular, never two wide faces |
| Stroke contrast | Thick-thin variation | Pair a low-contrast sans with a high-contrast serif only for display |
| Terminals | Flat, round, angled | Match terminals across the pair so shapes feel related |

- **Start from the client's own lettering.** Photograph the sign or the van and name what it does: condensed, slab, rounded, hand-lettered. Choose a face with the same structure. Why: a face that rhymes with the sign makes the site feel like the business. (review)
- **One face per job.** Display for headlines, text for reading, mono for the declared signature only. Why: roles keep a pair from fighting. (review)

## Suggested faces

24 free Google Fonts, none on the overused lists. Self-host the woff2 and bundle the family's OFL text. MilkDesign ships no fonts.

The list is a menu, not a ranking. The body face is an axis (1Q `body`): choose the axis value from the visitor and the job, then a face of that structure. Two sites in one trade group never share a body face, and the first row is not a default.

| Face | Structure | Good for |
|---|---|---|
| Public Sans | Neutral grotesque, regular width | Quiet service sites |
| Hanken Grotesk | Clean grotesque, tight apertures | Modern trades |
| Albert Sans | Geometric tendency, open | Friendly and plain |
| Onest | Round humanist feel | Approachable family firms |
| Archivo | Wide range, grotesque | Strong headlines, industrial feel |
| Barlow | Slightly rounded, workmanlike | Utility and signage |
| Barlow Condensed | Condensed sibling | Tall headlines, price tables |
| Big Shoulders Display | Condensed, civic signage feel | Loud single headline |
| Familjen Grotesk | Quirky grotesque | Craft and food |
| Atkinson Hyperlegible | Open forms, distinct letters | Accessibility-led pages |
| Source Sans 3 | Humanist workhorse | Long reading |
| Work Sans | Wide grotesque | Flexible body |
| Source Serif 4 | Transitional, sturdy | Editorial and trust |
| Literata | Screen-tuned serif | Long reading on phones |
| Newsreader | Sharp text serif | Considered services |
| Crimson Pro | Classic book serif | Heritage trades |
| Bitter | Slab, sturdy | Hardware and workshops |
| Zilla Slab | Slab, lively | Craft shops |
| Vollkorn | Dark, warm serif | Bakeries, food |
| Gelasio | Georgia-like workhorse | Safe serif body |
| Young Serif | Soft display serif | Friendly headlines |
| IBM Plex Mono | Engineered mono | Signature material only |
| Martian Mono | Wide mono | Signature material only |
| Caveat | Handwritten accent | One short note, never body |

- **Keep one fallback stack.** `system-ui, sans-serif` for sans, `Georgia, serif` for serif, after the named face. Why: the stack is what visitors see for the first 200ms. (review)
