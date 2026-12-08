// 4A_signature.mjs
// Purpose: signature registry across sites: gaps, check, register, list. Checks declared axes and a fingerprint of the built site.
// Copyright 2026 Malik Baptiste. MIT License.

import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PRODUCT = JSON.parse(fs.readFileSync(path.join(HERE, '..', '0D_product.json'), 'utf8'));
const CHECK_DIR = path.join(HERE, PRODUCT.checker);
const { loadDesign, loadProduct, loadJSONFile, expandHome, findDesign, buildContext, firstScene } = await import(pathToFileURL(path.join(CHECK_DIR, '3E_context.mjs')).href);
const { allDecls, buildVarIndex, resolveVar, parseLength } = await import(pathToFileURL(path.join(CHECK_DIR, '3C_css.mjs')).href);

class Usage extends Error {}

// ---------------------------------------------------------------- built-in axis data (the axis file overrides it)

export const AXES = ['paper', 'display', 'body', 'accent', 'hero', 'nav', 'cta', 'headingAlign', 'width', 'rhythm', 'close', 'sequence'];

const DEFAULTS = {
  axes: {
    paper: ['light-cool', 'light-warm', 'light-neutral', 'mid-tone', 'dark-neutral', 'dark-tinted', 'soaked'],
    display: ['friendly-sans', 'plain-grotesque', 'circle-sans', 'narrow-sans', 'extended-sans', 'soft-sans', 'slab-serif', 'transitional-serif', 'high-contrast-serif', 'mono', 'script-accent'],
    body: ['humanist-sans', 'geometric-sans', 'rounded-sans', 'neo-grotesque', 'system-sans', 'transitional-serif', 'oldstyle-serif', 'slab-text', 'mono-text'],
    accent: ['warm-red', 'orange-amber', 'yellow', 'green', 'teal', 'blue', 'deep-violet', 'magenta', 'neutral-only', 'brand-locked'],
    hero: ['work-photo-bleed', 'photo-stack', 'type-poster', 'signature-object', 'diagram', 'price-lead', 'proof-lead', 'form-lead', 'map-lead', 'texture-field'],
    nav: ['top-links-quiet', 'phone-strip', 'bottom-dock', 'side-rail', 'index-row', 'centered-mark', 'menu-sheet', 'no-nav', 'logo-links-button'],
    cta: ['number-as-button', 'signature-action', 'inline-form', 'split-choice', 'text-link-arrow', 'sticky-bar', 'block-button', 'button-or-call'],
    headingAlign: ['left-ragged', 'centered', 'hanging-margin', 'offset-indent', 'numbered', 'run-in'],
    width: ['narrow-column', 'standard-container', 'full-bleed-bands', 'offset-grid', 'mixed-measure'],
    rhythm: ['steady', 'alternating', 'crescendo', 'broken', 'editorial'],
    close: ['big-action', 'contact-sheet', 'map-close', 'last-proof', 'quiet-footer'],
    sequence: ['lead-and-list', 'gallery-run', 'fact-table', 'process-line', 'comparison', 'real-quote', 'map-and-towns', 'before-after', 'form-panel', 'big-line', 'price-set', 'strip'],
  },
  axisClass: {
    paint: ['paper', 'display', 'body', 'accent'],
    skeleton: ['hero', 'nav', 'cta', 'headingAlign', 'width', 'rhythm', 'close', 'sequence'],
  },
  generic: {
    hero: ['split-even', 'fact-sheet'],
    nav: ['logo-links-button'],
    cta: ['button-or-call'],
    body: ['neo-grotesque', 'system-sans'],
    headingAlign: ['left-ragged'],
    width: ['standard-container'],
    rhythm: ['alternating'],
    close: ['big-action'],
  },
  limits: {
    maxSharedAll: 5, maxSharedSkeleton: 3, maxSharedSkeletonSameGroup: 2, mustDifferSameGroup: ['hero', 'nav', 'cta'],
    maxGeneric: 2, sequenceMinLength: 4, sequenceLcsShared: 3, sequenceJaccardShared: 0.6, fingerprintMaxSameGroup: 4, fingerprintMaxAll: 5,
    familyCooldown: 3,
    heroCooldown: 2,
  },
  describe: {},
  families: [],
  spent: [],
  tradeGroups: {},
};

