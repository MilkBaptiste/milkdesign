// 5G_rules-reader-job.test.mjs
// Purpose: firing and clean tests for the 9 reader rules and 10 job rules.
// Copyright 2026 Malik Baptiste. MIT License.

import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCtx, cleanCtx, runRule, expectFinding, expectNone } from './5A_helpers.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const product = JSON.parse(fs.readFileSync(path.join(HERE, '..', '0D_product.json'), 'utf8'));
const { rules } = await import(pathToFileURL(path.join(HERE, '..', 'scripts', product.checker, '3K_rules-reader-job.mjs')).href);
const registry = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'scripts', product.checker, '3O_rules.json'), 'utf8'));
const mine = registry.rules.filter((r) => r.module === '3K').map((r) => r.id).sort();

function design(over = {}) {
  const base = {
    [product.skill]: 1,
    project: { name: 'Cedar Row Bakery', slug: 'cedar-row', url: 'https://example.ca', stage: 'build', fixture: true },
    job: { primary: 'call', action: null, form: null },
    facts: [
      { id: 'name', value: 'Cedar Row Bakery', show: true },
      { id: 'phone', value: '+1 250 555 0142', show: true },
      { id: 'email', value: 'hello@example.ca', show: true },
      { id: 'hours', value: 'Tue to Sun, 7 am to 2 pm', show: true },
      { id: 'address', value: '12 Cedar Row', show: true },
    ],
    compliance: { casl: false },
  };
  const out = { ...base, ...over };
  for (const k of ['project', 'job', 'compliance']) if (over[k]) out[k] = { ...base[k], ...over[k] };
  return out;
}

function page(body, head = '') {
  return '<!doctype html>\n<html lang="en">\n<head>\n<title>Cedar Row Bakery</title>\n' + head + '</head>\n<body>\n' + body + '\n</body>\n</html>\n';
}

function run(id, files, opts = {}) {
  const ctx = makeCtx({ files, design: opts.design === undefined ? design() : opts.design, words: opts.words });
  try { return runRule(id, ctx); } finally { cleanCtx(ctx); }
}

const HOME_OK = page('<header><a href="tel:+12505550142">250 555 0142</a></header>\n<main><h1>Cedar Row Bakery</h1>\n<p>Open Tue to Sun, 7 am to 2 pm at 12 Cedar Row. Write to hello@example.ca.</p>\n<p>Call +1 250 555 0142.</p></main>');

test('the module exports exactly the 20 reader and job ids', () => {
  assert.equal(mine.length, 20);
  assert.deepEqual(rules.map((r) => r.id).sort(), mine);
  assert.equal(mine.filter((i) => i.startsWith('reader-')).length, 9);
  assert.equal(mine.filter((i) => i.startsWith('job-')).length, 11);
});

// ------------------------------------------------------------ reader-facts-missing

test('reader-facts-missing: blocks a missing name, downgrades other facts, skips without design', () => {
  const f = run('reader-facts-missing', { 'index.html': page('<main><h1>Hello</h1><p>Call +1 250 555 0142</p></main>') });
  const name = f.find((x) => /"name"/.test(x.message));
  assert.ok(name && !name.downgrade);
  const hours = f.find((x) => /"hours"/.test(x.message));
  assert.ok(hours && hours.downgrade === true);
  expectNone(run('reader-facts-missing', { 'index.html': HOME_OK }), 'reader-facts-missing');
  expectNone(run('reader-facts-missing', { 'index.html': page('<h1>x</h1>') }, { design: null }), 'reader-facts-missing');
});

