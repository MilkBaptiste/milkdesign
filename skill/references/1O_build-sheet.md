# Build sheet: the numbers to have open while you write

Load when: every build step. This is a lookup page, not a lesson. Each section names the deep reference that holds the reasons.

Contents
- Tokens and layers
- Type
- Spacing and layout
- Color and contrast
- Focus and targets
- Motion
- Images
- Forms
- Facts and the summary link
- Guard pattern
- Compositions, heroes and the job score
- The 18 blocks

## Tokens and layers

First line of the stylesheet, as in `templates/2E_base.css`:

`@layer reset, tokens, base, components, signature, utilities;`

| Group | Token names |
|---|---|
| Color | `--paper`, `--ink`, `--muted`, `--line`, `--accent`, `--accent-ink`, `--focus` |
| Type | `--font-body`, `--font-display`, `--step--1` to `--step-5` |
| Space | `--space-1` (4px) to `--space-10` (128px) |
| Radius and layout | `--radius-s`, `--radius-m`, `--radius-l`, `--measure`, `--container`, `--gutter`, `--header-h` |
| Motion | `--t-feedback`, `--t-ui`, `--t-overlay`, `--t-feature`, `--ease-out`, `--ease-in-out`, `--ease-linear` |

- The signature layer holds the signature and nothing else. Components use tokens; raw hex lives only in the tokens layer. Tokens go back to the design data after scene 1.
- Tokens start from the chosen axes, not from `2E_base.css`: paper and accent from their axes and the brand, `--font-display` and `--font-body` from the display and body axes, `--container` from the width axis (1Q). Every 2E value is a stand-in and is replaced before scene 1 is shown.
- When you rewrite the CSS, keep 2E's `.sr-only`, skip-link, focus-ring, reduced-motion and forced-colors layer. Drop only the stand-in values. Why: those blocks are checked and easy to lose in a rewrite.

## Type

| Item | Number |
|---|---|
| Body size | 16px minimum; 17 to 18px for reading pages |
| Line height | Body 1.5 to 1.7; display 1.05 to 1.2 |
| Measure | 60 to 72ch target; 45ch minimum; 80ch maximum |
| Headlines | 10 words and 60 characters or fewer; h1 about 20ch, h2 about 30ch |
| Scale ratio | 1.2 to 1.333; heading steps at least 1.25x apart |
| Families | 2 at most; weights 3 at most, far apart |
| Tracking | Display -0.01 to -0.03em (never tighter than -0.04em); small text 0 to +0.02em |
| Uppercase labels | 3 words or fewer, +0.04 to +0.1em, no run over 40 characters |
| Wrapping | `text-wrap: balance` on headings; `pretty` on body |
| Numerals | `tabular-nums` for prices, hours and phones |

Curly quotes, true ellipsis, non-breaking space between a number and its unit. See 1C_typography.md.

## Spacing and layout

| Item | Number |
|---|---|
| Spacing scale (px) | 4, 8, 12, 16, 24, 32, 48, 64, 96, 128 |
| Section padding | 72 to 160px desktop; 48 to 96px phone |
| Container and gutters | `--container` from the width axis (1Q); `clamp(16px, 4vw, 64px)` |
| Radii and widths | Inner radius is outer minus padding, boxes nest 2 deep at most; test at 320, 390, 768, 1024, 1280, 1440, 1920 |
| Overflow and height | `overflow-x: clip` on body, never `100vw`; `height: 100vh;` then `height: 100svh;` |
| Sticky header | `scroll-padding-top` set on `html` |
| Hero | Headline, one sentence and the job action visible at 1280x720 and 390x664; the signature element carries `data-signature` |
| Anchor per scene | One picture, diagram or map at least 300px high; or three or four items shown together; or a list or table with three rows or more; or a statement set at section size |

Headings sit closer to what follows, about 2 to 1. See 1E_layout.md.

## Color and contrast

| Item | Number |
|---|---|
| Paper, light | L 0.95 to 0.99, chroma 0.02 or less |
| Paper, dark | L 0.14 to 0.20 |
| Ink | L 0.25 or less on light; 0.90 to 0.96 on dark |
| Neutrals and accent | 5 to 7 neutrals tinted to the accent hue (chroma 0.005 to 0.02); one accent, chroma 0.10 to 0.20, with a paired accent-ink |
| Contrast | Body 4.5:1; large text 3:1 (24px, or 18.66px bold); UI parts and focus 3:1; long reading 7:1 recommended |

Never color alone. No pure `#000` or `#fff` outside tokens. Gradients 3 stops at most. See 1D_color.md.

## Focus and targets

- Focus ring: 2px solid `var(--focus)`, offset 2px, 3:1 against the element and the page. Targets: 24px minimum for any control; buttons and the job action 44px or more on phones. See 1G_states-forms.md and 1J_accessibility.md.

## Motion

| Item | Number |
|---|---|
| Durations | Feedback 100 to 160ms; small UI 150 to 250ms; overlays 200 to 300ms; featured 400 to 800ms |
| Exits | About 70% of the entrance |
| Stagger and press | Stagger 30 to 60ms per item, 300ms total in UI, 600ms featured, first 6 only; press scale 0.97 to 0.98, never from 0 (start at 0.95) |
| Animate | `transform`, `opacity`, `clip-path`, blur up to 20px; never size, position or spacing properties |
| Hover | Inside `(hover: hover) and (pointer: fine)` |

