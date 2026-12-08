// 3C_css.mjs
// Purpose: tolerant CSS parser, nesting flattener, var() resolution, simple selector matching,
// a small cascade estimate and length parsing.
// Copyright 2026 Malik Baptiste. MIT License.
//
// Shapes:
//   Sheet   { path, rules, fontFaces, keyframes, imports, comments, errors }
//   Rule    { selectors (nesting already flattened), decls, line, col, endLine, context:[{ name, prelude }] }
//           A rule produced by flattening CSS nesting also has nested: true.
//           Rules inside @media, @supports, @container, @layer, @scope get that wrapper in context.
//           Declarations written directly inside a nested at-rule become a Rule for the parent selectors.
//           Other at-rules with declarations (@page, @property) become a Rule whose selector is "@name prelude".
//   Decl    { prop, value, important, line, col }  (prop lower-cased except custom properties)
//   fontFaces  [{ decls, family, src, weight, style, display, line }]
//   keyframes  [{ name, frames:[{ selector, decls, line }], line, endLine }]
//   imports    [{ raw, url, line }]
//   comments   [{ text, line, endLine }]
//   errors     [{ message, line }]
// Line numbers are 1-based. lineOffset is added to every line, so an inline style block whose text starts on
// page line L is parsed with lineOffset L - 1.
//
// allDecls(sheets) returns [{ prop, value, important, line, col, rule, sheet, file, selectors, context }]
// for every declaration inside style rules (not font-face or keyframes; read those from the sheet).
//
// computeSimple is an estimate only. It ignores rules inside @media (except all and screen) and @container,
// pseudo-classes other than :root, :where and :is, and layer order. Every value it returns has estimate: true.

import { extractColors } from './3D_color.mjs';

const GROUP_AT_RULES = new Set(['media', 'supports', 'container', 'layer', 'scope', 'starting-style', 'document', '-moz-document']);

// ---------- parser ----------

