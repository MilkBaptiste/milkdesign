# Modern CSS: what is safe to use, and how to guard the rest

Load when: you are about to use a newer CSS feature, or `css-unguarded-feature` fired, or the owner sets a support policy.

Contents
- Support policy
- Feature table
- Guard patterns
- Notes on the trickier rows
- Pattern snippets
- Guard test
- Layer order
- Keeping the table honest

## Support policy

The setting is `support.baseline` in the design data. It decides which features you may use with no guard.

- **Widely (default).** Use a feature bare only when its status is widely available. Anything newly available or limited needs a guard or a fallback. Why: visitors on older phones and older office computers are the real audience of a local business site. (review)
- **Newly.** Features that are newly available are fine bare. Limited ones still need a guard. Use this when the client's analytics show a current browser crowd. (review)
- **Custom.** Only the ids in `support.allow` are used bare. Everything else is guarded. (review)
- **Look before you write.** Check the row in the table below, or the status in `3M_baseline.json`, before you use a feature. Never go from memory. Why: statuses move every month, and `3M` carries the date it was checked. (review)
- **Stale data.** When the `checked` date in `3M` is older than 180 days, the checker says so as a tool note. Refresh the table before trusting it. (review)

## Feature table

Status as checked on 2026-11-29 against public Baseline data. "Widely" means available in all major browsers for about 30 months. "Newly" means available in all of them, but not yet that long. "Limited" means at least one major browser lacks it.

| Feature | Status | Use it for | Fallback in one line |
|---|---|---|---|
| Container size queries | widely | A card or panel that adapts to its own box. | Single column first, then widen with a media query. |
| `:has()` | widely | Style a parent from its child, such as a field with an error. | Add a class from the markup or a tiny script. |
| Subgrid | widely | Align inner rows of cards across a row. | A plain grid with fixed row heights. |
| Nesting | widely | Group a component's rules in one block. | Write the flat selector. A sheet that fails to nest is lost whole, so keep the nesting shallow. |
| `text-wrap: balance` | widely | Headings that break evenly. | None needed. Lines break the old way. |
| `text-wrap: pretty` | limited | Fewer one-word last lines in body text. | None needed. Harmless when unsupported. |
| `oklch()` and `color-mix()` | widely | Palettes by lightness, tints from tokens. | Declare a hex value first, then the oklch value on the next line. |
| `light-dark()` | widely | One declaration for both color schemes. | Set the light value, then override in a `prefers-color-scheme: dark` block. |
| `svh` and `dvh` units | widely | Full-screen scenes on phones with moving toolbars. | `height: 100vh;` then `height: 100svh;` on the next line. |
| `:user-invalid` | widely | Show an error only after the visitor has touched the field. | Validate on blur in a small script and set `aria-invalid`. |
| `field-sizing: content` | newly (date to verify) | Text areas that grow with their text. | A fixed-height text area with scroll. Harmless. |
| Same-document view transitions | newly | A short change between two states of one page. | Skip the transition and change the state at once. |
| Scroll-driven animations | newly (date to verify) | The one featured signature motion, nothing else. | Show the final state, no motion. Content stays visible at rest. |
| Popover | newly | Menus and small overlays. | A `details` element, or a dialog opened by a script. |
| `@starting-style` | newly | Fade or slide for something that appears. | It appears with no entrance. Harmless. |
| `font-size-adjust` | newly | Keep a fallback font the same apparent size as the web font. | `size-adjust` in the `@font-face` fallback. |
| `scrollbar-color` | newly | Match scrollbars to the palette. | Default scrollbars. Harmless. |
| `interpolate-size` | limited | Animate to `height: auto`. | Animate `grid-template-rows` between `0fr` and `1fr`. |

Rows marked harmless need no guard: `text-wrap: pretty`, `field-sizing`, `interpolate-size`, `@starting-style`, `scrollbar-color`, `font-size-adjust` and balance. In `3M` they carry `needsGuard: false`.

## Guard patterns

