// 5F_rules-a11y-perf.test.mjs
// Purpose: firing and clean tests for the 21 accessibility rules and the 11 performance rules.
// Copyright 2026 Malik Baptiste. MIT License.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeCtx, cleanCtx, runRule, expectFinding, expectNone } from './5A_helpers.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIX = path.join(HERE, 'fixtures');
const read = (name) => fs.readFileSync(path.join(FIX, name), 'utf8');

const HEAD = '<meta charset="utf-8"><title>Test</title>\n';
function page(body, { head = '', lang = 'en' } = {}) {
  return '<!doctype html>\n<html' + (lang ? ' lang="' + lang + '"' : '') + '>\n<head>\n' + HEAD + head + '</head>\n<body>\n<main><h1>Hello</h1>\n' + body + '\n</main>\n</body>\n</html>\n';
}

function run(id, files, extra = {}) {
  const ctx = makeCtx({ files, ...extra });
  try {
    return runRule(id, ctx);
  } finally {
    cleanCtx(ctx);
  }
}

const DESIGN = {
  milkdesign: 1,
  project: { name: 'Test Shop', slug: 'test-shop', kind: 'local-trade', trade: 'bike-repair', schemaType: 'BikeStore' },
  job: { primary: 'call' },
  facts: [{ id: 'name', value: 'Test Shop', show: true }],
};

function png(bytes) {
  const b = Buffer.alloc(bytes);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b);
  return b;
}

// ---------------------------------------------------------------- registry coverage

test('both modules implement exactly the 34 registry ids', async () => {
  const { loadRegistry } = await import('../scripts/milkcheck/3E_context.mjs');
  const wanted = loadRegistry().rules.filter((r) => r.module === '3H' || r.module === '3I').map((r) => r.id).sort();
  const a = (await import('../scripts/milkcheck/3H_rules-a11y.mjs')).rules.map((r) => r.id);
  const p = (await import('../scripts/milkcheck/3I_rules-perf.mjs')).rules.map((r) => r.id);
  assert.equal(wanted.length, 34);
  assert.deepEqual([...a, ...p].sort(), wanted);
  assert.equal(new Set([...a, ...p]).size, 34);
});

test('fixture files: the clean page is quiet for the per-file rules', () => {
  const ctx = makeCtx({ files: { 'index.html': read('5N_clean-page.html'), '5N_clean.css': read('5N_clean.css'), '5N_clean.js': read('5N_clean.js') } });
  try {
    for (const id of ['a11y-lang', 'a11y-title', 'a11y-img-alt', 'a11y-control-name', 'a11y-field-label', 'a11y-zoom-lock', 'a11y-fake-button',
      'a11y-headings', 'a11y-landmarks', 'a11y-skip-link', 'a11y-tabindex', 'a11y-paste-block', 'a11y-input-purpose', 'a11y-iframe-title',
      'perf-blocking-script', 'perf-heavy-effect']) {
      expectNone(runRule(id, ctx), id);
    }
  } finally {
    cleanCtx(ctx);
  }
});

test('fixture files: the bad page fires the per-file rules', () => {
  const ctx = makeCtx({ files: { 'index.html': read('5N_bad-page.html') } });
  try {
    for (const id of ['a11y-lang', 'a11y-title', 'a11y-img-alt', 'a11y-control-name', 'a11y-field-label', 'a11y-zoom-lock', 'a11y-fake-button',
      'a11y-headings', 'a11y-landmarks', 'a11y-input-purpose', 'perf-blocking-script', 'perf-img-dims']) {
      expectFinding(runRule(id, ctx), id);
    }
  } finally {
    cleanCtx(ctx);
  }
});

// ---------------------------------------------------------------- a11y, file scope

test('a11y-lang', () => {
  expectFinding(run('a11y-lang', { 'index.html': page('', { lang: '' }) }), 'a11y-lang', 2);
  expectFinding(run('a11y-lang', { 'index.html': '<!doctype html>\n<html lang="">\n<head><title>x</title></head><body></body></html>' }), 'a11y-lang', 2);
  expectNone(run('a11y-lang', { 'index.html': page('') }), 'a11y-lang');
  expectNone(run('a11y-lang', { 'partial.html': '<div>fragment</div>' }), 'a11y-lang');
});

test('a11y-title', () => {
  expectFinding(run('a11y-title', { 'index.html': '<!doctype html>\n<html lang="en">\n<head>\n<title> </title>\n</head><body></body></html>' }), 'a11y-title', 4);
  expectFinding(run('a11y-title', { 'index.html': '<!doctype html>\n<html lang="en">\n<head></head><body></body></html>' }), 'a11y-title');
  expectNone(run('a11y-title', { 'index.html': page('') }), 'a11y-title');
});

