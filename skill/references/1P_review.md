# Review and tune

Load when: running the review verb, triaging checker output, deciding if a page is ready, or tuning one named part with the tune verb.

Contents:
- Reviewer protocol
- Inputs
- Rubric
- Skeleton checklist
- Bands and dispositions
- Rounds by lane
- Findings
- Report layout
- Ranking findings
- Checker triage
- Reviewer do and do not
- Tune recipes
- After a review

Format: this file has no checker tags. Protocol lines end with `(review)` because a person or a reviewer applies them.

## Reviewer protocol

- **A fresh reviewer.** Run the review as a subagent with a clean context when the agent has one. Hand it only the inputs below and the reviewer brief template. Why: the builder cannot see their own habits. (review)
- **Clean pass fallback.** Without a subagent (the agent cannot spawn one), run this file's rubric and skeleton checklist yourself in a separate pass, start the report with the banner "Same session review, not independent", tell the owner the review was self-run, and score more harshly by one band when unsure. Why: honesty about independence lets the owner weigh the result. (review)
- **No build transcript.** The reviewer never reads the build conversation, the plan or the reasons for choices. It judges what is on the screen and in the notes. Why: a visitor sees the page, not the effort. (review)
- **Read-only.** The reviewer reports and never edits files. The builder fixes. Why: a reviewer that fixes marks its own work. (review)
- **One voice, no flattery.** Reports are blunt and short, open with the disposition, and give reasons, not praise. Why: a soft review wastes a round. (review)
- **Be specific.** Every finding points to a place (scene, selector or line) and a visible effect. Why: "feels off" cannot be fixed. (review)

## Inputs

- **Screenshots at the owner's sizes.** Take the full page and the first viewport at each size in the owner file (by default 1440x900 and 390x844). Why: the first viewport is the first impression. (review)
- **Look before showing.** The agent opens and looks at every screenshot before showing the owner or the reviewer. If a screenshot is blank, cropped, mid load or at the wrong size, retake it. Why: reviewing a bad screenshot wastes everyone's time. (review)
- **Screenshot tool.** Use whatever the machine has (a browser tool, a headless browser, a screenshot command). If none exists, say so once and ask the owner to look at the page and report what they see, then review from the code and the notes only. Why: an honest limit is better than a fake review. (review)
- **Direction and Signature.** Include the Direction and Signature sections of the design notes: the job, the visitor scene, the thesis and the signature with its evidence and its first-screen line. Why: the reviewer judges against what was intended. (review)
- **Checker output.** Include the latest checker output and the final line. Why: the reviewer should not repeat what a tool already found. (review)
- **4E output.** Include the measure output (overflow, hero above the fold, target sizes, real contrast) when a browser tool ran it. Why: it holds real numbers where the checker only estimates. (review)
- **Not included.** No build transcript, no code diff, no prior review in round one. In round two, include the prior findings and what changed. Why: bias goes in through context. (review)

## Rubric

Score each axis from 0 to 4. Job and Truth count double. The total is out of 40.

| Axis | Weight | 0 | 2 | 4 |
|---|---|---|---|---|
| Job | x2 | The job is unclear or the action is hard to find | The job is clear but the path has friction | One obvious action, placed where the visitor decides, with the proof near it |
| Truth | x2 | Invented proof, wrong facts or placeholders | Facts true, some claims unsupported | Every fact and proof traceable to a source, no filler |
| Ownership | x1 | Could be any business in the trade | Some real details, template skeleton | Reads as this business, from its own evidence |
| Hierarchy | x1 | Nothing leads, everything shouts | Clear top level, muddy second level | The eye lands in the right order on both sizes |
| Craft | x1 | Misaligned, uneven, rough | Tidy with a few rough spots | Spacing, type and detail are consistent and deliberate |
| Access | x1 | Fails contrast, keyboard or labels | Passes basics, some gaps | Passes the manual protocol (see 1J) |
| Speed | x1 | Heavy images, scripts or layout shift | Within budget, some waste | Light, stable, first screen fast on a slow phone |
| Two-reader | x1 | Key facts only in images or script | Facts in text, files missing | Facts in the text, a facts block, a summary and clean structure (see 1N) |

