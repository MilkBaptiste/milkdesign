# MilkDesign

**A design skill system that stops AI-built websites from looking AI-built.**
Design rules a coding agent follows, plus a checker that fails the build when a site ships generic, inaccessible, slow or untrue.

By [Malik Baptiste](https://milkbaptiste.com). MIT licensed. Plain Node 22, no packages, no network, no telemetry.

---

## The problem
Ask a model for a small-business website with no strong brief and you get the same site every time: stock gradient, default display face, a pretend physical object in the hero, "modern, clean, professional" copy, a form that goes nowhere, and a phone number that differs between the page and the metadata. It looks fine for one second, then reads as a template.

MilkDesign is the opposite of a prompt that says "make it beautiful." It is a process, a set of written rules with reasons, and a checker that proves the rules held.

## At a glance
| | |
|---|---|
| **Rules written down** | 19 reference files, each rule with its reason: [`skill/references/`](skill/references) |
| **Checker** | `milkcheck`, 90 rules in 7 categories, 18 of them hard blocks |
| **Tests** | 266, all passing, with 40 page fixtures |
| **Agent verbs** | 11 (`milk start` through `milk learn`) |
| **Scope** | Marketing sites and landing pages for small businesses. Apps, dashboards and decks are out of scope. |
| **Dependencies** | None. Node 22 or newer. |

## How it works

```mermaid
flowchart LR
    A[milk start<br/>page job, direction, facts] --> B[milk signature<br/>one ownable move]
    B --> C[milk storyboard<br/>real copy, wireframes]
    C --> S1{{Owner approves}}
    S1 --> D[milk build]
    D --> E[milk check<br/>milkcheck, 90 rules]
    E -->|blocks| D
    E --> F[milk review<br/>fresh reviewer agent]
    F --> G[milk ready<br/>handoff]
    G --> S2{{Owner commit phrase}}
```

The agent loads only the files the current verb needs, so context stays small. Nothing is built before the storyboard is approved, and nothing is committed before the owner says so. Details: [docs/1B_how-it-works.md](docs/1B_how-it-works.md).

## Design principles, short version
Full version with reasons: [docs/1A_principles.md](docs/1A_principles.md).

1. **One page, one job.** Call, quote, book, visit, buy, contact. The main action comes first and nothing competes with it.
2. **Two readers.** A person on a phone and the AI assistant reading for them. Facts live in visible text and match everywhere.
3. **Design from a visit, not a mood.** One paragraph about one real visitor decides light or dark, type size and how loud the action is.
4. **One ownable signature**, taken from the client's own evidence: a photo, sign, invoice, vehicle, tool or phrase. A zero on "ownable" is a veto.
5. **Refuse the default look.** Five known AI-default bundles are flagged, and a portfolio registry stops your sites drifting toward each other.
6. **Never invent a fact.** Missing facts become `[needs: x]`. Unsourced reviews, placeholder text and forms that go nowhere fail the run.
7. **Type, color, space and motion are tokens with limits.** Body 16px or more in `rem`. One accent with a job. Text passes 4.5 to 1. One featured motion per page, nothing over 800ms.
8. **Accessibility and speed are built in**, not audited at the end. WCAG 2.2 AA is the target.
9. **A fresh reviewer critiques the page**, read-only, with no flattery.

## The checker
`milkcheck` reads `.html`, `.htm` and `.css`, checks them against a project's design data, and prints one result line. Only a block fails a run.

Real output from this repo's own test fixtures:

```
tests/fixtures/5R_clean-site
MILKCHECK: PASS (block 0, high 0, same 0, suggestion 0, silenced 0) score 100 (strong)

tests/fixtures/5S_tell-site
MILKCHECK: FAIL (block 26, high 15, same 0, suggestion 79, silenced 0) score 0 (weak)
```

The failing fixture is a deliberately bad page, and the checker catches things like lorem ipsum left in, an empty photo box on the first screen, blocked zoom, a `noindex` tag, a click handler on a `<div>`, and a phone number in the JSON-LD that is not the one on the page.

```mermaid
flowchart TD
    P[Site folder] --> H[Parse HTML and CSS]
    D[Design data<br/>facts, job, skeleton] --> X
    H --> X[Rule engine<br/>90 rules]
    R[Portfolio registry] --> X
    X --> B{Any block?}
    B -->|yes| F[FAIL, exit 1]
    B -->|no| S[PASS, exit 0]
```

Every rule, with what it catches and why: [docs/1C_checker.md](docs/1C_checker.md).

## Before and after

**Contrast, from a real design system.** The SEB design system's grey text tokens measured about 4.4, 2.8 and 2.0 to 1 on the hovered-row surface. They were raised so every text colour reaches 4.5 to 1 on every surface, and a build script now fails if any text token drops below that. More in [docs/1E_work-in-the-wild.md](docs/1E_work-in-the-wild.md).

**A failing page and a passing page**, from the checker's test fixtures, shown above.

## Use it with an AI coding agent
```
# Claude Code: copy skill/ to ~/.claude/skills/milkdesign/
milk start
milk storyboard
milk build
milk check
```
Full guide, including a hook that runs the checker after every edit: [docs/1D_use-with-an-agent.md](docs/1D_use-with-an-agent.md).

Run the checker directly:
```
node skill/scripts/milkcheck/3A_milkcheck.mjs <site-folder>
```
Run the tests:
```
cd skill && node --test "tests/*.test.mjs"
```

## Repo map
| Path | What is in it |
|---|---|
| `skill/` | The installable skill: `SKILL.md`, 19 references, 10 templates, checker, tools and tests |
| `docs/1A_principles.md` | The design principles, with reasons |
| `docs/1B_how-it-works.md` | Workflow, verbs, lanes |
| `docs/1C_checker.md` | Every checker rule (generated from the rule file) |
| `docs/1D_use-with-an-agent.md` | Install and use |
| `docs/1E_work-in-the-wild.md` | Public sites and design systems built with these ideas |
| `docs/1F_tools.md` | Every tool in the repo |
| `docs/1G_growth.md` | How this repo keeps growing |
| `2A_learnings-inbox.md` | Where new lessons land first |
| `scripts/` | Rules-doc generator and the privacy and secret scan |
| `CREDITS.md` | Ideas studied, standards referenced |

## Work built with it
Live sites and design systems by the same author are listed in [docs/1E_work-in-the-wild.md](docs/1E_work-in-the-wild.md): milkbaptiste.com, secureenvironmentbasics.com and strictlyeuro.ca.

## Credits and licence
MilkDesign is original work, written from idea notes in new words. It studied the public ideas of several open-source design-skill projects and copied nothing from them. Names, licences and standards are in [CREDITS.md](CREDITS.md). MilkDesign itself is MIT licensed, see [LICENSE](LICENSE).