test('a11y-img-alt', () => {
  const body = '<img src="a.jpg">\n<img src="b.jpg" alt="">\n<input type="image" src="go.png">\n<svg role="img" viewBox="0 0 1 1"></svg>\n<svg role="img" aria-label="Logo"></svg>';
  const f = run('a11y-img-alt', { 'index.html': page(body) });
  expectFinding(f, 'a11y-img-alt', 8);
  expectFinding(f, 'a11y-img-alt', 10);
  expectFinding(f, 'a11y-img-alt', 11);
  assert.equal(f.length, 3);
  expectNone(run('a11y-img-alt', { 'index.html': page('<img src="a.jpg" alt="A loaf">\n<img src="b.jpg" alt="">') }), 'a11y-img-alt');
});

test('a11y-control-name', () => {
  const body = '<button></button>\n<a href="/x"><img src="i.png" alt=""></a>\n<a href="/y" title="Only a title"></a>\n<button aria-label="Close"></button>\n<a href="/z"><svg><title>Home</title></svg></a>\n<button aria-labelledby="lbl"></button><span id="lbl">Save</span>';
  const f = run('a11y-control-name', { 'index.html': page(body) });
  expectFinding(f, 'a11y-control-name', 8);
  expectFinding(f, 'a11y-control-name', 9);
  const titleOnly = f.find((x) => x.line === 10);
  assert.ok(titleOnly, 'title-only link flagged');
  assert.equal(titleOnly.downgrade, true);
  assert.equal(f.find((x) => x.line === 8).downgrade, undefined);
  assert.equal(f.length, 3);
  expectNone(run('a11y-control-name', { 'index.html': page('<button>Save</button>\n<a href="/x"><span class="sr-only">Menu</span></a>\n<summary>More</summary>') }), 'a11y-control-name');
});

test('a11y-field-label', () => {
  const body = '<input name="a">\n<input id="b" name="b">\n<label for="b">B</label>\n<label>C <input name="c"></label>\n<input name="d" aria-label="D">\n<input type="hidden" name="e">\n<select name="f"></select>\n<textarea name="g"></textarea>';
  const f = run('a11y-field-label', { 'index.html': page(body) });
  expectFinding(f, 'a11y-field-label', 8);
  expectFinding(f, 'a11y-field-label', 14);
  expectFinding(f, 'a11y-field-label', 15);
  assert.equal(f.length, 3);
  expectNone(run('a11y-field-label', { 'index.html': page('<label for="x">X</label><input id="x">') }), 'a11y-field-label');
});

test('a11y-zoom-lock', () => {
  const mk = (c) => page('', { head: '<meta name="viewport" content="' + c + '">\n' });
  expectFinding(run('a11y-zoom-lock', { 'index.html': mk('width=device-width, user-scalable=no') }), 'a11y-zoom-lock', 5);
  expectFinding(run('a11y-zoom-lock', { 'index.html': mk('width=device-width, user-scalable=0') }), 'a11y-zoom-lock');
  expectFinding(run('a11y-zoom-lock', { 'index.html': mk('width=device-width, maximum-scale=1') }), 'a11y-zoom-lock');
  expectNone(run('a11y-zoom-lock', { 'index.html': mk('width=device-width, initial-scale=1') }), 'a11y-zoom-lock');
  expectNone(run('a11y-zoom-lock', { 'index.html': mk('width=device-width, maximum-scale=5') }), 'a11y-zoom-lock');
});

test('a11y-fake-button', () => {
  const body = '<div onclick="go()">Go</div>\n<a onclick="go()">Go</a>\n<span onclick="go()" role="button" tabindex="0">Go</span>\n<a href="/x" onclick="go()">Go</a>\n<button onclick="go()">Go</button>';
  const f = run('a11y-fake-button', { 'index.html': page(body) });
  expectFinding(f, 'a11y-fake-button', 8);
  expectFinding(f, 'a11y-fake-button', 9);
  assert.equal(f.length, 2);
  expectNone(run('a11y-fake-button', { 'index.html': page('<button onclick="go()">Go</button>') }), 'a11y-fake-button');
});

