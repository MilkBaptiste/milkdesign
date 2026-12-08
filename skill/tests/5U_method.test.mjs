// 5U_method.test.mjs
// Purpose: checks the method files: load budgets, design template keys, axis data, new reference files and neutrality.
// Tests prefixed "integration:" need both the method files and the checker changes to be in place.
// Copyright 2026 Malik Baptiste. MIT License.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const CHECK = path.join(ROOT, 'scripts', 'milkcheck');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const lineCount = (rel) => { const t = read(rel); return t.split('\n').length - (t.endsWith('\n') ? 1 : 0); };
const json = (rel) => JSON.parse(read(rel));
const product = json('0D_product.json');
const axesData = json('scripts/4B_axes.json');
const tpl = json('templates/2A_milkdesign.template.json');
const AXES = ['paper', 'display', 'body', 'accent', 'hero', 'nav', 'cta', 'headingAlign', 'width', 'rhythm', 'close', 'sequence'];

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === 'tests') continue;
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) walk(abs, out); else out.push(abs);
  }
  return out;
}

function keysOf(value, into = new Set()) {
  if (Array.isArray(value)) value.forEach((v) => keysOf(v, into));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) { into.add(k); keysOf(v, into); }
  }
  return into;
}

test('load budget: each verb is 700 lines or fewer and the fast chain is 1300 or fewer', () => {
  const skill = lineCount('SKILL.md');
  for (const [verb, spec] of Object.entries(product.verbs)) {
    const total = skill + spec.loads.reduce((n, f) => n + lineCount(f), 0);
    assert.ok(total <= 700, verb + ' loads ' + total);
  }
  assert.deepEqual(product.chains.fast, ['start', 'signature', 'storyboard']);
  const files = new Set();
  for (const verb of product.chains.fast) for (const f of product.verbs[verb].loads) files.add(f);
  const chain = skill + [...files].reduce((n, f) => n + lineCount(f), 0);
  assert.ok(chain <= 1300, 'fast chain loads ' + chain);
});

test('line caps for the files this method owns', () => {
  const caps = { 'SKILL.md': [200, 220], 'references/1A_direction.md': [0, 145], 'references/1M_page-jobs.md': [0, 120],
    'templates/2A_milkdesign.template.json': [0, 115], 'templates/2B_MILKDESIGN.template.md': [0, 80],
    'references/1B_signature.md': [0, 180], 'references/1Q_skeleton.md': [0, 160], 'references/1H_copy.md': [0, 155],
    'templates/2C_storyboard.template.md': [0, 75], 'references/1O_build-sheet.md': [0, 165],
    'references/1R_redesign.md': [0, 45], 'references/1S_local-search.md': [0, 35] };
  for (const [f, [lo, hi]] of Object.entries(caps)) {
    const n = lineCount(f);
    assert.ok(n >= lo && n <= hi, f + ' has ' + n + ' lines, wanted ' + lo + ' to ' + hi);
  }
});

test('start loads the design templates; signature and storyboard load 1Q', () => {
  assert.ok(product.verbs.start.loads.includes('templates/2A_milkdesign.template.json'));
  assert.ok(product.verbs.start.loads.includes('templates/2B_MILKDESIGN.template.md'));
  assert.ok(product.verbs.signature.loads.includes('references/1Q_skeleton.md'));
  assert.ok(product.verbs.storyboard.loads.includes('references/1Q_skeleton.md'));
  assert.ok(!product.verbs.storyboard.loads.includes('references/1O_build-sheet.md'));
  assert.deepEqual(product.verbs.redesign.loads, ['references/1A_direction.md', 'references/1R_redesign.md', 'templates/2A_milkdesign.template.json']);
});

