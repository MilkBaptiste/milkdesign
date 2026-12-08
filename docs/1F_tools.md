# 1F Tools

Everything below is in this repo and runs with plain Node 22, no packages, no network.

| Tool | File | What it does |
|---|---|---|
| milkcheck | `skill/scripts/milkcheck/3A_milkcheck.mjs` | The checker. 90 rules, 18 blocks. See [1C](1C_checker.md). |
| Signature and portfolio registry | `skill/scripts/4A_signature.mjs` | Keeps your sites from drifting toward each other. `gaps` prints skeleton choices and hero types to avoid. |
| Skeleton axes | `skill/scripts/4B_axes.json` | The 12 axes (paper, display face, body face, accent and more) a site's skeleton is chosen from. |
| Extract | `skill/scripts/4C_extract.mjs` | Reads an existing site: design tokens, a ledger of links, forms and URLs a redesign must not lose, and a before and after comparison. |
| Reader files | `skill/scripts/4D_reader-files.mjs` | Generates `llms.txt`, JSON-LD and the facts block from one data file, so they cannot disagree. |
| Measure | `skill/scripts/4E_measure.js` | A snippet to measure a built page in a browser. |
| Rename | `skill/scripts/4F_rename.mjs` | Rebrands the whole skill (name and verb), with a dry run first. |
| Rules doc generator | `scripts/3B_gen-rules-doc.mjs` | Rebuilds [1C](1C_checker.md) from the live rule list and real checker runs. |
| Safety scan | `scripts/3C_scrub.mjs` | Scans this repo for private paths, emails, phone numbers and secret-shaped strings before anything is published. |

## Templates
Ten templates in `skill/templates/`: design data and human design file, storyboard, handoff, a starting stylesheet (`2E_base.css`), `llms.txt`, reviewer brief, privacy outline, client summary and owner settings.

## Tests
266 tests in `skill/tests/`, including 40 page fixtures. Run them with:
```
cd skill
node --test "tests/*.test.mjs"
```
