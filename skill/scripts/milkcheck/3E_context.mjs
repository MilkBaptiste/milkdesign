// 3E_context.mjs
// Purpose: JSON loaders and validation, defaults, silences, the rule context (buildContext), text and page helpers, image headers.
// Copyright 2026 Malik Baptiste. MIT License.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHTML } from './3B_html.mjs';
import { parseCSS } from './3C_css.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PRODUCT_FILE = path.join(HERE, '..', '..', '0D_product.json');
const STALE_DAYS = 180;

// ---------------------------------------------------------------- small shared helpers

export function toPosix(p) {
  return String(p).split(path.sep).join('/');
}

export function expandHome(p) {
  const s = String(p || '');
  if (s === '~') return os.homedir();
  if (s.startsWith('~/') || s.startsWith('~\\')) return path.join(os.homedir(), s.slice(2));
  return s;
}

// Glob to RegExp: ** crosses folders, * and ? stay inside one folder.
export function globToRegExp(glob) {
  const g = toPosix(glob);
  let out = '';
  for (let i = 0; i < g.length; i++) {
    const ch = g[i];
    if (ch === '*') {
      if (g[i + 1] === '*') {
        i++;
        if (g[i + 1] === '/') { i++; out += '(?:.*/)?'; } else out += '.*';
      } else out += '[^/]*';
    } else if (ch === '?') out += '[^/]';
    else out += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp('^' + out + '$', 'i');
}

// A pattern without a slash matches the base name anywhere; with a slash it matches the relative path.
export function matchesGlob(glob, relPath) {
  if (glob === '*' || glob === '**') return true;
  const rel = toPosix(relPath);
  const g = toPosix(glob).replace(/^\.\//, '');
  const re = globToRegExp(g);
  if (re.test(rel)) return true;
  if (!g.includes('/')) return re.test(rel.split('/').pop());
  return globToRegExp(g.replace(/\/$/, '') + '/**').test(rel);
}

function daysBetween(isoA, isoB) {
  const a = Date.parse(isoA);
  const b = Date.parse(isoB);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.floor((b - a) / 86400000);
}

// ---------------------------------------------------------------- JSON loaders

export function loadJSONFile(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (e) {
    throw { message: 'cannot read file: ' + e.message, path: file };
  }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  try {
    return JSON.parse(text);
  } catch (e) {
    throw { message: 'invalid JSON: ' + e.message, path: file };
  }
}

let productCache = null;
export function loadProduct() {
  if (!productCache) productCache = loadJSONFile(PRODUCT_FILE);
  return productCache;
}

let registryCache = null;
export function loadRegistry() {
  if (!registryCache) registryCache = loadJSONFile(path.join(HERE, '3O_rules.json'));
  return registryCache;
}

export function findDesign(startDir) {
  const product = loadProduct();
  let dir = path.resolve(startDir);
  try {
    if (fs.statSync(dir).isFile()) dir = path.dirname(dir);
  } catch { /* a missing start folder still searches upward */ }
  for (;;) {
    const candidate = path.join(dir, product.projectDir, product.designData);
    if (fs.existsSync(candidate)) return candidate;
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

// ---------------------------------------------------------------- design data (schema version 1)

const DESIGN_DEFAULTS = {
  lane: 'fast',
  strategy: { color: 'quiet', mode: 'light', density: 'standard', motion: 'minimal' },
  support: { baseline: 'widely', allow: [] },
  budgets: {
    pageKb: 1500, jsKb: 200, cssKb: 100, fontFiles: 4, fontKb: 250,
    heroImageKb: 200, imageKb: 150, videoKb: 2500,
    targets: { lcpMs: 2500, inpMs: 200, cls: 0.1, note: 'measured after launch' },
  },
  twoReader: { llms: true, jsonld: true, summaryLink: 'Site summary', webmcp: 'off', robots: 'default', description: '', noindex: [] },
  compliance: { wcag: '2.2-AA', regions: [], casl: false, privacyUrl: '' },
};

const ENUMS = {
  lane: ['fast', 'full'],
  'project.kind': ['local-trade', 'professional-service', 'product', 'software', 'portfolio'],
  'project.stage': ['build', 'staging', 'live'],
  'job.primary': ['call', 'quote', 'book', 'visit', 'buy', 'contact', 'signup', 'read'],
  'strategy.color': ['quiet', 'led', 'cast', 'soaked'],
  'twoReader.webmcp': ['off', 'declarative'],
  'support.baseline': ['widely', 'newly', 'custom'],
};

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function bad(key, message) {
  return { message, key };
}

function checkObject(data, key) {
  if (data[key] !== undefined && !isObj(data[key])) throw bad(key, key + ' must be an object');
}

function checkList(data, key, itemCheck) {
  const v = data[key];
  if (v === undefined) return;
  if (!Array.isArray(v)) throw bad(key, key + ' must be a list');
  v.forEach((item, i) => {
    if (!isObj(item)) throw bad(key + '[' + i + ']', key + ' entries must be objects');
    if (itemCheck) itemCheck(item, key + '[' + i + ']');
  });
}

function checkEnum(data, dotted) {
  const [a, b] = dotted.split('.');
  const v = b ? (isObj(data[a]) ? data[a][b] : undefined) : data[a];
  if (v === undefined) return;
  if (!ENUMS[dotted].includes(v)) {
    throw bad(dotted, dotted + ' must be one of: ' + ENUMS[dotted].join(', ') + ' (got ' + JSON.stringify(v) + ')');
  }
}

function validateDesign(data) {
  if (!isObj(data)) throw bad('(root)', 'design data must be a JSON object');
  const product = loadProduct();
  if (data[product.skill] !== undefined && data[product.skill] !== 1) {
    throw bad(product.skill, 'unsupported schema version: ' + JSON.stringify(data[product.skill]));
  }
  for (const k of ['project', 'job', 'strategy', 'support', 'budgets', 'twoReader', 'compliance', 'axes', 'tokens']) checkObject(data, k);
  if (data.direction !== undefined && !isObj(data.direction)) throw bad('direction', 'direction must be an object');
  if (isObj(data.project) && data.project.fixture !== undefined && typeof data.project.fixture !== 'boolean') {
    throw bad('project.fixture', 'project.fixture must be true or false');
  }
  if (isObj(data.project) && data.project.fixture === true && data.project.stage === 'live') {
    throw bad('project.fixture', 'project.fixture is true and project.stage is live; a fixture site is never live');
  }
  if (data.signature !== undefined && data.signature !== null && !isObj(data.signature)) {
    throw bad('signature', 'signature must be an object or null');
  }
  for (const dotted of Object.keys(ENUMS)) checkEnum(data, dotted);
  checkList(data, 'facts', (f, k) => {
    if (typeof f.id !== 'string' || !f.id) throw bad(k + '.id', 'fact needs a text id');
    if (f.value !== undefined && typeof f.value !== 'string') throw bad(k + '.value', 'fact value must be text');
    if (f.show !== undefined && typeof f.show !== 'boolean') throw bad(k + '.show', 'fact show must be true or false');
  });
  checkList(data, 'proof', (p, k) => {
    if (typeof p.id !== 'string' || !p.id) throw bad(k + '.id', 'proof needs a text id');
  });
  checkList(data, 'images');
  checkList(data, 'approvals');
  checkList(data, 'redirects', (r, k) => {
    if (typeof r.from !== 'string' || typeof r.to !== 'string') throw bad(k, 'redirect needs from and to');
  });
  checkList(data, 'quiet', (q, k) => {
    if (typeof q.rule !== 'string' || !q.rule) throw bad(k + '.rule', 'quiet entry needs a rule id');
    if (q.where !== undefined && typeof q.where !== 'string') throw bad(k + '.where', 'quiet where must be text');
  });
  if (isObj(data.budgets)) {
    for (const [k, v] of Object.entries(data.budgets)) {
      if (k === 'targets') {
        if (!isObj(v)) throw bad('budgets.targets', 'budgets.targets must be an object');
        continue;
      }
      if (typeof v !== 'number' || !(v >= 0)) throw bad('budgets.' + k, 'budgets.' + k + ' must be a number of zero or more');
    }
  }
  if (isObj(data.support) && data.support.allow !== undefined && !Array.isArray(data.support.allow)) {
    throw bad('support.allow', 'support.allow must be a list');
  }
  if (isObj(data.compliance)) {
    const c = data.compliance;
    if (c.regions !== undefined && !Array.isArray(c.regions)) throw bad('compliance.regions', 'compliance.regions must be a list');
    if (c.casl !== undefined && typeof c.casl !== 'boolean') throw bad('compliance.casl', 'compliance.casl must be true or false');
  }
  if (isObj(data.twoReader)) {
    for (const k of ['llms', 'jsonld']) {
      if (data.twoReader[k] !== undefined && typeof data.twoReader[k] !== 'boolean') {
        throw bad('twoReader.' + k, 'twoReader.' + k + ' must be true or false');
      }
    }
    if (data.twoReader.description !== undefined && typeof data.twoReader.description !== 'string') {
      throw bad('twoReader.description', 'twoReader.description must be text');
    }
    if (data.twoReader.noindex !== undefined && !Array.isArray(data.twoReader.noindex)) {
      throw bad('twoReader.noindex', 'twoReader.noindex must be a list');
    }
  }
}

// Returns the dotted key of the first string value that starts with the template marker, or ''.
function findMarker(value, key) {
  if (typeof value === 'string') return value.trimStart().startsWith('<choose') ? key : '';
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const hit = findMarker(value[i], key + '[' + i + ']');
      if (hit) return hit;
    }
  } else if (isObj(value)) {
    for (const [k, v] of Object.entries(value)) {
      const hit = findMarker(v, key ? key + '.' + k : k);
      if (hit) return hit;
    }
  }
  return '';
}

// loadDesign(file, { owner, allowMarkers }): validates, fills defaults. When the file sets no compliance values,
// regions and casl come from the owner file defaults (when given). A value that still starts with the
// template marker fails the load, unless allowMarkers is set (used by gap lists and tests only).
export function loadDesign(file, opts = {}) {
  const data = loadJSONFile(file);
  validateDesign(data);
  if (!opts.allowMarkers) {
    const at = findMarker(data, '');
    if (at) throw bad(at, 'template marker left at ' + at);
  }
  const out = { ...data };
  out.lane = data.lane ?? DESIGN_DEFAULTS.lane;
  for (const k of ['strategy', 'support', 'budgets', 'twoReader', 'compliance']) {
    out[k] = { ...DESIGN_DEFAULTS[k], ...(data[k] || {}) };
  }
  if (isObj(data.budgets)) out.budgets.targets = { ...DESIGN_DEFAULTS.budgets.targets, ...(data.budgets.targets || {}) };
  const od = opts.owner && opts.owner.defaults;
  if (od) {
    const c = data.compliance || {};
    if (c.regions === undefined && Array.isArray(od.regions)) out.compliance.regions = od.regions.slice();
    if (c.casl === undefined && typeof od.casl === 'boolean') out.compliance.casl = od.casl;
  }
  out.project = { ...(data.project || {}) };
  out.job = { ...(data.job || {}) };
  out.signature = data.signature || null;
  out.axes = { ...(data.axes || {}) };
  out.tokens = { color: {}, pairs: [], type: {}, scale: [], space: [], radius: [], motion: {}, breakpoints: [], ...(data.tokens || {}) };
  out.facts = (data.facts || []).map((f) => ({ show: true, source: '', ...f }));
  out.proof = data.proof || [];
  out.quiet = (data.quiet || []).map((q) => ({ where: '*', ...q }));
  out.approvals = data.approvals || [];
  out.images = data.images || [];
  out.redirects = data.redirects || [];
  return out;
}

// ---------------------------------------------------------------- owner file

const OWNER_DEFAULTS = {
  screens: [[1440, 900], [390, 844]],
  phrases: { approve: 'approved', next: 'approved, next scene', commit: 'commit' },
  defaults: { locale: 'en', regions: [], casl: false, lane: 'auto' },
  house: { dashes: 'suggestion' },
};

export function loadOwner(file) {
  if (file === 'none' || file == null) return null;
  const data = loadJSONFile(file);
  if (!isObj(data)) throw { message: 'owner file must be a JSON object', key: '(root)', path: file };
  for (const k of ['phrases', 'defaults', 'house']) {
    if (data[k] !== undefined && !isObj(data[k])) throw { message: k + ' must be an object', key: k, path: file };
  }
  if (data.screens !== undefined) {
    const ok = Array.isArray(data.screens) && data.screens.every((s) => Array.isArray(s) && s.length === 2 && s.every((n) => typeof n === 'number' && n > 0));
    if (!ok) throw { message: 'screens must be a list of [width, height] pairs', key: 'screens', path: file };
  }
  const dashes = data.house && data.house.dashes;
  if (dashes !== undefined && !['suggestion', 'block'].includes(dashes)) {
    throw { message: 'house.dashes must be suggestion or block', key: 'house.dashes', path: file };
  }
  return {
    ...data,
    screens: data.screens || OWNER_DEFAULTS.screens,
    phrases: { ...OWNER_DEFAULTS.phrases, ...(data.phrases || {}) },
    defaults: { ...OWNER_DEFAULTS.defaults, ...(data.defaults || {}) },
    house: { ...OWNER_DEFAULTS.house, ...(data.house || {}) },
  };
}

export function ownerFilePath() {
  return path.join(expandHome(loadProduct().homeDir), '0A_owner.json');
}

export function loadBaseline(file) {
  if (file) return loadJSONFile(file);
  const target = path.join(HERE, '3M_baseline.json');
  if (!fs.existsSync(target)) return { checked: '', source: '', features: [] };
  return loadJSONFile(target);
}

export function loadWordlists() {
  return loadJSONFile(path.join(HERE, '3N_wordlists.json'));
}

// ---------------------------------------------------------------- text helpers

export function normalizeText(s) {
  return String(s ?? '')
    .normalize('NFKC')
    .replace(/[\u2018\u2019\u201a\u2032]/g, "'")
    .replace(/[\u201c\u201d\u201e\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[\s\u00a0\u200b]+/g, ' ')
    .trim()
    .toLowerCase();
}

// Digits only. A leading country code 1 on an 11 digit number is dropped so +1 and local forms compare equal.
export function normalizePhone(s) {
  let d = String(s ?? '').replace(/\D/g, '');
  if (d.length === 11 && d[0] === '1') d = d.slice(1);
  return d;
}

// Returns the phone-number-like strings found in text, in order.
export function findPhones(text) {
  const found = [];
  // Digit groups joined by exactly one separator, so sentence punctuation and a following street number are left out.
  const re = /\+?\(?\d+\)?(?:[ .\u00a0\u2010-\u2015-]\(?\d+\)?)+/g;
  let m;
  const src = String(text ?? '');
  while ((m = re.exec(src))) {
    let raw = m[0].trim();
    const plus = raw[0] === '+';
    const cap = plus ? 15 : 11;
    // Too long for one number: drop trailing groups (they belong to the following text).
    while (raw.replace(/\D/g, '').length > cap) {
      const cut = raw.search(/[ .\u00a0\u2010-\u2015-]\(?\d+\)?$/);
      if (cut <= 0) break;
      raw = raw.slice(0, cut);
    }
    const digits = raw.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) continue;
    if (/^\d{4}\s*[-\u2010-\u2015]\s*\d{4}$/.test(raw)) continue;
    if (/^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/.test(raw)) continue;
    if (/^\d{4}[./-]\d{1,2}[./-]\d{1,2}$/.test(raw)) continue;
    found.push(raw);
  }
  return found;
}

export function wordCount(s) {
  const t = String(s ?? '').trim();
  if (!t) return 0;
  return t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

export function sentences(s) {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  if (!t) return [];
  return t.split(/(?<=[.!?]["')\]]?)\s+(?=[A-Z0-9"'(\[])/).map((x) => x.trim()).filter(Boolean);
}

// ---------------------------------------------------------------- page helpers

function* walk(node) {
  if (!node) return;
  yield node;
  for (const c of node.children || []) yield* walk(c);
}

function elementsOf(root) {
  const out = [];
  for (const n of walk(root)) if (n.type === 'element' && n.tag !== '#root') out.push(n);
  return out;
}

function kids(node) {
  return (node.children || []).filter((c) => c.type === 'element');
}

function pageBody(doc) {
  return elementsOf(doc.root).find((n) => n.tag === 'body') || doc.root;
}

// The site header plus the top-level block holding the first h1 (else first child of main, else first section).
// Returns { header, block, nodes } or null.
export function firstScene(doc) {
  if (!doc || !doc.root) return null;
  const els = elementsOf(doc.root);
  const body = pageBody(doc);
  let header = els.find((n) => n.tag === 'header' && !els.some((a) => ['main', 'article', 'section', 'aside'].includes(a.tag) && contains(a, n)))
    || els.find((n) => (n.attrs || {}).role === 'banner') || null;
  const main = els.find((n) => n.tag === 'main') || null;
  let container = main || body;
  while (kids(container).length === 1 && kids(container)[0].tag === 'div' && !els.some((n) => n.tag === 'h1' && n.parent === container)) {
    container = kids(container)[0];
  }
  const h1 = els.find((n) => n.tag === 'h1');
  let block = null;
  if (h1) {
    let cur = h1;
    while (cur.parent && cur.parent !== container && cur.parent !== body && cur.parent !== doc.root) cur = cur.parent;
    block = cur;
    if (cur === h1 && cur.parent && cur.parent !== container) block = h1;
  } else if (main) {
    block = kids(main)[0] || null;
  } else {
    block = els.find((n) => n.tag === 'section') || null;
  }
  if (header && block && (header === block || contains(block, header))) header = null;
  const nodes = [header, block].filter(Boolean);
  if (!nodes.length) return null;
  return { header, block, nodes };
}

function contains(outer, inner) {
  for (let n = inner; n; n = n.parent) if (n === outer) return true;
  return false;
}

// First img, picture or video[poster] in the first scene, else the first img before the second h2.
export function heroCandidate(doc) {
  const scene = firstScene(doc);
  const isMedia = (n) => n.type === 'element' && (n.tag === 'img' || n.tag === 'picture' || (n.tag === 'video' && (n.attrs || {}).poster));
  if (scene) {
    for (const top of scene.nodes) {
      for (const n of walk(top)) if (isMedia(n)) return n;
    }
  }
  let h2 = 0;
  for (const n of walk(doc.root)) {
    if (n.type !== 'element') continue;
    if (n.tag === 'h2' && ++h2 >= 2) break;
    if (n.tag === 'img') return n;
  }
  return null;
}

// ---------------------------------------------------------------- image headers

export function imageSize(absPath) {
  let fd;
  try {
    fd = fs.openSync(absPath, 'r');
    const stat = fs.fstatSync(fd);
    const len = Math.min(stat.size, 65536 * 4);
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, 0);
    return sizeFromBuffer(buf);
  } catch {
    return null;
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch { /* ignore */ }
  }
}

function sizeFromBuffer(b) {
  if (b.length >= 24 && b.readUInt32BE(0) === 0x89504e47 && b.toString('ascii', 12, 16) === 'IHDR') {
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), type: 'png' };
  }
  if (b.length >= 10 && b.toString('ascii', 0, 3) === 'GIF') {
    return { width: b.readUInt16LE(6), height: b.readUInt16LE(8), type: 'gif' };
  }
  if (b.length >= 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const kind = b.toString('ascii', 12, 16);
    if (kind === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff, type: 'webp' };
    if (kind === 'VP8L') {
      const bits = b.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1, type: 'webp' };
    }
    if (kind === 'VP8X') {
      return { width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)), type: 'webp' };
    }
    return null;
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1];
      if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01 || marker === 0xff) { i += marker === 0xff ? 1 : 2; continue; }
      const size = b.readUInt16BE(i + 2);
      const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
      if (isFrame) return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5), type: 'jpeg' };
      i += 2 + size;
    }
  }
  return null;
}

