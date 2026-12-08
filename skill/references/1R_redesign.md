# 1R Redesign: keep what the old site earned, change what it looks like

Load when: running `milk redesign <path>` or rebuilding a site that already has traffic.

A rebuild is a promise to keep everything the old site earned: its links, forms, rankings and phone calls. The old look is not part of that promise.

## Steps, in order

1. Record the ledger before touching anything: `4C ledger` writes every page URL, link, form field, anchor id, tel and mailto link, meta tag and analytics id.
2. Pull the tokens the old site actually uses: `4C tokens`. Brand colors come from here, not memory.
3. Write the keep list with the owner: logo, name styling, phone number, certifications, any copy that is legally or emotionally fixed.
4. Run `milk start`, `milk signature` and `milk storyboard` as for a new site, using the ledger as the fact source.
5. Build.
6. Run `4C compare`. It must show 0 missing links, form names, anchor ids, tel and mailto links, meta titles and descriptions, and analytics ids.
7. Every old page URL must be live on the new site or listed in `redirects`. Anything else needs the owner's written approval for removal.

## Rules

- **Compare is the finish line.** A redesign is not ready while `4C compare` lists anything missing, unless the owner approved that removal in writing. Why: lost links and form names are silent revenue loss. (review)
- **Keep what ranks.** Do not rename slugs, titles or headings that bring traffic without a redirect and a reason. Why: a prettier site that vanishes from search is a worse site. (review)
- **Redirects are data.** List every changed URL in `redirects` in the design file before launch. Why: the design file is the one place a handoff reader will look. (review)
- **Do not inherit the old skeleton.** Read the old site as evidence of the client's world, then choose the 8 skeleton values fresh (1Q). A new coat on the old layout is a reskin. Why: the old layout is usually a template too. (review)
- **Compare skeletons before the build.** Write the old site's hero, nav, CTA, heading alignment and width next to the new plan. Change at least hero, nav and CTA, unless the owner keeps one in writing. Why: owners say "fresh" and mean "different". (review)
- **Keep the facts, not the sentences.** Old copy carries real facts and search wording; carry those over and rewrite the rest. Why: the old voice is often a template voice. (review)
- **Show the old site's proof first.** Reviews, licences and photos the old site earned go into `proof` with sources before anything is dropped. Why: old proof is the cheapest proof there is. (review)
- **Redirect map goes to the owner with the handoff.** Say how many URLs moved and how many are gone. Why: the owner decides what is lost. (review)