// Default registry: registry.json in the product home folder. An older 1A_portfolio.json in the same folder is still read when the new file is absent.
export function defaultRegistryFile() {
  const home = expandHome(loadProduct().homeDir);
  const file = path.join(home, 'registry.json');
  const old = path.join(home, '1A_portfolio.json');
  return !fs.existsSync(file) && fs.existsSync(old) ? old : file;
}

const asList = (v) => (Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [v]);

export function readRegistry(file) {
  if (!fs.existsSync(file)) return { portfolio: 1, entries: [] };
  const data = loadJSONFile(file);
  if (Array.isArray(data)) return { portfolio: 1, entries: data };
  return { portfolio: 1, ...data, entries: Array.isArray(data.entries) ? data.entries : [] };
}

export function writeRegistry(file, reg) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(reg, null, 2) + '\n');
}

export function loadAxesData(file) {
  const target = file || path.join(HERE, '4B_axes.json');
  const data = fs.existsSync(target) ? loadJSONFile(target) : {};
  const axes = { ...DEFAULTS.axes, ...(data.axes || {}) };
  const generic = {};
  for (const [k, v] of Object.entries({ ...DEFAULTS.generic, ...(data.generic || {}) })) generic[k] = asList(v);
  const axisClass = { ...DEFAULTS.axisClass, ...(data.axisClass || {}) };
  const limits = { ...DEFAULTS.limits, ...(data.limits || {}) };
  // A banned hero value is never a choice.
  axes.hero = asList(axes.hero).filter((v) => !(generic.hero || []).includes(v));
  return {
    axes, axisClass, generic, limits, describe: data.describe || DEFAULTS.describe,
    families: data.families || [], spent: data.spent || [], tradeGroups: data.tradeGroups || {},
  };
}

// ---------------------------------------------------------------- comparing axes

const isMarker = (v) => typeof v === 'string' && v.trimStart().startsWith('<choose');

function lcsLength(a, b) {
  const row = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let prev = 0;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = a[i - 1] === b[j - 1] ? prev + 1 : Math.max(row[j], row[j - 1]);
      prev = keep;
    }
  }
  return row[b.length];
}

// The whole sequence is compared: shared when the longest common run of ids in order is long enough, or the id sets overlap enough.
function sequenceShared(a, b, limits) {
  if (!Array.isArray(a) || !Array.isArray(b) || !a.length || !b.length) return false;
  const lcs = lcsLength(a, b);
  const sa = new Set(a);
  const sb = new Set(b);
  let inter = 0;
  for (const v of sa) if (sb.has(v)) inter++;
  const jaccard = inter / (sa.size + sb.size - inter);
  return lcs >= limits.sequenceLcsShared || jaccard >= limits.sequenceJaccardShared;
}

function sameValue(axis, a, b, limits) {
  if (a === undefined || b === undefined || a === null || b === null || a === '' || b === '') return false;
  if (isMarker(a) || isMarker(b)) return false;
  if (axis === 'sequence') return sequenceShared(a, b, limits);
  return a === b;
}

export function sharedAxes(a, b, limits = DEFAULTS.limits) {
  return AXES.filter((k) => sameValue(k, (a || {})[k], (b || {})[k], limits));
}

// ---------------------------------------------------------------- trade groups

const NOT_A_GROUP = new Set(['localbusiness', 'store', 'organization']);