// ---------------------------------------------------------------- silences

function commentText(c) {
  const raw = typeof c === 'string' ? c : (c && (c.text ?? c.value ?? c.content)) || '';
  return String(raw).replace(/^\s*(?:<!--|\/\*)/, '').replace(/(?:-->|\*\/)\s*$/, '');
}

function commentLines(c) {
  const line = typeof c === 'object' && c ? (c.line ?? c.startLine ?? 1) : 1;
  const text = commentText(c);
  const endLine = typeof c === 'object' && c && c.endLine ? c.endLine : line + (text.match(/\n/g) || []).length;
  return { line, endLine };
}

function commentsOf(item) {
  if (item.comments && item.comments.length) return item.comments;
  if (item.root) return [...walk(item.root)].filter((n) => n.type === 'comment');
  return [];
}

// Silence entries for one parsed page or sheet:
// { rule, reason, file, from, to } where from and to are the covered lines (inclusive).
export function collectSilences(item) {
  if (!item) return [];
  const tag = loadProduct().silenceTag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('(?:^|[\\s])' + tag + '\\s*:\\s*([a-z0-9][a-z0-9-]*(?:\\s*,\\s*[a-z0-9][a-z0-9-]*)*)\\s*(?:\\|\\s*([^\\n]*))?', 'i');
  const isHtml = Boolean(item.root);
  const els = isHtml ? elementsOf(item.root) : null;
  const out = [];
  for (const c of commentsOf(item)) {
    const m = re.exec(commentText(c));
    if (!m) continue;
    const { line, endLine } = commentLines(c);
    let from = line;
    let to = endLine;
    if (isHtml) {
      const same = els.find((e) => e.line >= line && e.line <= endLine);
      const next = same || els.find((e) => e.line === endLine + 1) || els.find((e) => e.line > endLine);
      if (next) { from = Math.min(line, next.line); to = Math.max(endLine, next.endLine || next.line); }
    } else {
      const rules = item.rules || [];
      const inside = rules.filter((r) => r.line <= line && (r.endLine || r.line) >= endLine).sort((a, b) => (b.line - a.line))[0];
      const next = inside || rules.filter((r) => r.line >= line).sort((a, b) => a.line - b.line)[0];
      if (next) { from = Math.min(line, next.line); to = Math.max(endLine, next.endLine || next.line); }
    }
    const reason = (m[2] || '').trim();
    for (const id of m[1].split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)) {
      out.push({ rule: id, reason, file: item.path, from, to });
    }
  }
  return out;
}

