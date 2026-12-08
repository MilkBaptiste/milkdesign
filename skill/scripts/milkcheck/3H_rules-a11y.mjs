// 3H_rules-a11y.mjs
// Purpose: the 23 accessibility rules for the checker (structure, names, labels, focus, zoom, contrast, motion, targets).
// Copyright 2026 Malik Baptiste. MIT License.

import { parseInlineStyle, buildVarIndex, resolveVar, matchesSimple, computeSimple, parseLength } from './3C_css.mjs';
import { parseColor, contrast, extractColors } from './3D_color.mjs';

// ---------------------------------------------------------------- helpers

const isDoc = (item) => Boolean(item && item.root && Array.isArray(item.elements));
const trim = (s) => (s === undefined || s === null ? '' : String(s).trim());
const ev = (s) => {
  const t = String(s).replace(/\s+/g, ' ').trim();
  return t.length > 120 ? t.slice(0, 117) + '...' : t;
};
const two = (n) => (Math.round(n * 100) / 100).toString();

function walk(node, fn) {
  for (const c of node.children || []) {
    if (c.type !== 'element') continue;
    fn(c);
    walk(c, fn);
  }
}

function descendants(node) {
  const out = [];
  walk(node, (n) => out.push(n));
  return out;
}

const idCache = new WeakMap();
function byId(doc, id) {
  let map = idCache.get(doc);
  if (!map) {
    map = new Map();
    for (const el of doc.elements) {
      const v = el.attrs && el.attrs.id;
      if (v && !map.has(v)) map.set(v, el);
    }
    idCache.set(doc, map);
  }
  return map.get(id) || null;
}

function posLine(node, attr) {
  const p = node.attrPos && node.attrPos[attr];
  return p ? p.line : node.line;
}

function posCol(node, attr) {
  const p = node.attrPos && node.attrPos[attr];
  return p ? p.col : node.col;
}

function hiddenNode(node) {
  for (let n = node; n && n.tag !== '#root'; n = n.parent) {
    const a = n.attrs || {};
    if (a.hidden !== undefined) return true;
    if (a.style && /(?:^|;)\s*display\s*:\s*none\b/i.test(a.style)) return true;
    if (n.tag === 'template') return true;
  }
  return false;
}

function inContext(rule, re) {
  return (rule.context || []).some((c) => re.test(c.prelude || ''));
}

function isPrint(rule) {
  return (rule.context || []).some((c) => c.name === 'media' && /\bprint\b/i.test(c.prelude || ''));
}

function varIndexOf(ctx) {
  if (!ctx.__a11yVars) Object.defineProperty(ctx, '__a11yVars', { value: buildVarIndex(ctx.sheets), enumerable: false });
  return ctx.__a11yVars;
}

function resolved(value, index) {
  return resolveVar(String(value), index).trim();
}