test('a11y-moving-content', () => {
  const marquee = run('a11y-moving-content', { 'index.html': page('<marquee>News</marquee>') });
  expectFinding(marquee, 'a11y-moving-content', 8);
  expectFinding(run('a11y-moving-content', { 'index.html': page('<video autoplay loop src="v.mp4"></video>') }), 'a11y-moving-content', 8);
  expectFinding(run('a11y-moving-content', { 'index.html': page('<video autoplay muted loop src="v.mp4"></video>') }), 'a11y-moving-content', 8);
  expectNone(run('a11y-moving-content', { 'index.html': page('<video autoplay muted loop src="v.mp4"></video>\n<button type="button">Pause video</button>') }), 'a11y-moving-content');
  expectNone(run('a11y-moving-content', { 'index.html': page('<video src="v.mp4" controls></video>') }), 'a11y-moving-content');
  const css = '.banner { animation: slide 4s linear infinite; }\n.spinner { animation: spin 1s linear infinite; }\n@keyframes slide { to { transform: translateX(10px); } }';
  const f = run('a11y-moving-content', { 'index.html': page('<div class="banner">Hi</div>\n<div class="spinner"></div>', { head: '<style>\n' + css + '\n</style>\n' }) });
  expectFinding(f, 'a11y-moving-content', 13);
  assert.equal(f.length, 1);
  const tiny = '.dot { width: 12px; height: 12px; animation: blink 1s infinite; }';
  expectNone(run('a11y-moving-content', { 'index.html': page('<span class="dot"></span>', { head: '<style>' + tiny + '</style>\n' }) }), 'a11y-moving-content');
});

test('a11y-headings', () => {
  const f = run('a11y-headings', { 'index.html': page('<h3>Skipped</h3>') });
  expectFinding(f, 'a11y-headings', 8);
  const none = run('a11y-headings', { 'index.html': '<!doctype html>\n<html lang="en">\n<head><title>x</title></head>\n<body>\n<h2>Only</h2>\n</body></html>' });
  expectFinding(none, 'a11y-headings');
  expectNone(run('a11y-headings', { 'index.html': page('<h2>One</h2>\n<h3>Two</h3>\n<h2>Three</h2>') }), 'a11y-headings');
  expectNone(run('a11y-headings', { 'part.html': '<h3>Fragment</h3>' }), 'a11y-headings');
});

test('a11y-landmarks', () => {
  expectFinding(run('a11y-landmarks', { 'index.html': '<!doctype html>\n<html lang="en">\n<head><title>x</title></head>\n<body>\n<h1>Hi</h1>\n</body></html>' }), 'a11y-landmarks', 4);
  expectNone(run('a11y-landmarks', { 'index.html': page('') }), 'a11y-landmarks');
});

test('a11y-skip-link', () => {
  const links = '<a href="/1">1</a><a href="/2">2</a><a href="/3">3</a><a href="/4">4</a><a href="/5">5</a>';
  const noSkip = '<!doctype html>\n<html lang="en">\n<head><title>x</title></head>\n<body>\n<nav>' + links + '</nav>\n<main id="main"><h1>Hi</h1></main>\n</body></html>';
  expectFinding(run('a11y-skip-link', { 'index.html': noSkip }), 'a11y-skip-link', 5);
  const withSkip = noSkip.replace('<nav>', '<a href="#main">Skip to content</a>\n<nav>');
  expectNone(run('a11y-skip-link', { 'index.html': withSkip }), 'a11y-skip-link');
  const small = '<!doctype html>\n<html lang="en">\n<head><title>x</title></head>\n<body>\n<nav><a href="/1">1</a><a href="/2">2</a></nav>\n<main><h1>Hi</h1></main>\n</body></html>';
  expectNone(run('a11y-skip-link', { 'index.html': small }), 'a11y-skip-link');
});

test('a11y-tabindex', () => {
  const f = run('a11y-tabindex', { 'index.html': page('<div tabindex="3">x</div>\n<div tabindex="0">y</div>\n<div tabindex="-1">z</div>') });
  expectFinding(f, 'a11y-tabindex', 8);
  assert.equal(f.length, 1);
  expectNone(run('a11y-tabindex', { 'index.html': page('<div tabindex="0">y</div>') }), 'a11y-tabindex');
});

test('a11y-paste-block', () => {
  expectFinding(run('a11y-paste-block', { 'index.html': page('<input name="p" onpaste="return false">') }), 'a11y-paste-block', 8);
  expectFinding(run('a11y-paste-block', { 'index.html': page('<input id="p">\n<script>\ndocument.getElementById("p").addEventListener("paste", function (e) { e.preventDefault(); });\n</script>') }), 'a11y-paste-block', 10);
  const ext = run('a11y-paste-block', { 'index.html': page('<script src="app.js" defer></script>'), 'app.js': 'var x = 1;\nel.addEventListener("paste", (e) => { e.preventDefault(); });\n' });
  expectFinding(ext, 'a11y-paste-block', 2);
  expectNone(run('a11y-paste-block', { 'index.html': page('<input onpaste="track()">\n<script>el.addEventListener("paste", () => log());</script>') }), 'a11y-paste-block');
});