test('reader-facts-missing: the primary contact blocks for a call job; hidden and show-false facts are ignored', () => {
  const noPhone = page('<main><h1>Cedar Row Bakery</h1><p>Tue to Sun, 7 am to 2 pm. 12 Cedar Row. hello@example.ca</p></main>');
  const f = run('reader-facts-missing', { 'index.html': noPhone });
  const phone = f.find((x) => /"phone"/.test(x.message));
  assert.ok(phone && !phone.downgrade);
  const hiddenOnly = page('<main><h1>Cedar Row Bakery</h1><p hidden>Call +1 250 555 0142</p></main>');
  assert.ok(run('reader-facts-missing', { 'index.html': hiddenOnly }).some((x) => /"phone"/.test(x.message)));
  const d = design({ facts: [{ id: 'name', value: 'Cedar Row Bakery' }, { id: 'address', value: 'secret', show: false }] });
  expectNone(run('reader-facts-missing', { 'index.html': page('<h1>Cedar Row Bakery</h1>') }, { design: d }), 'reader-facts-missing');
});

test('reader-facts-missing: contact job other than call accepts email when the phone is absent', () => {
  const d = design({ job: { primary: 'contact' } });
  const f = run('reader-facts-missing', { 'index.html': page('<h1>Cedar Row Bakery</h1><p>hello@example.ca. Tue to Sun, 7 am to 2 pm. 12 Cedar Row</p>') }, { design: d });
  const phone = f.find((x) => /"phone"/.test(x.message));
  assert.ok(phone && phone.downgrade === true);
});

// ------------------------------------------------------------ reader-nap-mismatch

test('phone normalization across five formats gives no mismatch', () => {
  const formats = ['+1 250 555 0142', '250-555-0142', '(250) 555-0142', '1.250.555.0142', '250 555 0142'];
  for (const p of formats) {
    const f = run('reader-nap-mismatch', { 'index.html': page('<p>Call ' + p + '</p><a href="tel:+12505550142">go</a>') });
    expectNone(f, 'reader-nap-mismatch');
  }
});

test('reader-nap-mismatch: visible text, tel link and email differ', () => {
  const body = '<p>Call 250 555 0199</p>\n<a href="tel:+12505550100">x</a>\n<a href="mailto:other@example.ca">m</a>';
  const f = run('reader-nap-mismatch', { 'index.html': page(body) });
  assert.equal(f.length, 3);
  expectFinding(f, 'reader-nap-mismatch', 7);
  expectFinding(f, 'reader-nap-mismatch', 8);
  expectFinding(f, 'reader-nap-mismatch', 9);
});

test('reader-nap-mismatch: JSON-LD telephone and llms.txt differ from page text and facts', () => {
  const ld = '<script type="application/ld+json">{"@type":"Bakery","telephone":"+1 250 555 0111"}</script>\n';
  const files = {
    'index.html': page('<p>Call +1 250 555 0142</p>', ld),
    'llms.txt': '# Cedar Row Bakery\n\n- Phone: 250 555 0122\n',
  };
  const f = run('reader-nap-mismatch', files);
  assert.ok(f.some((x) => /JSON-LD/.test(x.evidence)));
  assert.ok(f.every((x) => /This number is not in the facts list\. If it is real, add it as a fact with id phone-<name>\./.test(x.message)));
  const l = f.find((x) => /llms\.txt/.test(x.evidence));
  assert.ok(l && l.line === 3);
});

test('reader-nap-mismatch: matching JSON-LD and no phone fact are clean', () => {
  const ld = '<script type="application/ld+json">{"@type":"Bakery","telephone":"250-555-0142"}</script>\n';
  expectNone(run('reader-nap-mismatch', { 'index.html': page('<p>+1 250 555 0142</p>', ld) }), 'reader-nap-mismatch');
  const d = design({ facts: [{ id: 'name', value: 'Cedar Row Bakery' }] });
  expectNone(run('reader-nap-mismatch', { 'index.html': page('<p>250 555 0199</p>') }, { design: d }), 'reader-nap-mismatch');
});

// ------------------------------------------------------------ reader-noindex

