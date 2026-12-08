# 1D Color: layers, strategies, contrast and dark mode

Load when: setting tokens, picking an accent, fixing contrast or building a dark page.

## Contents

1. [Layers](#layers)
2. [Strategies](#strategies)
3. [Contrast](#contrast)
4. [Defaults to avoid](#defaults-to-avoid)
5. [Dark mode](#dark-mode)
6. [Forced colors](#forced-colors)
7. [Measuring brand colors](#measuring-brand-colors)
8. [Pairs to measure](#pairs-to-measure)
9. [Token shape](#token-shape)

Color is where small business sites quietly go wrong: a brand orange sampled by eye, three grays that do not match, a button that fails contrast in sunlight. Build the system in OKLCH, name every layer, and let the strategy decide how much accent is allowed.

## Layers

Build every palette from four layers, defined once as tokens and used everywhere. Write new palettes in OKLCH (`oklch(L C H)`), where L is lightness from 0 to 1, C is chroma and H is hue in degrees.

| Layer | Light page | Dark page |
|---|---|---|
| Paper | L 0.95 to 0.99, chroma 0.02 or less | L 0.14 to 0.20 |
| Ink | L 0.25 or less | L 0.90 to 0.96 |
| Neutrals | 5 to 7 steps, tinted to the accent hue, chroma 0.005 to 0.02 | same, mirrored |
| Accent | 1 hue, chroma 0.10 to 0.20, with a paired accent-ink | L +0.05 to 0.10, chroma -0.02 |

- **Define every color as a token before using it.** Raw hex or rgb in a component is a bug. Why: a design with one-off colors has no system, and the next edit drifts. Colors outside the palette are flagged. [check: css-off-token]
- **Tint the neutrals to the accent hue.** Pure gray beside a colored accent looks dead. Use chroma 0.005 to 0.02 and the accent's hue angle. Why: tinted neutrals make the palette feel like one family. (review)
- **One accent, one accent-ink.** Accent-ink is the text color that sits on the accent, chosen to pass 4.5 to 1. Why: a button with brand color and white text often fails and nobody notices until a phone is in sun. (review)
- **Focus color shares the accent hue.** Make it visible against paper and against the accent. Why: the focus ring is part of the palette, not a browser leftover. (review)
- **Check chroma, not just lightness.** At C above 0.20 most monitors clip. Why: a color that clips on a phone is not the color you picked. (review)

## Strategies

Pick one, record it in the design file. Each is a different budget for color.

| Strategy | Rule | Fits |
|---|---|---|
| Quiet | The accent appears on the job action plus 2 other uses per screen at most | Facts-heavy trades, calm brands |
| Led | One hue dominates, covering between a third and two thirds of the surface | Brand already owns a hue |
| Cast | No more than 4 colors in total, each given a job (paper, ink, action, signal) | Signage-like, bold, plain |
| Soaked | The surface is the color: paper itself is the brand hue, everything else is ink | One-sentence brands, event sites |

- **Name the job of every color.** In cast, write the 4 jobs in the design file. In quiet, name the 3 permitted accent uses per screen. Why: a color without a job is decoration. (review)
- **Count the accent per screen.** Take a phone screenshot and count where the accent appears. Quiet allows the job action plus 2 more. Why: a drifting accent loses the action. (review)
- **Do not mix strategies on one page.** A quiet scene followed by a soaked one reads as two sites. A single soaked scene as the featured moment is allowed. Why: strategy is voice. (review)

## Contrast

| Thing | Minimum ratio |
|---|---|
| Body text | 4.5 to 1 |
| Large text: 24px, or 18.66px bold | 3 to 1 |
| UI parts, form borders, icons that carry meaning, focus indicators | 3 to 1 |
| Long reading (recommended, judged in review) | 7 to 1 |

- **Text passes 4.5 to 1 on its real background.** Measure declared pairs, including text over tints and `color-mix` results. Why: low contrast text is the commonest legal and usability failure. [check: a11y-contrast-text]
- **Controls and focus rings pass 3 to 1 against what is behind them.** That includes the input border on white and the ring on both paper and accent. Why: a form border that disappears in sun costs leads. [check: a11y-contrast-ui]
- **Aim for 7 to 1 on long reading.** Not a block. Judge by eye on a phone outdoors if you can. Why: contrast that barely passes is tiring over 600 words. (review)
- **Never color alone.** Error, success, required and selected states carry text, an icon or a shape too. Why: color-blind visitors, and everyone in glare. (review)
- **Check every state.** Hover, focus, disabled, visited link, selected, and text over photos. Why: pairs are only tested where you looked. (review)

## Defaults to avoid

Unless the client's brand locks them in tokens, these are the stock choices a model reaches for.

| Default | Why it reads as a template |
|---|---|
| Framework default violet and indigo | Same accent hex on thousands of sites |
| Violet-to-blue, cyan or pink gradients | The 2020s generator gradient |
| Gradient text | Decoration that hurts contrast |
| Colored glows behind cards or buttons | Stock depth effect |
| Pure `#000` and `#fff` | Harsh; use tinted ink and paper tokens |

There is no ban on a hue. A deep violet chosen from the client's own sign is fine. The tell is the framework default, not the color.

- **Pick the accent from client evidence.** A van door, a brand pack, a sign. Record the source in the token. Why: evidence beats a palette generator. Framework default accents and violet to blue gradients are flagged. [check: tell-default-palette]
- **No gradient fills on text.** Use a solid ink color and let size and weight carry emphasis. Why: gradient text fails contrast at its pale end and signals a template. [check: tell-gradient-text]
- **No colored glow.** Use a plain shadow, a border or nothing. Move emphasis to type and space. Why: glows blur text and add a render cost. [check: tell-glow]
- **Avoid pure `#000` and `#fff` outside tokens.** Use paper and ink tokens. Why: pure values glare and look unconsidered next to tinted neutrals. (review)
- **Gradients: 3 stops at most, interpolated in oklab.** `linear-gradient(in oklab, ...)`. Why: more stops muddy, and sRGB interpolation grays the middle. (review)
- **Tints through `color-mix`.** `color-mix(in oklab, var(--accent) 12%, var(--paper))` for hover and surfaces. Why: tints stay tied to the token. (review)

## Dark mode

Dark is chosen by the visitor scene (1A), then derived. Never invert.

- **Derive dark from the light tokens.** Each elevation level adds +0.03 L to the paper. Accent goes up +0.05 to 0.10 in L and down 0.02 in chroma. Why: pure inversion makes a vibrating accent and a dead background. (review)
- **Shadows become lighter surfaces.** A dark page shows depth by raising lightness, not by darker shadow. Why: shadows vanish on dark. (review)
- **Declare `color-scheme`.** Set `color-scheme: light dark` (or `dark` for a dark-only page) on the root and add the matching `<meta name="color-scheme">`. Why: form controls, scrollbars and default text follow it. A dark page without the declaration keeps light controls. [check: css-scheme]
- **Guard `light-dark()`.** Use it behind `@supports (color: light-dark(white, black))` with custom property fallbacks first. Why: older browsers drop the whole declaration. (review)
- **Test both modes at phone size.** Look at images, borders and the accent in each. Why: dark mode bugs hide in photos with white backgrounds. (review)
- **Dark photos need care.** Add a subtle 1px inner border or a dimmed filter at 0.9 brightness to white-background product shots. Why: a white box on a dark page is a spotlight. (review)

## Forced colors

Windows high contrast mode replaces your palette. Make it survive.

- **Use real borders on controls and cards.** Do not rely on a background or a shadow to show a box. Why: forced colors strips backgrounds and shadows, borders remain. (review)
- **Keep a `@media (forced-colors: active)` pass.** Restore focus rings with `outline: 2px solid CanvasText` and keep icons as `currentColor` or SVG with `fill: currentColor`. Why: invisible controls mean no leads. (review)
- **Do not set `forced-color-adjust: none` on a whole page.** Why: it hands back the problem you were meant to solve. (review)

## Measuring brand colors

- **Never recall a brand color from memory.** Run `4C tokens <siteDir>` on the client's current site, or sample a logo file, and read the real values. Why: a recalled orange is almost orange and the client notices. (review)
- **Compare in OKLCH.** Colors under deltaE 2 apart count as the same color; merge them. Why: it is the difference a human cannot see. (review)
- **If the logo fails contrast as text, make a text variant.** Darken the same hue until it hits 4.5 to 1. Why: brand orange on white is often 2.5 to 1. (review)
- **Keep the original as a swatch.** Record the logo color as `brand` and the text-safe color as `accent`. Why: both are true and the handoff needs both. (review)

## Pairs to measure

Before the first screenshot, list the pairs the page actually uses and measure each once. Seven pairs cover most small business sites.

| Pair | Needs |
|---|---|
| Ink on paper | 4.5 to 1 (aim 7 to 1 on reading pages) |
| Muted text on paper | 4.5 to 1 |
| Accent-ink on accent | 4.5 to 1 |
| Accent as text or icon on paper | 4.5 to 1 as text, 3 to 1 as graphic |
| Input border on paper | 3 to 1 |
| Focus ring on paper and on accent | 3 to 1 on both |
| Text on photo overlay | 4.5 to 1 at the lightest part of the photo |

- **Put the muted text token through the same test.** A gray at L 0.60 on white is about 3.5 to 1. Why: muted text is where contrast quietly fails. (review)
- **Text on photos needs a scrim you can measure.** Use a solid overlay at 0.55 opacity or more, or set text on a solid panel. Why: a photo has a bright patch somewhere, and the checker cannot see it. (review)

## Token shape

```
:root {
  --paper: oklch(0.97 0.012 85);
  --ink: oklch(0.22 0.02 85);
  --accent: oklch(0.55 0.15 35);
  --accent-ink: oklch(0.98 0.01 35);
  --n-1: oklch(0.93 0.008 85);
  --n-3: oklch(0.75 0.010 85);
  --n-5: oklch(0.45 0.012 85);
  --focus: oklch(0.50 0.16 35);
}
```

The values above show structure only. Compute real ones from the client's evidence and check each pair with the checker before showing the owner.