test('a11y-input-purpose', () => {
  const body = '<input name="email">\n<input type="tel" name="x">\n<input name="first_name">\n<input name="company_name">\n<input name="email" autocomplete="email">\n<input name="q" type="search">';
  const f = run('a11y-input-purpose', { 'index.html': page(body) });
  expectFinding(f, 'a11y-input-purpose', 8);
  expectFinding(f, 'a11y-input-purpose', 9);
  expectFinding(f, 'a11y-input-purpose', 10);
  assert.equal(f.length, 3);
  const words = run('a11y-input-purpose', { 'index.html': page('<input name="nickname">') }, { words: { personalFieldHints: ['nickname'] } });
  expectFinding(words, 'a11y-input-purpose', 8);
  expectNone(run('a11y-input-purpose', { 'index.html': page('<input name="email" autocomplete="email">') }), 'a11y-input-purpose');
});

test('a11y-iframe-title', () => {
  const f = run('a11y-iframe-title', { 'index.html': page('<iframe src="/m.html"></iframe>\n<iframe src="/n.html" title="Map"></iframe>') });
  expectFinding(f, 'a11y-iframe-title', 8);
  assert.equal(f.length, 1);
  expectNone(run('a11y-iframe-title', { 'index.html': page('<iframe src="/n.html" title="Map"></iframe>') }), 'a11y-iframe-title');
});

// ---------------------------------------------------------------- a11y, site scope

test('a11y-focus-hidden', () => {
  const bad = run('a11y-focus-hidden', { 'index.html': page('', { head: '<link rel="stylesheet" href="s.css">\n' }), 's.css': 'a:focus {\n  outline: none;\n}\n' });
  expectFinding(bad, 'a11y-focus-hidden', 2);
  expectFinding(run('a11y-focus-hidden', { 's.css': '* { outline: 0; }\n' }), 'a11y-focus-hidden', 1);
  expectNone(run('a11y-focus-hidden', { 's.css': 'a:focus { outline: none; }\na:focus-visible { outline: 2px solid #1a4fd6; }\n' }), 'a11y-focus-hidden');
  expectNone(run('a11y-focus-hidden', { 's.css': 'a:focus { outline: none; }\nbutton:focus-visible { box-shadow: 0 0 0 3px #1a4fd6; }\n' }), 'a11y-focus-hidden');
  expectNone(run('a11y-focus-hidden', { 's.css': 'a:focus:not(:focus-visible) { outline: none; }\na:focus-visible { outline: 2px solid #1a4fd6; }\n' }), 'a11y-focus-hidden');
  expectNone(run('a11y-focus-hidden', { 's.css': 'a { color: #123456; }\n' }), 'a11y-focus-hidden');
});

test('a11y-contrast-text: same-rule pairs', () => {
  const f = run('a11y-contrast-text', { 's.css': '.a { color: #777777; background: #ffffff; }\n.b { color: #767676; background-color: #ffffff; }\n.c { color: #777777; background: #ffffff; font-size: 24px; }\n' });
  const hits = expectFinding(f, 'a11y-contrast-text', 1);
  assert.equal(hits[0].downgrade, undefined);
  assert.ok(!f.some((x) => x.line === 2), '#767676 on white passes');
  assert.ok(!f.some((x) => x.line === 3), 'large text needs only 3');
  assert.equal(f.length, 1);
  expectNone(run('a11y-contrast-text', { 's.css': '.a { color: #000000; background: #ffffff; }\n' }), 'a11y-contrast-text');
});

test('a11y-contrast-text: variables, inline styles and token pairs', () => {
  const vars = run('a11y-contrast-text', { 's.css': ':root { --ink: #999999; --paper: #ffffff; }\n.a { color: var(--ink); background: var(--paper); }\n' });
  expectFinding(vars, 'a11y-contrast-text', 2);
  const inline = run('a11y-contrast-text', { 'index.html': page('<p style="color:#aaaaaa;background:#ffffff">Pale</p>') });
  expectFinding(inline, 'a11y-contrast-text', 8);
  const tokens = run('a11y-contrast-text', { 'index.html': page('') }, { design: { ...DESIGN, tokens: { color: { ink: '#222222', paper: '#ffffff', muted: '#aaaaaa' }, pairs: [['ink', 'paper'], ['muted', 'paper']] } } });
  const hits = expectFinding(tokens, 'a11y-contrast-text');
  assert.equal(hits.length, 1);
  assert.match(hits[0].message, /muted/);
});

test('a11y-contrast-text: computeSimple estimates are downgraded and say estimate', () => {
  const files = {
    'index.html': page('<p class="note">Fine print</p>', { head: '<link rel="stylesheet" href="s.css">\n' }),
    's.css': 'body { background: #ffffff; }\n.note { color: #aaaaaa; }\n',
  };
  const f = run('a11y-contrast-text', files);
  const hits = expectFinding(f, 'a11y-contrast-text');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].downgrade, true);
  assert.match(hits[0].message, /estimate/);
  const ok = run('a11y-contrast-text', { ...files, 's.css': 'body { background: #ffffff; }\n.note { color: #222222; }\n' });
  expectNone(ok, 'a11y-contrast-text');
  const grad = run('a11y-contrast-text', { ...files, 's.css': 'body { background: linear-gradient(#fff, #eee); }\n.note { color: #aaaaaa; }\n' });
  expectNone(grad, 'a11y-contrast-text');
});