test('reader-noindex: meta noindex blocks, staging downgrades', () => {
  const head = '<meta name="robots" content="noindex, follow">\n';
  const f = run('reader-noindex', { 'index.html': page('<p>x</p>', head) });
  const hit = expectFinding(f, 'reader-noindex', 5);
  assert.ok(!hit[0].downgrade);
  const staging = run('reader-noindex', { 'index.html': page('<p>x</p>', head) }, { design: design({ project: { stage: 'staging' } }) });
  assert.equal(expectFinding(staging, 'reader-noindex', 5)[0].downgrade, true);
});

test('reader-noindex: robots.txt Disallow slash for all agents', () => {
  const f = run('reader-noindex', { 'index.html': page('<p>x</p>'), 'robots.txt': '# note\nUser-agent: *\nDisallow: /\n' });
  const hit = expectFinding(f, 'reader-noindex', 3);
  assert.ok(/robots\.txt$/.test(hit[0].file));
  expectNone(run('reader-noindex', { 'index.html': page('<p>x</p>', '<meta name="robots" content="index,follow">\n'), 'robots.txt': 'User-agent: *\nDisallow: /admin/\n\nUser-agent: Bot\nDisallow: /\n' }), 'reader-noindex');
});

// ------------------------------------------------------------ reader-js-only

test('reader-js-only: a mount node with almost no words fires', () => {
  const f = run('reader-js-only', { 'index.html': page('<div id="root"></div>\n<noscript>Please enable scripts</noscript>') });
  expectFinding(f, 'reader-js-only', 7);
  expectNone(run('reader-js-only', { 'index.html': page('<div id="root">' + 'word '.repeat(60) + '</div>') }), 'reader-js-only');
  expectNone(run('reader-js-only', { 'index.html': page('<p>short page</p>') }), 'reader-js-only');
});

// ------------------------------------------------------------ reader-hero-text

test('reader-hero-text: image only hero fires, real h1 text is clean', () => {
  const bad = page('<header><a href="/">Home</a></header>\n<main><section><h1><img src="a.png" alt="Cedar Row"></h1></section></main>');
  expectFinding(run('reader-hero-text', { 'index.html': bad }), 'reader-hero-text', 8);
  const noH1 = page('<main><section><img src="a.png" alt=""></section></main>');
  expectFinding(run('reader-hero-text', { 'index.html': noH1 }), 'reader-hero-text');
  expectNone(run('reader-hero-text', { 'index.html': page('<main><section><h1>Fresh bread</h1><img src="a.png" alt=""></section></main>') }), 'reader-hero-text');
});

// ------------------------------------------------------------ reader-jsonld

test('reader-jsonld: parse error and values not on the page fire', () => {
  const broken = page('<p>x</p>', '<script type="application/ld+json">{"name": </script>\n');
  expectFinding(run('reader-jsonld', { 'index.html': broken }), 'reader-jsonld', 5);
  const ld = '<script type="application/ld+json">{"@type":"Bakery","name":"Other Name","telephone":"250 555 0999","address":{"streetAddress":"99 Elsewhere"}}</script>\n';
  const f = run('reader-jsonld', { 'index.html': page('<h1>Cedar Row Bakery</h1><p>250 555 0142 12 Cedar Row</p>', ld) });
  assert.equal(f.length, 3);
});

test('reader-jsonld: hours must show in visible text; matching data is clean', () => {
  const good = '<script type="application/ld+json">{"@type":"Bakery","name":"Cedar Row Bakery","telephone":"+1 250 555 0142","address":{"@type":"PostalAddress","streetAddress":"12 Cedar Row"},"openingHours":"Tu-Su 07:00-14:00"}</script>\n';
  const body = '<h1>Cedar Row Bakery</h1><p>250 555 0142. 12 Cedar Row. Tue to Sun, 7 am to 2 pm</p>';
  expectNone(run('reader-jsonld', { 'index.html': page(body, good) }), 'reader-jsonld');
  const wrongHours = good.replace('07:00-14:00', '09:00-17:00');
  expectFinding(run('reader-jsonld', { 'index.html': page(body, wrongHours) }), 'reader-jsonld');
  const spec = '<script type="application/ld+json">{"@graph":[{"@type":"Bakery","name":"Cedar Row Bakery","openingHoursSpecification":{"opens":"07:00","closes":"14:00"}}]}</script>\n';
  expectNone(run('reader-jsonld', { 'index.html': page(body, spec) }), 'reader-jsonld');
});

