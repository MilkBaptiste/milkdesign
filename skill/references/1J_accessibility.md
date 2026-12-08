# Accessibility

Load when: building structure, checking a page for access, hardening, or answering a client about accessibility law.

Contents:
- Baseline
- New in WCAG 2.2
- Core criteria
- Checklist
- Canada law map
- Manual protocol
- Common widgets
- Writing and reading level
- Reduced motion and contrast settings

Format: a rule ends with a check tag when the checker tests it, or `(review)` when a person or the reviewer judges it. Block level checks are listed in the build sheet. Accessibility notes here are orientation, not legal advice.

## Baseline

- **Build to WCAG 2.2 AA.** Treat level AA of version 2.2 as the floor on every page. It is backward compatible with the older versions that laws still name, so one standard covers them all. Why: one target is easier to keep than three. (review)
- **Automated checks are partial.** A tool can only detect some problems. A pass means nothing is detected as broken, not that the page works for people. Why: the real test is a person using it (see Manual protocol). (review)
- **Design first.** Contrast, size, order and states are chosen while designing, not patched afterward. Why: late fixes cost more and look worse. (review)
- **Native first.** Use real HTML (`button`, `a`, `label`, `details`, `dialog`) before any `role` or script. Why: native elements bring keyboard and screen reader support for free. (review)
- **ARIA only to fill a gap.** Add ARIA when no native element does the job, and keep it correct. Bad ARIA is worse than none. Why: it overrides what the browser would have said. (review)

## New in WCAG 2.2

Six criteria were added at levels A and AA. Know each one by name and level.

- **2.4.11 Focus Not Obscured (Minimum), level AA.** A focused item is not fully hidden by sticky headers, banners or chat widgets. Use `scroll-padding-top` on `html` and `scroll-margin-top` on targets. Why: a keyboard user cannot use what they cannot see. (review)
- **2.5.7 Dragging Movements, level AA.** Anything that needs dragging also has a single press way to do it. Why: dragging needs fine motor control. (review)
- **2.5.8 Target Size (Minimum), level AA.** Each target measures 24 by 24 CSS pixels or more, unless spaced out, inline in text, set by the browser or essential. Use 44px for the job action on phones as our own rule (see 1G). Why: small targets cause missed taps. (review)
- **3.2.6 Consistent Help, level A.** If help (the phone number, a contact link, a chat) appears on several pages, it sits in the same place on each. Why: people find it by position. (review)
- **3.3.7 Redundant Entry, level A.** Information already given in a process is filled in or offered, not asked again. Why: retyping is hard for many people (see 1G). (review)
- **3.3.8 Accessible Authentication (Minimum), level AA.** Login steps do not rely on a memory test or a puzzle, and paste and password managers work. It covers login steps only; most marketing sites have none. Why: cognitive tests lock people out. (review)
- **4.1.1 Parsing was removed.** WCAG 2.2 dropped this criterion, so a duplicate id is no longer a failure of its own; keep markup valid anyway because label links and ARIA references need unique ids. Why: old reports still cite it, and you should know it is gone. (review)

## Core criteria

These are the criteria a small business page meets most often. The numbers are for reports and the handoff.

