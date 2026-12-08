// 3J_rules-css.mjs
// Purpose: the 7 "css" rules: unguarded new features, 100vw, 100vh, off-token colors, dark scheme, tiny text, tight leading.
// Copyright 2026 Malik Baptiste. MIT License.
//
// All seven are site rules. They read every sheet in ctx.sheets (inline style blocks included, with page line numbers),
// so findings always carry a file. Feature data comes from ctx.baseline, support policy from ctx.design.support.

import { allDecls, buildVarIndex, resolveVar, parseLength, computeSimple, parseInlineStyle } from './3C_css.mjs';
import { parseColor, toOklch, toHex, deltaE2000, extractColors } from './3D_color.mjs';

// ---------------------------------------------------------------- shared helpers

const siteCache = new WeakMap();

function site(ctx) {
  let s = siteCache.get(ctx);
  if (!s || s.sheets !== ctx.sheets) {
    const sheets = ctx.sheets || [];
    const index = buildVarIndex(sheets);
    s = { sheets, decls: allDecls(sheets), index, val: (d) => resolveVar(d.value, index) };
    siteCache.set(ctx, s);
  }
  return s;
}

function list(v) {
  return Array.isArray(v) ? v : [];
}

function* walk(node) {
  if (!node) return;
  yield node;
  for (const c of node.children || []) yield* walk(c);
}

function finding(d, message, extra = {}) {
  return { file: d.file, line: d.line, col: d.col, message, evidence: (d.prop + ': ' + String(d.value).replace(/\s+/g, ' ')).slice(0, 120), ...extra };
}

function declsByRule(s) {
  const by = new Map();
  for (const d of s.decls) {
    if (!by.has(d.rule)) by.set(d.rule, []);
    by.get(d.rule).push(d);
  }
  return by;
}

function lastCompound(sel) {
  const t = String(sel).trim();
  let depth = 0;
  let start = 0;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (depth === 0 && (ch === ' ' || ch === '>' || ch === '+' || ch === '~')) start = i + 1;
  }
  return t.slice(start).trim();
}