test('a11y-contrast-ui', () => {
  const bad = run('a11y-contrast-ui', { 's.css': 'body { background: #ffffff; }\ninput {\n  border: 1px solid #dddddd;\n}\n' });
  expectFinding(bad, 'a11y-contrast-ui', 3);
  expectNone(run('a11y-contrast-ui', { 's.css': 'body { background: #ffffff; }\ninput { border: 1px solid #767676; }\n' }), 'a11y-contrast-ui');
  const focus = run('a11y-contrast-ui', { 's.css': 'body { background: #ffffff; }\ninput:focus-visible { outline: 2px solid #eeeeee; }\n' });
  expectFinding(focus, 'a11y-contrast-ui', 2);
  const viaDesign = run('a11y-contrast-ui', { 's.css': 'select { border-color: #cccccc; }\n' }, { design: { ...DESIGN, tokens: { color: { paper: '#ffffff' } } } });
  expectFinding(viaDesign, 'a11y-contrast-ui', 1);
});

test('a11y-target-size ignores inline text links and flags small controls', () => {
  const css = '.btn {\n  height: 18px;\n}\na {\n  padding: 0;\n  height: 10px;\n}\nbutton { min-height: 44px; padding: 2px; }\ninput[type="checkbox"] { width: 14px; height: 14px; }\n';
  const f = run('a11y-target-size', { 's.css': css });
  expectFinding(f, 'a11y-target-size', 2);
  assert.equal(f.length, 1);
  assert.match(f[0].message, /estimate, confirm with 4E/);
  const pad = run('a11y-target-size', { 's.css': '.button { padding: 2px 6px; font-size: 14px; }\n' });
  expectFinding(pad, 'a11y-target-size', 1);
  expectNone(run('a11y-target-size', { 's.css': '.btn { padding: 12px 20px; font-size: 16px; }\nnav a { padding: 1px; }\n' }), 'a11y-target-size');
});

test('a11y-target-size reads logical min-block-size', () => {
  expectNone(run('a11y-target-size', { 's.css': '.button { padding: 2px 6px; font-size: 14px; min-block-size: 44px; }\n' }), 'a11y-target-size');
  expectFinding(run('a11y-target-size', { 's.css': '.button { padding: 2px 6px; font-size: 14px; min-block-size: 20px; }\n' }), 'a11y-target-size', 1);
});

test('a11y-target-size: job action on phones is an estimate', () => {
  const files = {
    'index.html': page('<a class="cta" href="#find-us">Find us</a>', { head: '<link rel="stylesheet" href="s.css">\n' }),
    's.css': '.cta { display: inline-block; padding: 8px 12px; font-size: 16px; line-height: 1.5; }\n',
  };
  const design = { ...DESIGN, job: { primary: 'visit', action: '#find-us' } };
  const f = run('a11y-target-size', files, { design });
  const hits = expectFinding(f, 'a11y-target-size', 9);
  assert.equal(hits[0].downgrade, true);
  assert.match(hits[0].message, /estimate, confirm with 4E/);
  expectNone(run('a11y-target-size', { ...files, 's.css': '.cta { display: inline-block; padding: 14px 20px; font-size: 16px; line-height: 1.5; }\n' }, { design }), 'a11y-target-size');
});

test('a11y-motion-pref', () => {
  const kf = '@keyframes slide { from { opacity: 0; } to { opacity: 1; } }\n';
  expectFinding(run('a11y-motion-pref', { 's.css': kf }), 'a11y-motion-pref', 1);
  expectFinding(run('a11y-motion-pref', { 's.css': 'a {\n  transition: transform 0.2s ease;\n}\n' }), 'a11y-motion-pref', 2);
  expectFinding(run('a11y-motion-pref', { 's.css': 'html { scroll-behavior: smooth; }\n' }), 'a11y-motion-pref', 1);
  expectNone(run('a11y-motion-pref', { 's.css': kf + '@media (prefers-reduced-motion: reduce) { * { animation: none; } }\n' }), 'a11y-motion-pref');
  expectNone(run('a11y-motion-pref', { 's.css': 'a { transition: color 0.2s; }\n' }), 'a11y-motion-pref');
});