- **Fallback declaration first.** Put the safe value on one line and the newer value on the next, in the same rule: `height: 100vh;` then `height: 100svh;`. Browsers that do not know the second line keep the first. Why: no wrapper is needed, and the pair is easy to read in review. [check: css-unguarded-feature]
- **Wrap the feature in `@supports`.** Use it when the feature changes whole rules, such as container queries, `:has()` or subgrid. Write the test with the property: `@supports (container-type: inline-size) { ... }`. The unsupported layout must already work on its own. (review)
- **Range check for scroll timelines.** Test the timeline property, not just `animation`: `@supports (animation-timeline: scroll())`. Put the animated state inside the block so nothing is hidden when it is missing. (review)
- **Decorative features need no fallback.** If the page looks right and works the same without the feature, leave it bare. Balance, pretty, scrollbar color and starting style are in this group. (review)
- **Functional features always get one.** If a visitor cannot do something without it (a menu, a form hint, a full-height scene), write the fallback first. A popover menu needs a `details` fallback. An error hint needs the `aria-invalid` bridge. (review)
- **Script checks mirror CSS checks.** Before calling `startViewTransition`, test that it exists. Before using a popover method, test the method. Keep scripts small and deferred. (review)
- **One guard per feature, near its use.** Do not collect all guards at the top of the sheet. Why: a guard far from its feature gets deleted by accident. (review)

## Notes on the trickier rows

- **Container queries.** Set `container-type: inline-size` on the wrapper, then `@container (min-width: 30rem)` on the children. Why: a card in a sidebar and the same card in the main column can lay out differently with no page-wide breakpoint. (review)
- **`:has()`.** Keep the selector short and put it on a small subtree. `label:has(input:user-invalid)` is fine. `body:has(...)` that restyles the page is slow and hard to read. (review)
- **Nesting.** Nest at most 2 levels. Always write `&` before a tag name inside a block. Why: a long nest hides specificity. (review)
- **Color.** Write palette tokens in oklch and tints with `color-mix(in oklab, ...)`. The hex fallback goes on the line before. (review)
- **`light-dark()`.** Only works when `color-scheme: light dark` is set on the root. Without it the first value always wins. (review)
- **Viewport units.** Use `svh` for a scene that must fit before the toolbar hides, and `dvh` only when it should follow the toolbar. Never use `100vw` for widths, since it ignores the scrollbar. (review)
- **View transitions.** Same-document only. Wrap the state change in a function, call it directly when `startViewTransition` is missing, and keep it under 400ms. (review)
- **Scroll-driven motion.** The signature may use it once. Nothing else on the page may depend on scroll position to become visible. (review)
- **Popover.** The browser handles the top layer, light dismiss and Escape. Still label the trigger and keep focus visible. (review)
- **`@starting-style`.** Pair it with `transition-behavior: allow-discrete` when the element goes from `display: none` to shown. (review)

## Pattern snippets

```css
.scene { min-height: 100vh; min-height: 100svh; }
.paper { background: #f6f3ec; background: oklch(0.96 0.012 85); }
@supports (container-type: inline-size) {
  .cards { container-type: inline-size; }
}
@supports (animation-timeline: scroll()) {
  .signature { animation: reveal linear both; animation-timeline: view(); }
}
```

## Guard test

Before you hand over a sheet, read it once and answer:

- Does every row used here that is not widely available sit inside a guard or after a fallback line?
- Does the page work if every decorative feature is removed?
- Does the page work when `@supports` blocks are ignored?

## Layer order

The first line of the stylesheet, in `templates/2E_base.css`, is the layer order. Keep it unchanged in every project.

`@layer reset, tokens, base, components, signature, utilities;`

- Later layers win over earlier ones, whatever the selector weight.
- The signature goes in its own layer, so it can be lifted out or turned off in one move.
- Unlayered rules beat every layer. Do not write unlayered rules except to deliberately override.

## Keeping the table honest

- Each row here has an entry in `3M_baseline.json` with the same id order. Add or drop both together.
- A feature you cannot confirm is marked `"verified": false` with a `verifyNote` in `3M`. The checker treats it as needing a guard and prints a `tool-unverified-baseline` note when the sheet uses it. The two rows marked "date to verify" above are in that state.
- Do not add Chrome-first features, even if they look useful. Wait for a second engine.
- Any feature not in this table is guarded as if limited.
