// 3I_rules-perf.mjs
// Purpose: the 11 performance rules for the checker (image hints, weights, fonts, scripts, transitions, video, outside origins).
// Copyright 2026 Malik Baptiste. MIT License.

import { allDecls, matchesSimple, parseInlineStyle } from './3C_css.mjs';
import { heroCandidate, firstScene } from './3E_context.mjs';

// ---------------------------------------------------------------- helpers

const isDoc = (item) => Boolean(item && item.root && Array.isArray(item.elements));
const trim = (s) => (s === undefined || s === null ? '' : String(s).trim());
const ev = (s) => {
  const t = String(s).replace(/\s+/g, ' ').trim();
  return t.length > 120 ? t.slice(0, 117) + '...' : t;
};

const BUDGET_DEFAULTS = { pageKb: 1500, jsKb: 200, cssKb: 100, fontFiles: 4, fontKb: 250, heroImageKb: 200, imageKb: 150, videoKb: 2500 };

function budgets(ctx) {
  const given = (ctx.design && ctx.design.budgets) || {};
  const out = { ...BUDGET_DEFAULTS };
  for (const k of Object.keys(BUDGET_DEFAULTS)) if (typeof given[k] === 'number' && given[k] >= 0) out[k] = given[k];
  return out;
}

const kb = (bytes) => Math.round(bytes / 102.4) / 10;

