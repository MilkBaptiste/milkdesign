// 5D_engine.test.mjs
// Purpose: tests the command line engine, context, report formats and the signature registry.
// Copyright 2026 Malik Baptiste. MIT License.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const CHECK = path.join(ROOT, 'scripts', 'milkcheck');
const FIX = path.join(HERE, 'fixtures');
const imp = (p) => import(pathToFileURL(p).href);
const engine = await imp(path.join(CHECK, '3A_milkcheck.mjs'));
const ctxMod = await imp(path.join(CHECK, '3E_context.mjs'));
const report = await imp(path.join(CHECK, '3L_report.mjs'));
const sig = await imp(path.join(ROOT, 'scripts', '4A_signature.mjs'));
const product = ctxMod.loadProduct();
const CLI = path.join(CHECK, '3A_' + product.checker + '.mjs');
const SIG_CLI = path.join(ROOT, 'scripts', '4A_signature.mjs');

const PAGE = '<!doctype html>\n<html lang="en">\n<head>\n<title>Test Shop</title>\n</head>\n<body>\n<main>\n<h1>Hello</h1>\n<p>Call 250 555 0142</p>\n</main>\n</body>\n</html>\n';

function site(files, extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdeng-'));
  const siteDir = path.join(dir, 'site');
  fs.mkdirSync(siteDir, { recursive: true });
  for (const [rel, text] of Object.entries(files)) {
    const abs = path.join(siteDir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, text);
  }
  for (const [rel, data] of Object.entries(extra)) fs.writeFileSync(path.join(dir, rel), typeof data === 'string' ? data : JSON.stringify(data));
  return { dir, siteDir };
}

// A rule that fires on line 1 of every page (or sheet when sheetToo).
const fire = (id, props = {}) => ({
  id,
  check: (ctx, item) => (item === undefined ? [{ file: ctx.docs[0].path, line: 1, message: 'fired ' + id, ...props }] : item.root ? [{ line: 1, message: 'fired ' + id, ...props }] : []),
});
const fireSite = (id, props = {}) => ({ id, check: (ctx) => [{ file: ctx.docs[0].path, line: 2, message: 'site ' + id, ...props }] });
const BASE = ['--no-design', '--owner-file', 'none', '--no-color'];

async function runJSON(dir, modules, extraArgs = [], io = {}) {
  const r = await engine.run([dir, ...BASE, '--format', 'json', ...extraArgs], { modules, ...io });
  return { ...r, data: r.out ? JSON.parse(r.out) : null };
}

test('1. runs with no rule modules (exit 0) and with injected rules', async () => {
  const { siteDir } = site({ 'index.html': PAGE });
  const none = await runJSON(siteDir, {});
  assert.equal(none.code, 0);
  assert.equal(none.data.pass, true);
  assert.equal(none.data.findings.length, 0);
  const real = await engine.run([siteDir, ...BASE, '--format', 'json']);
  assert.ok(real.code === 0 || real.code === 1);
  const some = await runJSON(siteDir, { '3F': [fire('tell-eyebrow')] });
  assert.equal(some.data.findings.length, 1);
  assert.equal(some.data.findings[0].rule, 'tell-eyebrow');
  assert.equal(some.data.findings[0].file, 'index.html');
});

test('2. exit 1 only when a block exists; score never decides', async () => {
  const { siteDir } = site({ 'index.html': PAGE });
  const oneBlock = await runJSON(siteDir, { '3G': [fire('copy-placeholder')] });
  assert.equal(oneBlock.code, 1);
  assert.equal(oneBlock.data.pass, false);
  assert.ok(oneBlock.data.score >= 80, 'one block leaves a high score');
  const many = [];
  for (const r of ['tell-glow', 'tell-glass', 'tell-eyebrow', 'tell-gradient-text', 'a11y-headings', 'perf-fonts', 'css-tiny-text', 'css-vh-full', 'job-tel-link', 'reader-js-only']) many.push(fire(r));
  const low = await runJSON(siteDir, { '3F': many.slice(0, 4), '3H': [many[4]], '3I': [many[5]], '3J': [many[6], many[7]], '3K': [many[8], many[9]] });
  assert.equal(low.code, 0);
  assert.equal(low.data.pass, true);
  assert.ok(low.data.score < 100);
  const text = await engine.run([siteDir, ...BASE], { modules: { '3G': [fire('copy-placeholder')] } });
  const last = text.out.trim().split('\n').pop();
  assert.ok(last.startsWith(product.checker.toUpperCase() + ': FAIL'), last);
  const ok = await engine.run([siteDir, ...BASE], { modules: {} });
  assert.ok(ok.out.trim().split('\n').pop().startsWith(product.checker.toUpperCase() + ': PASS'));
});

test('3. downgrade turns a block into a suggestion; only copy-dash upgrades', async () => {
  const { siteDir, dir } = site({ 'index.html': PAGE });
  const down = await runJSON(siteDir, { '3H': [fire('a11y-contrast-text', { downgrade: true })] });
  assert.equal(down.code, 0);
  assert.equal(down.data.findings[0].tier, 'suggestion');
  assert.equal(down.data.findings[0].priority, 'high');
  const owner = path.join(dir, 'owner.json');
  fs.writeFileSync(owner, JSON.stringify({ house: { dashes: 'block' } }));
  const mods = { '3G': [fire('copy-dash'), fire('copy-filler')] };
  const r = await engine.run([siteDir, '--no-design', '--owner-file', owner, '--format', 'json'], { modules: mods });
  const d = JSON.parse(r.out);
  assert.equal(d.findings.find((f) => f.rule === 'copy-dash').tier, 'block');
  assert.equal(d.findings.find((f) => f.rule === 'copy-filler').tier, 'suggestion');
  assert.equal(r.code, 1);
  const plain = await runJSON(siteDir, mods);
  assert.equal(plain.data.findings.find((f) => f.rule === 'copy-dash').tier, 'suggestion');
  assert.equal(plain.code, 0);
});

