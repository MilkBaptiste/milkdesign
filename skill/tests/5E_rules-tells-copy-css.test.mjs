// 5E_rules-tells-copy-css.test.mjs
// Purpose: firing and clean tests for the 36 tells, copy and css rules (3F, 3G, 3J) and the word lists (3N).
// Copyright 2026 Malik Baptiste. MIT License.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeCtx, cleanCtx, runRule, expectFinding, expectNone } from './5A_helpers.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIX = path.join(HERE, 'fixtures');
const EN = String.fromCharCode(0x2013);
const EM = String.fromCharCode(0x2014);

function fx(name) {
  return fs.readFileSync(path.join(FIX, name), 'utf8').split('{{EM}}').join(EM).split('{{EN}}').join(EN);
}

function ctxOf(names, extra = {}) {
  const files = {};
  for (const n of names) files[n] = fx(n);
  return makeCtx({ files, ...extra });
}

const PAGE = (body, head = '') => '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>T</title>\n' + head + '</head>\n<body>\n' + body + '\n</body>\n</html>\n';

const registry = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'scripts', 'milkcheck', '3O_rules.json'), 'utf8'));
const MINE = registry.rules.filter((r) => ['3F', '3G', '3J'].includes(r.module)).map((r) => r.id);

// ------------------------------------------------------------ structure

test('1. exactly the 36 ids are implemented', async () => {
  const mods = await Promise.all([
    import('../scripts/milkcheck/3F_rules-tells.mjs'),
    import('../scripts/milkcheck/3G_rules-copy.mjs'),
    import('../scripts/milkcheck/3J_rules-css.mjs'),
  ]);
  const ids = mods.flatMap((m) => m.rules.map((r) => r.id));
  assert.equal(ids.length, 36);
  assert.deepEqual([...ids].sort(), [...MINE].sort());
  assert.equal(new Set(ids).size, 36);
});

// ------------------------------------------------------------ tells

test('2. tells fire on the fire fixture with lines', () => {
  const ctx = ctxOf(['5M_tells-fire.html', '5M_tells-fire.css']);
  const run = (id) => runRule(id, ctx);
  expectFinding(run('tell-default-skeleton'), 'tell-default-skeleton', 11);
  expectFinding(run('tell-default-face'), 'tell-default-face', 1);
  expectFinding(run('tell-gradient-text'), 'tell-gradient-text', 5);
  expectFinding(run('tell-glow'), 'tell-glow', 10);
  expectFinding(run('tell-glow'), 'tell-glow', 4);
  expectFinding(run('tell-glass'), 'tell-glass', 11);
  expectFinding(run('tell-side-stripe'), 'tell-side-stripe', 7);
  expectFinding(run('tell-nested-cards'), 'tell-nested-cards', 32);
  expectFinding(run('tell-icon-card-grid'), 'tell-icon-card-grid', 16);
  expectFinding(run('tell-eyebrow'), 'tell-eyebrow', 12);
  expectFinding(run('tell-emoji-icons'), 'tell-emoji-icons', 34);
  expectFinding(run('tell-italic-word'), 'tell-italic-word', 13);
  expectFinding(run('tell-pulse-dot'), 'tell-pulse-dot', 8);
  expectFinding(run('tell-default-palette'), 'tell-default-palette', 5);
  cleanCtx(ctx);
});

test('3. tells stay quiet on the clean fixture', () => {
  const ctx = ctxOf(['5M_tells-clean.html', '5M_tells-clean.css']);
  for (const r of registry.rules.filter((x) => x.module === '3F')) expectNone(runRule(r.id, ctx), r.id);
  cleanCtx(ctx);
});

test('4. tell-default-face: reason and system stacks exempt', () => {
  const css = 'body { font-family: Inter, sans-serif; }\n';
  const html = PAGE('<h1>Hi</h1>', '<link rel="stylesheet" href="a.css">\n');
  let ctx = makeCtx({ files: { 'index.html': html, 'a.css': css } });
  expectFinding(runRule('tell-default-face', ctx), 'tell-default-face', 1);
  cleanCtx(ctx);
  const design = { milkdesign: 1, tokens: { type: { body: { family: 'Inter', reason: 'Matches the printed menu.' } } } };
  ctx = makeCtx({ files: { 'index.html': html, 'a.css': css }, design });
  expectNone(runRule('tell-default-face', ctx), 'tell-default-face');
  cleanCtx(ctx);
  const sys = 'body { font-family: Arial, sans-serif; }\n';
  ctx = makeCtx({ files: { 'index.html': html, 'a.css': sys }, design: { milkdesign: 1, budgets: { fontFiles: 0 } } });
  expectNone(runRule('tell-default-face', ctx), 'tell-default-face');
  cleanCtx(ctx);
  ctx = makeCtx({ files: { 'index.html': html, 'a.css': sys }, design: { milkdesign: 1, budgets: { fontFiles: 2 } } });
  expectFinding(runRule('tell-default-face', ctx), 'tell-default-face', 1);
  cleanCtx(ctx);
});

