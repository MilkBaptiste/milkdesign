# Imagery

Load when: choosing, asking for, preparing or placing photos, icons, video or texture, and when writing alt text.

Contents:
- Priority ladder
- Photo ask
- No-photo builds
- Image pipeline
- Photo use
- Markup
- Using images by job
- Alt text
- Icons
- Logos
- Video
- Texture and decoration

Format: a rule ends with a check tag when the checker tests it, or `(review)` when a person or the reviewer judges it. This skill ships no images and no fonts; this file is guidance only.

## Priority ladder

Pick the highest rung that is available. Record the source and licence of every file in `images`.

- **1. The client's real work photos.** Jobs, finished results, the shop, the team, taken by the client or with their permission. Why: nothing else proves the business is real. (review)
- **2. Photos shot on site.** If the client has none, ask for them (see Photo ask) before using anything else. Why: 6 phone photos beat 60 stock ones. (review)
- **3. Real captures of the client's own product.** Screenshots or product shots of what they actually sell or run. Why: it is the thing itself. (review)
- **4. Owner licensed stock.** Only with a licence the owner holds, with the source and licence logged in `images`. Choose pictures of the real setting (a Canadian street, a real tool), not smiling office handshakes. Why: stock that looks like stock tells the visitor the business has nothing real to show. (review)
- **5. Generated images.** Allowed only when labelled honestly in the file notes and, where a visitor could be misled, on the page. They never show the client's work, staff, premises or results. Why: a generated "finished job" is a false claim (see 1H). (review)
- **6. No-photo builds.** With no usable image, build the first screen from one of the builds in No-photo builds below, and say so in the storyboard. Never fill the gap with clip-art or a stock stand-in. Why: an honest, designed empty space beats a fake picture. (review)

## Photo ask

Send this once, right after the signature is picked, in plain words the client can follow on a phone.

- **The 6 shots, by name.** `place-or-vehicle`, `person-at-work` (with consent), `work-in-progress` (close up), `finished-job`, `tool-or-material` (behind the signature) and `texture-detail` (grain, metal, flour, fabric). The full wording is in 1B. Why: these six cover proof, people, place and the signature. (review)
- **Landscape and portrait.** Ask for each shot both ways. Why: wide screens need landscape and phones need portrait, and neither crops well into the other. (review)
- **Light and clutter.** Ask for daylight, a wiped lens, no flash, a tidy background and the phone held steady, taken at the highest quality the phone offers. Why: those four things matter more than any camera. (review)
- **Send the originals.** Ask for the original files by email, cloud link or cable, not a messaging app copy. Why: apps shrink pictures and strip detail. (review)
- **Consent for people.** Get a yes in writing from anyone recognisable, and record it in `proof`. Why: a person in a photo can ask for it to come down. (review)
- **Deadline and fallback.** Say when the photos are needed and what the page will do without them (see No-photo builds). Why: the build must not wait forever. (review)
- **Every waiting slot is marked and removed.** A framed slot waiting for a client photo carries `data-pending-photo="<shot name>"`, and the attribute goes when the photo arrives. A live site still holding one is flagged. Why: a labelled hole on a live page tells every visitor the site is unfinished. [check: tell-pending-photo]
- **No empty picture box on the first screen.** A figure, picture or photo-named box in scene 1 must hold an image, words or a painted background. A promised photo that has not arrived goes in a captioned `data-pending-photo` slot, never a blank frame. Why: a blank frame in the first second reads as a broken page, and it is the first thing a reviewer sees. [check: tell-hero-empty-box]

## No-photo builds

Pick one, record it in the storyboard, and make it carry the first screen. Each is built from the client's real things, not from a library.

- **Typographic poster.** The headline or one line of the client's own words at poster size (hero id `type-poster`, 1Q). Why: a strong line is evidence too. (review)
- **Labelled diagram of the real thing.** A line drawing of what the client works on, with real labels as text (hero id `diagram`). Why: it explains the work and nobody else owns the drawing. (review)
- **Route or process drawn.** The client's real round, steps or zones as a simple SVG with text labels. Why: it shows the business at work without a single photo. (review)
- **Texture field from the client's real material.** A scan or macro of their grain, weave or paint, kept quiet and static, with the text on a solid panel. Why: it is theirs and costs a few KB. (review)
- **The client's real document rebuilt in HTML.** Their price sheet, order slip or job ticket, set as live text. Why: it is evidence and it is readable. (review)
- **A photo slot is a framed box, never a placeholder picture.** Give it the final aspect ratio, a plain border, a caption naming the shot ("Needed: finished-job") and `data-pending-photo="finished-job"`. Why: the layout is tested at its real shape and nothing pretends to be a photo. (review)
- **No clip-art.** If an icon set search for the trade name returns it, it is clip-art: generic dogs, houses, wrenches, tooth outlines, initials in circles, emoji. Why: it is what every other site of that trade already has. (review)

## Image pipeline