- **Scoring order.** Score Job and Truth first, then the others. Why: if the page fails its job, polish does not rescue it. (review)
- **Use whole numbers.** Score 0, 1, 2, 3 or 4, with 2 meaning acceptable but ordinary. Why: ties and halves hide decisions. (review)
- **Score the page, not the plan.** Do not give credit for intent, for an unfinished scene or for what the notes promise. Why: the visitor sees only the page. (review)
- **Ownership needs evidence and a first screen.** A 3 or 4 on Ownership requires the signature to use evidence from this client, to reshape one working part of the page, and to be visible in the first screen (the `data-signature` element, see 1B). A signature only below the fold caps Ownership at 2. Why: a decoration is not ownership, and a hidden signature is not seen. (review)
- **Truth caps.** An invented testimonial, rating or number caps the whole review at redo, whatever the other scores are. Why: one false claim damages the client. (review)
- **Job caps.** If the primary action is not visible in the first viewport on the phone size, Job cannot score above 2. Why: this is the cheapest fix with the biggest effect. (review)

## Skeleton checklist

The reviewer fills this from the screenshots, before scoring Ownership. One line each: what the page does, and whether it is a generic value (4B `generic`).

1. Nav form: top-links-quiet, phone-strip, bottom-dock, side-rail, index-row, centered-mark, menu-sheet, no-nav or logo-links-button.
2. Hero composition: one of the ten in 1Q. A headline with one object beside it is split-even, which is banned.
3. CTA pattern: number-as-button, signature-action, inline-form, split-choice, text-link-arrow, sticky-bar, block-button or button-or-call.
4. Body face: its axis value and whether it fits the trade.
5. Heading alignment: left-ragged, centered, hanging-margin, offset-indent, numbered or run-in.
6. Section rhythm: steady, alternating, crescendo, broken or editorial.
7. Content width: narrow-column, standard-container, full-bleed-bands, offset-grid or mixed-measure.
8. Headline formula: price, route or time, client phrase, the job, a counted number, a refusal, or a template ("[Service] in [Town]", a credential sentence).

- **Four or more generic values caps Ownership at 2.** Why: that is the stock skeleton, whatever the paint. (review)
- **Report the checklist in one table.** It goes under the scores. Why: the owner can see which parts are borrowed. (review)

## Bands and dispositions

The first word of every review is the disposition: go, touch up, redo or reshoot.

| Total | Disposition | What it means |
|---|---|---|
| 36 to 40 | go | Ship. Fix any listed nits if cheap. |
| 30 to 35 | touch up | Fix the listed findings, then proceed. No second round needed unless the owner asks. |
| 22 to 29 | touch up with a list | Fix every finding in order, then run another round. |
| under 22 | redo | Rework the named parts, not the whole page, unless the direction is wrong. |
| any | reshoot | The screenshots were bad, so the review is void. Retake them and run again. |

- **Reshoot is about the evidence.** Choose it only when the screenshots cannot be trusted (blank, cropped, wrong size, broken font load). It carries no score. Why: do not blame the design for a bad capture. (review)
- **Redo names the part.** A redo says which scene or axis failed so the rebuild is targeted. Why: starting over from nothing loses what worked. (review)
- **The disposition follows the number.** Do not talk a 24 into a go. A reviewer may drop a band for a reason and must state it. Why: the bands exist to stop drift. (review)
- **Go does not mean perfect.** Go means nothing blocks shipping. List the Protect items so later edits do not break them. Why: protecting what works is half of review. (review)

## Rounds by lane