test('every key in every json code block in the references exists in 2A', () => {
  const allowed = keysOf(tpl);
  let blocks = 0;
  for (const abs of walk(path.join(ROOT, 'references'))) {
    const text = fs.readFileSync(abs, 'utf8');
    for (const m of text.matchAll(/```json\n([\s\S]*?)\n```/g)) {
      blocks++;
      let parsed;
      assert.doesNotThrow(() => { parsed = JSON.parse(m[1]); }, path.basename(abs) + ' has a json block that does not parse');
      for (const k of keysOf(parsed)) assert.ok(allowed.has(k), path.basename(abs) + ' shows key "' + k + '" that 2A lacks');
    }
  }
  assert.ok(blocks >= 2, 'expected the direction and signature records as json blocks');
});

test('2A template: direction, candidates, firstScreen and 12 axes with markers', () => {
  assert.ok(tpl.direction && Array.isArray(tpl.direction.refuse) && Array.isArray(tpl.direction.competitors));
  assert.equal(tpl.direction.guessMatches, 0);
  assert.deepEqual(Object.keys(tpl.direction.genericGuess), AXES);
  assert.ok(Array.isArray(tpl.signature.candidates) && tpl.signature.candidates.length >= 2);
  assert.ok(typeof tpl.signature.firstScreen === 'string' && tpl.signature.firstScreen.length > 0);
  assert.match(tpl.signature.family, /^<choose/);
  assert.deepEqual(Object.keys(tpl.axes), AXES);
  for (const k of AXES) {
    const v = tpl.axes[k];
    assert.ok(k === 'sequence' ? v[0].startsWith('<choose') : v.startsWith('<choose'), 'axes.' + k + ' is not a marker');
  }
  assert.deepEqual(tpl.tokens, {});
  assert.ok(tpl.facts.some((f) => f.id === 'phone-after-hours') && tpl.facts.some((f) => f.id === 'email-accounts'));
  assert.ok(tpl.proof.some((p) => p.kind === 'statement'));
  assert.ok(Array.isArray(tpl.twoReader.noindex) && typeof tpl.twoReader.description === 'string');
  assert.ok(tpl.signature.id !== 'real-quote-with-face');
});

test('4B axes: shape, hero values, generic list, describe lines, schema types', () => {
  assert.deepEqual(Object.keys(axesData), ['axes', 'axisClass', 'generic', 'limits', 'describe', 'families', 'spent', 'tradeGroups']);
  assert.deepEqual(Object.keys(axesData.axes), AXES);
  assert.ok(axesData.axes.hero.length >= 8);
  for (const g of axesData.generic.hero) assert.ok(!axesData.axes.hero.includes(g), 'generic hero ' + g + ' must not be a hero value');
  assert.deepEqual(axesData.axisClass.paint, ['paper', 'display', 'body', 'accent']);
  assert.deepEqual(axesData.axisClass.skeleton, ['hero', 'nav', 'cta', 'headingAlign', 'width', 'rhythm', 'close', 'sequence']);
  assert.equal(axesData.limits.maxSharedAll, 5);
  assert.equal(axesData.limits.maxSharedSkeleton, 3);
  assert.equal(axesData.limits.fingerprintMaxAll, 5);
  assert.deepEqual(axesData.limits.mustDifferSameGroup, ['hero', 'nav', 'cta']);
  for (const axis of ['hero', 'nav', 'cta', 'body', 'headingAlign', 'width']) {
    assert.deepEqual(Object.keys(axesData.describe[axis]), axesData.axes[axis], 'describe lines for ' + axis);
    for (const [id, line] of Object.entries(axesData.describe[axis])) assert.ok(line.length > 0 && line.length <= 100, axis + '.' + id + ' line length ' + line.length);
  }
  for (const [name, g] of Object.entries(axesData.tradeGroups)) {
    assert.ok(!g.schemaTypes.includes('LocalBusiness') && !g.schemaTypes.includes('Store'), name + ' lists a catch-all schema type');
  }
  assert.ok(axesData.tradeGroups['pet-services'].trades.includes('dog groomer'));
});