function subjectTag(sel) {
  const c = lastCompound(sel);
  const m = /^([a-z][a-z0-9]*)(?![\w-])/i.exec(c);
  if (!m) return '';
  const rest = c.slice(m[1].length);
  return rest === '' || /^[.#:[]/.test(rest) ? m[1].toLowerCase() : '';
}

function colorProp(prop) {
  return !prop.startsWith('--') && /color|background|border|outline|shadow|fill|stroke|filter|mask/.test(prop);
}

// ---------------------------------------------------------------- css-unguarded-feature

function covered(f, policy) {
  const allow = new Set(list(policy.allow).map((x) => String(x).toLowerCase()));
  if (allow.has(String(f.id).toLowerCase()) || allow.has(String(f.name || '').toLowerCase())) return true;
  if (policy.baseline === 'widely') return f.status === 'widely';
  if (policy.baseline === 'newly') return f.status === 'widely' || f.status === 'newly';
  return false;
}

function escapeRe(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function featureTokens(f) {
  const d = f.detect || {};
  const t = [];
  for (const p of list(d.props)) t.push(String(p).toLowerCase());
  for (const v of list(d.values)) {
    const s = String(v).toLowerCase();
    if (s.includes(':')) t.push(s.split(':')[0]);
    else t.push(s);
  }
  for (const fn of list(d.functions)) t.push(String(fn).toLowerCase() + '(');
  for (const sel of list(d.selectors)) t.push(String(sel).toLowerCase());
  for (const at of list(d.atrules)) t.push(String(at).toLowerCase());
  return t.filter(Boolean);
}

function declMatches(f, d, value) {
  const det = f.detect || {};
  const prop = d.prop.toLowerCase();
  if (list(det.props).some((p) => String(p).toLowerCase() === prop)) return true;
  const lower = String(value).toLowerCase();
  for (const v of list(det.values)) {
    const s = String(v).toLowerCase();
    const at = s.indexOf(':');
    if (at > 0) {
      const wantProp = s.slice(0, at);
      const wantVal = s.slice(at + 1);
      if (prop === wantProp && new RegExp('(?<![\\w-])' + escapeRe(wantVal) + '(?![\\w-])').test(lower)) return true;
    } else if (new RegExp('(?<![\\w-])[\\d.]*' + escapeRe(s) + '(?![\\w-])').test(lower)) return true;
  }
  for (const fn of list(det.functions)) {
    if (new RegExp('(?<![\\w-])' + escapeRe(String(fn).toLowerCase()) + '\\(').test(lower)) return true;
  }
  return false;
}

function ruleMatches(f, rule) {
  const det = f.detect || {};
  const sels = rule.selectors.map((x) => x.toLowerCase());
  for (const t of list(det.selectors)) {
    const tok = String(t).toLowerCase();
    if (tok === '&' && rule.nested === true) return true;
    if (sels.some((x) => x.includes(tok))) return true;
  }
  for (const a of list(det.atrules)) {
    if ((rule.context || []).some((c) => c.name === String(a).toLowerCase())) return true;
  }
  return false;
}

function supportsNames(prelude, tokens) {
  const p = String(prelude).toLowerCase();
  return tokens.some((t) => p.includes(t));
}

function checkUnguarded(ctx) {
  const s = site(ctx);
  const policy = { baseline: 'widely', allow: [], ...((ctx.design && ctx.design.support) || {}) };
  // An entry that was never verified is treated as needing a guard.
  const feats = list(ctx.baseline && ctx.baseline.features).map((f) => (f.verified === false ? { ...f, needsGuard: true } : f)).filter((f) => f.needsGuard && !covered(f, policy));
  const out = [];
  const unverifiedUsed = [];
  for (const f of feats) {
    const tokens = featureTokens(f);
    const negated = s.decls.some((d) => (d.context || []).some((c) => c.name === 'supports' && /^\s*not\b/i.test(c.prelude) && supportsNames(c.prelude, tokens)));
    if (negated) continue;
    const uses = [];
    const guarded = (rule) => (rule.context || []).some((c) => c.name === 'supports' && !/^\s*not\b/i.test(c.prelude) && supportsNames(c.prelude, tokens));
    const seenRules = new Set();
    const rules = [];
    for (const sheet of s.sheets) for (const r of sheet.rules) rules.push({ rule: r, file: sheet.path });
    for (const { rule, file } of rules) {
      if (f.verified === false && !unverifiedUsed.includes(f) && (ruleMatches(f, rule) || rule.decls.some((d) => declMatches(f, d, resolveVar(d.value, s.index))))) unverifiedUsed.push(f);
      if (ruleMatches(f, rule) && !guarded(rule) && !seenRules.has(rule)) {
        seenRules.add(rule);
        uses.push({ file, line: rule.line, text: rule.selectors.join(', ') });
      }
      rule.decls.forEach((d, i) => {
        if (!declMatches(f, d, resolveVar(d.value, s.index))) return;
        if (guarded(rule)) return;
        const fallback = rule.decls.slice(0, i).some((e) => e.prop === d.prop && !declMatches(f, e, resolveVar(e.value, s.index)));
        if (fallback) return;
        uses.push({ file, line: d.line, text: d.prop + ': ' + d.value });
      });
    }
    const byFile = new Map();
    for (const u of uses) {
      if (!byFile.has(u.file)) byFile.set(u.file, []);
      byFile.get(u.file).push(u);
    }
    for (const [file, us] of byFile) {
      us.sort((a, b) => a.line - b.line);
      out.push({
        file,
        line: us[0].line,
        message: f.name + ' is used ' + us.length + (us.length === 1 ? ' time' : ' times') + ' with no @supports guard or fallback (support policy: ' + policy.baseline + ', status: ' + f.status + ').',
        evidence: us[0].text.replace(/\s+/g, ' ').slice(0, 120),
        fix: 'Guard it with ' + f.guard + ' or add this fallback: ' + f.fallback,
      });
    }
  }
  if (unverifiedUsed.length) {
    ctx.notes = ctx.notes || [];
    const message = 'baseline data for ' + unverifiedUsed.map((f) => f.id).join(', ') + ' is not verified yet (' + unverifiedUsed.map((f) => f.verifyNote || 'date to verify').join('; ') + '); treated as needing a guard';
    if (!ctx.notes.some((n) => n.id === 'tool-unverified-baseline')) ctx.notes.push({ id: 'tool-unverified-baseline', message });
  }
  return out;
}

// ---------------------------------------------------------------- css-root-overflow, css-vh-full

function checkRootOverflow(ctx) {
  const s = site(ctx);
  const out = [];
  for (const d of s.decls) {
    if ((d.prop === 'width' || d.prop === 'min-width') && /^100vw$/i.test(s.val(d).replace(/\s*!important$/i, '').trim())) {
      out.push(finding(d, d.prop + ' of 100vw ignores the scrollbar and can cause sideways scrolling.'));
    }
  }
  return out;
}

function checkVhFull(ctx) {
  const s = site(ctx);
  const out = [];
  for (const decls of declsByRule(s).values()) {
    decls.forEach((d, i) => {
      if (d.prop !== 'height' && d.prop !== 'min-height') return;
      if (!/^100vh$/i.test(s.val(d).replace(/\s*!important$/i, '').trim())) return;
      const later = decls.slice(i + 1).some((e) => (e.prop === 'height' || e.prop === 'min-height') && /(?<![\w-])[\d.]+(?:svh|dvh)\b/i.test(s.val(e)));
      if (!later) out.push(finding(d, d.prop + ' of 100vh is taller than the visible screen on phones.'));
    });
  }
  return out;
}

// ---------------------------------------------------------------- css-off-token

function checkOffToken(ctx) {
  const s = site(ctx);
  const tokens = Object.values((ctx.design && ctx.design.tokens && ctx.design.tokens.color) || {}).map((v) => parseColor(String(v))).filter(Boolean);
  const seen = new Map();
  for (const d of s.decls) {
    if (!colorProp(d.prop)) continue;
    for (const x of extractColors(d.value)) {
      if (!x.color) continue;
      const key = toHex(x.color).toLowerCase();
      if (!seen.has(key)) seen.set(key, { decl: d, color: x.color, text: x.text });
    }
  }
  const out = [];
  if (!tokens.length) {
    if (seen.size > 12) {
      const firstUse = [...seen.values()][0].decl;
      out.push(finding(firstUse, seen.size + ' different color values are written straight into rules; define them once as tokens.'));
    }
    return out;
  }
  const plain = (c) => c.alpha === 0 || ((c.r === 0 && c.g === 0 && c.b === 0) || (c.r === 255 && c.g === 255 && c.b === 255));
  for (const { decl, color, text } of seen.values()) {
    if (plain(color)) continue;
    if (tokens.some((t) => deltaE2000(color, t) <= 3)) continue;
    out.push(finding(decl, text + ' is not close to any palette token.'));
  }
  return out;
}

// ---------------------------------------------------------------- css-scheme

// Fallback for backgrounds written as var() inside the background shorthand, which the cascade estimate cannot read.
function sheetBackground(sheets) {
  const index = buildVarIndex(sheets);
  let hit = null;
  for (const d of allDecls(sheets)) {
    if (d.prop !== 'background' && d.prop !== 'background-color') continue;
    if (!d.rule.selectors.some((x) => /^(body|html|:root)$/i.test(x.trim()))) continue;
    const colors = extractColors(resolveVar(d.value, index).replace(/url\([^)]*\)/gi, ' '));
    if (colors.length) hit = { value: colors[colors.length - 1].text, decl: d };
  }
  return hit;
}

function checkScheme(ctx) {
  const out = [];
  const s = site(ctx);
  const schemeDark = s.decls.some((d) => d.prop === 'color-scheme' && /\bdark\b/i.test(d.value) && d.rule.selectors.some((x) => /^(html|:root)$/i.test(x.trim())));
  for (const doc of ctx.docs || []) {
    if (!doc.isPage) continue;
    const body = (doc.elements || []).find((n) => n.tag === 'body');
    if (!body) continue;
    const metaDark = (doc.meta || []).some((m) => String(m.name || '').toLowerCase() === 'color-scheme' && /\bdark\b/i.test(m.content || ''));
    if (schemeDark || metaDark) continue;
    const sheets = ctx.sheetsFor(doc);
    let cs = computeSimple(body, sheets, ['background-color']);
    let hit = cs['background-color'];
    if (!hit) {
      const html = (doc.elements || []).find((n) => n.tag === 'html');
      if (html) hit = computeSimple(html, sheets, ['background-color'])['background-color'];
    }
    if (!hit) hit = sheetBackground(sheets);
    if (!hit) continue;
    const c = parseColor(hit.value);
    if (!c || c.alpha < 0.5) continue;
    const o = toOklch(c);
    if (o.l < 0.3) {
      out.push({ file: doc.path, line: (hit.decl && hit.decl.line) || body.line, message: 'The page background is dark (lightness ' + o.l.toFixed(2) + ') but color-scheme: dark is not set.', evidence: 'background: ' + hit.value, downgrade: true });
    }
  }
  return out;
}

// ---------------------------------------------------------------- css-tiny-text

const KEYWORD_SIZES = { 'xx-small': 9, 'x-small': 10, small: 13, medium: 16, large: 18, 'x-large': 24, 'xx-large': 32 };

function fontSizePx(value) {
  const v = String(value).trim().toLowerCase().replace(/\s*!important$/, '');
  if (KEYWORD_SIZES[v] !== undefined) return KEYWORD_SIZES[v];
  return parseLength(v);
}

function exemptSelector(sel) {
  const tag = subjectTag(sel);
  return tag === 'sup' || tag === 'sub' || /sr-only|visually-hidden|screen-reader-text/i.test(sel);
}

function checkTinyText(ctx) {
  const s = site(ctx);
  const out = [];
  for (const d of s.decls) {
    let raw = null;
    if (d.prop === 'font-size') raw = s.val(d);
    else if (d.prop === 'font') {
      const m = /(?:^|\s)(xx-small|x-small|[\d.]+(?:px|rem|em|%|pt))(?:\s*\/|\s)/i.exec(s.val(d));
      if (m) raw = m[1];
    }
    if (raw === null) continue;
    const px = fontSizePx(raw);
    if (px === null || px === 0) continue;
    const sels = d.rule.selectors;
    if (sels.length && sels.every(exemptSelector)) continue;
    const rootish = sels.some((x) => /^(body|html|:root)$/i.test(x.trim()));
    if (rootish && px < 16) out.push(finding(d, 'Body or root text is ' + Math.round(px * 10) / 10 + 'px; keep it at 16px or more.', { downgrade: true }));
    else if (px < 12) out.push(finding(d, 'Text is ' + Math.round(px * 10) / 10 + 'px; keep it at 12px or more.', { downgrade: true }));
  }
  for (const doc of ctx.docs || []) {
    for (const st of doc.inlineStyles || []) {
      const el = st.node;
      if (!el || el.tag === 'sup' || el.tag === 'sub' || /sr-only|visually-hidden|screen-reader-text/i.test((el.attrs && el.attrs.class) || '')) continue;
      for (const d of parseInlineStyle(st.text, st.line)) {
        if (d.prop !== 'font-size') continue;
        const px = fontSizePx(d.value);
        if (px !== null && px > 0 && px < 12) {
          out.push({ file: doc.path, line: d.line, col: d.col, message: 'Text is ' + Math.round(px * 10) / 10 + 'px in a style attribute; keep it at 12px or more.', evidence: ('font-size: ' + d.value).slice(0, 120), downgrade: true });
        }
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- css-tight-leading

function leadingRatio(value) {
  const v = String(value).trim().toLowerCase().replace(/\s*!important$/, '');
  if (/^[\d.]+$/.test(v)) return parseFloat(v);
  let m = /^([\d.]+)%$/.exec(v);
  if (m) return parseFloat(m[1]) / 100;
  m = /^([\d.]+)em$/.exec(v);
  if (m) return parseFloat(m[1]);
  return null;
}

function checkTightLeading(ctx) {
  const s = site(ctx);
  const out = [];
  for (const d of s.decls) {
    let raw = null;
    if (d.prop === 'line-height') raw = s.val(d);
    else if (d.prop === 'font') {
      const m = /\/\s*([\d.]+(?:%|em)?)(?=\s)/i.exec(s.val(d));
      if (m) raw = m[1];
    }
    if (raw === null) continue;
    if (!d.rule.selectors.some((sel) => ['body', 'p', 'li'].includes(subjectTag(sel)))) continue;
    const ratio = leadingRatio(raw);
    if (ratio !== null && ratio > 0 && ratio < 1.3) out.push(finding(d, 'Line height ' + raw.trim() + ' is tight for reading text.'));
  }
  return out;
}

// ---------------------------------------------------------------- export

export const rules = [
  { id: 'css-unguarded-feature', check: checkUnguarded },
  { id: 'css-root-overflow', check: checkRootOverflow },
  { id: 'css-vh-full', check: checkVhFull },
  { id: 'css-off-token', check: checkOffToken },
  { id: 'css-scheme', check: checkScheme },
  { id: 'css-tiny-text', check: checkTinyText },
  { id: 'css-tight-leading', check: checkTightLeading },
];