// ------------------------------------------------------------ reader-llms

test('reader-llms: missing file, broken links, wrong name, unlinked', () => {
  const home = page('<a href="/about/">About</a>');
  const f0 = run('reader-llms', { 'index.html': home });
  assert.ok(f0.some((x) => /No llms\.txt/.test(x.message)));
  const llms = '# Wrong Name\n\n- Phone: 250 555 0100\n\n## Pages\n\n- [Gone](https://example.ca/gone/): nope\n- [About](https://example.ca/about/): ok\n';
  const f = run('reader-llms', { 'index.html': home, 'about/index.html': page('<p>a</p>'), 'llms.txt': llms });
  assert.ok(f.some((x) => /does not exist/.test(x.message) && x.line === 7));
  assert.ok(f.some((x) => /name differs/.test(x.message)));
  assert.ok(!f.some((x) => /phone/.test(x.message)), 'a wrong llms phone is reported once, by reader-nap-mismatch');
  assert.ok(f.some((x) => /not linked/.test(x.message)));
});

test('reader-llms: a good linked file, or llms off, or no index.html, is clean', () => {
  const llms = '# Cedar Row Bakery\n\n- Phone: +1 250 555 0142\n\n## Pages\n\n- [Home](https://example.ca/)\n';
  const files = { 'index.html': page('<a href="/llms.txt">Site summary</a>'), 'llms.txt': llms };
  expectNone(run('reader-llms', files), 'reader-llms');
  expectNone(run('reader-llms', { 'index.html': page('<p>x</p>') }, { design: design({ twoReader: { llms: false } }) }), 'reader-llms');
  expectNone(run('reader-llms', { 'about.html': page('<p>x</p>') }), 'reader-llms');
});

// ------------------------------------------------------------ reader-meta

test('reader-meta: missing, repeated and double canonical', () => {
  const a = page('<p>a</p>', '<meta name="description" content="Same words">\n<link rel="canonical" href="/">\n<link rel="canonical" href="/x">\n');
  const b = page('<p>b</p>', '<meta name="description" content="Same words">\n');
  const c = page('<p>c</p>');
  const f = run('reader-meta', { 'index.html': a, 'b.html': b, 'c.html': c });
  assert.ok(f.some((x) => /canonical/.test(x.message) && x.line === 7));
  assert.ok(f.some((x) => /Same meta description/.test(x.message) && /index\.html$/.test(x.file)));
  assert.ok(f.some((x) => /No meta description/.test(x.message) && /c\.html$/.test(x.file)));
  const ok1 = page('<p>a</p>', '<meta name="description" content="One">\n<link rel="canonical" href="/">\n');
  const ok2 = page('<p>b</p>', '<meta name="description" content="Two">\n');
  expectNone(run('reader-meta', { 'index.html': ok1, 'b.html': ok2 }), 'reader-meta');
});

// ------------------------------------------------------------ reader-icons

function png(w, h) {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.writeUInt32BE(13, 8);
  b.write('IHDR', 12, 'ascii');
  b.writeUInt32BE(w, 16);
  b.writeUInt32BE(h, 20);
  return b;
}

