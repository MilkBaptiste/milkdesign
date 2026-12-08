// 5I_docs.test.mjs
// Purpose: checks the skill file, router, block list, load budget, tags, file names and dashes.
// Copyright 2026 Malik Baptiste. MIT License.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
const lineCount = (rel) => read(rel).split('\n').length - (read(rel).endsWith('\n') ? 1 : 0);
const product = JSON.parse(read('0D_product.json'));
const registry = JSON.parse(read('scripts/milkcheck/3O_rules.json'));
const skill = read('SKILL.md');
const DASHES = new RegExp("[" + String.fromCharCode(0x2013, 0x2014) + "]");

const REF_FILES = ['1A_direction', '1B_signature', '1C_typography', '1D_color', '1E_layout', '1F_motion', '1G_states-forms',
  '1H_copy', '1I_imagery', '1J_accessibility', '1K_performance', '1L_modern-css', '1M_page-jobs', '1N_two-reader',
  '1O_build-sheet', '1P_review', '1Q_skeleton', '1R_redesign', '1S_local-search'].map((n) => 'references/' + n + '.md');

const AXES = ['paper', 'display', 'body', 'accent', 'hero', 'nav', 'cta', 'headingAlign', 'width', 'rhythm', 'close', 'sequence'];

function section(text, heading) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => l.trim() === '## ' + heading);
  assert.ok(start >= 0, 'missing section: ' + heading);
  const out = [];
  for (let i = start + 1; i < lines.length && !lines[i].startsWith('## '); i++) out.push(lines[i]);
  return out;
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) walk(abs, out);
    else out.push(abs);
  }
  return out;
}

test('SKILL.md: length, frontmatter, description', () => {
  assert.ok(lineCount('SKILL.md') <= 220, 'SKILL.md has ' + lineCount('SKILL.md') + ' lines');
  assert.ok(lineCount('SKILL.md') >= 200);
  const m = skill.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(m, 'frontmatter missing');
  const fm = Object.fromEntries(m[1].split('\n').map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));
  assert.equal(fm.name, product.skill);
  assert.ok(fm.description && fm.description.length <= 1024, 'description length ' + (fm.description || '').length);
  assert.equal(fm.license, 'MIT, see LICENSE');
  assert.ok(!/app|dashboard|web ui/i.test(fm.description), 'description must not trigger on app, dashboard or web UI');
  for (const phrase of ['storyboard a website', 'small-business marketing site or landing page']) {
    assert.ok(fm.description.includes(phrase), 'description lacks: ' + phrase);
  }
  for (const verb of Object.keys(product.verbs)) {
    assert.ok(fm.description.includes(product.verb + ' ' + verb), 'description lacks verb ' + verb);
  }
});

test('SKILL.md: scope line', () => {
  assert.ok(skill.includes('Apps, dashboards and decks are out of scope in 1.0. Say so and stop.'));
});

test('SKILL.md: router verbs and loads equal the product file', () => {
  const bullets = section(skill, 'Verb router').filter((l) => /^- \*\*\w+\*\*:/.test(l));
  const verbs = bullets.map((l) => l.match(/^- \*\*(\w+)\*\*/)[1]);
  assert.deepEqual([...verbs].sort(), Object.keys(product.verbs).sort());
  for (const line of bullets) {
    const verb = line.match(/^- \*\*(\w+)\*\*/)[1];
    const spec = product.verbs[verb];
    const loads = line.match(/Loads: (.*?)\. Gate:/)[1];
    const listed = loads === 'nothing' ? [] : loads.split(', ');
    assert.deepEqual(listed, spec.loads, 'loads differ for ' + verb);
    for (const say of spec.say) assert.ok(line.includes('"' + say + '"'), verb + ' missing phrase ' + say);
    assert.ok(line.includes('Gate: ' + spec.gate + '.'), verb + ' gate differs');
  }
});

