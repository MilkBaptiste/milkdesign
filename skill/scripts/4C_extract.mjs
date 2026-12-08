// 4C_extract.mjs
// Purpose: read an existing site: design tokens, a redesign ledger, and a before/after comparison.
// Copyright 2026 Malik Baptiste. MIT License.
//
// Usage:
//   node 4C_extract.mjs tokens <siteDir>
//   node 4C_extract.mjs ledger <siteDir> [--out <file>]
//   node 4C_extract.mjs compare <ledger.json> <newSiteDir> [--design <file>] [--format text|json]
// Exit codes: 0 fine, 1 something is missing (compare), 64 usage error, 70 runtime error.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PRODUCT = JSON.parse(fs.readFileSync(path.join(HERE, '..', '0D_product.json'), 'utf8'));
const CHECK = path.join(HERE, PRODUCT.checker);
const { buildContext, loadProduct } = await import(pathToFileURL(path.join(CHECK, '3E_context.mjs')).href);
const { allDecls, parseInlineStyle, parseLength } = await import(pathToFileURL(path.join(CHECK, '3C_css.mjs')).href);
const { extractColors, toOklch, toHex, deltaE2000 } = await import(pathToFileURL(path.join(CHECK, '3D_color.mjs')).href);

class UsageError extends Error {}

const posix = (p) => String(p).split(path.sep).join('/');

function scan(dir, options = {}) {
  const abs = path.resolve(dir);
  let stat;
  try { stat = fs.statSync(abs); } catch { throw new UsageError('folder not found: ' + dir); }
  if (!stat.isDirectory()) throw new UsageError('not a folder: ' + dir);
  return buildContext({ paths: [abs], options: { ownerFile: 'none', noDesign: !options.design, ...options } });
}

// ---------------------------------------------------------------- tokens