- **Text alternatives, 1.1.1.** Every image has alt text or an empty alt (see 1I). Why: non-text content needs a text version. (review)
- **Info and relationships, 1.3.1.** Headings, lists, tables and labels are real elements. Why: structure that looks right but is not marked up is invisible to assistive tools. (review)
- **Identify input purpose, 1.3.5.** Personal fields carry `autocomplete` values (see 1G). Why: the browser can fill them and icons can name them. (review)
- **Contrast, 1.4.3.** Text is 4.5:1, large text 3:1, checked on the declared pairs. Aim for 7:1 on long reading, judged in review. Why: low contrast is the most common failure. (review)
- **Resize text, 1.4.4.** Text works at 200% with no loss. Do not lock zoom with `user-scalable=no` or a low `maximum-scale`. Why: people with low vision zoom the page. (review)
- **Reflow, 1.4.10.** At 320 CSS pixels wide, content shows in one column with no sideways scroll, except data tables and maps. Why: it is the same as 400% zoom on a laptop. (review)
- **Non-text contrast, 1.4.11.** Field borders, focus rings and meaningful icons are 3:1 against their neighbours. Why: invisible controls cannot be found. (review)
- **Text spacing, 1.4.12.** Nothing breaks when line height is 1.5, paragraph spacing 2 times, letter spacing 0.12em and word spacing 0.16em. Do not give text boxes a fixed height. Why: some readers set these in their browser. (review)
- **Keyboard, 2.1.1.** Everything works with a keyboard, with no traps. Why: many people never use a mouse. (review)
- **Pause, stop, hide, 2.2.2.** Anything that moves for more than 5 seconds can be paused. Why: moving content blocks reading. (review)
- **Three flashes, 2.3.1.** Nothing flashes more than 3 times a second. Why: flashing can cause seizures. (review)
- **Bypass blocks, 2.4.1.** A skip link or landmarks let people jump the menu. Why: tabbing through a long menu on every page is exhausting. (review)
- **Page titled, 2.4.2.** Each page has a unique, specific title, never just "Home", "Untitled" or one word. Why: the title is the first thing a screen reader says. [check: a11y-title-generic]
- **Focus order, 2.4.3.** Tab order follows the reading order. Why: a scrambled order loses people. (review)
- **Focus visible, 2.4.7.** The ring is visible (see 1G). Why: a user must know where they are. (review)
- **Language of page, 3.1.1.** `lang` is set. Why: it selects the voice. (review)
- **Name, role, value, 4.1.2.** Each control exposes a name, a role and a state. Why: unnamed controls cannot be used. (review)
- **Reduced motion is best practice.** 2.3.3 (animation from interactions) is level AAA, so it is not a legal need, but honor `prefers-reduced-motion` (see 1F). Why: it helps people with vestibular disorders. (review)

## Checklist

Structure and names. The checker tests the items below that carry a tag.

- **Language.** Set a non-empty `lang` on the `html` element, and on passages in another language. Why: screen readers pick the wrong voice without it. [check: a11y-lang]
- **Title.** Give each page a short, unique, specific `title`: the service, the place, the business. Why: it names the page in tabs, history and screen readers. [check: a11y-title]
- **Controls have names.** Every button, link, `summary` and `role="button"` has visible text, an `aria-label` or a name from its image. Why: a nameless control cannot be used by voice or screen reader. [check: a11y-control-name]
- **Zoom is never blocked.** The viewport tag allows scaling to at least 2 times. Why: people with low vision need to zoom. [check: a11y-zoom-lock]
- **Real buttons.** Actions are `button` elements; places are `a` elements with an `href`. A clickable `div` or `span` with `onclick` fails the keyboard. Why: a fake button has no focus, no key and no role. [check: a11y-fake-button]
- **Headings.** One `h1` on the page, then `h2` and `h3` in order with no skipped levels. Choose heading levels by structure, not by size. Why: headings are how many people navigate. [check: a11y-headings]
- **Landmarks.** Use `header`, `nav`, `main`, `footer` and one `main` per page. Label a second `nav` with `aria-label`. Why: landmarks let assistive tools jump to the content. [check: a11y-landmarks]
- **Skip link.** The first focusable item is a link to `#main`, visible on focus, on any page with a menu of 5 or more links. Why: it saves a keyboard user dozens of keystrokes per page. [check: a11y-skip-link]
- **Sticky headers.** Give `html` a `scroll-padding-top` at least the header height, and targets a `scroll-margin-top`. Why: this keeps the focused item visible (see 2.4.11 above). [check: a11y-focus-obscured]
- **No positive tabindex.** Use `tabindex="0"` or `-1` only, and fix the source order instead. Why: a tabindex above 0 scrambles the natural tab order. [check: a11y-tabindex]
- **Frames have titles.** Every `iframe`, including maps and videos, has a `title` that says what it holds. Why: an untitled frame is announced as an unnamed region. [check: a11y-iframe-title]
- **Tables.** Use `th` with `scope` for headers and a `caption`. Do not use tables for layout. Why: header cells are what make a table readable aloud. (review)
- **Lists.** Menus, steps and prices use `ul` or `ol`. Why: a list tells the user how many items follow. (review)
- **Dialogs and menus.** Use `dialog` or a labelled region, trap focus only inside a true modal, restore it on close, and close on Escape. Why: lost focus sends keyboard users to the top. (review)
- **Disclosure widgets.** Use `details` and `summary`, or a `button` that carries `aria-expanded` plus `aria-controls`. Why: the state is announced. (review)
- **Links.** Link text makes sense alone, and links to a new tab or a file say so ("PDF, 2 MB"). Why: link lists are a common way to navigate. (review)
- **Color alone.** Never use color alone for state, error or required (see 1G). Why: color blind visitors miss it. (review)
- **Text size.** Body text is 16px or larger and set in `rem`. Why: `px` text ignores a user's chosen size. (review)
- **Alt, labels and purpose.** Image alt (see 1I), field labels and input purpose (see 1G) are covered in their own files. Why: they are the most common failures. (review)
- **Time limits.** No session timeouts or auto refresh on a marketing page. Why: people read at different speeds. (review)
- **Plain consistent help.** The phone number and contact link sit in the same place on every page (3.2.6). Why: people find help by position. (review)

