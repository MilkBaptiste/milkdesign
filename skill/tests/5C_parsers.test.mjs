// 5C_parsers.test.mjs
// Purpose: tests for the HTML parser (3B), CSS parser (3C) and color module (3D).
// Copyright 2026 Malik Baptiste. MIT License.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CHECK = path.join(HERE, '..', 'scripts', 'milkcheck');
const imp = (f) => import(pathToFileURL(path.join(CHECK, f)).href);
const html = await imp('3B_html.mjs');
const css = await imp('3C_css.mjs');
const color = await imp('3D_color.mjs');
const { parseHTML, decodeEntities, VOID_ELEMENTS } = html;
const near = (a, b, eps) => assert.ok(Math.abs(a - b) <= eps, a + ' not within ' + eps + ' of ' + b);
const tags = (doc) => doc.elements.map((e) => e.tag);

// ---------- 3B html ----------

test('html: void elements never take children', () => {
  const doc = parseHTML('<p>a<br>b<img src=x alt=""><input name=n>c</p>');
  for (const el of doc.elements) if (VOID_ELEMENTS.has(el.tag)) assert.equal(el.children.length, 0, el.tag);
  assert.deepEqual(doc.byTag('p')[0].children.map((c) => c.tag || c.type), ['text', 'br', 'text', 'img', 'input', 'text']);
});

test('html: raw text elements keep markup as text', () => {
  const doc = parseHTML('<script>if (a<b && c>d) { x = "</b>"; }</script><style>a>b{color:red}</style><title>A &amp; B <b></title><textarea>1 &lt; 2 <i></textarea>');
  assert.equal(doc.scripts[0].text, 'if (a<b && c>d) { x = "</b>"; }');
  assert.equal(doc.styles[0].text, 'a>b{color:red}');
  assert.equal(doc.title, 'A & B <b>');
  assert.equal(doc.byTag('textarea')[0].children[0].text, '1 < 2 <i>');
  assert.equal(doc.byTag('b').length, 0);
  assert.equal(doc.byTag('i').length, 0);
});

test('html: implicit closes for p, li, dt, dd, option, tr, td', () => {
  let doc = parseHTML('<p>one<p>two<div>x</div>');
  assert.deepEqual(doc.root.children.map((c) => c.tag), ['p', 'p', 'div']);
  doc = parseHTML('<ul><li>a<li>b<li>c</ul>');
  assert.equal(doc.byTag('ul')[0].children.filter((c) => c.tag === 'li').length, 3);
  doc = parseHTML('<dl><dt>t<dd>d<dt>t2<dd>d2</dl>');
  assert.equal(doc.byTag('dl')[0].children.length, 4);
  doc = parseHTML('<select><option>a<option>b<optgroup label=g><option>c</select>');
  assert.equal(doc.byTag('select')[0].children.length, 3);
  doc = parseHTML('<table><tr><td>1<td>2<tr><td>3</table>');
  const table = doc.byTag('table')[0];
  assert.equal(table.children.filter((c) => c.tag === 'tr').length, 2);
  assert.equal(doc.byTag('tr')[0].children.filter((c) => c.tag === 'td').length, 2);
  doc = parseHTML('<ul><li>a<ul><li>nested</ul><li>b</ul>');
  assert.equal(doc.byTag('ul')[0].children.filter((c) => c.tag === 'li').length, 2);
});

test('html: stray end tags and a broken tree are tolerated', () => {
  const doc = parseHTML(readFixture('5K_messy.html'));
  assert.ok(doc.byTag('a')[0].attrs.href === '/x?y=1&z=2');
  assert.equal(doc.byTag('a')[0].attrs.class, 'link');
  assert.equal(doc.byTag('input')[0].attrs.value, 'q');
  assert.equal(doc.byTag('input')[0].attrs.disabled, '');
  assert.ok(doc.comments.length >= 1);
  assert.equal(doc.isPage, false);
});

test('html: line numbers are 1-based and CRLF safe', () => {
  const unix = parseHTML('<div>\n<p>a</p>\n<p>b\n</p>\n</div>');
  const dos = parseHTML('<div>\r\n<p>a</p>\r\n<p>b\r\n</p>\r\n</div>');
  const old = parseHTML('<div>\r<p>a</p>\r<p>b\r</p>\r</div>');
  for (const doc of [unix, dos, old]) {
    const ps = doc.byTag('p');
    assert.equal(doc.byTag('div')[0].line, 1);
    assert.equal(ps[0].line, 2);
    assert.equal(ps[1].line, 3);
    assert.equal(ps[1].endLine, 4);
    assert.equal(doc.byTag('div')[0].endLine, 5);
    assert.equal(ps[1].col, 1);
  }
});

