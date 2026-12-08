# Performance: speed is part of the design

Load when: `milk ready`, a perf finding fires, or you add images, fonts, scripts, video, a map or a booking widget.

Contents
- Targets
- Byte budgets
- LCP
- Layout shift
- Fonts
- Scripts
- Map facades
- Cost of common requests
- Page checklist
- What not to ship
- Measuring

## Targets

Core Web Vitals are judged at the 75th percentile of real visits, on phones first.

| Measure | Good | Plain meaning |
|---|---|---|
| LCP (largest contentful paint) | 2.5 s or less | The main thing on screen shows up. |
| INP (interaction to next paint) | 200ms or less | A tap gets a visible answer quickly. |
| CLS (cumulative layout shift) | 0.1 or less | Nothing jumps after it appears. |

- **Know the bar.** Only about 56% of sites pass all three. A small site with plain HTML, one hero image and two font files can pass easily, so there is no excuse to join the other 44%. Why: it is the cheapest edge a local business can have over a bigger competitor. (review)
- **These are targets, not results.** Nothing is measured until the site is live. Before launch, use a lab tool on a throttled mobile profile if one is installed, and say which. After launch, use field data once there is traffic. The handoff labels the numbers "targets, measured after launch" unless a lab run happened. Why: a number nobody measured is a claim, and the truth rule covers this too. (review)
- **Design for the slow case.** A mid-range phone on a weak signal inside a building is the test device in your head. Why: that is where many local visitors are. (review)

## Byte budgets

Default budgets, raw bytes on disk, before any compression by the host. The design data can set different values in `budgets`.

| Item | Budget |
|---|---|
| Whole page (HTML, CSS, JS, images, fonts) | 1500 KB |
| JavaScript | 200 KB |
| CSS | 100 KB |
| Fonts | 4 files and 250 KB |
| Hero image | 200 KB |
| Every other image | 150 KB each |
| Video | 2500 KB per clip |
| Emergency service pages | aim under 500 KB |

- **Count the page, not the project.** Add the page's own HTML, linked CSS, local scripts and the images it uses. A heavy gallery page may need a looser page budget, written into `budgets` with a reason. Why: a budget that is never met teaches people to ignore it. [check: perf-weight-budget]
- **Image weight.** Keep the hero at 200 KB or less and other images at 150 KB or less. A jpg or png over 100 KB needs a modern format or a `srcset`. Resize to the size shown, not the size shot. Why: a phone photo is often 3 MB, and one such file outweighs the whole budget. [check: perf-image-weight]
- **Emergency pages are special.** A tow, lockout or burst pipe visitor may have one bar of signal. Aim under 500 KB, no video, one font file or a system stack, a phone link that works before any script loads. Why: the visitor needs the number in seconds. (review)
- **Spend the budget on proof.** Photos of real work earn their bytes. Decoration does not. Why: a budget is a choice about what matters. (review)

## LCP

The largest thing in the first screen is usually the hero image or the headline. Make it arrive first.

- **Hero image goes in the HTML.** Use an `img` element, not a CSS background. Add `fetchpriority="high"` to it, and to at most 2 images on the page. Never lazy-load the hero. Why: the browser finds an `img` in the markup early, but finds a background only after the CSS has loaded. [check: perf-image-loading]
- **Lazy-load the rest.** Images after the first 3 get `loading="lazy"`. The first 3 do not. Why: lazy images wait until a visitor scrolls near, which saves bytes for people who never scroll. (review)
- **Modern formats with a size hint.** Serve AVIF or WebP, with a jpg fallback in a `picture` element when needed. Give `srcset` three widths and a true `sizes` value. Why: a phone should not download the desktop file. (review)
- **Text can be the LCP.** If the headline is the largest element, make sure a font swap does not delay it. Use `font-display: swap` or a tuned fallback. Why: a headline that waits for a font is the same as a slow page. (review)
- **No render-blocking chains.** Do not hide the page until a script runs. Do not load CSS through `@import`. Why: each hop adds a round trip on a slow connection. (review)
- **Preload sparingly.** Preload the hero image only when it is a CSS image you could not avoid, or a font file the first screen needs. Why: too many preloads fight each other. (review)

## Layout shift

- **Declare image size.** Every `img` gets `width` and `height` attributes that match the file's shape, or an `aspect-ratio` in CSS. Pair with `max-width: 100%; height: auto` from the base sheet. Why: the browser can then reserve the space before the file arrives. [check: perf-img-dims]
- **Reserve space for embeds.** Maps, videos, booking widgets and cookie bars get a box with a set aspect ratio or minimum height before they load. Why: late arrivals push the page down while a visitor is reading or tapping. (review)
- **Do not insert content above what is on screen.** Banners that appear after load go below the fold or into reserved space. Why: the visitor loses their place. (review)
- **Fonts shift too.** Tune the fallback with `size-adjust` or `font-size-adjust` so the swap changes little. Why: a swap that reflows the headline counts as layout shift. (review)
- **Animate with transform and opacity only.** Motion that changes width, height or margins also shifts the layout. Why: it costs speed and score at the same time. (review)

## Fonts

