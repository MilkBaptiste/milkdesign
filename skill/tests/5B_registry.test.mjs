// 5B_registry.test.mjs
// Purpose: checks the product file, the rule registry, the word list keys and the stub module shapes.
// Copyright 2026 Malik Baptiste. MIT License.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeCtx, cleanCtx, expectFinding, expectNone } from './5A_helpers.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const CHECK = path.join(ROOT, 'scripts', 'milkcheck');
const readJSON = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const product = readJSON(path.join(ROOT, '0D_product.json'));
const registry = readJSON(path.join(CHECK, '3O_rules.json'));
const imp = (f) => import(pathToFileURL(path.join(CHECK, f)).href);

// The planned file tree (every file a reference may point at).
const TREE = new Set([
  'SKILL.md', 'LICENSE', '0A_README.md', '0B_CHANGELOG.md', '0C_CREDITS.md', '0D_product.json',
  ...['1A_direction', '1B_signature', '1C_typography', '1D_color', '1E_layout', '1F_motion', '1G_states-forms',
    '1H_copy', '1I_imagery', '1J_accessibility', '1K_performance', '1L_modern-css', '1M_page-jobs',
    '1N_two-reader', '1O_build-sheet', '1P_review', '1Q_skeleton', '1R_redesign', '1S_local-search'].map((n) => 'references/' + n + '.md'),
  'templates/2A_milkdesign.template.json', 'templates/2B_MILKDESIGN.template.md',
  'templates/2C_storyboard.template.md', 'templates/2D_handoff.template.md', 'templates/2E_base.css',
  'templates/2F_llms.template.txt', 'templates/2G_reviewer-brief.md', 'templates/2H_privacy-outline.template.md',
  'templates/2I_client-summary.template.md', 'templates/2J_owner.template.json',
]);

const ROOT_KEYS = ['name', 'skill', 'verb', 'checker', 'version', 'projectDir', 'homeDir', 'designHuman', 'designData', 'silenceTag', 'verbs'];
const VERB_NAMES = ['start', 'signature', 'storyboard', 'build', 'check', 'review', 'redesign', 'tune', 'harden', 'ready', 'learn'];
const COUNTS = { tells: 22, copy: 7, a11y: 23, perf: 11, css: 7, reader: 9, job: 11 };
const BLOCKS = ['copy-placeholder', 'copy-unproven', 'a11y-lang', 'a11y-title', 'a11y-img-alt', 'a11y-control-name',
  'a11y-field-label', 'a11y-focus-hidden', 'a11y-zoom-lock', 'a11y-contrast-text', 'a11y-fake-button',
  'reader-facts-missing', 'reader-nap-mismatch', 'reader-noindex', 'job-action-missing', 'job-fake-send', 'job-consent', 'tell-hero-empty-box'];
const WORD_KEYS = ['buzzwords', 'stockPhrases', 'rebuttalPatterns', 'vagueActions', 'genericHeadings', 'skeletonWords',
  'overusedFaces', 'trendyFaces', 'systemFaces', 'clusterSerifs', 'frameworkDefaults', 'placeholderPatterns',
  'marketingSignupWords', 'consentWords', 'personalFieldHints', 'hostFormAttrs',
  'basePlaceholders', 'credentialPatterns', 'factLabelWords', 'genericTitles', 'buttonClassHints', 'orCallPatterns'];

test('1. product file has every root key and every verb, and every load is in the tree', () => {
  for (const k of ROOT_KEYS) assert.ok(k in product, 'missing key ' + k);
  assert.deepEqual(Object.keys(product.verbs).sort(), [...VERB_NAMES].sort());
  for (const verb of VERB_NAMES) {
    assert.ok(Array.isArray(product.verbs[verb].loads), 'loads for ' + verb);
    assert.ok(Array.isArray(product.verbs[verb].say));
    for (const l of product.verbs[verb].loads) assert.ok(TREE.has(l), 'load not in tree: ' + l);
  }
});

test('2. registry has 90 unique rules with the planned category counts', () => {
  assert.equal(registry.rules.length, 90);
  assert.equal(new Set(registry.rules.map((r) => r.id)).size, 90);
  const counts = {};
  for (const r of registry.rules) counts[r.category] = (counts[r.category] || 0) + 1;
  assert.deepEqual(counts, COUNTS);
  for (const r of registry.rules) {
    for (const k of ['id', 'category', 'tier', 'priority', 'exact', 'scope', 'module', 'title', 'why', 'fix', 'ref']) {
      assert.ok(k in r, r.id + ' missing ' + k);
    }
    assert.ok(['block', 'suggestion'].includes(r.tier));
    assert.ok(['high', 'low'].includes(r.priority));
    assert.ok(['file', 'site'].includes(r.scope));
    assert.equal(typeof r.exact, 'boolean');
  }
  assert.deepEqual(registry.rules.filter((r) => r.upgradable).map((r) => r.id), ['copy-dash']);
});

test('3. exactly 18 blocks, all exact, ids as planned', () => {
  const blocks = registry.rules.filter((r) => r.tier === 'block');
  assert.equal(blocks.length, 18);
  assert.ok(blocks.every((r) => r.exact === true));
  assert.deepEqual(blocks.map((r) => r.id).sort(), [...BLOCKS].sort());
});