test('5. tell-default-palette: gradient, literals, token exemption', () => {
  const grad = ':root { --a: 1px; }\n.hero { background: linear-gradient(135deg, #8b5cf6, #06b6d4); }\n';
  let ctx = makeCtx({ files: { 'a.css': grad } });
  expectFinding(runRule('tell-default-palette', ctx), 'tell-default-palette', 2);
  cleanCtx(ctx);
  ctx = makeCtx({ files: { 'a.css': grad }, design: { milkdesign: 1, tokens: { color: { accent: '#8b5cf6' } } } });
  expectNone(runRule('tell-default-palette', ctx), 'tell-default-palette');
  cleanCtx(ctx);
  const lits = '.a { color: #6366f1; }\n.b { border-color: #6366f1; }\n';
  ctx = makeCtx({ files: { 'a.css': lits } });
  expectFinding(runRule('tell-default-palette', ctx), 'tell-default-palette', 1);
  cleanCtx(ctx);
  ctx = makeCtx({ files: { 'a.css': '.a { color: #6366f1; }\n' } });
  expectNone(runRule('tell-default-palette', ctx), 'tell-default-palette');
  cleanCtx(ctx);
});

test('6. tell-default-cluster: warm serif clay, dark glow, rounded violet', () => {
  const warm = ':root { --paper: #faf6ee; --accent: #c96442; --font-display: "Playfair Display", serif; }\n';
  let ctx = makeCtx({ files: { 'a.css': warm } });
  expectFinding(runRule('tell-default-cluster', ctx), 'tell-default-cluster', 1);
  cleanCtx(ctx);
  ctx = makeCtx({ files: { 'a.css': warm.replace('Playfair Display', 'Zilla Slab') } });
  expectNone(runRule('tell-default-cluster', ctx), 'tell-default-cluster');
  cleanCtx(ctx);
  const dark = ':root { --paper: #0a0a0a; --accent: #a3e635; }\n.btn { box-shadow: 0 0 30px #a3e635; }\n';
  ctx = makeCtx({ files: { 'a.css': dark } });
  expectFinding(runRule('tell-default-cluster', ctx), 'tell-default-cluster', 1);
  cleanCtx(ctx);
  const round = ':root { --radius: 16px; }\n.card { box-shadow: 0 4px 12px rgba(0,0,0,0.1); }\n.hero { background: linear-gradient(90deg, #8b5cf6, #3b82f6); }\n';
  ctx = makeCtx({ files: { 'a.css': round } });
  expectFinding(runRule('tell-default-cluster', ctx), 'tell-default-cluster', 3);
  cleanCtx(ctx);
});

test('7. tell-glow and tell-glass variants', () => {
  let ctx = makeCtx({ files: { 'a.css': '.a { filter: drop-shadow(0 0 20px #ff00aa); }\n.b { box-shadow: 0 4px 20px #ff00aa; }\n.c { box-shadow: 0 0 20px rgba(0,0,0,.3); }\n' } });
  const f = runRule('tell-glow', ctx);
  expectFinding(f, 'tell-glow', 1);
  assert.equal(f.length, 1);
  cleanCtx(ctx);
  const glass = '.a { backdrop-filter: blur(4px); }\n.b { backdrop-filter: blur(4px); }\n.c { backdrop-filter: blur(4px); }\n';
  ctx = makeCtx({ files: { 'a.css': glass } });
  expectFinding(runRule('tell-glass', ctx), 'tell-glass', 1);
  cleanCtx(ctx);
  ctx = makeCtx({ files: { 'a.css': glass }, design: { milkdesign: 1, signature: { family: 'surface-texture' } } });
  expectNone(runRule('tell-glass', ctx), 'tell-glass');
  cleanCtx(ctx);
});

