# States, focus and forms

Load when: building or hardening anything a visitor can press, type into or submit, and when a page has a form.

Contents:
- States
- Focus
- Touch targets
- Forms
- Validation
- Honest outcomes
- Where the lead goes
- Canada form rules
- Empty states and errors
- Harden list

Format: a rule ends with a check tag when the checker tests it, or `(review)` when a person or the reviewer judges it.

## States

Every control has eight states. Design them together, not one at a time, so the set feels like one family.

- **The eight states.** Draw each control in these states: default, hover, focus, pressed, disabled, loading, error, success. Skip one only when the control can never be in it. Why: a missing state is where a page feels broken. (review)
- **Hover is not required.** Phones have no hover, so nothing may depend on it. Hover adds polish only; the action must be clear without it. Why: half the visitors never hover. (review)
- **Active shows contact.** On press, shift the control by 1px or darken it one step, for 100ms or less. Why: the visitor needs proof the tap landed. (review)
- **Disabled shows three cues.** Use lower contrast, a changed cursor and a plain-words reason near the control, never color alone. Prefer leaving a control enabled and explaining the problem when pressed. Why: a gray button with no reason is a dead end. (review)
- **Loading keeps label and width.** Keep the button label and its exact width while it works, add a small indicator beside the label, and set `aria-busy`. Why: a button that resizes or goes blank looks like a crash and moves nearby content. (review)
- **Success and error are visible and named.** Each has an icon or word, a color, and text, so no state is color alone. Why: color alone fails for color-blind visitors. (review)
- **Links have states too.** Links in text are underlined or otherwise clearly different from the text around them, and keep that look on hover, focus and after a visit. Why: a link that looks like text is not found. (review)
- **Loading shows structure.** For content that takes more than 400ms, show a calm placeholder the same size as the content, then replace it without a jump. Why: a jump moves what the visitor is reading. (review)
- **State names in CSS.** Use real attributes and pseudo-classes (`:hover`, `:focus-visible`, `:active`, `:disabled`, `[aria-busy]`, `:user-invalid`) rather than classes added by script where a real one exists. Why: assistive tools read the real ones. (review)

## Focus

- **Never hide the ring.** Do not remove an outline unless a `:focus-visible` rule gives a clearer one in the same stylesheet. Why: keyboard users lose their place when the ring is gone. [check: a11y-focus-hidden]
- **Ring size.** Use a 2px solid ring with a 2px offset, drawn in a `--focus` color that holds 3:1 against the element and against the page behind it. On mixed backgrounds use a two-tone ring (dark inside, light outside). Why: a thin or low contrast ring is easy to miss. (review)
- **Use `:focus-visible`.** Show the ring for keyboard focus; mouse clicks on buttons need not show it. Text fields always show it. Why: this keeps mouse users from seeing flashing rings while keyboard users keep theirs. (review)
- **Order and traps.** Tab order follows reading order. A menu or dialog that opens moves focus into it, hands focus back to whatever opened it when it closes, and closes on Escape. Why: lost focus sends keyboard users back to the top. (review)
- **Not covered by sticky parts.** Give sticky headers and bars a matching `scroll-padding-top` so focused items are never hidden behind them (see 1J). Why: a focused field under a header cannot be seen. (review)
- **Skip link lands.** The skip link points at the main element, and that element can take focus (`tabindex="-1"`) so the next Tab starts inside it. Why: a skip link that does not move focus does nothing. (review)
- **Do not steal focus.** Never move focus on page load, except to the first invalid field after a failed submit or into an opened dialog. Why: surprise focus jumps are disorienting. (review)

## Touch targets

- **Size floor.** Controls are at least 24px high and wide (WCAG 2.5.8), with the 44px height used for the job action and every phone button. Space small targets so a thumb cannot hit two. Why: small, packed targets cause missed taps and angry visitors. [check: a11y-target-size]
- **Estimate versus measure.** The checker only estimates size from CSS. Run 4E_measure.js in a browser when one is available and trust its numbers over the estimate. Why: padding, line height and wrapping change the real size. (review)
- **Inline links are exempt.** Links inside a sentence follow the text and need no padding. Footer link lists and menus do. Why: the exception covers prose, not lists of links. (review)

## Forms