- **Convert with what is installed.** Use any installed tool (a command line image tool, a desktop app, a build step). Do not require a download. If none exists, say so and use the original files at a sensible size. Why: nothing here should block the build. (review)
- **Three widths.** Write each image at 3 widths, such as 480, 960 and 1600 pixels, and list them in `srcset` with an honest `sizes`. Why: a phone should not fetch a desktop picture. (review)
- **Modern format with fallback.** Prefer AVIF, then WebP, with a JPEG or PNG fallback inside `picture`. Why: smaller files and every browser still works. (review)
- **Weights.** Keep each image under `budgets.imageKb` and the hero under `budgets.heroImageKb`, and let the checker's budget rule flag any that go over (see 1K). Why: pictures are the largest part of most pages. (review)
- **Strip metadata.** Remove location, camera and owner data from every file before publishing. Phone photos carry the GPS position of where they were taken, and a home business may list `address: not public`. Why: a photo can give away a private address. (review)
- **Record it.** Set `metadataStripped` to true in `images` and write "image metadata stripped: yes" in the handoff, or say no and why. Why: the owner must know it was done. (review)
- **Sensible names.** Name files for what they show (`brake-service-bay.avif`), not `IMG_4021`. Why: names help search and help you. (review)
- **Hero first.** The hero image is the page's largest image and the first thing loaded: no lazy loading, high fetch priority, width and height set (see 1K). Why: a slow hero is the main reason a page feels slow. (review)
- **Everything else lazy.** Images below the first screen load lazily, with dimensions set so nothing jumps. Why: the page should not pay for pictures nobody has scrolled to. (review)
- **Dimensions always.** Every `img` has `width` and `height` attributes (or an aspect ratio in CSS). Why: the browser reserves space and the page does not shift. (review)
- **Keep the original.** Store the full size original outside the publish folder. Why: you cannot enlarge a small copy later. (review)

## Photo use

- **Large or cut.** A photo is shown at 6 or more grid columns wide and at 440px or wider on desktop, or it is cut. A tiny photo looks like a thumbnail and proves nothing. Why: a picture is evidence only when it can be read. (review)
- **Text on a photo.** Put words over a photo only on a calm area, behind a scrim that holds the text at 4.5:1 or higher against the brightest patch beneath it. Why: text over a busy picture cannot be read. (review)
- **One treatment per site.** Use one crop style, one corner radius, one color treatment and one border or shadow method for all photos. Why: mixed treatments look pasted. (review)
- **Real crops.** Crop for the story (the hands, the finished edge), not for symmetry. Set `object-position` so the subject is never cut off at any width. Why: automatic crops cut off faces and tools. (review)
- **Captions when informative.** Add a caption only when it gives a place, a job, a date or who is in it. Never write "Our team hard at work". Why: a caption that adds nothing is filler. (review)
- **Before and after.** Show both pictures from the same spot and light, label them, and use a plain `range` input for any slider so the keyboard works. Why: sliders built from divs cannot be used without a mouse. (review)
- **Gallery size.** A gallery has at most 12 images on the page, picked by the owner, with a link to more if there are more. Why: a long grid slows the page and hides the best ones. (review)
- **Faces and consent.** Do not crop away a person's eyes or show a child without a parent's written consent. Why: it protects both the person and the client. (review)

## Markup

- **srcset and sizes.** Use `srcset` with width descriptors and a `sizes` value that matches the layout at each breakpoint, for example `(min-width: 60rem) 50vw, 100vw`. Why: a wrong `sizes` makes the browser fetch the biggest file. (review)
- **Art direction.** Use `picture` with different crops for phone and desktop when the subject would be lost at small size. Why: a wide shot shrunk to a phone shows nothing. (review)
- **Aspect ratio.** Set `aspect-ratio` in CSS for image frames and `object-fit: cover` where cropping is intended. Why: stable frames prevent layout shift. (review)
- **Decoding.** Add `decoding="async"` to images below the first screen. Why: it keeps the main thread free for scrolling. (review)
- **Background images.** Use CSS background images only for decoration. Anything that carries meaning is an `img` with alt text. Why: backgrounds cannot be described to assistive tools or loaded with priority hints. (review)
- **No hotlinks.** Host every image on the site itself. Why: a picture on another site can vanish, change or track visitors. (review)
- **Dark mode.** If the site has a dark scene, check each photo and logo on it, and supply a light logo variant when needed. Why: a dark logo disappears on dark paper. (review)
- **Forced colors.** Meaningful SVGs use `currentColor` so they remain visible in Windows high contrast themes. Why: fixed colors can vanish (see 1J). (review)

## Using images by job

- **Call and visit jobs.** Show the place, the sign and the person who answers the phone near the action. Why: a face and a front door lower the fear of calling or turning up. (review)
- **Quote and book jobs.** Show finished work with the job type and town in the caption, then the action. Why: the visitor wants to see the same kind of job as theirs. (review)
- **Buy jobs.** Show the real product from more than one side, at a scale that lets the buyer judge it, with the price beside it. Why: buyers compare details. (review)
- **Read and portfolio jobs.** Let the work lead and keep chrome light. Give each piece its date, its client with permission and its role. Why: context makes a portfolio credible. (review)
- **Honest empty case.** If the client has no photos yet, ship a no-photo build and record "photos pending" in Known gaps, then swap them in later. Why: the site can launch and improve. (review)

