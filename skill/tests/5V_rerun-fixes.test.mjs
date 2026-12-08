// 5V_rerun-fixes.test.mjs
// Purpose: tests for the fixes that came out of the sameness re-run: gaps, registry default, family cooldown, repeat rule, credential rule, tokens and method text.
// Copyright 2026 Malik Baptiste. MIT License.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeCtx, cleanCtx, runRule, expectFinding, expectNone } from './5A_helpers.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const CHECK = path.join(ROOT, 'scripts', 'milkcheck');
const imp = (p) => import(pathToFileURL(p).href);
const sig = await imp(path.join(ROOT, 'scripts', '4A_signature.mjs'));
const extract = await imp(path.join(ROOT, 'scripts', '4C_extract.mjs'));
const engine = await imp(path.join(CHECK, '3A_milkcheck.mjs'));
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const lines = (rel) => read(rel).split('\n').length - 1;
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'md5v-'));
const page = (body, head = '') => '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Cedar Row Bakery</title>\n' + head + '</head>\n<body>\n' + body + '\n</body>\n</html>\n';
const run = (id, files, extra = {}) => {
  const ctx = makeCtx({ files, ...extra });
  try { return runRule(id, ctx); } finally { cleanCtx(ctx); }
};

// ------------------------------------------------------------ 4A

test('gaps text mode survives string generic values and works with no design file', () => {
  const dir = tmp();
  const axes = path.join(dir, 'axes.json');
  fs.writeFileSync(axes, JSON.stringify({ generic: { nav: 'logo-links-button', cta: 'button-or-call', hero: ['split-even'] } }));
  const reg = path.join(dir, 'r.json');
  const r = sig.run(['gaps', '--registry', reg, '--axes', axes], { cwd: dir });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /no design file found/);
  assert.match(r.out, /nav: logo-links-button/);
  assert.match(r.out, /closest existing site: none registered/);
  assert.equal(sig.loadAxesData(axes).generic.nav.length, 1, 'string generics become lists');
  assert.ok(Array.isArray(sig.loadAxesData().generic.nav), 'shipped axis file holds lists');
});

test('gaps accepts a design whose axes are still markers', () => {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, '.milkdesign'));
  fs.copyFileSync(path.join(ROOT, 'templates', '2A_milkdesign.template.json'), path.join(dir, '.milkdesign', '0B_milkdesign.json'));
  const r = sig.run(['gaps', '--registry', path.join(dir, 'r.json')], { cwd: dir });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /unused axis values:/);
  assert.doesNotMatch(r.out, /no design file found/);
});

test('default registry is registry.json in the owner home folder, with the old name as a fallback', () => {
  const home = tmp();
  const saved = process.env.HOME;
  const savedProfile = process.env.USERPROFILE;
  process.env.HOME = home;
  process.env.USERPROFILE = home;
  try {
    assert.equal(path.basename(sig.defaultRegistryFile()), 'registry.json');
    fs.mkdirSync(path.join(home, '.milkdesign'));
    fs.writeFileSync(path.join(home, '.milkdesign', '1A_portfolio.json'), '{"entries":[]}');
    assert.equal(path.basename(sig.defaultRegistryFile()), '1A_portfolio.json');
    fs.writeFileSync(path.join(home, '.milkdesign', 'registry.json'), '{"entries":[]}');
    assert.equal(path.basename(sig.defaultRegistryFile()), 'registry.json');
  } finally {
    if (saved === undefined) delete process.env.HOME; else process.env.HOME = saved;
    if (savedProfile === undefined) delete process.env.USERPROFILE; else process.env.USERPROFILE = savedProfile;
  }
});

const AX = { paper: 'light-cool', display: 'mono', body: 'mono-text', accent: 'blue', hero: 'price-lead', nav: 'bottom-dock', cta: 'sticky-bar', headingAlign: 'centered', width: 'offset-grid', rhythm: 'crescendo', close: 'quiet-footer', sequence: ['price-set', 'big-line', 'map-and-towns', 'strip'] };
const design = (slug, family, trade = 'florist') => ({ project: { slug, trade }, axes: AX, signature: { family, firstScreen: 'x' } });
const entry = (slug, family, axes = AX, fingerprint) => ({ slug, trade: 'x', family, axes, ...(fingerprint ? { fingerprint } : {}) });