- **Labels above fields.** Place a visible label over each field, connected through `for` and `id`. Never use the placeholder as the label. Why: placeholders vanish while typing and fail contrast. [check: a11y-field-label]
- **Placeholder shows format only.** Use it for an example such as `250 555 0142`, never for the field name or for instructions. Why: instructions that disappear cannot be reread. (review)
- **16px on phones.** Inputs use font-size `max(16px, 1rem)`, so phones do not zoom the page on focus. Why: an unwanted zoom breaks the layout. (review)
- **Right type, inputmode and autocomplete.** Use `type="email"`, `type="tel"`, matching `inputmode` for codes and numbers, and the autocomplete tokens `name`, `given-name`, `family-name`, `email`, `tel`, `street-address`, `postal-code`. Why: the phone shows the right keyboard and fills the field. [check: a11y-input-purpose]
- **Required marking.** Mark optional fields as "optional" in the label and leave required unmarked, or mark required with a word, not only an asterisk. Pick one way for the whole site. Why: a lone asterisk is unclear to many people. (review)
- **Let people paste.** Never cancel paste in any field. Why: password managers, translators and people with memory or motor needs rely on it. [check: a11y-paste-block]
- **Quote forms stay short.** At most 5 required fields and at most 8 visible fields, and a long job description goes in one optional box. Why: every extra field costs leads. [check: job-form-friction]
- **Group and order.** Use `fieldset` and `legend` for radio and checkbox groups, one column on phones, and put the job action last in the form. Why: grouped controls are announced with their question. (review)
- **No dragging needed.** Anything done by dragging (a slider, a sort) also works with a plain control (WCAG 2.5.7). Why: not everyone can drag. (review)
- **Do not ask twice.** Never make the visitor retype something they already gave in the same flow (WCAG 3.3.7). Why: it wastes effort and causes errors. (review)
- **Choose controls by the answer.** Use radios for 2 to 5 choices, a select for 6 or more, a date input only when the date is needed, and a plain text box for anything open. Why: the right control is quicker than any widget. (review)
- **Files are optional.** A photo upload for a quote is optional, says the size and types it takes, and works without a script. Why: big uploads fail on slow phones. (review)
- **Search needs a button.** A search box has a visible label or button, never an icon alone. Why: an icon alone has no name. (review)
- **Real buttons and links.** Actions get a `button`; places get an `a` with an `href`. A clickable `div` is neither. Why: keyboards and screen readers only understand the real ones (see 1J). (review)

## Validation

- **When to check.** Check a field when the visitor first leaves it, then on every keystroke while it shows an error. Never flag an empty field the visitor has not visited. Why: early errors feel like scolding. (review)
- **Use `:user-invalid`.** Style errors with `:user-invalid`, and bridge it to `aria-invalid="true"` in a small script so assistive tools hear the same state. Why: `:invalid` fires before the visitor has done anything. (review)
- **Say what, why, how.** An error names the problem, the reason and the fix: "Phone number is missing a digit. Canadian numbers have 10. Add the area code." Why: "Invalid input" helps nobody. (review)
- **Beside the field.** Put the message right under the field and link it with `aria-describedby`. Why: far-away errors are missed, and the link makes screen readers read them. (review)
- **Two indicators.** Mark an error with an icon or text label and a color change, plus a border or line. Why: color alone is not enough. (review)
- **Focus the first problem.** After a failed submit, put focus on the first field with an error and add a short summary above the form with a link to each error. Why: keyboard and screen reader users need to be taken there. (review)
- **Never block.** Do not pre-disable the submit button, block typing of any character, or limit what can be pasted. Why: a disabled button gives no reason, and a blocked key looks like a bug. (review)
- **Sensible limits.** Accept spaces, dashes and brackets in phone numbers and tidy them yourself. Accept any name, including one letter, accents and apostrophes. Why: strict rules turn real customers away. (review)

## Honest outcomes

- **Success only after a real response.** Show "Thanks, we got it" only after the handler answers with success, not when the button is pressed. Why: a false thanks loses the lead and breaks trust. (review)
- **Guard double submit.** After the first press, keep the button in its loading state until a response arrives, and ignore further presses. Why: duplicates annoy the owner and the visitor. (review)
- **Failure includes the phone.** The failure message says what happened and gives the business phone number as a link: "That did not send. Call 250 555 0142 or try again." Why: the visitor may have a job that cannot wait. (review)
- **Say what happens next.** After success, say who will reply and when, in the client's real terms ("We reply by the next business morning"). Only promise what the client confirmed. Why: a vague "soon" invites a second message. (review)
- **One name for the action.** The button, the confirmation and the email use the same words, for example "Get a quote". Why: changing the name makes visitors doubt they did the right thing. (review)
- **Confirm by email only if it helps.** An automatic confirmation to the visitor repeats what they sent and the client's phone number, and carries the unsubscribe line if it is marketing. Why: a confirmation that sells is spam. (review)
- **Keep what was typed.** After a failure the visitor's text stays in the fields. Why: retyping a long message makes people leave. (review)
- **Announce the result.** Put the success or failure message in a region with `role="status"` (or `role="alert"` for failures) and move focus to it if the form disappears. Why: screen reader users cannot see the change. (review)
- **No fake urgency.** Do not add countdowns, "only 2 slots left" or "12 people are looking" unless the client can prove it. Why: invented pressure is untrue and the proof rule applies (see 1H). (review)