Reduced motion is gentler, not zero. See 1F_motion.md.

## Images

- Every `img` has `width`, `height`, `alt` and `sizes` (with `srcset` for 3 widths).
- Hero: `fetchpriority="high"`, not lazy, 200KB or less; at most 2 images with high priority. Images after the first 3: `loading="lazy"`; other images 150KB or less.
- Decorative image `alt=""`; icon as inline SVG with `currentColor` and `aria-hidden="true"`. Video: `muted loop playsinline poster`, 2500KB or less, a pause control. Strip metadata from phone photos. See 1I_imagery.md and 1K_performance.md.

## Forms

- Name: `type="text"`, `autocomplete="name"`. Email: `type="email"`, `autocomplete="email"`.
- Phone: `type="tel"`, `inputmode="tel"`, `autocomplete="tel"`. Street: `autocomplete="street-address"`.
- Postal code: `autocomplete="postal-code"`, format `A1A 1A1`. Message: `textarea`.

- Visible label above each field; placeholder shows format only; inputs 16px. 5 required fields or fewer, 8 visible or fewer. Consent boxes never pre-checked.
- A page with a form links a privacy page: use the outline in `templates/2H_privacy-outline.template.md` (loaded with `ready`). Success only after a real response; a failure message includes the phone number. A lead test message sent and received by the client is recorded before ready. See 1G_states-forms.md.

## Facts and the summary link

- Facts block in the footer, repeated on the contact page: name, phone, hours, area, licence, from `scripts/4D_reader-files.mjs facts`.
- Phone as `tel:` link, matching the design data. Footer link to `/llms.txt`, labelled "Site summary" unless the owner chose another label. File 2 KB or less.
- One h1 with service and place; one description and one canonical link per page. Never `noindex` or `Disallow: /` outside staging. See 1N_two-reader.md.

## Guard pattern

- Fallback line first, newer line next: `height: 100vh; height: 100svh;`
- Whole-rule features inside `@supports (...) { }`. Scroll timelines: `@supports (animation-timeline: scroll())`.
- Decorative features need no guard; functional ones always do. See 1L_modern-css.md.

## Compositions, heroes and the job score

- Compositions: lead and list, gallery run, fact table, process line, comparison, real quote, map and towns, before-after, form panel, big line, price set, strip. Never the same twice in a row.
- Heroes (ids in 1Q): work-photo-bleed, photo-stack, type-poster, signature-object, diagram, price-lead, proof-lead, form-lead, map-lead, texture-field. Never a headline with one object beside it, never a fact table as the hero.
- Put `data-signature` on the element that carries the signature in scene 1.
- Fast lane review: one round. Skip it when the MILKCHECK line shows block 0, high 0 and same 0, and the self-scored job score is 24 of 28 or better.
- Job score, 0 to 4 each, 28 in all (table in 1M):
  - Action: findable in 3 seconds on phone and desktop.
  - Thumb: the action sits in the lower reach zone, 44px or more.
  - Facts: every fact the job needs is present and correct.
  - Proof: real, sourced proof in the first 2 scenes.
  - Friction: fewest steps and fields, honest messages.
  - Trust: real photos, licence and insurance, all true.
  - Speed: inside the byte budgets in 1K.

## The 18 blocks

Every block fails the run and cannot be silenced. Fix each one.

| Id | Fix | Deep reference |
|---|---|---|
| `copy-placeholder` | Replace it with real client text, or set project.fixture for a demo. | 1H_copy.md |
| `copy-unproven` | Add the item to the proof list with its source and permission, then tag it with data-proof. | 1H_copy.md |
| `a11y-lang` | Add a lang attribute to the html element. | 1J_accessibility.md |
| `a11y-title` | Add a short, specific title element. | 1J_accessibility.md |
| `a11y-img-alt` | Add alt text that says what the image shows, or alt="" if it is decoration. | 1I_imagery.md |
| `a11y-control-name` | Give it visible text or an aria-label. | 1J_accessibility.md |
| `a11y-field-label` | Add a visible label tied to the field with for and id. | 1G_states-forms.md |
| `a11y-focus-hidden` | Keep the outline or add a clear focus-visible style. | 1G_states-forms.md |
| `a11y-zoom-lock` | Remove user-scalable=no and any low maximum-scale. | 1J_accessibility.md |
| `a11y-contrast-text` | Darken the text or lighten the background until the ratio passes. | 1D_color.md |
| `a11y-fake-button` | Use a real button or link element. | 1J_accessibility.md |
| `reader-facts-missing` | Show every fact marked show in the design data in the visible text. | 1N_two-reader.md |
| `reader-nap-mismatch` | Make every copy match the design data. | 1N_two-reader.md |
| `reader-noindex` | Remove it before launch. | 1N_two-reader.md |
| `job-action-missing` | Add the phone link, form or link the job calls for. | 1M_page-jobs.md |
| `job-fake-send` | Point it at a real handler or relay, and test it. | 1G_states-forms.md |
| `job-consent` | Leave the box empty and state what the person agrees to. | 1G_states-forms.md |
| `tell-hero-empty-box` | Put the real photo in it, build the piece it stands for, or take the box out. A promised photo needs a captioned data-pending-photo slot. | 1I_imagery.md |