test('4. silences: inline html, inline css, project quiet list, refused for blocks', async () => {
  const html = '<!doctype html>\n<html lang="en">\n<head><title>T</title>\n<style>\n/* ' + product.silenceTag + ': perf-transition-all | demo */\n.a { transition: all 1s; }\n.b { color: red; }\n</style>\n</head>\n<body>\n<!-- ' + product.silenceTag + ': tell-eyebrow | shop sign -->\n<p class="x">one</p>\n<p>two</p>\n<!-- ' + product.silenceTag + ': copy-placeholder -->\n<p>three</p>\n</body>\n</html>\n';
  const css = '/* ' + product.silenceTag + ': css-tiny-text */\n.s { font-size: 8px; }\n.t { font-size: 8px; }\n';
  const { siteDir, dir } = site({ 'index.html': html, 'a.css': css });
  const lineRule = (id, lines) => ({ id, check: (ctx, item) => (item.root ? lines.map((l) => ({ line: l })) : []) });
  const cssRule = (id, lines) => ({ id, check: (ctx) => ctx.sheets.filter((x) => !x.inline).flatMap((x) => lines.map((l) => ({ file: x.path, line: l }))) });
  const inlineCssRule = (id, lines) => ({ id, check: (ctx) => ctx.sheets.filter((x) => x.inline).flatMap((x) => lines.map((l) => ({ file: x.path, line: l }))) });
  const mods = {
    '3F': [lineRule('tell-eyebrow', [12, 13])],
    '3G': [lineRule('copy-placeholder', [15])],
    '3I': [inlineCssRule('perf-transition-all', [6, 7])],
    '3J': [cssRule('css-tiny-text', [2, 3])],
  };
  const r = await runJSON(siteDir, mods);
  const by = (rule, line) => r.data.findings.find((f) => f.rule === rule && f.line === line);
  assert.equal(by('tell-eyebrow', 12).silenced, true, 'html comment covers next element');
  assert.equal(by('tell-eyebrow', 13).silenced, false, 'does not leak to the next element');
  assert.equal(by('perf-transition-all', 6).silenced, true, 'css comment covers the next rule');
  assert.equal(by('perf-transition-all', 7).silenced, false);
  assert.equal(by('css-tiny-text', 2).silenced, true);
  assert.equal(by('css-tiny-text', 3).silenced, false);
  assert.equal(by('copy-placeholder', 15).silenced, false, 'blocks cannot be silenced');
  assert.ok(r.data.toolNotes.some((n) => n.id === 'tool-silence-refused'));
  assert.equal(r.code, 1);
  // project quiet list
  const design = path.join(dir, 'design.json');
  fs.writeFileSync(design, JSON.stringify({ quiet: [{ rule: 'tell-eyebrow', where: '*', reason: 'all' }, { rule: 'copy-placeholder', where: 'index.html' }] }));
  const q = await engine.run([siteDir, '--design', design, '--owner-file', 'none', '--format', 'json'], { modules: mods });
  const qd = JSON.parse(q.out);
  assert.ok(qd.findings.filter((f) => f.rule === 'tell-eyebrow').every((f) => f.silenced));
  assert.equal(qd.findings.find((f) => f.rule === 'copy-placeholder').silenced, false);
  assert.ok(qd.toolNotes.some((n) => n.id === 'tool-silence-refused'));
});

test('5. hook: reads stdin JSON, file-scope blocks only, partials skipped, exit 2', async () => {
  const { siteDir } = site({ 'page.html': PAGE, 'partial.html': '<p>just a piece</p>\n', 'note.txt': 'x' });
  const mods = { '3G': [fire('copy-placeholder')], '3F': [fire('tell-eyebrow')], '3H': [fireSite('a11y-focus-hidden')] };
  const hook = (file, extra = {}) => engine.run(['--hook', '--no-design', '--owner-file', 'none'], { modules: mods, stdin: JSON.stringify({ tool_input: { file_path: file } }), ...extra });
  const blocked = await hook(path.join(siteDir, 'page.html'));
  assert.equal(blocked.code, 2);
  assert.match(blocked.err, /copy-placeholder/);
  assert.doesNotMatch(blocked.err, /tell-eyebrow/);
  assert.doesNotMatch(blocked.err, /a11y-focus-hidden/);
  assert.equal((await hook(path.join(siteDir, 'partial.html'))).code, 0);
  assert.equal((await hook(path.join(siteDir, 'note.txt'))).code, 0);
  assert.equal((await hook(path.join(siteDir, 'missing.html'))).code, 0);
  const clean = await engine.run(['--hook', '--no-design', '--owner-file', 'none'], { modules: {}, stdin: JSON.stringify({ tool_input: { file_path: path.join(siteDir, 'page.html') } }) });
  assert.equal(clean.code, 0);
  const viaCli = spawnSync(process.execPath, [CLI, '--hook', '--no-design', '--owner-file', 'none'], { input: '{"tool_input":{"file_path":"' + path.join(siteDir, 'note.txt').replace(/\\/g, '\\\\') + '"}}', encoding: 'utf8' });
  assert.equal(viaCli.status, 0);
});

test('5b. usage errors exit 64, bad design exits 3', async () => {
  const { siteDir, dir } = site({ 'index.html': PAGE });
  assert.equal((await engine.run([])).code, 64);
  assert.equal((await engine.run(['--bogus'])).code, 64);
  assert.equal((await engine.run([siteDir, '--format', 'xml'])).code, 64);
  assert.equal((await engine.run([siteDir, '--only', 'not-a-rule'])).code, 64);
  assert.equal((await engine.run([path.join(dir, 'nope')])).code, 64);
  assert.equal((await engine.run(['--explain', 'nope'])).code, 64);
  const badDesign = path.join(dir, 'bad.json');
  fs.writeFileSync(badDesign, JSON.stringify({ lane: 'medium' }));
  const r = await engine.run([siteDir, '--design', badDesign]);
  assert.equal(r.code, 3);
  assert.match(r.out, /BLOCK\s+tool-design-broken\s+Design data is broken: .*lane/);
  assert.ok(r.out.trim().split('\n').pop().startsWith(product.checker.toUpperCase() + ': FAIL (design data broken)'));
  const cli = spawnSync(process.execPath, [CLI, siteDir, '--design', badDesign], { encoding: 'utf8' });
  assert.equal(cli.status, 3);
  assert.equal(spawnSync(process.execPath, [CLI], { encoding: 'utf8' }).status, 64);
});

