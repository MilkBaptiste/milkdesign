// 5T_checker-fixes.test.mjs
// Purpose: tests for the fail-closed design loader, hook gating, new rules, high marking, publish folder, reader files and the skeleton fingerprint.
// Copyright 2026 Malik Baptiste. MIT License.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeCtx, cleanCtx, runRule, expectFinding, expectNone } from './5A_helpers.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const CHECK = path.join(ROOT, 'scripts', 'milkcheck');
const FIX = path.join(HERE, 'fixtures');
const imp = (p) => import(pathToFileURL(p).href);
const engine = await imp(path.join(CHECK, '3A_milkcheck.mjs'));
const ctxMod = await imp(path.join(CHECK, '3E_context.mjs'));
const sig = await imp(path.join(ROOT, 'scripts', '4A_signature.mjs'));
const product = ctxMod.loadProduct();
const registry = ctxMod.loadRegistry();
const READER = path.join(ROOT, 'scripts', '4D_reader-files.mjs');
const SUMMARY = product.checker.toUpperCase();

const page = (body, head = '') => '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Cedar Row Bakery</title>\n' + head + '</head>\n<body>\n' + body + '\n</body>\n</html>\n';
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'md5t-'));
const write = (dir, rel, text) => {
  const abs = path.join(dir, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, typeof text === 'string' ? text : JSON.stringify(text));
  return abs;
};
const run = (id, files, extra = {}) => {
  const ctx = makeCtx({ files, ...extra });
  try { return runRule(id, ctx); } finally { cleanCtx(ctx); }
};
const DESIGN = (extra = {}) => ({ milkdesign: 1, project: { slug: 'x' }, job: { primary: 'quote' }, ...extra });
const cli = async (args, io = {}) => engine.run(args, io);

// ------------------------------------------------------------ F1-1 fail closed