// findings carry a final tier by now. Marks silenced ones (suggestions only) and queues refusal notes
// on ctx.notes for silences that name a block rule. Returns the same findings, marked.
export function applySilences(findings, ctx) {
  const reg = new Map(ctx.registry.rules.map((r) => [r.id, r]));
  const root = ctx.root;
  const rel = (f) => (f ? toPosix(path.relative(root, f)) : '');
  const quiet = (ctx.design && ctx.design.quiet) || [];
  const inline = ctx.silences || [];
  const refused = new Set();
  const note = (id, message, file) => {
    const key = id + '|' + message + '|' + (file || '');
    if (refused.has(key)) return;
    refused.add(key);
    ctx.notes = ctx.notes || [];
    if (!ctx.notes.some((n) => n.id === id && n.message === message)) ctx.notes.push({ id, message, file });
  };
  const used = new Set();
  const touched = new Set();
  for (const f of findings) {
    f.silenced = false;
    let hit = null;
    for (const s of inline) {
      if (s.rule !== f.rule || path.resolve(s.file) !== path.resolve(f.file || '')) continue;
      if (f.line >= s.from && f.line <= s.to) { hit = s; break; }
    }
    if (!hit) {
      for (const q of quiet) {
        if (q.rule !== f.rule) continue;
        if (q.where === '*' || !f.file || matchesGlob(q.where, rel(f.file))) { hit = q; break; }
      }
    }
    if (!hit) continue;
    touched.add(hit);
    if (f.tier === 'block') continue;
    f.silenced = true;
    used.add(hit);
  }
  const attempts = [
    ...inline.map((s) => ({ s, where: rel(s.file) + ':' + s.from })),
    ...quiet.map((s) => ({ s, where: 'quiet list' })),
  ];
  const active = ctx.activeRuleIds;
  for (const { s, where } of attempts) {
    const meta = reg.get(s.rule);
    if (meta && meta.tier === 'block' && !used.has(s)) {
      note('tool-silence-refused', s.rule + ' is a block and cannot be silenced (' + where + ')', s.file);
    } else if (where !== 'quiet list' && !touched.has(s) && (!meta || meta.tier !== 'block') && (!active || !meta || active.has(s.rule))) {
      note('tool-silence-unused', ctx.product.silenceTag + ' ' + s.rule + ' at ' + where + ' matched nothing; remove it', s.file);
    }
  }
  return findings;
}