## Canada law map

Reviewed Nov 2026. Orientation only, not legal advice. Ask the client's advisor about their own duties.

- **What to build to.** WCAG 2.2 AA covers every Canadian rule below, because newer versions are backward compatible with older ones. Why: one standard keeps the work simple. (review)
- **Ontario AODA.** Names WCAG 2.0 AA for the public web content of covered organizations. Size thresholds, dates and reporting duties differ by organization, so check with the client's advisor. Why: the duty depends on facts about the client we do not hold. (review)
- **Accessible Canada Act.** Applies to federally regulated organizations. The standard it points at, CAN/ASC-EN 301 549, maps to WCAG 2.1 AA today and is moving to 2.2. Why: banks, airlines and telecoms are federal, most small businesses are not. (review)
- **British Columbia and other provinces.** Small businesses in BC have a lighter formal duty today, and other provinces differ. Apply the same usability, complaint and reputation logic as if the rules applied. Why: an inaccessible site still loses customers. (review)
- **Not covered here.** United States and European rules are outside this skill. Do not quote them to a client. Why: they are different laws with different dates. (review)
- **Say it plainly.** Tell the client what was checked, what was not, and what they must keep up as they edit the site. Put this in the client summary. Why: access erodes when content changes. (review)
- **Statement.** Offer an accessibility page with the phone and email to reach a person who can help, and the date it was last reviewed. Why: a visitor who hits a barrier needs somewhere to go. (review)

## Manual protocol

A passing automated check proves nothing is detected as broken, not that the page works for people. Run these by hand before ready.

- **Keyboard only.** Unplug the mouse. Tab and Shift Tab through the whole page, open the menu, use the form, submit. Every control is reachable in order with a visible ring. Why: this finds the most problems quickly. (review)
- **Zoom and reflow.** Test at 200% zoom and at 320px width. No loss of content, no sideways scroll. Why: low vision visitors use both. (review)
- **Screen readers.** Run NVDA on Windows with a desktop browser, and VoiceOver on a phone. Listen to the page once from top to bottom, then use the headings list and the links list. Why: how a page sounds is not visible on screen. (review)
- **Windows contrast themes.** Turn on a contrast theme (forced colors). Borders, icons and focus stay visible. Why: some visitors use it every day. (review)
- **Reduced motion and prefers-contrast.** Turn each setting on and check the page. Why: these settings are real needs. (review)
- **Text spacing.** Apply the spacing from 1.4.12 with a bookmarklet or user style and look for clipping. Why: fixed heights hide text. (review)
- **Color blindness.** Check the page in a grayscale view. State, error and links still read. Why: it reveals color only cues. (review)
- **Record it.** Write the 8 items above in the handoff as a short manual checklist with the date and what was not done. Why: an honest note beats a hidden gap. (review)

