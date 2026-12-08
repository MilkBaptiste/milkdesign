// 3G_rules-copy.mjs
// Purpose: the 7 "copy" rules: placeholder text, unproven proof, long dashes, filler, vague buttons, generic headings, credential lead lines.
// Copyright 2026 Malik Baptiste. MIT License.
//
// All six are file rules. A page is read text node by text node so findings carry the real line.
// Sheets are only read by copy-dash (CSS content strings); every other rule ignores them.
// Word lists come from ctx.words at call time. Characters outside ASCII are built with String.fromCharCode.

import { firstScene, wordCount, normalizeText, findPhones } from './3E_context.mjs';

const EN = String.fromCharCode(0x2013);
const EM = String.fromCharCode(0x2014);
const DASHES = new RegExp('[' + EN + EM + ']', 'g');
const DASH_TEST = new RegExp('[' + EN + EM + ']');
const STAR_RUN = new RegExp('(?:[' + String.fromCharCode(0x2605, 0x2606, 0x2B50, 0x272D, 0x2729) + ']\\s*){3,}');

// ---------------------------------------------------------------- shared helpers

function list(v) {
  return Array.isArray(v) ? v : [];
}

function isDoc(item) {
  return Boolean(item && item.root);
}

function* walk(node) {
  if (!node) return;
  yield node;
  for (const c of node.children || []) yield* walk(c);
}

function kids(node) {
  return (node.children || []).filter((c) => c.type === 'element');
}

const SKIP_TAGS = new Set(['script', 'style', 'template', 'noscript', 'head']);
const DISPLAY_NONE = /(?:^|;)\s*display\s*:\s*none\b/i;

function hiddenEl(n) {
  const a = n.attrs || {};
  return a.hidden !== undefined || (a.style && DISPLAY_NONE.test(a.style));
}

// Text nodes a reader would meet: [{ node, parent, text, line }]. The page title is included.
function textNodes(doc) {
  const out = [];
  const visit = (n) => {
    if (n.type === 'text') {
      if (/\S/.test(n.text)) out.push({ node: n, parent: n.parent, text: n.text, line: n.line });
      return;
    }
    if (n.type !== 'element') return;
    if (n.tag !== '#root' && (SKIP_TAGS.has(n.tag) || hiddenEl(n))) return;
    for (const c of n.children) visit(c);
  };
  visit(doc.root);
  for (const el of doc.elements || []) {
    if (el.tag === 'title' && !hasAncestorTag(el, 'svg')) {
      for (const c of el.children) if (c.type === 'text' && /\S/.test(c.text)) out.push({ node: c, parent: el, text: c.text, line: c.line });
    }
  }
  return out;
}

function hasAncestorTag(node, tag) {
  for (let p = node.parent; p; p = p.parent) if (p.tag === tag) return true;
  return false;
}

function lineAt(startLine, text, index) {
  const before = text.slice(0, index);
  return startLine + (before.match(/\r\n|\n|\r/g) || []).length;
}

// Same length as the input, so indexes stay valid: curly quotes become plain, nbsp becomes a space.
const CURLY = new RegExp('[' + String.fromCharCode(0x2018, 0x2019, 0x201a) + ']', 'g');
const NBSP = new RegExp(String.fromCharCode(0xa0), 'g');

function plainQuotes(s) {
  return String(s).replace(CURLY, "'").replace(NBSP, ' ');
}

function inProof(node) {
  for (let p = node; p; p = p.parent) if (p.attrs && p.attrs['data-proof'] !== undefined) return true;
  return false;
}

// Attribute values worth reading as copy, with their line.
const COPY_ATTRS = ['alt', 'title', 'aria-label'];

function attrValues(doc) {
  const out = [];
  for (const el of doc.elements || []) {
    if (el.tag === 'script' || el.tag === 'style') continue;
    for (const a of COPY_ATTRS) {
      const v = el.attrs && el.attrs[a];
      if (typeof v === 'string' && v.trim()) out.push({ el, attr: a, value: v, line: (el.attrPos && el.attrPos[a] && el.attrPos[a].line) || el.line });
    }
    if (el.tag === 'meta' && typeof el.attrs.content === 'string' && el.attrs.content.trim()) {
      out.push({ el, attr: 'content', value: el.attrs.content, line: (el.attrPos && el.attrPos.content && el.attrPos.content.line) || el.line });
    }
  }
  return out;
}

function compile(entry, flags = 'i') {
  let src = String(entry);
  let f = flags;
  if (src.startsWith('=')) {
    src = src.slice(1);
    f = f.replace('i', '');
  }
  try {
    return new RegExp(src, f);
  } catch {
    return null;
  }
}