test('family cooldown: the same signature family may not repeat among the last 3 registered sites', () => {
  const axesData = sig.loadAxesData();
  assert.equal(axesData.limits.familyCooldown, 3);
  const mkAxes = (i) => ({ ...AX, paper: ['dark-neutral', 'mid-tone', 'soaked', 'dark-tinted'][i], hero: ['photo-stack', 'diagram', 'map-lead', 'texture-field'][i], nav: ['phone-strip', 'side-rail', 'index-row', 'menu-sheet'][i], cta: ['inline-form', 'split-choice', 'block-button', 'text-link-arrow'][i], sequence: [['gallery-run', 'comparison'], ['process-line'], ['before-after'], ['form-panel']][i].concat(['x', 'y', 'z', 'w']).slice(0, 4) });
  const reg = { entries: [entry('a', 'measured-rule', mkAxes(0)), entry('b', 'number-system', mkAxes(1)), entry('c', 'signage', mkAxes(2)), entry('d', 'edge-and-cut', mkAxes(3))] };
  const kinds = (fam) => sig.check(design('new', fam), reg, axesData).conflicts.filter((c) => c.kind === 'family-cooldown').map((c) => c.with);
  assert.deepEqual(kinds('edge-and-cut'), ['d']);
  assert.deepEqual(kinds('signage'), ['c']);
  assert.deepEqual(kinds('number-system'), ['b']);
  assert.deepEqual(kinds('measured-rule'), [], 'a family four sites back is allowed again');
  assert.deepEqual(kinds('surface-texture'), []);
  assert.deepEqual(sig.gaps(design('new', 'x'), reg, axesData).recentFamilies.map((r) => r.family), ['number-system', 'signage', 'edge-and-cut']);
});

test('tic note: underlined links and period headlines on the last 3 sites and this one', () => {
  const axesData = sig.loadAxesData();
  const fp = { linkStyle: 'underline', h1End: 'period' };
  const reg = { entries: ['a', 'b', 'c'].map((s) => entry(s, 'f-' + s, AX, fp)) };
  const d = design('new', 'fresh');
  const same = sig.check(d, reg, axesData, { fingerprint: { ...fp } });
  assert.equal(same.notes.length, 2);
  assert.match(same.notes.join('\n'), /underlined links/);
  assert.match(same.notes.join('\n'), /period/);
  const differs = sig.check(d, reg, axesData, { fingerprint: { linkStyle: 'plain', h1End: 'other' } });
  assert.equal(differs.notes.length, 0);
  assert.equal(sig.check(d, { entries: reg.entries.slice(1) }, axesData, { fingerprint: { ...fp } }).notes.length, 0, 'needs 3 earlier sites');
});

test('fingerprint reads link style and headline ending from the built page', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'index.html'), page('<main><h1>We mend sails.</h1><p>Hello there</p></main>', '<style>a { text-decoration: none; }</style>\n'));
  const fp = sig.fingerprintSite(dir);
  assert.equal(fp.linkStyle, 'plain');
  assert.equal(fp.h1End, 'period');
  fs.writeFileSync(path.join(dir, 'index.html'), page('<main><h1>Sails mended from $60</h1></main>'));
  const fp2 = sig.fingerprintSite(dir);
  assert.equal(fp2.linkStyle, 'underline');
  assert.equal(fp2.h1End, 'other');
});

// ------------------------------------------------------------ checker rules

test('copy-credential-template catches the sentence when a short label is the first paragraph', () => {
  const credential = '<p>Marcus has repaired sails for 12 years in a small loft on the quay.</p>';
  const withLabel = page('<main><section><h1>Mended well</h1><p>REPORT CARD</p>' + credential + '</section></main>');
  expectFinding(run('copy-credential-template', { 'index.html': withLabel }), 'copy-credential-template');
  const clean = page('<main><section><h1>Mended well</h1><p>REPORT CARD</p><p>Sails mended from $60, quoted by phone in five minutes.</p></section></main>');
  expectNone(run('copy-credential-template', { 'index.html': clean }), 'copy-credential-template');
});