test('1Q names every hero, nav, cta, heading, body and width id and the banned hero', () => {
  const q = read('references/1Q_skeleton.md');
  for (const axis of ['hero', 'nav', 'cta', 'headingAlign', 'width', 'body']) {
    for (const id of axesData.axes[axis]) assert.ok(q.includes('`' + id + '`'), '1Q lacks ' + axis + ' id ' + id);
  }
  assert.ok(q.includes('split-even') && /banned/.test(q));
  assert.ok(q.includes('data-signature'));
  assert.ok(q.includes('4A check --site'));
});

test('1M has no ready-made scene order per trade', () => {
  const m = read('references/1M_page-jobs.md');
  assert.ok(!/Suggested sequence/.test(m));
  assert.ok(/Visitor must learn/.test(m));
  const ids = ['lead-and-list', 'gallery-run', 'fact-table', 'process-line', 'comparison', 'real-quote', 'map-and-towns', 'before-after', 'form-panel', 'big-line', 'price-set'];
  const play = m.slice(m.indexOf('## Playbooks'), m.indexOf('## Local search'));
  for (const id of ids) assert.ok(!play.includes(id), 'playbooks name composition id ' + id);
});

test('2C has no prefilled split wireframe', () => {
  const c = read('templates/2C_storyboard.template.md');
  const frames = [...c.matchAll(/```\n([\s\S]*?)```/g)].map((m) => m[1]);
  assert.ok(frames.length >= 2);
  for (const f of frames) assert.ok(!/photo|logo|headline|\[ action \]/i.test(f), 'wireframe is not blank');
  assert.match(c, /Skeleton: hero/);
});

test('SKILL.md carries the lead test, silence syntax, exit 3 and chains', () => {
  const s = read('SKILL.md');
  assert.ok(s.includes('Lead test: pending'));
  assert.ok(s.includes('milk-off:'));
  assert.ok(s.includes('3 design data') || s.includes('exit 3'));
  assert.ok(s.includes('chains'));
  assert.ok(s.includes('90 rules, 18 blocks'));
  for (const f of ['1Q_skeleton.md', '1R_redesign.md', '1S_local-search.md']) assert.ok(s.includes(f), 'file map lacks ' + f);
  assert.ok(s.includes('Fast lane: start runs straight through signature and storyboard'));
  assert.ok(s.includes('4A_signature.mjs check --site <publishDir>'));
});

test('2E base stylesheet is plain on purpose', () => {
  const css = read('templates/2E_base.css');
  assert.ok(css.includes('/* base-placeholder: every value here is a stand-in. Replace all of them. */'));
  for (const v of ['--paper: #8c8c8c', '--ink: #000000', '--muted: #262626', '--line: #5c5c5c', '--accent: #6b6b6b', '--accent-ink: #ffffff', '--font-display: var(--font-body)']) {
    assert.ok(css.includes(v), '2E lacks ' + v);
  }
  assert.ok(!/--container\s*:/.test(css));
  assert.ok(!/\bh1\s*\{[^}]*font-size/.test(css) && !/max-inline-size:\s*(20|30)ch/.test(css));
  assert.ok(!/background:\s*var\(--accent\)/.test(css.replace(/::selection[^}]*}/, '')));
  assert.ok(/min-block-size:\s*44px/.test(css) && /cursor:\s*pointer/.test(css));
});

test('resale neutrality: no real towns, owner trades or test-brief trades in the method files', () => {
  const banned = /kelowna|vernon|towing|tow truck|tow customer|dog groom|roofing|roofer|groomer/i;
  const hits = [];
  const files = [...walk(path.join(ROOT, 'references')), ...walk(path.join(ROOT, 'templates')), path.join(ROOT, 'SKILL.md')];
  for (const abs of files) {
    if (banned.test(fs.readFileSync(abs, 'utf8'))) hits.push(path.relative(ROOT, abs));
  }
  assert.deepEqual(hits, []);
});

