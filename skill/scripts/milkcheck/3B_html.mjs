// 3B_html.mjs
// Purpose: tolerant HTML tokenizer and tree builder with 1-based, CRLF-safe line numbers.
// Copyright 2026 Malik Baptiste. MIT License.
//
// parseHTML(text, { path }) returns a Doc. Notes for rule writers:
//   Node: { type: 'element'|'text'|'comment', tag, attrs, children, parent, line, col, endLine, text }
//     Elements have text ''. Text and comment nodes have the string in text (entities decoded in text nodes,
//     except inside script and style). attrs keys are lower-case; boolean attributes are ''.
//     Element nodes also carry attrPos: { name: { line, col } } for every attribute.
//     Whitespace-only text nodes are kept, so inline spacing survives.
//   Doc fields: path, source, isPage, root, elements (all elements in order), comments (comment nodes),
//     styles [{ text, line, node }]  (line is where the text starts; pass lineOffset = line - 1 to parseCSS),
//     inlineStyles [{ node, text, line }], scripts [{ node, src, text, line, inHead, attrs }]  (inHead means a head ancestor),
//     links [{ rel, href, node }] for link elements, meta [{ name, property, content, node, httpEquiv, charset }],
//     jsonld [{ data, error, line }], title, lang, headings [{ level, text, node }], forms (form element nodes).
//   Doc methods:
//     find(selectorOrFn, from = root) returns element nodes. A string uses the simple matcher from 3C.
//     byTag(tag, from = root), hasClass(node, name),
//     textOf(node, { mode: 'human' | 'machine' }) returns text with whitespace collapsed,
//     textLine(node, needle?) returns the line of the first non-blank text under node (or of the first text
//       node containing needle, compared lower-cased with collapsed whitespace); falls back to node.line.
//   head and title text are never part of textOf results for their ancestors (title text is read from doc.title).
//   Missing html, head and body elements are not invented. isPage is true when an html element exists.

import { matchesSimple } from './3C_css.mjs';

export const VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr',
]);

const RAW_TEXT = new Set(['script', 'style', 'textarea', 'title']);
const RAW_TEXT_LITERAL = new Set(['script', 'style']);

// Entity table. Values are code points so this file never contains the punctuation itself.
const NAMED_ENTITIES = {
  amp: 38, lt: 60, gt: 62, quot: 34, apos: 39, nbsp: 160, copy: 169, reg: 174, trade: 8482, hellip: 8230,
  mdash: 8212, ndash: 8211, lsquo: 8216, rsquo: 8217, ldquo: 8220, rdquo: 8221, sbquo: 8218, bdquo: 8222,
  laquo: 171, raquo: 187, lsaquo: 8249, rsaquo: 8250, bull: 8226, middot: 183, times: 215, divide: 247,
  deg: 176, plusmn: 177, frac12: 189, frac14: 188, frac34: 190, euro: 8364, pound: 163, yen: 165, cent: 162,
  sect: 167, para: 182, dagger: 8224, Dagger: 8225, larr: 8592, rarr: 8594, uarr: 8593, darr: 8595, harr: 8596,
  hearts: 9829, check: 10003, star: 9734, starf: 9733, infin: 8734, ne: 8800, le: 8804, ge: 8805, minus: 8722,
  micro: 181, sup1: 185, sup2: 178, sup3: 179, iexcl: 161, iquest: 191, shy: 173, ensp: 8194, emsp: 8195,
  thinsp: 8201, zwnj: 8204, zwj: 8205, lrm: 8206, rlm: 8207, prime: 8242, Prime: 8243, permil: 8240,
  agrave: 224, aacute: 225, acirc: 226, atilde: 227, auml: 228, aring: 229, aelig: 230, ccedil: 231,
  egrave: 232, eacute: 233, ecirc: 234, euml: 235, igrave: 236, iacute: 237, icirc: 238, iuml: 239,
  ntilde: 241, ograve: 242, oacute: 243, ocirc: 244, otilde: 245, ouml: 246, oslash: 248, ugrave: 249,
  uacute: 250, ucirc: 251, uuml: 252, szlig: 223, Agrave: 192, Aacute: 193, Acirc: 194, Auml: 196,
  Eacute: 201, Ntilde: 209, Ouml: 214, Uuml: 220, Ccedil: 199,
};
const LEGACY_NO_SEMICOLON = new Set(['amp', 'lt', 'gt', 'quot', 'nbsp', 'copy', 'reg']);