test('6. all five formats are valid; sarif carries registry metadata', async () => {
  const { siteDir } = site({ 'index.html': PAGE });
  const mods = { '3G': [fire('copy-placeholder')], '3F': [fire('tell-pending-photo')] };
  const out = {};
  for (const f of ['text', 'json', 'md', 'sarif', 'github']) {
    const r = await engine.run([siteDir, ...BASE, '--format', f], { modules: mods });
    out[f] = r.out;
    assert.ok(/^[\x00-\x7f]*$/.test(r.out), f + ' output is ASCII');
  }
  assert.match(out.text, /BLOCK\s+copy-placeholder/);
  assert.match(out.text, /SUGGESTION high\s+tell-pending-photo/);
  assert.match(out.text, /fix: /);
  const j = JSON.parse(out.json);
  for (const k of ['tool', 'version', 'root', 'design', 'baselineChecked', 'pass', 'score', 'counts', 'categories', 'findings', 'toolNotes']) assert.ok(k in j, k);
  for (const k of ['rule', 'tier', 'priority', 'category', 'file', 'line', 'col', 'message', 'evidence', 'fix', 'silenced']) assert.ok(k in j.findings[0], k);
  const s = JSON.parse(out.sarif);
  assert.equal(s.version, '2.1.0');
  assert.ok(s.$schema.includes('sarif-2.1.0'));
  const run = s.runs[0];
  assert.equal(run.tool.driver.rules.length, 90);
  assert.equal(run.tool.driver.name, product.checker);
  const levels = Object.fromEntries(run.results.map((x) => [x.ruleId, x.level]));
  assert.equal(levels['copy-placeholder'], 'error');
  assert.equal(levels['tell-pending-photo'], 'warning');
  assert.equal(run.results[0].locations[0].physicalLocation.region.startLine >= 1, true);
  assert.equal(run.results[0].ruleIndex, run.tool.driver.rules.findIndex((x) => x.id === run.results[0].ruleId));
  assert.match(out.github, /^::error file=index\.html,line=1/m);
  assert.match(out.github, /^::warning file=index\.html/m);
  assert.match(out.md, /\| tells \|/);
  assert.match(out.md, /## index\.html/);
  assert.match(out.text, /MILKCHECK: FAIL \(block 1, high 1, same 0, suggestion 1, silenced 0\) score \d+ \((strong|good|fair|weak)\)/);
  assert.ok(j.counts.high === 1 && j.counts.same === 0);
  const lowOne = await engine.run([siteDir, ...BASE, '--format', 'github'], { modules: { '3F': [fire('tell-glass')] } });
  assert.match(lowOne.out, /^::notice file=index\.html/m);
  const sl = await engine.run([siteDir, ...BASE, '--format', 'sarif'], { modules: { '3F': [fire('tell-glass')] } });
  assert.equal(JSON.parse(sl.out).runs[0].results[0].level, 'note');
});

test('6b. score formula, caps, silenced cost nothing, evidence dashes print as ASCII', () => {
  const mk = (o) => ({ rule: 'r', category: 'tells', tier: 'suggestion', priority: 'high', silenced: false, ...o });
  assert.equal(report.scoreFindings([mk({ tier: 'block' })]).score, 85);
  assert.equal(report.scoreFindings([1, 2, 3].map(() => mk({ tier: 'block' }))).score, 70, 'block cap 30 per rule');
  assert.equal(report.scoreFindings([1, 2, 3, 4, 5].map(() => mk({}))).score, 88, 'high cap 12');
  assert.equal(report.scoreFindings([1, 2, 3, 4].map(() => mk({ priority: 'low' }))).score, 98, 'low cap 2');
  assert.equal(report.scoreFindings([mk({ silenced: true, tier: 'block' }), mk({ category: 'tool' })]).score, 100);
  const s = report.scoreFindings([mk({ category: 'job', tier: 'block', rule: 'a' }), mk({ rule: 'b' })]);
  assert.equal(s.categories.job.score, 85);
  assert.equal(s.categories.tells.score, 96);
  assert.equal(report.ascii('a\u2014b\u2013c'), 'a<U+2014>b<U+2013>c');
  assert.equal(report.bandOf(95), 'strong');
  assert.equal(report.bandOf(85), 'strong');
  assert.equal(report.bandOf(84), 'good');
  assert.equal(report.bandOf(70), 'good');
  assert.equal(report.bandOf(69), 'fair');
  assert.equal(report.bandOf(50), 'fair');
  assert.equal(report.bandOf(49), 'weak');
});

test('6c. max-per-rule, show filter, quiet, list-rules, explain, version', async () => {
  const { siteDir } = site({ 'index.html': PAGE });
  const many = { id: 'tell-glow', check: (ctx) => [1, 2, 3, 4, 5, 6, 7].map((l) => ({ file: ctx.docs[0].path, line: l })) };
  const r = await engine.run([siteDir, ...BASE, '--max-per-rule', '2'], { modules: { '3F': [many] } });
  assert.equal((r.out.match(/SUGGESTION/g) || []).length, 2);
  assert.match(r.out, /\+5 more tell-glow/);
  const blockOnly = await engine.run([siteDir, ...BASE, '--show', 'block'], { modules: { '3F': [many] } });
  assert.doesNotMatch(blockOnly.out, /SUGGESTION/);
  assert.match(blockOnly.out, /suggestion 7/);
  const lr = await engine.run(['--list-rules']);
  assert.match(lr.out, /90 rules, 18 blocks/);
  assert.equal(JSON.parse((await engine.run(['--list-rules', '--format', 'json'])).out).count, 90);
  const ex = await engine.run(['--explain', 'copy-dash']);
  assert.match(ex.out, /why:/);
  assert.match(ex.out, /reference: references\/1H_copy\.md/);
  assert.match((await engine.run(['--version'])).out, new RegExp(product.checker + ' ' + product.version.replace(/\./g, '\\.')));
  const only = await engine.run([siteDir, ...BASE, '--only', 'copy', '--format', 'json'], { modules: { '3F': [many], '3G': [fire('copy-filler')] } });
  assert.deepEqual(JSON.parse(only.out).findings.map((f) => f.rule), ['copy-filler']);
  const skip = await engine.run([siteDir, ...BASE, '--skip', 'tells', '--format', 'json'], { modules: { '3F': [many], '3G': [fire('copy-filler')] } });
  assert.deepEqual(JSON.parse(skip.out).findings.map((f) => f.rule), ['copy-filler']);
});

test('6d. a throwing rule becomes a tool note, not a crash; --out and --save write files', async () => {
  const { siteDir, dir } = site({ 'index.html': PAGE });
  const boom = { id: 'tell-glow', check: () => { throw new Error('kaboom'); } };
  const r = await runJSON(siteDir, { '3F': [boom, fire('tell-glass')] });
  assert.equal(r.code, 0);
  assert.ok(r.data.toolNotes.some((n) => n.id === 'tool-rule-error' && /kaboom/.test(n.message)));
  assert.equal(r.data.findings.length, 1);
  const outFile = path.join(dir, 'out', 'r.json');
  const w = await engine.run([siteDir, ...BASE, '--format', 'json', '--out', outFile], { modules: {} });
  assert.equal(w.out, '');
  assert.equal(JSON.parse(fs.readFileSync(outFile, 'utf8')).pass, true);
  const design = path.join(dir, product.projectDir, product.designData);
  fs.mkdirSync(path.dirname(design), { recursive: true });
  fs.writeFileSync(design, '{}');
  const saved = await engine.run([siteDir, '--owner-file', 'none', '--save'], { modules: {} });
  assert.equal(saved.code, 0);
  assert.ok(fs.existsSync(path.join(dir, product.projectDir, '1A_last-check.json')));
});

test('7. reader view has every part; facts-only runs only its 3 rules', async () => {
  const page = '<!doctype html>\n<html lang="en">\n<head>\n<title>Test Shop</title>\n<meta name="description" content="Bikes fixed.">\n<script type="application/ld+json">{"@context":"https://schema.org","@type":"BikeStore","name":"Test Shop"}</script>\n</head>\n<body>\n<h1>Test Shop</h1>\n<h2>Repairs</h2>\n<p>Call 250 555 0142 or see <a href="/llms.txt">summary</a>.</p>\n<img src="a.jpg" alt="A bike">\n<form action="/send"><label for="n">Name</label><input id="n" name="n" required autocomplete="name"><button>Send</button></form>\n</body>\n</html>\n';
  const { siteDir, dir } = site({ 'index.html': page, 'llms.txt': '# Test Shop\n' });
  const design = path.join(FIX, '5L_design.json');
  const rv = await engine.run([siteDir, '--design', design, '--owner-file', 'none', '--reader-view'], { modules: {} });
  assert.equal(rv.code, 0);
  for (const part of ['title: Test Shop', 'description: Bikes fixed.', 'lang: en', 'outline:', 'h1 Test Shop', 'h2 Repairs', 'facts:', '[x] name: Test Shop', 'links (first', 'summary -> /llms.txt', 'forms:', 'Name | type text | required yes | autocomplete name', 'images (alt):', 'a.jpg: A bike', 'visible words: human', 'machine', 'json-ld:', 'BikeStore', 'llms.txt: present, linked']) {
    assert.ok(rv.out.includes(part), 'reader view missing: ' + part + '\n' + rv.out);
  }
  assert.ok(!rv.out.includes('Not for print'), 'show-false facts never print');
  const seen = [];
  const spy = (id) => ({ id, check: (ctx, item) => { seen.push(id); return []; } });
  const ids = ['reader-facts-missing', 'reader-nap-mismatch', 'reader-noindex', 'job-tel-link', 'job-fake-send', 'copy-dash'];
  const fo = await engine.run([siteDir, '--design', design, '--owner-file', 'none', '--facts-only', '--no-color'], { modules: { '3K': ids.slice(0, 5).map(spy), '3G': [spy('copy-dash')] } });
  assert.equal(fo.code, 0);
  assert.deepEqual([...new Set(seen)].sort(), ['job-tel-link', 'reader-facts-missing', 'reader-nap-mismatch']);
  assert.match(fo.out, /\[x\] name/);
  assert.match(fo.out, /\[x\] phone/);
  assert.ok(!fo.out.includes('Not for print'));
  void dir;
});

test('8. loadDesign rejects a bad enum with the key name and fills defaults', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mddes-'));
  const write = (o) => { const f = path.join(dir, 'd.json'); fs.writeFileSync(f, JSON.stringify(o)); return f; };
  assert.throws(() => ctxMod.loadDesign(write({ strategy: { color: 'neon' } })), (e) => e.key === 'strategy.color' && /neon/.test(e.message));
  assert.throws(() => ctxMod.loadDesign(write({ lane: 'x' })), (e) => e.key === 'lane');
  assert.throws(() => ctxMod.loadDesign(write({ job: { primary: 'shout' } })), (e) => e.key === 'job.primary');
  assert.throws(() => ctxMod.loadDesign(write({ budgets: { pageKb: 'big' } })), (e) => e.key === 'budgets.pageKb');
  assert.throws(() => ctxMod.loadDesign(write({ facts: 'nope' })), (e) => e.key === 'facts');
  assert.throws(() => ctxMod.loadDesign(write({ quiet: [{ where: '*' }] })), (e) => /quiet\[0\]\.rule/.test(e.key));
  assert.throws(() => ctxMod.loadDesign(write([])), (e) => e.key === '(root)');
  assert.throws(() => ctxMod.loadDesign(path.join(dir, 'missing.json')), (e) => Boolean(e.path));
  const d = ctxMod.loadDesign(write({ project: { slug: 'x' }, facts: [{ id: 'name', value: 'X' }] }));
  assert.equal(d.lane, 'fast');
  assert.deepEqual(d.strategy, { color: 'quiet', mode: 'light', density: 'standard', motion: 'minimal' });
  assert.equal(d.budgets.pageKb, 1500);
  assert.equal(d.budgets.targets.lcpMs, 2500);
  assert.equal(d.twoReader.summaryLink, 'Site summary');
  assert.equal(d.compliance.wcag, '2.2-AA');
  assert.equal(d.compliance.casl, false);
  assert.equal(d.facts[0].show, true);
  assert.deepEqual(d.quiet, []);
  const withOwner = ctxMod.loadDesign(write({}), { owner: { defaults: { regions: ['BC'], casl: true } } });
  assert.deepEqual(withOwner.compliance.regions, ['BC']);
  assert.equal(withOwner.compliance.casl, true);
  const explicit = ctxMod.loadDesign(write({ compliance: { casl: false } }), { owner: { defaults: { casl: true } } });
  assert.equal(explicit.compliance.casl, false);
});