// ---------------------------------------------------------------- context

function listFiles(startPaths, { ignore, skipNames }) {
  const out = new Set();
  const visit = (abs, base) => {
    let stat;
    try { stat = fs.statSync(abs); } catch { return; }
    if (stat.isDirectory()) {
      for (const name of fs.readdirSync(abs).sort()) {
        if (skipNames.has(name)) continue;
        const child = path.join(abs, name);
        if (ignore.some((g) => matchesGlob(g, toPosix(path.relative(base, child))))) continue;
        visit(child, base);
      }
    } else if (/\.(html?|css)$/i.test(abs)) {
      out.add(abs);
    }
  };
  for (const p of startPaths) {
    let isDir = false;
    try { isDir = fs.statSync(p).isDirectory(); } catch { /* reported by caller */ }
    visit(p, isDir ? p : path.dirname(p));
  }
  return [...out];
}

function commonParent(paths) {
  const dirs = paths.map((p) => {
    try { return fs.statSync(p).isDirectory() ? p : path.dirname(p); } catch { return path.dirname(p); }
  });
  let cur = dirs[0].split(path.sep);
  for (const d of dirs.slice(1)) {
    const parts = d.split(path.sep);
    let i = 0;
    while (i < cur.length && i < parts.length && cur[i] === parts[i]) i++;
    cur = cur.slice(0, i);
  }
  return cur.join(path.sep) || path.sep;
}