function normTrade(t) {
  return String(t || '').toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function tradeMatch(a, b) {
  const x = normTrade(a);
  const y = normTrade(b);
  if (!x || !y) return false;
  if (x === y) return true;
  return x.split(' ').pop() === y.split(' ').pop();
}

function groupsOf(tradeGroups, trade, schemaType) {
  const out = new Set();
  for (const [name, g] of Object.entries(tradeGroups || {})) {
    if (trade && (g.trades || []).some((t) => tradeMatch(trade, t))) out.add(name);
    if (schemaType && !NOT_A_GROUP.has(String(schemaType).toLowerCase()) && (g.schemaTypes || []).includes(schemaType)) out.add(name);
  }
  return out;
}

// Same group when they share a named group, or their trade text is equal or ends in the same word.
function sharedGroups(tradeGroups, a, b) {
  const mine = groupsOf(tradeGroups, a.trade, a.schemaType);
  const theirs = groupsOf(tradeGroups, b.trade, b.schemaType);
  const common = [...mine].filter((g) => theirs.has(g));
  if (!common.length && tradeMatch(a.trade, b.trade)) common.push(normTrade(a.trade).split(' ').pop());
  return common;
}

// ---------------------------------------------------------------- entries

const slug = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export function entryFromDesign(design) {
  const p = design.project || {};
  const sig = design.signature || {};
  const entry = {
    slug: p.slug || '', kind: p.kind || '', trade: p.trade || '', axes: design.axes || {},
    family: sig.family || '', registered: new Date().toISOString().slice(0, 10),
  };
  if (sig.id) entry.signatureId = sig.id;
  if (sig.name) entry.signatureName = sig.name;
  if (p.schemaType) entry.schemaType = p.schemaType;
  return entry;
}

export function closestSite(entries, axes, slugName, limits) {
  let best = null;
  for (const e of entries) {
    if (e.slug === slugName) continue;
    const shared = sharedAxes(axes, e.axes, limits);
    if (!best || shared.length > best.shared.length) best = { slug: e.slug, shared };
  }
  return best;
}

// ---------------------------------------------------------------- fingerprint of the built site

const SYSTEM_FACES = new Set(['system-ui', 'ui-sans-serif', 'ui-serif', 'ui-monospace', '-apple-system', 'blinkmacsystemfont', 'sans-serif', 'serif', 'monospace', 'segoe ui', 'arial', 'helvetica', 'helvetica neue', 'roboto', 'inherit', 'initial']);
const BTN_WORDS = ['btn', 'button', 'cta'];

function* walk(node) {
  if (!node) return;
  yield node;
  for (const c of node.children || []) yield* walk(c);
}

const elementKids = (n) => (n.children || []).filter((c) => c.type === 'element' && !['script', 'style', 'template', 'link', 'meta'].includes(c.tag));
const classWords = (n) => String((n.attrs && n.attrs.class) || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const isButtonLink = (n) => classWords(n).some((w) => BTN_WORDS.includes(w));

function headerFeature(doc, scene) {
  const header = (scene && scene.header) || [...walk(doc.root)].find((n) => n.type === 'element' && (n.tag === 'header' || (n.attrs || {}).role === 'banner'));
  if (!header) return 'none';
  const links = [...walk(header)].filter((n) => n.type === 'element' && n.tag === 'a' && (n.attrs || {}).href !== undefined);
  const after = links.slice(1);
  const last = after[after.length - 1];
  return Math.min(after.length, 5) + (last && isButtonLink(last) ? '+button' : '');
}

function heroColsFeature(scene) {
  if (!scene || !scene.block) return 1;
  for (const n of walk(scene.block)) {
    if (n.type !== 'element') continue;
    const k = elementKids(n);
    if (k.length >= 2) return Math.min(k.length, 4);
  }
  return 1;
}

function heroMediaFeature(scene) {
  if (!scene || !scene.block) return 'none';
  for (const n of walk(scene.block)) {
    if (n.type !== 'element') continue;
    if (n.tag === 'video') return 'video';
    if (n.tag === 'img' || n.tag === 'picture') return 'photo';
    if (n.tag === 'svg') return 'svg';
  }
  return 'none';
}

function ctaPairFeature(doc, scene, words) {
  if (!scene) return 'other';
  const pats = (words.orCallPatterns || ['\\bor call\\b']).map((p) => { try { return new RegExp(p, 'i'); } catch { return null; } }).filter(Boolean);
  for (const top of scene.nodes) {
    const text = doc.textOf(top);
    if (pats.some((re) => re.test(text))) return 'or-call';
  }
  return 'other';
}

function h1ShapeFeature(doc) {
  const h1 = [...walk(doc.root)].find((n) => n.type === 'element' && n.tag === 'h1');
  if (!h1) return 'other';
  const text = doc.textOf(h1).replace(/\s+/g, ' ').trim();
  return /\bin [A-Z][\w'.]+( [A-Z][\w'.]+)?(,|$)/.test(text) ? 'service-in-place' : 'other';
}

function h1EndFeature(doc) {
  const h1 = [...walk(doc.root)].find((n) => n.type === 'element' && n.tag === 'h1');
  return h1 && /\.\s*$/.test(doc.textOf(h1).trim()) ? 'period' : 'other';
}

function firstFamily(value) {
  const f = String(value || '').split(',')[0].trim().replace(/^["']|["']$/g, '').trim().toLowerCase();
  return SYSTEM_FACES.has(f) ? 'system' : f || 'none';
}

function bodyFaceFeature(sheets) {
  const index = buildVarIndex(sheets);
  const decls = allDecls(sheets);
  const v = index.get('--font-body');
  if (v) return firstFamily(resolveVar(v, index));
  const body = [...decls].reverse().find((d) => d.prop === 'font-family' && d.selectors.some((s) => /^(body|html|:root)$/i.test(s.trim())));
  return body ? firstFamily(resolveVar(body.value, index)) : 'none';
}

function h2AlignFeature(sheets) {
  const decls = allDecls(sheets);
  const hit = [...decls].reverse().find((d) => d.prop === 'text-align' && d.selectors.some((s) => /(^|[\s>+~])h2$/i.test(s.trim())));
  const v = hit ? String(hit.value).trim().toLowerCase() : 'start';
  return v === 'left' || v === 'start' ? 'start' : v;
}

function widthFeature(sheets) {
  const index = buildVarIndex(sheets);
  const decls = allDecls(sheets);
  let raw = index.get('--container');
  if (raw === undefined) {
    const hit = [...decls].reverse().find((d) => d.prop === 'max-width' && d.selectors.some((s) => /^(main|\.container|\.wrap|\.wrapper|\.page|\.inner)$/i.test(s.trim())));
    raw = hit ? hit.value : undefined;
  }
  if (raw === undefined) return 'none';
  const px = parseLength(resolveVar(raw, index));
  if (px === null || px === undefined) return 'none';
  if (px <= 800) return 'narrow';
  if (px <= 1100) return 'medium';
  if (px <= 1400) return 'standard';
  return 'wide';
}

// Link treatment of plain anchors in the built CSS: default browser underline unless a base rule removes it.
function linkStyleFeature(sheets) {
  const decls = allDecls(sheets);
  const hit = [...decls].reverse().find((d) => /^text-decoration(-line)?$/.test(d.prop)
    && d.selectors.some((s) => /(^|[\s>+~,])a$/i.test(s.trim())));
  return hit && /\bnone\b/i.test(String(hit.value)) ? 'plain' : 'underline';
}

export const FINGERPRINT_KEYS = ['header', 'heroCols', 'heroMedia', 'ctaPair', 'h1Shape', 'bodyFace', 'h2Align', 'width'];

// Reads the built entry page and the CSS it links. Returns null when the folder holds no page.
export function fingerprintSite(dir) {
  const ctx = buildContext({ paths: [path.resolve(dir)], options: { noDesign: true, ownerFile: 'none' } });
  const doc = ctx.entryDoc;
  if (!doc) return null;
  const scene = firstScene(doc);
  const sheets = ctx.sheetsFor(doc);
  return {
    header: headerFeature(doc, scene),
    heroCols: heroColsFeature(scene),
    heroMedia: heroMediaFeature(scene),
    ctaPair: ctaPairFeature(doc, scene, ctx.words || {}),
    h1Shape: h1ShapeFeature(doc),
    bodyFace: bodyFaceFeature(sheets),
    h2Align: h2AlignFeature(sheets),
    width: widthFeature(sheets),
    linkStyle: linkStyleFeature(sheets),
    h1End: h1EndFeature(doc),
  };
}

export function sharedFeatures(a, b) {
  if (!a || !b) return [];
  return FINGERPRINT_KEYS.filter((k) => a[k] !== undefined && b[k] !== undefined && a[k] === b[k]);
}

// ---------------------------------------------------------------- gaps and check

// Signature families of the last N registered sites (any trade), newest last.
export function recentFamiliesOf(entries, slugName, n) {
  const list = entries.filter((e) => e.slug !== slugName).slice(-Math.max(0, Number(n) || 0));
  return list.filter((e) => e.family).map((e) => ({ slug: e.slug, family: e.family }));
}

// Hero types of the last N registered sites (any trade), newest last.
export function recentHeroesOf(entries, slugName, n) {
  const list = entries.filter((e) => e.slug !== slugName).slice(-Math.max(0, Number(n) || 0));
  return list.filter((e) => e.axes && typeof e.axes.hero === 'string' && e.axes.hero).map((e) => ({ slug: e.slug, hero: e.axes.hero }));
}

export function gaps(design, reg, axesData) {
  const unused = {};
  for (const axis of AXES) {
    if (axis === 'sequence') continue;
    const all = (axesData.axes[axis] || []).filter((v) => !((axesData.generic || {})[axis] || []).includes(v));
    const used = new Set(reg.entries.map((e) => (e.axes || {})[axis]).filter(Boolean));
    unused[axis] = all.filter((v) => !used.has(v));
  }
  const closest = closestSite(reg.entries, design.axes || {}, (design.project || {}).slug, axesData.limits);
  const recentFamilies = recentFamiliesOf(reg.entries, (design.project || {}).slug, axesData.limits.familyCooldown);
  const recentHeroes = recentHeroesOf(reg.entries, (design.project || {}).slug, axesData.limits.heroCooldown);
  return { unused, closest, recentFamilies, recentHeroes, describe: axesData.describe || {}, generic: axesData.generic || {} };
}

export function check(design, reg, axesData, opts = {}) {
  const conflicts = [];
  const entry = entryFromDesign(design);
  if (opts.fingerprint) entry.fingerprint = opts.fingerprint;
  const limits = axesData.limits;
  const skeleton = axesData.axisClass.skeleton;
  const axes = entry.axes || {};
  const add = (kind, withSlug, detail) => conflicts.push({ kind, with: withSlug, detail });

  // ---- this design alone
  const missing = AXES.filter((k) => {
    const v = axes[k];
    return v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
  });
  const markers = AXES.filter((k) => asList(axes[k]).some(isMarker));
  const sig = design.signature || {};
  if (missing.length) add('incomplete', null, 'axes missing: ' + missing.join(', '));
  if (markers.length) add('incomplete', null, 'template marker left in axes: ' + markers.join(', '));
  if (Array.isArray(axes.sequence) && axes.sequence.length && axes.sequence.length < limits.sequenceMinLength) {
    add('incomplete', null, 'sequence has ' + axes.sequence.length + ' entries; it needs at least ' + limits.sequenceMinLength);
  }
  if (!String(sig.firstScreen || '').trim() || isMarker(sig.firstScreen)) add('incomplete', null, 'signature.firstScreen is empty: say what the signature does on the first screen');

  if (axes.hero && (axesData.generic.hero || []).includes(axes.hero)) {
    add('banned-hero', null, 'hero "' + axes.hero + '" is the generic skeleton and is banned; choose one of: ' + axesData.axes.hero.join(', '));
  }
  for (const k of AXES) {
    const v = axes[k];
    if (v === undefined || v === null || v === '' || isMarker(v)) continue;
    const known = axesData.axes[k] || [];
    const banned = k === 'hero' && (axesData.generic.hero || []).includes(v);
    for (const one of asList(v)) {
      if (isMarker(one) || banned) continue;
      if (!known.includes(one)) add('unknown-value', null, k + ' "' + one + '" is not in the axis data');
    }
  }
  const genericHits = [];
  for (const [k, vals] of Object.entries(axesData.generic)) {
    if (k === 'hero') continue;
    if (vals.includes(axes[k])) genericHits.push(k + ' ' + axes[k]);
  }
  if (genericHits.length > limits.maxGeneric) {
    add('generic-skeleton', null, genericHits.length + ' generic values (' + genericHits.join(', ') + '); the limit is ' + limits.maxGeneric);
  }
  const guess = design.direction && design.direction.genericGuess;
  if (guess && typeof guess === 'object') {
    const same = AXES.filter((k) => guess[k] !== undefined && !isMarker(guess[k]) && JSON.stringify(guess[k]) === JSON.stringify(axes[k]));
    if (same.length >= 3) add('generic-guess', null, 'the axes match the generic guess on ' + same.length + ' axes (' + same.join(', ') + '); choose again');
  }

  // ---- against registered sites
  for (const e of reg.entries) {
    if (e.slug === entry.slug) continue;
    const shared = sharedAxes(axes, e.axes, limits);
    const sharedSkeleton = shared.filter((k) => skeleton.includes(k));
    const groups = sharedGroups(axesData.tradeGroups, entry, e);
    if (shared.length > limits.maxSharedAll) {
      add('shared-axes', e.slug, 'shares ' + shared.length + ' axes (' + shared.join(', ') + '); the limit is ' + limits.maxSharedAll);
    }
    if (sharedSkeleton.length > limits.maxSharedSkeleton) {
      add('shared-skeleton', e.slug, 'shares ' + sharedSkeleton.length + ' skeleton axes (' + sharedSkeleton.join(', ') + '); the limit is ' + limits.maxSharedSkeleton);
    }
    if (groups.length) {
      const same = limits.mustDifferSameGroup.filter((k) => sameValue(k, axes[k], (e.axes || {})[k], limits));
      if (sharedSkeleton.length > limits.maxSharedSkeletonSameGroup || same.length) {
        add('same-group-skeleton', e.slug, 'same trade group (' + groups.join(', ') + ') and ' +
          (same.length ? 'the same ' + same.join(', ') + '; those axes must differ' : 'shares ' + sharedSkeleton.length + ' skeleton axes (' + sharedSkeleton.join(', ') + '); the limit is ' + limits.maxSharedSkeletonSameGroup));
      }
      if (entry.family && e.family === entry.family) add('family-in-group', e.slug, 'same family "' + entry.family + '" in trade group ' + groups.join(', '));
    }
    if (entry.fingerprint && e.fingerprint) {
      const eq = sharedFeatures(entry.fingerprint, e.fingerprint);
      const hit = (groups.length && eq.length > limits.fingerprintMaxSameGroup) || eq.length > limits.fingerprintMaxAll;
      if (hit) {
        const cap = groups.length ? limits.fingerprintMaxSameGroup : limits.fingerprintMaxAll;
        add('skeleton-fingerprint', e.slug, 'the built pages are the same skeleton on ' + eq.length + ' of ' + FINGERPRINT_KEYS.length + ' features (' + eq.join(', ') + '); the limit is ' + cap + (groups.length ? ' in the same trade group' : ''));
      }
    }
  }
  if (entry.family && !isMarker(entry.family)) {
    for (const r of recentFamiliesOf(reg.entries, entry.slug, limits.familyCooldown)) {
      if (r.family === entry.family) add('family-cooldown', r.slug, 'signature family "' + entry.family + '" was used by ' + r.slug + ', one of the last ' + limits.familyCooldown + ' registered sites; pick a different family');
    }
  }
  if (typeof axes.hero === 'string' && axes.hero && !isMarker(axes.hero) && limits.heroCooldown) {
    for (const r of recentHeroesOf(reg.entries, entry.slug, limits.heroCooldown)) {
      if (r.hero === axes.hero) add('hero-cooldown', r.slug, 'hero "' + axes.hero + '" was used by ' + r.slug + ', one of the last ' + limits.heroCooldown + ' registered sites; rotate to a different hero type (photo-led, big type, map, form, price, proof)');
    }
  }
  const spentKeys = new Set(axesData.spent.map(slug));
  const mine = [['family', sig.family], ['id', sig.id], ['name', sig.name]].filter(([, v]) => v && spentKeys.has(slug(v)));
  if (mine.length) add('spent', null, mine.map(([k, v]) => k + ' "' + v + '"').join(', ') + ' matches a spent demo');
  return { conflicts, entry, notes: ticNotes(entry, reg.entries, limits) };
}

// Soft note: the last registered sites and this one all use underlined links and headlines that end in a period.
function ticNotes(entry, entries, limits) {
  const fp = entry.fingerprint;
  if (!fp) return [];
  const n = Math.max(1, Number(limits.familyCooldown) || 3);
  const recent = entries.filter((e) => e.slug !== entry.slug).slice(-n);
  if (recent.length < n || !recent.every((e) => e.fingerprint)) return [];
  const all = [...recent.map((e) => e.fingerprint), fp];
  const out = [];
  if (all.every((f) => f.linkStyle === 'underline')) out.push('every one of the last ' + n + ' sites and this one use underlined links; give this site another link treatment (weight, caps, colour, arrow)');
  if (all.every((f) => f.h1End === 'period')) out.push('every one of the last ' + n + ' sites and this one end the main headline with a period; punctuation is a choice');
  return out;
}

// ---------------------------------------------------------------- command line

function usage() {
  return [
    'usage: node 4A_signature.mjs <gaps|check|register|list> [options]',
    '  --design <file>    design data (default: search upward from the current folder; gaps works without one)',
    '  --registry <file>  registry file (default: registry.json in the owner home folder)',
    '  --axes <file>      axis data (default: 4B_axes.json beside this file)',
    '  --site <dir>       built site folder: compare its skeleton with registered sites (check and register)',
    '  --json             machine output',
    '  --force            register even when check finds conflicts',
    '',
  ].join('\n');
}

function designFrom(flags, cwd, allowMarkers = false) {
  const file = flags.design ? path.resolve(cwd, flags.design) : findDesign(cwd);
  // gaps runs before the axes are chosen, so it works without any design file.
  if (!file && allowMarkers) return { project: {}, axes: {}, signature: null };
  if (!file) throw Object.assign(new Usage('no design data found; pass --design <file>'), { code: 64 });
  try {
    return loadDesign(file, { allowMarkers });
  } catch (e) {
    throw Object.assign(new Error('design data invalid: ' + (e.message || e) + (e.key ? ' (key: ' + e.key + ')' : '')), { code: 3 });
  }
}

const findDesignNote = (flags, cwd) => Boolean(flags.design || findDesign(cwd));

const conflictText = (c) => 'CONFLICT ' + c.kind + (c.with ? ' with ' + c.with : '') + ': ' + c.detail;

export function run(argv, io = {}) {
  let out = '';
  let err = '';
  const done = (code) => ({ code, out, err });
  let parsed;
  try {
    parsed = parseArgs({ args: argv, allowPositionals: true, strict: true, options: {
      design: { type: 'string' }, registry: { type: 'string' }, axes: { type: 'string' }, site: { type: 'string' }, json: { type: 'boolean' },
      force: { type: 'boolean' }, help: { type: 'boolean' },
    } });
  } catch (e) {
    err = e.message + '\n' + usage();
    return done(64);
  }
  const { values: flags, positionals } = parsed;
  const cwd = io.cwd || process.cwd();
  const cmd = positionals[0];
  if (flags.help) { out = usage(); return done(0); }
  if (!['gaps', 'check', 'register', 'list'].includes(cmd)) {
    err = 'unknown or missing command\n' + usage();
    return done(64);
  }
  try {
    const regFile = flags.registry ? path.resolve(cwd, flags.registry) : defaultRegistryFile();
    const reg = readRegistry(regFile);
    if (cmd === 'list') {
      if (flags.json) out = JSON.stringify(reg.entries, null, 2) + '\n';
      else if (!reg.entries.length) out = 'no sites registered\n';
      else out = reg.entries.map((e) => [e.slug, e.kind, e.trade, e.family, e.registered].join('  ')).join('\n') + '\n' + reg.entries.length + ' sites\n';
      return done(0);
    }
    const design = designFrom(flags, cwd, cmd === 'gaps');
    const axesData = loadAxesData(flags.axes ? path.resolve(cwd, flags.axes) : null);
    if (cmd === 'gaps') {
      const g = gaps(design, reg, axesData);
      if (flags.json) { out = JSON.stringify(g, null, 2) + '\n'; return done(0); }
      const others = reg.entries.filter((e) => e.slug !== (design.project || {}).slug);
      const lines = [!findDesignNote(flags, cwd) ? 'no design file found: showing every unused value, nothing to compare' : '', !others.length ? 'no other site registered' : others.length === 1 ? '1 registered site' : others.length + ' registered sites'];
      lines.push('unused axis values:');
      for (const [axis, vals] of Object.entries(g.unused)) {
        lines.push('  ' + axis + (vals.length ? '' : ': (all used)'));
        for (const v of vals) {
          const d = (g.describe[axis] || {})[v];
          lines.push('    ' + v + (d ? '  ' + d : ''));
        }
      }
      lines.push('generic values to avoid:');
      for (const [axis, vals] of Object.entries(g.generic)) lines.push('  ' + axis + ': ' + asList(vals).join(', ') + (axis === 'hero' ? ' (banned)' : ''));
      if (g.recentHeroes && g.recentHeroes.length) lines.push('hero types to avoid (last ' + axesData.limits.heroCooldown + ' sites): ' + g.recentHeroes.map((r) => r.hero + ' (' + r.slug + ')').join(', '));
      if (g.recentFamilies.length) lines.push('signature families to avoid (last ' + axesData.limits.familyCooldown + ' sites): ' + g.recentFamilies.map((r) => r.family + ' (' + r.slug + ')').join(', '));
      lines.push(g.closest ? 'closest existing site: ' + g.closest.slug + ', shares ' + (g.closest.shared.length ? g.closest.shared.join(', ') : 'nothing') : 'closest existing site: none registered');
      out = lines.filter(Boolean).join('\n') + '\n';
      return done(0);
    }
    let fingerprint = null;
    if (flags.site) {
      const dir = path.resolve(cwd, flags.site);
      if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw Object.assign(new Usage('--site folder not found: ' + dir), { code: 64 });
      fingerprint = fingerprintSite(dir);
      if (!fingerprint) throw Object.assign(new Usage('--site folder has no HTML page: ' + dir), { code: 64 });
    }
    const res = check(design, reg, axesData, { fingerprint });
    if (cmd === 'check') {
      const notes = res.notes.map((n) => 'NOTE ' + n);
      if (flags.json) out = JSON.stringify({ conflicts: res.conflicts, notes: res.notes, fingerprint }, null, 2) + '\n';
      else out = [...(res.conflicts.length ? res.conflicts.map(conflictText) : ['no conflicts']), ...notes].join('\n') + '\n';
      return done(res.conflicts.length ? 1 : 0);
    }
    // register
    if (!res.entry.slug) throw Object.assign(new Usage('design data has no project.slug'), { code: 64 });
    if (res.conflicts.length && !flags.force) {
      err = res.conflicts.map(conflictText).join('\n') + '\nnot registered (use --force to override)\n';
      return done(1);
    }
    const entries = reg.entries.filter((e) => e.slug !== res.entry.slug);
    entries.push(res.entry);
    writeRegistry(regFile, { ...reg, entries });
    out = 'registered ' + res.entry.slug + ' (' + entries.length + ' sites)\n' + res.notes.map((n) => 'NOTE ' + n + '\n').join('');
    return done(0);
  } catch (e) {
    err = (e && e.message ? e.message : String(e)) + '\n';
    return done(e && e.code === 64 ? 64 : e && e.code === 3 ? 3 : 70);
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const r = run(process.argv.slice(2));
  if (r.out) process.stdout.write(r.out);
  if (r.err) process.stderr.write(r.err);
  process.exitCode = r.code;
}
