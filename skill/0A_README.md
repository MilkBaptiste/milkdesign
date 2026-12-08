# MilkDesign

MilkDesign is a design skill for coding agents. It plans, builds, reviews and checks marketing sites and landing pages for small businesses. Nothing leaves your machine.

## What it does
- Gives every page one job (call, quote, book, visit, buy) and judges every choice against it.
- Designs for two readers: the visitor on a phone, and the AI assistant reading on their behalf.
- Finds one ownable signature in each client's own evidence: a photo, sign, invoice, vehicle, tool or phrase.
- Keeps your sites from drifting toward each other with a local portfolio registry.
- Ships a checker (milkcheck, 90 rules, 18 blocks) that catches template tells, accessibility failures, slow pages and fake facts.

Apps, dashboards and decks are out of scope in 1.0.

## Install
You need Node 22 or newer. No packages to install.

Claude Code:
- Copy this folder to `~/.claude/skills/milkdesign/`.
- On Windows that is `C:\Users\<you>\.claude\skills\milkdesign\`.

Codex and other agents:
- Copy the folder into your skills folder. Check your version's documentation for the exact location.
- The checker works the same anywhere Node runs.

## First run
The first time you use a verb on a new machine, the agent asks five questions and saves the answers to `~/.milkdesign/0A_owner.json`:
1. Which screenshot sizes should it use?
2. What phrases mean approve, approve and go on, and commit?
3. What is your default locale and which regions do you work in?
4. Is an em or en dash in client copy a suggestion or a block for you?
5. Which lane is your default: fast, full or ask each time?

Answer once. Change them any time by editing the file.

## How to say each verb
- `milk start`: new site. Intake, page job, direction, facts.
- `milk signature`: find the one ownable move from this client's evidence.
- `milk storyboard`: the plan with real copy and wireframes. It stops for your approval.
- `milk build`: say your approval phrase, or "build scene 2".
- `milk check`: run the checker and fix what it finds.
- `milk review`: a fresh reviewer critiques the page.
- `milk redesign <path>`: rebuild an existing site without losing links, forms or old URLs.
- `milk tune bolder` (or quieter, clearer, tighter): change one named element.
- `milk harden`: worst-case content, edge cases and a keyboard pass.
- `milk ready`: ship check, handoff and client summary. It stops for your commit phrase.
- `milk learn`: turns your corrections into house rules with reasons.

Say just `milk` and the agent offers the next three sensible steps.

## Fast lane and full lane
- Fast lane (one page or six scenes or fewer): three stops: storyboard, scene 1, finished page.
- Full lane (multi-page): approval scene by scene.

## Run the checker
You need Node 22 or newer. Check with `node --version`.
```
node C:/Users/<you>/.claude/skills/milkdesign/scripts/milkcheck/3A_milkcheck.mjs C:/path/to/site
```
- Use forward slashes and the full path to the script. Point it at the project folder; it scans `project.publishDir` when the design data sets one, and prints a `tool-publish-dir` note.
- It reads `.html`, `.htm` and `.css` files.
- The last line looks like `MILKCHECK: PASS (block 0, high 0, same 0, suggestion 7, silenced 1) score 93 (strong)`. Only a block fails a run.
- `high` counts suggestions where a visitor is hurt. `same` counts sameness tells (a site that looks like the last one). Both are counted inside `suggestion`. Bands: strong 85 and up, good 70 to 84, fair 50 to 69, weak under 50.
- `--list-rules` shows all rules. `--explain <rule-id>` explains one.
- `--format json|md|sarif|github` changes the output. `--out <file>` saves it.
- `--reader-view` shows what a machine reader sees. `--save` records the result.
- Silence a suggestion with `<!-- milk-off: rule-id | reason -->` on the line before the element, or `/* milk-off: rule-id | reason */` before or inside a CSS rule. Several ids: `rule-a, rule-b`. A silence that matches nothing prints a `tool-silence-unused` note. Blocks cannot be silenced.
- A design file that is found but broken or unfinished fails the run with exit 3 and a `tool-design-broken` line. Fix the file; `--no-design` is the only way to run without it.
- `project.fixture: true` marks a demo or test site: placeholder text and 555 numbers become suggestions. Never set it on a client site. With `stage: live` it is an error.
- Exit codes: 0 no block, 1 block found, 2 hook block, 3 design data broken or unfinished, 64 usage error, 70 runtime error.

## Optional Claude Code hook
Merge this into your Claude Code settings file, `C:\Users\<you>\.claude\settings.json`. If the file already has a `hooks` section, add the entry to it instead of replacing it.
```
{ "hooks": { "PostToolUse": [ { "matcher": "Write|Edit|MultiEdit",
  "hooks": [ { "type": "command",
  "command": "node C:/Users/<you>/.claude/skills/milkdesign/scripts/milkcheck/3A_milkcheck.mjs --hook" } ] } ] } }
```
- Use the full path. It only checks `.html`, `.htm` and `.css`, and only reports blocks.
- It runs only when `.milkdesign/0B_milkdesign.json` is above the edited file. Outside a project it does nothing. When the design data sets `project.publishDir`, files outside that folder are skipped.
- A broken design file prints one line and exits 2.
- At first run the agent asks the owner's real desktop size (not a guess) for the screenshot sizes.

## Project files
Every project gets a `.milkdesign/` folder at its root:
- `0A_MILKDESIGN.md` for people. `0B_milkdesign.json` for machines.
- `0C_storyboard.md`, `0D_handoff.md`, `0E_client-summary.md`.
- If the project root is also the publish folder, the folder is added to the ignore setting and you are told.
- Facts in the data file must be safe to publish. Write `address: not public` where needed.

## Run the tests
```
node --test "tests/*.test.mjs"
```
Tests never touch your real home folder.

## Privacy
- No script uses the network. No telemetry. No account.
- Your owner file and portfolio registry stay in `~/.milkdesign/`.
- Fonts and images are not shipped. Client sites self-host fonts under each font's own licence.

## Verify the install
- `node scripts/milkcheck/3A_milkcheck.mjs --list-rules` shows 90 rules.
- `node scripts/milkcheck/3A_milkcheck.mjs tests/fixtures/5R_clean-site` ends with a PASS line.

## Renaming
To rebrand the skill for your own use, preview first:
```
node scripts/4F_rename.mjs --dry-run --name "<New Name>" --verb <word>
```
Then run it again without `--dry-run`. History in `0B_CHANGELOG.md` keeps the old names.

## Licence
MIT. See `LICENSE`. Credits are in `0C_CREDITS.md`.