test('8. tell-emoji, tell-italic-word, tell-eyebrow edge cases', () => {
  const ctx = makeCtx({ files: { 'index.html': PAGE('<h2>Trademark' + String.fromCharCode(0x2122) + ' notice</h2>\n<h2>Three words here</h2>\n<h1>One <em>two three four</em> word</h1>\n<h1>We <em>really</em> mean it</h1>\n<ul><li>' + String.fromCodePoint(0x1F680) + ' Go</li></ul>') } });
  const em = runRule('tell-emoji-icons', ctx);
  assert.deepEqual(em.map((f) => f.line), [12]);
  const it = runRule('tell-italic-word', ctx);
  assert.deepEqual(it.map((f) => f.line), [10, 11]);
  cleanCtx(ctx);
});

// ------------------------------------------------------------ copy

test('9. copy rules fire on the fire fixture with lines', () => {
  const ctx = ctxOf(['5M_copy-fire.html']);
  const design = null;
  void design;
  const ph = runRule('copy-placeholder', ctx);
  expectFinding(ph, 'copy-placeholder', 12);
  expectFinding(ph, 'copy-placeholder', 13);
  const un = runRule('copy-unproven', ctx);
  expectFinding(un, 'copy-unproven', 18);
  expectFinding(un, 'copy-unproven', 19);
  assert.ok(un.every((f) => f.downgrade), 'no design data downgrades');
  const dash = runRule('copy-dash', ctx);
  for (const line of [5, 7, 14, 22]) expectFinding(dash, 'copy-dash', line);
  const fill = runRule('copy-filler', ctx);
  expectFinding(fill, 'copy-filler', 14);
  assert.ok(fill.some((f) => /seamless/.test(f.message) && /2 times/.test(f.message)));
  expectFinding(runRule('copy-vague-action', ctx), 'copy-vague-action', 16);
  expectFinding(runRule('copy-vague-action', ctx), 'copy-vague-action', 17);
  expectFinding(runRule('copy-generic-heading', ctx), 'copy-generic-heading', 15);
  cleanCtx(ctx);
});

test('10. copy rules stay quiet on the clean fixture', () => {
  const ctx = ctxOf(['5M_copy-clean.html'], { design: { milkdesign: 1, proof: [{ id: 'review-sam', kind: 'review', value: 'x', source: 'x', permission: true }] } });
  for (const r of registry.rules.filter((x) => x.module === '3G')) expectNone(runRule(r.id, ctx), r.id);
  cleanCtx(ctx);
});

test('11. copy-placeholder honours project.fixture', () => {
  const page = PAGE('<p>Mail owner@example.com or call 250 555 0142.</p>');
  let ctx = makeCtx({ files: { 'index.html': page } });
  expectFinding(runRule('copy-placeholder', ctx), 'copy-placeholder', 8);
  cleanCtx(ctx);
  ctx = makeCtx({ files: { 'index.html': page }, design: { milkdesign: 1, project: { fixture: true } } });
  expectNone(runRule('copy-placeholder', ctx), 'copy-placeholder');
  cleanCtx(ctx);
  ctx = makeCtx({ files: { 'index.html': PAGE('<p>Lorem ipsum dolor.</p>') }, design: { milkdesign: 1, project: { fixture: true } } });
  expectFinding(runRule('copy-placeholder', ctx), 'copy-placeholder', 8);
  cleanCtx(ctx);
});

test('12. copy-unproven: proof ids, preview classes, stat strips', () => {
  const design = { milkdesign: 1, proof: [{ id: 'review-sam', kind: 'review', value: 'x', source: 'x', permission: true }], facts: [{ id: 'name', value: 'Shop' }] };
  const body = '<div class="review" data-proof="review-sam">Good.</div>\n<div class="review" data-proof="nope">Fine.</div>\n<div class="review">Bare.</div>\n<div class="preview">Draft.</div>\n<div class="site-preview">Draft two.</div>\n<div data-proof="review-sam"><p>Rated 5 stars</p></div>';
  let ctx = makeCtx({ files: { 'index.html': PAGE(body) }, design });
  const f = runRule('copy-unproven', ctx);
  assert.deepEqual(f.map((x) => x.line).sort((a, b) => a - b), [9, 10]);
  assert.ok(f.every((x) => !x.downgrade));
  cleanCtx(ctx);
  const strip = '<section><h1>Shop</h1>\n<div class="stats"><div>500+ clients</div><div>15 years</div><div>98% happy</div></div></section>';
  ctx = makeCtx({ files: { 'index.html': PAGE(strip) }, design });
  const s = runRule('copy-unproven', ctx);
  expectFinding(s, 'copy-unproven', 9);
  assert.ok(s.every((x) => x.downgrade));
  cleanCtx(ctx);
});