test('a11y-focus-obscured', () => {
  const hdr = '.site-header {\n  position: sticky;\n  top: 0;\n}\n';
  expectFinding(run('a11y-focus-obscured', { 's.css': hdr }), 'a11y-focus-obscured', 2);
  expectNone(run('a11y-focus-obscured', { 's.css': hdr + 'html { scroll-padding-top: 5rem; }\n' }), 'a11y-focus-obscured');
  expectNone(run('a11y-focus-obscured', { 's.css': hdr + ':target { scroll-margin-top: 5rem; }\n' }), 'a11y-focus-obscured');
  expectNone(run('a11y-focus-obscured', { 's.css': '.site-header { position: relative; top: 0; }\n' }), 'a11y-focus-obscured');
});

// ---------------------------------------------------------------- perf, file scope

test('perf-img-dims', () => {
  const f = run('perf-img-dims', { 'index.html': page('<img src="a.jpg" alt="a">\n<img src="b.jpg" alt="b" width="10" height="10">\n<img src="c.jpg" alt="c" width="10">') });
  expectFinding(f, 'perf-img-dims', 8);
  expectFinding(f, 'perf-img-dims', 10);
  assert.equal(f.length, 2);
  const css = run('perf-img-dims', { 'index.html': page('<img class="hero" src="a.jpg" alt="a">', { head: '<style>.hero { aspect-ratio: 4 / 3; }</style>\n' }) });
  expectNone(css, 'perf-img-dims');
  const inline = run('perf-img-dims', { 'index.html': page('<img src="a.jpg" alt="a" style="aspect-ratio: 16 / 9">') });
  expectNone(inline, 'perf-img-dims');
});

test('perf-image-loading', () => {
  const lazyHero = run('perf-image-loading', { 'index.html': page('<img src="h.jpg" alt="h" loading="lazy" fetchpriority="high">') });
  expectFinding(lazyHero, 'perf-image-loading', 8);
  const noPriority = run('perf-image-loading', { 'index.html': page('<img src="h.jpg" alt="h">') });
  expectFinding(noPriority, 'perf-image-loading', 8);
  const many = '<img src="1.jpg" alt="1" fetchpriority="high">\n<img src="2.jpg" alt="2" fetchpriority="high">\n<img src="3.jpg" alt="3" fetchpriority="high">\n<img src="4.jpg" alt="4">\n<img src="5.jpg" alt="5" loading="lazy">';
  const f = run('perf-image-loading', { 'index.html': page(many) });
  expectFinding(f, 'perf-image-loading', 10);
  expectFinding(f, 'perf-image-loading', 11);
  assert.ok(!f.some((x) => x.line === 12), 'lazy fifth image passes');
  const good = '<img src="1.jpg" alt="1" fetchpriority="high">\n<img src="2.jpg" alt="2">\n<img src="3.jpg" alt="3">\n<img src="4.jpg" alt="4" loading="lazy">';
  expectNone(run('perf-image-loading', { 'index.html': page(good) }), 'perf-image-loading');
});

test('perf-blocking-script', () => {
  const f = run('perf-blocking-script', { 'index.html': page('', { head: '<script src="a.js"></script>\n<script src="b.js" defer></script>\n<script src="c.js" async></script>\n<script type="module" src="d.js"></script>\n' }) });
  expectFinding(f, 'perf-blocking-script', 5);
  assert.equal(f.length, 1);
  expectNone(run('perf-blocking-script', { 'index.html': page('', { head: '<script src="b.js" defer></script>\n' }) }), 'perf-blocking-script');
  expectNone(run('perf-blocking-script', { 'index.html': page('<script src="a.js"></script>') }), 'perf-blocking-script');
});

test('perf-heavy-effect', () => {
  expectFinding(run('perf-heavy-effect', { 'index.html': page('<canvas id="c"></canvas>') }), 'perf-heavy-effect', 8);
  expectFinding(run('perf-heavy-effect', { 'index.html': page('<script src="https://cdn.example.com/three.min.js"></script>') }), 'perf-heavy-effect', 8);
  expectFinding(run('perf-heavy-effect', { 'index.html': page('<script>\nvar gl = c.getContext("webgl");\n</script>') }), 'perf-heavy-effect', 9);
  expectNone(run('perf-heavy-effect', { 'index.html': page('<script src="main.js" defer></script>') }), 'perf-heavy-effect');
});

// ---------------------------------------------------------------- perf, site scope

