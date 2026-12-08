# 1E Work in the wild

Real sites and design systems built by Malik Baptiste. Only public sites are named. Each entry says what exists, not more.

## milkbaptiste.com
Malik's own site, live. It is an open gallery of his work, with AI integration for small and medium businesses as the lead message. Its written design direction sets the rules the build follows: keep claims tied to real work and invent no clients, certifications or figures; keep animation contained, pause hidden work, respect reduced motion and offer an ambient-motion toggle; use real project images, and label illustrative covers as illustrative. The source is an Astro project with a Playwright test folder.

## secureenvironmentbasics.com (SEB)
Live site for an AI and LLM security testing business. Its design system is written down as a locked standard, and it is a good example of a system with few, strict rules:

- **One accent hue only.** The accent is `#d97757`. Severity levels are shown by shade and weight from orange to black, never by adding red, green or other hues.
- **Hard corners and 2px borders** as the structural device. No `border-radius` on cards, buttons or nav.
- **No glass or blur.** The earlier `backdrop-filter` look was retired.
- **Real interactivity over decoration.** Demos on the page are working demos, with honest "illustrative" disclosures inside the UI.
- **Every surface shares the language.** The same hard-corner, monospace-label treatment was applied to the landing page, the PDF report and the outreach email template. The email stays on a light background on purpose, because dark HTML email renders inconsistently across clients, and that exception is recorded with its reason.
- **A recorded rejection.** A redesigned logo direction was tried and reverted the same day, and the system records "do not re-attempt" so no one repeats it.

### Real before and after: text contrast
The system's grey text tokens were raised so every text colour reaches 4.5 to 1 on every surface. Before, three greys measured about 4.4, 2.8 and 2.0 to 1 on the hovered-row surface, and the button hover colour was 4.4 to 1. A build script fails the build if any text token drops below 4.5 to 1. This is the same bar milkcheck enforces with `a11y-contrast-text`.

## strictlyeuro.ca (Strictly Euro)
Live website for a classic European car specialist in Kelowna, BC. Built by the same author.

## What is not here
Client work that is not public is not described in this repo.