test('13. copy-dash skips data-proof text and fact values', () => {
  const body = '<p data-proof="x">Quote ' + EM + ' kept</p>\n<p>Hours: Mon' + EN + 'Fri</p>\n<p>Plain ' + EM + ' dash</p>';
  const design = { milkdesign: 1, facts: [{ id: 'hours', value: 'Mon' + EN + 'Fri' }] };
  const ctx = makeCtx({ files: { 'index.html': PAGE(body) }, design });
  const d = runRule('copy-dash', ctx);
  assert.deepEqual(d.map((x) => x.line), [10]);
  cleanCtx(ctx);
});

test('14. copy-filler: rebuttal needs two, stock phrases once, proof skipped', () => {
  let ctx = makeCtx({ files: { 'index.html': PAGE('<p>It is not just a shop, it is a home.</p>') } });
  expectNone(runRule('copy-filler', ctx), 'copy-filler');
  cleanCtx(ctx);
  ctx = makeCtx({ files: { 'index.html': PAGE('<p>It is not just a shop, it is a home.</p>\n<p>It is not only a bike, it is a ride.</p>') } });
  expectFinding(runRule('copy-filler', ctx), 'copy-filler');
  cleanCtx(ctx);
  ctx = makeCtx({ files: { 'index.html': PAGE('<p>We are your one-stop shop.</p>\n<blockquote data-proof="a">A seamless fix.</blockquote>') } });
  const f = runRule('copy-filler', ctx);
  expectFinding(f, 'copy-filler', 8);
  assert.equal(f.length, 1);
  cleanCtx(ctx);
});

// ------------------------------------------------------------ css

test('15. css rules fire on the fire fixture with lines', () => {
  const ctx = ctxOf(['5M_css-fire.html', '5M_css-fire.css']);
  expectFinding(runRule('css-root-overflow', ctx), 'css-root-overflow', 3);
  expectFinding(runRule('css-vh-full', ctx), 'css-vh-full', 4);
  expectFinding(runRule('css-tiny-text', ctx), 'css-tiny-text', 5);
  expectFinding(runRule('css-tiny-text', ctx), 'css-tiny-text', 2);
  expectFinding(runRule('css-tight-leading', ctx), 'css-tight-leading', 2);
  expectFinding(runRule('css-tight-leading', ctx), 'css-tight-leading', 9);
  expectFinding(runRule('css-scheme', ctx), 'css-scheme', 2);
  expectFinding(runRule('css-off-token', ctx), 'css-off-token', 7);
  const ug = runRule('css-unguarded-feature', ctx);
  expectFinding(ug, 'css-unguarded-feature', 14);
  expectFinding(ug, 'css-unguarded-feature', 6);
  assert.equal(ug.length, 2, 'field-sizing is unverified in the baseline, so it needs a guard too');
  cleanCtx(ctx);
});

test('16. css rules stay quiet on the clean fixture', () => {
  const ctx = ctxOf(['5M_css-clean.html', '5M_css-clean.css']);
  for (const r of registry.rules.filter((x) => x.module === '3J')) expectNone(runRule(r.id, ctx), r.id);
  cleanCtx(ctx);
});