test('perf-image-weight uses budgets from the design with defaults', () => {
  const files = {
    'index.html': page('<img src="big.png" alt="b" width="1" height="1">\n<img src="small.png" alt="s" width="1" height="1">'),
    'big.png': png(160 * 1024),
    'small.png': png(20 * 1024),
  };
  const f = run('perf-image-weight', files);
  const hits = expectFinding(f, 'perf-image-weight');
  assert.ok(hits.some((x) => /big\.png/.test(x.message)));
  assert.ok(!hits.some((x) => /small\.png/.test(x.message)));
  const relaxed = run('perf-image-weight', { ...files, 'big.png': png(120 * 1024) }, { design: { ...DESIGN, budgets: { imageKb: 200, heroImageKb: 200 } } });
  expectFinding(relaxed, 'perf-image-weight');
  const modern = run('perf-image-weight', {
    'index.html': page('<picture><source type="image/webp" srcset="big.webp"><img src="big.png" alt="b" width="1" height="1"></picture>'),
    'big.png': png(120 * 1024),
  }, { design: { ...DESIGN, budgets: { imageKb: 200, heroImageKb: 200 } } });
  expectNone(modern, 'perf-image-weight');
  const tight = run('perf-image-weight', { 'index.html': page('<img src="m.jpg" alt="m" width="1" height="1">'), 'm.jpg': png(60 * 1024) }, { design: { ...DESIGN, budgets: { imageKb: 40, heroImageKb: 40 } } });
  expectFinding(tight, 'perf-image-weight');
});

test('perf-image-weight: hero uses its own budget', () => {
  const files = { 'index.html': page('<img src="h.png" alt="h" width="1" height="1">'), 'h.png': png(180 * 1024) };
  const lax = run('perf-image-weight', files, { design: { ...DESIGN, budgets: { imageKb: 100, heroImageKb: 300 } } });
  assert.ok(!lax.some((x) => /budget of 100 KB/.test(x.message)));
  const strict = run('perf-image-weight', files, { design: { ...DESIGN, budgets: { imageKb: 300, heroImageKb: 100 } } });
  expectFinding(strict, 'perf-image-weight');
});

test('perf-fonts', () => {
  const faces = (n, display) => Array.from({ length: n }, (_, i) => '@font-face {\n  font-family: "F' + (i % 2) + '";\n  src: url(f' + i + '.woff2) format("woff2");\n' + (display ? '  font-display: swap;\n' : '') + '}\n').join('');
  const fontFiles = {};
  for (let i = 0; i < 6; i++) fontFiles['f' + i + '.woff2'] = Buffer.alloc(10 * 1024);
  const noDisplay = run('perf-fonts', { 's.css': faces(1, false), 'f0.woff2': fontFiles['f0.woff2'] });
  expectFinding(noDisplay, 'perf-fonts', 1);
  const many = run('perf-fonts', { 's.css': faces(6, true), ...fontFiles });
  assert.ok(many.some((x) => /6 font files/.test(x.message)));
  expectNone(run('perf-fonts', { 's.css': faces(2, true), ...fontFiles }), 'perf-fonts');
  const heavy = run('perf-fonts', { 's.css': faces(2, true), 'f0.woff2': Buffer.alloc(200 * 1024), 'f1.woff2': Buffer.alloc(100 * 1024) });
  assert.ok(heavy.some((x) => /KB \(budget 250 KB\)/.test(x.message)));
  const families = run('perf-fonts', { 's.css': '@font-face { font-family: A; src: url(a.woff2); font-display: swap; }\n@font-face { font-family: B; src: url(b.woff2); font-display: swap; }\n@font-face { font-family: C; src: url(c.woff2); font-display: swap; }\n', 'a.woff2': Buffer.alloc(10), 'b.woff2': Buffer.alloc(10), 'c.woff2': Buffer.alloc(10) });
  assert.ok(families.some((x) => /3 font families/.test(x.message)));
  const remote = run('perf-fonts', { 'index.html': page('', { head: '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700&family=Lora:wght@400">\n' }) });
  assert.ok(remote.some((x) => /self-host/.test(x.message)));
  expectFinding(remote, 'perf-fonts', 5);
  const budget = run('perf-fonts', { 's.css': faces(2, true), ...fontFiles }, { design: { ...DESIGN, budgets: { fontFiles: 1 } } });
  assert.ok(budget.some((x) => /2 font files/.test(x.message)));
});

test('perf-transition-all', () => {
  const f = run('perf-transition-all', { 's.css': '.card {\n  transition: all 0.2s ease;\n}\n.b { transition-property: all; }\n.c { transition: color 0.2s, opacity 0.2s; }\n' });
  expectFinding(f, 'perf-transition-all', 2);
  expectFinding(f, 'perf-transition-all', 4);
  assert.equal(f.length, 2);
  expectNone(run('perf-transition-all', { 's.css': '.c { transition: color 0.2s; }\n.d { transition: none; }\n' }), 'perf-transition-all');
});