- **Few files.** The budget is 4 files and 250 KB. Two families at 2 weights each is the top end; one variable file often replaces three static ones. Why: each font is a request that delays the headline. [check: perf-fonts]
- **Self-host.** Serve woff2 files from the site itself, with the family's licence text beside them. Do not link a third-party font host. Why: the host sees every visitor, it adds a connection, and a privacy question the client has to answer. (review)
- **Preload 1 to 2 files at most.** Pick the body regular and, if the headline uses another file, that one. Add `crossorigin` to the preload. Why: preloading everything cancels the benefit. (review)
- **Set `font-display`.** Use `swap`, or `optional` with a metric-matched fallback. Every `@font-face` has one. Why: with no setting, some browsers show blank text for seconds. (review)
- **Subset.** Include Latin plus the accented letters French needs. Drop the rest. Why: a full-range file is several times larger. (review)
- **System stacks are allowed.** A site with zero font files is the fastest site there is. Say so in the design data and record the reason. (review)

## Scripts

- **Never block the parser.** A `script` with `src` in the head gets `defer`, `async` or `type="module"`. Why: a plain script stops the page from drawing until it has downloaded and run. [check: perf-blocking-script]
- **Plain HTML first.** Navigation, content and the phone link work with no script. Scripts enhance. Why: a failed script should cost a feature, not the page. (review)
- **Small, local, deferred.** The 200 KB JavaScript budget is a ceiling, not a target; many local sites need under 20 KB. Why: JavaScript costs download, parse and run time on a weak phone. (review)
- **Break up long tasks.** A handler that runs for more than 50ms hurts INP. Do less work in the handler, or defer the rest to the next frame. Why: the tap needs an answer first. (review)
- **No canvas or WebGL in 1.0.** That includes particle backgrounds, shader hero scenes and 3D viewers. Use CSS, SVG or a still image. Why: they cost speed and battery, and a local business rarely needs them. [check: perf-heavy-effect]

## Map facades

- **Map facade.** Show a static image of the area with a link to the map service. Or load the live map in a `loading="lazy"` iframe only after a click. Why: an embedded map pulls in hundreds of kilobytes and sets third-party cookies before anyone asked. [check: perf-third-party]
- **Booking widgets behind a click.** Load the widget script when the visitor taps "Book online". Keep a plain link as the fallback, and keep the phone number visible. Why: the widget is often the heaviest thing on the page. (review)
- **At most 3 outside origins.** Count every origin across scripts, stylesheets, frames and fonts. Each one adds a connection, a delay and a line in the privacy notice. Why: all of them are the client's responsibility once the site is live. (review)
- **No tracking by default.** Add host stats or a privacy-first counter only when the client asks. Why: it adds weight and a consent question. (review)
- **Review what a vendor script loads.** One snippet can pull in ten more. Check the network list, not just the snippet. (review)

## Cost of common requests

When a client asks for something heavy, answer with the cost and a lighter way to get the same result.

| Request | Cost | Lighter way |
|---|---|---|
| Full-width background video | 2500 KB or more, battery drain | A still hero photo with a poster frame. |
| Slider with 8 photos | 8 images loaded or 8 requests | One strong photo and a link to a gallery page. |
| Live chat widget | Script, cookies, privacy notice | A visible phone link and a short form. |
| Social feed embed | Many origins, slow, uncontrolled | Three real photos with a link to the account. |
| Animated number counters | Script and layout work | Static numbers that are true. |
| Custom cursor or particle effect | Script on every frame | Leave it out. |

- **Say the trade in plain words.** Tell the owner what the feature costs in seconds on a phone, not in kilobytes. Why: owners decide on time and money, not on byte counts. (review)
- **Put the lighter option in the storyboard.** Offer it as the default and the heavy one as the extra. Why: the owner then chooses with the cost in view. (review)

## Page checklist

Run this list on every page before `milk ready`. Each line is a yes or no.

- **Hero.** Is it an `img` in the HTML, high priority, not lazy, 200 KB or less? (review)
- **Other images.** Do all carry width and height, sit at 150 KB or less, and lazy-load after the third? (review)
- **Fonts.** Are there 4 files or fewer, 250 KB or less, self-hosted, each with `font-display`? (review)
- **Scripts.** Are all deferred, under 200 KB in total, and absent from the critical path? (review)
- **Outside origins.** Are there 3 or fewer, and is the map a facade? (review)
- **Phone link.** Does `tel:` work with no script at all? (review)
- **Total.** Is the page under 1500 KB, or under 500 KB for an emergency service? (review)

## What not to ship

- Autoplay video with sound, or any video over 2500 KB without a poster. (review)
- Carousels that load every slide at once. (review)
- Icon fonts, when 6 inline SVG icons would do. (review)
- Animated GIFs; use a short muted video instead. (review)
- A cookie bar that covers the phone button. (review)

## Measuring

- **Static check.** The checker reads bytes and tags. It cannot see render time. A pass means nothing obvious is wrong. (review)
- **Lab check.** If a lab tool is installed, run it on mobile throttling, three times, and take the median. Record which tool and which date in the handoff. (review)
- **Real device check.** `4E_measure.js` reports overflow, hero position, tap sizes and contrast in a real browser when one is available. (review)
- **Field data.** After launch, check real-user numbers once there is traffic, and tell the client what changed. Do not promise a score. (review)
- **Regression habit.** Re-run the byte table after every added image or script. Why: weight creeps up one small file at a time. (review)
