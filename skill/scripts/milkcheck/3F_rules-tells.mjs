// 3F_rules-tells.mjs
// Purpose: the 22 "tells" rules, the visual habits that make a site look like a template.
// Copyright 2026 Malik Baptiste. MIT License.
//
// Site rules read every sheet in ctx.sheets (inline style blocks included, with page line numbers).
// File rules read one page and the sheets it links (ctx.sheetsFor). Sheets passed to a file rule are ignored.
// Word lists come from ctx.words at call time. Findings that lean on a cascade estimate set downgrade.

import { allDecls, buildVarIndex, resolveVar, parseLength, computeSimple, matchesSimple } from './3C_css.mjs';
import { parseColor, toOklch, hueBand, isChromatic, deltaE2000, extractColors, parseGradient, parseShadow } from './3D_color.mjs';
import { firstScene, wordCount, normalizeText } from './3E_context.mjs';

// ---------------------------------------------------------------- shared helpers

const siteCache = new WeakMap();

function site(ctx) {
  let s = siteCache.get(ctx);
  if (!s || s.sheets !== ctx.sheets) {
    const sheets = ctx.sheets || [];
    const decls = allDecls(sheets);
    const index = buildVarIndex(sheets);
    s = { sheets, decls, index, val: (d) => resolveVar(d.value, index) };
    siteCache.set(ctx, s);
  }
  return s;
}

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

function elementsOf(doc) {
  const out = [];
  for (const n of walk(doc.root)) if (n.type === 'element' && n.tag !== '#root') out.push(n);
  return out;
}

function kids(node) {
  return (node.children || []).filter((c) => c.type === 'element');
}