## Where the lead goes

A form is a promise. This part decides where the message really lands, before any markup is written.

- **Pick one route and name it.** Choose from: the form handling built into the host, a relay service the owner pays for or the free tier of, or a small function plus an email sending service. Record the choice in the handoff. Why: an unnamed route is the usual cause of lost leads. (review)
- **No backend yet.** Use the host's own form attribute (static hosts have one), or a `mailto:` fallback beside a visible phone number, or a named relay the owner must choose. Put the choice in "What needs you" as an owner decision, and until it is made ship no form: show the phone and email as the action. Why: a form that goes nowhere loses real leads, and the builder cannot pick the owner's money or inbox. (review)
- **Real handler.** The form `action` points at the real endpoint or a script sends the data; an action of `#`, empty or `javascript:` with no handler sends nothing. Why: a form that goes nowhere is the worst failure a site can have. [check: job-fake-send]
- **Size and time limits.** Cap a message at about 5,000 characters and time out a stuck send after 15 seconds with the failure message. Why: an endless spinner is a lost lead. (review)
- **Stop spam quietly first.** Add a honeypot field (hidden from people and screen readers, never filled by them) and a time trap (reject a submission made in under 3 seconds). Add a puzzle only if spam still gets through. Why: puzzles lose real visitors. (review)
- **Send to a monitored place.** The destination is an address or inbox the client reads daily, not the builder's own. Add a second recipient if the client wants one. Why: nobody replies to a message nobody reads. (review)
- **Include everything.** The message carries name, phone, email, the job details and the page it came from. Why: the client should be able to reply without asking again. (review)
- **Real failure message.** Handle network errors and non-success replies with the failure message above. Why: silence looks like success. (review)
- **Lead test.** If any page carries a form, write the handoff with "Lead test: pending". After deploy, send a test message; when the client confirms receipt, record `lead-test` in approvals. The site is not called live until then. Why: only the client can confirm the message arrived. [check: job-lead-test]
- **Retest after changes.** Change the route, address or form fields, and the test runs again. Why: small edits break routes silently. (review)
- **Phone and links work too.** Press every `tel:` and `mailto:` link on a phone and a desktop. Why: a wrong digit is the same as a dead form. (review)
- **Reply goes to the visitor.** Set the reply-to address to the visitor's email so the client can answer from their inbox. Send from an address on the client's own domain, with the sending service's domain checks (SPF and DKIM) set up. Why: unsigned mail lands in spam. (review)
- **Check the spam folder once.** During the test, look in the junk folder as well as the inbox and tell the client how to mark the sender as safe. Why: a message in junk is still a lost lead. (review)
- **Keep a copy.** Where the route allows it, keep a log of submissions for 30 days, held privately, so a lost email can be found. Say so in the privacy page. Why: email fails now and then, and a copy fixes it. (review)
- **Name the cost.** Write the route's monthly limit and price in the handoff, so a busy month does not silently stop leads. Why: free tiers stop sending without warning. (review)
- **No secrets in the page.** Keys that send mail live in the host or function settings, never in the HTML, CSS or a public script. Why: anything in the page is public. (review)
- **Give the phone first.** Next to every form, show the phone number as a link and the hours it answers. Why: some visitors would rather call than type. (review)

## Canada form rules

Apply these when `compliance.regions` has a Canadian province or `compliance.casl` is true. They are orientation, not legal advice. Ask the client to confirm.