test('perf-layout-anim', () => {
  const f = run('perf-layout-anim', { 's.css': '.a {\n  transition: height 0.3s ease;\n}\n.b { transition: transform 0.3s, opacity 0.3s; }\n.c { transition: grid-template-rows 0.3s; }\n@keyframes grow {\n  from { width: 0; }\n  to { width: 100px; }\n}\n' });
  expectFinding(f, 'perf-layout-anim', 2);
  expectFinding(f, 'perf-layout-anim', 7);
  assert.ok(!f.some((x) => x.line === 4 || x.line === 5));
  expectNone(run('perf-layout-anim', { 's.css': '.b { transition: transform 0.3s, opacity 0.3s; }\n.c { transition: grid-template-rows 0.3s; }\n@keyframes fade { from { opacity: 0; } to { opacity: 1; } }\n' }), 'perf-layout-anim');
});

test('perf-weight-budget', () => {
  const files = {
    'index.html': page('<img src="a.png" alt="a" width="1" height="1">', { head: '<link rel="stylesheet" href="s.css">\n<script src="a.js" defer></script>\n' }),
    'a.png': png(300 * 1024),
    's.css': 'a { color: red; }\n' + ' '.repeat(120 * 1024),
    'a.js': 'x'.repeat(250 * 1024),
  };
  const f = run('perf-weight-budget', files);
  assert.ok(f.some((x) => /Scripts weigh/.test(x.message)));
  assert.ok(f.some((x) => /Linked CSS weighs/.test(x.message)));
  assert.ok(!f.some((x) => /Page weighs/.test(x.message)));
  const page2 = run('perf-weight-budget', files, { design: { ...DESIGN, budgets: { pageKb: 400, jsKb: 1000, cssKb: 1000 } } });
  assert.ok(page2.some((x) => /Page weighs/.test(x.message)));
  assert.equal(page2.length, 1);
  expectNone(run('perf-weight-budget', { 'index.html': page('<p>small</p>') }), 'perf-weight-budget');
});

test('perf-video', () => {
  const heavy = run('perf-video', { 'index.html': page('<video src="v.mp4" poster="p.jpg"></video>'), 'v.mp4': Buffer.alloc(3000 * 1024) });
  expectFinding(heavy, 'perf-video', 8);
  const noPoster = run('perf-video', { 'index.html': page('<video><source src="v.mp4"></video>'), 'v.mp4': Buffer.alloc(100 * 1024) });
  expectFinding(noPoster, 'perf-video', 8);
  const limit = run('perf-video', { 'index.html': page('<video src="v.mp4" poster="p.jpg"></video>'), 'v.mp4': Buffer.alloc(300 * 1024) }, { design: { ...DESIGN, budgets: { videoKb: 200 } } });
  expectFinding(limit, 'perf-video', 8);
  expectNone(run('perf-video', { 'index.html': page('<video src="v.mp4" poster="p.jpg"></video>'), 'v.mp4': Buffer.alloc(300 * 1024) }), 'perf-video');
});

test('perf-third-party', () => {
  const four = '<script src="https://a.example.com/a.js" defer></script>\n<script src="https://b.example.com/b.js" defer></script>\n<script src="https://c.example.com/c.js" defer></script>\n<script src="https://d.example.com/d.js" defer></script>';
  const f = run('perf-third-party', { 'index.html': page(four) });
  expectFinding(f, 'perf-third-party', 11);
  const three = four.split('\n').slice(0, 3).join('\n');
  expectNone(run('perf-third-party', { 'index.html': page(three) }), 'perf-third-party');
  const map = run('perf-third-party', { 'index.html': page('<iframe title="Map" src="https://www.google.com/maps/embed?pb=1"></iframe>') });
  expectFinding(map, 'perf-third-party', 8);
  expectNone(run('perf-third-party', { 'index.html': page('<iframe title="Map" loading="lazy" src="https://www.google.com/maps/embed?pb=1"></iframe>') }), 'perf-third-party');
  const own = run('perf-third-party', { 'index.html': page(four.replace('d.example.com', 'example.ca')) }, { design: { ...DESIGN, project: { ...DESIGN.project, url: 'https://example.ca' } } });
  expectNone(own, 'perf-third-party');
});

test('every finding for these rules is ASCII and short', () => {
  const ctx = makeCtx({ files: { 'index.html': read('5N_bad-page.html') } });
  try {
    for (const id of ['a11y-lang', 'a11y-title', 'a11y-img-alt', 'a11y-control-name', 'a11y-field-label', 'a11y-zoom-lock', 'a11y-fake-button', 'perf-img-dims', 'perf-blocking-script']) {
      for (const f of runRule(id, ctx)) {
        assert.ok(/^[\x00-\x7f]*$/.test(JSON.stringify(f)), id + ' output must be ASCII');
        if (f.evidence) assert.ok(f.evidence.length <= 120, id + ' evidence length');
        assert.ok(f.file && f.line >= 1, id + ' needs file and line');
      }
    }
  } finally {
    cleanCtx(ctx);
  }
});