function hostOf(href) {
  const raw = trim(href);
  try {
    return new URL(raw.startsWith('//') ? 'https:' + raw : raw).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function descendants(node) {
  const out = [];
  const go = (n) => {
    for (const c of n.children || []) {
      if (c.type !== 'element') continue;
      out.push(c);
      go(c);
    }
  };
  go(node);
  return out;
}

function inHeader(node) {
  for (let p = node.parent; p; p = p.parent) {
    if (p.tag === 'header' || p.tag === 'nav' || (p.attrs && p.attrs.role === 'banner')) return true;
  }
  return false;
}

function pixelsOf(ctx, doc, img) {
  const a = img.attrs || {};
  const w = Number(trim(a.width));
  const h = Number(trim(a.height));
  if (w > 0 && h > 0) return w * h;
  if (ctx) {
    const abs = ctx.resolveRef(doc.path, trim(a.src));
    const size = abs && ctx.imageSize ? ctx.imageSize(abs) : null;
    if (size) return size.width * size.height;
    if (abs) return ctx.fileSize(abs);
  }
  return 0;
}

// The main image: the largest image in the first scene, ignoring the header. Falls back to the first image before the second h2.
function heroImg(doc, ctx) {
  const scene = firstScene(doc);
  if (scene && scene.block) {
    const imgs = descendants(scene.block).concat(scene.block.tag === 'img' ? [scene.block] : []).filter((d) => d.tag === 'img' && !inHeader(d));
    if (imgs.length) return imgs.map((img, i) => ({ img, i, px: pixelsOf(ctx, doc, img) })).sort((a, b) => b.px - a.px || a.i - b.i)[0].img;
  }
  const h = heroCandidate(doc);
  if (!h || inHeader(h)) return null;
  if (h.tag === 'img') return h;
  if (h.tag === 'picture') return descendants(h).find((d) => d.tag === 'img') || null;
  return null;
}

function localSrc(ctx, doc, src) {
  const s = trim(src);
  if (!s || /^data:/i.test(s)) return null;
  const abs = ctx.resolveRef(doc.path, s);
  return abs && ctx.fileSize(abs) > 0 ? abs : null;
}

function isModernSource(node) {
  const t = trim(node.attrs.type).toLowerCase();
  return /image\/(avif|webp)/.test(t) || /\.(avif|webp)(\s|,|$)/i.test(trim(node.attrs.srcset));
}

// ---------------------------------------------------------------- rules

const rules = [];
const add = (id, check) => rules.push({ id, check });

// ---- perf-img-dims
add('perf-img-dims', (ctx, doc) => {
  if (!isDoc(doc)) return [];
  const imgs = doc.elements.filter((e) => e.tag === 'img');
  if (!imgs.length) return [];
  const sheets = ctx.sheetsFor(doc);
  const out = [];
  for (const img of imgs) {
    const a = img.attrs;
    if (trim(a.width) && trim(a.height)) continue;
    let covered = false;
    if (a.style) {
      try {
        const d = parseInlineStyle(a.style, img.line);
        if (d.some((x) => x.prop === 'aspect-ratio' && !/^auto$/i.test(trim(x.value)))) covered = true;
      } catch { /* ignore */ }
    }
    if (!covered) {
      let w = false;
      let h = false;
      for (const sheet of sheets) {
        for (const rule of sheet.rules) {
          let hit = false;
          for (const sel of rule.selectors) {
            try { if (matchesSimple(sel, img)) { hit = true; break; } } catch { /* ignore */ }
          }
          if (!hit) continue;
          for (const d of rule.decls) {
            if (d.prop === 'aspect-ratio' && !/^auto$/i.test(trim(d.value))) covered = true;
            if (d.prop === 'width' && !/^auto$/i.test(trim(d.value))) w = true;
            if (d.prop === 'height' && !/^auto$/i.test(trim(d.value))) h = true;
          }
        }
      }
      if (w && h) covered = true;
    }
    if (covered) continue;
    out.push({ file: doc.path, line: img.line, col: img.col, message: 'Image has no width and height and no aspect-ratio', evidence: ev('<img src="' + trim(a.src) + '">') });
  }
  return out;
});

// ---- perf-image-loading
add('perf-image-loading', (ctx, doc) => {
  if (!isDoc(doc) || !doc.isPage) return [];
  const imgs = doc.elements.filter((e) => e.tag === 'img');
  if (!imgs.length) return [];
  const out = [];
  const hero = heroImg(doc, ctx);
  if (hero) {
    if (trim(hero.attrs.loading).toLowerCase() === 'lazy') out.push({ file: doc.path, line: hero.line, col: hero.col, message: 'The main image is lazy loaded', evidence: ev('<img src="' + trim(hero.attrs.src) + '" loading="lazy">') });
    if (trim(hero.attrs.fetchpriority).toLowerCase() !== 'high') out.push({ file: doc.path, line: hero.line, col: hero.col, message: 'The main image has no fetchpriority="high"', evidence: ev('<img src="' + trim(hero.attrs.src) + '">') });
  }
  const high = imgs.filter((i) => trim(i.attrs.fetchpriority).toLowerCase() === 'high');
  if (high.length > 2) out.push({ file: doc.path, line: high[2].line, col: high[2].col, message: high.length + ' images have fetchpriority="high" (2 at most)', evidence: ev('<img src="' + trim(high[2].attrs.src) + '">') });
  imgs.forEach((img, i) => {
    if (i < 3) return;
    if (trim(img.attrs.loading).toLowerCase() === 'lazy') return;
    out.push({ file: doc.path, line: img.line, col: img.col, message: 'Image number ' + (i + 1) + ' is not lazy loaded', evidence: ev('<img src="' + trim(img.attrs.src) + '">') });
  });
  return out;
});

// ---- perf-image-weight (site)
add('perf-image-weight', (ctx) => {
  const b = budgets(ctx);
  const out = [];
  const seen = new Set();
  for (const doc of ctx.docs) {
    const hero = heroImg(doc, ctx);
    for (const img of doc.elements.filter((e) => e.tag === 'img')) {
      const abs = localSrc(ctx, doc, img.attrs.src);
      if (!abs || seen.has(abs)) continue;
      const bytes = ctx.fileSize(abs);
      const sizeKb = bytes / 1024;
      const isHero = img === hero;
      const limit = isHero ? b.heroImageKb : b.imageKb;
      const reasons = [];
      if (sizeKb > limit) reasons.push(kb(bytes) + ' KB, over the ' + (isHero ? 'hero image' : 'image') + ' budget of ' + limit + ' KB');
      if (/\.(jpe?g|png)$/i.test(abs) && sizeKb > 100) {
        let modern = trim(img.attrs.srcset) !== '';
        for (let p = img.parent; p && !modern; p = p.parent) {
          if (p.tag === 'picture') {
            modern = (p.children || []).some((c) => c.type === 'element' && c.tag === 'source' && isModernSource(c));
            break;
          }
        }
        if (!modern) reasons.push('over 100 KB with no srcset or modern format source');
      }
      if (!reasons.length) continue;
      seen.add(abs);
      out.push({ file: doc.path, line: img.line, col: img.col, message: trim(img.attrs.src) + ': ' + reasons.join('; '), evidence: ev('<img src="' + trim(img.attrs.src) + '">') });
    }
  }
  return out;
});

// ---- perf-fonts (site)
const REMOTE_FONT_HOST = /(^|\.)(fonts\.googleapis\.com|fonts\.gstatic\.com|fonts\.bunny\.net|use\.typekit\.net|p\.typekit\.net|use\.fontawesome\.com|kit\.fontawesome\.com|fast\.fonts\.net|cloud\.typography\.com|fonts\.adobe\.com)$/i;

function googleFamilies(href) {
  const out = [];
  let q = '';
  try { q = new URL(trim(href).startsWith('//') ? 'https:' + trim(href) : trim(href)).search.replace(/^\?/, ''); } catch { return out; }
  for (const part of q.split('&')) {
    if (!/^family=/i.test(part)) continue;
    const val = decodeURIComponent(part.slice(7).replace(/\+/g, ' '));
    for (const fam of val.split('|')) {
      const [name, spec] = fam.split(':');
      let weights = 1;
      if (spec) {
        const parts = spec.includes('@') ? spec.split('@')[1].split(';') : spec.split(',');
        weights = Math.max(1, parts.filter((x) => x !== '').length);
      }
      out.push({ name: name.trim(), weights });
    }
  }
  return out;
}

add('perf-fonts', (ctx) => {
  const b = budgets(ctx);
  const out = [];
  const families = new Map();
  const files = new Map();
  let remoteCount = 0;
  let firstLoc = null;
  const note = (loc) => { if (!firstLoc) firstLoc = loc; };
  for (const sheet of ctx.sheets) {
    for (const face of sheet.fontFaces || []) {
      const loc = { file: sheet.path, line: face.line };
      note(loc);
      if (face.family) families.set(String(face.family).toLowerCase(), loc);
      if (!trim(face.display)) out.push({ file: sheet.path, line: face.line, message: '@font-face for ' + (face.family || 'a font') + ' has no font-display', evidence: ev('@font-face { font-family: ' + (face.family || '') + ' }') });
      const urls = [];
      const re = /url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi;
      let m;
      while ((m = re.exec(String(face.src || '')))) urls.push(m[2].trim());
      if (!urls.length) continue;
      const pick = urls.find((u) => /\.woff2(\?|#|$)/i.test(u)) || urls[0];
      if (ctx.isRemote(pick)) {
        remoteCount++;
        out.push({ file: sheet.path, line: face.line, message: 'Font file loads from ' + hostOf(pick) + '; self-host it', evidence: ev(pick) });
      } else {
        const abs = ctx.resolveRef(sheet.path, pick);
        if (abs && !files.has(abs)) files.set(abs, ctx.fileSize(abs));
        else if (!abs) files.set(pick + ':' + sheet.path, 0);
      }
    }
    for (const imp of sheet.imports || []) {
      if (ctx.isRemote(imp.url) && REMOTE_FONT_HOST.test(hostOf(imp.url))) {
        for (const f of googleFamilies(imp.url)) { families.set(f.name.toLowerCase(), { file: sheet.path, line: imp.line }); remoteCount += f.weights; }
        out.push({ file: sheet.path, line: imp.line, message: 'Fonts load from ' + hostOf(imp.url) + '; self-host them', evidence: ev(imp.url) });
        note({ file: sheet.path, line: imp.line });
      }
    }
  }
  const seenLinks = new Set();
  for (const doc of ctx.docs) {
    for (const l of doc.links || []) {
      if (!l.href || !ctx.isRemote(l.href)) continue;
      const host = hostOf(l.href);
      if (!REMOTE_FONT_HOST.test(host)) continue;
      if (!/stylesheet|preload|prefetch/.test(l.rel || '') && !/fonts/.test(host)) continue;
      if (/preconnect|dns-prefetch/.test(l.rel || '')) continue;
      const key = doc.path + ':' + l.href;
      if (seenLinks.has(key)) continue;
      seenLinks.add(key);
      const fams = googleFamilies(l.href);
      for (const f of fams) {
        families.set(f.name.toLowerCase(), { file: doc.path, line: l.node.line });
        remoteCount += f.weights;
      }
      if (!fams.length) remoteCount += 1;
      note({ file: doc.path, line: l.node.line });
      out.push({ file: doc.path, line: l.node.line, col: l.node.col, message: 'Fonts load from ' + host + '; self-host them', evidence: ev(l.href) });
    }
  }
  const localCount = files.size;
  const totalFiles = localCount + remoteCount;
  if (totalFiles > b.fontFiles) {
    const loc = firstLoc || { file: ctx.root, line: 1 };
    out.push({ file: loc.file, line: loc.line, message: totalFiles + ' font files load (budget ' + b.fontFiles + ')' });
  }
  const bytes = [...files.values()].reduce((x, y) => x + y, 0);
  if (bytes > b.fontKb * 1024) {
    const loc = firstLoc || { file: ctx.root, line: 1 };
    out.push({ file: loc.file, line: loc.line, message: 'Font files total ' + kb(bytes) + ' KB (budget ' + b.fontKb + ' KB)' });
  }
  if (families.size > 2) {
    const loc = [...families.values()][2];
    out.push({ file: loc.file, line: loc.line, message: families.size + ' font families load (2 at most)', evidence: ev([...families.keys()].join(', ')) });
  }
  return out;
});

// ---- perf-blocking-script
add('perf-blocking-script', (ctx, doc) => {
  if (!isDoc(doc)) return [];
  const out = [];
  for (const s of doc.scripts) {
    if (!s.inHead || !s.src) continue;
    const a = s.attrs || {};
    if (a.defer !== undefined || a.async !== undefined) continue;
    if (trim(a.type).toLowerCase() === 'module') continue;
    out.push({ file: doc.path, line: s.node.line, col: s.node.col, message: 'Script in the head blocks rendering', evidence: ev('<script src="' + s.src + '">') });
  }
  return out;
});

// ---- perf-transition-all (site)
function transitionTokens(value) {
  return String(value).replace(/\([^)]*\)/g, ' ').split(/[\s,]+/).filter(Boolean).map((t) => t.toLowerCase());
}

add('perf-transition-all', (ctx) => {
  const out = [];
  for (const d of allDecls(ctx.sheets)) {
    if (d.prop !== 'transition' && d.prop !== 'transition-property') continue;
    if (!transitionTokens(d.value).includes('all')) continue;
    const sel = d.selectors && d.selectors.length ? d.selectors.join(', ') : '';
    out.push({ file: d.file, line: d.line, col: d.col, message: d.prop + ': all on ' + sel, evidence: ev(d.prop + ': ' + d.value) });
  }
  for (const doc of ctx.docs) {
    for (const st of doc.inlineStyles || []) {
      let decls = [];
      try { decls = parseInlineStyle(st.text, st.line); } catch { continue; }
      for (const d of decls) {
        if ((d.prop === 'transition' || d.prop === 'transition-property') && transitionTokens(d.value).includes('all')) {
          out.push({ file: doc.path, line: st.node.line, col: st.node.col, message: d.prop + ': all in an inline style', evidence: ev(d.prop + ': ' + d.value) });
        }
      }
    }
  }
  return out;
});

// ---- perf-layout-anim (site)
const LAYOUT_PROPS = /^(width|height|top|left|right|bottom|inset|margin(-(top|right|bottom|left|inline|block)(-(start|end))?)?|padding(-(top|right|bottom|left|inline|block)(-(start|end))?)?|font-size)$/;

add('perf-layout-anim', (ctx) => {
  const out = [];
  for (const d of allDecls(ctx.sheets)) {
    if (d.prop !== 'transition' && d.prop !== 'transition-property') continue;
    const hits = transitionTokens(d.value).filter((t) => LAYOUT_PROPS.test(t));
    if (!hits.length) continue;
    const sel = d.selectors && d.selectors.length ? d.selectors.join(', ') : '';
    out.push({ file: d.file, line: d.line, col: d.col, message: 'Transition animates ' + [...new Set(hits)].join(', ') + ' on ' + sel, evidence: ev(d.prop + ': ' + d.value) });
  }
  for (const sheet of ctx.sheets) {
    for (const kf of sheet.keyframes || []) {
      const seen = new Set();
      for (const frame of kf.frames || []) {
        for (const d of frame.decls || []) {
          if (!LAYOUT_PROPS.test(d.prop) || seen.has(d.prop)) continue;
          seen.add(d.prop);
          out.push({ file: sheet.path, line: d.line, col: d.col, message: '@keyframes ' + kf.name + ' animates ' + d.prop, evidence: ev(d.prop + ': ' + d.value) });
        }
      }
    }
  }
  return out;
});

// ---- perf-weight-budget (site)
add('perf-weight-budget', (ctx) => {
  const b = budgets(ctx);
  const out = [];
  for (const doc of ctx.docs) {
    if (!doc.isPage) continue;
    const html = Buffer.byteLength(doc.source || '', 'utf8');
    let css = 0;
    for (const sheet of ctx.sheetsFor(doc)) if (!sheet.inline) css += ctx.fileSize(sheet.path);
    let js = 0;
    for (const s of doc.scripts) {
      if (!s.src) continue;
      const abs = ctx.resolveRef(doc.path, s.src);
      if (abs) js += ctx.fileSize(abs);
    }
    let img = 0;
    const seen = new Set();
    for (const el of doc.elements) {
      if (el.tag !== 'img') continue;
      const abs = localSrc(ctx, doc, el.attrs.src);
      if (!abs || seen.has(abs)) continue;
      seen.add(abs);
      img += ctx.fileSize(abs);
    }
    const total = html + css + js + img;
    if (total > b.pageKb * 1024) out.push({ file: doc.path, line: 1, message: 'Page weighs ' + kb(total) + ' KB (budget ' + b.pageKb + ' KB): html ' + kb(html) + ', css ' + kb(css) + ', scripts ' + kb(js) + ', images ' + kb(img) });
    if (js > b.jsKb * 1024) out.push({ file: doc.path, line: 1, message: 'Scripts weigh ' + kb(js) + ' KB (budget ' + b.jsKb + ' KB)' });
    if (css > b.cssKb * 1024) out.push({ file: doc.path, line: 1, message: 'Linked CSS weighs ' + kb(css) + ' KB (budget ' + b.cssKb + ' KB)' });
  }
  return out;
});

// ---- perf-video (site)
add('perf-video', (ctx) => {
  const b = budgets(ctx);
  const out = [];
  for (const doc of ctx.docs) {
    for (const v of doc.elements.filter((e) => e.tag === 'video')) {
      const srcs = [];
      if (trim(v.attrs.src)) srcs.push(trim(v.attrs.src));
      for (const c of v.children || []) if (c.type === 'element' && c.tag === 'source' && trim(c.attrs.src)) srcs.push(trim(c.attrs.src));
      let worst = 0;
      let worstSrc = '';
      for (const s of srcs) {
        const abs = localSrc(ctx, doc, s);
        if (!abs) continue;
        const bytes = ctx.fileSize(abs);
        if (bytes > worst) { worst = bytes; worstSrc = s; }
      }
      if (worst > b.videoKb * 1024) out.push({ file: doc.path, line: v.line, col: v.col, message: 'Video ' + worstSrc + ' is ' + kb(worst) + ' KB (budget ' + b.videoKb + ' KB)', evidence: ev('<video src="' + worstSrc + '">') });
      if (!trim(v.attrs.poster)) out.push({ file: doc.path, line: v.line, col: v.col, message: 'Video has no poster image', evidence: '<video>' });
    }
  }
  return out;
});

// ---- perf-heavy-effect
const HEAVY_SRC = /(^|[/@._-])(three|babylon|babylonjs|pixi|pixijs|playcanvas|aframe|a-frame|regl|ogl|vanta|cesium|webgl|spline-?runtime)([/@._-]|\d|$)/i;
const WEBGL_CALL = /getContext\(\s*['"](webgl2?|experimental-webgl)['"]/i;

add('perf-heavy-effect', (ctx, doc) => {
  if (!isDoc(doc)) return [];
  const out = [];
  for (const el of doc.elements) {
    if (el.tag === 'canvas') out.push({ file: doc.path, line: el.line, col: el.col, message: 'Canvas element on the page', evidence: '<canvas>' });
  }
  for (const s of doc.scripts) {
    if (s.src && HEAVY_SRC.test(s.src.split('?')[0])) out.push({ file: doc.path, line: s.node.line, col: s.node.col, message: '3D or WebGL library loaded', evidence: ev('<script src="' + s.src + '">') });
    else if (!s.src && WEBGL_CALL.test(s.text || '')) {
      const idx = (s.text || '').search(WEBGL_CALL);
      const line = s.line + ((s.text || '').slice(0, idx).match(/\n/g) || []).length;
      out.push({ file: doc.path, line, message: 'Script asks for a WebGL context', evidence: ev((s.text || '').slice(idx, idx + 60)) });
    }
  }
  const done = new Set();
  for (const s of ctx.localScripts(doc)) {
    if (s.inline || done.has(s.path)) continue;
    done.add(s.path);
    const m = WEBGL_CALL.exec(s.text);
    if (m) out.push({ file: doc.path, line: (doc.scripts.find((x) => x.src === s.src) || { line: 1 }).line, message: 'Script ' + s.src + ' asks for a WebGL context', evidence: ev(m[0]) });
  }
  return out;
});

// ---- perf-third-party (site)
const SKIP_REL = /(^|\s)(canonical|alternate|author|me|search|next|prev|license|help|sitemap|manifest|dns-prefetch)(\s|$)/i;
const MAP_HOST = /(google\.[a-z.]+\/maps|maps\.google|maps\.app\.goo\.gl|openstreetmap\.org|mapbox\.com|bing\.com\/maps|maps\.apple\.com)/i;

add('perf-third-party', (ctx) => {
  const own = new Set();
  const url = ctx.design && ctx.design.project && trim(ctx.design.project.url);
  if (url) {
    const h = hostOf(url).replace(/^www\./, '');
    if (h) own.add(h);
  }
  const origins = new Map();
  const add1 = (href, file, line) => {
    if (!href || !ctx.isRemote(href)) return;
    const h = hostOf(href).replace(/^www\./, '');
    if (!h || own.has(h)) return;
    if (!origins.has(h)) origins.set(h, { file, line });
  };
  const out = [];
  for (const doc of ctx.docs) {
    for (const s of doc.scripts) add1(s.src, doc.path, s.node.line);
    for (const l of doc.links || []) {
      if (SKIP_REL.test(l.rel || '')) continue;
      add1(l.href, doc.path, l.node.line);
    }
    for (const el of doc.elements) {
      if (el.tag !== 'iframe') continue;
      add1(el.attrs.src, doc.path, el.line);
      const src = trim(el.attrs.src);
      if (MAP_HOST.test(src) && trim(el.attrs.loading).toLowerCase() !== 'lazy') out.push({ file: doc.path, line: el.line, col: el.col, message: 'Map frame is not lazy loaded', evidence: ev('<iframe src="' + src + '">') });
    }
  }
  if (origins.size > 3) {
    const entries = [...origins.entries()];
    const loc = entries[3][1];
    out.push({ file: loc.file, line: loc.line, message: origins.size + ' outside origins load (3 at most)', evidence: ev(entries.map((e) => e[0]).join(', ')) });
  }
  return out;
});

export { rules };
