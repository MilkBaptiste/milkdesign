# Handoff: {project name}

Date: {date}. Lane: {fast | full}.

## What was built
- Pages: {list}
- Job: {primary job} at {action target}
- Signature: {name}, reshaping {part}
- Check folder: {publish folder}

## Checker result
{paste the MILKCHECK line exactly as printed}

## Review
- Disposition: {go | touch up | redo | reshoot | skipped by lane rule}
- Scores: {rubric total out of 40, Job and Truth shown}
- Job score (self): {n} of 28

## Byte budget
| Item | Limit | Actual |
|---|---|---|
| Page weight (KB) | {pageKb} | {n} |
| JavaScript (KB) | {jsKb} | {n} |
| CSS (KB) | {cssKb} | {n} |
| Font files | {fontFiles} | {n} |
| Font weight (KB) | {fontKb} | {n} |
| Hero image (KB) | {heroImageKb} | {n} |
| Other images (KB) | {imageKb} | {n} |

## Speed targets
Targets, measured after launch: LCP {lcpMs} ms, INP {inpMs} ms, CLS {cls}.
If a lab tool ran, put its numbers here and say which tool: {numbers or "not run"}.

## Measured in a browser
{summary of the 4E_measure.js result: overflow, hero above the fold, tap sizes, contrast; or "not run"}

## Facts verified
- {fact id}: {value}, matches on page, in JSON-LD and in llms.txt: {yes | no}

## Gaps
- {each [needs: x] still open, or "none"}

## Lead test
Lead test: pending (record lead-test in approvals after deploy)
Timing: {optional: when the test message will be sent}
When the client confirms: "Test message sent and received by the client on {date}." {or "No form on this page"}

## Images
Metadata stripped: {yes | no}

## Manual accessibility checklist
- [ ] Every page works with the keyboard alone, in a sensible order.
- [ ] Focus is always visible.
- [ ] The page reads correctly with a screen reader on the main job.
- [ ] Zoom to 200 percent loses nothing.
- [ ] Text spacing changes lose nothing.
- [ ] Reduced motion setting tested.
- [ ] Forms announce errors in plain words.
- [ ] Every image has useful alt text, or is marked decorative.

## What needs you
Money or sending decisions only:
- {decision, with the one recommended option}
- Privacy page: outline in `2H`, to be confirmed by the client. {if needed}

When you are happy, say your commit phrase and I will commit.
