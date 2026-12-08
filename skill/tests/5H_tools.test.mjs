// 5H_tools.test.mjs
// Purpose: tests for the extract tool (4C), the reader files tool (4D) and the browser measure snippet (4E).
// Copyright 2026 Malik Baptiste. MIT License.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCRIPTS = path.join(HERE, '..', 'scripts');
const FIX = path.join(HERE, 'fixtures');
const EXTRACT = path.join(SCRIPTS, '4C_extract.mjs');
const READER = path.join(SCRIPTS, '4D_reader-files.mjs');
const product = JSON.parse(fs.readFileSync(path.join(HERE, '..', '0D_product.json'), 'utf8'));
const MEASURE = path.join(SCRIPTS, '4E_measure.js');

function node(script, args, opts = {}) {
  const r = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', ...opts });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'mdtools-'));
}

// ------------------------------------------------------------ 4C extract

test('4C tokens: merges near-duplicate colors, finds families, base 8 and radii', () => {
  const r = node(EXTRACT, ['tokens', path.join(FIX, '5P_tokens-site')]);
  assert.equal(r.code, 0, r.err);
  const t = JSON.parse(r.out);
  const greens = t.colors.filter((c) => c.oklch.h > 120 && c.oklch.h < 200 && c.oklch.l < 0.4);
  assert.equal(greens.length, 1, 'three near-identical greens merge into one');
  assert.ok(greens[0].count >= 4 && greens[0].merged >= 1);
  const oranges = t.colors.filter((c) => c.hex.startsWith('#c2410'));
  assert.equal(oranges.length, 1);
  assert.ok(t.colors.length <= 16);
  assert.ok(t.colors.every((c) => /^#[0-9a-f]{6}$/.test(c.hex) && typeof c.oklch.l === 'number'));
  assert.deepEqual(t.families.map((f) => f.family).sort(), ['Alegreya', 'Alegreya Sans']);
  assert.equal(t.spacing.base, 8);
  assert.ok(t.spacing.values.some((v) => v.px === 24));
  assert.ok(t.radii.some((x) => x.radius === '6px' && x.count === 2));
  assert.ok(t.sizes.some((x) => x.size === '1rem' && x.px === 16 && x.count === 2));
  assert.ok(t.shadows.length === 1);
});

test('4C: usage errors exit 64', () => {
  assert.equal(node(EXTRACT, ['tokens']).code, 64);
  assert.equal(node(EXTRACT, ['bogus']).code, 64);
  assert.equal(node(EXTRACT, ['tokens', path.join(FIX, 'no-such-folder')]).code, 64);
});

test('4C ledger writes a ledger with pages, links, anchors, forms, analytics', () => {
  const dir = tmp();
  const out = path.join(dir, 'ledger.json');
  const r = node(EXTRACT, ['ledger', path.join(FIX, '5P_old-site'), '--out', out]);
  assert.equal(r.code, 0, r.err);
  const ledger = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.deepEqual(ledger.pages.map((p) => p.url), ['/', '/about.html', '/contact.html', '/gallery.html', '/services.html']);
  const home = ledger.pages[0];
  assert.ok(home.anchors.includes('hours'));
  assert.deepEqual(home.tel, ['tel:12505550142']);
  assert.deepEqual(home.mailto, ['mailto:hello@example.ca']);
  assert.ok(home.analytics.includes('G-ABC12345'));
  assert.ok(home.links.some((l) => l.href === 'https://instagram.com/cedarrow'));
  const contact = ledger.pages.find((p) => p.url === '/contact.html');
  assert.deepEqual(contact.forms[0].fields.sort(), ['email', 'message', 'name']);
  assert.equal(contact.forms[0].action, '/send');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('4C compare detects a removed link, field, anchor, analytics id and an old URL with no redirect', () => {
  const dir = tmp();
  const ledger = path.join(dir, 'ledger.json');
  assert.equal(node(EXTRACT, ['ledger', path.join(FIX, '5P_old-site'), '--out', ledger]).code, 0);
  const r = node(EXTRACT, ['compare', ledger, path.join(FIX, '5P_new-broken'), '--format', 'json']);
  assert.equal(r.code, 1);
  const res = JSON.parse(r.out);
  const has = (kind, detail) => res.missing.some((m) => m.kind === kind && (detail === undefined || m.detail.includes(detail)));
  assert.ok(has('link', 'instagram.com'), 'removed link');
  assert.ok(has('form-field', 'message'), 'removed field');
  assert.ok(has('anchor', 'hours'), 'removed anchor');
  assert.ok(has('analytics', 'G-ABC12345'), 'removed analytics id');
  assert.ok(res.missing.some((m) => m.kind === 'page' && m.page === '/gallery.html'), 'old URL, no redirect');
  assert.ok(res.missing.some((m) => m.kind === 'page' && m.page === '/services.html'));
  const text = node(EXTRACT, ['compare', ledger, path.join(FIX, '5P_new-broken')]);
  assert.match(text.out, /^MISSING from the new site/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('4C compare passes when everything is kept and old URLs have redirects', () => {
  const dir = tmp();
  const ledger = path.join(dir, 'ledger.json');
  node(EXTRACT, ['ledger', path.join(FIX, '5P_old-site'), '--out', ledger]);
  const noRedirects = node(EXTRACT, ['compare', ledger, path.join(FIX, '5P_new-good')]);
  assert.equal(noRedirects.code, 1, 'renamed pages need redirects');
  assert.match(noRedirects.out, /services\.html/);
  const ok = node(EXTRACT, ['compare', ledger, path.join(FIX, '5P_new-good'), '--design', path.join(FIX, '5P_design-redirects.json')]);
  assert.equal(ok.code, 0, ok.out + ok.err);
  assert.match(ok.out, /^OK/);
  fs.rmSync(dir, { recursive: true, force: true });
});

// ------------------------------------------------------------ 4D reader files

const DESIGN = path.join(FIX, '5P_design-full.json');

test('4D llms follows the 2F shape, stays small, and never prints show-false facts', () => {
  const r = node(READER, ['llms', '--design', DESIGN, '--site', path.join(FIX, '5P_new-good'), '--date', '2026-11-29']);
  assert.equal(r.code, 0, r.err);
  assert.ok(Buffer.byteLength(r.out) <= 2048);
  assert.ok(!r.out.includes('SECRET'));
  const heads = r.out.split('\n').filter((l) => /^#{1,2} /.test(l));
  assert.deepEqual(heads, ['# Cedar Row Bakery', '## Pages', '## Contact', '## Notes for assistants']);
  assert.match(r.out, /^> Sourdough and morning pastries/m);
  assert.match(r.out, /^- Phone: \+1 250 555 0142$/m);
  assert.match(r.out, /^- Hours: Tue to Sun, 7 am to 2 pm$/m);
  assert.match(r.out, /^- Licence: Food premises 12345$/m);
  assert.match(r.out, /^- \[Home\]\(https:\/\/example\.ca\/\)/m);
  assert.match(r.out, /^- \[Services\]\(https:\/\/example\.ca\/what-we-do\/\)/m);
  assert.match(r.out, /^- Call \+1 250 555 0142 or write to hello@example\.ca\.$/m);
  assert.match(r.out, /^- Updated: 2026-11-29$/m);
  const tpl = fs.readFileSync(path.join(HERE, '..', 'templates', '2F_llms.template.txt'), 'utf8');
  const tplHeads = tpl.split('\n').filter((l) => /^## /.test(l));
  assert.deepEqual(heads.slice(1), tplHeads);
});

test('4D jsonld parses, mirrors the facts and hides show-false values', () => {
  const r = node(READER, ['jsonld', '--design', DESIGN]);
  assert.equal(r.code, 0, r.err);
  const ld = JSON.parse(r.out);
  assert.equal(ld['@context'], 'https://schema.org');
  assert.equal(ld['@type'], 'Bakery');
  assert.equal(ld.name, 'Cedar Row Bakery');
  assert.equal(ld.telephone, '+1 250 555 0142');
  assert.equal(ld.openingHours, 'Tu-Su 07:00-14:00');
  assert.ok(!('address' in ld));
  assert.ok(!r.out.includes('SECRET'));
  const wrapped = node(READER, ['jsonld', '--design', DESIGN, '--script']);
  assert.match(wrapped.out, /^<script type="application\/ld\+json">/);
  const inner = wrapped.out.replace(/^<script[^>]*>\n/, '').replace(/\n<\/script>\n$/, '');
  assert.doesNotThrow(() => JSON.parse(inner));
});

test('4D facts block is a definition list with a tel link and the summary link', () => {
  const r = node(READER, ['facts', '--design', DESIGN]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /<dl>/);
  assert.match(r.out, /<a href="tel:\+12505550142">\+1 250 555 0142<\/a>/);
  assert.match(r.out, /<a href="mailto:hello@example\.ca">/);
  assert.match(r.out, /<a href="\/llms\.txt">Site summary<\/a>/);
  assert.ok(!r.out.includes('SECRET'));
});

test('4D writes only with --write, --out or --into', () => {
  const dir = tmp();
  const out = path.join(dir, 'llms.txt');
  const dry = node(READER, ['llms', '--design', DESIGN]);
  assert.equal(dry.code, 0);
  assert.ok(!fs.existsSync(out), 'no --write, no file');
  const wet = node(READER, ['llms', '--design', DESIGN, '--out', out]);
  assert.equal(wet.code, 0, wet.err);
  assert.ok(fs.existsSync(out), '--out implies --write');
  assert.ok(!fs.readFileSync(out, 'utf8').includes('SECRET'));
  fs.rmSync(dir, { recursive: true, force: true });
});

test('4D: usage errors exit 64, bad design data exits 3', () => {
  assert.equal(node(READER, []).code, 64);
  assert.equal(node(READER, ['llms']).code, 64);
  assert.equal(node(READER, ['bogus', '--design', DESIGN]).code, 64);
  const dir = tmp();
  const bad = path.join(dir, 'bad.json');
  fs.writeFileSync(bad, JSON.stringify({ [product.skill]: 1, lane: 'sideways' }));
  assert.equal(node(READER, ['llms', '--design', bad]).code, 3);
  fs.rmSync(dir, { recursive: true, force: true });
});

// ------------------------------------------------------------ 4E measure

function fakeEl(tag, { id = '', cls = '', rect, style = {}, text = '', attrs = {}, parent = null } = {}) {
  const el = {
    nodeType: 1,
    tagName: tag.toUpperCase(),
    id,
    className: cls,
    parentElement: parent,
    childNodes: text ? [{ nodeType: 3, textContent: text }] : [],
    getAttribute: (n) => (n in attrs ? attrs[n] : null),
    getBoundingClientRect: () => rect || { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 },
    cs: style,
  };
  return el;
}

function rectAt(top, w, h, left = 0) {
  return { top, bottom: top + h, left, right: left + w, width: w, height: h };
}

function runMeasure(elements, { width = 390, height = 800, scrollWidth = 390 } = {}) {
  const defaults = { display: 'block', visibility: 'visible', backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none', color: 'rgb(0, 0, 0)', fontSize: '16px', fontWeight: '400' };
  const window = { innerWidth: width, innerHeight: height, getComputedStyle: (el) => ({ ...defaults, ...(el.cs || {}) }) };
  const document = {
    documentElement: { scrollWidth },
    querySelectorAll: (sel) => {
      assert.equal(sel, '*', 'the snippet only asks for all elements');
      return elements;
    },
  };
  const src = fs.readFileSync(MEASURE, 'utf8');
  return JSON.parse(JSON.stringify(vm.runInNewContext(src, { window, document })));
}

test('4E returns the documented shape and passes a clean page', () => {
  const html = fakeEl('html');
  const body = fakeEl('body', { parent: html, style: { backgroundColor: 'rgb(255, 255, 255)' } });
  const h1 = fakeEl('h1', { parent: body, rect: rectAt(80, 300, 50), text: 'Fresh bread', style: { fontSize: '32px' } });
  const call = fakeEl('a', { parent: body, rect: rectAt(200, 200, 48), text: 'Call now', attrs: { href: 'tel:+12505550142' }, style: { display: 'inline-block' } });
  const res = runMeasure([html, body, h1, call]);
  assert.deepEqual(Object.keys(res).sort(), ['height', 'heroAboveFold', 'lowContrast', 'overflowX', 'smallTargets', 'width']);
  assert.equal(res.width, 390);
  assert.equal(res.height, 800);
  assert.equal(res.overflowX, false);
  assert.deepEqual(res.heroAboveFold, { h1: true, action: true });
  assert.deepEqual(res.smallTargets, []);
  assert.deepEqual(res.lowContrast, []);
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(res)));
});

test('4E reports overflow, a hero below the fold, small targets and low contrast', () => {
  const html = fakeEl('html');
  const body = fakeEl('body', { parent: html, style: { backgroundColor: 'rgb(255, 255, 255)' } });
  const h1 = fakeEl('h1', { parent: body, rect: rectAt(900, 300, 50), text: 'Late heading' });
  const tiny = fakeEl('a', { id: 'x', parent: body, rect: rectAt(10, 20, 20), text: '', attrs: { href: '/y' }, style: { display: 'inline-block' } });
  const grey = fakeEl('p', { cls: 'note muted', parent: body, rect: rectAt(60, 300, 20), text: 'Hard to read', style: { color: 'rgb(170, 170, 170)' } });
  const bigGrey = fakeEl('p', { cls: 'big', parent: body, rect: rectAt(90, 300, 40), text: 'Large text', style: { color: 'rgb(140, 140, 140)', fontSize: '32px' } });
  const onGradient = fakeEl('p', { cls: 'hero', parent: body, rect: rectAt(140, 300, 20), text: 'On a gradient', style: { backgroundImage: 'linear-gradient(red, blue)' } });
  const inline = fakeEl('a', { parent: body, rect: rectAt(170, 12, 12), text: 'link', attrs: { href: '/x' }, style: { display: 'inline' } });
  const res = runMeasure([html, body, h1, tiny, grey, bigGrey, onGradient, inline], { width: 320, scrollWidth: 400 });
  assert.equal(res.overflowX, true);
  assert.deepEqual(res.heroAboveFold, { h1: false, action: false });
  assert.deepEqual(res.smallTargets, [{ selector: 'a#x', w: 20, h: 20 }]);
  const bySel = Object.fromEntries(res.lowContrast.map((x) => [x.selector, x]));
  assert.ok(bySel['p.note.muted'] && bySel['p.note.muted'].ratio < 4.5 && bySel['p.note.muted'].size === 16);
  assert.ok(bySel['p.hero'] && bySel['p.hero'].ratio === 'unknown');
  assert.equal(bySel['p.big'], undefined, 'large text passes at 3 to 1');
  assert.equal(res.lowContrast.length, 2);
});

test('4E composites a translucent background and uses the nearest solid layer', () => {
  const html = fakeEl('html');
  const body = fakeEl('body', { parent: html, style: { backgroundColor: 'rgb(0, 0, 0)' } });
  const card = fakeEl('div', { parent: body, rect: rectAt(0, 300, 100), style: { backgroundColor: 'rgb(255, 255, 255)' } });
  const ok = fakeEl('p', { cls: 'ok', parent: card, rect: rectAt(10, 100, 20), text: 'Dark on white card', style: { color: 'rgb(20, 20, 20)' } });
  const bad = fakeEl('p', { cls: 'bad', parent: body, rect: rectAt(200, 100, 20), text: 'Dark on black', style: { color: 'rgb(20, 20, 20)' } });
  const res = runMeasure([html, body, card, ok, bad]);
  assert.deepEqual(res.lowContrast.map((x) => x.selector), ['p.bad']);
});
