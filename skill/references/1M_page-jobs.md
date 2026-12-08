# Page jobs: what each page must get the visitor to do

Load when: `milk start`, writing a storyboard, scoring a page, or a job finding fires.

Contents
- The 8 jobs
- Placement and facts
- Choosing the job
- Job score
- Playbooks
- Local search

Every page has one primary job. Everything else on the page either serves it or waits. The job is set at `milk start` as `job.primary` in the design data, with the action element in `job.action`.

## The 8 jobs

| Job | Action element | Where it sits | Facts it needs | Proof that fits | Form limits |
|---|---|---|---|---|---|
| call | `tel:` link styled as a button, with the number as its text | Header and the first scene; a sticky phone bar on phones | Phone, hours (or "24/7" only if true), service area | Licence, years, real photos of work, a short review | No form needed; a callback form of 3 fields is the backup |
| quote | Quote form or a link to it | Header link and the first scene | Service list, area, response time, phone | Before and after, a priced example, a review | 5 required fields or fewer, 8 visible or fewer |
| book | Booking link or form, with a phone fallback | Header and the first scene; repeated at the close | Hours, prices or ranges, what to bring, cancellation | Reviews, credentials, a calendar view of open times | Name, contact and time at most; no account creation |
| visit | Directions link next to the address | The first scene; again in the close | Address, hours, parking, phone | Photos of the place, a street view image, a review | None |
| buy | Buy button or a link to the shop | Header and on each product | Price, shipping, returns, stock | Product photos, reviews, return terms | Guest checkout; fields only for delivery and payment |
| contact | Contact form or an email link | Header link and a closing scene | Email, phone if public, response time | Past clients with permission, credentials | 4 fields or fewer: name, contact, message, optional topic |
| signup | One-field form with a clear promise | The first scene | What they get, how often, how to leave | A sample, a number of subscribers only if true | Email alone; consent is never pre-checked |
| read | Link to the next article or a contents list | After the first screen of text | Author, date, topic, how long to read | Sources, dates, an author note | None |

- **`job.action` format.** Either `#id` of an element on this page that is, or contains, the form or the address (the checker looks for it), or a `tel:`, `mailto:` or `https` booking URL. A phone-only `book` job uses `tel:`. A form with no backend is never the action: see 1G, "No backend". (review)
- **One primary action.** The page has one thing it wants, and a visitor can name it in 3 seconds. Secondary actions are demoted: text links or outline buttons. Why: equal buttons split attention and cut the main result. (review)
- **Echo the action.** The same words and the same destination appear in the header, the first scene and the close. Why: a visitor who scrolled past the first button should not have to look for it again. (review)
- **Phone first for urgent jobs.** If the visitor is stuck, hurt or locked out, the number is bigger than any form. Why: nobody in a hurry fills out a form. (review)

## Placement and facts

- **Header action.** The header carries the primary action as a visible button or link, not inside a menu. On phones with a call job, it is the phone link or a sticky bar. (review)
- **Sticky phone bar (call jobs).** A fixed strip along the lower edge of the phone screen, 56px tall, holding the call button and, if wanted, a text link. It respects the safe-area inset, never hides the footer links or form fields, and hides while a field has focus. Why: it keeps the action under the thumb at every scroll depth. (review)
- **Facts come from one list.** Name, phone, email, address, area and hours are written once in the design data `facts` list and reused everywhere. Why: a number that differs between places sends customers to the wrong one. (review)
- **Show what is public.** Facts marked `show: false`, such as a home address, never appear in any page, file or alt text. (review)
- **Close with the action.** The last scene repeats the primary action with the facts beside it. Why: a visitor who has read to the end is ready, and should not have to scroll back up. (review)

## Choosing the job

- **Ask what the visitor does next.** Pick the action that earns the client money soonest and that the visitor already wants. If two are tied, ask the owner once. (review)
- **One job per page.** A site with several pages can have a different job on each. The home page carries the main one. Why: a page with two jobs has none. (review)
- **Read-only pages still have a next step.** An article ends with a link to the main job, not a dead end. (review)

## Job score

Score every page from 0 to 4 on each of 7 lines, 28 in all. Do this once at storyboard, and again before `milk ready`. Score honestly; a 4 needs evidence.

| Line | 0 | 2 | 4 |
|---|---|---|---|
| Action findable in 3 s | Hidden or absent | Present but small or below the fold | Obvious in the first screen on phone and desktop |
| Reachable by thumb | Top corner only | Reachable, but small | In the lower reach zone on phones, 44px or more |
| Facts complete | Missing contact | Contact there, hours or area missing | Every required fact for the job is present and correct |
| Proof near the action | None | Proof further down | Real, sourced proof within the first 2 scenes |
| Friction | Many steps, account needed | A few extra fields | Fewest possible steps, honest form messages |
| Trust | Stock photos, no credentials | Some real photos | Licence, insurance and real photos, all true |
| Speed | Over budget | Near budget | Within the byte budgets in 1K |