function readText(file) {
  const t = fs.readFileSync(file, 'utf8');
  return t.charCodeAt(0) === 0xfeff ? t.slice(1) : t;
}

// options: design (file), noDesign, ownerFile, baselineFile, entry, ignore (list), today (YYYY-MM-DD, for tests).
export function buildContext({ paths = [], options = {} } = {}) {
  const product = loadProduct();
  const registry = loadRegistry();
  const notes = [];
  const addNote = (id, message, file) => notes.push({ id, message, file });

  let abs = paths.map((p) => path.resolve(p));
  // A scan path that holds the project folder and names a publish folder scans that folder instead.
  if (!options.noDesign) {
    abs = abs.map((p) => {
      try {
        if (!fs.statSync(p).isDirectory()) return p;
        const df = path.join(p, product.projectDir, product.designData);
        if (!fs.existsSync(df)) return p;
        const data = loadJSONFile(df);
        const pub = data && data.project && typeof data.project.publishDir === 'string' ? data.project.publishDir.trim() : '';
        if (!pub) return p;
        const target = path.resolve(p, pub);
        if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) return p;
        addNote('tool-publish-dir', 'scanning ' + toPosix(path.relative(p, target) || '.') + ' because project.publishDir is set', df);
        return target;
      } catch { return p; }
    });
  }
  const root = abs.length ? commonParent(abs) : os.tmpdir();
  const ignore = Array.isArray(options.ignore) ? options.ignore : [];
  const skipNames = new Set(['node_modules', '.git', product.projectDir]);
  const files = abs.length ? listFiles(abs, { ignore, skipNames }) : [];
  files.sort((a, b) => a.localeCompare(b));

  const docs = [];
  const sheets = [];
  const parsedByPath = new Map();
  const absentOnDisk = new Set();

  const parseSheet = (file, text, extra = {}) => {
    const sheet = parseCSS(text, { path: file, ...extra });
    sheet.path = file;
    for (const e of sheet.errors || []) {
      const msg = typeof e === 'string' ? e : (e && e.message) || 'CSS parse problem';
      addNote('tool-parse-error', msg + (e && e.line ? ' (line ' + e.line + ')' : ''), file);
    }
    return sheet;
  };

  for (const file of files) {
    let text;
    try { text = readText(file); } catch (e) {
      addNote('tool-parse-error', 'cannot read file: ' + e.message, file);
      continue;
    }
    try {
      if (/\.css$/i.test(file)) {
        const sheet = parseSheet(file, text);
        sheets.push(sheet);
        parsedByPath.set(path.resolve(file), sheet);
      } else {
        const doc = parseHTML(text, { path: file });
        doc.path = file;
        docs.push(doc);
        parsedByPath.set(path.resolve(file), doc);
      }
    } catch (e) {
      addNote('tool-parse-error', 'parser failed: ' + (e && e.message ? e.message : String(e)), file);
    }
  }

  // Inline style blocks become sheets owned by their page (same path, lines kept in page numbering).
  const inlineSheets = new Map();
  for (const doc of docs) {
    const list = [];
    for (const st of doc.styles || []) {
      try {
        const sheet = parseSheet(doc.path, st.text || '', { lineOffset: (st.line || 1) - 1 });
        sheet.inline = true;
        sheet.owner = doc.path;
        list.push(sheet);
      } catch (e) {
        addNote('tool-parse-error', 'inline style failed: ' + (e && e.message ? e.message : String(e)), doc.path);
      }
    }
    inlineSheets.set(doc, list);
    for (const s of list) sheets.push(s);
  }

  // ---- owner, design, baseline, words
  let owner = null;
  if (options.ownerFile === 'none') owner = null;
  else if (options.ownerFile) owner = loadOwner(options.ownerFile);
  else {
    const def = ownerFilePath();
    if (fs.existsSync(def)) {
      try { owner = loadOwner(def); } catch (e) { addNote('tool-parse-error', 'owner file ignored: ' + e.message, def); }
    }
  }

  let design = null;
  let designFile = null;
  let designError = null;
  const tryLoad = (file) => {
    try {
      design = loadDesign(file, { owner, allowMarkers: Boolean(options.allowMarkers) });
      designFile = file;
    } catch (e) {
      designError = { message: (e && e.message) || String(e), key: (e && e.key) || '', file };
    }
  };
  if (options.noDesign) {
    addNote('tool-no-design', 'design data ignored (--no-design); design-dependent rules are skipped or downgraded');
  } else if (options.design) {
    tryLoad(path.resolve(options.design));
  } else {
    const found = findDesign(root);
    if (found) tryLoad(found);
    else addNote('tool-no-design', 'no design data found; design-dependent rules are skipped or downgraded');
  }

  const baseline = loadBaseline(options.baselineFile);
  const words = loadWordlists();
  const today = options.today || new Date().toISOString().slice(0, 10);
  for (const [name, data] of [['baseline', baseline], ['word lists', words]]) {
    if (!data || !data.checked) continue;
    const age = daysBetween(data.checked, today);
    if (age !== null && age > STALE_DAYS) addNote('tool-stale-data', name + ' were checked ' + data.checked + ' (' + age + ' days ago); recheck before relying on them');
  }

  // ---- references and files
  const isRemote = (href) => /^(?:https?:)?\/\//i.test(String(href || '').trim());
  const resolveRef = (from, href) => {
    const raw = String(href || '').trim();
    if (!raw || raw.startsWith('#') || isRemote(raw) || /^[a-z][a-z0-9+.-]*:/i.test(raw)) return null;
    let clean = raw.split('#')[0].split('?')[0];
    if (!clean) return null;
    try { clean = decodeURIComponent(clean); } catch { /* keep raw */ }
    if (clean.startsWith('/')) return path.join(root, clean);
    return path.resolve(path.dirname(from || root), clean);
  };

  const sizeCache = new Map();
  const fileSize = (p) => {
    if (!sizeCache.has(p)) {
      let n = 0;
      try { n = fs.statSync(p).size; } catch { n = 0; }
      sizeCache.set(p, n);
    }
    return sizeCache.get(p);
  };
  const imgCache = new Map();
  const imageSizeCached = (p) => {
    if (!imgCache.has(p)) imgCache.set(p, imageSize(p));
    return imgCache.get(p);
  };

  const linkedCache = new Map();
  const loadLinkedSheet = (file) => {
    const key = path.resolve(file);
    if (parsedByPath.has(key) && !parsedByPath.get(key).root) return parsedByPath.get(key);
    if (absentOnDisk.has(key) || linkedCache.has(key)) return linkedCache.get(key) || null;
    try {
      const sheet = parseSheet(key, readText(key));
      sheet.contextOnly = true;
      linkedCache.set(key, sheet);
      return sheet;
    } catch {
      absentOnDisk.add(key);
      return null;
    }
  };

  const sheetsFor = (doc) => {
    if (!doc) return [];
    const out = [];
    const seen = new Set();
    const addFile = (file, depth) => {
      const key = path.resolve(file);
      if (seen.has(key) || depth > 4) return;
      const sheet = loadLinkedSheet(key);
      if (!sheet) return;
      seen.add(key);
      out.push(sheet);
      for (const imp of sheet.imports || []) {
        const href = typeof imp === 'string' ? imp : imp && (imp.href || imp.url || imp.path);
        const target = href && resolveRef(key, String(href).replace(/^url\(|\)$|^['"]|['"]$/g, ''));
        if (target) addFile(target, depth + 1);
      }
    };
    for (const l of doc.links || []) {
      if (!/(^|\s)stylesheet(\s|$)/i.test(l.rel || '')) continue;
      const target = resolveRef(doc.path, l.href);
      if (target) addFile(target, 0);
    }
    return [...out, ...(inlineSheets.get(doc) || [])];
  };

  const localScripts = (doc) => {
    const out = [];
    for (const s of (doc && doc.scripts) || []) {
      if (s.src) {
        const target = resolveRef(doc.path, s.src);
        if (!target || !fs.existsSync(target)) continue;
        try { out.push({ path: target, text: readText(target), src: s.src, inline: false }); } catch { /* skip */ }
      } else if (s.text) {
        out.push({ path: doc.path, text: s.text, src: null, inline: true });
      }
    }
    return out;
  };

  const siteFile = (name) => {
    const p = path.join(root, name);
    if (!fs.existsSync(p)) return null;
    try { return { path: p, text: readText(p) }; } catch { return null; }
  };

  let entryDoc = null;
  if (options.entry) {
    const want = path.resolve(options.entry);
    entryDoc = docs.find((d) => path.resolve(d.path) === want)
      || docs.find((d) => path.resolve(root, options.entry) === path.resolve(d.path)) || null;
  }
  if (!entryDoc) entryDoc = docs.find((d) => path.resolve(d.path) === path.resolve(root, 'index.html')) || docs[0] || null;

  const ctx = {
    root,
    docs,
    sheets,
    sheetsFor,
    design,
    designFile,
    designError,
    owner,
    product,
    registry,
    baseline,
    words,
    options,
    entryDoc,
    fileSize,
    imageSize: imageSizeCached,
    resolveRef,
    isRemote,
    siteFiles: { llms: siteFile('llms.txt'), robots: siteFile('robots.txt'), sitemap: siteFile('sitemap.xml') },
    localScripts,
    notes,
    silences: [],
  };
  for (const item of [...docs, ...sheets]) {
    try { ctx.silences.push(...collectSilences(item)); } catch { /* a bad comment never stops a scan */ }
  }
  return ctx;
}