test('8b. owner file validation and defaults', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdown-'));
  const f = path.join(dir, 'o.json');
  fs.writeFileSync(f, JSON.stringify({ house: { dashes: 'maybe' } }));
  assert.throws(() => ctxMod.loadOwner(f), (e) => e.key === 'house.dashes');
  fs.writeFileSync(f, JSON.stringify({}));
  const o = ctxMod.loadOwner(f);
  assert.deepEqual(o.screens, [[1440, 900], [390, 844]]);
  assert.equal(o.phrases.approve, 'approved');
  assert.equal(o.house.dashes, 'suggestion');
  assert.equal(ctxMod.loadOwner('none'), null);
});

test('9. text and page helpers', () => {
  assert.equal(ctxMod.normalizePhone('+1 (250) 555-0142'), '2505550142');
  assert.equal(ctxMod.normalizePhone('250.555.0142'), '2505550142');
  assert.deepEqual(ctxMod.findPhones('Call 250-555-0142 or (604) 555 0199 today. Open 2019-2024. Order 12345.'), ['250-555-0142', '(604) 555 0199']);
  assert.deepEqual(ctxMod.findPhones('Updated: 2026-11-29. Call 250 555 0142. 12 Cedar Row'), ['250 555 0142']);
  assert.deepEqual(ctxMod.findPhones('Phone +1 (250) 555-0142, then 12 Cedar Row'), ['+1 (250) 555-0142']);
  assert.equal(ctxMod.normalizeText('  Hello\u00a0 \u201cWorld\u201d  \u2014 Ok '), 'hello "world" - ok');
  assert.equal(ctxMod.wordCount('one two  three - '), 3);
  assert.deepEqual(ctxMod.sentences('We fix bikes. Call now! Ready?'), ['We fix bikes.', 'Call now!', 'Ready?']);
  assert.equal(ctxMod.sentences('').length, 0);
});

