# 1F Motion: purpose, timing and restraint

Load when: adding any movement, hover state, transition, loop or scroll effect, or fixing motion that feels slow, cheap or sickening.

## Contents

1. [Purpose and frequency](#purpose-and-frequency)
2. [Durations](#durations)
3. [Stagger](#stagger)
4. [Easing](#easing)
5. [Hover and press](#hover-and-press)
6. [Reduced motion](#reduced-motion)
7. [Scroll](#scroll)
8. [Transitions](#transitions)
9. [Common patterns](#common-patterns)
10. [Motion budget](#motion-budget)

Zero motion is a valid answer. A small business page that loads fast and responds to taps already feels alive. Add movement only where it does a job, then make it quick.

## Purpose and frequency

Every movement must pass the purpose test: it is one of feedback (the page heard you), continuity (where did that go), state change (this opened, closed or updated) or the one featured motion the page is allowed. If it is none of those, delete it.

Then apply the frequency gate. How often a visitor meets a motion decides how much of it they can bear.

| How often | Motion allowed |
|---|---|
| Constantly (nav, tabs, every link) | None |
| Often (menu open, accordion) | Near-instant, 100 to 160ms |
| Occasionally (modal, gallery) | Standard, 200 to 300ms |
| First time only (hero entrance, intro) | May delight, 400 to 800ms |

- **Keyboard actions never animate.** Focus moves, tabbing and shortcut results appear at once. Why: a delay on a key press feels like lag. (review)
- **One featured motion per page at most.** Plus feedback. No scroll reveals by default. Why: motion competes with the signature and with the job action. (review)
- **No pulsing status dots.** A dot that pulses claims something is live. Remove it, or show a real fact such as open hours as text. Why: a fake heartbeat is a trust cost and a stock decoration. [check: tell-pulse-dot]
- **Do not animate to hide loading.** If something takes 300ms or more, show a real state. Why: spinners without information are noise. (review)
- **Decorative loops are cut first in a performance pinch.** Why: they cost battery and add nothing. (review)

## Durations

| Kind | Range |
|---|---|
| Feedback (press, toggle, checkbox) | 100 to 160ms |
| Small UI (hover, tooltip-like reveals, menus) | 150 to 250ms |
| Overlays and panels | 200 to 300ms |
| Featured motion | 400 to 800ms |
| Exits | About 70% of the matching entrance |

- **One ladder, used everywhere.** Put the four values in tokens: `--t-feedback: 140ms`, `--t-ui: 200ms`, `--t-overlay: 260ms`, `--t-feature: 600ms`. Why: consistent timing is what makes motion feel designed. (review)
- **Exits are faster than entrances.** An entrance of 300ms leaves in about 210ms. Why: a visitor who closes something wants it gone. (review)
- **Nothing over 800ms.** Why: past that it reads as waiting. (review)

## Stagger

- **30 to 60ms per item.** Total 300ms in UI, 600ms for a featured sequence. Why: longer staggers make the last item feel late. (review)
- **Stagger only the first 6 items.** Everything after enters with item 6. Why: a long list staggered item by item takes seconds. (review)
- **Stagger by index in CSS.** `animation-delay: calc(var(--i) * 40ms)`. Why: no script needed. (review)

## Easing

Three tokens, no more.

| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Entrances, hover, most UI |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Movement across the screen, layout changes |
| `--ease-linear` | `linear` | Scrub, progress, scroll-linked values |

- **Use ease-out for almost everything.** Fast start, soft landing. Why: it feels responsive because the first frames move most. (review)
- **No overshoot or bounce on UI state.** A button that wobbles on press looks unserious on a business page. Why: bounce is a toy, not a tool. (review)
- **Never `ease-in` for entrances.** Why: it starts slow and feels delayed. (review)

## Hover and press

- **Hover effects live inside `@media (hover: hover) and (pointer: fine)`.** Why: phones show a stuck hover after a tap. (review)
- **Press scale is 0.97 to 0.98.** On `:active`, 100 to 140ms. Why: it confirms the tap without moving layout. (review)
- **Never scale from 0.** Start at 0.95 with opacity 0, never 0 scale. Why: a thing that grows from a point looks like a glitch. (review)
- **Hover changes one thing.** Color, underline or lift of 2px, not all of them. Why: stacked changes feel jittery. (review)
- **Cursor and focus match.** Anything that reacts to hover also reacts to `:focus-visible`. Why: keyboard visitors get the same feedback. (review)

## Reduced motion

Honour the `prefers-reduced-motion` setting. The aim is gentler, not zero: keep short opacity and color changes, drop travel, scale and parallax.

- **Every page with movement has a reduced-motion query.** A block of `@media (prefers-reduced-motion: reduce)` that removes transforms, loops and scroll effects. Why: some visitors get dizzy or ill from motion, and they tell their device so. [check: a11y-motion-pref]
- **5-second rule.** Anything that moves for longer than 5 seconds next to content needs a pause or stop control, or must stop by itself. That includes autoplay video (muted by default, with controls), carousels and background loops. Why: constant motion pulls attention from reading. [check: a11y-moving-content]
- **Keep short fades under reduced motion.** Opacity changes of 100 to 200ms stay; slides, zooms and parallax go. Why: users still need to see that something changed. (review)
- **Reduced motion shows the still twin.** The featured motion falls back to its still state at rest, not a broken one. Why: the layout must work without it. (review)
- **Do not use `animation: none !important` as a blanket.** Why: it can strip focus and state feedback too. (review)

## Scroll

- **No scroll-jacking.** Never hijack wheel or touch scrolling, snap whole pages or change scroll speed. Why: visitors expect a scroll to behave. (review)
- **No parallax on text.** Why: moving text is unreadable and triggers motion sickness. (review)
- **Scroll-driven effects only as the signature.** On a finished static layout, behind `@supports (animation-timeline: scroll())`, with the content fully visible at rest and with JavaScript off. Why: effects that hide content until a scroll fires fail every user whose script or timeline does not. (review)
- **Do not reveal content on scroll by default.** Content must be in place when the page loads. Why: reveals cost layout work and hide text from fast scrollers. (review)
- **Sticky headers do not shrink or animate on scroll.** Why: the shift is layout churn. (review)

## Transitions

- **Animate transform, opacity, `clip-path` and small filters.** Blur 20px or less. Why: these run on the compositor and stay smooth on a mid-range phone. (review)
- **Do not animate size, position or spacing (margin, padding, width, height, top, left).** Move `transform` or `opacity` instead. Why: those properties force layout every frame. [check: perf-layout-anim]
- **Exempt: accordions that animate `grid-template-rows` between `0fr` and `1fr`, and `interpolate-size: allow-keywords` behind `@supports`.** Why: they are the safe height animations. (review)
- **Never `transition: all`.** List the properties: `transition: opacity var(--t-ui) var(--ease-out), transform var(--t-ui) var(--ease-out)`. Why: `all` animates things you did not mean to animate, including layout. [check: perf-transition-all]
- **Same-document view transitions are guarded.** Wrap in `@supports (view-transition-name: x)` and give a plain cut as fallback. Why: older browsers should simply swap. (review)
- **Top-layer elements use `@starting-style` with `transition-behavior: allow-discrete`.** For dialog and popover entrance. Why: it animates display changes without script. (review)
- **Set `will-change` only on the one thing about to move, and remove it after.** Why: permanent hints waste memory. (review)

## Common patterns

Starting values for the interactions small business sites actually have.

| Interaction | Motion | Timing |
|---|---|---|
| Button press | Scale to 0.98, color step | 120ms, ease-out |
| Link hover | Underline offset or color change | 150ms, ease-out |
| Mobile menu | Slide 12px plus fade, panel from the edge | 240ms in, 170ms out |
| Accordion or FAQ | `grid-template-rows` animated from 0fr up to 1fr, chevron turns 90 degrees | 220ms, ease-in-out |
| Modal or gallery | Fade plus scale from 0.95 | 260ms in, 180ms out |
| Form error | Border color change, message fades in | 140ms |
| Image on load | Fade 0 to 1 once, only for images below the fold | 300ms |
| Hero entrance (the featured motion) | One headline line rises 16px and fades | 600ms, ease-out |

- **Do not fade the hero image in.** The largest image should paint at once. Why: a fade delays the largest contentful paint the visitor is waiting for. (review)
- **Menu and accordion contents stay in the DOM.** Animate visibility, do not remove the nodes. Why: search and assistive tech read the content. (review)
- **Check on a mid-range phone.** If a motion drops frames there, shorten it or remove it. Why: your laptop lies. (review)

## Motion budget

| Item | Limit |
|---|---|
| Featured motions per page | 1 |
| Looping animations | 0, or 1 as the signature with a still twin |
| Distinct durations | 4 |
| Distinct easings | 3 |
| Scroll effects | 0 by default |
| JavaScript for motion | 0 where CSS can do it |

A page that fits this table feels quick and calm. If a scene needs more, ask what job the extra motion does and whether the page is better without it.