test('html: columns, attribute positions and text lines', () => {
  const doc = parseHTML('<div>\n  <a href="x"\n     class="k">Hello\n  world</a>\n</div>');
  const a = doc.byTag('a')[0];
  assert.equal(a.line, 2);
  assert.equal(a.col, 3);
  assert.deepEqual(a.attrPos.class, { line: 3, col: 6 });
  assert.equal(doc.textLine(a), 3);
  assert.equal(doc.textLine(doc.root, 'world'), 4);
  const crlf = parseHTML('<p>one</p>\r\n\r\n<p>\r\n  two</p>');
  assert.equal(crlf.textLine(crlf.byTag('p')[1]), 4);
});

test('html: entities', () => {
  assert.equal(decodeEntities('a &amp; b &lt;c&gt; &quot;d&quot; &#65;&#x42; &nbsp;|'), 'a & b <c> "d" AB \u00a0|');
  assert.equal(decodeEntities('&copy; &hellip; &mdash; &ndash;'), '\u00a9 \u2026 \u2014 \u2013');
  assert.equal(decodeEntities('AT&T &unknown; &amp'), 'AT&T &unknown; &');
  assert.equal(decodeEntities('&#0; &#xD800;'), '\ufffd \ufffd');
  const doc = parseHTML('<a title="x &amp; y" href="?a=1&amp;b=2">1 &lt; 2</a>');
  assert.equal(doc.byTag('a')[0].attrs.title, 'x & y');
  assert.equal(doc.byTag('a')[0].attrs.href, '?a=1&b=2');
  assert.equal(doc.textOf(doc.root), '1 < 2');
});

test('html: isPage, lang, title, headings, meta, links, forms', () => {
  const frag = parseHTML(readFixture('5K_fragment.html'));
  assert.equal(frag.isPage, false);
  const full = parseHTML(readFixture('5K_page01.html'), { path: 'p.html' });
  assert.equal(full.isPage, true);
  assert.equal(full.path, 'p.html');
  assert.equal(full.lang, 'en');
  assert.match(full.title, /^Locksmith & Sons/);
  assert.equal(full.headings[0].level, 1);
  assert.equal(full.headings[0].text, 'Your local locksmith');
  assert.ok(full.meta.some((m) => m.name === 'viewport' && /width=device-width/.test(m.content)));
  assert.ok(full.meta.some((m) => m.charset === 'utf-8'));
  assert.ok(full.links.some((l) => l.rel === 'stylesheet' && l.href === 'styles.css'));
  assert.equal(full.forms.length, 1);
  assert.equal(full.forms[0].attrs.action, '/send');
  assert.equal(parseHTML('<html><body></body></html>').lang, '');
  assert.equal(parseHTML('<html lang=""></html>').lang, '');
});

test('html: styles, inline styles, scripts and json-ld', () => {
  const doc = parseHTML('<head>\n<style>\na{color:red}</style>\n<script src="a.js" defer></script>\n<script type="application/ld+json">{"a":1}</script>\n<script type="application/ld+json">{bad</script></head>\n<body><p style="color: #777">x</p><script>var q=1;</script></body>');
  assert.equal(doc.styles.length, 1);
  assert.equal(doc.styles[0].line, 2);
  assert.equal(doc.inlineStyles.length, 1);
  assert.equal(doc.inlineStyles[0].text, 'color: #777');
  assert.equal(doc.inlineStyles[0].node.tag, 'p');
  assert.equal(doc.scripts.length, 4);
  assert.equal(doc.scripts[0].src, 'a.js');
  assert.equal(doc.scripts[0].inHead, true);
  assert.equal(doc.scripts[3].inHead, false);
  assert.equal(doc.scripts[3].src, null);
  assert.equal(doc.jsonld.length, 2);
  assert.deepEqual(doc.jsonld[0].data, { a: 1 });
  assert.equal(doc.jsonld[0].error, null);
  assert.ok(doc.jsonld[1].error);
  // the lineOffset contract: style text starts on page line 2
  const sheet = css.parseCSS(doc.styles[0].text, { lineOffset: doc.styles[0].line - 1 });
  assert.equal(sheet.rules[0].line, 3);
});