## Common widgets

Small business pages repeat the same few widgets. Get these right once.

- **Custom buttons.** Use a real `button`. A `role="button"` element with a click handler also needs Enter and Space key handling. Why: otherwise keyboard users cannot press it. [check: a11y-role-button-keys]
- **Menu on phones.** A menu button is a real `button` with a name ("Menu"), `aria-expanded` and `aria-controls`, and the open menu is reachable by keyboard and closes on Escape. Why: the phone menu is the most used control on the site. (review)
- **Carousels.** Prefer none. If one exists, it has pause, previous and next buttons, does not auto advance faster than 5 seconds per slide and never hides the only copy of a fact. Why: moving slides are missed and hide content. (review)
- **Accordions and FAQ.** Use `details` and `summary`. A group that opens one at a time uses the `name` attribute. Answers stay in the page text. Why: assistive tools and search both read them (see 1N). (review)
- **Maps.** Give the iframe a `title`, and show the address and a directions link as text beside it. Why: a map alone is not a way to find the shop for everyone. (review)
- **Chat and widgets.** A third party chat button must not cover the job action, must be reachable by keyboard and must not trap focus. Prefer a phone link. Why: widgets bring their own barriers. (review)
- **Cookie banners.** Reachable first by keyboard, not covering the page, with equal Accept and Reject buttons (see 1G). Why: a banner that blocks the page blocks the visitor. (review)
- **Tabs.** Use plain headings and sections unless tabs are truly needed. If used, follow the tabs pattern with arrow keys. Why: tabs are easy to get wrong. (review)
- **Tooltips and hover cards.** Do not hide needed information in hover. Anything shown on hover or focus can be dismissed, hovered and stays until dismissed (1.4.13). Why: hover does not exist on a phone. (review)
- **Embedded video.** Controls are keyboard operable, captions exist, and there is a transcript or text summary near it (see 1I). Why: many people watch with sound off. (review)
- **PDFs.** Offer important content as a page and the PDF as an extra, with the size noted. Tag a PDF properly if it is the only version. Why: untagged PDFs are unreadable to screen readers. (review)

## Writing and reading level

- **Plain language.** Aim for grade 8 reading, short sentences and common words (see 1H). Why: it helps everyone, and is essential for some. (review)
- **Link and button words.** Describe the result of the action, never "click here". Why: assistive tools list links out of context. (review)
- **Abbreviations.** Spell out the first use of any abbreviation the customer may not know. Why: "HVAC" is not universal. (review)
- **Error help.** State the problem and the remedy in text (see 1G). Why: 3.3.1 and 3.3.3 require it. (review)
- **Orientation.** Use consistent navigation and naming on every page (3.2.3 and 3.2.4). Why: a changing layout confuses people. (review)

## Reduced motion and contrast settings

- **Gentler, not none.** Under `prefers-reduced-motion: reduce`, keep short opacity and color changes and drop travel, parallax and loops. Why: people still need feedback (see 1F). (review)
- **Zoom with motion.** Parallax and sticky layers at 200% zoom must not cover content. Test it. Why: layers built for a big screen block text on a small one. (review)
- **Print.** A print stylesheet hides menus and shows the address, hours and phone. Why: some customers print directions. (review)
- **Forced colors.** Under `forced-colors: active`, give controls a real border, keep focus rings, and do not rely on background images for meaning. Why: forced colors override backgrounds. (review)
- **More contrast.** Honor `prefers-contrast: more` by strengthening borders and muted text. Why: it is a direct request from the visitor. (review)
- **Dark and light.** Honor `prefers-color-scheme` only when the design has both scenes tested (see 1D). Why: an untested dark mode is worse than none. (review)
- **Color scheme meta.** Set `color-scheme` so form controls and scrollbars match. Why: a bright control on a dark page is unusable. (review)