- **CASL consent.** A box that agrees to marketing email or texts is never pre-ticked, says exactly what the person will get, names the sender, and every message includes an unsubscribe. Why: Canadian anti-spam law needs express consent that is easy to withdraw. [check: job-consent]
- **Sender identity.** Show the business name, address and a way to reach it near any sign-up. Why: the law requires the sender to be identifiable. (review)
- **Privacy notice.** A form that collects personal information links a privacy page, and the page says what is collected, why, who receives it, how long it is kept and how to ask for deletion. Federal PIPEDA and the BC and Alberta PIPA are the usual frames. Start from the privacy outline template. Why: people should see how their details are used. [check: job-privacy]
- **Quebec flag.** A business serving Quebec needs the client's advisor to review Law 25 and French-language rules before launch. Mark it in Known gaps. Why: the rules are stricter and the checker cannot judge them. (review)
- **Local formats.** Postal code as `A1A 1A1` (accept with or without the space), a province select with the region first when the client serves one, and phone numbers with +1 accepted but not required. Why: a field that rejects a valid code loses the lead. (review)
- **Not legal advice.** Every handoff that touches these rules repeats: "Orientation only, not legal advice. Have the client confirm." Why: the builder is not the client's lawyer. (review)
- **Collect little.** Ask only for what the reply needs. Do not ask for date of birth, a full address or an ID number on a quote form. Why: data you never collect cannot leak. (review)
- **Storage and place.** Say where the form data is kept (the relay or inbox provider) and that it may be stored outside Canada if that is true. Why: the privacy page must match the real route. (review)
- **Home businesses.** When the client works from home and the address is `not public`, keep it out of the page, the structured data and the image metadata. Why: a private address must stay private. (review)

## Empty states and errors

- **Print and share.** A page with the address and hours prints cleanly, and a shared link shows the right title and image. Why: customers still print directions. (review)
- **Empty states teach.** A list or gallery with nothing in it explains why and offers the next step, in the client's voice. Why: a blank area looks broken. (review)
- **A 404 page.** Show the site header and footer, say the page is missing in plain words, and offer the phone, the main action and a link home. Why: lost visitors still want the business. (review)
- **Helpful errors for pages.** A broken link, a removed service or an old address goes to a page that offers the nearest live page and the phone. Why: old links stay in search results for years. (review)
- **Prefer undo to confirm.** Where a change can be undone, offer undo instead of a confirm dialog. Keep confirms for things that cannot be undone. Why: confirm boxes get clicked through. (review)
- **Offline and slow.** Say so in words when an action is waiting on the network, and keep the typed text. Why: losing typed text is the worst outcome. (review)
- **Closed and seasonal.** If the business is closed or fully booked, say so beside the form with the date it reopens, and keep the form working for messages. Why: a visitor who is told nothing assumes the worst. (review)
- **Thank-you page.** A separate thank-you page, if used, repeats the next step and the phone number and has a way back. Why: a bare "Thanks" is a dead end. (review)
- **Cookie and consent banners.** Add one only if the site sets non-essential cookies or trackers, make Reject as easy as Accept, and never cover the job action. Why: a banner that blocks the phone number costs calls. (review)

## Harden list

Run these checks on the real page. Each failure is a fix or a Known gap.

- **Names and emails.** Try a very long name, a hyphenated name, a one letter name, an accented name, and a very long email. The layout holds and nothing is cut. Why: real names are not "Jane Smith". (review)
- **Longer text.** Make every string about 30% longer, as French runs. Buttons wrap or grow without breaking. Why: translated text is longer. (review)
- **Counts.** Show 0, 1 and many items in every list and grid. Why: the hero case hides the empty and the overflow case. (review)
- **Town names.** Use a long place name such as the longest in the client's service area. Why: a short test name hides wrapping bugs. (review)
- **Empty optional fields.** Remove every optional field's content, and the layout and the sentences around it still read right. Why: gaps and stray punctuation look careless. (review)
- **Images missing.** Block images and check the alt text, the box size and the contrast of the text over them. Why: images fail on slow phones. (review)
- **JavaScript off.** The facts, the phone link and the form note stay visible. Why: scripts fail more often than people think. (review)
- **Zoom.** Test at 200% zoom and at 320px width with no sideways scroll. Why: low vision visitors zoom (see 1J). (review)
- **Slow network.** Throttle to a slow connection and look at what appears first. Why: the first screen must carry the job. (review)
- **Double submit.** Press the submit button five times fast. Only one message is sent. Why: nervous visitors press twice. (review)
- **Long words.** Add `overflow-wrap: anywhere` to text blocks that hold user content, and `min-width: 0` on flex and grid children that hold text. Why: one long word otherwise pushes the page sideways. (review)
- **Keyboard pass.** Tab through the whole page: every control reachable, in order, with a visible ring. Why: this finds more than any tool. (review)
