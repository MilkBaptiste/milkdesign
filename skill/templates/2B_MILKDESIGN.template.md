# Project design file: {project name}

People read this file. Machines read `0B_milkdesign.json`. Keep both in step: when you change one, change the other.

## Direction
Hint: who visits, where they are, what the page must do, and what it must not look like.
- Visitor scene: {who, where, device, light, time of day}
- Page job: {call | quote | book | visit | buy | contact | signup | read}
- Thesis: {one sentence}
- Must not look like: {3 to 5 items}
- Strategy: color {quiet | led | cast | soaked}, density {airy | standard | dense}, motion {still | minimal | featured}
- Generic guess: {what a stock model builds for this trade, on all 12 axes} and {how many my plan matches; 3 or more means revise}
- Skeleton: {hero, nav, CTA, heading alignment, width, rhythm, close, with a one-line reason each}

## Signature
Hint: the one ownable move. It must come from this client's own evidence and reshape one working part of the page.
- Harvest list: {every candidate found, with where it came from; words and numbers count}
- Candidates and scores: {each candidate scored on ownable, buildable, speed, a11y, job; one line each, with the total}
- Pick: {the chosen one, in plain words}
- First screen: {where a visitor sees it without scrolling; the element marked data-signature}
- Replaces: {the standard part it stands in for}
- Generic guess: {the signature a stock model would reach for in this trade; mine must differ}
- Evidence: {named photo, sign, invoice, vehicle, tool, phrase or place}
- Reshaped part: {for example the service list, the price table, the contact block}
- Echoes: {two small repeats elsewhere on the page}

## Voice
Hint: how the business talks. Real phrases from the client beat invented ones.
- Sounds like: {three words}
- Never sounds like: {three words}
- Phrases from the client: {quotes with where they came from}

## Layout notes
Hint: the scenes in order, each with its composition. Update after the storyboard is approved.
- Scene 1: {purpose, composition}
- Sequence: {the order of scenes and why}

## Components and states
Hint: buttons, forms, links and what they do when hovered, focused, loading, empty or wrong.
- Buttons: {primary, secondary}
- Forms: {fields, errors, where the lead goes}
- Focus: {how focus looks}

## Known gaps
Hint: facts or photos still missing. Each one was asked about once. None is shipped as a guess.
- [needs: {what}] {who was asked, when}

## House rules
Hint: rules from this owner's corrections. Each needs the reason, in the owner's words, and a date.
| Rule | Reason | Date |
|---|---|---|
| {rule} | {reason} | {date} |

## Change log
Hint: one line per change, newest first. End each session with a "where we left off" line.
- {date}: {what changed and why}

## Key glossary for `0B_milkdesign.json`
JSON has no comments, so the keys are explained here. A value that still starts with `<choose` is unfinished and fails the checker with exit 3.
- `milkdesign`: file version. Leave at 1.
- `project`: name, slug, url, kind, trade, schemaType, locale, languages, summary (internal, never printed), stage, fixture, publishDir. `fixture: true` marks a test site; never on a client site.
- `lane`: fast or full.
- `job`: primary job, action target, form, secondary jobs, audience, scene.
- `facts`: one entry per fact. `show: false` keeps a fact out of every public file. Extra numbers and emails use `phone-<name>` and `email-<name>` ids.
- `proof`: reviews, ratings, licences, statements. Each needs a source and permission.
- `strategy`: color, mode, density, motion.
- `direction`: scene, thesis, refuse, competitors, genericGuess (all 12 axes) and guessMatches.
- `signature`: family, id, name, description, evidence, candidates, pick, reshapes, firstScreen, replaces, echoes, perfTier, bytes, still.
- `axes`: the 12 choices used by the portfolio registry: paper, display, body, accent, hero, nav, cta, headingAlign, width, rhythm, close, sequence (the scene order).
- `tokens`: empty until scene 1 is approved, then filled from the built CSS.
- `support`: browser support policy: widely, newly or custom.
- `budgets`: byte limits the checker enforces, plus speed targets measured after launch.
- `twoReader`: llms.txt, JSON-LD, footer summary link, WebMCP, robots, `description` (the only summary text that is printed), `noindex` (pages allowed to be noindex).
- `compliance`: WCAG level, regions, CASL, privacy page.
- `images`: file, source, license, metadataStripped.
- `redirects`: old address to new address.
- `quiet`: suggestions silenced for this project, each with a reason.
- `approvals`: step, date, phrase or note. Includes `lead-test` after deploy.