test('html: textOf human and machine modes', () => {
  const doc = parseHTML(
    '<head><title>T</title></head><body><h1>Hi <b>there</b></h1><p>a</p><p>b</p>' +
      '<div hidden>H</div><div style="display: none">D</div><div class="sr-only">S</div>' +
      '<div class="visually-hidden">V</div><div class="screen-reader-text">R</div>' +
      '<script>var s;</script><style>.x{}</style><template><i>TPL</i></template><noscript>NS</noscript></body>',
  );
  assert.equal(doc.textOf(doc.root), 'Hi there a b');
  const machine = doc.textOf(doc.root, { mode: 'machine' });
  for (const word of ['S', 'V', 'R', 'NS', 'D']) assert.ok(machine.split(' ').includes(word), 'machine has ' + word);
  assert.ok(!machine.split(' ').includes('H'));
  assert.ok(!machine.includes('TPL') && !machine.includes('var s'));
  assert.equal(doc.textOf(doc.byTag('h1')[0]), 'Hi there');
  const joined = parseHTML('<p>wor<b>ld</b>s</p>');
  assert.equal(joined.textOf(joined.root), 'worlds');
  const list = parseHTML('<ul><li>a</li><li>b</li></ul>');
  assert.equal(list.textOf(list.root), 'a b');
});

test('html: find, byTag and hasClass', () => {
  const doc = parseHTML('<div class="a b"><p class="x">1</p><p>2</p></div><section><p class="x">3</p></section>');
  assert.equal(doc.find('.x').length, 2);
  assert.equal(doc.find('section p').length, 1);
  assert.equal(doc.find((e) => e.tag === 'p').length, 3);
  assert.equal(doc.byTag('P').length, 3);
  assert.equal(doc.byTag('p', doc.byTag('section')[0]).length, 1);
  assert.ok(doc.hasClass(doc.byTag('div')[0], 'b'));
  assert.ok(!doc.hasClass(doc.byTag('div')[0], 'c'));
});

// ---------- 3C css ----------

test('css: rules, comments, imports, font-face, keyframes', () => {
  const sheet = css.parseCSS(
    '/* top */\n@import url("a.css");\n@font-face{font-family:"F";src:url(f.woff2);font-display:swap}\n' +
      '@keyframes k{from{opacity:0}50%{opacity:.5}to{opacity:1}}\n.a, .b > c{color:red!important;margin:0 0 1px}\n',
    { path: 's.css' },
  );
  assert.equal(sheet.path, 's.css');
  assert.equal(sheet.comments[0].text, 'top');
  assert.equal(sheet.imports[0].url, 'a.css');
  assert.equal(sheet.fontFaces[0].family, 'F');
  assert.equal(sheet.fontFaces[0].display, 'swap');
  assert.equal(sheet.keyframes[0].name, 'k');
  assert.equal(sheet.keyframes[0].frames.length, 3);
  const rule = sheet.rules[0];
  assert.deepEqual(rule.selectors, ['.a', '.b > c']);
  assert.equal(rule.line, 5);
  assert.equal(rule.decls[0].important, true);
  assert.equal(rule.decls[0].value, 'red');
  assert.equal(rule.decls[1].prop, 'margin');
  assert.deepEqual(sheet.errors, []);
});

test('css: lineOffset and CRLF', () => {
  const sheet = css.parseCSS('a{\r\n  color:red;\r\n}\r\nb{top:0}', { lineOffset: 9 });
  assert.equal(sheet.rules[0].line, 10);
  assert.equal(sheet.rules[0].decls[0].line, 11);
  assert.equal(sheet.rules[0].decls[0].col, 3);
  assert.equal(sheet.rules[0].endLine, 12);
  assert.equal(sheet.rules[1].line, 13);
});

test('css: nesting is flattened', () => {
  const sheet = css.parseCSS(readFixture('5K_nested.css'));
  const sel = sheet.rules.map((r) => r.selectors.join('|'));
  assert.ok(sel.includes('.card'));
  assert.ok(sel.includes('.card .title'));
  assert.ok(sel.includes('.card:hover'));
  assert.ok(sel.includes('.dark .card'));
  assert.ok(sel.includes('.card > p'));
  const grouped = sheet.rules.filter((r) => r.context.some((c) => c.name === 'media'));
  assert.deepEqual(grouped.map((r) => r.selectors[0]), ['.card', '.card .title']);
  const multi = css.parseCSS('.a, .b { & .c, &:hover { color: red } }');
  assert.deepEqual(multi.rules[1].selectors, ['.a .c', '.b .c', '.a:hover', '.b:hover']);
});