test('9b. image headers and glob matching', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdimg-'));
  const png = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png);
  png.writeUInt32BE(13, 8);
  png.write('IHDR', 12, 'ascii');
  png.writeUInt32BE(640, 16);
  png.writeUInt32BE(480, 20);
  fs.writeFileSync(path.join(dir, 'a.png'), png);
  assert.deepEqual(ctxMod.imageSize(path.join(dir, 'a.png')), { width: 640, height: 480, type: 'png' });
  const gif = Buffer.alloc(13);
  gif.write('GIF89a', 0, 'ascii');
  gif.writeUInt16LE(30, 6);
  gif.writeUInt16LE(20, 8);
  fs.writeFileSync(path.join(dir, 'a.gif'), gif);
  assert.equal(ctxMod.imageSize(path.join(dir, 'a.gif')).width, 30);
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x01, 0xe0, 0x02, 0x80, 0x03, 0x01, 0x11, 0x00]);
  fs.writeFileSync(path.join(dir, 'a.jpg'), jpg);
  assert.deepEqual(ctxMod.imageSize(path.join(dir, 'a.jpg')), { width: 640, height: 480, type: 'jpeg' });
  const webp = Buffer.alloc(30);
  webp.write('RIFF', 0, 'ascii');
  webp.write('WEBP', 8, 'ascii');
  webp.write('VP8X', 12, 'ascii');
  webp.writeUIntLE(799, 24, 3);
  webp.writeUIntLE(599, 27, 3);
  fs.writeFileSync(path.join(dir, 'a.webp'), webp);
  assert.deepEqual(ctxMod.imageSize(path.join(dir, 'a.webp')), { width: 800, height: 600, type: 'webp' });
  fs.writeFileSync(path.join(dir, 'a.txt'), 'hello');
  assert.equal(ctxMod.imageSize(path.join(dir, 'a.txt')), null);
  assert.equal(ctxMod.imageSize(path.join(dir, 'none.png')), null);
  assert.ok(ctxMod.matchesGlob('*.css', 'css/site.css'));
  assert.ok(ctxMod.matchesGlob('vendor/**', 'vendor/a/b.css'));
  assert.ok(!ctxMod.matchesGlob('vendor/*.css', 'vendor/a/b.css'));
  assert.ok(ctxMod.matchesGlob('index.html', 'index.html'));
});