test('4. every ref names a file in the tree', () => {
  for (const r of registry.rules) {
    const [file, anchor] = r.ref.split('#');
    assert.ok(TREE.has('references/' + file), r.id + ' ref file not in tree: ' + file);
    assert.ok(anchor && anchor.length > 0, r.id + ' ref has no anchor');
  }
});

test('word list file has every key plus checked', () => {
  const words = readJSON(path.join(CHECK, '3N_wordlists.json'));
  assert.ok(typeof words.checked === 'string' && words.checked.length > 0);
  assert.deepEqual(Object.keys(words).filter((k) => k !== 'checked').sort(), [...WORD_KEYS].sort());
});

test('5. stubs import cleanly and match the interface shapes', async () => {
  const html = await imp('3B_html.mjs');
  for (const n of ['parseHTML', 'decodeEntities', 'VOID_ELEMENTS']) assert.ok(n in html, '3B ' + n);
  const doc = html.parseHTML('<p>x</p>', { path: 'a.html' });
  for (const k of ['path', 'isPage', 'root', 'elements', 'comments', 'styles', 'inlineStyles', 'scripts', 'links', 'meta',
    'jsonld', 'title', 'lang', 'headings', 'forms', 'find', 'byTag', 'textOf', 'textLine', 'hasClass']) {
    assert.ok(k in doc, 'Doc.' + k);
  }
  const css = await imp('3C_css.mjs');
  for (const n of ['parseCSS', 'parseInlineStyle', 'buildVarIndex', 'resolveVar', 'classesInSelector', 'matchesSimple',
    'computeSimple', 'parseLength', 'allDecls']) assert.equal(typeof css[n], 'function', '3C ' + n);
  const sheet = css.parseCSS('a{color:red}', { path: 'a.css' });
  for (const k of ['path', 'rules', 'fontFaces', 'keyframes', 'imports', 'comments', 'errors']) assert.ok(k in sheet, 'Sheet.' + k);
  const color = await imp('3D_color.mjs');
  for (const n of ['parseColor', 'toOklch', 'toLab', 'relLuminance', 'contrast', 'deltaE2000', 'isChromatic', 'hueBand',
    'extractColors', 'parseGradient', 'parseShadow']) assert.equal(typeof color[n], 'function', '3D ' + n);
  const ctxMod = await imp('3E_context.mjs');
  for (const n of ['loadJSONFile', 'loadProduct', 'loadRegistry', 'findDesign', 'loadDesign', 'loadOwner', 'loadBaseline',
    'loadWordlists', 'collectSilences', 'applySilences', 'buildContext', 'findPhones', 'normalizePhone', 'normalizeText',
    'wordCount', 'sentences', 'firstScene', 'heroCandidate', 'imageSize']) assert.equal(typeof ctxMod[n], 'function', '3E ' + n);
  assert.equal(ctxMod.loadRegistry().rules.length, 90);
  assert.equal(ctxMod.loadProduct().verb, product.verb);
});

test('context keys from makeCtx match the interface', () => {
  const ctx = makeCtx({ files: { 'index.html': '<p>hi</p>' } });
  try {
    for (const k of ['root', 'docs', 'sheets', 'sheetsFor', 'design', 'owner', 'product', 'registry', 'baseline', 'words',
      'options', 'entryDoc', 'fileSize', 'imageSize', 'resolveRef', 'isRemote', 'siteFiles', 'localScripts']) {
      assert.ok(k in ctx, 'ctx.' + k);
    }
    for (const k of ['llms', 'robots', 'sitemap']) assert.ok(k in ctx.siteFiles);
  } finally {
    cleanCtx(ctx);
  }
});

test('helper assertions behave', () => {
  const findings = [{ rule: 'x-a', line: 3 }];
  expectFinding(findings, 'x-a', 3);
  expectFinding(findings, 'x-a');
  expectNone(findings, 'x-b');
  assert.throws(() => expectFinding(findings, 'x-a', 4));
  assert.throws(() => expectNone(findings, 'x-a'));
});

test('no U+2013 or U+2014 in the files owned by this package', () => {
  const files = [path.join(ROOT, '0D_product.json'), ...fs.readdirSync(CHECK).map((f) => path.join(CHECK, f)),
    path.join(HERE, '5A_helpers.mjs'), path.join(HERE, '5B_registry.test.mjs')].filter((f) => fs.statSync(f).isFile());
  for (const f of files) assert.ok(!/[\u2013\u2014]/.test(fs.readFileSync(f, 'utf8')), 'dash in ' + f);
});

test('no literal product, checker or verb names in the stub code', () => {
  const banned = [product.name, product.skill, product.checker, product.verb + ' '].map((s) => s.toLowerCase());
  for (const f of fs.readdirSync(CHECK).filter((n) => n.endsWith('.mjs'))) {
    const text = fs.readFileSync(path.join(CHECK, f), 'utf8').toLowerCase();
    for (const b of banned) assert.ok(!text.includes(b), f + ' contains ' + b);
  }
});