test('F1-1: a broken design file stops the run with exit 3 and a FAIL line', async () => {
  const cases = {
    'facts as an object': '{"milkdesign":1,"facts":{"id":"name"}}',
    'trailing comma': '{"milkdesign":1,"project":{"slug":"x",},}',
    'marker left': '{"milkdesign":1,"axes":{"hero":"<choose from 4B axes.hero>"}}',
    'fixture and live': '{"milkdesign":1,"project":{"fixture":true,"stage":"live"}}',
    'direction not an object': '{"milkdesign":1,"direction":"fast"}',
  };
  for (const [name, text] of Object.entries(cases)) {
    const dir = tmp();
    write(dir, 'site/index.html', page('<h1>Hi</h1>'));
    const df = write(dir, 'd.json', text);
    const r = await cli([path.join(dir, 'site'), '--design', df, '--owner-file', 'none', '--no-color']);
    assert.equal(r.code, 3, name + ': ' + r.out);
    assert.match(r.out, /BLOCK\s+tool-design-broken\s+Design data is broken: .* Fix it, the fact checks cannot run\./, name);
    assert.equal(r.out.trim().split('\n').pop(), SUMMARY + ': FAIL (design data broken)');
    const found = path.join(dir, product.projectDir, product.designData);
    write(dir, path.relative(dir, found), text);
    const r2 = await cli([path.join(dir, 'site'), '--owner-file', 'none']);
    assert.equal(r2.code, 3, name + ' found by search');
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const dir = tmp();
  write(dir, 'site/index.html', page('<h1>Hi</h1>'));
  const df = write(dir, 'd.json', '{"milkdesign":1,"axes":{"hero":"<choose from 4B axes.hero>"}}');
  const m = await cli([path.join(dir, 'site'), '--design', df, '--owner-file', 'none']);
  assert.match(m.out, /template marker left at axes\.hero/);
  assert.equal((await cli([path.join(dir, 'site'), '--design', df, '--no-design', '--owner-file', 'none'])).code, 0, '--no-design is the way out');
  assert.doesNotThrow(() => ctxMod.loadDesign(df, { allowMarkers: true }));
  assert.throws(() => ctxMod.loadDesign(df), (e) => /template marker left at axes\.hero/.test(e.message));
  fs.rmSync(dir, { recursive: true, force: true });
});

test('F1-1: twoReader gets description and noindex defaults; genericGuess values are not markers', () => {
  const dir = tmp();
  const df = write(dir, 'd.json', { milkdesign: 1, direction: { genericGuess: { hero: 'split-even' }, guessMatches: 0 } });
  const d = ctxMod.loadDesign(df);
  assert.equal(d.twoReader.description, '');
  assert.deepEqual(d.twoReader.noindex, []);
  fs.rmSync(dir, { recursive: true, force: true });
});

// ------------------------------------------------------------ F1-2 hook

test('F1-2: the hook stays silent outside a project, skips files outside publishDir, and reports a broken design once', async () => {
  const dir = tmp();
  const bad = page('<h1>[needs: headline]</h1>');
  const hook = (file) => cli(['--hook', '--owner-file', 'none'], { stdin: JSON.stringify({ tool_input: { file_path: file } }) });
  const loose = write(dir, 'loose/page.html', bad);
  assert.equal((await hook(loose)).code, 0, 'no design above the file');
  write(dir, 'proj/.milkdesign/0B_milkdesign.json', { milkdesign: 1, project: { slug: 'p', publishDir: 'site' } });
  const outside = write(dir, 'proj/other/page.html', bad);
  assert.equal((await hook(outside)).code, 0, 'outside publishDir');
  const inside = write(dir, 'proj/site/page.html', bad);
  const hit = await hook(inside);
  assert.equal(hit.code, 2);
  assert.match(hit.err, /copy-placeholder/);
  write(dir, 'broke/.milkdesign/0B_milkdesign.json', '{"milkdesign":1,');
  const f = write(dir, 'broke/page.html', bad);
  const b = await hook(f);
  assert.equal(b.code, 2);
  assert.equal(b.err.trim().split('\n').length, 1);
  assert.match(b.err, /design data is broken/);
  fs.rmSync(dir, { recursive: true, force: true });
});

// ------------------------------------------------------------ F1-3, F1-4 placeholder and false blocks

test('F1-3: [needs: x] is a placeholder in text, alt and meta, in any case', () => {
  for (const t of ['[needs: phone]', '[Needs: phone]', '[needs: x]']) {
    expectFinding(run('copy-placeholder', { 'index.html': page('<div class="card"><p>Call ' + t + ' today.</p></div>') }), 'copy-placeholder', 8);
  }
  expectFinding(run('copy-placeholder', { 'index.html': page('<img src="a.png" alt="[needs: photo]">') }), 'copy-placeholder');
  expectFinding(run('copy-placeholder', { 'index.html': page('<p>x</p>', '<meta name="description" content="[needs: summary]">\n') }), 'copy-placeholder');
  expectNone(run('copy-placeholder', { 'index.html': page('<p>Open [Mon to Fri] and your company grows.</p>') }), 'copy-placeholder');
  expectFinding(run('copy-placeholder', { 'index.html': page('<p>Hello [Business Name].</p>') }), 'copy-placeholder');
});

test('F1-4a/b: email-* facts count as emails; stranger numbers and emails get the new message', () => {
  const d = DESIGN({ facts: [{ id: 'phone', value: '250 555 0142' }, { id: 'email', value: 'a@x.ca' }, { id: 'email-accounts', value: 'bills@x.ca' }] });
  const fire = run('reader-nap-mismatch', { 'index.html': page('<p>250 555 0142 a@x.ca bills@x.ca</p><p>Other 250 555 0177 and stranger@x.ca</p>') }, { design: d });
  assert.equal(fire.length, 2);
  assert.ok(fire.some((f) => f.message === 'This number is not in the facts list. If it is real, add it as a fact with id phone-<name>.'));
  assert.ok(fire.some((f) => f.message === 'This email is not in the facts list. If it is real, add it as a fact with id email-<name>.'));
  const pass = run('reader-nap-mismatch', { 'index.html': page('<p>250 555 0142 a@x.ca bills@x.ca</p>') }, { design: d });
  assert.deepEqual(pass, []);
});

test('F1-4c: "your company" in plain copy is no longer a placeholder', () => {
  expectNone(run('copy-placeholder', { 'index.html': page('<p>We fix your company vans.</p>') }), 'copy-placeholder');
  expectFinding(run('copy-placeholder', { 'index.html': page('<p>Your company name here</p>') }), 'copy-placeholder');
});

test('F1-4d: noindex blocks only on the entry page; other pages suggest; listed pages are quiet', () => {
  const noidx = page('<p>x</p>', '<meta name="robots" content="noindex">\n');
  const files = { 'index.html': page('<p>home</p>'), 'thanks/index.html': noidx, 'other.html': noidx };
  const f = run('reader-noindex', files);
  const thanks = f.find((x) => /thanks/.test(x.file));
  const other = f.find((x) => /other/.test(x.file));
  assert.equal(thanks.downgrade, true);
  assert.equal(other.downgrade, true);
  const listed = run('reader-noindex', files, { design: DESIGN({ twoReader: { noindex: ['/thanks/'] } }) });
  assert.ok(!listed.some((x) => /thanks/.test(x.file)));
  assert.ok(listed.some((x) => /other/.test(x.file)));
  const entry = run('reader-noindex', { 'index.html': noidx });
  assert.ok(!entry[0].downgrade, 'the entry page still blocks');
});

test('F1-4e: a named quote with no stars or rating is a suggestion; owner and business names are skipped', () => {
  const q = (who) => page('<blockquote><p>Good work.</p><footer>' + who + '</footer></blockquote>');
  const d = DESIGN({ facts: [{ id: 'name', value: 'Cedar Row Bakery' }, { id: 'owner', value: 'Pat Moss' }] });
  const f = run('copy-unproven', { 'index.html': q('Sam K.') }, { design: d });
  assert.equal(f.length, 1);
  assert.equal(f[0].downgrade, true);
  assert.match(f[0].message, /add it to proof with kind: statement/);
  expectNone(run('copy-unproven', { 'index.html': q('Pat Moss') }, { design: d }), 'copy-unproven');
  expectNone(run('copy-unproven', { 'index.html': q('Cedar Row Bakery') }, { design: d }), 'copy-unproven');
  const stars = run('copy-unproven', { 'index.html': page('<blockquote><p>Great</p><footer>Sam K.</footer><p>5 out of 5</p></blockquote>') }, { design: d });
  assert.ok(!stars[0].downgrade, 'a rating makes it a block');
});

// ------------------------------------------------------------ F1-5 lead test

test('F1-5: job-lead-test fires on a live site with a form and no lead-test approval', () => {
  const form = page('<form action="/s"><label for="n">Name</label><input id="n" name="n"></form>');
  const live = DESIGN({ project: { slug: 'x', stage: 'live' } });
  expectFinding(run('job-lead-test', { 'index.html': form }, { design: live }), 'job-lead-test');
  expectNone(run('job-lead-test', { 'index.html': form }, { design: { ...live, approvals: [{ step: 'lead-test', date: '2026-11-29' }] } }), 'job-lead-test');
  expectNone(run('job-lead-test', { 'index.html': form }, { design: DESIGN({ project: { slug: 'x', stage: 'build' } }) }), 'job-lead-test');
  expectNone(run('job-lead-test', { 'index.html': page('<form role="search"><input name="q"></form>') }, { design: live }), 'job-lead-test');
  expectNone(run('job-lead-test', { 'index.html': page('<p>no form</p>') }, { design: live }), 'job-lead-test');
  const tpl = fs.readFileSync(path.join(ROOT, 'templates', '2D_handoff.template.md'), 'utf8');
  assert.match(tpl, /## Lead test\nLead test: pending \(record lead-test in approvals after deploy\)\nTiming:/);
});

// ------------------------------------------------------------ F1-6 unused silence

test('F1-6: a milk-off that matches nothing prints a tool note with the rule and line', async () => {
  const dir = tmp();
  write(dir, 'index.html', page('<!-- ' + product.silenceTag + ': tell-eyebrow | no reason -->\n<h1>Hi</h1>'));
  const r = await cli([dir, '--no-design', '--owner-file', 'none', '--format', 'json']);
  const note = JSON.parse(r.out).toolNotes.find((n) => n.id === 'tool-silence-unused');
  assert.ok(note && /tell-eyebrow/.test(note.message) && /index\.html:\d+/.test(note.message), JSON.stringify(note));
  fs.rmSync(dir, { recursive: true, force: true });
});

// ------------------------------------------------------------ F1-7 pre-ticked

test('F1-7: a pre-ticked marketing box blocks under CASL, suggests otherwise, and plain boxes stay clean', () => {
  const box = (label) => page('<form action="/s"><label><input type="checkbox" name="x" checked> ' + label + '</label></form>');
  const casl = DESIGN({ compliance: { casl: true } });
  assert.ok(!expectFinding(run('job-consent', { 'index.html': box('Send me the newsletter') }, { design: casl }), 'job-consent')[0].downgrade);
  assert.equal(expectFinding(run('job-consent', { 'index.html': box('Send me the newsletter') }, { design: DESIGN() }), 'job-consent')[0].downgrade, true);
  for (const l of ['Call me back', 'I agree to the terms']) expectNone(run('job-consent', { 'index.html': box(l) }, { design: casl }), 'job-consent');
});

// ------------------------------------------------------------ F1-8 high marking

test('F1-8: 15 to 25 suggestion rules are high, JSON counts carry high and same, rows show the level', async () => {
  const high = registry.rules.filter((r) => r.tier === 'suggestion' && r.priority === 'high');
  assert.ok(high.length >= 15 && high.length <= 25, 'high rules: ' + high.length);
  for (const id of ['tell-pending-photo', 'job-lead-test', 'a11y-role-button-keys']) assert.ok(high.some((r) => r.id === id), id);
  assert.equal(registry.rules.filter((r) => r.group === 'sameness').length, 9);
  const r = await cli([path.join(FIX, '5T_tell-same'), '--owner-file', 'none', '--no-color', '--format', 'json']);
  const j = JSON.parse(r.out);
  assert.ok(j.counts.same >= 6, 'same ' + j.counts.same);
  assert.ok(j.counts.high >= 1);
  const t = await cli([path.join(FIX, '5T_tell-same'), '--owner-file', 'none', '--no-color', '--max-per-rule', '50']);
  assert.match(t.out, /SUGGESTION high\s+job-tel-link/);
  assert.match(t.out, /SUGGESTION low\s+tell-or-call-pair/);
  assert.match(t.out.trim().split('\n').pop(), new RegExp('^' + SUMMARY + ': PASS \\(block 0, high \\d+, same [6-9], suggestion \\d+, silenced 0\\) score \\d+ \\((strong|good|fair|weak)\\)$'));
  const fail = await cli([path.join(FIX, '5S_tell-site'), '--owner-file', 'none', '--no-color']);
  assert.match(fail.out, /Fix the \d+ BLOCK lines? above, then run again\./);
});

// ------------------------------------------------------------ F1-10 publishDir

test('F1-10: a scan path with project data and publishDir scans the publish folder', async () => {
  const dir = tmp();
  write(dir, '.milkdesign/0B_milkdesign.json', { milkdesign: 1, project: { slug: 'p', publishDir: 'site' } });
  write(dir, 'site/index.html', page('<h1>Hi</h1>'));
  write(dir, 'notes/draft.html', page('<h1>[needs: x]</h1>'));
  const r = await cli([dir, '--owner-file', 'none', '--format', 'json']);
  const j = JSON.parse(r.out);
  assert.equal(r.code, 0);
  assert.ok(j.toolNotes.some((n) => n.id === 'tool-publish-dir'));
  assert.ok(!j.findings.some((f) => /notes/.test(f.file)));
  fs.rmSync(dir, { recursive: true, force: true });
});

// ------------------------------------------------------------ F1-11 reader files

test('F1-11: llms and JSON-LD print twoReader.description only, and say so when it is empty', () => {
  const dir = tmp();
  const withDesc = write(dir, 'a.json', { milkdesign: 1, project: { name: 'Cedar', url: 'https://x.ca', summary: 'INTERNAL NOTE' }, twoReader: { description: 'Bread in a made-up town.' }, facts: [{ id: 'name', value: 'Cedar' }, { id: 'email-accounts', value: 'bills@x.ca' }] });
  const noDesc = write(dir, 'b.json', { milkdesign: 1, project: { name: 'Cedar', url: 'https://x.ca', summary: 'INTERNAL NOTE' }, facts: [{ id: 'name', value: 'Cedar' }] });
  const run4 = (args) => spawnSync(process.execPath, [READER, ...args], { encoding: 'utf8' });
  const a = run4(['llms', '--design', withDesc]);
  assert.match(a.stdout, /^> Bread in a made-up town\.$/m);
  assert.doesNotMatch(a.stdout, /INTERNAL/);
  assert.match(a.stdout, /Email accounts: bills@x\.ca/);
  const b = run4(['llms', '--design', noDesc]);
  assert.doesNotMatch(b.stdout, /^> /m);
  assert.doesNotMatch(b.stdout, /INTERNAL/);
  assert.match(b.stderr, /twoReader\.description is empty/);
  const j = run4(['jsonld', '--design', noDesc]);
  assert.ok(!('description' in JSON.parse(j.stdout)));
  assert.match(j.stderr, /description is empty/);
  assert.equal(JSON.parse(run4(['jsonld', '--design', withDesc]).stdout).description, 'Bread in a made-up town.');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('F1-11: jsonld --into inserts before </head>, replaces between markers, and is idempotent', () => {
  const dir = tmp();
  const design = write(dir, 'a.json', { milkdesign: 1, project: { name: 'Cedar', url: 'https://x.ca' }, twoReader: { description: 'Bread.' }, facts: [{ id: 'name', value: 'Cedar' }] });
  const htmlFile = write(dir, 'index.html', page('<h1>Hi</h1>'));
  const go = () => spawnSync(process.execPath, [READER, 'jsonld', '--design', design, '--into', htmlFile], { encoding: 'utf8' });
  assert.equal(go().status, 0);
  const once = fs.readFileSync(htmlFile, 'utf8');
  assert.match(once, /<!-- jsonld:start -->\n<script type="application\/ld\+json">[\s\S]*<\/script>\n<!-- jsonld:end -->\n<\/head>/);
  go();
  assert.equal(fs.readFileSync(htmlFile, 'utf8'), once, 'second run changes nothing');
  const marked = write(dir, 'm.html', '<html><head><!-- jsonld:start -->old<!-- jsonld:end --></head><body></body></html>');
  spawnSync(process.execPath, [READER, 'jsonld', '--design', design, '--into', marked]);
  const m = fs.readFileSync(marked, 'utf8');
  assert.ok(!m.includes('old') && m.includes('"@type"') && m.split('jsonld:start').length === 2);
  const none = write(dir, 'n.html', '<p>no head</p>');
  assert.equal(spawnSync(process.execPath, [READER, 'jsonld', '--design', design, '--into', none]).status, 64);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('F1-11: 1N stays within 155 lines and documents the new keys', () => {
  const text = fs.readFileSync(path.join(ROOT, 'references', '1N_two-reader.md'), 'utf8');
  assert.ok(text.split('\n').length <= 155);
  for (const w of ['phone-', 'email-', 'twoReader.noindex', 'twoReader.description', '--into']) assert.ok(text.includes(w), w);
});

// ------------------------------------------------------------ F1-12 dead anchors

test('F1-12: #book with no form behind it does not satisfy the job; a form target does', () => {
  const d = DESIGN({ job: { primary: 'book', action: '#book' } });
  const dead = run('job-action-missing', { 'index.html': page('<a href="#book">Book now</a>') }, { design: d });
  assert.equal(dead.length, 1);
  assert.match(dead[0].message, /there is no form and no link to #book/);
  const alive = page('<a href="#book">Book now</a><section id="book"><form action="/s"><input name="a"></form></section>');
  expectNone(run('job-action-missing', { 'index.html': alive }, { design: d }), 'job-action-missing');
  const named = run('job-action-missing', { 'index.html': page('<a href="#book">Book</a>') }, { design: DESIGN({ job: { primary: 'quote', action: '#q', form: '#quote' } }) });
  assert.match(named[0].message, /there is no form matching #quote and no link to #q/);
});

// ------------------------------------------------------------ F1-13 4A fingerprint

test('F1-13: two sites with the run 1 skeleton and made-up names conflict on the fingerprint', () => {
  const dir = tmp();
  const registryFile = path.join(dir, 'reg.json');
  const axes = path.join(FIX, '5L_axes.json');
  const base = JSON.parse(fs.readFileSync(path.join(FIX, '5L_design.json'), 'utf8'));
  const mk = (name, slugName, trade, patch = {}) => {
    const d = JSON.parse(JSON.stringify(base));
    d.project = { ...d.project, slug: slugName, trade, schemaType: undefined };
    d.axes = { ...d.axes, ...patch };
    d.signature = { family: 'f-' + slugName, firstScreen: 'x' };
    return write(dir, name + '.json', d);
  };
  const FAR = { paper: 'dark-neutral', display: 'mono', body: 'mono-text', accent: 'blue', hero: 'price-lead', nav: 'bottom-dock', cta: 'sticky-bar', headingAlign: 'centered', width: 'offset-grid', rhythm: 'crescendo', close: 'quiet-footer', sequence: ['price-set', 'big-line', 'map-and-towns', 'strip'] };
  const go = (cmd, d, site, extra = []) => sig.run([cmd, '--design', d, '--registry', registryFile, '--axes', axes, ...(site ? ['--site', site] : []), ...extra]);
  const a = mk('a', 'alder-bay', 'mowing', FAR);
  const b = mk('b', 'quarry-hill', 'mowing', { paper: 'light-cool', display: 'slab-serif', body: 'slab-text', accent: 'green', hero: 'type-poster', nav: 'top-links-quiet', cta: 'block-button', headingAlign: 'numbered', width: 'narrow-column', rhythm: 'steady', close: 'map-close', sequence: ['lead-and-list', 'gallery-run', 'fact-table', 'process-line'] });
  const reg = go('register', a, path.join(FIX, '5T_same-a'));
  assert.equal(reg.code, 0, reg.err);
  assert.ok(JSON.parse(fs.readFileSync(registryFile, 'utf8')).entries[0].fingerprint, 'fingerprint stored');
  { const alone = go('check', b); assert.equal(alone.code, 0, 'declared axes alone differ: ' + alone.out + alone.err); }
  const same = go('check', b, path.join(FIX, '5T_same-b'));
  assert.equal(same.code, 1);
  assert.match(same.out, /skeleton-fingerprint with alder-bay: the built pages are the same skeleton on [5-8] of 8 features/);
  const different = go('check', b, path.join(FIX, '5R_clean-site'));
  assert.equal(different.code, 0, different.out);
  const fp = sig.fingerprintSite(path.join(FIX, '5T_same-a'));
  assert.deepEqual(fp, { header: '3+button', heroCols: 2, heroMedia: 'photo', ctaPair: 'or-call', h1Shape: 'service-in-place', bodyFace: 'inter', h2Align: 'start', width: 'standard', linkStyle: 'underline', h1End: 'other' });
  fs.rmSync(dir, { recursive: true, force: true });
});

// ------------------------------------------------------------ F1-14 baseline

test('F1-14: unverified baseline entries need a guard and print one tool note', () => {
  const base = ctxMod.loadBaseline();
  for (const id of ['field-sizing', 'scroll-driven-animations']) {
    const f = base.features.find((x) => x.id === id);
    assert.equal(f.verified, false);
    assert.ok(f.verifyNote);
  }
  const ctx = makeCtx({ files: { 'a.css': '.a { field-sizing: content; }\n.b { animation-timeline: scroll(); }\n' } });
  const f = runRule('css-unguarded-feature', ctx);
  assert.equal(f.length, 2);
  assert.equal(ctx.notes.filter((n) => n.id === 'tool-unverified-baseline').length, 1);
  cleanCtx(ctx);
});

// ------------------------------------------------------------ F1-15 sameness rules

test('F1-15: the tell-same fixture fires all six sameness ids', async () => {
  const r = await cli([path.join(FIX, '5T_tell-same'), '--owner-file', 'none', '--format', 'json']);
  const ids = new Set(JSON.parse(r.out).findings.map((f) => f.rule));
  for (const id of ['tell-base-unchanged', 'tell-signature-late', 'tell-hero-fact-table', 'tell-default-header', 'tell-or-call-pair', 'copy-credential-template']) assert.ok(ids.has(id), id);
});

test('F1-15: sameness rules stay quiet on near misses', () => {
  const sig1 = DESIGN({ signature: { family: 'x' } });
  expectNone(run('tell-signature-late', { 'index.html': page('<main><h1 data-signature>Hi</h1></main>') }, { design: sig1 }), 'tell-signature-late');
  expectFinding(run('tell-signature-late', { 'index.html': page('<main><h1>Hi</h1></main>') }, { design: sig1 }), 'tell-signature-late');
  expectNone(run('tell-signature-late', { 'index.html': page('<main><h1>Hi</h1></main>') }), 'tell-signature-late');
  const dl = '<dl><dt>Phone</dt><dd>1</dd><dt>Hours</dt><dd>2</dd><dt>Area</dt><dd>3</dd></dl>';
  expectFinding(run('tell-hero-fact-table', { 'index.html': page('<main><section><h1>Hi</h1>' + dl + '</section></main>') }), 'tell-hero-fact-table');
  expectNone(run('tell-hero-fact-table', { 'index.html': page('<main><section><h1>Hi</h1><svg></svg>' + dl + '</section></main>') }), 'tell-hero-fact-table');
  expectNone(run('tell-hero-fact-table', { 'index.html': page('<main><section><h1>Hi</h1><dl><dt>Phone</dt><dd>1</dd><dt>Hours</dt><dd>2</dd></dl></section></main>') }), 'tell-hero-fact-table');
  const hdr = (links) => page('<header><a href="/">Brand</a>' + links + '</header><main><h1>Hi</h1></main>');
  expectNone(run('tell-default-header', { 'index.html': hdr('<a href="/a">A</a><a href="/b">B</a>') }), 'tell-default-header');
  expectNone(run('tell-default-header', { 'index.html': hdr('<a href="/a">A</a><a class="btn" href="/c">Go</a>') }), 'tell-default-header');
  expectFinding(run('tell-default-header', { 'index.html': hdr('<a href="/a">A</a><a href="/b">B</a><a class="button" href="/c">Go</a>') }), 'tell-default-header');
  expectNone(run('tell-or-call-pair', { 'index.html': page('<main><h1>Hi</h1><p>or call <a href="tel:+12505550101">us</a></p></main>') }), 'tell-or-call-pair');
  expectNone(run('copy-credential-template', { 'index.html': page('<main><h1>Roof leaks fixed by Friday</h1><p>Since the flood, we only do one job.</p></main>') }), 'copy-credential-template');
  expectFinding(run('copy-credential-template', { 'index.html': page('<main><section><h1>Hello</h1><p>Moss Roofing has repaired roofs in town since 2004.</p></section></main>') }), 'copy-credential-template');
});

test('F1-15: base placeholders by marker comment or by two starter grays', () => {
  expectFinding(run('tell-base-unchanged', { 'a.css': '/* base-placeholder: x */\n:root { --a: red; }\n' }), 'tell-base-unchanged', 1);
  expectFinding(run('tell-base-unchanged', { 'a.css': ':root { --paper: #8c8c8c; --muted: #262626; }\n' }), 'tell-base-unchanged');
  expectNone(run('tell-base-unchanged', { 'a.css': ':root { --ink: #000000; --accent-ink: #ffffff; --font-display: var(--font-body); }\n' }), 'tell-base-unchanged');
});

test('F1-15: tell-pending-photo, a11y-title-generic and a11y-role-button-keys', () => {
  const slot = page('<div data-pending-photo="finished-job"></div>');
  const live = DESIGN({ project: { slug: 'x', stage: 'live' } });
  expectFinding(run('tell-pending-photo', { 'index.html': slot }, { design: live }), 'tell-pending-photo', 8);
  expectNone(run('tell-pending-photo', { 'index.html': slot }, { design: DESIGN() }), 'tell-pending-photo');
  const title = (t) => '<!doctype html><html lang="en"><head><title>' + t + '</title></head><body><h1>x</h1></body></html>';
  for (const t of ['Home', 'Untitled', 'Cedar']) expectFinding(run('a11y-title-generic', { 'index.html': title(t) }), 'a11y-title-generic');
  expectNone(run('a11y-title-generic', { 'index.html': title('Cedar Row Bakery | Menu') }), 'a11y-title-generic');
  expectFinding(run('a11y-role-button-keys', { 'index.html': page('<div role="button" tabindex="0" onclick="go()">Go</div>') }), 'a11y-role-button-keys');
  expectNone(run('a11y-role-button-keys', { 'index.html': page('<div role="button" tabindex="0" onclick="go()" onkeydown="go()">Go</div>') }), 'a11y-role-button-keys');
});

// ------------------------------------------------------------ F1-16 messages

test('F1-16: the llms phone mismatch is reported once; image loading skips header logos; friction ignores honeypots and radio groups', () => {
  const d = DESIGN({ facts: [{ id: 'phone', value: '250 555 0142' }] });
  const files = { 'index.html': page('<a href="/llms.txt">s</a><p>250 555 0142</p>'), 'llms.txt': '# Cedar\n\n- Phone: 250 555 0100\n' };
  const ctx = makeCtx({ files, design: d });
  const nap = runRule('reader-nap-mismatch', ctx);
  const llms = runRule('reader-llms', ctx);
  cleanCtx(ctx);
  assert.equal(nap.length, 1);
  assert.ok(!llms.some((f) => /phone/.test(f.message)));
  const imgs = '<header><img src="logo.png" width="80" height="30" alt="Logo"></header><main><section><h1>Hi</h1><img src="small.png" width="100" height="100" alt="a" loading="lazy"><img src="big.png" width="1200" height="800" alt="b" fetchpriority="high"></section></main>';
  assert.deepEqual(run('perf-image-loading', { 'index.html': page(imgs) }), []);
  const lazyBig = '<header><img src="logo.png" width="80" height="30" alt="Logo" fetchpriority="high"></header><main><section><h1>Hi</h1><img src="big.png" width="1200" height="800" alt="b" loading="lazy"></section></main>';
  const f = run('perf-image-loading', { 'index.html': page(lazyBig) });
  assert.ok(f.some((x) => /lazy loaded/.test(x.message)));
  const field = (n) => '<input name="f' + n + '" required>';
  const many = '<form action="/s">' + [1, 2, 3, 4].map(field).join('') + '<input name="hp" tabindex="-1" autocomplete="off"><div style="display:none"><input name="z"></div>' +
    '<input type="radio" name="when" value="a" required><input type="radio" name="when" value="b"><input type="radio" name="when" value="c"></form>';
  expectNone(run('job-form-friction', { 'index.html': page(many) }), 'job-form-friction');
  const six = '<form action="/s">' + [1, 2, 3, 4, 5, 6].map(field).join('') + '</form>';
  expectFinding(run('job-form-friction', { 'index.html': page(six) }), 'job-form-friction');
});

// ------------------------------------------------------------ housekeeping

test('acceptance: clean site passes with zero findings, tell site fails, speed, no dashes in owned files', async () => {
  const t0 = Date.now();
  const clean = await cli([path.join(FIX, '5R_clean-site'), '--owner-file', 'none', '--format', 'json']);
  const elapsed = Date.now() - t0;
  const j = JSON.parse(clean.out);
  assert.equal(clean.code, 0);
  assert.deepEqual(j.findings, []);
  assert.deepEqual(j.toolNotes, []);
  assert.ok(elapsed < 500, 'full check took ' + elapsed + ' ms');
  assert.equal((await cli([path.join(FIX, '5S_tell-site'), '--owner-file', 'none'])).code, 1);
  const files = [
    ...fs.readdirSync(CHECK).map((f) => path.join(CHECK, f)),
    path.join(ROOT, 'scripts', '4A_signature.mjs'), path.join(ROOT, 'scripts', '4C_extract.mjs'), path.join(ROOT, 'scripts', '4D_reader-files.mjs'),
    path.join(ROOT, '0A_README.md'), ...['1G_states-forms', '1J_accessibility', '1L_modern-css', '1N_two-reader'].map((n) => path.join(ROOT, 'references', n + '.md')),
    path.join(ROOT, 'templates', '2D_handoff.template.md'), path.join(ROOT, 'templates', '2F_llms.template.txt'), path.join(HERE, '5T_checker-fixes.test.mjs'),
  ];
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    assert.ok(!new RegExp('[\\u2013\\u2014]').test(text), 'dash in ' + f);
    if (/\.mjs$/.test(f) && !/5T_/.test(f)) {
      assert.ok(!/[^\x00-\x7f]/.test(text), 'non-ASCII in ' + f);
      assert.ok(!/node:(http|https|net|dns|tls|child_process)|\beval\s*\(|\bfetch\s*\(/.test(text), 'network, child process or eval in ' + f);
    }
  }
});