- **Aim for 24 of 28.** At 24 or more, with a MILKCHECK line showing block 0, high 0 and same 0, the fast lane may skip the review. Below 24, list the lowest lines and fix those first. Why: the lowest line limits the page, not the average. (review)
- **The action must exist.** A call page without a `tel:` link, or a quote page with no form and no link to one, has no way to do its job. Why: nothing else on the page can make up for it. [check: job-action-missing]
- **The action belongs in the first scene.** Put the action element inside the first scene, not only in a later one. Why: visitors decide in seconds, and the first screen is all some of them see. [check: job-action-late]
- **Do not compete with yourself.** The first scene has one primary-styled action. At most 2 actions that go to different places, and the second one looks lower in rank. Why: three equal calls to action get none of them taken. [check: job-competing-actions]
- **Proof near the ask.** Within the first 2 scenes, place one real proof item that carries a `data-proof` id matching the `proof` list. Why: trust is needed before the ask, not after. [check: job-proof-near]
- **Do not self-grade generously.** Write the evidence for each score in a few words, such as "phone button 56px, lower right". (review)

### Scoring in practice

- **Use a made-up page as the shape, not a target.** A bakery visit page might score 25: action 4 ("Find us" button on the first screen), thumb 3, facts 4, proof 3, friction 4, trust 3, speed 4. Another page may score 18 and still be right for its job, with a plan to lift the lowest line. Why: the number guides work, it does not prove quality. (review)
- **Re-score after changes.** A new widget or image can move the speed and friction lines. Why: a score that is not updated is a story. (review)
- **Job notes.** Call: the link text is the number itself. Quote: say what happens next and when, only as the client confirms. Book: show real availability or the wait, with the phone beside it. Visit: directions, parking and step-free access in plain words. (review)

## Playbooks

- **Phone numbers are tappable.** Every phone number shown as text on a page is also wrapped in a `tel:` link, using the international form in the `href` and the local form as the visible text. Why: on a phone, one tap beats copying digits. [check: job-tel-link]

Each playbook is a starting point for a type of business: the job, the visitor and what the visitor must learn, in priority order. It is not a page order and not a look. The storyboard sets the order of scenes, and the visual direction and signature come from this client's own evidence.

### Emergency service (lockout, burst pipe, urgent repair)
- Job: call. Visitor: at a locked door or a flooded floor, at night, one hand on the phone, low battery.
- Visitor must learn: the number, that someone answers now, the area, the price or how it is set, the licence and insurance.
- Must have: a `tel:` link, "24/7" only if true, response time only if the owner confirms it, payment methods.
- Pitfalls: a form as the main action; a stock van photo; "fast response" with no number; towns hidden in an image; a map embed that loads first. Weight under 500 KB.

### Craft or restoration shop
- Job: quote or visit. Visitor: long desktop dwell in the evening, comparing shops, looking for signs of real skill.
- Visitor must learn: what the shop takes on and refuses, real work with captions, how a job runs, lead time, how to get a quote.
- Must have: address and hours, a quote route with photo upload, a phone number.
- Pitfalls: a gallery with no captions; before photos hidden; a quote form that asks for a budget first.

### Mobile service (comes to the customer)
- Job: quote or book. Visitor: phone, often from a social post, one thumb, partial attention.
- Visitor must learn: that they come to me, which towns and days, what it costs, how booking works, what to prepare.
- Must have: areas as a list, a range of prices, phone and text number. A muted clip of 2500 KB or less, or none.
- Pitfalls: desktop-only layouts; a calendar widget that loads first; an area listed as "all of the region".

### Home and interior services
- Job: book a consult or visit. Visitor: homeowners and the agents or builders who refer them, on a laptop or phone at different times.
- Visitor must learn: which path is theirs, finished rooms and what was done, how a project starts, the area.
- Pitfalls: one path pretending to serve both audiences; images with no context; stock rooms.

### Professional services
- Job: book a call. Visitor: at a desk, comparing 3 firms, wary of vague promises.
- Visitor must learn: who does what for whom, how a first call works, how billing works, credentials.
- Pitfalls: clichés about AI or transformation; made-up client logos; case notes without written consent.

### Technical firm
- Job: contact. Visitor: a buyer or manager checking if the team can be trusted with a system.
- Visitor must learn: what the firm builds and for whom, the stack in plain words, how engagements start, results the client allows.
- Pitfalls: hacker clichés; unreadable jargon; claims of scale with no number.

## Local search

- **Directions link.** When the job is visit and the address is public, put a maps link or a `geo:` link next to the address. Why: visitors want to get there in one tap. [check: job-map-link]
- The handoff checklist for local search and measuring is in 1S.