- **Fast lane.** One review round. Skip it when the MILKCHECK line shows block 0, high 0 and same 0, and the page job score from 1M, self scored, is 24 of 28 or better. Say that it was skipped and why. Why: small pages should not wait on a ceremony. (review)
- **Full lane.** Up to 2 rounds. Round two checks only what round one asked to fix plus anything new. Why: a second round that reopens everything never ends. (review)
- **After the cap.** If the second round is still under touch up, stop and bring the owner a short decision: ship with these gaps listed, or change direction. Why: loops waste the owner's time. (review)
- **Owner can ask.** The owner may ask for a review at any time on any lane. Why: the owner decides. (review)

## Findings

- **At most 8.** Report at most 8 findings, ranked by effect on the job. If there are more, keep the top 8 and say how many were dropped. Why: a long list is not read. (review)
- **Before, After, Why, Where.** Each finding has: Before (what is there now), After (what to do instead, specific enough to build), Why (the visible effect on a visitor) and Where (scene, selector or file and line). Why: this is a fix a builder can follow. (review)
- **Protect list.** Name what must not change: the signature, a good headline, a working layout. Why: fixes should not undo what is right. (review)
- **Rejected list.** Name ideas the reviewer considered and rejected, with a short reason, so the builder does not bring them back. Why: it saves a round. (review)
- **Not seen.** List what the reviewer could not judge (a hover state, the form flow, a slow network, a screen reader). Why: honesty about limits keeps trust. (review)
- **No taste fights.** Findings are about the job, the truth, access and the page's own direction, not the reviewer's favorite style. Why: this is the owner's product. (review)
- **No repeat of the checker.** Do not list what the checker already caught unless it affects the score. Why: the tool already told the builder. (review)
- **Format.** Disposition on line 1, then the scores table, then findings, then Protect, Rejected and Not seen, then the one next step. Why: the shape makes it easy to scan. (review)

## Report layout

Use this shape every time. Replace the words in angle brackets.

```
<disposition: go | touch up | redo | reshoot>
Round <n> of <max>. Total <score> of 40.

| Axis | Score |
| Job (x2) | <0 to 4> |
| Truth (x2) | <0 to 4> |
| Ownership | <0 to 4> |
| Hierarchy | <0 to 4> |
| Craft | <0 to 4> |
| Access | <0 to 4> |
| Speed | <0 to 4> |
| Two-reader | <0 to 4> |

Finding 1. Where: <scene or selector>
Before: <what is there>
After: <what to build>
Why: <what the visitor sees or loses>

Protect: <list>   Rejected: <list>   Not seen: <list>
Next step: <one sentence>
```

- **Scores before findings.** The table comes first so the owner sees the shape at a glance. Why: the numbers set how to read the rest. (review)
- **Next step is one sentence.** It is a single action, such as "Fix findings 1 to 3, then run the checker." Why: the owner should not have to decide what to do with the report. (review)

## Ranking findings

- **Rank 1: the job.** Anything that hides the action, the phone or the way to get the service. Why: nothing else matters if the visitor cannot act. (review)
- **Rank 2: truth.** Wrong, invented or unsupported facts and proof. Why: they harm the client's name. (review)
- **Rank 3: access and breakage.** Keyboard, contrast, overflow, broken states, a form that fails. Why: they stop some visitors completely. (review)
- **Rank 4: ownership.** Parts that read as a template or fail the competitor swap (see 1H). Why: sameness costs the client their edge. (review)
- **Rank 5: craft and speed.** Spacing, rhythm, weight, layout shift. Why: they build trust slowly. (review)
- **Rank 6: taste.** Only when it clearly harms a visitor. Why: taste alone is the owner's call. (review)
- **Merge duplicates.** Several findings with one cause are one finding with a list of places. Why: fewer findings, faster fixes. (review)

## Checker triage