test('9c. scan discovery: skips node_modules, project folder, ignore globs; context members', () => {
  const { siteDir } = site({
    'index.html': PAGE, 'css/site.css': 'a{color:red}', 'node_modules/x.html': PAGE, ['.' + 'git/y.html']: PAGE,
    'skipme/z.html': PAGE, 'llms.txt': 'hi', 'robots.txt': 'User-agent: *', 'notes.txt': 'x',
  });
  fs.mkdirSync(path.join(siteDir, product.projectDir), { recursive: true });
  fs.writeFileSync(path.join(siteDir, product.projectDir, 'p.html'), PAGE);
  const ctx = ctxMod.buildContext({ paths: [siteDir], options: { ownerFile: 'none', noDesign: true, ignore: ['skipme'] } });
  const rels = [...ctx.docs, ...ctx.sheets.filter((s) => !s.inline)].map((x) => path.relative(siteDir, x.path).split(path.sep).join('/')).sort();
  assert.deepEqual(rels, ['css/site.css', 'index.html']);
  assert.equal(ctx.root, siteDir);
  assert.equal(ctx.entryDoc.path, path.join(siteDir, 'index.html'));
  assert.ok(ctx.siteFiles.llms && ctx.siteFiles.robots && ctx.siteFiles.sitemap === null);
  assert.equal(ctx.fileSize(path.join(siteDir, 'llms.txt')), 2);
  assert.equal(ctx.fileSize(path.join(siteDir, 'gone.bin')), 0);
  assert.equal(ctx.isRemote('https://a.b/c'), true);
  assert.equal(ctx.isRemote('//a.b/c'), true);
  assert.equal(ctx.isRemote('img/a.png'), false);
  assert.equal(ctx.resolveRef(path.join(siteDir, 'css', 'site.css'), '../img/a.png?v=2#x'), path.join(siteDir, 'img', 'a.png'));
  assert.equal(ctx.resolveRef(path.join(siteDir, 'css', 'site.css'), '/img/a.png'), path.join(siteDir, 'img', 'a.png'));
  assert.equal(ctx.resolveRef(siteDir, 'https://x.y'), null);
  assert.equal(ctx.resolveRef(siteDir, 'mailto:a@b.c'), null);
  assert.ok(ctx.notes.some((n) => n.id === 'tool-no-design'));
  const single = ctxMod.buildContext({ paths: [path.join(siteDir, 'index.html'), path.join(siteDir, 'css', 'site.css')], options: { ownerFile: 'none', noDesign: true } });
  assert.equal(single.root, siteDir);
  assert.equal(single.docs.length, 1);
  const stale = ctxMod.buildContext({ paths: [siteDir], options: { ownerFile: 'none', noDesign: true, today: '2030-01-01' } });
  assert.ok(stale.notes.some((n) => n.id === 'tool-stale-data'));
});

test('10. scan root finds design data upward', () => {
  const { siteDir, dir } = site({ 'index.html': PAGE });
  const design = path.join(dir, product.projectDir, product.designData);
  fs.mkdirSync(path.dirname(design), { recursive: true });
  fs.writeFileSync(design, JSON.stringify({ project: { slug: 'x' } }));
  assert.equal(ctxMod.findDesign(siteDir), design);
  const ctx = ctxMod.buildContext({ paths: [siteDir], options: { ownerFile: 'none' } });
  assert.equal(ctx.design.project.slug, 'x');
  assert.equal(ctx.designFile, design);
  const off = ctxMod.buildContext({ paths: [siteDir], options: { ownerFile: 'none', noDesign: true } });
  assert.equal(off.design, null);
});

// ---------------------------------------------------------------- 4A

function sigSetup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdsig-'));
  const registry = path.join(dir, 'home', '1A_portfolio.json');
  const axes = path.join(FIX, '5L_axes.json');
  const base = JSON.parse(fs.readFileSync(path.join(FIX, '5L_design.json'), 'utf8'));
  const design = (name, patch) => {
    const d = JSON.parse(JSON.stringify(base));
    Object.assign(d.project, patch.project || {});
    if (patch.axes) d.axes = { ...d.axes, ...patch.axes };
    if (patch.signature) d.signature = patch.signature;
    const f = path.join(dir, name + '.json');
    fs.writeFileSync(f, JSON.stringify(d));
    return f;
  };
  const go = (cmd, designFile, extra = []) => sig.run([cmd, ...(designFile ? ['--design', designFile] : []), '--registry', registry, '--axes', axes, ...extra]);
  return { dir, registry, design, go };
}

const FAR = { paper: 'dark-neutral', display: 'mono', body: 'mono-text', accent: 'blue', hero: 'price-lead', nav: 'bottom-dock', cta: 'sticky-bar', headingAlign: 'centered', width: 'offset-grid', rhythm: 'crescendo', close: 'quiet-footer', sequence: ['price-set', 'big-line', 'map-and-towns', 'strip'] };

test('11. 4A register round-trips with a temp registry and creates its folder', () => {
  const s = sigSetup();
  const d1 = s.design('one', {});
  assert.equal(s.go('list').out, 'no sites registered\n');
  assert.equal(fs.existsSync(path.dirname(s.registry)), false);
  const reg = s.go('register', d1);
  assert.equal(reg.code, 0, reg.err);
  assert.ok(fs.existsSync(s.registry));
  const list = JSON.parse(s.go('list', null, ['--json']).out);
  assert.equal(list.length, 1);
  assert.equal(list[0].slug, 'test-shop');
  assert.equal(list[0].family, 'ledger-board');
  assert.equal(list[0].trade, 'bike-repair');
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(list[0].registered));
  assert.deepEqual(Object.keys(list[0]).slice(0, 6), ['slug', 'kind', 'trade', 'axes', 'family', 'registered']);
  assert.equal(s.go('register', d1).code, 0);
  assert.equal(JSON.parse(s.go('list', null, ['--json']).out).length, 1, 'same slug replaces');
  assert.equal(s.go('check', d1).code, 0, 'a site never conflicts with itself');
});