test('17. css-unguarded-feature honours the three support policies and both guard styles', () => {
  const css = '.a { color: oklch(0.6 0.1 200); }\n.b { animation-timeline: scroll(); }\n.c { field-sizing: content; }\n';
  const lines = (design) => {
    const ctx = makeCtx({ files: { 'a.css': css }, design });
    const f = runRule('css-unguarded-feature', ctx);
    cleanCtx(ctx);
    return f.map((x) => x.line).sort();
  };
  assert.deepEqual(lines(null), [2, 3]);
  assert.deepEqual(lines({ milkdesign: 1, support: { baseline: 'widely' } }), [2, 3]);
  assert.deepEqual(lines({ milkdesign: 1, support: { baseline: 'newly' } }), []);
  assert.deepEqual(lines({ milkdesign: 1, support: { baseline: 'custom', allow: ['scroll-driven-animations', 'field-sizing'] } }), [1]);
  assert.deepEqual(lines({ milkdesign: 1, support: { baseline: 'custom', allow: ['scroll-driven-animations', 'oklch-color-mix', 'field-sizing'] } }), []);
  // guard styles: @supports wrapper, and a fallback declaration in the same rule
  const guarded = '@supports (color: oklch(0 0 0)) { .a { color: oklch(0.6 0.1 200); } }\n.b { color: #c00; color: oklch(0.6 0.1 200); }\n';
  const ctx = makeCtx({ files: { 'a.css': guarded }, design: { milkdesign: 1, support: { baseline: 'custom' } } });
  expectNone(runRule('css-unguarded-feature', ctx), 'css-unguarded-feature');
  cleanCtx(ctx);
  // a verify status counts as limited
  const base = { checked: '2026-11-29', features: [{ id: 'x-feat', name: 'X feature', status: 'verify', since: null, detect: { props: ['x-thing'], values: [], atrules: [], selectors: [], functions: [] }, guard: '@supports (x-thing: 1)', needsGuard: true, fallback: 'none', ref: '1L_modern-css.md#feature-table' }] };
  const c2 = makeCtx({ files: { 'a.css': '.a { x-thing: 1; }\n' }, baseline: base, design: { milkdesign: 1, support: { baseline: 'newly' } } });
  expectFinding(runRule('css-unguarded-feature', c2), 'css-unguarded-feature', 1);
  cleanCtx(c2);
});

test('18. css-off-token with tokens, css-scheme with meta, css-vh-full with svh', () => {
  const design = { milkdesign: 1, tokens: { color: { ink: '#222222', paper: '#faf8f2' } } };
  let ctx = makeCtx({ files: { 'a.css': '.a { color: #222; }\n.b { color: #3a7bd5; }\n.c { color: #fff; }\n' }, design });
  const f = runRule('css-off-token', ctx);
  assert.deepEqual(f.map((x) => x.line), [2]);
  cleanCtx(ctx);
  ctx = makeCtx({ files: { 'a.css': '.a { min-height: 100vh; min-height: 100svh; }\n' } });
  expectNone(runRule('css-vh-full', ctx), 'css-vh-full');
  cleanCtx(ctx);
});

// ------------------------------------------------------------ word lists

test('19. word lists: every key, target sizes, alphabetical, ASCII, no dashes', () => {
  const file = path.join(HERE, '..', 'scripts', 'milkcheck', '3N_wordlists.json');
  const raw = fs.readFileSync(file, 'utf8');
  assert.ok(!/[^\x00-\x7f]/.test(raw), 'ASCII only');
  const words = JSON.parse(raw);
  const keys = ['buzzwords', 'stockPhrases', 'rebuttalPatterns', 'vagueActions', 'genericHeadings', 'skeletonWords', 'overusedFaces', 'trendyFaces', 'systemFaces', 'clusterSerifs', 'frameworkDefaults', 'placeholderPatterns', 'marketingSignupWords', 'consentWords', 'personalFieldHints', 'hostFormAttrs'];
  for (const k of keys) {
    assert.ok(Array.isArray(words[k]) && words[k].length > 0, k + ' is filled');
    const sorted = [...words[k]].sort((a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0));
    assert.deepEqual(words[k], sorted, k + ' is alphabetical');
    assert.equal(new Set(words[k]).size, words[k].length, k + ' has no repeats');
  }
  assert.ok(words.buzzwords.length >= 60 && words.buzzwords.length <= 90);
  assert.ok(words.stockPhrases.length >= 25 && words.stockPhrases.length <= 40);
  assert.ok(words.hostFormAttrs.includes('data-netlify'));
  for (const bare of ['name', 'company', 'business', 'project']) assert.ok(!words.personalFieldHints.includes(bare), bare + ' is not a personal hint');
  for (const p of [...words.stockPhrases, ...words.rebuttalPatterns, ...words.placeholderPatterns]) assert.doesNotThrow(() => new RegExp(p.replace(/^=/, '')));
  assert.ok(!raw.includes(EN) && !raw.includes(EM));
  const suggested = ['Public Sans', 'Hanken Grotesk', 'Albert Sans', 'Onest', 'Archivo', 'Barlow', 'Source Sans 3', 'Work Sans', 'Source Serif 4', 'Literata', 'Newsreader', 'Crimson Pro', 'Bitter', 'Zilla Slab', 'Vollkorn', 'Gelasio', 'Young Serif'];
  for (const f of suggested) for (const k of ['overusedFaces', 'trendyFaces', 'clusterSerifs']) assert.ok(!words[k].includes(f), f + ' must not be in ' + k);
});