// Last color in a value, or null when the value has a gradient or an image or no color.
function solidOf(value, index) {
  const v = resolved(value, index);
  if (!v || /gradient\(|url\(/i.test(v)) return null;
  const cols = extractColors(v);
  if (!cols.length) return null;
  return cols[cols.length - 1].color;
}

function declMap(rule) {
  const m = new Map();
  for (const d of rule.decls) m.set(d.prop, d);
  return m;
}

function lastCompound(sel) {
  const s = String(sel).trim();
  let depth = 0;
  let cut = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (depth === 0 && /[\s>+~]/.test(ch)) cut = i + 1;
  }
  return s.slice(cut);
}

const SKIP_STATES = /:disabled|\[disabled\]|\.disabled|\[aria-disabled|::selection/i;

// ---------------------------------------------------------------- rules

const rules = [];
const add = (id, check) => rules.push({ id, check });

// ---- a11y-lang
add('a11y-lang', (ctx, doc) => {
  if (!isDoc(doc) || !doc.isPage) return [];
  if (trim(doc.lang)) return [];
  const html = doc.elements.find((e) => e.tag === 'html');
  return [{ file: doc.path, line: html ? html.line : 1, col: html ? html.col : 1, message: 'The html element has no lang attribute', evidence: '<html>' }];
});

// ---- a11y-title
add('a11y-title', (ctx, doc) => {
  if (!isDoc(doc) || !doc.isPage) return [];
  if (trim(doc.title)) return [];
  const el = doc.elements.find((e) => e.tag === 'title');
  const html = doc.elements.find((e) => e.tag === 'html');
  return [{ file: doc.path, line: el ? el.line : html ? html.line : 1, message: el ? 'The title element is empty' : 'The page has no title element' }];
});

// ---- a11y-img-alt
add('a11y-img-alt', (ctx, doc) => {
  if (!isDoc(doc)) return [];
  const out = [];
  for (const el of doc.elements) {
    const a = el.attrs || {};
    if (hiddenNode(el) && el.tag !== 'svg') continue;
    if (el.tag === 'img') {
      if (a.alt === undefined && !/^(presentation|none)$/i.test(trim(a.role))) {
        out.push({ file: doc.path, line: el.line, col: el.col, message: 'Image has no alt attribute', evidence: ev('<img src="' + trim(a.src) + '">') });
      }
    } else if (el.tag === 'input' && trim(a.type).toLowerCase() === 'image') {
      if (a.alt === undefined) out.push({ file: doc.path, line: el.line, col: el.col, message: 'Image button has no alt attribute', evidence: ev('<input type="image" src="' + trim(a.src) + '">') });
    } else if (el.tag === 'area') {
      if (a.alt === undefined && a.href !== undefined) out.push({ file: doc.path, line: el.line, col: el.col, message: 'Image map area has no alt attribute', evidence: ev('<area href="' + trim(a.href) + '">') });
    } else if (el.tag === 'svg' && trim(a.role).toLowerCase() === 'img') {
      let named = Boolean(trim(a['aria-label']));
      if (!named && trim(a['aria-labelledby'])) {
        named = trim(a['aria-labelledby']).split(/\s+/).some((id) => {
          const n = byId(doc, id);
          return n && (trim(doc.textOf(n, { mode: 'machine' })) || trim(n.attrs['aria-label']));
        });
      }
      if (!named) named = (el.children || []).some((c) => c.type === 'element' && c.tag === 'title' && trim(c.children.map((t) => t.text || '').join('')));
      if (!named) out.push({ file: doc.path, line: el.line, col: el.col, message: 'SVG with role="img" has no accessible name', evidence: '<svg role="img">' });
    }
  }
  return out;
});

// ---- a11y-control-name
function controlName(doc, node) {
  const a = node.attrs || {};
  if (trim(a['aria-label'])) return 'name';
  if (trim(a['aria-labelledby'])) {
    const ok = trim(a['aria-labelledby']).split(/\s+/).some((id) => {
      const n = byId(doc, id);
      return n && (trim(doc.textOf(n, { mode: 'machine' })) || trim(n.attrs['aria-label']));
    });
    if (ok) return 'name';
  }
  if (trim(doc.textOf(node, { mode: 'machine' }))) return 'name';
  for (const d of descendants(node)) {
    const da = d.attrs || {};
    if (d.tag === 'img' && trim(da.alt)) return 'name';
    if (trim(da['aria-label'])) return 'name';
    if (d.tag === 'title' && d.parent && d.parent.tag === 'svg' && trim(d.children.map((t) => t.text || '').join(''))) return 'name';
  }
  if (trim(a.title)) return 'title';
  return null;
}

add('a11y-control-name', (ctx, doc) => {
  if (!isDoc(doc)) return [];
  const out = [];
  for (const el of doc.elements) {
    const a = el.attrs || {};
    const role = trim(a.role).toLowerCase();
    const isControl = el.tag === 'button' || el.tag === 'summary' || (el.tag === 'a' && a.href !== undefined) || role === 'button';
    if (!isControl) continue;
    if (hiddenNode(el)) continue;
    if (trim(a['aria-hidden']).toLowerCase() === 'true' && trim(a.tabindex) === '-1') continue;
    const got = controlName(doc, el);
    if (got === 'name') continue;
    const label = el.tag === 'a' ? 'Link' : el.tag === 'summary' ? 'Summary' : 'Button';
    const f = { file: doc.path, line: el.line, col: el.col, message: got === 'title' ? label + ' is named only by a title attribute' : label + ' has no accessible name', evidence: ev('<' + el.tag + (a.href !== undefined ? ' href="' + trim(a.href) + '"' : '') + '>') };
    if (got === 'title') f.downgrade = true;
    out.push(f);
  }
  return out;
});

// ---- a11y-field-label
add('a11y-field-label', (ctx, doc) => {
  if (!isDoc(doc)) return [];
  const forIds = new Set();
  for (const el of doc.elements) if (el.tag === 'label' && trim(el.attrs.for)) forIds.add(trim(el.attrs.for));
  const out = [];
  for (const el of doc.elements) {
    if (el.tag !== 'input' && el.tag !== 'select' && el.tag !== 'textarea') continue;
    const a = el.attrs || {};
    const type = trim(a.type).toLowerCase();
    if (el.tag === 'input' && /^(hidden|submit|button|reset|image)$/.test(type)) continue;
    if (hiddenNode(el)) continue;
    if (trim(a['aria-hidden']).toLowerCase() === 'true') continue;
    if (/^(presentation|none)$/i.test(trim(a.role))) continue;
    if (trim(a['aria-label'])) continue;
    if (trim(a['aria-labelledby'])) {
      const ok = trim(a['aria-labelledby']).split(/\s+/).some((id) => byId(doc, id));
      if (ok) continue;
    }
    if (trim(a.id) && forIds.has(trim(a.id))) continue;
    let wrapped = false;
    for (let p = el.parent; p; p = p.parent) if (p.tag === 'label') { wrapped = true; break; }
    if (wrapped) continue;
    out.push({ file: doc.path, line: el.line, col: el.col, message: 'Form field has no label', evidence: ev('<' + el.tag + (a.name ? ' name="' + a.name + '"' : '') + (type ? ' type="' + type + '"' : '') + '>') });
  }
  return out;
});

// ---- a11y-focus-hidden (site)
const NO_OUTLINE = (d) => {
  const v = trim(d.value).toLowerCase().replace(/\s*!important$/, '');
  if (d.prop === 'outline') return v === 'none' || v === '0' || /^0(px|em|rem)?\s+(none|solid)/.test(v) || v === '0 none';
  if (d.prop === 'outline-width') return /^0(px|em|rem)?$/.test(v);
  if (d.prop === 'outline-style') return v === 'none';
  return false;
};

add('a11y-focus-hidden', (ctx) => {
  const hiding = [];
  let provided = false;
  for (const sheet of ctx.sheets) {
    for (const rule of sheet.rules) {
      for (const sel of rule.selectors) {
        const s = String(sel);
        const isVisible = /:focus-visible/i.test(s);
        if (isVisible && !/:not\(\s*:focus-visible/i.test(s)) {
          for (const d of rule.decls) {
            if (d.prop === 'box-shadow' && !/^(none|0)$/i.test(trim(d.value))) provided = true;
            if ((d.prop === 'outline' || d.prop === 'outline-width' || d.prop === 'outline-color') && !NO_OUTLINE(d) && !/^(none|0)$/i.test(trim(d.value))) provided = true;
          }
        }
        const focusOnly = /:focus(?![-\w])/i.test(s) && !/:not\(\s*:focus-visible/i.test(s);
        const global = /^(\*|html|body|:root)$/i.test(s.trim());
        if (!(focusOnly || global || (isVisible && !/:not\(/i.test(s)))) continue;
        for (const d of rule.decls) {
          if (NO_OUTLINE(d)) hiding.push({ file: sheet.path, line: d.line, col: d.col, message: 'Outline removed on ' + s.trim() + ' with no visible focus style', evidence: ev(s.trim() + ' { ' + d.prop + ': ' + d.value + ' }') });
        }
      }
    }
  }
  if (provided) return [];
  const seen = new Set();
  return hiding.filter((f) => {
    const k = f.file + ':' + f.line + ':' + f.col;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
});

// ---- a11y-zoom-lock
add('a11y-zoom-lock', (ctx, doc) => {
  if (!isDoc(doc)) return [];
  const out = [];
  for (const m of doc.meta) {
    if (m.name !== 'viewport' || !m.content) continue;
    const parts = {};
    for (const piece of String(m.content).split(/[,;]/)) {
      const [k, v] = piece.split('=');
      if (k && v !== undefined) parts[k.trim().toLowerCase()] = v.trim().toLowerCase();
    }
    const us = parts['user-scalable'];
    const mx = parts['maximum-scale'];
    let why = null;
    if (us === 'no' || us === '0') why = 'user-scalable=' + us;
    else if (mx !== undefined && Number.isFinite(parseFloat(mx)) && parseFloat(mx) < 2) why = 'maximum-scale=' + mx;
    if (why) out.push({ file: doc.path, line: m.node.line, col: m.node.col, message: 'Viewport blocks zoom (' + why + ')', evidence: ev(m.content) });
  }
  return out;
});

// ---- a11y-contrast-text (site)
function isLarge(sizePx, weight) {
  if (sizePx === null) return false;
  const bold = /^(bold|bolder)$/i.test(weight) || Number(weight) >= 700;
  return sizePx >= 24 || (sizePx >= 18.66 && bold);
}

function headingDefault(selector) {
  const m = /(?:^|[^\w-])(h[1-3])(?![\w-])/i.exec(lastCompound(selector));
  if (!m) return null;
  return { h1: 32, h2: 24, h3: 18.72 }[m[1].toLowerCase()];
}

add('a11y-contrast-text', (ctx) => {
  const out = [];
  const index = varIndexOf(ctx);
  const pairSeen = new Map();
  let nextId = 1;
  const idOf = (o) => {
    if (!pairSeen.has(o)) pairSeen.set(o, nextId++);
    return pairSeen.get(o);
  };
  const reported = new Set();
  const report = (key, finding) => {
    if (reported.has(key)) return;
    reported.add(key);
    out.push(finding);
  };

  // 1. same-rule declared pairs
  for (const sheet of ctx.sheets) {
    for (const rule of sheet.rules) {
      if (isPrint(rule)) continue;
      const m = declMap(rule);
      const cd = m.get('color');
      if (!cd) continue;
      const bd = m.get('background-color') || m.get('background');
      if (!bd) continue;
      const fg = parseColor(resolved(cd.value, index));
      const bg = solidOf(bd.value, index);
      if (!fg || !bg || bg.alpha < 1 || fg.alpha === 0) continue;
      const selText = rule.selectors.join(', ');
      if (rule.selectors.every((s) => SKIP_STATES.test(s))) continue;
      const fsDecl = m.get('font-size');
      let size = fsDecl ? parseLength(resolved(fsDecl.value, index), { fontSize: 16 }) : null;
      let sizeKnown = !fsDecl || size !== null;
      if (size === null && !fsDecl) {
        const hd = rule.selectors.map(headingDefault).find((x) => x);
        if (hd) size = hd;
      }
      const wd = m.get('font-weight');
      const weight = wd ? resolved(wd.value, index) : /(?:^|[^\w-])h[1-6](?![\w-])/i.test(lastCompound(rule.selectors[0] || '')) ? '700' : '400';
      const need = isLarge(size, weight) ? 3 : 4.5;
      const ratio = contrast(fg, bg);
      if (ratio >= need) continue;
      const f = {
        file: sheet.path, line: cd.line, col: cd.col,
        message: 'Text contrast ' + two(ratio) + ' to 1 on ' + selText + ' (needs ' + need + ')',
        evidence: ev('color: ' + cd.value + '; ' + bd.prop + ': ' + bd.value),
      };
      if (!sizeKnown && ratio >= 3) { f.downgrade = true; f.message += ' (estimate: font size unreadable)'; }
      pairSeen.set(cd, idOf(cd));
      report('pair:' + idOf(cd) + ':' + idOf(bd), f);
    }
  }

  // 2. inline style pairs
  const inlineDone = new Set();
  for (const doc of ctx.docs) {
    for (const st of doc.inlineStyles || []) {
      let decls;
      try { decls = parseInlineStyle(st.text, st.line); } catch { continue; }
      const m = new Map(decls.map((d) => [d.prop, d]));
      const cd = m.get('color');
      const bd = m.get('background-color') || m.get('background');
      if (!cd || !bd) continue;
      const fg = parseColor(resolved(cd.value, index));
      const bg = solidOf(bd.value, index);
      if (!fg || !bg || bg.alpha < 1 || fg.alpha === 0) continue;
      const fsDecl = m.get('font-size');
      const size = fsDecl ? parseLength(resolved(fsDecl.value, index), { fontSize: 16 }) : null;
      const wd = m.get('font-weight');
      const need = isLarge(size, wd ? wd.value : '400') ? 3 : 4.5;
      const ratio = contrast(fg, bg);
      if (ratio >= need) continue;
      inlineDone.add(st.node);
      out.push({ file: doc.path, line: st.node.line, col: st.node.col, message: 'Text contrast ' + two(ratio) + ' to 1 in an inline style (needs ' + need + ')', evidence: ev('color: ' + cd.value + '; ' + bd.prop + ': ' + bd.value) });
    }
  }

  // 3. tokens.pairs from the design data
  const tokens = ctx.design && ctx.design.tokens;
  if (tokens && Array.isArray(tokens.pairs)) {
    const colors = tokens.color || {};
    const toColor = (name) => {
      const raw = Object.prototype.hasOwnProperty.call(colors, name) ? colors[name] : name;
      if (typeof raw !== 'string') return null;
      return parseColor(resolved(raw, index));
    };
    for (const pair of tokens.pairs) {
      if (!Array.isArray(pair) || pair.length < 2) continue;
      const fg = toColor(pair[0]);
      const bg = toColor(pair[1]);
      if (!fg || !bg) continue;
      const ratio = contrast(fg, bg);
      if (ratio >= 4.5) continue;
      out.push({ file: ctx.designFile || (ctx.entryDoc && ctx.entryDoc.path) || ctx.root, line: 1, message: 'Token pair ' + pair[0] + ' on ' + pair[1] + ' is ' + two(ratio) + ' to 1 (needs 4.5)', evidence: ev(pair[0] + ' on ' + pair[1]) });
    }
  }

  // 4. computeSimple estimates (never a block)
  for (const doc of ctx.docs) {
    const sheets = ctx.sheetsFor(doc);
    if (!sheets.length && !(doc.inlineStyles || []).length) continue;
    const bgCache = new Map();
    const findBg = (node) => {
      if (bgCache.has(node)) return bgCache.get(node);
      let res = null;
      for (let n = node; n && n.tag !== '#root'; n = n.parent) {
        const r = computeSimple(n, sheets, ['background-color', 'background', 'background-image']);
        const raw = [r['background-image'], r.background].filter(Boolean).map((x) => x.value).join(' ');
        if (/gradient\(|url\(/i.test(raw)) { res = null; break; }
        if (r['background-color']) {
          const c = parseColor(resolved(r['background-color'].value, index));
          if (c && c.alpha >= 1) res = { color: c, decl: r['background-color'].decl };
          break;
        }
      }
      bgCache.set(node, res);
      return res;
    };
    for (const el of doc.elements) {
      if (!el.children || !el.children.some((c) => c.type === 'text' && /\S/.test(c.text || ''))) continue;
      if (/^(script|style|title|head|html|noscript|template|option)$/.test(el.tag) || hiddenNode(el) || inlineDone.has(el)) continue;
      const r = computeSimple(el, sheets, ['color', 'font-size', 'font-weight']);
      if (!r.color) continue;
      const fg = parseColor(resolved(r.color.value, index));
      if (!fg || fg.alpha === 0) continue;
      const bgInfo = findBg(el);
      if (!bgInfo) continue;
      const key = 'pair:' + idOf(r.color.decl) + ':' + idOf(bgInfo.decl);
      if (reported.has(key)) continue;
      const fsRaw = r['font-size'] ? parseLength(resolved(r['font-size'].value, index), { fontSize: 16 }) : null;
      const size = fsRaw !== null ? fsRaw : ({ h1: 32, h2: 24, h3: 18.72 }[el.tag] || 16);
      const weight = r['font-weight'] ? r['font-weight'].value : /^h[1-6]$/.test(el.tag) ? '700' : '400';
      const need = isLarge(size, weight) ? 3 : 4.5;
      const ratio = contrast(fg, bgInfo.color);
      if (ratio >= need) continue;
      reported.add(key);
      out.push({
        file: doc.path, line: el.line, col: el.col, downgrade: true,
        message: 'Text contrast about ' + two(ratio) + ' to 1 on <' + el.tag + '> (needs ' + need + '; estimate from the stylesheet, confirm in a browser)',
        evidence: ev('color ' + r.color.value + ' on ' + bgInfo.decl.value),
      });
    }
  }
  return out;
});

// ---- a11y-fake-button
add('a11y-fake-button', (ctx, doc) => {
  if (!isDoc(doc)) return [];
  const out = [];
  for (const el of doc.elements) {
    const a = el.attrs || {};
    if (a.onclick === undefined) continue;
    const hasRole = Boolean(trim(a.role));
    const hasTab = a.tabindex !== undefined && trim(a.tabindex) !== '';
    let bad = false;
    if (['div', 'span', 'li', 'img'].includes(el.tag)) bad = !(hasRole && hasTab);
    else if (el.tag === 'a' && a.href === undefined) bad = !(hasRole && hasTab);
    if (bad) out.push({ file: doc.path, line: el.line, col: posCol(el, 'onclick'), message: '<' + el.tag + '> has a click handler but is not a button or link', evidence: ev('<' + el.tag + ' onclick="' + trim(a.onclick) + '">') });
  }
  return out;
});

// ---- a11y-contrast-ui (site)
function pageBackground(ctx, index) {
  const paper = ctx.design && ctx.design.tokens && ctx.design.tokens.color && ctx.design.tokens.color.paper;
  if (typeof paper === 'string') {
    const c = parseColor(resolved(paper, index));
    if (c && c.alpha >= 1) return c;
  }
  for (const sheet of ctx.sheets) {
    for (const rule of sheet.rules) {
      if (!rule.selectors.some((s) => /^(body|html|:root)$/i.test(String(s).trim()))) continue;
      const m = declMap(rule);
      const bd = m.get('background-color') || m.get('background');
      if (!bd) continue;
      const c = solidOf(bd.value, index);
      if (c && c.alpha >= 1) return c;
    }
  }
  return null;
}

add('a11y-contrast-ui', (ctx) => {
  const out = [];
  const index = varIndexOf(ctx);
  const page = pageBackground(ctx, index);
  for (const sheet of ctx.sheets) {
    for (const rule of sheet.rules) {
      if (isPrint(rule)) continue;
      const sels = rule.selectors.filter((s) => {
        const last = lastCompound(s);
        if (/\[type=["']?(checkbox|radio|hidden|submit|button|range|color|file|image|reset)/i.test(last)) return false;
        return /^(input|select|textarea)(?![\w-])/i.test(last) || /\.[\w-]*(input|field|select|textarea)[\w-]*/i.test(last);
      });
      if (!sels.length) continue;
      const m = declMap(rule);
      const bd = m.get('background-color') || m.get('background');
      const bg = bd ? solidOf(bd.value, index) : null;
      const back = bg && bg.alpha >= 1 ? bg : page;
      if (!back) continue;
      const focusRule = sels.some((s) => /:focus/i.test(s));
      for (const d of rule.decls) {
        let color = null;
        let what = null;
        if (/^border(-top|-right|-bottom|-left)?$/.test(d.prop)) {
          const v = resolved(d.value, index);
          if (/^(none|0|hidden)\b/i.test(v) || /\b(none|hidden)\b/i.test(v)) continue;
          const cols = extractColors(v);
          if (cols.length) { color = cols[cols.length - 1].color; what = 'border'; }
        } else if (/^border(-top|-right|-bottom|-left)?-color$/.test(d.prop)) {
          color = parseColor(resolved(d.value, index));
          what = 'border';
        } else if (focusRule && (d.prop === 'outline' || d.prop === 'outline-color')) {
          if (NO_OUTLINE(d)) continue;
          const cols = extractColors(resolved(d.value, index));
          if (cols.length) { color = cols[cols.length - 1].color; what = 'focus outline'; }
        }
        if (!color || color.alpha === 0) continue;
        const ratio = contrast(color, back);
        if (ratio >= 3) continue;
        out.push({ file: sheet.path, line: d.line, col: d.col, message: 'Field ' + what + ' contrast ' + two(ratio) + ' to 1 on ' + sels[0].trim() + ' (needs 3)', evidence: ev(d.prop + ': ' + d.value) });
      }
    }
  }
  return out;
});

// ---- a11y-target-size (site)
function controlSelector(sel) {
  const last = lastCompound(sel);
  if (/::/.test(last)) return false;
  if (/\[type=["']?(checkbox|radio|hidden)/i.test(last)) return false;
  if (/^(button|input|select|textarea)(?![\w-])/i.test(last)) return true;
  if (/\[role=["']?button/i.test(last)) return true;
  return /\.[\w-]*(btn|button|cta)[\w-]*/i.test(last);
}

function padPair(value, fs, index) {
  const toks = resolved(value, index).split(/\s+/).filter(Boolean);
  if (!toks.length || toks.length > 4) return null;
  const px = toks.map((t) => parseLength(t, { fontSize: fs }));
  if (px.some((x) => x === null)) return null;
  const top = px[0];
  const bottom = px.length === 1 ? px[0] : px.length === 2 ? px[0] : px[2];
  return [top, bottom];
}

// props: Map prop -> { value, line, col, file }. Returns { px, decl } or null.
function estimateHeight(props, index) {
  const logical = { height: 'block-size', 'min-height': 'min-block-size' };
  const get = (p) => props.get(p) || (logical[p] ? props.get(logical[p]) : undefined);
  const fsd = get('font-size');
  let fs = fsd ? parseLength(resolved(fsd.value, index), { fontSize: 16 }) : 16;
  if (fs === null) fs = 16;
  let est = null;
  let at = null;
  const hd = get('height');
  if (hd) {
    const px = parseLength(resolved(hd.value, index), { fontSize: fs });
    if (px !== null) { est = px; at = hd; }
  }
  if (est === null) {
    let pt = null;
    let pb = null;
    let pd = null;
    const pad = get('padding');
    if (pad) {
      const pr = padPair(pad.value, fs, index);
      if (pr) { pt = pr[0]; pb = pr[1]; pd = pad; }
    }
    const pblock = get('padding-block');
    if (pblock) {
      const pr = padPair(pblock.value, fs, index);
      if (pr) { pt = pr[0]; pb = pr[1]; pd = pblock; }
    }
    const ptd = get('padding-top');
    const pbd = get('padding-bottom');
    if (ptd) { const v = parseLength(resolved(ptd.value, index), { fontSize: fs }); if (v !== null) { pt = v; pd = ptd; } }
    if (pbd) { const v = parseLength(resolved(pbd.value, index), { fontSize: fs }); if (v !== null) { pb = v; pd = pd || pbd; } }
    if (pd && pt !== null && pb !== null) {
      let lh = fs * 1.2;
      const lhd = get('line-height');
      if (lhd) {
        const raw = resolved(lhd.value, index);
        if (/^[\d.]+$/.test(raw)) lh = parseFloat(raw) * fs;
        else {
          const v = parseLength(raw, { fontSize: fs });
          if (v !== null) lh = v;
        }
      }
      est = lh + pt + pb;
      at = pd;
    }
  }
  const mhd = get('min-height');
  if (mhd) {
    const px = parseLength(resolved(mhd.value, index), { fontSize: fs });
    if (px !== null && (est === null || px > est)) { est = px; at = mhd; }
  }
  if (est === null) return null;
  return { px: est, decl: at };
}

function isPhoneMedia(rule) {
  return (rule.context || []).some((c) => c.name === 'media' && /max-width\s*:\s*(\d+(\.\d+)?)(px|em|rem)/i.test(c.prelude || '') && (() => {
    const m = /max-width\s*:\s*(\d+(\.\d+)?)(px|em|rem)/i.exec(c.prelude);
    const v = parseFloat(m[1]) * (m[3].toLowerCase() === 'px' ? 1 : 16);
    return v <= 700;
  })());
}

add('a11y-target-size', (ctx) => {
  const out = [];
  const index = varIndexOf(ctx);
  const base = new Map();
  const phone = [];
  for (const sheet of ctx.sheets) {
    for (const rule of sheet.rules) {
      if (isPrint(rule)) continue;
      const hasMedia = (rule.context || []).some((c) => c.name === 'media' || c.name === 'container');
      for (const sel of rule.selectors) {
        if (!controlSelector(sel)) continue;
        if (!hasMedia) {
          if (!base.has(sel)) base.set(sel, new Map());
          const props = base.get(sel);
          for (const d of rule.decls) props.set(d.prop, { value: d.value, line: d.line, col: d.col, file: sheet.path });
        } else if (isPhoneMedia(rule)) {
          phone.push({ sel, rule, sheet });
        }
      }
    }
  }
  const seen = new Set();
  const emit = (sel, est) => {
    const at = est.decl;
    const line = at ? at.line : 1;
    const file = at && at.file ? at.file : ctx.root;
    const key = file + ':' + line + ':' + sel;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ file, line, col: at ? at.col : undefined, message: 'Control ' + sel.trim() + ' is about ' + Math.round(est.px) + 'px tall (needs 24; estimate, confirm with 4E)', evidence: ev(sel.trim() + (at ? ' { ' + at.prop + ': ' + at.value + ' }' : '')) });
  };
  for (const [sel, props] of base) {
    const withProp = new Map();
    for (const [k, v] of props) withProp.set(k, { ...v, prop: k });
    const est = estimateHeight(withProp, index);
    if (est && est.px < 24) emit(sel, est);
  }
  for (const { sel, rule, sheet } of phone) {
    const merged = new Map();
    for (const [k, v] of base.get(sel) || []) merged.set(k, { ...v, prop: k });
    for (const d of rule.decls) merged.set(d.prop, { value: d.value, line: d.line, col: d.col, file: sheet.path, prop: d.prop });
    const est = estimateHeight(merged, index);
    if (est && est.px < 24) emit(sel, est);
  }

  // job action on phones: estimate from the cascade, so it is flagged as an estimate
  const action = ctx.design && ctx.design.job && trim(ctx.design.job.action);
  if (action) {
    for (const doc of ctx.docs) {
      const sheets = ctx.sheetsFor(doc);
      if (!sheets.length) continue;
      const nodes = doc.elements.filter((e) => e.tag === 'a' && trim(e.attrs.href) === action);
      if (ctx.design.job.form) {
        for (const e of doc.elements) {
          if ((e.tag === 'button' && (trim(e.attrs.type) || 'submit').toLowerCase() === 'submit') || (e.tag === 'input' && trim(e.attrs.type).toLowerCase() === 'submit')) {
            let inForm = false;
            for (let p = e.parent; p; p = p.parent) if (p.tag === 'form') inForm = true;
            if (inForm) nodes.push(e);
          }
        }
      }
      for (const el of nodes) {
        const r = computeSimple(el, sheets, ['height', 'min-height', 'block-size', 'min-block-size', 'padding', 'padding-top', 'padding-bottom', 'padding-block', 'font-size', 'line-height']);
        const props = new Map();
        for (const [k, v] of Object.entries(r)) props.set(k, { value: v.value, line: el.line, col: el.col, file: doc.path, prop: k });
        const est = estimateHeight(props, index);
        if (!est || est.px >= 44) continue;
        out.push({
          file: doc.path, line: el.line, col: el.col, downgrade: true,
          message: 'Main action is about ' + Math.round(est.px) + 'px tall on phones (needs 44; estimate, confirm with 4E)',
          evidence: ev('<' + el.tag + (el.attrs.href ? ' href="' + el.attrs.href + '"' : '') + '>'),
        });
      }
    }
  }
  return out;
});

// ---- a11y-motion-pref (site)
add('a11y-motion-pref', (ctx) => {
  let first = null;
  let hasQuery = false;
  for (const sheet of ctx.sheets) {
    for (const rule of sheet.rules) {
      if (inContext(rule, /prefers-reduced-motion/i)) hasQuery = true;
      if (first) continue;
      for (const d of rule.decls) {
        if ((d.prop === 'transition' || d.prop === 'transition-property') && /(^|[\s,])transform(?![\w-])/i.test(d.value)) first = { file: sheet.path, line: d.line, col: d.col, ev: d.prop + ': ' + d.value };
        else if (d.prop === 'scroll-behavior' && /smooth/i.test(d.value)) first = { file: sheet.path, line: d.line, col: d.col, ev: 'scroll-behavior: smooth' };
        if (first) break;
      }
    }
    if (!first && sheet.keyframes && sheet.keyframes.length) {
      const k = sheet.keyframes[0];
      first = { file: sheet.path, line: k.line, ev: '@keyframes ' + k.name };
    }
  }
  if (hasQuery) return [];
  for (const doc of ctx.docs) {
    for (const st of doc.styles || []) if (/prefers-reduced-motion/i.test(st.text || '')) return [];
    for (const s of ctx.localScripts(doc)) if (/prefers-reduced-motion/i.test(s.text)) return [];
  }
  if (!first) return [];
  return [{ file: first.file, line: first.line, col: first.col, message: 'Motion is used but no prefers-reduced-motion query exists anywhere', evidence: ev(first.ev) }];
});

// ---- a11y-moving-content
function infiniteIn(rule) {
  for (const d of rule.decls) {
    if (d.prop === 'animation' && /\binfinite\b/i.test(d.value) && !/^\s*none\b/i.test(d.value)) return d;
    if (d.prop === 'animation-iteration-count' && /\binfinite\b/i.test(d.value)) return d;
  }
  return null;
}

const SPINNER = /spin|rotate|loader|loading|throbber/i;

add('a11y-moving-content', (ctx, doc) => {
  if (!isDoc(doc)) return [];
  const out = [];
  for (const el of doc.elements) {
    if (el.tag === 'marquee') out.push({ file: doc.path, line: el.line, col: el.col, message: 'Marquee text moves with no way to stop it', evidence: '<marquee>' });
  }
  const hasPause = doc.elements.some((e) => {
    if (e.tag !== 'button' && trim(e.attrs.role).toLowerCase() !== 'button') return false;
    const t = (doc.textOf(e, { mode: 'machine' }) + ' ' + trim(e.attrs['aria-label']) + ' ' + trim(e.attrs.title)).toLowerCase();
    return /\b(pause|stop|play)\b/.test(t);
  });
  for (const el of doc.elements) {
    if (el.tag !== 'video' || el.attrs.autoplay === undefined) continue;
    const muted = el.attrs.muted !== undefined;
    const controls = el.attrs.controls !== undefined;
    if (!muted) out.push({ file: doc.path, line: el.line, col: el.col, message: 'Video autoplays with sound', evidence: '<video autoplay>' });
    else if (!controls && !hasPause) out.push({ file: doc.path, line: el.line, col: el.col, message: 'Autoplay video has no pause control', evidence: '<video autoplay muted>' });
  }
  const sheets = ctx.sheetsFor(doc);
  const reported = new Set();
  for (const sheet of sheets) {
    for (const rule of sheet.rules) {
      if (inContext(rule, /prefers-reduced-motion\s*:\s*reduce/i) || isPrint(rule)) continue;
      const d = infiniteIn(rule);
      if (!d) continue;
      const names = [];
      for (const x of rule.decls) if (x.prop === 'animation' || x.prop === 'animation-name') names.push(x.value);
      const selText = rule.selectors.join(', ');
      if (SPINNER.test(names.join(' ')) || SPINNER.test(selText)) continue;
      const wd = rule.decls.find((x) => x.prop === 'width');
      const hd = rule.decls.find((x) => x.prop === 'height');
      const wpx = wd ? parseLength(wd.value, { fontSize: 16 }) : null;
      const hpx = hd ? parseLength(hd.value, { fontSize: 16 }) : null;
      if ((wpx !== null && wpx <= 24) || (wd === undefined && hpx !== null && hpx <= 24)) continue;
      for (const sel of rule.selectors) {
        let nodes = [];
        try { nodes = doc.find((n) => matchesSimple(sel, n)); } catch { nodes = []; }
        for (const n of nodes) {
          const wAttr = parseFloat(n.attrs.width);
          if ((n.tag === 'img' || n.tag === 'svg') && Number.isFinite(wAttr) && wAttr <= 24) continue;
          const key = n.line + ':' + n.col;
          if (reported.has(key)) continue;
          reported.add(key);
          out.push({ file: doc.path, line: n.line, col: n.col, message: 'Infinite animation on ' + sel.trim() + ' with no way to stop it', evidence: ev(d.prop + ': ' + d.value) });
        }
      }
    }
  }
  return out;
});

// ---- a11y-headings
add('a11y-headings', (ctx, doc) => {
  if (!isDoc(doc) || !doc.isPage) return [];
  const out = [];
  const heads = doc.headings.filter((h) => !hiddenNode(h.node));
  if (!heads.some((h) => h.level === 1)) {
    const first = heads[0];
    out.push({ file: doc.path, line: first ? first.node.line : 1, message: 'The page has no h1', evidence: first ? '<h' + first.level + '>' + ev(first.text) : undefined });
  }
  let prev = 0;
  for (const h of heads) {
    if (prev && h.level > prev + 1) out.push({ file: doc.path, line: h.node.line, col: h.node.col, message: 'Heading level skips from h' + prev + ' to h' + h.level, evidence: ev('<h' + h.level + '>' + h.text) });
    prev = h.level;
  }
  return out;
});

// ---- a11y-landmarks
add('a11y-landmarks', (ctx, doc) => {
  if (!isDoc(doc) || !doc.isPage) return [];
  if (doc.elements.some((e) => e.tag === 'main' || trim(e.attrs.role).toLowerCase() === 'main')) return [];
  const body = doc.elements.find((e) => e.tag === 'body');
  return [{ file: doc.path, line: body ? body.line : 1, message: 'The page has no main element' }];
});

// ---- a11y-skip-link
add('a11y-skip-link', (ctx, doc) => {
  if (!isDoc(doc) || !doc.isPage) return [];
  const order = new Map(doc.elements.map((e, i) => [e, i]));
  let nav = null;
  for (const el of doc.elements) {
    if (el.tag !== 'nav' && trim(el.attrs.role).toLowerCase() !== 'navigation') continue;
    const links = descendants(el).filter((d) => d.tag === 'a' && d.attrs.href !== undefined);
    if (links.length >= 5) { nav = { el, first: links[0] }; break; }
  }
  if (!nav) return [];
  const limit = order.get(nav.first);
  for (const el of doc.elements) {
    if (order.get(el) >= limit) break;
    if (el.tag !== 'a') continue;
    const href = trim(el.attrs.href);
    if (!/^#.+/.test(href)) continue;
    const target = byId(doc, href.slice(1));
    const text = doc.textOf(el, { mode: 'machine' }).toLowerCase();
    let toMain = /skip|jump to|main content/.test(text) || /^#(main|content|maincontent|main-content)$/i.test(href);
    if (target) {
      for (let p = target; p; p = p.parent) if (p.tag === 'main') toMain = true;
    }
    if (toMain) return [];
  }
  return [{ file: doc.path, line: nav.el.line, col: nav.el.col, message: 'Navigation has ' + descendants(nav.el).filter((d) => d.tag === 'a').length + ' links and no skip link near the top that jumps to the main area' }];
});

// ---- a11y-focus-obscured (site)
add('a11y-focus-obscured', (ctx) => {
  let found = null;
  let padded = false;
  let margined = false;
  for (const sheet of ctx.sheets) {
    for (const rule of sheet.rules) {
      for (const d of rule.decls) {
        if (/^scroll-margin(-top|-block|-block-start)?$/.test(d.prop)) margined = true;
        if (/^scroll-padding(-top|-block|-block-start)?$/.test(d.prop) && rule.selectors.some((s) => /^(html|:root)$/i.test(String(s).trim()))) padded = true;
      }
      if (found) continue;
      const headerish = rule.selectors.find((s) => /(^|[^\w-])(header|nav)(?![\w-])|\.[\w-]*(header|topbar|navbar|masthead|sticky)[\w-]*|\[role=["']?banner/i.test(lastCompound(s)));
      if (!headerish) continue;
      const pos = rule.decls.find((d) => d.prop === 'position' && /^(fixed|sticky)\b/i.test(trim(d.value)));
      if (!pos) continue;
      const top = rule.decls.find((d) => d.prop === 'top' || d.prop === 'inset' || d.prop === 'inset-block-start');
      if (!top) continue;
      found = { file: sheet.path, line: pos.line, col: pos.col, sel: headerish.trim(), value: pos.value };
    }
  }
  if (!found || padded || margined) return [];
  return [{ file: found.file, line: found.line, col: found.col, message: found.sel + ' is ' + trim(found.value) + ' with no scroll-padding-top or scroll-margin-top', evidence: ev(found.sel + ' { position: ' + found.value + ' }') }];
});

// ---- a11y-tabindex
add('a11y-tabindex', (ctx, doc) => {
  if (!isDoc(doc)) return [];
  const out = [];
  for (const el of doc.elements) {
    const t = el.attrs && el.attrs.tabindex;
    if (t === undefined) continue;
    const n = parseInt(trim(t), 10);
    if (Number.isFinite(n) && n > 0) out.push({ file: doc.path, line: posLine(el, 'tabindex'), col: posCol(el, 'tabindex'), message: 'tabindex="' + n + '" is above 0', evidence: ev('<' + el.tag + ' tabindex="' + n + '">') });
  }
  return out;
});

// ---- a11y-paste-block
const PASTE_PATTERNS = [
  /addEventListener\(\s*['"]paste['"][\s\S]{0,400}?preventDefault/g,
  /\.on\(\s*['"]paste['"][\s\S]{0,400}?(preventDefault|return\s+false)/g,
  /\bonpaste\s*=[\s\S]{0,200}?(return\s+false|preventDefault)/g,
];

function lineIn(text, index) {
  let n = 0;
  for (let i = 0; i < index && i < text.length; i++) if (text.charCodeAt(i) === 10) n++;
  return n;
}

const pasteSeen = new WeakMap();

add('a11y-paste-block', (ctx, doc) => {
  if (!isDoc(doc)) return [];
  const out = [];
  for (const el of doc.elements) {
    const v = el.attrs && el.attrs.onpaste;
    if (v !== undefined && /return\s+false|preventDefault/i.test(v)) out.push({ file: doc.path, line: posLine(el, 'onpaste'), col: posCol(el, 'onpaste'), message: 'Paste is blocked by an onpaste handler', evidence: ev('onpaste="' + trim(v) + '"') });
  }
  if (!pasteSeen.has(ctx)) pasteSeen.set(ctx, new Set());
  const seen = pasteSeen.get(ctx);
  const scan = (file, text, baseLine) => {
    for (const re of PASTE_PATTERNS) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text))) {
        const line = baseLine + lineIn(text, m.index);
        const key = file + ':' + line;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ file, line, message: 'A script cancels paste in a field', evidence: ev(m[0].split('\n')[0]) });
      }
    }
  };
  for (const s of doc.scripts) if (!s.src && s.text) scan(doc.path, s.text, s.line);
  for (const s of ctx.localScripts(doc)) if (!s.inline) scan(s.path, s.text, 1);
  return out;
});

// ---- a11y-input-purpose
const DEFAULT_PERSONAL = [
  'name', 'firstname', 'lastname', 'fullname', 'givenname', 'familyname', 'surname', 'email', 'emailaddress', 'phone', 'tel', 'telephone',
  'mobile', 'cell', 'address', 'street', 'streetaddress', 'address1', 'address2', 'city', 'postal', 'postalcode', 'zip', 'zipcode', 'postcode',
  'province', 'state', 'country', 'birthday', 'dob', 'organization',
];
const NOT_PERSONAL = new Set(['company', 'business', 'project', 'pet', 'file', 'product', 'item', 'card', 'site', 'domain', 'brand', 'team', 'shop', 'store']);

function personalSet(ctx) {
  const list = (ctx.words && Array.isArray(ctx.words.personalFieldHints)) ? ctx.words.personalFieldHints : [];
  const set = new Set(DEFAULT_PERSONAL);
  for (const w of list) set.add(String(w).toLowerCase().replace(/[^a-z0-9]/g, ''));
  return set;
}

add('a11y-input-purpose', (ctx, doc) => {
  if (!isDoc(doc)) return [];
  const hints = personalSet(ctx);
  const out = [];
  for (const el of doc.elements) {
    if (el.tag !== 'input') continue;
    const a = el.attrs || {};
    const type = trim(a.type).toLowerCase();
    if (/^(hidden|submit|button|reset|image|checkbox|radio|file|range|color|password|search|number|date|datetime-local|month|week|time)$/.test(type)) continue;
    if (a.autocomplete !== undefined && trim(a.autocomplete) !== '') continue;
    if (hiddenNode(el) || trim(a['aria-hidden']).toLowerCase() === 'true') continue;
    let match = type === 'email' || type === 'tel';
    if (!match) {
      for (const raw of [a.name, a.id]) {
        const s = trim(raw);
        if (!s) continue;
        const tokens = s.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
        if (tokens.some((t) => NOT_PERSONAL.has(t))) continue;
        const joined = tokens.join('');
        if (hints.has(joined) || tokens.some((t) => hints.has(t))) { match = true; break; }
      }
    }
    if (match) out.push({ file: doc.path, line: el.line, col: el.col, message: 'Personal field has no autocomplete attribute', evidence: ev('<input' + (a.name ? ' name="' + a.name + '"' : '') + (type ? ' type="' + type + '"' : '') + '>') });
  }
  return out;
});

// ---- a11y-iframe-title
add('a11y-iframe-title', (ctx, doc) => {
  if (!isDoc(doc)) return [];
  const out = [];
  for (const el of doc.elements) {
    if (el.tag !== 'iframe') continue;
    const a = el.attrs || {};
    if (trim(a.title) || trim(a['aria-label']) || trim(a['aria-labelledby'])) continue;
    if (/^(presentation|none)$/i.test(trim(a.role)) || trim(a['aria-hidden']).toLowerCase() === 'true') continue;
    out.push({ file: doc.path, line: el.line, col: el.col, message: 'Frame has no title', evidence: ev('<iframe src="' + trim(a.src) + '">') });
  }
  return out;
});

// ---- a11y-title-generic
add('a11y-title-generic', (ctx, doc) => {
  if (!isDoc(doc) || !doc.isPage) return [];
  const title = trim(doc.title);
  if (!title) return [];
  const generic = new Set(((ctx.words && ctx.words.genericTitles) || []).map((w) => String(w).toLowerCase()));
  const oneWord = !/\s/.test(title);
  if (!oneWord && !generic.has(title.toLowerCase())) return [];
  const el = doc.elements.find((e) => e.tag === 'title');
  return [{ file: doc.path, line: el ? el.line : 1, message: 'The page title "' + ev(title) + '" says nothing about the page', evidence: ev(title) }];
});

// ---- a11y-role-button-keys
add('a11y-role-button-keys', (ctx, doc) => {
  if (!isDoc(doc)) return [];
  const out = [];
  for (const el of doc.elements) {
    const a = el.attrs || {};
    if (trim(a.role).toLowerCase() !== 'button' || a.onclick === undefined) continue;
    if (el.tag === 'button' || el.tag === 'input') continue;
    if (a.onkeydown !== undefined || a.onkeyup !== undefined || a.onkeypress !== undefined) continue;
    out.push({ file: doc.path, line: el.line, col: el.col, message: '<' + el.tag + ' role="button"> has a click handler and no key handler', evidence: ev('<' + el.tag + ' role="button" onclick="' + trim(a.onclick) + '">') });
  }
  return out;
});

export { rules };