test('SKILL.md: block list equals the registry blocks', () => {
  const blocks = registry.rules.filter((r) => r.tier === 'block');
  assert.equal(blocks.length, 18);
  const listed = section(skill, 'Block list').filter((l) => /^- `/.test(l));
  assert.deepEqual(listed.map((l) => l.match(/^- `([^`]+)`/)[1]).sort(), blocks.map((r) => r.id).sort());
  for (const b of blocks) {
    const line = listed.find((l) => l.startsWith('- `' + b.id + '`'));
    assert.ok(line.includes(b.title), b.id + ' title differs');
  }
});

test('SKILL.md: no hard-coded owner phrases or screen sizes', () => {
  const owner = JSON.parse(read('templates/2J_owner.template.json'));
  for (const p of Object.values(owner.phrases)) {
    assert.ok(!skill.includes('"' + p + '"'), 'quoted owner phrase found: ' + p);
  }
  for (const [w, h] of owner.screens) {
    assert.ok(!skill.includes(w + 'x' + h) && !skill.includes(w + ' x ' + h), 'screen size found: ' + w + 'x' + h);
  }
});

test('SKILL.md: every path it names exists', () => {
  const paths = new Set(skill.match(/(?:references|templates|scripts)\/[A-Za-z0-9_.\-\/]*\.[a-z]+/g) || []);
  const missing = [...paths].filter((p) => !p.endsWith('/') && !exists(p));
  assert.ok(paths.size > 0, 'SKILL.md names no paths');
  assert.deepEqual(missing, [], 'SKILL.md names files that do not exist');
});

test('load budget: SKILL.md plus a verb load list is 700 lines or fewer', () => {
  const pending = [];
  for (const [verb, spec] of Object.entries(product.verbs)) {
    let total = lineCount('SKILL.md');
    for (const f of spec.loads) {
      if (!exists(f)) { pending.push(f); continue; }
      total += lineCount(f);
    }
    assert.ok(total <= 700, verb + ' loads ' + total + ' lines');
  }
  assert.deepEqual([...new Set(pending)], [], 'load lists name files that do not exist');
});

test('tags: each [check: id] appears once and matches the registry', () => {
  const present = REF_FILES.filter(exists);
  assert.equal(present.length, REF_FILES.length, 'a reference file is missing');
  const ids = new Set(registry.rules.map((r) => r.id));
  const seen = new Map();
  for (const f of present) {
    const text = read(f);
    for (const m of text.matchAll(/\[check: ([^\]]+)\]/g)) {
      for (const id of m[1].split(',').map((s) => s.trim())) {
        assert.ok(ids.has(id), f + ' tags unknown rule ' + id);
        assert.ok(!seen.has(id), id + ' tagged twice (' + seen.get(id) + ' and ' + f + ')');
        seen.set(id, f);
      }
    }
  }
  for (const f of ['references/1O_build-sheet.md', 'references/1P_review.md']) {
    if (exists(f)) assert.ok(!/\[check:/.test(read(f)), f + ' must carry no tags');
  }
  const untagged = [...ids].filter((id) => !seen.has(id));
  assert.deepEqual(untagged, [], 'rules never tagged in a reference');
});