test('the sameness test briefs are not examples anywhere in the method', () => {
  const hits = [];
  for (const abs of [...walk(path.join(ROOT, 'references')), path.join(ROOT, 'SKILL.md'), path.join(ROOT, '0D_product.json')]) {
    if (/harbour-paws|fetch-and-fluff|north-arm/i.test(fs.readFileSync(abs, 'utf8'))) hits.push(path.relative(ROOT, abs));
  }
  assert.deepEqual(hits, []);
});

test('1B teaches the first-screen rule, text evidence and the 12-axis portfolio rule', () => {
  const b = read('references/1B_signature.md');
  assert.ok(b.includes('## Reshape one working part') && b.includes('data-signature') && b.includes('[check: tell-signature-late]'));
  assert.ok(b.includes('the hero action block'));
  assert.ok(b.includes('## Text as evidence'));
  assert.ok(/at most 5 of 12 axes/.test(b));
  assert.ok(/family, id or name/.test(b));
});

test('the named headings the rule table points at exist', () => {
  const need = { 'references/1O_build-sheet.md': ['Tokens and layers'], 'references/1B_signature.md': ['Reshape one working part'],
    'references/1E_layout.md': ['Hero'], 'references/1H_copy.md': ['CTAs', 'Headlines'], 'references/1I_imagery.md': ['Photo ask', 'No-photo builds'] };
  for (const [f, heads] of Object.entries(need)) {
    const lines = read(f).split('\n');
    for (const h of heads) assert.ok(lines.some((l) => l.trim() === '## ' + h), f + ' lacks "## ' + h + '"');
  }
});

test('integration: 2E values equal the checker placeholder list', () => {
  const words = JSON.parse(fs.readFileSync(path.join(CHECK, '3N_wordlists.json'), 'utf8'));
  const base = words.basePlaceholders;
  assert.ok(base, '3N lacks basePlaceholders');
  const css = read('templates/2E_base.css');
  const list = Array.isArray(base) ? base : Object.entries(base).map(([k, v]) => k + ': ' + v);
  for (const entry of list) {
    const text = String(entry).replace(/;$/, '');
    assert.ok(css.includes(text), '2E lacks placeholder ' + text);
  }
});

test('integration: 2E base stylesheet fires tell-base-unchanged', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdu-'));
  try {
    fs.copyFileSync(path.join(ROOT, 'templates', '2E_base.css'), path.join(dir, 'base.css'));
    fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Minimal page for the base test</title>\n<meta name="description" content="A minimal page.">\n<link rel="stylesheet" href="base.css">\n</head>\n<body>\n<a class="skip-link" href="#main">Skip to content</a>\n<header><a href="/">Home</a></header>\n<main id="main"><h1>Minimal page</h1><p>Plain text.</p><button type="button">Press</button></main>\n<footer><p>Footer</p></footer>\n</body>\n</html>\n');
    const r = spawnSync(process.execPath, [path.join(CHECK, '3A_milkcheck.mjs'), dir, '--no-design', '--owner-file', 'none', '--skip', 'reader,job', '--format', 'json'], { encoding: 'utf8' });
    const out = JSON.parse(r.stdout);
    const rules = [...new Set(out.findings.filter((f) => !f.silenced).map((f) => f.rule))];
    assert.ok(rules.includes('tell-base-unchanged'), 'rules fired: ' + rules.join(', '));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('integration: the description count equals the registry length', () => {
  const registry = JSON.parse(fs.readFileSync(path.join(CHECK, '3O_rules.json'), 'utf8'));
  const m = read('SKILL.md').match(/\((\d+) rules, (\d+) blocks\)/);
  assert.ok(m, 'description has no rule count');
  assert.equal(Number(m[1]), registry.rules.length);
  assert.equal(Number(m[2]), registry.rules.filter((r) => r.tier === 'block').length);
});