const round = (n, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

function countInto(map, key, by = 1) {
  map.set(key, (map.get(key) || 0) + by);
}

function sortedEntries(map, limit) {
  const list = [...map.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
  return limit ? list.slice(0, limit) : list;
}

function gatherDecls(ctx) {
  const decls = allDecls(ctx.sheets).map((d) => ({ prop: d.prop, value: d.value }));
  for (const doc of ctx.docs) {
    for (const s of doc.inlineStyles || []) {
      for (const d of parseInlineStyle(s.text, s.line)) decls.push({ prop: d.prop, value: d.value });
    }
  }
  return decls;
}

function mergeColors(decls) {
  const clusters = [];
  const exact = new Map();
  for (const d of decls) {
    if (/^--/.test(d.prop) === false && !/(color|background|border|outline|fill|stroke|shadow|gradient)/i.test(d.prop)) continue;
    // Font names such as "Crimson Pro" hold colour words; face lists are not colours.
    if (/font/i.test(d.prop) || /\b(sans-serif|serif|monospace|system-ui|ui-sans-serif)\b/i.test(d.value)) continue;
    for (const { color } of extractColors(String(d.value).replace(/"[^"]*"|'[^']*'/g, ' '))) {
      if (color.alpha === 0) continue;
      const hex = toHex({ ...color, alpha: 1 });
      countInto(exact, hex);
    }
  }
  const items = [...exact.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  for (const [hex, count] of items) {
    const parsed = extractColors(hex)[0].color;
    const home = clusters.find((c) => deltaE2000(c.color, parsed) < 2);
    if (home) {
      home.count += count;
      home.merged += 1;
    } else {
      clusters.push({ hex, color: parsed, count, merged: 0 });
    }
  }
  return clusters
    .sort((a, b) => b.count - a.count || a.hex.localeCompare(b.hex))
    .slice(0, 16)
    .map((c) => {
      const o = toOklch(c.color);
      return { hex: c.hex, oklch: { l: round(o.l), c: round(o.c), h: round(o.h, 1) }, count: c.count, merged: c.merged };
    });
}

function firstFamily(value) {
  const first = String(value).split(',')[0].trim().replace(/^['"]|['"]$/g, '');
  return first;
}

function pxOf(value) {
  const v = String(value).trim();
  if (!/^-?[\d.]+(px|rem|em)$/i.test(v)) return null;
  const n = parseLength(v, { fontSize: 16, rootFontSize: 16 });
  return typeof n === 'number' && Number.isFinite(n) ? round(n, 2) : null;
}

function inferBase(values) {
  const px = [...new Set(values.filter((v) => v > 0))];
  if (px.length < 3) return null;
  for (const base of [8, 4]) {
    const fit = px.filter((v) => Math.abs(v / base - Math.round(v / base)) < 0.001).length;
    if (fit / px.length >= 0.6) return base;
  }
  return null;
}

export function extractTokens(dir) {
  const ctx = scan(dir);
  const decls = gatherDecls(ctx);
  const families = new Map();
  const sizes = new Map();
  const spacing = new Map();
  const radii = new Map();
  const shadows = new Map();
  for (const d of decls) {
    const prop = d.prop.toLowerCase();
    const value = String(d.value).trim();
    if (prop === 'font-family') countInto(families, firstFamily(value));
    else if (prop === 'font-size') countInto(sizes, value);
    else if (/^(margin|padding)(-|$)/.test(prop) || /^(gap|row-gap|column-gap)$/.test(prop)) {
      for (const part of value.split(/\s+/)) {
        const px = pxOf(part);
        if (px !== null && px > 0) countInto(spacing, px);
      }
    } else if (/^border(-[a-z]+)*-radius$/.test(prop)) countInto(radii, value);
    else if (prop === 'box-shadow' && value !== 'none') countInto(shadows, value);
  }
  const spacingList = sortedEntries(spacing).map(([px, count]) => ({ px, count })).sort((a, b) => a.px - b.px);
  return {
    colors: mergeColors(decls),
    families: sortedEntries(families, 12).map(([family, count]) => ({ family, count })),
    sizes: sortedEntries(sizes, 20).map(([size, count]) => ({ size, px: pxOf(size), count })),
    spacing: { base: inferBase(spacingList.map((s) => s.px)), values: spacingList },
    radii: sortedEntries(radii, 10).map(([radius, count]) => ({ radius, count })),
    shadows: sortedEntries(shadows, 8).map(([shadow, count]) => ({ shadow, count })),
  };
}

// ---------------------------------------------------------------- ledger

// Page URL key: /about.html, /about/index.html and /about/ all become /about.
export function urlKey(u) {
  let s = String(u || '').split('#')[0].split('?')[0];
  s = s.replace(/\/index\.html?$/i, '/').replace(/\.html?$/i, '');
  if (s.length > 1) s = s.replace(/\/+$/, '');
  return s || '/';
}

function pageUrl(root, file) {
  const rel = '/' + posix(path.relative(root, file));
  return rel.replace(/\/index\.html?$/i, '/');
}

const ANALYTICS_PATTERNS = [
  /\bG-[A-Z0-9]{6,}\b/g,
  /\bUA-\d{4,}-\d+\b/g,
  /\bGTM-[A-Z0-9]{4,}\b/g,
  /\bAW-\d{6,}\b/g,
  /fbq\(\s*['"]init['"]\s*,\s*['"]?(\d{8,})['"]?/g,
  /data-domain=["']([^"']+)["']/g,
];

function analyticsIds(text) {
  const out = new Set();
  for (const re of ANALYTICS_PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) out.add(m[1] ? re.source.startsWith('fbq') ? 'fbq:' + m[1] : 'plausible:' + m[1] : m[0]);
  }
  return [...out];
}

function normalizeHref(ctx, pageFile, href, url) {
  const raw = String(href || '').trim();
  if (!raw) return null;
  if (/^tel:/i.test(raw)) return 'tel:' + raw.replace(/^tel:/i, '').replace(/\D/g, '');
  if (/^mailto:/i.test(raw)) return 'mailto:' + raw.replace(/^mailto:/i, '').split('?')[0].toLowerCase();
  if (/^(https?:)?\/\//i.test(raw)) return raw.replace(/\/$/, '');
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return raw;
  const hash = raw.includes('#') ? '#' + raw.split('#')[1] : '';
  const base = raw.split('#')[0].split('?')[0];
  if (!base) return (urlKey(url) === '/' ? '' : urlKey(url)) + (hash || '') || '/';
  const abs = base.startsWith('/') ? path.join(ctx.root, base) : path.resolve(path.dirname(pageFile), base);
  const rel = '/' + posix(path.relative(ctx.root, abs));
  return urlKey(rel) + hash;
}

export function buildLedger(dir) {
  const ctx = scan(dir);
  const pages = [];
  for (const doc of ctx.docs) {
    if (!doc.root) continue;
    const url = pageUrl(ctx.root, doc.path);
    const els = doc.elements || [];
    const desc = (doc.meta || []).find((m) => String(m.name || '').toLowerCase() === 'description');
    const canon = (doc.links || []).find((l) => /(^|\s)canonical(\s|$)/i.test(l.rel || ''));
    const links = [];
    for (const e of els) {
      if (e.tag !== 'a' || (e.attrs || {}).href === undefined) continue;
      const norm = normalizeHref(ctx, doc.path, e.attrs.href, url);
      if (norm) links.push({ href: String(e.attrs.href).trim(), norm });
    }
    const anchors = new Set();
    for (const e of els) {
      const a = e.attrs || {};
      if (a.id) anchors.add(a.id);
      if (e.tag === 'a' && a.name) anchors.add(a.name);
    }
    const forms = (doc.forms || []).map((f) => {
      const fields = [];
      for (const e of els) {
        if (!['input', 'textarea', 'select'].includes(e.tag)) continue;
        let p = e.parent;
        while (p && p !== f) p = p.parent;
        if (p !== f) continue;
        const name = (e.attrs || {}).name;
        if (name) fields.push(name);
      }
      return { action: String((f.attrs || {}).action ?? ''), method: String((f.attrs || {}).method || 'get').toLowerCase(), fields: [...new Set(fields)] };
    });
    const scripts = (doc.scripts || []).filter((s) => s.src).map((s) => String(s.src).trim());
    const scriptText = (doc.scripts || []).map((s) => s.text || '').join('\n') + '\n' + scripts.join('\n') + '\n' + els.map((e) => ((e.attrs || {})['data-domain'] ? 'data-domain="' + e.attrs['data-domain'] + '"' : '')).join('\n');
    pages.push({
      url,
      file: posix(path.relative(ctx.root, doc.path)),
      title: doc.title || '',
      description: desc ? String(desc.content || '').trim() : '',
      canonical: canon ? String(canon.href || '') : '',
      links,
      anchors: [...anchors],
      forms,
      tel: [...new Set(links.filter((l) => l.norm.startsWith('tel:')).map((l) => l.norm))],
      mailto: [...new Set(links.filter((l) => l.norm.startsWith('mailto:')).map((l) => l.norm))],
      scripts,
      analytics: analyticsIds(scriptText),
    });
  }
  pages.sort((a, b) => a.url.localeCompare(b.url));
  return { ledger: 1, root: path.basename(ctx.root), pages };
}

// ---------------------------------------------------------------- compare

function redirectMap(design) {
  const map = new Map();
  for (const r of (design && design.redirects) || []) map.set(urlKey(r.from), urlKey(r.to));
  return map;
}

export function compareLedgers(oldLedger, newLedger, design) {
  const redirects = redirectMap(design);
  const missing = [];
  const newByKey = new Map(newLedger.pages.map((p) => [urlKey(p.url), p]));
  const newAnalytics = new Set(newLedger.pages.flatMap((p) => p.analytics));
  const newScripts = new Set(newLedger.pages.flatMap((p) => p.scripts.map((s) => s.replace(/\/$/, ''))));
  const mapKey = (k) => redirects.get(k) || k;
  const newLinkKeys = (page) => new Set(page.links.map((l) => (l.norm.startsWith('/') ? mapKey(urlKey(l.norm.split('#')[0])) + (l.norm.includes('#') ? '#' + l.norm.split('#')[1] : '') : l.norm)));

  for (const old of oldLedger.pages) {
    const key = urlKey(old.url);
    let page = newByKey.get(key);
    if (!page) {
      const target = redirects.get(key);
      if (target) page = newByKey.get(target);
      if (!target) {
        missing.push({ kind: 'page', page: old.url, detail: 'old page URL has no page and no redirect' });
        continue;
      }
      if (!page) {
        missing.push({ kind: 'redirect-target', page: old.url, detail: 'redirects to ' + target + ' but that page does not exist' });
        continue;
      }
    }
    const linkKeys = newLinkKeys(page);
    const seen = new Set();
    for (const l of old.links) {
      const isLocal = l.norm.startsWith('/');
      const norm = isLocal ? mapKey(urlKey(l.norm.split('#')[0])) + (l.norm.includes('#') ? '#' + l.norm.split('#')[1] : '') : l.norm;
      if (seen.has(norm)) continue;
      seen.add(norm);
      if (linkKeys.has(norm)) continue;
      missing.push({ kind: l.norm.startsWith('tel:') ? 'tel' : l.norm.startsWith('mailto:') ? 'mailto' : 'link', page: old.url, detail: l.href });
    }
    const newAnchors = new Set(page.anchors);
    for (const a of old.anchors) {
      if (!newAnchors.has(a)) missing.push({ kind: 'anchor', page: old.url, detail: '#' + a });
    }
    const newFields = new Set(page.forms.flatMap((f) => f.fields));
    const newActions = new Set(page.forms.map((f) => f.action));
    for (const f of old.forms) {
      if (f.action && !newActions.has(f.action)) missing.push({ kind: 'form-action', page: old.url, detail: f.action });
      for (const field of f.fields) {
        if (!newFields.has(field)) missing.push({ kind: 'form-field', page: old.url, detail: field });
      }
    }
    if (old.title && !page.title) missing.push({ kind: 'title', page: old.url, detail: 'title is empty now' });
    if (old.description && !page.description) missing.push({ kind: 'description', page: old.url, detail: 'meta description is empty now' });
  }
  for (const id of new Set(oldLedger.pages.flatMap((p) => p.analytics))) {
    if (!newAnalytics.has(id)) missing.push({ kind: 'analytics', page: '(site)', detail: id });
  }
  for (const s of new Set(oldLedger.pages.flatMap((p) => p.scripts))) {
    if (!/^(https?:)?\/\//i.test(s)) continue;
    if (!newScripts.has(s.replace(/\/$/, ''))) missing.push({ kind: 'script', page: '(site)', detail: s });
  }
  return missing;
}

// ---------------------------------------------------------------- CLI

function parseArgs(argv) {
  const pos = [];
  const opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opt.help = true;
    else if (['--out', '--design', '--format'].includes(a)) {
      if (i + 1 >= argv.length) throw new UsageError(a + ' needs a value');
      opt[a.slice(2)] = argv[++i];
    } else if (a.startsWith('--')) throw new UsageError('unknown option: ' + a);
    else pos.push(a);
  }
  return { pos, opt };
}

const HELP = [
  'Usage:',
  '  4C_extract.mjs tokens <siteDir>',
  '  4C_extract.mjs ledger <siteDir> [--out <file>]',
  '  4C_extract.mjs compare <ledger.json> <newSiteDir> [--design <file>] [--format text|json]',
].join('\n');

function main(argv) {
  const { pos, opt } = parseArgs(argv);
  const [cmd, a, b] = pos;
  if (opt.help || !cmd) {
    console.log(HELP);
    return cmd || opt.help ? 0 : 64;
  }
  const product = loadProduct();
  if (cmd === 'tokens') {
    if (!a) throw new UsageError('tokens needs a site folder');
    console.log(JSON.stringify(extractTokens(a), null, 2));
    return 0;
  }
  if (cmd === 'ledger') {
    if (!a) throw new UsageError('ledger needs a site folder');
    const ledger = buildLedger(a);
    const out = opt.out || path.join(product.projectDir, '1B_ledger-before.json');
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(ledger, null, 2) + '\n');
    console.log('wrote ' + out + ' (' + ledger.pages.length + ' pages)');
    return 0;
  }
  if (cmd === 'compare') {
    if (!a || !b) throw new UsageError('compare needs a ledger file and a new site folder');
    let old;
    try { old = JSON.parse(fs.readFileSync(a, 'utf8')); } catch (e) { throw new UsageError('cannot read ledger: ' + e.message); }
    let design = null;
    if (opt.design) {
      const ctx = scan(b, { design: path.resolve(opt.design), noDesign: false });
      design = ctx.design;
    }
    const missing = compareLedgers(old, buildLedger(b), design);
    if (opt.format === 'json') {
      console.log(JSON.stringify({ ok: missing.length === 0, missing }, null, 2));
    } else if (!missing.length) {
      console.log('OK: nothing from the old site is missing.');
    } else {
      console.log('MISSING from the new site (' + missing.length + '):');
      for (const m of missing) console.log('  ' + m.kind.padEnd(15) + ' ' + m.page + '  ' + m.detail);
    }
    return missing.length ? 1 : 0;
  }
  throw new UsageError('unknown command: ' + cmd);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    if (e instanceof UsageError) {
      console.error('usage error: ' + e.message);
      console.error(HELP);
      process.exitCode = 64;
    } else {
      console.error('error: ' + (e && e.message ? e.message : String(e)));
      process.exitCode = 70;
    }
  }
}