function classWords(node) {
  return String((node.attrs && node.attrs.class) || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

function hasAncestor(node, test) {
  for (let p = node.parent; p; p = p.parent) if (p.type === 'element' && test(p)) return true;
  return false;
}

function first(a) {
  return a.length ? a[0] : null;
}

// Balanced "name( ... )" pieces found in text. The name is matched as a whole word.
function calls(text, nameRe) {
  const out = [];
  const re = new RegExp('(?<![\\w-])(?:' + nameRe + ')\\(', 'gi');
  let m;
  const src = String(text);
  while ((m = re.exec(src))) {
    let depth = 1;
    let i = m.index + m[0].length;
    while (i < src.length && depth > 0) {
      if (src[i] === '(') depth++;
      else if (src[i] === ')') depth--;
      i++;
    }
    if (depth !== 0) break;
    out.push({ text: src.slice(m.index, i), inner: src.slice(m.index + m[0].length, i - 1) });
    re.lastIndex = i;
  }
  return out;
}

function gradientsIn(text) {
  return calls(text, '(?:repeating-)?(?:linear|radial|conic)-gradient').map((c) => c.text);
}

function tokenColors(ctx) {
  const t = (ctx.design && ctx.design.tokens && ctx.design.tokens.color) || {};
  return Object.values(t).map((v) => parseColor(String(v))).filter(Boolean);
}

function nearAny(color, colors, limit = 3) {
  return colors.some((c) => deltaE2000(color, c) <= limit);
}

function isVioletStop(c, minChroma = 0.08) {
  if (!c) return false;
  return toOklch(c).c >= minChroma && hueBand(c) === 'violet';
}

// Blue, cyan or pink stops: the usual partners of violet in a stock gradient.
function isPartnerStop(c) {
  if (!c) return false;
  const o = toOklch(c);
  if (o.c < 0.06) return false;
  if (o.h >= 175 && o.h < 265) return true;
  return o.l >= 0.6 && o.c >= 0.08 && (o.h >= 315 || o.h < 10);
}

function isBlueStop(c) {
  if (!c) return false;
  const o = toOklch(c);
  return o.c >= 0.06 && o.h >= 205 && o.h < 265;
}

function colorProp(prop, withCustom = false) {
  if (prop.startsWith('--')) return withCustom;
  return /color|background|border|outline|shadow|fill|stroke|filter|mask/.test(prop);
}

function evidenceOf(d, value) {
  return (d.prop + ': ' + String(value).replace(/\s+/g, ' ')).slice(0, 120);
}

function finding(d, message, extra = {}) {
  return { file: d.file, line: d.line, col: d.col, message, evidence: evidenceOf(d, d.value), ...extra };
}

// Pixel length of the first usable token, for radius and padding style values.
function pxTokens(value, base = {}) {
  return String(value).trim().split(/\s+/).map((t) => parseLength(t.replace(/\s*!important$/i, ''), base)).filter((n) => n !== null);
}

// ---------------------------------------------------------------- glow detection (used by two rules)

const glowCache = new WeakMap();

function targetNodes(ctx) {
  const nodes = [];
  for (const doc of ctx.docs || []) {
    if (!doc.isPage) continue;
    for (const el of elementsOf(doc)) if (el.tag === 'html' || el.tag === 'body' || el.tag === 'header') nodes.push(el);
    const scene = firstScene(doc);
    if (scene && scene.block) nodes.push(scene.block);
  }
  return nodes;
}

function findGlows(ctx) {
  const s = site(ctx);
  const hit = glowCache.get(s);
  if (hit) return hit;
  const out = [];
  const targets = targetNodes(ctx);
  const ruleHits = new Map();
  const onTarget = (rule) => {
    if (!ruleHits.has(rule)) {
      ruleHits.set(rule, rule.selectors.some((sel) => /^(:root|html|body|header)$/i.test(sel.trim()) || targets.some((n) => matchesSimple(sel, n))));
    }
    return ruleHits.get(rule);
  };
  for (const d of s.decls) {
    const value = s.val(d);
    if (d.prop === 'box-shadow' || d.prop === 'text-shadow') {
      for (const sh of parseShadow(value)) {
        if (sh.x === 0 && sh.y === 0 && sh.blur !== null && sh.blur >= 16 && sh.color && isChromatic(sh.color)) {
          out.push(finding(d, 'Colored glow: a centered shadow with a ' + sh.blur + 'px blur in a chromatic color.'));
          break;
        }
      }
    } else if (d.prop === 'filter' || d.prop === '-webkit-filter') {
      for (const c of calls(value, 'drop-shadow')) {
        const sh = parseShadow(c.inner)[0];
        if (sh && sh.x === 0 && sh.y === 0 && sh.blur !== null && sh.blur >= 16 && sh.color && isChromatic(sh.color)) {
          out.push(finding(d, 'Colored glow: drop-shadow with a ' + sh.blur + 'px blur in a chromatic color.'));
          break;
        }
      }
    } else if ((d.prop === 'background' || d.prop === 'background-image') && /radial-gradient/i.test(value)) {
      const glow = gradientsIn(value).map((g) => parseGradient(g)).find((g) => g && g.type === 'radial' && g.stops.some((st) => st.color && toOklch(st.color).c >= 0.08));
      if (glow && onTarget(d.rule)) out.push(finding(d, 'Colored radial glow on the page, header or first section.'));
    }
  }
  glowCache.set(s, out);
  return out;
}

// ---------------------------------------------------------------- tell-default-palette

function paletteGradient(value, tokens) {
  for (const g of gradientsIn(value)) {
    const p = parseGradient(g);
    if (!p) continue;
    const colors = p.stops.map((st) => st.color).filter(Boolean);
    const violet = colors.find((c) => isVioletStop(c));
    if (!violet) continue;
    if (!colors.some((c) => c !== violet && isPartnerStop(c))) continue;
    if (tokens.length && nearAny(violet, tokens)) continue;
    return g;
  }
  return null;
}

function checkDefaultPalette(ctx) {
  const s = site(ctx);
  const out = [];
  const tokens = tokenColors(ctx);
  for (const d of s.decls) {
    if (!colorProp(d.prop, true)) continue;
    const g = paletteGradient(s.val(d), tokens);
    if (g) out.push(finding(d, 'Violet gradient with a blue, cyan or pink stop: the stock generator gradient.', { evidence: g.replace(/\s+/g, ' ').slice(0, 120) }));
  }
  const defaults = list(ctx.words && ctx.words.frameworkDefaults).map((h) => parseColor(h)).filter(Boolean);
  if (defaults.length) {
    const hits = [];
    for (const d of s.decls) {
      if (!colorProp(d.prop, true)) continue;
      const lits = extractColors(d.value).map((x) => x.color).filter(Boolean);
      const hit = lits.find((c) => nearAny(c, defaults) && !(tokens.length && nearAny(c, tokens)));
      if (hit) hits.push(d);
    }
    if (hits.length >= 2) {
      out.push(finding(hits[0], hits.length + ' declarations use stock framework accent colors.'));
    }
  }
  return out;
}

// ---------------------------------------------------------------- tell-default-cluster

const ROOTISH = /^(:root|html)$/i;

function rootVars(ctx) {
  const s = site(ctx);
  const out = new Map();
  for (const [name, defs] of s.index.all) {
    const root = defs.filter((d) => (d.context || []).length === 0 && d.selectors.some((x) => ROOTISH.test(x.trim())));
    if (root.length) out.set(name.toLowerCase(), root[root.length - 1]);
  }
  return out;
}

function pick(ctx, tokenKeys, varNames) {
  const tokens = (ctx.design && ctx.design.tokens && ctx.design.tokens.color) || {};
  for (const k of tokenKeys) {
    if (tokens[k]) {
      const c = parseColor(String(tokens[k]));
      if (c) return { color: c, file: ctx.designFile || (ctx.entryDoc && ctx.entryDoc.path) || '', line: 1 };
    }
  }
  const vars = rootVars(ctx);
  const s = site(ctx);
  for (const n of varNames) {
    const def = vars.get(n);
    if (def) {
      const c = parseColor(resolveVar(def.value, s.index).trim());
      if (c) return { color: c, file: def.file, line: def.line };
    }
  }
  return null;
}

function displayFamily(ctx) {
  const type = (ctx.design && ctx.design.tokens && ctx.design.tokens.type) || {};
  const role = type.display || type.heading || type.headline;
  let fam = role && role.family ? String(role.family) : '';
  let where = { file: ctx.designFile || '', line: 1 };
  if (!fam) {
    const vars = rootVars(ctx);
    for (const n of ['--font-display', '--display', '--font-heading', '--heading', '--font-serif', '--font-title']) {
      const def = vars.get(n);
      if (def) {
        fam = def.value;
        where = { file: def.file, line: def.line };
        break;
      }
    }
  }
  if (!fam) return null;
  return { family: firstFamily(resolveVar(fam, site(ctx).index)), ...where };
}

function firstFamily(value) {
  const f = String(value).split(',')[0].trim().replace(/^["']|["']$/g, '').trim();
  return f;
}

function maxRadius(ctx) {
  const s = site(ctx);
  let best = 0;
  const tokenRadius = (ctx.design && ctx.design.tokens && ctx.design.tokens.radius) || [];
  for (const r of list(tokenRadius)) {
    const n = typeof r === 'number' ? r : pxTokens(String(r))[0];
    if (typeof n === 'number' && n > best) best = n;
  }
  for (const d of s.decls) {
    const isVar = /^--.*radius/i.test(d.prop);
    const isCard = d.prop === 'border-radius' && d.rule.selectors.some((x) => /card|tile|panel/i.test(x));
    if (!isVar && !isCard) continue;
    for (const n of pxTokens(s.val(d))) if (n > best) best = n;
  }
  return best;
}

function checkDefaultCluster(ctx) {
  const out = [];
  const s = site(ctx);
  const paper = pick(ctx, ['paper', 'bg', 'background', 'surface'], ['--paper', '--bg', '--background', '--surface', '--color-paper', '--color-bg', '--color-background']);
  const accent = pick(ctx, ['accent', 'primary', 'brand'], ['--accent', '--primary', '--brand', '--color-accent', '--color-primary']);
  const face = displayFamily(ctx);
  const serifs = list(ctx.words && ctx.words.clusterSerifs).map((x) => x.toLowerCase());
  const paperO = paper ? toOklch(paper.color) : null;
  const accentO = accent ? toOklch(accent.color) : null;

  // (a) warm paper, display serif from the list, clay accent
  if (paperO && accentO && face && paperO.l >= 0.93 && paperO.h >= 60 && paperO.h <= 100 && paperO.c >= 0.01 && paperO.c <= 0.04
      && serifs.includes(face.family.toLowerCase())
      && (hueBand(accent.color) === 'red' || hueBand(accent.color) === 'orange') && accentO.l >= 0.5 && accentO.l <= 0.65) {
    out.push({ file: paper.file, line: paper.line, message: 'Warm paper, a display serif (' + face.family + ') and a clay accent arrive together: a default look.', evidence: 'paper L ' + paperO.l.toFixed(2) + ', accent hue ' + accentO.h.toFixed(0) });
  }
  // (b) near-black paper, one loud accent, a glow
  if (paperO && accentO && paperO.l <= 0.2 && accentO.c >= 0.2 && findGlows(ctx).length) {
    out.push({ file: paper.file, line: paper.line, message: 'Near-black paper, one loud accent and a glow arrive together: a default look.', evidence: 'paper L ' + paperO.l.toFixed(2) + ', accent chroma ' + accentO.c.toFixed(2) });
  }
  // (c) rounded cards, soft gray shadow, violet-to-blue gradient
  if (maxRadius(ctx) >= 12) {
    let shadow = null;
    let grad = null;
    for (const d of s.decls) {
      const value = s.val(d);
      if (!shadow && d.prop === 'box-shadow') {
        const soft = parseShadow(value).find((sh) => !sh.inset && sh.blur !== null && sh.blur >= 8 && sh.color && toOklch(sh.color).c < 0.04);
        if (soft) shadow = d;
      }
      if (!grad && colorProp(d.prop, true) && gradientsIn(value).some((g) => {
        const p = parseGradient(g);
        if (!p) return false;
        const cs = p.stops.map((st) => st.color).filter(Boolean);
        return cs.some((c) => isVioletStop(c)) && cs.some((c) => isBlueStop(c));
      })) grad = d;
    }
    if (shadow && grad) {
      out.push({ file: grad.file, line: grad.line, message: 'Rounded cards, a soft gray shadow and a violet to blue gradient arrive together: a default look.', evidence: evidenceOf(grad, grad.value) });
    }
  }
  return out;
}

// ---------------------------------------------------------------- tell-default-skeleton

function sceneSections(doc) {
  const els = elementsOf(doc);
  const body = els.find((n) => n.tag === 'body') || doc.root;
  let container = els.find((n) => n.tag === 'main') || body;
  while (kids(container).length === 1 && kids(container)[0].tag === 'div') container = kids(container)[0];
  const skip = new Set(['script', 'style', 'template', 'noscript', 'nav', 'footer', 'link', 'meta']);
  return kids(container).filter((n) => {
    if (skip.has(n.tag)) return false;
    if (n.tag === 'header') return els.some((e) => e.tag === 'h1' && hasAncestorOrSelf(e, n));
    return true;
  });
}

function hasAncestorOrSelf(node, target) {
  for (let p = node; p; p = p.parent) if (p === target) return true;
  return false;
}

function repeatedCards(section) {
  for (const parent of walk(section)) {
    if (parent.type !== 'element') continue;
    const group = new Map();
    for (const c of kids(parent)) {
      if (['script', 'style', 'template'].includes(c.tag)) continue;
      const key = c.tag + '|' + String((c.attrs && c.attrs.class) || '').trim();
      if (!group.has(key)) group.set(key, []);
      group.get(key).push(c);
    }
    for (const members of group.values()) {
      if (members.length >= 3 && members.filter((m) => wordCount(textOfNode(m)) >= 4).length >= 3) return true;
    }
  }
  return false;
}

function textOfNode(node) {
  let s = '';
  for (const n of walk(node)) if (n.type === 'text') s += ' ' + n.text;
  return s;
}

function isTestimonial(section) {
  for (const n of walk(section)) {
    if (n.type !== 'element') continue;
    if (n.tag === 'blockquote') return true;
    const words = classWords(n).concat(String((n.attrs && n.attrs.id) || '').toLowerCase().split(/[^a-z0-9]+/));
    if (words.some((w) => ['review', 'reviews', 'testimonial', 'testimonials'].includes(w))) return true;
  }
  return false;
}

function isFaq(section, skeletonWords) {
  const els = [...walk(section)].filter((n) => n.type === 'element');
  if (els.filter((n) => n.tag === 'details').length >= 2) return true;
  const words = skeletonWords.map((w) => normalizeText(w)).filter(Boolean);
  for (const h of els.filter((n) => /^h[1-6]$/.test(n.tag))) {
    const text = ' ' + normalizeText(textOfNode(h)).replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ') + ' ';
    if (words.some((w) => text.includes(' ' + w + ' '))) return true;
  }
  return false;
}

function checkDefaultSkeleton(ctx, item) {
  if (!isDoc(item) || !item.isPage) return [];
  const sections = sceneSections(item);
  if (sections.length < 4) return [];
  const skeletonWords = list(ctx.words && ctx.words.skeletonWords);
  const has = {
    hero: (sec) => [...walk(sec)].some((n) => n.type === 'element' && n.tag === 'h1'),
    cards: (sec) => repeatedCards(sec),
    testimonial: (sec) => isTestimonial(sec),
    faq: (sec) => isFaq(sec, skeletonWords),
    closing: (sec, i) => {
      if (i !== sections.length - 1 || i === 0) return false;
      const els = [...walk(sec)].filter((n) => n.type === 'element');
      const actions = els.filter((n) => n.tag === 'a' || n.tag === 'button').length;
      return wordCount(textOfNode(sec)) <= 40 && actions === 1;
    },
  };
  const order = ['hero', 'cards', 'testimonial', 'faq', 'closing'];
  const matches = order.map((k) => sections.map((sec, i) => (has[k](sec, i) ? i : -1)).filter((i) => i >= 0));
  let best = [];
  for (let mask = 1; mask < 1 << order.length; mask++) {
    let at = -1;
    const used = [];
    for (let k = 0; k < order.length; k++) {
      if (!(mask & (1 << k))) continue;
      const next = matches[k].find((i) => i > at);
      if (next === undefined) {
        used.length = 0;
        break;
      }
      at = next;
      used.push({ k: order[k], i: next });
    }
    if (used.length > best.length) best = used;
  }
  if (best.length < 4) return [];
  const anchor = sections[best[0].i];
  return [{ file: item.path, line: anchor.line, message: 'Page sections follow the stock order (' + best.map((b) => b.k).join(', ') + ').', evidence: best.map((b) => b.k + '@' + sections[b.i].line).join(' ') }];
}

// ---------------------------------------------------------------- tell-default-face

function checkDefaultFace(ctx) {
  const s = site(ctx);
  const out = [];
  const overused = list(ctx.words && ctx.words.overusedFaces).map((x) => x.toLowerCase());
  const trendy = list(ctx.words && ctx.words.trendyFaces).map((x) => x.toLowerCase());
  const system = list(ctx.words && ctx.words.systemFaces).map((x) => x.toLowerCase());
  const fontFiles = ctx.design && ctx.design.budgets ? ctx.design.budgets.fontFiles : null;
  const roles = (ctx.design && ctx.design.tokens && ctx.design.tokens.type) || {};
  const reasonFor = (fam) => {
    for (const r of Object.values(roles)) {
      if (r && r.family && firstFamily(r.family).toLowerCase() === fam.toLowerCase() && String(r.reason || '').trim()) return true;
    }
    return false;
  };
  const seen = new Set();
  for (const d of s.decls) {
    if (d.prop !== 'font-family') continue;
    const subject = d.rule.selectors.some((sel) => /^(body|h1|h2|h3)$/i.test(lastCompoundTag(sel)));
    if (!subject) continue;
    const fam = firstFamily(s.val(d));
    const key = fam.toLowerCase();
    if (!fam || seen.has(key)) continue;
    if (!overused.includes(key) && !trendy.includes(key)) continue;
    if (system.includes(key) && fontFiles === 0) continue;
    if (reasonFor(fam)) continue;
    seen.add(key);
    out.push(finding(d, fam + ' is a stock face and the design file gives no reason for it.'));
  }
  return out;
}

function lastCompound(sel) {
  const s = String(sel).trim();
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (depth === 0 && (ch === ' ' || ch === '>' || ch === '+' || ch === '~')) start = i + 1;
  }
  return s.slice(start).trim();
}

function lastCompoundTag(sel) {
  const m = /^([a-z][a-z0-9]*)(?![\w-])/i.exec(lastCompound(sel));
  const rest = lastCompound(sel).slice(m ? m[1].length : 0);
  // a bare tag, optionally followed by a class, id, attribute or pseudo part
  if (m && (rest === '' || /^[.#:[]/.test(rest))) return m[1].toLowerCase();
  return '';
}

// ---------------------------------------------------------------- tell-gradient-text

function checkGradientText(ctx) {
  const s = site(ctx);
  const out = [];
  const byRule = new Map();
  for (const d of s.decls) {
    if (!byRule.has(d.rule)) byRule.set(d.rule, []);
    byRule.get(d.rule).push(d);
  }
  for (const decls of byRule.values()) {
    const clip = decls.find((d) => (d.prop === 'background-clip' || d.prop === '-webkit-background-clip') && /(^|\s)text(\s|$)/i.test(d.value))
      || decls.find((d) => d.prop === 'background' && /(^|\s)text(\s|$)/i.test(s.val(d).replace(/\([^)]*\)/g, '')));
    if (!clip) continue;
    const grad = decls.find((d) => (d.prop === 'background' || d.prop === 'background-image') && gradientsIn(s.val(d)).length);
    if (grad) out.push(finding(clip, 'Gradient fill clipped to text.', { evidence: evidenceOf(grad, grad.value) }));
  }
  return out;
}

// ---------------------------------------------------------------- tell-glow, tell-glass

function checkGlow(ctx) {
  return findGlows(ctx);
}

function checkGlass(ctx) {
  if (ctx.design && ctx.design.signature && ctx.design.signature.family === 'surface-texture') return [];
  const s = site(ctx);
  const rules = new Map();
  for (const d of s.decls) {
    if ((d.prop === 'backdrop-filter' || d.prop === '-webkit-backdrop-filter') && /blur\(/i.test(s.val(d))) {
      if (!rules.has(d.rule)) rules.set(d.rule, d);
    }
  }
  if (rules.size <= 2) return [];
  const firstDecl = [...rules.values()].sort((a, b) => (a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1))[0];
  return [finding(firstDecl, rules.size + ' rules use backdrop blur; keep it to two at most.')];
}

// ---------------------------------------------------------------- tell-side-stripe

function sideWidthAndColor(decls, side, s) {
  // shorthand: border-left: 4px solid #c00; longhand: border-left-width and border-left-color
  let width = null;
  let color = null;
  let decl = null;
  const names = [side, 'border-inline-' + (side === 'border-left' ? 'start' : side === 'border-right' ? 'end' : '')];
  for (const d of decls) {
    const value = s.val(d);
    if (d.prop === names[0] || d.prop === names[1]) {
      const w = pxTokens(value.replace(/\([^)]*\)/g, ' '))[0];
      const colors = extractColors(value);
      if (w !== undefined) width = w;
      if (colors.length) color = colors[0].color;
      decl = d;
    } else if (d.prop === names[0] + '-width' || d.prop === names[1] + '-width') {
      const w = pxTokens(value)[0];
      if (w !== undefined) width = w;
      decl = decl || d;
    } else if (d.prop === names[0] + '-color' || d.prop === names[1] + '-color') {
      const colors = extractColors(value);
      if (colors.length) color = colors[0].color;
      decl = decl || d;
    }
  }
  return { width, color, decl };
}

function checkSideStripe(ctx) {
  const s = site(ctx);
  const out = [];
  const byRule = new Map();
  for (const d of s.decls) {
    if (!byRule.has(d.rule)) byRule.set(d.rule, []);
    byRule.get(d.rule).push(d);
  }
  for (const decls of byRule.values()) {
    const radius = decls.filter((d) => d.prop === 'border-radius').flatMap((d) => pxTokens(s.val(d)));
    if (!radius.some((r) => r >= 4)) continue;
    for (const side of ['border-left', 'border-right', 'border-top', 'border-bottom']) {
      const r = sideWidthAndColor(decls, side, s);
      if (r.decl && r.width !== null && r.width >= 3 && r.color && hueBand(r.color) !== 'neutral') {
        out.push(finding(r.decl, 'A ' + r.width + 'px colored ' + side.replace('border-', '') + ' edge on a rounded box.'));
        break;
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- tell-nested-cards

const CARD_TAGS = new Set(['article', 'aside', 'figure', 'li', 'details']);

function noneish(v) {
  return !v || /^(none|0|0px|initial|unset|inherit)(\s|$)/i.test(String(v).trim());
}

function cardLike(el, sheets) {
  const cs = computeSimple(el, sheets, ['border', 'border-width', 'border-style', 'box-shadow', 'border-radius', 'padding']);
  const v = (p) => (cs[p] ? cs[p].value : '');
  const border = !noneish(v('border')) || (!noneish(v('border-width')) && !noneish(v('border-style')));
  const shadow = !noneish(v('box-shadow'));
  const radius = Math.max(0, ...pxTokens(v('border-radius')));
  const padding = Math.max(0, ...pxTokens(v('padding')));
  return (border || shadow) && radius >= 6 && padding >= 12;
}

function checkNestedCards(ctx, item) {
  if (!isDoc(item) || !item.isPage) return [];
  const sheets = ctx.sheetsFor(item);
  if (!sheets.length) return [];
  const cards = new Set();
  for (const el of elementsOf(item)) {
    if (['html', 'body', 'main', 'header', 'footer', 'nav', 'head'].includes(el.tag)) continue;
    if (!(el.attrs && el.attrs.class) && !CARD_TAGS.has(el.tag)) continue;
    if (cardLike(el, sheets)) cards.add(el);
  }
  const out = [];
  for (const el of cards) {
    const outer = [];
    for (let p = el.parent; p; p = p.parent) if (cards.has(p)) { outer.push(p); break; }
    if (outer.length) out.push({ file: item.path, line: el.line, col: el.col, message: 'A card sits inside another card (outer card on line ' + outer[0].line + ').', evidence: '<' + el.tag + ' class="' + ((el.attrs && el.attrs.class) || '') + '">', downgrade: true });
  }
  return out;
}

// ---------------------------------------------------------------- tell-icon-card-grid

function isIconLike(n) {
  if (!n || n.type !== 'element') return false;
  if (['svg', 'img', 'picture', 'i'].includes(n.tag)) return true;
  if (classWords(n).some((w) => w.includes('icon'))) return true;
  const k = kids(n);
  return k.length === 1 && ['svg', 'img'].includes(k[0].tag) && !/\S/.test(textOfNode(n));
}

function checkIconCardGrid(ctx, item) {
  if (!isDoc(item)) return [];
  const out = [];
  for (const parent of elementsOf(item)) {
    const matching = kids(parent).filter((c) => {
      const k = kids(c);
      if (k.length < 3 || !isIconLike(k[0])) return false;
      const h = k.findIndex((x, i) => i > 0 && /^h[2-4]$/.test(x.tag));
      if (h < 0) return false;
      return k.some((x, i) => i > h && x.tag === 'p');
    });
    if (matching.length >= 3) out.push({ file: item.path, line: parent.line, col: parent.col, message: matching.length + ' cards in a row repeat the same icon, heading and text.', evidence: '<' + parent.tag + (parent.attrs && parent.attrs.class ? ' class="' + parent.attrs.class + '"' : '') + '>' });
  }
  return out;
}

// ---------------------------------------------------------------- tell-eyebrow

function spacingEm(value) {
  const m = /^\s*(-?[\d.]+)\s*(em|rem|px)\s*$/i.exec(String(value));
  if (!m) return null;
  const n = parseFloat(m[1]);
  return m[2].toLowerCase() === 'px' ? { px: n } : { em: n };
}

// True when the element is, or sits inside, an element marked data-signature.
function insideSignature(el) {
  for (let n = el; n; n = n.parent) if (n.attrs && n.attrs['data-signature'] !== undefined) return true;
  return false;
}

function checkEyebrow(ctx, item) {
  if (!isDoc(item)) return [];
  const sheets = ctx.sheetsFor(item);
  const out = [];
  for (const el of elementsOf(item)) {
    if (/^h[1-6]$/.test(el.tag) || ['script', 'style', 'html', 'body', 'head', 'img', 'svg'].includes(el.tag)) continue;
    if (insideSignature(el)) continue;
    const siblings = kids(el.parent || item.root);
    const next = siblings[siblings.indexOf(el) + 1];
    if (!next || !/^h[1-3]$/.test(next.tag)) continue;
    const text = item.textOf(el);
    const words = wordCount(text);
    if (words < 1 || words > 5) continue;
    const cs = computeSimple(el, sheets, ['letter-spacing', 'text-transform']);
    const upper = (cs['text-transform'] && /uppercase/i.test(cs['text-transform'].value)) || (text === text.toUpperCase() && /[A-Z].*[A-Z]/.test(text));
    if (!upper) continue;
    const sp = cs['letter-spacing'] ? spacingEm(cs['letter-spacing'].value) : null;
    if (!sp || !((sp.em !== undefined && sp.em >= 0.05) || (sp.px !== undefined && sp.px >= 1))) continue;
    out.push({ file: item.path, line: el.line, col: el.col, message: 'Tracked uppercase label "' + text + '" sits right above a heading.', evidence: text, downgrade: true });
  }
  return out;
}

// ---------------------------------------------------------------- tell-emoji-icons

const LEADING_SPACE = new RegExp('^[\\s' + String.fromCharCode(0x200b, 0x200d, 0xfe0f) + ']+');
const EMOJI_START = /^\p{Extended_Pictographic}/u;
const EMOJI_SKIP = new Set([0xa9, 0xae, 0x2122]);

function startsWithEmoji(text) {
  const t = String(text).replace(LEADING_SPACE, '');
  if (!t || !EMOJI_START.test(t)) return false;
  return !EMOJI_SKIP.has(t.codePointAt(0));
}

function checkEmojiIcons(ctx, item) {
  if (!isDoc(item)) return [];
  const out = [];
  const seen = new Set();
  const add = (el) => {
    if (seen.has(el)) return;
    seen.add(el);
    out.push({ file: item.path, line: item.textLine(el), message: 'An emoji is used as an icon at the start of this ' + el.tag + '.', evidence: item.textOf(el).slice(0, 60) });
  };
  const els = elementsOf(item);
  for (const el of els) {
    if (['script', 'style'].includes(el.tag)) continue;
    if (/^h[1-6]$/.test(el.tag) || ['li', 'button', 'a'].includes(el.tag)) {
      if (startsWithEmoji(item.textOf(el))) add(el);
    }
  }
  for (const parent of els) {
    const groups = new Map();
    for (const c of kids(parent)) groups.set(c.tag, (groups.get(c.tag) || []).concat(c));
    for (const [tag, members] of groups) {
      if (members.length < 3 || ['script', 'style', 'li', 'a', 'button'].includes(tag) || /^h[1-6]$/.test(tag)) continue;
      for (const m of members) if (startsWithEmoji(item.textOf(m))) add(m);
    }
  }
  return out;
}

// ---------------------------------------------------------------- tell-italic-word

function checkItalicWord(ctx, item) {
  if (!isDoc(item)) return [];
  const out = [];
  for (const h of elementsOf(item).filter((n) => n.tag === 'h1' || n.tag === 'h2')) {
    const total = wordCount(item.textOf(h));
    if (total < 3) continue;
    const marked = [...walk(h)].filter((n) => n.type === 'element' && n !== h && (n.tag === 'em' || n.tag === 'i'
      || (n.tag === 'span' && n.attrs && (n.attrs.class || n.attrs.style) && !classWords(n).some((w) => ['sr', 'visually', 'screen'].includes(w)))));
    if (marked.length !== 1) continue;
    const words = wordCount(item.textOf(marked[0]));
    if (words >= 1 && words <= 3 && words < total) {
      out.push({ file: item.path, line: marked[0].line, col: marked[0].col, message: 'One styled word or phrase ("' + item.textOf(marked[0]) + '") inside a headline.', evidence: item.textOf(h).slice(0, 100) });
    }
  }
  return out;
}

// ---------------------------------------------------------------- tell-pulse-dot

function isSpinner(ctx, value) {
  const names = new Set();
  for (const t of String(value).split(/[\s,]+/)) names.add(t);
  for (const sheet of ctx.sheets || []) {
    for (const kf of sheet.keyframes || []) {
      if (!names.has(kf.name)) continue;
      const text = (kf.frames || []).flatMap((f) => f.decls.map((d) => d.prop + ':' + d.value)).join(' ');
      if (/rotate/i.test(text) && !/opacity|scale/i.test(text)) return true;
    }
  }
  return false;
}

function checkPulseDot(ctx) {
  const s = site(ctx);
  const out = [];
  const byRule = new Map();
  for (const d of s.decls) {
    if (!byRule.has(d.rule)) byRule.set(d.rule, []);
    byRule.get(d.rule).push(d);
  }
  for (const decls of byRule.values()) {
    const dims = decls.filter((d) => ['width', 'height', 'inline-size', 'block-size'].includes(d.prop)).map((d) => parseLength(s.val(d)));
    if (!dims.length || dims.some((n) => n === null || n <= 0 || n > 14)) continue;
    const round = decls.some((d) => d.prop === 'border-radius' && /^(50%|100%|9{3,}px)$/.test(s.val(d).trim()));
    if (!round) continue;
    const anim = decls.find((d) => d.prop === 'animation' && /\binfinite\b/i.test(s.val(d)))
      || decls.find((d) => d.prop === 'animation-iteration-count' && /\binfinite\b/i.test(s.val(d)) && decls.some((x) => x.prop === 'animation-name' && !/^none$/i.test(s.val(x).trim())));
    if (!anim) continue;
    const nameDecl = anim.prop === 'animation' ? anim : decls.find((x) => x.prop === 'animation-name');
    if (isSpinner(ctx, s.val(nameDecl))) continue;
    out.push(finding(anim, 'A tiny round dot that animates forever.'));
  }
  return out;
}

// ---------------------------------------------------------------- sameness and pending photo rules

const has = (node, attr) => Boolean(node && node.attrs && node.attrs[attr] !== undefined);

function sceneElements(doc) {
  const scene = firstScene(doc);
  if (!scene) return null;
  const els = [];
  for (const top of scene.nodes) for (const n of walk(top)) if (n.type === 'element') els.push(n);
  return { scene, els };
}

function wordsList(ctx, key) {
  return list(ctx.words && ctx.words[key]).map((x) => String(x).toLowerCase());
}

// Visible text of 8+ characters that shows up 3 or more times in the first scene (hours, a phone line, a slogan).
function checkRepeatFirstScreen(ctx, item) {
  if (!isDoc(item) || !item.isPage) return [];
  const se = sceneElements(item);
  if (!se) return [];
  const seen = new Map();
  const hidden = (n) => {
    for (let a = n; a; a = a.parent) {
      const at = a.attrs || {};
      if (at.hidden !== undefined || String(at['aria-hidden']).toLowerCase() === 'true') return true;
      if (/display\s*:\s*none/i.test(String(at.style || ''))) return true;
      if (['script', 'style', 'template', 'noscript'].includes(a.tag)) return true;
    }
    return false;
  };
  for (const top of se.scene.nodes) {
    for (const n of walk(top)) {
      if (n.type !== 'text' || hidden(n.parent)) continue;
      const text = String(n.text || '').replace(/\s+/g, ' ').trim();
      if (text.length < 8) continue;
      const key = text.toLowerCase();
      const e = seen.get(key) || { text, count: 0, node: n.parent };
      e.count++;
      seen.set(key, e);
    }
  }
  const out = [];
  for (const e of seen.values()) {
    if (e.count < 3) continue;
    const at = e.node || se.scene.block;
    out.push({ file: item.path, line: at ? at.line : 1, col: at ? at.col : undefined, message: 'The same text appears ' + e.count + ' times on the first screen. Say it once.', evidence: e.text.slice(0, 80) });
  }
  return out;
}

function checkBaseUnchanged(ctx) {
  const out = [];
  for (const sheet of ctx.sheets || []) {
    const mark = (sheet.comments || []).find((c) => /base-placeholder/i.test(c.text || ''));
    if (mark) out.push({ file: sheet.path, line: mark.line || 1, message: 'The starter stylesheet marker is still in place: every token is a stand-in.', evidence: 'base-placeholder' });
  }
  if (out.length) return out;
  const wanted = new Set(list(ctx.words && ctx.words.basePlaceholders).map((x) => String(x).toLowerCase().replace(/\s+/g, '')));
  if (!wanted.size) return out;
  const seen = new Map();
  for (const d of allDecls(ctx.sheets || [])) {
    if (!d.prop.startsWith('--')) continue;
    const v = String(d.value).toLowerCase().replace(/\s+/g, '').replace(/!important$/, '');
    if (wanted.has(v) && !seen.has(d.prop)) seen.set(d.prop, { v, d });
  }
  // Black, white and the font stand-in are common in real sheets, so only the starter grays count.
  const grays = new Set([...seen.values()].map((x) => x.v).filter((v) => /^#[0-9a-f]{6}$/.test(v) && v !== '#000000' && v !== '#ffffff'));
  if (grays.size >= 2) {
    const first = [...seen.values()][0].d;
    out.push({ file: first.file, line: first.line, message: seen.size + ' tokens still hold starter placeholder values.', evidence: [...seen.keys()].slice(0, 4).join(', ') });
  }
  return out;
}

function checkSignatureLate(ctx, item) {
  if (!isDoc(item) || item !== ctx.entryDoc || !item.isPage) return [];
  const sig = ctx.design && ctx.design.signature;
  if (!sig || typeof sig !== 'object' || !Object.keys(sig).length) return [];
  const se = sceneElements(item);
  if (!se) return [];
  if (se.els.some((n) => has(n, 'data-signature'))) return [];
  const el = se.scene.block || se.scene.nodes[0];
  return [{ file: item.path, line: el ? el.line : 1, message: 'The design data names a signature, but nothing in the first scene carries data-signature.', evidence: String(sig.family || sig.id || '') }];
}

function labelOfCell(doc, n) {
  return normalizeText(doc.textOf(n)).replace(/[:.]+$/, '').trim();
}

function checkHeroFactTable(ctx, item) {
  if (!isDoc(item) || !item.isPage) return [];
  const se = sceneElements(item);
  if (!se) return [];
  const labels = wordsList(ctx, 'factLabelWords');
  if (!labels.length) return [];
  if (se.els.some((n) => has(n, 'data-signature') || ['img', 'picture', 'svg'].includes(n.tag))) return [];
  const isFact = (label) => {
    if (!label || label.split(' ').length > 3) return false;
    return labels.some((w) => label === w || label.split(' ').includes(w));
  };
  for (const el of se.els) {
    let cells = [];
    if (el.tag === 'dl') cells = kids(el).filter((k) => k.tag === 'dt');
    else if (el.tag === 'table') {
      for (const n of walk(el)) {
        if (n.type !== 'element') continue;
        if (n.tag === 'th') cells.push(n);
        else if (n.tag === 'tr') {
          const first = kids(n)[0];
          if (first && first.tag === 'td') cells.push(first);
        }
      }
    } else continue;
    const hits = cells.map((c) => labelOfCell(item, c)).filter(isFact);
    if (hits.length >= 3) return [{ file: item.path, line: el.line, col: el.col, message: 'The first screen is a table of facts (' + hits.slice(0, 4).join(', ') + ').', evidence: '<' + el.tag + '>' }];
  }
  return [];
}

function btnLike(ctx, a) {
  const hints = wordsList(ctx, 'buttonClassHints');
  return classWords(a).some((w) => hints.includes(w));
}

function checkDefaultHeader(ctx, item) {
  if (!isDoc(item) || !item.isPage) return [];
  const scene = firstScene(item);
  const header = (scene && scene.header) || elementsOf(item).find((n) => n.tag === 'header' || (n.attrs && n.attrs.role === 'banner'));
  if (!header) return [];
  const links = [...walk(header)].filter((n) => n.type === 'element' && n.tag === 'a' && has(n, 'href'));
  if (links.length < 4 || links.length > 6) return [];
  const last = links[links.length - 1];
  const middle = links.slice(1, -1);
  if (!btnLike(ctx, last)) return [];
  if (links.slice(0, -1).some((a) => btnLike(ctx, a))) return [];
  if (middle.length < 2 || middle.length > 4) return [];
  return [{ file: item.path, line: header.line, col: header.col, message: 'The header is a brand, ' + middle.length + ' plain links and one button: the stock header.', evidence: item.textOf(last).slice(0, 40) }];
}

function checkOrCallPair(ctx, item) {
  if (!isDoc(item) || !item.isPage) return [];
  const se = sceneElements(item);
  if (!se) return [];
  const pats = list(ctx.words && ctx.words.orCallPatterns).map((p) => compileWord(p)).filter(Boolean);
  if (!pats.length) return [];
  const isTel = (n) => n.tag === 'a' && /^tel:/i.test(String((n.attrs || {}).href || '').trim());
  const holdsTel = (n) => isTel(n) || [...walk(n)].some((x) => x.type === 'element' && isTel(x));
  const cands = se.els.filter((n) => holdsTel(n) && pats.some((re) => re.test(item.textOf(n))));
  const smallest = cands.filter((n) => !cands.some((m) => m !== n && hasAncestor(m, (p) => p === n)));
  for (const el of smallest) {
    const scope = [el, el.parent].filter((x) => x && x.type === 'element');
    const primary = scope.some((sc) => [...walk(sc)].some((x) => x.type === 'element' && !isTel(x) && x !== el
      && (x.tag === 'button' || (x.tag === 'a' && btnLike(ctx, x)))));
    if (primary) return [{ file: item.path, line: el.line, col: el.col, message: 'A primary action followed by "or call" and a phone link: the stock pair.', evidence: item.textOf(el).replace(/\s+/g, ' ').slice(0, 60) }];
  }
  return [];
}

function compileWord(p) {
  try { return new RegExp(String(p), 'i'); } catch { return null; }
}

function checkPendingPhoto(ctx) {
  const stage = ctx.design && ctx.design.project && ctx.design.project.stage;
  if (stage !== 'live') return [];
  const out = [];
  for (const doc of ctx.docs || []) {
    for (const el of doc.elements || []) {
      if (!has(el, 'data-pending-photo')) continue;
      out.push({ file: doc.path, line: el.line, col: el.col, message: 'A photo slot is still waiting on the client on a live site: ' + (el.attrs['data-pending-photo'] || 'unnamed shot') + '.', evidence: '<' + el.tag + ' data-pending-photo>' });
    }
  }
  return out;
}

// An empty picture box on the first screen: a figure, picture or photo-named box that holds no image, no words and no painted background.
const PHOTO_WORDS = ['photo', 'photos', 'image', 'images', 'img', 'picture', 'pic', 'media', 'portrait', 'thumb', 'thumbnail', 'placeholder'];
const MEDIA_TAGS = new Set(['img', 'picture', 'svg', 'video', 'canvas', 'iframe', 'object', 'embed', 'source', 'input', 'button', 'a', 'form']);

function srcEmpty(el) {
  const src = String((el.attrs && el.attrs.src) || '').trim();
  return !src || src === '#' || /^(about:blank|javascript:)/i.test(src);
}

function paintedBackground(el, sheets) {
  const paints = (v) => /url\(|gradient\(/i.test(String(v || ''));
  if (paints(el.attrs && el.attrs.style) && /background/i.test(String((el.attrs && el.attrs.style) || ''))) return true;
  for (const d of allDecls(sheets)) {
    if (d.prop !== 'background' && d.prop !== 'background-image') continue;
    if (!paints(d.value)) continue;
    let hit = false;
    try { hit = (d.selectors || []).some((sel) => matchesSimple(sel, el)); } catch { hit = false; }
    if (hit) return true;
  }
  return false;
}

function checkHeroEmptyBox(ctx, item) {
  if (!isDoc(item) || !item.isPage) return [];
  const se = sceneElements(item);
  if (!se) return [];
  const sheets = ctx.sheetsFor ? ctx.sheetsFor(item) : [];
  const out = [];
  for (const el of se.els) {
    if (hasAncestor(el, (p) => ['script', 'style', 'template', 'noscript'].includes(p.tag))) continue;
    if (['script', 'style', 'template', 'noscript', 'h1', 'h2', 'h3', 'p', 'a', 'button', 'nav', 'header'].includes(el.tag)) continue;
    const names = [...classWords(el), ...String((el.attrs && el.attrs.id) || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)];
    const named = names.some((w) => PHOTO_WORDS.includes(w));
    let empty = false;
    let what = '';
    if (el.tag === 'img') {
      empty = srcEmpty(el) && !has(el, 'srcset') && !has(el, 'data-src');
      what = 'an image with no source';
    } else if (el.tag === 'picture') {
      const img = [...walk(el)].find((n) => n.type === 'element' && n.tag === 'img');
      const srcs = [...walk(el)].filter((n) => n.type === 'element' && (n.tag === 'source' || n.tag === 'img'));
      empty = !img || (srcEmpty(img) && !srcs.some((n) => has(n, 'srcset') && String(n.attrs.srcset).trim()));
      what = 'a picture with no image in it';
    } else if (el.tag === 'figure' || named) {
      const holds = [...walk(el)].some((n) => n !== el && n.type === 'element' && MEDIA_TAGS.has(n.tag) && !((n.tag === 'img' || n.tag === 'source') && srcEmpty(n) && !has(n, 'srcset')));
      const words = normalizeText(item.textOf(el));
      empty = !holds && !words && !paintedBackground(el, sheets);
      what = 'a photo box with nothing in it';
    }
    if (!empty) continue;
    out.push({ file: item.path, line: el.line, col: el.col, message: 'The first screen holds ' + what + '. Visitors see a blank frame.', evidence: '<' + el.tag + (el.attrs && el.attrs.class ? ' class="' + el.attrs.class + '"' : '') + '>' });
  }
  return out;
}

// ---------------------------------------------------------------- export

export const rules = [
  { id: 'tell-default-palette', check: checkDefaultPalette },
  { id: 'tell-default-cluster', check: checkDefaultCluster },
  { id: 'tell-default-skeleton', check: checkDefaultSkeleton },
  { id: 'tell-default-face', check: checkDefaultFace },
  { id: 'tell-gradient-text', check: checkGradientText },
  { id: 'tell-glow', check: checkGlow },
  { id: 'tell-glass', check: checkGlass },
  { id: 'tell-side-stripe', check: checkSideStripe },
  { id: 'tell-nested-cards', check: checkNestedCards },
  { id: 'tell-icon-card-grid', check: checkIconCardGrid },
  { id: 'tell-eyebrow', check: checkEyebrow },
  { id: 'tell-emoji-icons', check: checkEmojiIcons },
  { id: 'tell-italic-word', check: checkItalicWord },
  { id: 'tell-pulse-dot', check: checkPulseDot },
  { id: 'tell-base-unchanged', check: checkBaseUnchanged },
  { id: 'tell-signature-late', check: checkSignatureLate },
  { id: 'tell-hero-fact-table', check: checkHeroFactTable },
  { id: 'tell-default-header', check: checkDefaultHeader },
  { id: 'tell-or-call-pair', check: checkOrCallPair },
  { id: 'tell-pending-photo', check: checkPendingPhoto },
  { id: 'tell-hero-empty-box', check: checkHeroEmptyBox },
  { id: 'tell-repeat-first-screen', check: checkRepeatFirstScreen },
];