test('css: nested rules carry nested = true, top-level rules do not', () => {
  const sheet = css.parseCSS('.a { color: red; & .b { color: blue } &:hover { color: green } }\n.c { color: black }');
  const byFirst = (sel) => sheet.rules.find((r) => r.selectors[0] === sel);
  assert.equal(byFirst('.a').nested, undefined);
  assert.equal(byFirst('.a .b').nested, true);
  assert.equal(byFirst('.a:hover').nested, true);
  assert.equal(byFirst('.c').nested, undefined);
});

test('css: computeSimple resolves var() inside the background shorthand', () => {
  const doc = parseHTML('<body><p>x</p></body>');
  const sheet = css.parseCSS(':root{--bg:#112233}\nbody{background:var(--bg) url(a.png) no-repeat}');
  const r = css.computeSimple(doc.byTag('body')[0], [sheet], ['background-color']);
  assert.equal(r['background-color'].value, '#112233');
  assert.equal(r['background-color'].decl.prop, 'background');
});

test('css: @media and @supports context', () => {
  const sheet = css.parseCSS('@media (min-width: 40em) { @supports (display: grid) { .g { display: grid } } .m { color: red } }\n@layer base { h1 { margin: 0 } }');
  const g = sheet.rules.find((r) => r.selectors[0] === '.g');
  assert.deepEqual(g.context, [{ name: 'media', prelude: '(min-width: 40em)' }, { name: 'supports', prelude: '(display: grid)' }]);
  assert.deepEqual(sheet.rules.find((r) => r.selectors[0] === '.m').context, [{ name: 'media', prelude: '(min-width: 40em)' }]);
  assert.deepEqual(sheet.rules.find((r) => r.selectors[0] === 'h1').context, [{ name: 'layer', prelude: 'base' }]);
});

test('css: strings, urls with semicolons, bad input', () => {
  const sheet = css.parseCSS('a{background:url(data:image/png;base64,AAA) red;content:"a;b{"}b{color:blue');
  assert.equal(sheet.rules[0].decls.length, 2);
  assert.equal(sheet.rules[0].decls[1].value, '"a;b{"');
  assert.ok(sheet.errors.length >= 1);
  assert.equal(sheet.rules[1].decls[0].value, 'blue');
  assert.doesNotThrow(() => css.parseCSS('}}{{ a { ;;; } /* open'));
});

test('css: parseInlineStyle', () => {
  const decls = css.parseInlineStyle('Color: #777; background: url(a;b) ; --x: 1', 7);
  assert.deepEqual(decls.map((d) => d.prop), ['color', 'background', '--x']);
  assert.equal(decls[0].line, 7);
  assert.equal(decls[1].value, 'url(a;b)');
});

test('css: var() resolves four levels deep', () => {
  const sheet = css.parseCSS(':root{--a:var(--b);--b:var(--c);--c:var(--d);--d:red}.x{--local:blue}@media (min-width:700px){:root{--d:green}}');
  const index = css.buildVarIndex([sheet]);
  assert.equal(css.resolveVar('var(--a)', index), 'red');
  assert.equal(css.resolveVar('1px solid var(--a)', index), '1px solid red');
  assert.equal(css.resolveVar('var(--missing, 3px)', index), '3px');
  assert.equal(css.resolveVar('var(--missing, var(--d))', index), 'red');
  assert.equal(css.resolveVar('var(--missing)', index), 'var(--missing)');
  assert.equal(css.resolveVar('var(--local)', index), 'blue');
  assert.equal(css.resolveVar('var(--a)', index, 2), 'var(--c)');
  assert.equal(index.all.get('--d').length, 2);
  const loop = css.buildVarIndex([css.parseCSS(':root{--a:var(--b);--b:var(--a)}')]);
  assert.doesNotThrow(() => css.resolveVar('var(--a)', loop));
});