export function decodeEntities(s) {
  const str = String(s ?? '');
  if (!str.includes('&')) return str;
  return str.replace(/&(?:#(\d{1,7});?|#[xX]([0-9a-fA-F]{1,6});?|([A-Za-z][A-Za-z0-9]{1,31});?)/g, (whole, dec, hex, name) => {
    if (dec !== undefined || hex !== undefined) {
      const cp = dec !== undefined ? parseInt(dec, 10) : parseInt(hex, 16);
      if (!Number.isFinite(cp) || cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return '\ufffd';
      return String.fromCodePoint(cp);
    }
    const hasSemi = whole.endsWith(';');
    if (name in NAMED_ENTITIES && (hasSemi || LEGACY_NO_SEMICOLON.has(name))) return String.fromCodePoint(NAMED_ENTITIES[name]);
    return whole;
  });
}

// ---------- tree building rules ----------

const P_CLOSERS = new Set([
  'address', 'article', 'aside', 'blockquote', 'details', 'div', 'dl', 'fieldset', 'figcaption', 'figure', 'footer',
  'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hgroup', 'hr', 'main', 'menu', 'nav', 'ol', 'p', 'pre',
  'section', 'table', 'ul',
]);
const SCOPE_STOP = new Set(['table', 'td', 'th', 'caption', 'button', 'template', 'html', 'body', 'object', 'applet', 'marquee', 'svg', 'math']);

// For an opening tag, which open element names it closes, and where the search stops.
function implicitCloses(tag) {
  if (P_CLOSERS.has(tag)) return { names: ['p'], stop: SCOPE_STOP };
  switch (tag) {
    case 'li': return { names: ['li'], stop: new Set([...SCOPE_STOP, 'ul', 'ol', 'menu']) };
    case 'dt':
    case 'dd': return { names: ['dt', 'dd'], stop: new Set([...SCOPE_STOP, 'dl']) };
    case 'option': return { names: ['option'], stop: new Set([...SCOPE_STOP, 'select', 'datalist']) };
    case 'optgroup': return { names: ['option', 'optgroup'], stop: new Set([...SCOPE_STOP, 'select']) };
    case 'tr': return { names: ['tr'], stop: new Set(['table', 'tbody', 'thead', 'tfoot', 'template', 'html', 'body']) };
    case 'td':
    case 'th': return { names: ['td', 'th'], stop: new Set(['tr', 'table', 'template', 'html', 'body']) };
    case 'thead':
    case 'tbody':
    case 'tfoot': return { names: ['thead', 'tbody', 'tfoot'], stop: new Set(['table', 'template', 'html', 'body']) };
    default: return null;
  }
}

const INLINE = new Set([
  'a', 'abbr', 'acronym', 'b', 'bdi', 'bdo', 'big', 'cite', 'code', 'data', 'del', 'dfn', 'em', 'font', 'i', 'ins', 'kbd',
  'mark', 'q', 's', 'samp', 'small', 'span', 'strike', 'strong', 'sub', 'sup', 'time', 'tt', 'u', 'var',
]);
const HUMAN_SKIP_TAGS = new Set(['script', 'style', 'template', 'noscript']);
const SR_ONLY = /(?:^|\s)(?:sr-only|visually-hidden|screen-reader-text)(?:\s|$)/;
const DISPLAY_NONE = /(?:^|;)\s*display\s*:\s*none\b/i;

export function parseHTML(text, { path = '' } = {}) {
  const src = String(text ?? '').replace(/^\ufeff/, '');
  const n = src.length;

  // line table: \n, \r\n and lone \r each end one line
  const lineStarts = [0];
  for (let i = 0; i < n; i++) {
    const ch = src.charCodeAt(i);
    if (ch === 10) lineStarts.push(i + 1);
    else if (ch === 13 && src.charCodeAt(i + 1) !== 10) lineStarts.push(i + 1);
  }
  const lineAt = (pos) => {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStarts[mid] <= pos) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
  const colAt = (pos) => pos - lineStarts[lineAt(pos) - 1] + 1;

  const root = { type: 'element', tag: '#root', attrs: {}, children: [], parent: null, line: 1, col: 1, endLine: 1, text: '', attrPos: {} };
  const doc = {
    path, source: src, isPage: false, root, elements: [], comments: [], styles: [], inlineStyles: [], scripts: [],
    links: [], meta: [], jsonld: [], title: '', lang: '', headings: [], forms: [],
  };

  const stack = [root];
  const top = () => stack[stack.length - 1];

  const closeNode = (node, endPos) => {
    if (node.endLine === undefined || node.endLine < node.line) node.endLine = node.line;
    if (endPos !== undefined) node.endLine = Math.max(node.endLine, lineAt(endPos));
    else {
      const last = node.children[node.children.length - 1];
      if (last && last.endLine) node.endLine = Math.max(node.endLine, last.endLine);
    }
  };
  const popTo = (idx, endPos) => {
    while (stack.length > idx) {
      const node = stack.pop();
      closeNode(node, stack.length === idx && endPos !== undefined ? endPos : undefined);
    }
  };

  const addText = (str, startPos, decode) => {
    if (!str) return;
    const parent = top();
    const last = parent.children[parent.children.length - 1];
    const value = decode ? decodeEntities(str) : str;
    // merge with a directly preceding text node (happens after a stray "<")
    if (last && last.type === 'text' && last.endPos === startPos) {
      last.text += value;
      last.endPos = startPos + str.length;
      last.endLine = lineAt(Math.max(startPos, startPos + str.length - 1));
      return;
    }
    parent.children.push({
      type: 'text', tag: '', attrs: {}, children: [], parent, text: value,
      line: lineAt(startPos), col: colAt(startPos), endLine: lineAt(Math.max(startPos, startPos + str.length - 1)),
      endPos: startPos + str.length,
    });
  };

  let i = 0;
  while (i < n) {
    const lt = src.indexOf('<', i);
    if (lt === -1) {
      addText(src.slice(i), i, true);
      i = n;
      break;
    }
    if (lt > i) addText(src.slice(i, lt), i, true);
    const next = src[lt + 1];

    // comment
    if (src.startsWith('<!--', lt)) {
      let end = src.indexOf('-->', lt + 4);
      const body = end === -1 ? src.slice(lt + 4) : src.slice(lt + 4, end);
      const stop = end === -1 ? n : end + 3;
      const node = {
        type: 'comment', tag: '', attrs: {}, children: [], parent: top(), text: body,
        line: lineAt(lt), col: colAt(lt), endLine: lineAt(Math.max(lt, stop - 1)),
      };
      top().children.push(node);
      doc.comments.push(node);
      i = stop;
      continue;
    }
    // doctype, processing instruction, CDATA: skip
    if (next === '!' || next === '?') {
      const end = src.indexOf('>', lt + 2);
      i = end === -1 ? n : end + 1;
      continue;
    }
    // end tag
    if (next === '/') {
      const m = /^<\/([a-zA-Z][^\s/>]*)[^>]*>?/.exec(src.slice(lt, lt + 300));
      if (!m) {
        addText('<', lt, false);
        i = lt + 1;
        continue;
      }
      const tag = m[1].toLowerCase();
      i = lt + m[0].length;
      if (VOID_ELEMENTS.has(tag)) continue;
      let at = -1;
      for (let k = stack.length - 1; k > 0; k--) {
        if (stack[k].tag === tag) {
          at = k;
          break;
        }
      }
      if (at > 0) popTo(at, lt);
      continue;
    }
    // start tag
    if (!/[a-zA-Z]/.test(next || '')) {
      addText('<', lt, false);
      i = lt + 1;
      continue;
    }
    let j = lt + 1;
    while (j < n && !/[\s/>]/.test(src[j])) j++;
    const tag = src.slice(lt + 1, j).toLowerCase();
    const attrs = {};
    const attrPos = {};
    let selfClose = false;
    let closed = false;
    while (j < n) {
      while (j < n && /\s/.test(src[j])) j++;
      if (j >= n) break;
      if (src[j] === '>') {
        j++;
        closed = true;
        break;
      }
      if (src[j] === '/') {
        if (src[j + 1] === '>') {
          selfClose = true;
          j += 2;
          closed = true;
          break;
        }
        j++;
        continue;
      }
      const ns = j;
      while (j < n && !/[\s=>]/.test(src[j]) && !(src[j] === '/' && src[j + 1] === '>')) j++;
      if (j === ns) {
        j++;
        continue;
      }
      const name = src.slice(ns, j).toLowerCase();
      while (j < n && /\s/.test(src[j])) j++;
      let value = '';
      if (src[j] === '=') {
        j++;
        while (j < n && /\s/.test(src[j])) j++;
        const q = src[j];
        if (q === '"' || q === "'") {
          const end = src.indexOf(q, j + 1);
          const stop = end === -1 ? n : end;
          value = decodeEntities(src.slice(j + 1, stop));
          j = end === -1 ? n : end + 1;
        } else {
          const vs = j;
          while (j < n && !/[\s>]/.test(src[j])) j++;
          let raw = src.slice(vs, j);
          if (raw.endsWith('/') && src[j] === '>') {
            raw = raw.slice(0, -1);
            j--;
          }
          value = decodeEntities(raw);
        }
      }
      if (!(name in attrs)) {
        attrs[name] = value;
        attrPos[name] = { line: lineAt(ns), col: colAt(ns) };
      }
    }
    if (!closed) {
      // unfinished tag at end of file: treat as text
      addText(src.slice(lt), lt, false);
      i = n;
      break;
    }
    const tagEnd = j;

    // implicit closes
    const rule = implicitCloses(tag);
    if (rule) {
      for (let k = stack.length - 1; k > 0; k--) {
        const t = stack[k].tag;
        if (rule.names.includes(t)) {
          popTo(k);
          break;
        }
        if (rule.stop.has(t)) break;
      }
    }

    const node = {
      type: 'element', tag, attrs, children: [], parent: top(), text: '',
      line: lineAt(lt), col: colAt(lt), endLine: lineAt(Math.max(lt, tagEnd - 1)), attrPos,
    };
    top().children.push(node);
    doc.elements.push(node);
    const isVoid = VOID_ELEMENTS.has(tag);
    i = tagEnd;

    if (RAW_TEXT.has(tag) && !selfClose) {
      const re = new RegExp('</' + tag + '(?=[\\s/>])', 'i');
      const rest = src.slice(tagEnd);
      const m = re.exec(rest);
      const bodyEnd = m ? tagEnd + m.index : n;
      const body = src.slice(tagEnd, bodyEnd);
      if (body) {
        node.children.push({
          type: 'text', tag: '', attrs: {}, children: [], parent: node,
          text: RAW_TEXT_LITERAL.has(tag) ? body : decodeEntities(body),
          line: lineAt(tagEnd), col: colAt(tagEnd), endLine: lineAt(Math.max(tagEnd, bodyEnd - 1)), endPos: bodyEnd,
        });
      }
      if (m) {
        const close = src.indexOf('>', bodyEnd);
        i = close === -1 ? n : close + 1;
        node.endLine = lineAt(bodyEnd);
      } else {
        i = n;
        node.endLine = lineAt(Math.max(0, n - 1));
      }
      continue;
    }
    if (isVoid || selfClose) {
      node.endLine = lineAt(Math.max(lt, tagEnd - 1));
      continue;
    }
    stack.push(node);
  }
  popTo(1);
  root.endLine = lineAt(Math.max(0, n - 1));

  // ---------- derived collections ----------

  const hasAncestor = (node, tag) => {
    for (let p = node.parent; p; p = p.parent) if (p.tag === tag) return true;
    return false;
  };
  const isHidden = (node, mode) => {
    if (node.attrs.hidden !== undefined) return true;
    if (mode !== 'human') return false;
    if (node.attrs.style && DISPLAY_NONE.test(node.attrs.style)) return true;
    if (node.attrs.class && SR_ONLY.test(node.attrs.class)) return true;
    return false;
  };

  function textOf(node, { mode = 'human' } = {}) {
    if (!node) return '';
    const parts = [];
    const skipTags = mode === 'human' ? HUMAN_SKIP_TAGS : new Set(['script', 'style', 'template']);
    const walk = (nd, isStart) => {
      if (nd.type === 'text') {
        parts.push(nd.text);
        return;
      }
      if (nd.type !== 'element') return;
      if (nd.tag !== '#root') {
        if (skipTags.has(nd.tag) || isHidden(nd, mode)) return;
        if (!isStart && (nd.tag === 'head' || nd.tag === 'title')) return;
      }
      const block = !INLINE.has(nd.tag) && nd.tag !== '#root';
      if (block) parts.push(' ');
      for (const c of nd.children) walk(c, false);
      if (block) parts.push(' ');
    };
    walk(node, true);
    return parts.join('').replace(/\s+/g, ' ').trim();
  }

  const norm = (s) => String(s).replace(/\s+/g, ' ').trim().toLowerCase();
  function textLine(node, needle) {
    if (!node) return 1;
    const want = needle === undefined ? null : norm(needle);
    let found = null;
    const walk = (nd) => {
      if (found) return;
      if (nd.type === 'text') {
        if (want === null ? /\S/.test(nd.text) : norm(nd.text).includes(want)) found = nd;
        return;
      }
      for (const c of nd.children) walk(c);
    };
    walk(node);
    if (!found) return node.line;
    if (want === null) {
      // line of the first non-blank character
      const m = /\S/.exec(found.text);
      const before = found.text.slice(0, m ? m.index : 0);
      return found.line + (before.match(/\r\n|\n|\r/g) || []).length;
    }
    const idx = found.text.toLowerCase().indexOf(want.split(' ')[0]);
    const before = idx > 0 ? found.text.slice(0, idx) : '';
    return found.line + (before.match(/\r\n|\n|\r/g) || []).length;
  }

  function hasClass(node, name) {
    return Boolean(node && node.attrs && String(node.attrs.class || '').split(/\s+/).includes(name));
  }

  function find(selOrFn, from = root) {
    const out = [];
    const test = typeof selOrFn === 'function' ? selOrFn : (nd) => matchesSimple(selOrFn, nd);
    const walk = (nd) => {
      for (const c of nd.children) {
        if (c.type !== 'element') continue;
        if (test(c)) out.push(c);
        walk(c);
      }
    };
    walk(from);
    return out;
  }

  function byTag(tag, from = root) {
    const want = String(tag).toLowerCase();
    return find((nd) => nd.tag === want, from);
  }

  const htmlEl = doc.elements.find((e) => e.tag === 'html');
  doc.isPage = Boolean(htmlEl);
  doc.lang = htmlEl && htmlEl.attrs.lang !== undefined ? htmlEl.attrs.lang : '';
  const titleEl = doc.elements.find((e) => e.tag === 'title' && !hasAncestor(e, 'svg'));
  doc.title = titleEl ? titleEl.children.map((c) => c.text).join('').replace(/\s+/g, ' ').trim() : '';

  for (const el of doc.elements) {
    const a = el.attrs;
    if (a.style !== undefined) {
      doc.inlineStyles.push({ node: el, text: a.style, line: el.attrPos.style ? el.attrPos.style.line : el.line });
    }
    switch (el.tag) {
      case 'style': {
        const t = el.children[0];
        if (t) doc.styles.push({ text: t.text, line: t.line, node: el });
        break;
      }
      case 'script': {
        const t = el.children.map((c) => c.text).join('');
        doc.scripts.push({ node: el, src: a.src !== undefined ? a.src : null, text: t, line: el.line, inHead: hasAncestor(el, 'head'), attrs: a });
        if (/^application\/ld\+json\b/i.test(String(a.type || '').trim())) {
          const first = el.children[0];
          let data = null;
          let error = null;
          try {
            data = JSON.parse(t);
          } catch (e) {
            error = e.message;
          }
          doc.jsonld.push({ data, error, line: first ? first.line : el.line });
        }
        break;
      }
      case 'link':
        doc.links.push({ rel: String(a.rel || '').toLowerCase(), href: a.href !== undefined ? a.href : null, node: el });
        break;
      case 'meta':
        doc.meta.push({
          name: a.name !== undefined ? a.name.toLowerCase() : null,
          property: a.property !== undefined ? a.property.toLowerCase() : null,
          content: a.content !== undefined ? a.content : null,
          httpEquiv: a['http-equiv'] !== undefined ? a['http-equiv'].toLowerCase() : null,
          charset: a.charset !== undefined ? a.charset : null,
          node: el,
        });
        break;
      case 'form':
        doc.forms.push(el);
        break;
      default:
        if (/^h[1-6]$/.test(el.tag)) doc.headings.push({ level: Number(el.tag[1]), text: textOf(el), node: el });
    }
  }

  doc.find = find;
  doc.byTag = byTag;
  doc.textOf = textOf;
  doc.textLine = textLine;
  doc.hasClass = hasClass;
  return doc;
}