test('reader-icons: missing icons and share image fire; a full set is clean', () => {
  const bare = run('reader-icons', { 'index.html': page('<p>x</p>') });
  assert.equal(bare.length, 3);
  const head = '<link rel="icon" href="/f.svg">\n<link rel="apple-touch-icon" href="/t.png">\n<meta property="og:image" content="/og.png">\n';
  expectNone(run('reader-icons', { 'index.html': page('<p>x</p>', head), 'og.png': png(1200, 630) }), 'reader-icons');
  const small = run('reader-icons', { 'index.html': page('<p>x</p>', head), 'og.png': png(600, 600) });
  expectFinding(small, 'reader-icons', 7);
  const missing = run('reader-icons', { 'index.html': page('<p>x</p>', head) });
  assert.ok(missing.some((x) => /missing/.test(x.message)));
  const ico = run('reader-icons', { 'index.html': page('<p>x</p>', '<link rel="apple-touch-icon" href="/t.png">\n<meta property="og:image" content="https://cdn.example/og.png">\n'), 'favicon.ico': 'x' });
  expectNone(ico, 'reader-icons');
});

// ------------------------------------------------------------ job-action-missing

test('job-action-missing: call job needs a tel link', () => {
  expectFinding(run('job-action-missing', { 'index.html': page('<main><h1>x</h1></main>') }), 'job-action-missing');
  expectNone(run('job-action-missing', { 'index.html': HOME_OK }), 'job-action-missing');
});

test('job-action-missing: quote, contact and book accept a matching form or an action link', () => {
  const d = design({ job: { primary: 'quote', form: '#quote', action: '/quote/' } });
  expectFinding(run('job-action-missing', { 'index.html': page('<form id="other"><input name="a"></form>') }, { design: d }), 'job-action-missing');
  expectNone(run('job-action-missing', { 'index.html': page('<form id="quote"><input name="a"></form>') }, { design: d }), 'job-action-missing');
  expectNone(run('job-action-missing', { 'index.html': page('<a href="/quote/">Get a quote</a>') }, { design: d }), 'job-action-missing');
});

test('job-action-missing: a design-less run is downgraded', () => {
  const f = run('job-action-missing', { 'index.html': page('<main><h1>x</h1></main>') }, { design: null });
  assert.equal(expectFinding(f, 'job-action-missing')[0].downgrade, true);
  expectNone(run('job-action-missing', { 'index.html': page('<a href="mailto:a@b.ca">m</a>') }, { design: null }), 'job-action-missing');
});

// ------------------------------------------------------------ job-fake-send

const FAKE_FORM = '<form action="#" id="lead">\n<input name="email" type="email">\n<button>Send</button>\n</form>';

test('job-fake-send: block only when no handler and no host attribute', () => {
  const f = run('job-fake-send', { 'index.html': page(FAKE_FORM) });
  const hit = expectFinding(f, 'job-fake-send', 7);
  assert.ok(!hit[0].downgrade);
  expectFinding(run('job-fake-send', { 'index.html': page('<form><input name="a"></form>') }), 'job-fake-send');
  expectFinding(run('job-fake-send', { 'index.html': page('<form action="javascript:void(0)"><input name="a"></form>') }), 'job-fake-send');
});

test('job-fake-send: a handler in a local script file gives no block', () => {
  const files = {
    'index.html': page(FAKE_FORM + '\n<script src="send.js"></script>'),
    'send.js': "document.getElementById('lead').addEventListener('submit', function(e){ e.preventDefault(); });",
  };
  const f = run('job-fake-send', files);
  assert.ok(f.length === 1 && f[0].downgrade === true);
  const inline = run('job-fake-send', { 'index.html': page(FAKE_FORM + '\n<script>document.querySelector("form").addEventListener("submit", go)</script>') });
  assert.ok(inline.every((x) => x.downgrade === true));
  const onsub = run('job-fake-send', { 'index.html': page('<form action="#" onsubmit="return send()"><input name="a"></form>') });
  assert.ok(onsub.every((x) => x.downgrade === true));
});