test('tell-eyebrow skips a label inside the data-signature element', () => {
  const css = '<style>.tag { text-transform: uppercase; letter-spacing: 0.12em; }</style>\n';
  const label = '<main><div %s><p class="tag">Order slip</p><h2>Today</h2></div></main>';
  expectFinding(run('tell-eyebrow', { 'index.html': page(label.replace('%s', ''), css) }), 'tell-eyebrow');
  expectNone(run('tell-eyebrow', { 'index.html': page(label.replace('%s', 'data-signature'), css) }), 'tell-eyebrow');
});

test('tell-repeat-first-screen fires on 3 or more identical strings of 8+ characters', () => {
  const hours = 'Tue to Sat, 8 am to 5 pm';
  const row = '<li>' + hours + '</li>';
  const three = page('<main><section><h1>Sails mended</h1><ul>' + row + row + row + '</ul></section></main>');
  const hits = expectFinding(run('tell-repeat-first-screen', { 'index.html': three }), 'tell-repeat-first-screen');
  assert.match(hits[0].message, /3 times/);
  assert.equal(hits[0].evidence, hours);
  expectNone(run('tell-repeat-first-screen', { 'index.html': page('<main><section><h1>Sails mended</h1><ul>' + row + row + '</ul></section></main>') }), 'tell-repeat-first-screen');
  const short = '<li>Open</li>';
  expectNone(run('tell-repeat-first-screen', { 'index.html': page('<main><section><h1>Sails</h1><ul>' + short + short + short + short + '</ul></section></main>') }), 'tell-repeat-first-screen');
  const hidden = '<li aria-hidden="true">' + hours + '</li>';
  expectNone(run('tell-repeat-first-screen', { 'index.html': page('<main><section><h1>Sails</h1><ul>' + row + hidden + hidden + '</ul></section></main>') }), 'tell-repeat-first-screen');
  const later = '<main><section><h1>Sails mended</h1><p>Intro</p></section><section><h2>Later</h2><ul>' + row + row + row + '</ul></section></main>';
  expectNone(run('tell-repeat-first-screen', { 'index.html': page(later) }), 'tell-repeat-first-screen');
});

test('tell-repeat-first-screen is a low sameness suggestion with --explain text', async () => {
  const ctx = await imp(path.join(CHECK, '3E_context.mjs'));
  const rule = ctx.loadRegistry().rules.find((r) => r.id === 'tell-repeat-first-screen');
  assert.equal(rule.category, 'tells');
  assert.equal(rule.tier, 'suggestion');
  assert.equal(rule.priority, 'low');
  assert.equal(rule.group, 'sameness');
  assert.ok(rule.ref.startsWith('1Q_skeleton.md#'));
  const anchor = rule.ref.split('#')[1];
  const slug = (h) => h.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/\s+/g, '-');
  const heads = read('references/1Q_skeleton.md').split('\n').filter((l) => /^## /.test(l)).map((l) => slug(l.slice(3)));
  assert.ok(heads.includes(anchor), 'ref anchor exists in 1Q');
  const r = await engine.run(['--explain', 'tell-repeat-first-screen']);
  assert.equal(r.code, 0);
  assert.match(r.out, /title: Same text repeated on the first screen/);
  assert.match(r.out, /fix: /);
  assert.match(r.out, /reference: references\/1Q_skeleton\.md#hero-compositions/);
  assert.equal((read('references/1Q_skeleton.md').match(/\[check: tell-repeat-first-screen\]/g) || []).length, 1);
});

// ------------------------------------------------------------ 4C

test('4C tokens ignore colour words inside font names', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'index.html'), page('<h1>Hi</h1>', '<link rel="stylesheet" href="a.css">\n'));
  fs.writeFileSync(path.join(dir, 'a.css'), ':root { --font-display: "Crimson Pro", Georgia, serif; --font-body: "Tomato Grotesk", sans-serif; --accent: #2a5d8f; --paper: #faf7f0; }\nbody { font-family: "Coral Sans", system-ui; color: #1b1b1b; }\n');
  const t = extract.extractTokens(dir);
  const hexes = JSON.stringify(t.colors || t.color || t);
  assert.doesNotMatch(hexes, /dc143c/i, 'crimson stays out');
  assert.doesNotMatch(hexes, /ff6347/i, 'tomato stays out');
  assert.doesNotMatch(hexes, /ff7f50/i, 'coral stays out');
  assert.match(hexes, /2a5d8f/i);
});