## Alt text

- **Describe the purpose.** Alt says what the image shows in the context of the page, in a short sentence: "Technician replacing a bike's rear derailleur". Leave `alt=""` for pure decoration. Why: people who cannot see the picture still need the point of it. [check: a11y-img-alt]
- **Not a caption.** Alt text is not the caption and not a keyword list. Do not start with "image of". Why: screen readers already say it is an image. (review)
- **Facts appear as text too.** A price list, hours or phone number seen only in a picture must also be in the page text. Why: pictures cannot be searched, copied or read to some people. (review)
- **No text baked in.** Do not put headings, prices or the phone number into an image. If a sign is the point, give its words in the alt and the page text. Why: text in an image does not scale, translate or read aloud. (review)
- **Length.** Aim for 125 characters or fewer, and move a long description into the page text. Why: long alt text is skipped. (review)
- **Linked images.** If an image is the only content of a link, the alt names where the link goes. Why: the link would otherwise have no name (see 1J). (review)
- **Complex pictures.** For a chart or a diagram, give a text version beside it. Why: the data must reach everyone. (review)

## Icons

- **One set, one stroke.** Pick one icon set with one stroke width and one corner style, used at 16, 20 and 24px only. Why: mixed icons look careless. (review)
- **Inline SVG, currentColor.** Draw icons as inline SVG with `fill` or `stroke` set to `currentColor`, so color, dark mode and forced colors all work. Why: images of icons cannot follow the theme. (review)
- **Hide the decorative.** An icon beside text gets `aria-hidden="true"`. An icon that stands alone gets a text name (an `aria-label` or visually hidden text). Why: unnamed icon buttons cannot be used by voice or screen reader (see 1J). (review)
- **Never emoji.** Emoji are not icons. They change per device, cannot take the site's color and read as filler. Use a real icon, a photo or plain text. Why: emoji as bullets and card icons are the most common machine tell. [check: tell-emoji-icons]
- **Icons support words.** Do not rely on an icon alone for meaning, except for a few that everyone knows (a magnifier, a phone, a menu with a label nearby). Why: icons are guessed, words are read. (review)
- **No icon on every row.** A list of services with an icon on each row is a template tell. Use an icon only where it adds meaning. Why: decoration repeated is noise. (review)
- **Size with the text.** Size icons in `em` or `rem` so they scale with the text and zoom. Why: fixed pixel icons stay small at 200% zoom. (review)

## Logos

- **The client's own SVG.** Use the client's supplied vector logo or ask for it. Never redraw or recolor a logo without permission. Why: the logo belongs to the client. (review)
- **Clear space and size.** Leave clear space equal to the logo's height on each side and keep a version that reads at 120px wide. Why: a squeezed logo looks cheap. (review)
- **Fallback.** If the client has no logo, set the business name in the site's display type and say so; do not invent a mark. Why: an invented logo is a brand decision the client did not make. (review)
- **Client logos need proof.** Logos of customers or partners on the page need permission recorded in `proof` (see 1H). Why: using a logo without permission is a claim and a risk. (review)

## Video

- **Muted loop only for atmosphere.** A background or hero video is muted, looped, `playsinline`, has a `poster` and is 2.5 MB or less per 10 seconds, within `budgets.videoKb`. Why: video is the heaviest thing on a page. [check: perf-video]
- **A pause control.** Anything that moves for more than 5 seconds has a visible pause button, and the video stays still for visitors who ask for less motion (see 1F and 1J). Why: moving content can distract or make people unwell. (review)
- **Real footage.** Use the client's own video. Do not use stock footage to stand in for their work. Why: see the priority ladder. (review)
- **Don't autoplay with sound.** Sound starts only when the visitor presses play. Why: a surprise sound makes people leave. (review)
- **Captions.** A video with speech has captions or a transcript. Why: many people watch muted. (review)
- **Facade for embeds.** Show a poster image with a play button and load the embed only on press. Why: a video embed can add several hundred kilobytes before anyone presses play. (review)

## Texture and decoration

- **Texture is quiet and static.** A grain or paper texture sits at opacity 0.08 or lower, does not move, and never sits under body text. Why: texture is mood, not content. (review)
- **Gradients and blobs.** Do not add abstract blobs, mesh gradients or glow orbs to fill space. Use the client's real material, a photo or plain space. Why: they are what a template does when it has nothing to say. (review)
- **Illustrations need a source.** A commissioned or owned illustration set is fine and gets its licence logged. Do not mix illustration styles on one page. Why: licence and style both matter. (review)
- **Dark overlays.** An overlay on a photo is a scrim for contrast, not a mood filter, and stays under 60% opacity unless text needs more. Why: a heavy overlay hides the evidence. (review)
- **Fixture images.** Images for demos are marked as demo files and never ship on a live client page. Why: a demo picture on a live page is a false claim. (review)