class Parser {
  constructor(text, lineOffset) {
    this.src = String(text ?? '').replace(/^\ufeff/, '');
    this.pos = 0;
    this.lineOffset = lineOffset || 0;
    this.lineStarts = [0];
    const s = this.src;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '\n') this.lineStarts.push(i + 1);
      else if (s[i] === '\r' && s[i + 1] !== '\n') this.lineStarts.push(i + 1);
    }
    this.sheet = { path: '', rules: [], fontFaces: [], keyframes: [], imports: [], comments: [], errors: [] };
  }

  lineAt(pos) {
    let lo = 0;
    let hi = this.lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.lineStarts[mid] <= pos) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1 + this.lineOffset;
  }

  colAt(pos) {
    return pos - this.lineStarts[this.lineAt(pos) - 1 - this.lineOffset] + 1;
  }

  error(message, pos) {
    this.sheet.errors.push({ message, line: this.lineAt(pos) });
  }

  // Reads a comment starting at this.pos (which points at "/*"). Records it and moves past it.
  readComment() {
    const start = this.pos;
    const end = this.src.indexOf('*/', start + 2);
    const stop = end === -1 ? this.src.length : end;
    if (end === -1) this.error('unterminated comment', start);
    this.sheet.comments.push({
      text: this.src.slice(start + 2, stop).trim(),
      line: this.lineAt(start),
      endLine: this.lineAt(Math.max(start, (end === -1 ? this.src.length : end + 1) - 1)),
    });
    this.pos = end === -1 ? this.src.length : end + 2;
  }

  skipSpace() {
    const s = this.src;
    for (;;) {
      while (this.pos < s.length && /\s/.test(s[this.pos])) this.pos++;
      if (s[this.pos] === '/' && s[this.pos + 1] === '*') this.readComment();
      else break;
    }
  }

  // Reads up to the next top-level "{", ";" or "}". Returns { text, start, end } where end is the stop character
  // (not consumed for "}"), or "eof". Comments inside the statement are recorded and removed.
  readStatement() {
    const s = this.src;
    const start = this.pos;
    let text = '';
    let paren = 0;
    let bracket = 0;
    while (this.pos < s.length) {
      const ch = s[this.pos];
      if (ch === '/' && s[this.pos + 1] === '*') {
        this.readComment();
        text += ' ';
        continue;
      }
      if (ch === '"' || ch === "'") {
        let j = this.pos + 1;
        while (j < s.length && s[j] !== ch && s[j] !== '\n') {
          if (s[j] === '\\') j++;
          j++;
        }
        text += s.slice(this.pos, j + 1);
        this.pos = j + 1;
        continue;
      }
      if (ch === '\\') {
        text += s.slice(this.pos, this.pos + 2);
        this.pos += 2;
        continue;
      }
      if (ch === '(') paren++;
      else if (ch === ')') paren = Math.max(0, paren - 1);
      else if (ch === '[') bracket++;
      else if (ch === ']') bracket = Math.max(0, bracket - 1);
      else if (paren === 0 && bracket === 0) {
        if (ch === '{') {
          this.pos++;
          return { text, start, end: '{' };
        }
        if (ch === ';') {
          this.pos++;
          return { text, start, end: ';' };
        }
        if (ch === '}') return { text, start, end: '}' };
      }
      text += ch;
      this.pos++;
    }
    return { text, start, end: 'eof' };
  }

  firstNonSpace(stmt) {
    const m = /\S/.exec(this.src.slice(stmt.start, stmt.start + 4000));
    return stmt.start + (m ? m.index : 0);
  }

  parseDecl(stmt) {
    const text = stmt.text;
    let depth = 0;
    let idx = -1;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
      else if (ch === ':' && depth === 0) {
        idx = i;
        break;
      }
    }
    if (idx === -1) return null;
    let prop = text.slice(0, idx).trim();
    if (!prop || /\s/.test(prop)) return null;
    if (!prop.startsWith('--')) prop = prop.toLowerCase();
    let value = text.slice(idx + 1).trim();
    let important = false;
    const im = /!\s*important\s*$/i.exec(value);
    if (im) {
      important = true;
      value = value.slice(0, im.index).trim();
    }
    const pos = this.firstNonSpace(stmt);
    return { prop, value, important, line: this.lineAt(pos), col: this.colAt(pos) };
  }

  // Parses a block body until its closing brace. ctx: { selectors|null, context, decls|null, frames|null }
  parseBody(ctx) {
    const s = this.src;
    for (;;) {
      this.skipSpace();
      if (this.pos >= s.length) return { closed: false, endPos: s.length };
      if (s[this.pos] === '}') {
        const endPos = this.pos;
        this.pos++;
        return { closed: true, endPos };
      }
      if (s[this.pos] === ';') {
        this.pos++;
        continue;
      }
      const stmt = this.readStatement();
      const text = stmt.text.trim();
      if (stmt.end === '{') {
        this.handleBlock(text, stmt, ctx);
        continue;
      }
      // statement ended by ; or } or end of file
      if (!text) continue;
      if (text[0] === '@') {
        this.handleAtStatement(text, stmt);
        continue;
      }
      const decl = this.parseDecl(stmt);
      if (!decl) {
        this.error('could not read declaration: ' + text.slice(0, 40), stmt.start);
        continue;
      }
      if (ctx.decls) ctx.decls.push(decl);
      else if (!ctx.discard) this.error('declaration outside a rule: ' + text.slice(0, 40), stmt.start);
    }
  }

  handleAtStatement(text, stmt) {
    const m = /^@([\w-]+)\s*([\s\S]*)$/.exec(text);
    if (!m) return;
    const name = m[1].toLowerCase();
    if (name === 'import') {
      const um = /^(?:url\(\s*)?["']?([^"')\s]+)["']?\s*\)?/.exec(m[2]);
      this.sheet.imports.push({ raw: text, url: um ? um[1] : '', line: this.lineAt(this.firstNonSpace(stmt)) });
    }
  }

  splitSelectors(prelude) {
    const out = [];
    let depth = 0;
    let cur = '';
    let quote = '';
    for (let i = 0; i < prelude.length; i++) {
      const ch = prelude[i];
      if (quote) {
        cur += ch;
        if (ch === '\\') cur += prelude[++i] ?? '';
        else if (ch === quote) quote = '';
        continue;
      }
      if (ch === '"' || ch === "'") quote = ch;
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
      if (ch === ',' && depth === 0) {
        out.push(cur);
        cur = '';
      } else cur += ch;
    }
    out.push(cur);
    return out.map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  }

  flatten(parents, children) {
    if (!parents || !parents.length) return children;
    const out = [];
    for (const child of children) {
      for (const parent of parents) {
        if (child.includes('&')) out.push(child.replace(/&/g, parent));
        else out.push(parent + ' ' + child);
      }
    }
    return out;
  }

  handleBlock(prelude, stmt, ctx) {
    const pos = this.firstNonSpace(stmt);
    const line = this.lineAt(pos);
    const col = this.colAt(pos);
    if (prelude[0] === '@') {
      const m = /^@([\w-]+)\s*([\s\S]*)$/.exec(prelude);
      const name = m ? m[1].toLowerCase() : '';
      const rest = m ? m[2].trim() : '';
      if (GROUP_AT_RULES.has(name)) {
        const context = [...ctx.context, { name, prelude: rest }];
        let group = null;
        if (ctx.selectors) {
          group = { selectors: ctx.selectors, decls: [], line, col, endLine: line, context };
          this.sheet.rules.push(group);
        }
        const res = this.parseBody({ selectors: ctx.selectors, context, decls: group ? group.decls : null });
        if (group) {
          group.endLine = this.lineAt(res.endPos);
          if (!group.decls.length) this.sheet.rules.splice(this.sheet.rules.indexOf(group), 1);
        }
        if (!res.closed) this.error('unclosed block for @' + name, pos);
        return;
      }
      if (name === 'font-face') {
        const decls = [];
        const res = this.parseBody({ selectors: null, context: ctx.context, decls });
        if (!res.closed) this.error('unclosed @font-face', pos);
        const get = (p) => {
          const d = decls.find((x) => x.prop === p);
          return d ? d.value : null;
        };
        this.sheet.fontFaces.push({
          decls,
          family: (get('font-family') || '').replace(/^["']|["']$/g, ''),
          src: get('src'),
          weight: get('font-weight'),
          style: get('font-style'),
          display: get('font-display'),
          line,
        });
        return;
      }
      if (/^(-[a-z]+-)?keyframes$/.test(name)) {
        const kf = { name: rest.replace(/^["']|["']$/g, ''), frames: [], line, endLine: line };
        this.parseKeyframes(kf);
        this.sheet.keyframes.push(kf);
        return;
      }
      if (name === 'property' || name === 'page' || name === 'counter-style' || name === 'font-feature-values' || name === 'position-try') {
        const rule = { selectors: ['@' + name + (rest ? ' ' + rest : '')], decls: [], line, col, endLine: line, context: [...ctx.context] };
        this.sheet.rules.push(rule);
        const res = this.parseBody({ selectors: null, context: ctx.context, decls: rule.decls });
        rule.endLine = this.lineAt(res.endPos);
        if (!res.closed) this.error('unclosed @' + name, pos);
        return;
      }
      // unknown at-rule block: read and discard
      const res = this.parseBody({ selectors: null, context: ctx.context, decls: null, discard: true });
      if (!res.closed) this.error('unclosed @' + name, pos);
      return;
    }
    // qualified rule
    const selectors = this.flatten(ctx.selectors, this.splitSelectors(prelude));
    const rule = { selectors, decls: [], line, col, endLine: line, context: [...ctx.context] };
    if (ctx.selectors) rule.nested = true;
    this.sheet.rules.push(rule);
    const res = this.parseBody({ selectors, context: ctx.context, decls: rule.decls });
    rule.endLine = this.lineAt(res.endPos);
    if (!res.closed) this.error('unclosed rule block', pos);
  }

  parseKeyframes(kf) {
    const s = this.src;
    for (;;) {
      this.skipSpace();
      if (this.pos >= s.length) {
        this.error('unclosed @keyframes', this.pos);
        return;
      }
      if (s[this.pos] === '}') {
        kf.endLine = this.lineAt(this.pos);
        this.pos++;
        return;
      }
      if (s[this.pos] === ';') {
        this.pos++;
        continue;
      }
      const stmt = this.readStatement();
      if (stmt.end !== '{') continue;
      const decls = [];
      const pos = this.firstNonSpace(stmt);
      this.parseBody({ selectors: null, context: [], decls });
      kf.frames.push({ selector: stmt.text.replace(/\s+/g, ' ').trim(), decls, line: this.lineAt(pos) });
    }
  }

  run() {
    const s = this.src;
    for (;;) {
      this.skipSpace();
      if (this.pos >= s.length) break;
      if (s[this.pos] === '}') {
        this.error('unexpected }', this.pos);
        this.pos++;
        continue;
      }
      this.parseBodyTop();
    }
    return this.sheet;
  }

  // One top-level statement.
  parseBodyTop() {
    const ctx = { selectors: null, context: [], decls: null };
    const stmt = this.readStatement();
    const text = stmt.text.trim();
    if (stmt.end === '{') this.handleBlock(text, stmt, ctx);
    else if (text) {
      if (text[0] === '@') this.handleAtStatement(text, stmt);
      else this.error('declaration outside a rule: ' + text.slice(0, 40), stmt.start);
    }
  }
}

export function parseCSS(text, { path = '', lineOffset = 0 } = {}) {
  const parser = new Parser(text, lineOffset);
  const sheet = parser.run();
  sheet.path = path;
  return sheet;
}

export function parseInlineStyle(text, line = 1) {
  const parser = new Parser(text, line - 1);
  const decls = [];
  const s = parser.src;
  for (;;) {
    parser.skipSpace();
    if (parser.pos >= s.length) break;
    if (s[parser.pos] === ';' || s[parser.pos] === '}') {
      parser.pos++;
      continue;
    }
    const stmt = parser.readStatement();
    if (stmt.end === '{') continue;
    const d = parser.parseDecl(stmt);
    if (d) decls.push(d);
  }
  return decls;
}

// ---------- flat declaration list ----------

export function allDecls(sheets) {
  const out = [];
  for (const sheet of sheets || []) {
    for (const rule of sheet.rules) {
      for (const d of rule.decls) {
        out.push({ ...d, rule, sheet, file: sheet.path, selectors: rule.selectors, context: rule.context });
      }
    }
  }
  return out;
}

// ---------- custom properties ----------

function conditionalContext(context) {
  return context.some((c) => {
    if (c.name === 'container') return true;
    if (c.name === 'media') return !/^(all|screen)$/i.test(c.prelude.trim());
    return false;
  });
}

// Returns a Map of custom property name to value. Root-level definitions (:root or html) win over others;
// later definitions win over earlier ones. Definitions inside conditional media or container rules are ignored
// by the Map. index.all holds every definition: name to [{ value, selectors, context, line, file }].
export function buildVarIndex(sheets) {
  const index = new Map();
  index.all = new Map();
  const rootDefs = [];
  for (const sheet of sheets || []) {
    for (const rule of sheet.rules) {
      for (const d of rule.decls) {
        if (!d.prop.startsWith('--')) continue;
        if (!index.all.has(d.prop)) index.all.set(d.prop, []);
        index.all.get(d.prop).push({ value: d.value, selectors: rule.selectors, context: rule.context, line: d.line, file: sheet.path });
        if (conditionalContext(rule.context)) continue;
        const rootish = rule.selectors.some((s) => /^(:root|html)$/i.test(s.trim()));
        if (rootish) rootDefs.push(d);
        else index.set(d.prop, d.value);
      }
    }
  }
  for (const d of rootDefs) index.set(d.prop, d.value);
  return index;
}

function replaceVars(s, index) {
  let out = '';
  let i = 0;
  const lower = s.toLowerCase();
  while (i < s.length) {
    const at = lower.indexOf('var(', i);
    if (at === -1) {
      out += s.slice(i);
      break;
    }
    out += s.slice(i, at);
    let depth = 1;
    let j = at + 4;
    while (j < s.length && depth > 0) {
      if (s[j] === '(') depth++;
      else if (s[j] === ')') depth--;
      j++;
    }
    if (depth !== 0) {
      out += s.slice(at);
      break;
    }
    const inner = s.slice(at + 4, j - 1);
    let comma = -1;
    let d = 0;
    for (let k = 0; k < inner.length; k++) {
      if (inner[k] === '(') d++;
      else if (inner[k] === ')') d--;
      else if (inner[k] === ',' && d === 0) {
        comma = k;
        break;
      }
    }
    const name = (comma === -1 ? inner : inner.slice(0, comma)).trim();
    const fallback = comma === -1 ? null : inner.slice(comma + 1).trim();
    const found = index && index.get ? index.get(name) : undefined;
    if (found !== undefined) out += found;
    else if (fallback !== null) out += fallback;
    else out += s.slice(at, j);
    i = j;
  }
  return out;
}

// Replaces var(--x, fallback) with the indexed value, up to depth rounds (a chain of 4 names resolves with 4).
export function resolveVar(value, index, depth = 4) {
  let out = String(value ?? '');
  for (let pass = 0; pass < depth && /var\(/i.test(out); pass++) {
    const next = replaceVars(out, index);
    if (next === out) break;
    out = next;
  }
  return out;
}

// ---------- selectors ----------

export function classesInSelector(sel) {
  const cleaned = String(sel ?? '').replace(/\[[^\]]*\]/g, '').replace(/"[^"]*"|'[^']*'/g, '');
  const out = [];
  const re = /\.((?:\\.|[\w\u00a0-\uffff-])+)/g;
  let m;
  while ((m = re.exec(cleaned))) {
    const name = m[1].replace(/\\(.)/g, '$1');
    if (/^\d/.test(name)) continue;
    out.push(name);
  }
  return out;
}

const selectorCache = new Map();

function splitCompoundList(text) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

// Parses one complex selector into [{ comb, compound }] left to right. comb is the combinator that
// links this compound to the previous one (' ', '>', '+', '~'); the first entry has comb ''.
function parseComplex(text) {
  const parts = [];
  let i = 0;
  const n = text.length;
  let comb = '';
  let compound = null;
  const flush = () => {
    if (compound) {
      parts.push({ comb, compound });
      compound = null;
      comb = '';
    }
  };
  const fresh = () => ({ tag: null, ids: [], classes: [], attrs: [], pseudos: [], bad: false });
  while (i < n) {
    const ch = text[i];
    if (/\s/.test(ch)) {
      flush();
      if (!comb && parts.length) comb = ' ';
      i++;
      continue;
    }
    if (ch === '>' || ch === '+' || ch === '~') {
      flush();
      comb = ch;
      i++;
      continue;
    }
    if (!compound) compound = fresh();
    if (ch === '*') {
      compound.tag = '*';
      i++;
    } else if (ch === '.' || ch === '#') {
      const m = /^(?:\\.|[\w\u00a0-\uffff-])+/.exec(text.slice(i + 1));
      if (!m) {
        compound.bad = true;
        i++;
        continue;
      }
      const name = m[0].replace(/\\(.)/g, '$1');
      (ch === '.' ? compound.classes : compound.ids).push(name);
      i += 1 + m[0].length;
    } else if (ch === '[') {
      const end = text.indexOf(']', i);
      if (end === -1) {
        compound.bad = true;
        break;
      }
      const m = /^\s*([\w\u00a0-\uffff:-]+)\s*(?:([~|^$*]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\s\]]+))\s*([iIsS])?)?\s*$/.exec(text.slice(i + 1, end));
      if (!m) compound.bad = true;
      else compound.attrs.push({ name: m[1].toLowerCase(), op: m[2] || '', value: m[3] ?? m[4] ?? m[5] ?? '', ci: (m[6] || '').toLowerCase() === 'i' });
      i = end + 1;
    } else if (ch === ':') {
      const dbl = text[i + 1] === ':';
      const m = /^:{1,2}([\w-]+)/.exec(text.slice(i));
      if (!m) {
        compound.bad = true;
        i++;
        continue;
      }
      let arg = null;
      let j = i + m[0].length;
      if (text[j] === '(') {
        let depth = 1;
        let k = j + 1;
        while (k < n && depth > 0) {
          if (text[k] === '(') depth++;
          else if (text[k] === ')') depth--;
          k++;
        }
        arg = text.slice(j + 1, k - 1);
        j = k;
      }
      compound.pseudos.push({ name: m[1].toLowerCase(), arg, element: dbl });
      i = j;
    } else if (/[\w\u00a0-\uffff-]/.test(ch) || ch === '\\') {
      const m = /^(?:\\.|[\w\u00a0-\uffff-])+/.exec(text.slice(i));
      compound.tag = m[0].toLowerCase();
      i += m[0].length;
    } else {
      compound.bad = true;
      i++;
    }
  }
  flush();
  return parts;
}

function parseSelectorList(text) {
  let hit = selectorCache.get(text);
  if (!hit) {
    hit = splitCompoundList(text).map(parseComplex);
    if (selectorCache.size > 5000) selectorCache.clear();
    selectorCache.set(text, hit);
  }
  return hit;
}

function elementSiblings(node) {
  return node.parent ? node.parent.children.filter((c) => c.type === 'element') : [node];
}

function matchCompound(c, node) {
  if (!node || node.type !== 'element' || node.tag === '#root') return false;
  if (c.bad) return false;
  if (c.tag && c.tag !== '*' && c.tag !== node.tag) return false;
  if (c.ids.length && !c.ids.every((id) => node.attrs.id === id)) return false;
  if (c.classes.length) {
    const have = String(node.attrs.class || '').split(/\s+/);
    if (!c.classes.every((k) => have.includes(k))) return false;
  }
  for (const a of c.attrs) {
    if (!(a.name in node.attrs)) return false;
    if (!a.op) continue;
    let have = String(node.attrs[a.name]);
    let want = a.value;
    if (a.ci) {
      have = have.toLowerCase();
      want = want.toLowerCase();
    }
    if (a.op === '=' && have !== want) return false;
    if (a.op === '~=' && !have.split(/\s+/).includes(want)) return false;
    if (a.op === '|=' && !(have === want || have.startsWith(want + '-'))) return false;
    if (a.op === '^=' && !(want && have.startsWith(want))) return false;
    if (a.op === '$=' && !(want && have.endsWith(want))) return false;
    if (a.op === '*=' && !(want && have.includes(want))) return false;
  }
  for (const p of c.pseudos) {
    if (p.element) return false;
    if (p.name === 'root' && p.arg === null) {
      if (node.tag !== 'html') return false;
    } else if ((p.name === 'where' || p.name === 'is') && p.arg !== null) {
      if (!matchList(parseSelectorList(p.arg), node)) return false;
    } else return false;
  }
  return true;
}

function matchChain(parts, idx, node) {
  if (!matchCompound(parts[idx].compound, node)) return false;
  if (idx === 0) return true;
  const comb = parts[idx].comb;
  if (comb === '>') return node.parent ? matchChain(parts, idx - 1, node.parent) : false;
  if (comb === ' ') {
    for (let p = node.parent; p; p = p.parent) if (matchChain(parts, idx - 1, p)) return true;
    return false;
  }
  const sibs = elementSiblings(node);
  const at = sibs.indexOf(node);
  if (comb === '+') return at > 0 && matchChain(parts, idx - 1, sibs[at - 1]);
  if (comb === '~') {
    for (let k = at - 1; k >= 0; k--) if (matchChain(parts, idx - 1, sibs[k])) return true;
    return false;
  }
  return false;
}

function matchList(list, node) {
  return list.some((parts) => parts.length > 0 && matchChain(parts, parts.length - 1, node));
}

// True when the selector (a comma list is allowed) matches the element node. See the header for limits.
export function matchesSimple(sel, node) {
  if (!node || node.type !== 'element') return false;
  return matchList(parseSelectorList(String(sel ?? '')), node);
}

function specificityOf(parts) {
  let a = 0;
  let b = 0;
  let c = 0;
  for (const { compound } of parts) {
    a += compound.ids.length;
    b += compound.classes.length + compound.attrs.length;
    if (compound.tag && compound.tag !== '*') c++;
    for (const p of compound.pseudos) {
      if (p.element) c++;
      else if (p.name === 'where') continue;
      else if (p.name === 'is' && p.arg !== null) {
        const inner = parseSelectorList(p.arg).map(specificityOf);
        const best = inner.sort((x, y) => y - x)[0] || 0;
        a += Math.floor(best / 10000);
        b += Math.floor((best % 10000) / 100);
        c += best % 100;
      } else b++;
    }
  }
  return a * 10000 + b * 100 + c;
}

// ---------- lengths ----------

class LengthError extends Error {}

function evalLength(text, opts) {
  let pos = 0;
  const s = text;
  const ws = () => {
    while (pos < s.length && /\s/.test(s[pos])) pos++;
  };
  const unitPx = (unit) => {
    const vw = opts.viewport.width / 100;
    const vh = opts.viewport.height / 100;
    switch (unit) {
      case 'px': return 1;
      case 'rem': return opts.rootFontSize;
      case 'em': return opts.fontSize;
      case 'ch': return opts.fontSize * 0.5;
      case 'ex': return opts.fontSize * 0.5;
      case 'vw': case 'svw': case 'lvw': case 'dvw': return vw;
      case 'vh': case 'svh': case 'lvh': case 'dvh': return vh;
      case 'vmin': case 'svmin': case 'lvmin': case 'dvmin': return Math.min(vw, vh);
      case 'vmax': case 'svmax': case 'lvmax': case 'dvmax': return Math.max(vw, vh);
      case 'pt': return 4 / 3;
      case 'pc': return 16;
      case 'in': return 96;
      case 'cm': return 96 / 2.54;
      case 'mm': return 96 / 25.4;
      case 'q': return 96 / 101.6;
      case '%': return opts.percentBase / 100;
      default: throw new LengthError('unit ' + unit);
    }
  };
  function expr() {
    let left = term();
    for (;;) {
      ws();
      const ch = s[pos];
      if (ch === '+' || ch === '-') {
        pos++;
        const right = term();
        left = { v: ch === '+' ? left.v + right.v : left.v - right.v, u: left.u && right.u };
      } else return left;
    }
  }
  function term() {
    let left = factor();
    for (;;) {
      ws();
      const ch = s[pos];
      if (ch === '*' || ch === '/') {
        pos++;
        const right = factor();
        if (ch === '*') left = { v: left.v * right.v, u: left.u && right.u };
        else {
          if (right.v === 0) throw new LengthError('divide by zero');
          if (left.u && !right.u) throw new LengthError('unitless over length');
          left = { v: left.v / right.v, u: left.u === right.u };
        }
      } else return left;
    }
  }
  function factor() {
    ws();
    const ch = s[pos];
    if (ch === '-' || ch === '+') {
      pos++;
      const f = factor();
      return ch === '-' ? { v: -f.v, u: f.u } : f;
    }
    if (ch === '(') {
      pos++;
      const v = expr();
      ws();
      if (s[pos] !== ')') throw new LengthError('missing )');
      pos++;
      return v;
    }
    const fn = /^([a-z-]+)\(/.exec(s.slice(pos));
    if (fn) {
      pos += fn[0].length;
      const name = fn[1];
      const args = [expr()];
      ws();
      while (s[pos] === ',') {
        pos++;
        args.push(expr());
        ws();
      }
      if (s[pos] !== ')') throw new LengthError('missing )');
      pos++;
      const vals = args.map((a) => a.v);
      const u = args.every((a) => a.u);
      if (name === 'calc' || name === '-webkit-calc') return args[0];
      if (name === 'min') return { v: Math.min(...vals), u };
      if (name === 'max') return { v: Math.max(...vals), u };
      if (name === 'clamp') {
        if (args.length !== 3) throw new LengthError('clamp needs 3 arguments');
        return { v: Math.max(vals[0], Math.min(vals[1], vals[2])), u };
      }
      throw new LengthError('function ' + name);
    }
    const nm = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/.exec(s.slice(pos));
    if (!nm) throw new LengthError('unexpected ' + s.slice(pos, pos + 6));
    pos += nm[0].length;
    const val = parseFloat(nm[0]);
    const um = /^(%|[a-z]+)/.exec(s.slice(pos));
    if (!um) return { v: val, u: true };
    pos += um[0].length;
    return { v: val * unitPx(um[0]), u: false };
  }
  const result = expr();
  ws();
  if (pos < s.length) throw new LengthError('trailing text');
  return result;
}

// Returns pixels, or null when the value cannot be read (var(), auto, unknown units, bare nonzero numbers).
// Options: fontSize (em, ch), rootFontSize (rem), viewport, percentBase (what 100% means; default fontSize).
export function parseLength(value, { fontSize = 16, rootFontSize = 16, viewport = { width: 390, height: 844 }, percentBase } = {}) {
  const text = String(value ?? '').trim().toLowerCase();
  if (!text || /var\(|env\(|attr\(/.test(text)) return null;
  try {
    const r = evalLength(text, { fontSize, rootFontSize, viewport, percentBase: percentBase ?? fontSize });
    if (!Number.isFinite(r.v)) return null;
    if (r.u && r.v !== 0) return null;
    return r.v;
  } catch (e) {
    if (e instanceof LengthError) return null;
    throw e;
  }
}

// ---------- cascade estimate ----------

const flatCache = new WeakMap();

function flatEntries(sheet) {
  let hit = flatCache.get(sheet);
  if (hit) return hit;
  hit = [];
  for (const rule of sheet.rules) {
    if (rule.selectors.some((s) => s[0] === '@')) continue;
    if (conditionalContext(rule.context)) continue;
    hit.push({ rule, lists: rule.selectors.map((s) => ({ s, parts: parseSelectorList(s)[0] || [] })) });
  }
  flatCache.set(sheet, hit);
  return hit;
}

function inherits(prop) {
  return prop === 'color' || prop === 'line-height' || prop === 'letter-spacing' || prop === 'text-transform' || prop.startsWith('font');
}

function stripNonColor(value) {
  return value.replace(/url\([^)]*\)/gi, ' ').replace(/(?:repeating-)?(?:linear|radial|conic)-gradient\((?:[^()]|\([^()]*\))*\)/gi, ' ');
}

// Pulls one longhand out of a shorthand declaration. Returns a string or null.
function fromShorthand(prop, d) {
  if (d.prop === 'background' && prop === 'background-color') {
    const colors = extractColors(stripNonColor(d.value));
    return colors.length ? colors[colors.length - 1].text : null;
  }
  if (d.prop === 'font' && /^(font-size|line-height|font-weight|font-style|font-family)$/.test(prop)) {
    const m = /^((?:(?:italic|oblique|normal|small-caps|bold|bolder|lighter|\d{3})\s+)*)([^\s/]+)(?:\s*\/\s*([^\s]+))?\s+([\s\S]+)$/i.exec(d.value.trim());
    if (!m) return null;
    if (prop === 'font-size') return m[2];
    if (prop === 'line-height') return m[3] || null;
    if (prop === 'font-family') return m[4].trim();
    const pre = m[1].trim().split(/\s+/).filter(Boolean);
    if (prop === 'font-weight') return pre.find((x) => /^(bold|bolder|lighter|\d{3})$/i.test(x)) || null;
    return pre.find((x) => /^(italic|oblique)$/i.test(x)) || null;
  }
  return null;
}

const varIndexCache = new WeakMap();

function varIndexFor(sheets) {
  if (sheets && typeof sheets === 'object') {
    let idx = varIndexCache.get(sheets);
    if (!idx) {
      idx = buildVarIndex(sheets);
      varIndexCache.set(sheets, idx);
    }
    return idx;
  }
  return buildVarIndex(sheets);
}

// Estimate of the computed value of each prop on an element. Returns { prop: { value, decl, estimate: true } }.
// A prop that cannot be found is left out. Values from the parent get inherited: true.
export function computeSimple(node, sheets, props = []) {
  const list = Array.isArray(sheets) ? sheets : sheets ? [sheets] : [];
  const index = varIndexFor(list);
  const matchCache = new Map();
  const inlineCache = new Map();
  const ruleSpec = (entry, el) => {
    let perNode = matchCache.get(el);
    if (!perNode) {
      perNode = new Map();
      matchCache.set(el, perNode);
    }
    if (perNode.has(entry)) return perNode.get(entry);
    let best = -1;
    for (const { parts } of entry.lists) {
      if (parts.length && matchChain(parts, parts.length - 1, el)) best = Math.max(best, specificityOf(parts));
    }
    perNode.set(entry, best);
    return best;
  };
  const inlineDecls = (el) => {
    if (!inlineCache.has(el)) inlineCache.set(el, el.attrs && el.attrs.style ? parseInlineStyle(el.attrs.style, el.line) : []);
    return inlineCache.get(el);
  };
  const compute = (el, prop, depth) => {
    let win = null;
    let order = 0;
    const consider = (decl, spec, inline) => {
      let value = decl.prop === prop ? decl.value : fromShorthand(prop, { ...decl, value: resolveVar(String(decl.value), index) });
      order++;
      if (value === null || value === undefined) return;
      const cand = { value, decl, important: decl.important, spec, inline, order };
      if (!win) win = cand;
      else {
        const rank = (c) => (c.important ? 4e9 : 0) + (c.inline ? 2e9 : 0) + c.spec;
        const a = rank(cand);
        const b = rank(win);
        if (a > b || (a === b && cand.order > win.order)) win = cand;
      }
    };
    for (const sheet of list) {
      for (const entry of flatEntries(sheet)) {
        const spec = ruleSpec(entry, el);
        if (spec < 0) continue;
        for (const d of entry.rule.decls) if (d.prop === prop || d.prop === 'background' || d.prop === 'font') consider(d, spec, false);
      }
    }
    for (const d of inlineDecls(el)) if (d.prop === prop || d.prop === 'background' || d.prop === 'font') consider(d, 1e9, true);
    const parent = el.parent && el.parent.tag !== '#root' ? el.parent : null;
    if (win) {
      let value = resolveVar(String(win.value), index).trim();
      const kw = value.toLowerCase();
      if (kw === 'inherit' || (kw === 'unset' && inherits(prop)) || (kw === 'currentcolor' && prop === 'color')) {
        if (parent && depth < 64) {
          const up = compute(parent, prop, depth + 1);
          return up ? { ...up, inherited: true } : null;
        }
        return null;
      }
      if (kw === 'initial' || kw === 'unset' || kw === 'revert') return null;
      return { value, decl: win.decl, estimate: true };
    }
    if (inherits(prop) && parent && depth < 64) {
      const up = compute(parent, prop, depth + 1);
      return up ? { ...up, inherited: true } : null;
    }
    return null;
  };
  const out = {};
  if (!node || node.type !== 'element') return out;
  for (const prop of props) {
    const r = compute(node, String(prop).toLowerCase(), 0);
    if (r) out[prop] = r;
  }
  return out;
}