// ------------------------------------------------------------ method text

test('method text: the re-run items are written down where builders will read them', () => {
  const skill = read('SKILL.md');
  for (const needle of ['~/.milkdesign/registry.json', '0A_MILKDESIGN.md', '0E_client-summary.md', 'llms|jsonld|facts', 'jsonld --into', '--explain <rule-id>', '4B_axes.json', '555-0100 to 555-0199', 'project.fixture: true', '[needs: domain]', 'self-run', 'font files', 'tel:', 'host form attribute']) {
    assert.ok(skill.includes(needle), 'SKILL.md mentions ' + needle);
  }
  const pj = JSON.parse(read('0D_product.json'));
  assert.ok(pj.verbs.ready.loads.includes('templates/2H_privacy-outline.template.md'));
  assert.ok(read('references/1B_signature.md').includes('Spent-on-filler test'));
  assert.ok(/living, particular/.test(read('references/1B_signature.md')));
  const q = read('references/1Q_skeleton.md');
  assert.ok(q.includes('display: inline'), '1Q run-in markup');
  assert.ok(q.includes('390x844') && q.includes('first field'), '1Q form-lead on a phone');
  assert.ok(q.split('data-pending-photo').length >= 3, '1Q points form-lead and proof-lead at the pending photo slot');
  assert.ok(/Link treatment varies by site/.test(q));
  assert.ok(/Punctuation is a choice/.test(read('references/1H_copy.md')));
  assert.ok(/ambiguous/.test(read('references/1H_copy.md')));
  assert.ok(/No backend yet/.test(read('references/1G_states-forms.md')));
  assert.ok(/job\.action. format/.test(read('references/1M_page-jobs.md')));
  assert.ok(read('references/1A_direction.md').includes('leave `competitors` as an empty list'));
  assert.ok(read('references/1O_build-sheet.md').includes('.sr-only'));
  assert.ok(read('references/1C_typography.md').includes('No network, no font files'));
});

test('caps and load budgets still hold', () => {
  const caps = { 'SKILL.md': [200, 220], 'references/1B_signature.md': [0, 180], 'references/1Q_skeleton.md': [0, 160], 'references/1H_copy.md': [0, 155], 'references/1M_page-jobs.md': [0, 120], 'references/1O_build-sheet.md': [0, 165] };
  for (const [f, [lo, hi]] of Object.entries(caps)) assert.ok(lines(f) >= lo && lines(f) <= hi, f + ' is ' + lines(f));
  const pj = JSON.parse(read('0D_product.json'));
  for (const [verb, v] of Object.entries(pj.verbs)) {
    const total = lines('SKILL.md') + v.loads.reduce((a, f) => a + lines(f), 0);
    assert.ok(total <= 700, verb + ' loads ' + total);
  }
});

// ------------------------------------------------------------ hero rotation and empty hero box

const HERO_PAGE = (hero) => page('<header><a href="/">Home</a></header>\n<main>\n<section>\n' + hero + '\n<h1>Cedar Row Bakery</h1>\n<p>Bread every morning.</p>\n</section>\n</main>');