- **Fix every block.** Blocks fail the run and cannot be silenced. Why: they are exact matches on things that hurt visitors. (review)
- **Fix real high suggestions.** If the suggestion is right, fix it. Why: these are the ones that tend to matter. (review)
- **Silence a confident false positive.** Add the silence comment inline with an optional reason, or add a `quiet` entry for the project. Why: a quiet checker is more useful than a noisy one. (review)
- **Ignore the rest.** Low suggestions need no action and no reason. Why: they are hints, not rules. (review)
- **Read the score with care.** The score is for orientation. A page at 100 can be bland. A page at 70 can be strong. Why: the score counts findings, not quality. (review)
- **A pass proves little.** The final PASS line means no block fired, not that the design is good. Why: judgement still has to be applied. (review)
- **Explain on demand.** Use `--explain` with a rule id when the cause or the fix is unclear. Why: the full reason is there. (review)

## Reviewer do and do not

- **Do open the screenshots first.** Look at the first viewport on the phone size before reading any notes. Why: it is the only thing the visitor sees before leaving. (review)
- **Do read the headings only.** Read only the headings and buttons and say what the business does, where and how to reach it (see 1H). Why: it is the fastest honest test. (review)
- **Do check one fact.** Pick the phone, the hours and one proof item and confirm each matches the design data. Why: wrong facts are the worst finding. (review)
- **Do not praise at length.** One line on what works, in the Protect list. Why: review time is for fixes. (review)
- **Do not redesign.** Suggest the smallest change that fixes the problem. Why: the owner approved a direction. (review)
- **Do not score the process.** How hard it was to build is irrelevant. Why: only the page counts. (review)

## Tune recipes

The tune verb with bolder, quieter, clearer or tighter changes one named target. Take before and after screenshots at the owner's sizes and recheck with the checker.

- **One target.** Change one named element, scene or component per tune, not the page. If the owner says "bolder" with no target, ask which. Why: a global change drifts from the approved design. (review)
- **Bolder.** Raise the display type by 1 to 2 steps on the scale; widen weight contrast (for example 400 body against 800 display); raise the accent share toward the top of what the strategy allows (see 1D); add at most one new device from the signature family. Never add effects or a second accent. Why: bold is contrast and scale, not decoration. (review)
- **Quieter.** Multiply chroma by 0.75; lower weights by 100 to 200; halve the motion travel; remove one decoration. Quiet is not gray: keep the accent on the job action. Why: quiet means fewer things at lower volume, not less color. (review)
- **Clearer.** Cut the words in the target by about 30%; keep one primary action; make labels name actions; run the squint test (blur the page and check the primary action is still the first thing seen). Why: clear is a smaller list of things. (review)
- **Tighter.** Move spacing down one step on the scale inside groups only; keep section padding as it is; recheck the line length stays within the measure (see 1C). Why: tighten the groups, not the page rhythm. (review)
- **Stay in the strategy.** A tune never moves the page out of its color strategy, mode or density. Change those through the start verb with the owner. Why: they are decisions, not tunes. (review)
- **Show both.** Show the before and after screenshots, one line of what changed and the checker line. Why: the owner decides by looking. (review)
- **Undo path.** Keep the pre tune file state so the owner can say "go back". Why: a tune that went wrong should cost nothing. (review)
- **Pick a topic file.** A tune loads this file plus one topic reference chosen for the target: typography for sizes, color for chroma, motion for travel, layout for spacing, copy for words. Why: the load budget is 700 lines. (review)

## After a review

- **Record it.** Write the disposition, the scores table, the date and the findings that were fixed into the handoff and the Change log of the design notes. Why: the owner can see what happened. (review)
- **Fix in order.** Do the highest ranked finding first and recheck the checker after each group of fixes. Why: a fix can cause another problem. (review)
- **Re-score the touched axes.** After fixes, re-score only the axes affected and say the new total. Why: it shows progress without a full review. (review)
- **Ready needs go.** The ready verb requires a go disposition, or a skip under the fast lane rule, plus zero blocks. Why: ready is a promise to the client. (review)
- **Learn from it.** If the owner overrides a finding, note it for the learn verb so the rule can be turned into a house rule with a reason. Why: corrections should be remembered. (review)