test('css: parseLength at a 390px viewport', () => {
  const o = { viewport: { width: 390, height: 844 } };
  near(css.parseLength('clamp(1rem, 2.5vw + 0.5rem, 2rem)', o), 17.75, 1e-9);
  assert.equal(css.parseLength('clamp(1rem, 10vw, 2rem)', o), 32);
  assert.equal(css.parseLength('clamp(2rem, 1vw, 3rem)', o), 32);
  assert.equal(css.parseLength('16px'), 16);
  assert.equal(css.parseLength('1.5rem', { rootFontSize: 20 }), 30);
  assert.equal(css.parseLength('2em', { fontSize: 10 }), 20);
  assert.equal(css.parseLength('4ch', { fontSize: 10 }), 20);
  near(css.parseLength('100vw', o), 390, 1e-9);
  near(css.parseLength('50vh', o), 422, 1e-9);
  assert.equal(css.parseLength('50%', { percentBase: 200 }), 100);
  assert.equal(css.parseLength('120%', { fontSize: 10 }), 12);
  assert.equal(css.parseLength('min(10px, 5vw)'), 10);
  assert.equal(css.parseLength('max(10px, 5vw)'), 19.5);
  assert.equal(css.parseLength('calc(100% - 2rem)', { percentBase: 300 }), 268);
  assert.equal(css.parseLength('calc(2 * (1rem + 4px))'), 40);
  assert.equal(css.parseLength('-1rem'), -16);
  assert.equal(css.parseLength('0'), 0);
  for (const bad of ['auto', '1.5', 'var(--x)', '', 'calc(1px +)', '12foo', 'clamp(1px, 2px)', null]) assert.equal(css.parseLength(bad), null, String(bad));
});

test('css: classesInSelector', () => {
  assert.deepEqual(css.classesInSelector('.a.b > .c:hover, [data-x=".no"] p.d'), ['a', 'b', 'c', 'd']);
  assert.deepEqual(css.classesInSelector('.md\\:flex #id div'), ['md:flex']);
  assert.deepEqual(css.classesInSelector('a:nth-child(2n+.5)'), []);
});

test('css: matchesSimple', () => {
  const doc = parseHTML('<html><body class="home"><div id="m" class="card big" data-x="a-b"><p class="t" lang="en-US">x</p><span>y</span><a href="https://e.com/x.pdf">z</a></div></body></html>');
  const p = doc.byTag('p')[0];
  const span = doc.byTag('span')[0];
  const a = doc.byTag('a')[0];
  const m = css.matchesSimple;
  assert.ok(m('p', p) && m('.t', p) && m('p.t', p) && m('*', p) && m('div p', p) && m('div > p', p) && m('.card .t', p));
  assert.ok(m('#m', doc.byTag('div')[0]) && m('div#m.card.big', doc.byTag('div')[0]));
  assert.ok(m('body p', p) && m('html p', p) && !m('body > p', p));
  assert.ok(m('[data-x]', doc.byTag('div')[0]) && m('[data-x="a-b"]', doc.byTag('div')[0]) && m('[data-x|=a]', doc.byTag('div')[0]));
  assert.ok(m('[data-x^=a]', doc.byTag('div')[0]) && m('[data-x$=b]', doc.byTag('div')[0]) && m('[data-x*="-"]', doc.byTag('div')[0]));
  assert.ok(m('[href$=".pdf" i]', a) && !m('[href$=".doc"]', a));
  assert.ok(m('p + span', span) && m('p ~ a', a) && !m('span + p', p));
  assert.ok(m('h1, p', p) && !m('h1, h2', p));
  assert.ok(m(':root', doc.byTag('html')[0]) && !m(':root', p));
  assert.ok(m(':where(.card) p', p) && m(':is(.card, .none) p', p));
  assert.ok(!m('p:hover', p) && !m('p::before', p) && !m('p:not(.x)', p) && !m('p:first-child', p));
  assert.ok(!m('.missing', p) && !m('div', p) && !m('', p));
  assert.ok(!m('p', null));
});