test('job-fake-send: a host form attribute, or a real action, gives no finding', () => {
  expectNone(run('job-fake-send', { 'index.html': page('<form action="#" data-netlify="true"><input name="a"></form>') }), 'job-fake-send');
  expectNone(run('job-fake-send', { 'index.html': page('<form action="/thanks/" method="post"><input name="a"></form>') }), 'job-fake-send');
  const words = { hostFormAttrs: ['data-mycustom'] };
  expectNone(run('job-fake-send', { 'index.html': page('<form action="#" data-mycustom><input name="a"></form>') }, { words }), 'job-fake-send');
});

// ------------------------------------------------------------ job-consent

const CASL = design({ compliance: { casl: true } });
const consentForm = (box) => '<form action="/s">\n<input type="email" name="email">\n<label>' + box + ' Send me our newsletter and offers</label>\n</form>';

test('job-consent: a pre-ticked marketing box blocks when casl is true and is a suggestion otherwise', () => {
  const html = page(consentForm('<input type="checkbox" name="n" checked>'));
  const f = run('job-consent', { 'index.html': html }, { design: CASL });
  const hit = expectFinding(f, 'job-consent', 9);
  assert.ok(!hit[0].downgrade);
  const off = run('job-consent', { 'index.html': html });
  assert.equal(expectFinding(off, 'job-consent')[0].downgrade, true);
  expectNone(run('job-consent', { 'index.html': page(consentForm('<input type="checkbox" name="n">')) }, { design: CASL }), 'job-consent');
});

test('job-consent: ticked boxes with other labels stay clean', () => {
  for (const label of ['Call me back', 'I agree to the terms', 'Yes']) {
    const html = page('<form action="/s">\n<input type="email" name="email">\n<p>Join our newsletter</p>\n<label><input type="checkbox" name="x" checked> ' + label + '</label>\n</form>');
    expectNone(run('job-consent', { 'index.html': html }, { design: CASL }), 'job-consent');
  }
});

// ------------------------------------------------------------ job-action-late

test('job-action-late: action below the first scene fires; in the header is clean', () => {
  const late = page('<header><a href="/">Home</a></header>\n<main><section><h1>Bread</h1><p>text</p></section>\n<section><a href="tel:+12505550142">Call</a></section></main>');
  expectFinding(run('job-action-late', { 'index.html': late }), 'job-action-late', 9);
  expectNone(run('job-action-late', { 'index.html': HOME_OK }), 'job-action-late');
  expectNone(run('job-action-late', { 'index.html': late }, { design: null }), 'job-action-late');
});

// ------------------------------------------------------------ job-tel-link

test('job-tel-link: bare phone fires, linked phone and head text do not', () => {
  const f = run('job-tel-link', { 'index.html': page('<p>Call us</p>\n<p>250 555 0142</p>') });
  expectFinding(f, 'job-tel-link', 8);
  expectNone(run('job-tel-link', { 'index.html': page('<a href="tel:+12505550142">250 555 0142</a>') }), 'job-tel-link');
  expectNone(run('job-tel-link', { 'index.html': page('<p>Open 7 am</p>', '<meta name="description" content="Call 250 555 0142">\n') }), 'job-tel-link');
});

// ------------------------------------------------------------ job-competing-actions

test('job-competing-actions: three primary actions to different places fire', () => {
  const body = '<main><section><h1>x</h1>\n<a class="btn btn-primary" href="/a">A</a>\n<a class="btn btn-primary" href="/b">B</a>\n<a class="cta" href="/c">C</a>\n</section></main>';
  const f = run('job-competing-actions', { 'index.html': page(body) });
  expectFinding(f, 'job-competing-actions', 10);
  const two = '<main><section><h1>x</h1>\n<a class="btn-primary" href="/a">A</a>\n<a class="btn-primary" href="/a">A2</a>\n<a class="btn-primary" href="/b">B</a>\n<a class="btn-secondary" href="/c">C</a>\n</section></main>';
  expectNone(run('job-competing-actions', { 'index.html': page(two) }), 'job-competing-actions');
});

// ------------------------------------------------------------ job-form-friction