test('12. 4A gaps lists unused values with describe lines, generic values and the closest site', () => {
  const s = sigSetup();
  const lone = s.go('gaps', s.design('lone', { project: { slug: 'lone' } }));
  assert.match(lone.out, /^no other site registered/);
  s.go('register', s.design('one', {}));
  const g = s.go('gaps', s.design('two', { project: { slug: 'two' } }));
  assert.equal(g.code, 0);
  assert.match(g.out, /^1 registered site/);
  assert.match(g.out, /paper\n\s+light-cool\n\s+dark-neutral/);
  assert.match(g.out, /work-photo-bleed|type-poster/);
  assert.match(g.out, /type-poster {2}Big type fills the first screen/);
  assert.match(g.out, /generic values to avoid:/);
  assert.match(g.out, /hero: split-even, fact-sheet \(banned\)/);
  assert.match(g.out, /closest existing site: test-shop, shares /);
  assert.doesNotMatch(g.out, /\n {4}logo-links-button/, 'generic values are not offered as unused choices');
});

test('13. 4A check: shared axes, same family in a trade group, spent demos by family, id and name', () => {
  const s = sigSetup();
  s.go('register', s.design('one', {}));
  const far = s.design('far', { project: { slug: 'far', trade: 'bakery', schemaType: 'Bakery' }, axes: FAR, signature: { family: 'work-order-document', firstScreen: 'x' } });
  const ok = s.go('check', far);
  assert.equal(ok.code, 0, ok.out);
  const shared = s.design('shared', { project: { slug: 'shared', trade: 'bakery', schemaType: 'Bakery' }, signature: { family: 'work-order-document', firstScreen: 'x' } });
  const r1 = s.go('check', shared);
  assert.equal(r1.code, 1);
  assert.match(r1.out, /shared-axes with test-shop/);
  assert.match(r1.out, /shared-skeleton with test-shop/);
  const fam = s.design('fam', { project: { slug: 'fam', trade: 'towing' }, axes: FAR, signature: { family: 'ledger-board', firstScreen: 'x' } });
  const r2 = s.go('check', fam);
  assert.equal(r2.code, 1);
  assert.match(r2.out, /family-in-group/);
  const otherGroup = s.design('fam2', { project: { slug: 'fam2', trade: 'florist', schemaType: 'Florist' }, axes: FAR, signature: { family: 'ledger-board', firstScreen: 'x' } });
  const cool = s.go('check', otherGroup);
  assert.equal(cool.code, 1, 'same family in a different group still trips the 3-site cooldown');
  assert.match(cool.out, /family-cooldown with test-shop/);
  assert.doesNotMatch(cool.out, /family-in-group/);
  const spent = s.design('spent', { project: { slug: 'sp', trade: 'florist' }, axes: FAR, signature: { family: 'spent-demo-one', firstScreen: 'x' } });
  const r3 = s.go('check', spent);
  assert.equal(r3.code, 1);
  assert.match(r3.out, /spent/);
  const byName = s.design('byname', { project: { slug: 'bn', trade: 'florist' }, axes: FAR, signature: { family: 'fresh-family', name: 'spent demo two', firstScreen: 'x' } });
  assert.match(s.go('check', byName).out, /spent.*name "spent demo two"/);
  const sh2 = s.design('shared2', { project: { slug: 'shared2', trade: 'bakery', schemaType: 'Bakery' }, signature: { family: 'work-order-document', firstScreen: 'x' } });
  assert.equal(s.go('register', sh2).code, 1);
  assert.equal(s.go('register', sh2, ['--force']).code, 0);
});

test('13a. 4A check: banned hero, generic values, generic guess, unknown value and incomplete designs', () => {
  const s = sigSetup();
  const banned = s.design('banned', { project: { slug: 'b1' }, axes: { ...FAR, hero: 'split-even' } });
  const rb = s.go('check', banned);
  assert.match(rb.out, /banned-hero/);
  assert.doesNotMatch(rb.out, /unknown-value/);
  const generic = s.design('generic', { project: { slug: 'g1' }, axes: { ...FAR, nav: 'logo-links-button', cta: 'button-or-call', headingAlign: 'left-ragged' } });
  assert.match(s.go('check', generic).out, /generic-skeleton: 3 generic values/);
  const twoGeneric = s.design('two', { project: { slug: 'g2' }, axes: { ...FAR, nav: 'logo-links-button', cta: 'button-or-call' } });
  assert.doesNotMatch(s.go('check', twoGeneric).out, /generic-skeleton/, 'two generic values stay allowed');
  const unknown = s.design('unknown', { project: { slug: 'u1' }, axes: { ...FAR, accent: 'plaid' } });
  assert.match(s.go('check', unknown).out, /unknown-value: accent "plaid"/);
  const noAxes = path.join(s.dir, 'incomplete.json');
  fs.writeFileSync(noAxes, JSON.stringify({ project: { slug: 'inc' }, axes: { paper: 'light-cool', sequence: ['a', 'b'] }, signature: { family: 'ledger-board' } }));
  const ri = s.go('check', noAxes);
  assert.equal(ri.code, 1);
  assert.match(ri.out, /incomplete: axes missing: display, body/);
  assert.match(ri.out, /incomplete: sequence has 2 entries; it needs at least 4/);
  assert.match(ri.out, /incomplete: signature\.firstScreen is empty/);
  const guess = s.design('guess', { project: { slug: 'gs' }, axes: FAR });
  const gd = JSON.parse(fs.readFileSync(guess, 'utf8'));
  gd.direction = { genericGuess: { paper: 'dark-neutral', display: 'mono', body: 'mono-text', accent: 'red' } };
  fs.writeFileSync(guess, JSON.stringify(gd));
  assert.match(s.go('check', guess).out, /generic-guess: the axes match the generic guess on 3 axes/);
});