test('css: computeSimple, cascade and inheritance', () => {
  const doc = parseHTML('<div class="card"><section><p id="t" class="x">hi</p></section><p style="color:#ff0000">y</p></div>');
  const sheet = css.parseCSS(
    ':root{--ink:#111;--size:2rem}\n.card{color:var(--ink);font:italic 700 16px/1.5 Georgia,serif;letter-spacing:.1em;background:linear-gradient(red,blue) #eee;text-transform:uppercase}\n' +
      'p{color:#222}\np.x{font-size:var(--size)}\n#t{color:#333}\n.x{color:#444 !important}\n@media (min-width:900px){p{color:#999}}',
  );
  const t = doc.byTag('p')[0];
  const r = css.computeSimple(t, [sheet], ['color', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-transform', 'background-color', 'margin']);
  assert.equal(r.color.value, '#444');
  assert.equal(r.color.estimate, true);
  assert.equal(r['font-size'].value, '2rem');
  assert.equal(r['font-weight'].value, '700');
  assert.equal(r['font-weight'].inherited, true);
  assert.equal(r['font-style'].value, 'italic');
  assert.equal(r['line-height'].value, '1.5');
  assert.equal(r['letter-spacing'].value, '.1em');
  assert.equal(r['text-transform'].value, 'uppercase');
  assert.equal('background-color' in r, false);
  assert.equal('margin' in r, false);
  const card = css.computeSimple(doc.byTag('div')[0], [sheet], ['color', 'background-color']);
  assert.equal(card.color.value, '#111');
  assert.equal(card['background-color'].value, '#eee');
  const inline = css.computeSimple(doc.byTag('p')[1], [sheet], ['color']);
  assert.equal(inline.color.value, '#ff0000');
  assert.equal(inline.color.decl.prop, 'color');
  const ownSpec = css.parseCSS('p{color:#222} .x{color:#333}');
  assert.equal(css.computeSimple(t, [ownSpec], ['color']).color.value, '#333');
  assert.deepEqual(css.computeSimple(t, [], ['color']), {});
});

test('css: allDecls flattens rule declarations', () => {
  const sheet = css.parseCSS('a{color:red}\n@media print{b{margin:0;top:1px}}', { path: 'z.css' });
  const all = css.allDecls([sheet]);
  assert.deepEqual(all.map((d) => d.prop), ['color', 'margin', 'top']);
  assert.equal(all[0].file, 'z.css');
  assert.equal(all[1].context[0].name, 'media');
  assert.deepEqual(all[2].selectors, ['b']);
  assert.equal(all[1].line, 2);
});

// ---------- 3D color ----------

test('color: contrast ratios', () => {
  const c = color.parseColor;
  near(color.contrast(c('#777'), c('#fff')), 4.48, 0.005);
  assert.equal(color.contrast(c('#000'), c('#fff')).toFixed(4), '21.0000');
  assert.equal(color.contrast(c('#fff'), c('#fff')), 1);
  near(color.contrast(c('#fff'), c('#777')), color.contrast(c('#777'), c('#fff')), 1e-12);
  // translucent foreground is composited over the background
  near(color.contrast(c('rgb(0 0 0 / 50%)'), c('#fff')), color.contrast(c('#808080'), c('#fff')), 0.05);
  near(color.relLuminance(c('#fff')), 1, 1e-9);
  assert.equal(color.relLuminance(c('#000')), 0);
});

test('color: OKLCH of pure red and friends', () => {
  const red = color.toOklch(color.parseColor('#ff0000'));
  near(red.l, 0.628, 0.001);
  near(red.c, 0.258, 0.001);
  near(red.h, 29.2, 0.1);
  const white = color.toOklch(color.parseColor('#fff'));
  near(white.l, 1, 1e-3);
  assert.ok(white.c < 1e-3);
  const lab = color.toLab(color.parseColor('#ffffff'));
  near(lab.l, 100, 0.01);
  near(lab.a, 0, 0.05);
  const lab2 = color.toLab(color.parseColor('#ff0000'));
  near(lab2.l, 54.29, 0.05);
  near(lab2.a, 80.8, 0.1);
});

test('color: deltaE2000 matches published reference pairs', () => {
  const lab = (l, a, b) => ({ l, a, b });
  const pairs = [
    [lab(50, 2.6772, -79.7751), lab(50, 0, -82.7485), 2.0425],
    [lab(50, 3.1571, -77.2803), lab(50, 0, -82.7485), 2.8615],
    [lab(50, 2.8361, -74.02), lab(50, 0, -82.7485), 3.4412],
    [lab(50, -1, 2), lab(50, 0, 0), 2.3669],
    [lab(50, 2.5, 0), lab(50, 0, -2.5), 4.3065],
  ];
  for (const [a, b, want] of pairs) {
    near(color.deltaE2000(a, b), want, 0.0001);
    near(color.deltaE2000(b, a), want, 0.0001);
  }
  assert.equal(color.deltaE2000(color.parseColor('#abc'), color.parseColor('#aabbcc')), 0);
  assert.ok(color.deltaE2000(color.parseColor('#000'), color.parseColor('#fff')) > 90);
});

test('color: every listed syntax parses', () => {
  const p = color.parseColor;
  const same = (text, r, g, b, alpha = 1, eps = 1) => {
    const c = p(text);
    assert.ok(c, 'parse ' + text);
    near(c.r, r, eps);
    near(c.g, g, eps);
    near(c.b, b, eps);
    near(c.alpha, alpha, 0.005);
  };
  same('#f00', 255, 0, 0);
  same('#f008', 255, 0, 0, 0.533);
  same('#ff0000', 255, 0, 0);
  same('#FF000080', 255, 0, 0, 0.502);
  same('rgb(255, 0, 0)', 255, 0, 0);
  same('rgba(255 0 0 / 50%)', 255, 0, 0, 0.5);
  same('rgb(100% 0% 0%)', 255, 0, 0);
  same('rgb(0 0 255 / .25)', 0, 0, 255, 0.25);
  same('hsl(120, 100%, 25%)', 0, 128, 0);
  same('hsl(0.5turn 100% 50% / 0.5)', 0, 255, 255, 0.5);
  same('hsla(240deg, 100%, 50%, 1)', 0, 0, 255);
  same('hwb(0 0% 0%)', 255, 0, 0);
  same('hwb(0 50% 50%)', 128, 128, 128);
  same('oklch(62.8% 0.2577 29.23)', 255, 0, 0, 1, 1.5);
  same('oklch(1 0 0)', 255, 255, 255);
  same('oklab(0.628 0.2249 0.1258)', 255, 0, 0, 1, 1.5);
  same('lab(54.29 80.8 69.9)', 255, 0, 0, 1, 2);
  same('lch(54.29 106.84 40.85)', 255, 0, 0, 1, 2);
  same('rebeccapurple', 102, 51, 153);
  same('  WhiteSmoke ', 245, 245, 245);
  same('transparent', 0, 0, 0, 0);
  assert.equal(p('currentColor'), null);
  assert.equal(p('currentcolor'), null);
  for (const bad of ['', 'nope', '#12', '#12345', 'rgb(1 2)', 'hsl(a b c)', 'var(--x)', 'url(x)', null, undefined]) assert.equal(p(bad), null, String(bad));
});

test('color: all 148 named colors parse, and transparent too', () => {
  assert.equal(color.NAMED_COLORS.size, 148);
  assert.equal(color.parseColor('transparent').alpha, 0);
  for (const name of color.NAMED_COLORS.keys()) assert.ok(color.parseColor(name), name);
});

test('color: isChromatic and hueBand', () => {
  const p = color.parseColor;
  assert.equal(color.isChromatic(p('#ff0000')), true);
  assert.equal(color.isChromatic(p('#808080')), false);
  assert.equal(color.isChromatic(p('#f5f1ea')), false);
  assert.equal(color.isChromatic(p('#f5f1ea'), 0.01), true);
  const band = (t) => color.hueBand(p(t));
  assert.equal(band('#808080'), 'neutral');
  assert.equal(band('#ff0000'), 'red');
  assert.equal(band('#ffa500'), 'orange');
  assert.equal(band('#ffff00'), 'yellow');
  assert.equal(band('#008000'), 'green');
  assert.equal(band('#00ffff'), 'teal');
  assert.equal(band('#0000ff'), 'blue');
  assert.equal(band('#8a2be2'), 'violet');
  assert.equal(band('#ff00ff'), 'magenta');
});

test('color: extractColors', () => {
  const found = color.extractColors('1px solid #abc, rgb(1 2 3 / 50%) red tired --red .red hsl(0 0% 0%) transparent, oklch(1 0 0)');
  assert.deepEqual(found.map((f) => f.text), ['#abc', 'rgb(1 2 3 / 50%)', 'red', 'hsl(0 0% 0%)', 'transparent', 'oklch(1 0 0)']);
  assert.equal(found[0].index, 10);
  assert.equal(found[2].color.r, 255);
  assert.deepEqual(color.extractColors('no colors here, 12px'), []);
  assert.deepEqual(color.extractColors('#12345678a'), []);
});

test('color: parseGradient', () => {
  const g = color.parseGradient('linear-gradient(135deg, #fff 0%, rgb(0 0 0 / .5) 50% 80%, blue)');
  assert.equal(g.type, 'linear');
  assert.equal(g.angle, 135);
  assert.equal(g.stops.length, 4);
  assert.equal(g.stops[1].position, '50%');
  assert.equal(g.stops[2].position, '80%');
  assert.equal(g.stops[3].position, null);
  const d = color.parseGradient('linear-gradient(to right, red, blue)');
  assert.equal(d.direction, 'to right');
  assert.equal(d.stops.length, 2);
  assert.equal(color.parseGradient('linear-gradient(red, blue)').angle, 180);
  const radial = color.parseGradient('radial-gradient(circle at 30% 20%, oklch(70% 0.1 20), transparent 60%)');
  assert.equal(radial.type, 'radial');
  assert.equal(radial.stops.length, 2);
  assert.equal(color.parseGradient('repeating-conic-gradient(from 0deg, #000 0 10%, #fff 0 20%)').repeating, true);
  assert.equal(color.parseGradient('url(a.png)'), null);
  assert.equal(color.parseGradient('red'), null);
});

test('color: parseShadow', () => {
  const s = color.parseShadow('0 1px 2px rgba(0,0,0,.2), inset 0 0 0 1px #fff, 2px 4px 8px 1px red');
  assert.equal(s.length, 3);
  assert.deepEqual([s[0].x, s[0].y, s[0].blur, s[0].spread, s[0].inset], [0, 1, 2, 0, false]);
  assert.equal(s[0].color.alpha, 0.2);
  assert.equal(s[1].inset, true);
  assert.equal(s[1].spread, 1);
  assert.deepEqual([s[2].x, s[2].y, s[2].blur, s[2].spread], [2, 4, 8, 1]);
  assert.deepEqual(color.parseShadow('none'), []);
  assert.deepEqual(color.parseShadow(''), []);
  assert.equal(color.parseShadow('0 0 .5rem red')[0].blur, 8);
  assert.equal(color.parseShadow('var(--a)')[0].x, null);
});

// ---------- fixtures and speed ----------

function readFixture(name) {
  return fs.readFileSync(path.join(HERE, 'fixtures', name), 'utf8');
}

test('fixtures: 50 or more files parse without error in under one second', () => {
  const dir = path.join(HERE, 'fixtures');
  const files = fs.readdirSync(dir).filter((f) => f.startsWith('5K_'));
  assert.ok(files.length >= 50, 'fixture count ' + files.length);
  const texts = files.map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]);
  const start = process.hrtime.bigint();
  let elements = 0;
  let rules = 0;
  for (const [f, text] of texts) {
    if (f.endsWith('.css')) {
      rules += css.parseCSS(text, { path: f }).rules.length;
    } else {
      const doc = parseHTML(text, { path: f });
      elements += doc.elements.length;
      for (const s of doc.styles) rules += css.parseCSS(s.text, { lineOffset: s.line - 1 }).rules.length;
      doc.textOf(doc.root);
    }
  }
  const ms = Number(process.hrtime.bigint() - start) / 1e6;
  assert.ok(elements > 500 && rules > 100, 'parsed ' + elements + ' elements and ' + rules + ' rules');
  assert.ok(ms < 1000, 'took ' + ms.toFixed(0) + ' ms');
});