test('job-form-friction: more than 5 required or 8 visible fields fire', () => {
  const req = Array.from({ length: 6 }, (_, i) => '<input name="r' + i + '" required>').join('\n');
  expectFinding(run('job-form-friction', { 'index.html': page('<form action="/s">\n' + req + '\n</form>') }), 'job-form-friction', 7);
  const many = Array.from({ length: 9 }, (_, i) => '<input name="f' + i + '">').join('\n');
  expectFinding(run('job-form-friction', { 'index.html': page('<form action="/s">\n' + many + '\n</form>') }), 'job-form-friction');
  const ok = Array.from({ length: 8 }, (_, i) => '<input name="f' + i + '"' + (i < 5 ? ' required' : '') + '>').join('\n') + '<input type="hidden" name="h"><input type="submit">';
  expectNone(run('job-form-friction', { 'index.html': page('<form action="/s">\n' + ok + '\n</form>') }), 'job-form-friction');
});

// ------------------------------------------------------------ job-privacy

test('job-privacy: personal fields need a privacy link in the form or footer', () => {
  const form = '<form action="/s">\n<input name="email" type="email">\n</form>';
  expectFinding(run('job-privacy', { 'index.html': page(form) }), 'job-privacy', 7);
  expectNone(run('job-privacy', { 'index.html': page(form + '<footer><a href="/privacy/">Privacy</a></footer>') }), 'job-privacy');
  expectNone(run('job-privacy', { 'index.html': page('<form action="/s"><input name="email" type="email"><a href="/policy">Privacy notice</a></form>') }), 'job-privacy');
  expectNone(run('job-privacy', { 'index.html': page('<form action="/s"><input name="q"></form>') }), 'job-privacy');
});

test('job-privacy: uses compliance.privacyUrl when set', () => {
  const form = '<form action="/s">\n<input name="email" type="email">\n</form><footer><a href="/legal/data">Your data</a></footer>';
  const d = design({ compliance: { privacyUrl: '/legal/data' } });
  expectNone(run('job-privacy', { 'index.html': page(form) }, { design: d }), 'job-privacy');
  expectFinding(run('job-privacy', { 'index.html': page(form) }), 'job-privacy');
});

// ------------------------------------------------------------ job-proof-near

test('job-proof-near: data-proof in the first two scenes', () => {
  const none = page('<main><section><h1>x</h1></section>\n<section><p>y</p></section>\n<section data-proof="r1"><p>late</p></section></main>');
  expectFinding(run('job-proof-near', { 'index.html': none }), 'job-proof-near');
  const near = page('<main><section><h1>x</h1></section>\n<section><blockquote data-proof="r1">Great</blockquote></section></main>');
  expectNone(run('job-proof-near', { 'index.html': near }), 'job-proof-near');
  expectNone(run('job-proof-near', { 'index.html': none }, { design: design({ job: { primary: 'visit' } }) }), 'job-proof-near');
});

// ------------------------------------------------------------ job-map-link

test('job-map-link: a visit job with a public address needs a directions link', () => {
  const d = design({ job: { primary: 'visit', action: '#find-us' } });
  expectFinding(run('job-map-link', { 'index.html': page('<p>12 Cedar Row</p>') }, { design: d }), 'job-map-link');
  expectNone(run('job-map-link', { 'index.html': page('<a href="https://www.google.com/maps/dir/?api=1&destination=12+Cedar+Row">Directions</a>') }, { design: d }), 'job-map-link');
  expectNone(run('job-map-link', { 'index.html': page('<a href="geo:50.1,-119.4">Map</a>') }, { design: d }), 'job-map-link');
  const hidden = design({ job: { primary: 'visit' }, facts: [{ id: 'address', value: '12 Cedar Row', show: false }] });
  expectNone(run('job-map-link', { 'index.html': page('<p>x</p>') }, { design: hidden }), 'job-map-link');
  expectNone(run('job-map-link', { 'index.html': page('<p>x</p>') }), 'job-map-link');
});