test('tags: registry ref anchors exist in the reference files', () => {
  const slug = (h) => h.toLowerCase().replace(/[`*_]/g, '').replace(/[^a-z0-9 \-]/g, '').trim().replace(/ +/g, '-');
  let checked = 0;
  for (const r of registry.rules) {
    const [file, anchor] = r.ref.split('#');
    const rel = 'references/' + file;
    assert.ok(exists(rel), 'missing reference file ' + rel);
    const text = read(rel);
    const heads = [...text.matchAll(/^#{1,6}\s+(.*)$/gm)].map((m) => slug(m[1].replace(/\{#[^}]+\}/, '')));
    const explicit = [...text.matchAll(/\{#([^}]+)\}|<a id="([^"]+)"|\bid="([^"]+)"/g)].map((m) => m[1] || m[2] || m[3]);
    assert.ok(heads.includes(anchor) || explicit.includes(anchor), r.id + ': anchor ' + anchor + ' not found in ' + file);
    checked++;
  }
  assert.equal(checked, registry.rules.length);
});

test('file names: every file is prefixed except SKILL.md and LICENSE', () => {
  const bad = [];
  for (const abs of walk(ROOT)) {
    const rel = path.relative(ROOT, abs).split(path.sep).join('/');
    if (rel.startsWith('tests/fixtures/')) continue;
    const base = path.basename(rel);
    if (base === 'SKILL.md' || base === 'LICENSE') continue;
    if (!/^\d[A-Z]_/.test(base)) bad.push(rel);
  }
  assert.deepEqual(bad, []);
});

test('no en or em dashes in any text file', () => {
  const hits = [];
  for (const abs of walk(ROOT)) {
    if (!/\.(md|json|txt|css|html|htm|mjs|js)$/i.test(abs) && !/LICENSE$/.test(abs)) continue;
    if (DASHES.test(fs.readFileSync(abs, 'utf8'))) hits.push(path.relative(ROOT, abs));
  }
  assert.deepEqual(hits, []);
});

test('2A template: valid JSON with every top-level key from the schema', () => {
  const d = JSON.parse(read('templates/2A_milkdesign.template.json'));
  const keys = ['milkdesign', 'project', 'lane', 'job', 'facts', 'proof', 'strategy', 'direction', 'signature', 'axes', 'tokens', 'support',
    'budgets', 'twoReader', 'compliance', 'images', 'redirects', 'quiet', 'approvals'];
  for (const k of keys) assert.ok(k in d, 'missing key ' + k);
  assert.equal(d.milkdesign, 1);
  assert.ok(['fast', 'full'].includes(d.lane));
  for (const k of ['name', 'slug', 'url', 'kind', 'trade', 'schemaType', 'locale', 'languages', 'summary', 'stage', 'fixture', 'publishDir']) {
    assert.ok(k in d.project, 'project.' + k);
  }
  assert.deepEqual(Object.keys(d.axes), AXES, 'axes must be the 12 in order');
  for (const k of ['scene', 'thesis', 'refuse', 'competitors', 'genericGuess', 'guessMatches']) assert.ok(k in d.direction, 'direction.' + k);
  assert.deepEqual(Object.keys(d.direction.genericGuess), AXES);
  for (const k of ['family', 'id', 'name', 'description', 'evidence', 'candidates', 'pick', 'reshapes', 'firstScreen', 'replaces', 'echoes', 'perfTier', 'bytes', 'still']) {
    assert.ok(k in d.signature, 'signature.' + k);
  }
  assert.ok(d.signature.candidates.length >= 2 && d.signature.candidates.every((c) => c.scores && typeof c.total === 'number'));
  assert.ok(typeof d.twoReader.description === 'string' && Array.isArray(d.twoReader.noindex));
  assert.ok(d.proof.some((p) => p.kind === 'statement'));
  assert.deepEqual(d.tokens, {});
  const hints = read('templates/2B_MILKDESIGN.template.md');
  for (const h of ['Direction', 'Signature', 'Voice', 'Layout notes', 'Components and states', 'Known gaps', 'House rules', 'Change log']) {
    assert.ok(hints.includes('## ' + h), '2B missing section ' + h);
  }
});

test('2J owner template matches the owner file shape', () => {
  const o = JSON.parse(read('templates/2J_owner.template.json'));
  assert.equal(o.owner, 1);
  assert.equal(o.screens.length, 2);
  for (const k of ['approve', 'next', 'commit']) assert.equal(typeof o.phrases[k], 'string');
  for (const k of ['locale', 'regions', 'casl', 'lane']) assert.ok(k in o.defaults);
  assert.ok('dashes' in o.house);
});