test('13c. 4A same trade group: hero, nav and cta must differ, and more than 2 shared skeleton axes conflict', () => {
  const s = sigSetup();
  s.go('register', s.design('one', {}));
  const sameNav = s.design('samenav', { project: { slug: 'sn', trade: 'towing' }, axes: { ...FAR, nav: 'top-links-quiet' }, signature: { family: 'fresh', firstScreen: 'x' } });
  const r1 = s.go('check', sameNav);
  assert.equal(r1.code, 1);
  assert.match(r1.out, /same-group-skeleton with test-shop.*same nav; those axes must differ/);
  const threeShared = s.design('three', { project: { slug: 'th', trade: 'towing' }, axes: { ...FAR, width: 'narrow-column', rhythm: 'steady', close: 'map-close' }, signature: { family: 'fresh', firstScreen: 'x' } });
  assert.match(s.go('check', threeShared).out, /same-group-skeleton with test-shop.*shares 3 skeleton axes/);
  const otherGroup = s.design('othergroup', { project: { slug: 'og', trade: 'bakery', schemaType: 'Bakery' }, axes: { ...FAR, width: 'narrow-column', rhythm: 'steady', close: 'map-close' }, signature: { family: 'fresh', firstScreen: 'x' } });
  assert.equal(s.go('check', otherGroup).code, 0, 'three shared skeleton axes pass outside the trade group');
  const hero = s.design('herosame', { project: { slug: 'hs', trade: 'bakery', schemaType: 'Bakery' }, axes: { ...FAR, hero: 'work-photo-bleed', nav: 'top-links-quiet', width: 'narrow-column', rhythm: 'steady' }, signature: { family: 'fresh', firstScreen: 'x' } });
  assert.match(s.go('check', hero).out, /shared-skeleton with test-shop/, 'four shared skeleton axes conflict anywhere');
});

test('13d. 4A groups: groomer trades share pet-services, LocalBusiness and Store never group', () => {
  const s = sigSetup();
  const base = { slug: 'harbour-paws', kind: 'local-trade', trade: 'mobile dog groomer', schemaType: 'LocalBusiness', family: 'map-and-route', registered: '2026-11-29',
    axes: { paper: 'light-cool', display: 'soft-sans', accent: 'teal', hero: 'split', rhythm: 'alternating', nav: 'sticky-action', close: 'big-action', sequence: ['big-line', 'process-line', 'fact-table', 'strip'] } };
  fs.mkdirSync(path.dirname(s.registry), { recursive: true });
  fs.writeFileSync(s.registry, JSON.stringify({ portfolio: 1, entries: [base] }));
  const again = s.design('again', { project: { slug: 'fetch', trade: 'dog groomer', schemaType: 'LocalBusiness' }, axes: { ...FAR, nav: 'sticky-action', close: 'big-action', rhythm: 'alternating' }, signature: { family: 'fresh', firstScreen: 'x' } });
  assert.match(s.go('check', again).out, /same-group-skeleton with harbour-paws.*same nav/);
  const noGroups = path.join(s.dir, 'axes-no-groups.json');
  const ax = JSON.parse(fs.readFileSync(path.join(FIX, '5L_axes.json'), 'utf8'));
  ax.tradeGroups = { auto: ax.tradeGroups.auto };
  fs.writeFileSync(noGroups, JSON.stringify(ax));
  const r = sig.run(['check', '--design', again, '--registry', s.registry, '--axes', noGroups]);
  assert.match(r.out, /same-group-skeleton/, 'a trade that ends in the same word is still the same group');
  const roofer = s.design('roofer', { project: { slug: 'roof', trade: 'roofer', schemaType: 'LocalBusiness' }, axes: { ...FAR, nav: 'sticky-action', close: 'big-action', rhythm: 'alternating' }, signature: { family: 'fresh', firstScreen: 'x' } });
  assert.doesNotMatch(s.go('check', roofer).out, /same-group-skeleton/, 'LocalBusiness alone never makes a group');
});

test('13b. 4A usage and design errors; CLI runs', () => {
  const s = sigSetup();
  assert.equal(sig.run([]).code, 64);
  assert.equal(sig.run(['nonsense']).code, 64);
  assert.equal(sig.run(['check', '--design', path.join(s.dir, 'missing.json'), '--registry', s.registry]).code, 3);
  const bad = path.join(s.dir, 'bad.json');
  fs.writeFileSync(bad, JSON.stringify({ lane: 'nope' }));
  assert.equal(s.go('check', bad).code, 3);
  const r = spawnSync(process.execPath, [SIG_CLI, 'list', '--registry', s.registry], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.equal(spawnSync(process.execPath, [SIG_CLI], { encoding: 'utf8' }).status, 64);
});

test('14. owned files: no network imports, no literal product names, no dashes, ASCII output', () => {
  const files = [path.join(CHECK, '3A_' + product.checker + '.mjs'), path.join(CHECK, '3E_context.mjs'), path.join(CHECK, '3L_report.mjs'), path.join(ROOT, 'scripts', '4A_signature.mjs')];
  const banned = [product.name, product.skill, product.checker].map((s) => s.toLowerCase());
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    assert.ok(!/[\u2013\u2014]/.test(text), 'dash in ' + f);
    assert.ok(!/node:(http|https|net|dns|tls|http2)|\bfetch\s*\(/.test(text), 'network use in ' + f);
    assert.ok(!/\bfrom\s+'(?!node:|\.\/)/.test(text), 'package import in ' + f);
    for (const b of banned) assert.ok(!text.replace(/\.\/[a-z]+\//g, './').toLowerCase().includes(b), path.basename(f) + ' contains ' + b);
    assert.ok(text.includes('Copyright 2026 Malik Baptiste. MIT License.'));
  }
});