test('hero cooldown: the same hero type may not repeat among the last 2 registered sites', () => {
  const axesData = sig.loadAxesData();
  assert.equal(axesData.limits.heroCooldown, 2);
  const mk = (i, hero) => ({ ...AX, hero, paper: ['dark-neutral', 'mid-tone', 'soaked'][i], nav: ['phone-strip', 'side-rail', 'index-row'][i], cta: ['inline-form', 'split-choice', 'block-button'][i], sequence: [['gallery-run', 'comparison', 'a', 'b'], ['process-line', 'c', 'd', 'e'], ['before-after', 'f', 'g', 'h']][i] });
  const reg = { entries: [entry('a', 'f1', mk(0, 'map-lead')), entry('b', 'f2', mk(1, 'signature-object')), entry('c', 'f3', mk(2, 'photo-stack'))] };
  const withHero = (hero) => sig.check({ project: { slug: 'new', trade: 'florist' }, axes: { ...AX, hero }, signature: { family: 'fresh', firstScreen: 'x' } }, reg, axesData).conflicts.filter((c) => c.kind === 'hero-cooldown').map((c) => c.with);
  assert.deepEqual(withHero('photo-stack'), ['c']);
  assert.deepEqual(withHero('signature-object'), ['b']);
  assert.deepEqual(withHero('map-lead'), [], 'three sites back is allowed again');
  assert.deepEqual(withHero('type-poster'), []);
  assert.deepEqual(sig.gaps(design('new', 'x'), reg, axesData).recentHeroes.map((r) => r.hero), ['signature-object', 'photo-stack']);
});

test('hero rotation guidance is written down in the skeleton and signature references', () => {
  assert.match(read('references/1Q_skeleton.md'), /Rotate the hero type from site to site/);
  assert.match(read('references/1Q_skeleton.md'), /hero-cooldown/);
  assert.match(read('references/1B_signature.md'), /heroCooldown/);
});

test('tell-hero-empty-box is a block and fires on empty photo boxes in the first screen', () => {
  const rule = JSON.parse(read('scripts/milkcheck/3O_rules.json')).rules.find((r) => r.id === 'tell-hero-empty-box');
  assert.equal(rule.tier, 'block');
  assert.equal(rule.exact, true);
  const fires = (hero) => run('tell-hero-empty-box', { 'index.html': HERO_PAGE(hero) }).length;
  assert.equal(fires('<figure class="hero-photo"></figure>'), 1);
  assert.equal(fires('<div class="photo-frame">   </div>'), 1);
  assert.equal(fires('<picture></picture>'), 1);
  assert.equal(fires('<img src="" alt="Cedar Row shopfront">'), 1);
  assert.equal(fires('<div class="hero-image"><span></span></div>'), 1);
});

test('tell-hero-empty-box stays quiet on real photos, captions, painted boxes and decoration', () => {
  const fires = (hero, css = '') => run('tell-hero-empty-box', { 'index.html': HERO_PAGE(hero).replace('</head>', css ? '<style>' + css + '</style></head>' : '</head>') }).length;
  assert.equal(fires('<figure><img src="loaf.jpg" alt="A loaf"></figure>'), 0);
  assert.equal(fires('<figure class="hero-photo"><figcaption>Shot needed: the oven at 6 am</figcaption></figure>'), 0);
  assert.equal(fires('<div class="hero-photo"></div>', '.hero-photo { background-image: url(loaf.jpg); }'), 0);
  assert.equal(fires('<div class="photo" style="background: url(a.jpg)"></div>'), 0);
  assert.equal(fires('<div class="glow" aria-hidden="true"></div>'), 0);
  assert.equal(fires('<div class="hero-art"><svg width="10" height="10"></svg></div>'), 0);
  assert.equal(fires('<picture><source srcset="a.webp"><img src="a.jpg" alt="x"></picture>'), 0);
});

test('tell-hero-empty-box only looks at the first screen', () => {
  const body = '<header><a href="/">Home</a></header>\n<main>\n<section><h1>Cedar Row Bakery</h1><p>Bread.</p></section>\n<section><figure class="gallery-photo"></figure></section>\n</main>';
  assert.equal(run('tell-hero-empty-box', { 'index.html': page(body) }).length, 0);
});