function escapeRe(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function snippet(text, index, length) {
  const from = Math.max(0, index - 20);
  return text.slice(from, index + length + 20).replace(/\s+/g, ' ').trim().slice(0, 120);
}

// ---------------------------------------------------------------- copy-placeholder

const EXAMPLE_EMAIL = /[A-Za-z0-9._%+-]+@(?:example\.(?:com|net|org|edu|ca)|[A-Za-z0-9.-]+\.(?:example|test|invalid)|(?:your(?:domain|site|company|business|email)|domain|email|yourwebsite|website)\.(?:com|ca|net|org))\b/i;
const FAKE_PHONE = /(?<!\d)555[\s.-]?01\d\d(?!\d)/;

function checkPlaceholder(ctx, item) {
  if (!isDoc(item)) return [];
  const fixture = Boolean(ctx.design && ctx.design.project && ctx.design.project.fixture);
  const patterns = list(ctx.words && ctx.words.placeholderPatterns).map((p) => compile(p)).filter(Boolean);
  const out = [];
  const scan = (raw, startLine, where) => {
    const text = plainQuotes(raw);
    const firstHit = new Map();
    for (const re of patterns) {
      const m = re.exec(text);
      if (!m) continue;
      // one finding per sentence: the earliest pattern hit in each sentence wins
      const from = Math.max(text.lastIndexOf('. ', m.index), text.lastIndexOf('\n', m.index));
      const prev = firstHit.get(from);
      if (!prev || m.index < prev.index) firstHit.set(from, { index: m.index, text: m[0] });
    }
    for (const hit of firstHit.values()) {
      out.push({ file: item.path, line: lineAt(startLine, text, hit.index), message: 'Placeholder text left in ' + where + ': "' + hit.text.slice(0, 40) + '".', evidence: snippet(text, hit.index, hit.text.length) });
    }
    if (!fixture) {
      const e = EXAMPLE_EMAIL.exec(text);
      if (e) out.push({ file: item.path, line: lineAt(startLine, text, e.index), message: 'Example email address left in ' + where + ': ' + e[0] + '.', evidence: snippet(text, e.index, e[0].length) });
      const p = FAKE_PHONE.exec(text);
      if (p) out.push({ file: item.path, line: lineAt(startLine, text, p.index), message: 'Reserved fake phone number left in ' + where + ': ' + p[0] + '.', evidence: snippet(text, p.index, p[0].length) });
    }
  };
  for (const t of textNodes(item)) scan(t.text, t.line, 'visible text');
  for (const a of attrValues(item)) scan(a.value, a.line, 'the ' + a.attr + ' text');
  for (const el of item.elements || []) {
    if (el.tag !== 'a' || typeof el.attrs.href !== 'string') continue;
    const href = el.attrs.href.trim();
    if (/^mailto:/i.test(href) || /^tel:/i.test(href)) scan(href, (el.attrPos && el.attrPos.href && el.attrPos.href.line) || el.line, 'a link');
  }
  return dedupe(out);
}

function dedupe(out) {
  const seen = new Set();
  return out.filter((f) => {
    const k = f.line + '|' + f.message;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ---------------------------------------------------------------- copy-unproven

const REVIEW_WORDS = new Set(['review', 'reviews', 'testimonial', 'testimonials', 'rating', 'ratings']);
const ATTRIBUTION_WORDS = new Set(['author', 'attribution', 'byline', 'reviewer', 'cite']);
const RATING_TEXT = /(?<![\d.])[0-5](?:\.\d)?\s*(?:\/\s*5\b|out of 5\b|[- ]stars?\b)/i;

function classTokens(n) {
  return String((n.attrs && n.attrs.class) || '').toLowerCase().split(/\s+/).filter(Boolean);
}

function hasAttribution(bq) {
  for (const n of walk(bq)) {
    if (n.type !== 'element' || n === bq) continue;
    if (['cite', 'footer', 'figcaption'].includes(n.tag)) return true;
    if (classTokens(n).some((c) => c.split(/[^a-z0-9]+/).some((w) => ATTRIBUTION_WORDS.has(w)))) return true;
  }
  const p = bq.parent;
  return Boolean(p && p.tag === 'figure' && kids(p).some((k) => k.tag === 'figcaption'));
}

function attributionText(item, bq) {
  const parts = [];
  for (const n of walk(bq)) {
    if (n.type !== 'element' || n === bq) continue;
    if (['cite', 'footer', 'figcaption'].includes(n.tag) || classTokens(n).some((c) => c.split(/[^a-z0-9]+/).some((w) => ATTRIBUTION_WORDS.has(w)))) parts.push(item.textOf(n));
  }
  const p = bq.parent;
  if (p && p.tag === 'figure') for (const k of kids(p)) if (k.tag === 'figcaption') parts.push(item.textOf(k));
  return parts.join(' ');
}

function jsonHasKey(value, re) {
  if (Array.isArray(value)) return value.some((v) => jsonHasKey(v, re));
  if (value && typeof value === 'object') return Object.entries(value).some(([k, v]) => re.test(k) || jsonHasKey(v, re));
  return false;
}

// Stars, a rating number, rating classes, rating microdata or rating schema on the page make a quote a review claim.
function hasRatingEvidence(item, node) {
  const text = item.textOf(node);
  if (STAR_RUN.test(text) || RATING_TEXT.test(text)) return true;
  for (const n of walk(node)) {
    if (n.type !== 'element') continue;
    if (classTokens(n).some((c) => /(?:^|[^a-z])(?:stars?|rating|ratings)(?:[^a-z]|$)/.test(c))) return true;
    const prop = String((n.attrs && n.attrs.itemprop) || '').toLowerCase();
    if (/rating/.test(prop)) return true;
  }
  return (item.jsonld || []).some((j) => j && j.data && jsonHasKey(j.data, /^(?:reviewRating|aggregateRating|ratingValue)$/));
}

// A quote signed with the owner's own name, the business name or any recorded fact value is not a customer claim.
function quoteNameIsOwn(ctx, item, bq) {
  const clean = (v) => normalizeText(String(v)).replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
  const who = clean(attributionText(item, bq));
  if (!who) return false;
  const known = new Set();
  for (const f of list(ctx.design && ctx.design.facts)) if (f && f.value) known.add(clean(f.value));
  if (ctx.design && ctx.design.project && ctx.design.project.name) known.add(clean(ctx.design.project.name));
  for (const k of known) {
    if (k.length >= 3 && (who.includes(k) || (who.length >= 3 && k.includes(who)))) return true;
  }
  return false;
}

function proofIds(ctx) {
  const ids = new Set();
  for (const p of list(ctx.design && ctx.design.proof)) if (p && p.id) ids.add(String(p.id));
  for (const f of list(ctx.design && ctx.design.facts)) if (f && f.id) ids.add(String(f.id));
  return ids;
}

function nearestProof(node) {
  for (let p = node; p; p = p.parent) if (p.attrs && p.attrs['data-proof'] !== undefined) return p;
  return null;
}

function checkUnproven(ctx, item) {
  if (!isDoc(item)) return [];
  const hasDesign = Boolean(ctx.design);
  const ids = proofIds(ctx);
  const cands = [];
  const add = (node, line, message, extra = {}) => cands.push({ node, line, message, ...extra });
  for (const el of item.elements || []) {
    if (el.tag === 'blockquote' && hasAttribution(el)) add(el, el.line, 'A quote with a name attached has no proof record.', { quote: true });
    else if (classTokens(el).some((c) => c.split(/[^a-z0-9]+/).some((w) => REVIEW_WORDS.has(w)))) add(el, el.line, 'A review, testimonial or rating block has no proof record.');
  }
  for (const t of textNodes(item)) {
    if (!t.parent || t.parent.tag === 'title') continue;
    const star = STAR_RUN.exec(t.text);
    const rate = RATING_TEXT.exec(t.text);
    if (star) add(t.parent, lineAt(t.line, t.text, star.index), 'A run of star symbols claims a rating with no proof record.');
    else if (rate) add(t.parent, lineAt(t.line, t.text, rate.index), 'A rating number ("' + rate[0].trim() + '") has no proof record.');
  }
  // keep only the outermost candidate in any nest
  const nodes = new Set(cands.map((c) => c.node));
  const kept = cands.filter((c) => {
    for (let p = c.node.parent; p; p = p.parent) if (nodes.has(p)) return false;
    return true;
  });
  const out = [];
  const seen = new Set();
  for (const c of kept) {
    const key = c.line + '|' + c.message;
    if (seen.has(key)) continue;
    seen.add(key);
    const holder = nearestProof(c.node);
    if (holder) {
      if (!hasDesign) continue;
      const id = String(holder.attrs['data-proof'] || '').trim();
      if (id && ids.has(id)) continue;
      out.push({ file: item.path, line: c.line, message: 'data-proof "' + id + '" is not an id in the proof or facts lists.', evidence: item.textOf(c.node).slice(0, 100), downgrade: !hasDesign });
    } else {
      if (c.quote && !hasRatingEvidence(item, c.node)) {
        if (quoteNameIsOwn(ctx, item, c.node)) continue;
        out.push({ file: item.path, line: c.line, message: 'A quote with a name attached has no proof record; add it to proof with kind: statement.', evidence: item.textOf(c.node).slice(0, 100), downgrade: true });
        continue;
      }
      out.push({ file: item.path, line: c.line, message: c.message, evidence: item.textOf(c.node).slice(0, 100), downgrade: !hasDesign });
    }
  }
  // hero stat strips: three or four numeric siblings in the first scene
  const scene = firstScene(item);
  if (scene) {
    const factValues = list(ctx.design && ctx.design.facts).map((f) => normalizeText(f.value)).filter(Boolean);
    const numeric = /^[+$]?\d[\d,.]*\s*(?:[kKmMbB]\b|%|\+|x\b)?/;
    for (const top of scene.nodes) {
      for (const parent of walk(top)) {
        if (parent.type !== 'element') continue;
        const k = kids(parent).filter((c) => !['script', 'style', 'template'].includes(c.tag));
        if (k.length < 3 || k.length > 4) continue;
        const texts = k.map((c) => item.textOf(c));
        if (!texts.every((t) => t && numeric.test(t) && wordCount(t) <= 10 && findPhones(t).length === 0)) continue;
        if (texts.some((t) => factValues.some((f) => normalizeText(t).includes(f)))) continue;
        if (inProof(parent)) continue;
        out.push({ file: item.path, line: parent.line, message: 'A strip of ' + k.length + ' big numbers: each one is a claim that needs a source.', evidence: texts.join(' | ').slice(0, 100), downgrade: true });
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- copy-dash

function maskFacts(text, ctx) {
  let t = text;
  for (const f of list(ctx.design && ctx.design.facts)) {
    const v = f && f.value ? String(f.value) : '';
    if (v && DASH_TEST.test(v) && t.includes(v)) t = t.split(v).join(' '.repeat(v.length));
  }
  return t;
}

function dashFindings(text, startLine, file, where, ctx) {
  const masked = maskFacts(text, ctx);
  const out = [];
  DASHES.lastIndex = 0;
  const m = DASHES.exec(masked);
  if (!m) return out;
  const count = (masked.match(DASHES) || []).length;
  out.push({ file, line: lineAt(startLine, masked, m.index), message: 'Long dash in ' + where + (count > 1 ? ' (' + count + ' in this piece of text)' : '') + '.', evidence: snippet(text, m.index, 1) });
  return out;
}

function checkDash(ctx, item) {
  const out = [];
  if (isDoc(item)) {
    for (const t of textNodes(item)) {
      if (inProof(t.node)) continue;
      out.push(...dashFindings(t.text, t.line, item.path, t.parent && t.parent.tag === 'title' ? 'the page title' : 'visible text', ctx));
    }
    for (const a of attrValues(item)) {
      if (inProof(a.el)) continue;
      out.push(...dashFindings(a.value, a.line, item.path, 'the ' + a.attr + ' text', ctx));
    }
    return out;
  }
  for (const rule of (item && item.rules) || []) {
    for (const d of rule.decls) {
      if (d.prop !== 'content') continue;
      const v = String(d.value);
      if (DASHES.test(v) || /\\0*(?:2013|2014)(?![0-9a-f])/i.test(v)) {
        DASHES.lastIndex = 0;
        out.push({ file: item.path, line: d.line, col: d.col, message: 'Long dash in CSS content.', evidence: ('content: ' + v).slice(0, 120) });
      }
      DASHES.lastIndex = 0;
    }
  }
  return out;
}

// ---------------------------------------------------------------- copy-filler

function checkFiller(ctx, item) {
  if (!isDoc(item)) return [];
  const words = ctx.words || {};
  const buzz = list(words.buzzwords).map((w) => ({ label: w, re: new RegExp('(?<![A-Za-z0-9-])' + escapeRe(w) + '(?![A-Za-z0-9-])', 'gi') }));
  const stock = list(words.stockPhrases).map((p) => ({ label: p, re: compile(p, 'gi') })).filter((x) => x.re);
  const rebut = list(words.rebuttalPatterns).map((p) => ({ label: p, re: compile(p, 'gi') })).filter((x) => x.re);
  const tally = new Map();
  const note = (key, label, line, min) => {
    const hit = tally.get(key) || { label, count: 0, line, min };
    hit.count++;
    tally.set(key, hit);
  };
  for (const t of textNodes(item)) {
    if (inProof(t.node) || (t.parent && t.parent.tag === 'title')) continue;
    const text = plainQuotes(t.text);
    for (const group of [{ kind: 'w', items: buzz, min: 1 }, { kind: 's', items: stock, min: 1 }, { kind: 'r', items: rebut, min: 2 }]) {
      for (const { label, re } of group.items) {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(text))) {
          if (m[0] === '') { re.lastIndex++; continue; }
          note(group.kind + '|' + label, m[0].trim().toLowerCase().slice(0, 60), lineAt(t.line, text, m.index), group.min);
        }
      }
    }
  }
  const out = [];
  for (const hit of tally.values()) {
    if (hit.count < hit.min) continue;
    out.push({ file: item.path, line: hit.line, message: '"' + hit.label + '" appears ' + hit.count + (hit.count === 1 ? ' time' : ' times') + '; say something concrete instead.', evidence: hit.label });
  }
  return out;
}

// ---------------------------------------------------------------- copy-vague-action

function plainWords(s) {
  return String(s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim();
}

function checkVagueAction(ctx, item) {
  if (!isDoc(item)) return [];
  const vague = new Set(list(ctx.words && ctx.words.vagueActions).map(plainWords));
  const out = [];
  for (const el of item.elements || []) {
    const a = el.attrs || {};
    const type = String(a.type || '').toLowerCase();
    let label = null;
    if (el.tag === 'button') label = item.textOf(el);
    else if (el.tag === 'input' && (type === 'submit' || type === 'button')) label = a.value || '';
    else if (a.role && a.role.toLowerCase() === 'button') label = item.textOf(el);
    else if (el.tag === 'a' && String(a.class || '').toLowerCase().split(/[^a-z0-9]+/).some((w) => ['button', 'btn', 'cta'].includes(w))) label = item.textOf(el);
    if (label === null) continue;
    const norm = plainWords(label);
    if (norm && vague.has(norm)) out.push({ file: item.path, line: el.line, col: el.col, message: '"' + label.trim() + '" does not say what happens next.', evidence: label.trim().slice(0, 60) });
  }
  return out;
}

// ---------------------------------------------------------------- copy-generic-heading

function checkGenericHeading(ctx, item) {
  if (!isDoc(item)) return [];
  const generic = new Set(list(ctx.words && ctx.words.genericHeadings).map(plainWords));
  const out = [];
  for (const h of item.headings || []) {
    if (h.level !== 2) continue;
    const norm = plainWords(h.text);
    if (norm && generic.has(norm)) out.push({ file: item.path, line: h.node.line, col: h.node.col, message: 'The heading "' + h.text + '" could belong to any business.', evidence: h.text.slice(0, 60) });
  }
  return out;
}

// ---------------------------------------------------------------- copy-credential-template

function checkCredentialTemplate(ctx, item) {
  if (!isDoc(item) || !item.isPage) return [];
  const scene = firstScene(item);
  if (!scene) return [];
  const patterns = list(ctx.words && ctx.words.credentialPatterns).map((p) => compile(p)).filter(Boolean);
  if (!patterns.length) return [];
  const els = [];
  for (const top of scene.nodes) for (const n of walk(top)) if (n.type === 'element') els.push(n);
  // A short label ("REPORT CARD") can be the first paragraph, so the first two paragraphs and the first 40+ character one all count.
  const paras = els.filter((n) => n.tag === 'p');
  const longFirst = paras.find((n) => item.textOf(n).replace(/\s+/g, ' ').trim().length >= 40);
  const targets = [...new Set([els.find((n) => n.tag === 'h1'), ...paras.slice(0, 2), longFirst].filter(Boolean))];
  const out = [];
  for (const el of targets) {
    const text = plainQuotes(item.textOf(el)).replace(/\s+/g, ' ').trim();
    for (const re of patterns) {
      const m = re.exec(text);
      if (!m) continue;
      out.push({ file: item.path, line: el.line, col: el.col, message: 'The ' + (el.tag === 'h1' ? 'headline' : 'first paragraph') + ' is a credential sentence; years belong in proof.', evidence: text.slice(0, 100) });
      break;
    }
  }
  return out;
}

// ---------------------------------------------------------------- export

export const rules = [
  { id: 'copy-placeholder', check: checkPlaceholder },
  { id: 'copy-unproven', check: checkUnproven },
  { id: 'copy-dash', check: checkDash },
  { id: 'copy-filler', check: checkFiller },
  { id: 'copy-vague-action', check: checkVagueAction },
  { id: 'copy-generic-heading', check: checkGenericHeading },
  { id: 'copy-credential-template', check: checkCredentialTemplate },
];