test('fixtures: the generated pages parse to the same tree with CRLF and LF', () => {
  const lf = parseHTML(readFixture('5K_page02.html'));
  const crlf = parseHTML(readFixture('5K_page02.html').replace(/\n/g, '\r\n'));
  assert.equal(lf.isPage, true);
  assert.equal(crlf.isPage, true);
  assert.equal(lf.byTag('h1')[0].line, crlf.byTag('h1')[0].line);
  assert.equal(lf.elements.length, crlf.elements.length);
});

test('no U+2013 or U+2014 in the files owned by this package', () => {
  const files = ['3B_html.mjs', '3C_css.mjs', '3D_color.mjs'].map((f) => path.join(CHECK, f));
  files.push(path.join(HERE, '5C_parsers.test.mjs'));
  const dir = path.join(HERE, 'fixtures');
  for (const f of fs.readdirSync(dir).filter((x) => x.startsWith('5K_'))) files.push(path.join(dir, f));
  for (const f of files) assert.ok(!/[\u2013\u2014]/.test(fs.readFileSync(f, 'utf8')), 'dash in ' + f);
});

test('no network imports in the parsers', () => {
  for (const f of ['3B_html.mjs', '3C_css.mjs', '3D_color.mjs']) {
    const text = fs.readFileSync(path.join(CHECK, f), 'utf8');
    assert.ok(!/node:(http|https|net|dns|tls)|\bfetch\(/.test(text), f);
  }
});
