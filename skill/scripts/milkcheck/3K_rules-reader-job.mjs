// 3K_rules-reader-job.mjs
// Purpose: the 9 reader rules and 10 job rules for the checker (facts, files, forms, actions).
// Copyright 2026 Malik Baptiste. MIT License.
//
// Notes for readers of this file:
//   Rules are synchronous. File-scope rules get (ctx, item) with item a Doc or a Sheet, and ignore sheets.
//   Site-scope rules get (ctx) and always set `file` on their findings.
//   Nothing here uses computeSimple, so no finding is an estimate. Only `downgrade` cases from the plan are set.

import fs from 'node:fs';
import path from 'node:path';
import { firstScene, findPhones, normalizePhone, normalizeText, wordCount } from './3E_context.mjs';

// ---------------------------------------------------------------- small helpers

const isDoc = (item) => Boolean(item && item.root && item.isPage !== undefined);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function walkEls(node, fn) {
  for (const c of (node && node.children) || []) {
    if (c.type !== 'element') continue;
    fn(c);
    walkEls(c, fn);
  }
}

function elementsUnder(nodes) {
  const out = [];
  for (const n of nodes || []) {
    if (!n) continue;
    if (n.type === 'element') out.push(n);
    walkEls(n, (e) => out.push(e));
  }
  return out;
}

function visibleText(doc) {
  return doc.textOf(doc.root, { mode: 'human' });
}

function lineOfText(doc, needle) {
  const src = String((doc && doc.source) || '');
  const i = needle ? src.indexOf(needle) : -1;
  if (i < 0) return 1;
  return (src.slice(0, i).match(/\n/g) || []).length + 1;
}

function lineInText(text, needle) {
  const i = needle ? String(text).indexOf(needle) : -1;
  if (i < 0) return 1;
  return (String(text).slice(0, i).match(/\n/g) || []).length + 1;
}

function ancestorOf(node, test) {
  for (let n = node && node.parent; n; n = n.parent) if (n.type === 'element' && test(n)) return n;
  return null;
}

function isHiddenNode(node) {
  for (let n = node; n; n = n.parent) {
    if (n.type !== 'element') continue;
    const a = n.attrs || {};
    if (a.hidden !== undefined) return true;
    if (a.style && /display\s*:\s*none/i.test(a.style)) return true;
  }
  return false;
}

function words(ctx, key, fallback) {
  const list = ctx.words && ctx.words[key];
  return Array.isArray(list) && list.length ? list : fallback;
}

function hasWord(text, list) {
  const t = normalizeText(text);
  return list.some((w) => t.includes(normalizeText(w)));
}

function designFacts(ctx) {
  const facts = (ctx.design && ctx.design.facts) || [];
  return facts.filter((f) => f && f.show !== false && typeof f.value === 'string' && f.value.trim());
}

const isPhoneFact = (f) => f.id === 'phone' || String(f.id).startsWith('phone-');
const isEmailFact = (f) => f.id === 'email' || String(f.id).startsWith('email-');

function entryPath(ctx) {
  return ctx.entryDoc ? ctx.entryDoc.path : ctx.root;
}

function telDigits(href) {
  const raw = String(href || '').replace(/^tel:/i, '').split(/[;?,]/)[0];
  try {
    return normalizePhone(decodeURIComponent(raw));
  } catch {
    return normalizePhone(raw);
  }
}

function jsonldNodes(data) {
  const out = [];
  const visit = (d) => {
    if (Array.isArray(d)) { d.forEach(visit); return; }
    if (!isObj(d)) return;
    if (Array.isArray(d['@graph'])) d['@graph'].forEach(visit);
    else out.push(d);
  };
  visit(data);
  return out;
}

function collectKey(value, key, out = []) {
  if (Array.isArray(value)) { value.forEach((v) => collectKey(v, key, out)); return out; }
  if (!isObj(value)) return out;
  for (const [k, v] of Object.entries(value)) {
    if (k === key) {
      for (const item of Array.isArray(v) ? v : [v]) out.push(item);
    } else if (isObj(v) || Array.isArray(v)) {
      collectKey(v, key, out);
    }
  }
  return out;
}

function linkIsTel(node) {
  return Boolean(node && node.tag === 'a' && /^tel:/i.test(String((node.attrs || {}).href || '').trim()));
}

// ---------------------------------------------------------------- reader-facts-missing

// Matches a phone number written with any spacing or punctuation, with an optional leading country code 1.
// findPhones can run a number into the words after it ("250 555 0142. 12 Cedar Row"), so this is checked too.
function phonePattern(digits) {
  const sep = '[\\s().\\u00a0\\u2010-\\u2015-]*';
  return new RegExp('(?<!\\d)(?:\\+?1' + sep + ')?' + digits.split('').join(sep) + '(?!\\d)');
}

function phoneInText(value, text) {
  const d = normalizePhone(value);
  if (!d) return true;
  if (findPhones(text).some((p) => normalizePhone(p) === d)) return true;
  return d.length >= 7 && phonePattern(d).test(text);
}

function phoneVisible(fact, text) {
  return phoneInText(fact.value, text);
}

function factVisible(fact, text) {
  if (isPhoneFact(fact)) return phoneVisible(fact, text);
  return normalizeText(text).includes(normalizeText(fact.value));
}

function readerFactsMissing(ctx) {
  if (!ctx.design || !ctx.entryDoc || !ctx.entryDoc.root) return [];
  const facts = designFacts(ctx);
  if (!facts.length) return [];
  const doc = ctx.entryDoc;
  const text = visibleText(doc);
  const primary = (ctx.design.job && ctx.design.job.primary) || '';
  const contactFacts = facts.filter((f) => (primary === 'call' ? f.id === 'phone' : isPhoneFact(f) || isEmailFact(f)));
  const contactAnyShown = contactFacts.some((f) => factVisible(f, text));
  const out = [];
  for (const f of facts) {
    if (factVisible(f, text)) continue;
    const isName = f.id === 'name';
    const isContact = contactFacts.includes(f);
    const blocking = isName || (isContact && !contactAnyShown);
    const finding = {
      file: doc.path,
      line: 1,
      message: 'Fact "' + f.id + '" is marked show but is not in the visible text of ' + path.basename(doc.path),
      evidence: f.value,
    };
    if (!blocking) finding.downgrade = true;
    out.push(finding);
  }
  return out;
}

// ---------------------------------------------------------------- reader-nap-mismatch

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const NOT_MAIL_TLD = /\.(png|jpe?g|gif|webp|avif|svg|css|js)$/i;

function emailsIn(text) {
  return (String(text).match(EMAIL_RE) || []).filter((e) => !NOT_MAIL_TLD.test(e));
}

function napPlaces(ctx) {
  const places = [];
  for (const doc of ctx.docs) {
    if (!doc.root) continue;
    const text = visibleText(doc);
    for (const raw of findPhones(text)) {
      places.push({ kind: 'phone', value: raw, digits: normalizePhone(raw), file: doc.path, line: lineOfText(doc, raw), where: 'page text' });
    }
    for (const raw of emailsIn(text)) {
      places.push({ kind: 'email', value: raw, digits: raw.toLowerCase(), file: doc.path, line: lineOfText(doc, raw), where: 'page text' });
    }
    for (const el of doc.elements || []) {
      if (el.tag !== 'a') continue;
      const href = String((el.attrs || {}).href || '').trim();
      if (/^tel:/i.test(href)) {
        const d = telDigits(href);
        if (d.length >= 7) places.push({ kind: 'phone', value: href, digits: d, file: doc.path, line: el.line, where: 'tel link' });
      } else if (/^mailto:/i.test(href)) {
        const addr = href.replace(/^mailto:/i, '').split('?')[0].trim();
        if (addr) places.push({ kind: 'email', value: addr, digits: addr.toLowerCase(), file: doc.path, line: el.line, where: 'mailto link' });
      }
    }
    for (const ld of doc.jsonld || []) {
      if (!ld || ld.error || !ld.data) continue;
      for (const v of collectKey(ld.data, 'telephone')) {
        if (typeof v !== 'string') continue;
        const d = normalizePhone(v);
        if (d.length >= 7) places.push({ kind: 'phone', value: v, digits: d, file: doc.path, line: ld.line || 1, where: 'JSON-LD' });
      }
      for (const v of collectKey(ld.data, 'email')) {
        if (typeof v !== 'string') continue;
        const addr = v.replace(/^mailto:/i, '').trim();
        if (addr) places.push({ kind: 'email', value: addr, digits: addr.toLowerCase(), file: doc.path, line: ld.line || 1, where: 'JSON-LD' });
      }
    }
  }
  const llms = ctx.siteFiles && ctx.siteFiles.llms;
  if (llms) {
    for (const raw of findPhones(llms.text)) {
      places.push({ kind: 'phone', value: raw, digits: normalizePhone(raw), file: llms.path, line: lineInText(llms.text, raw), where: 'llms.txt' });
    }
    for (const raw of emailsIn(llms.text)) {
      places.push({ kind: 'email', value: raw, digits: raw.toLowerCase(), file: llms.path, line: lineInText(llms.text, raw), where: 'llms.txt' });
    }
  }
  return places;
}

function readerNapMismatch(ctx) {
  if (!ctx.design) return [];
  const facts = (ctx.design.facts || []).filter((f) => typeof f.value === 'string' && f.value.trim());
  const phones = new Set(facts.filter(isPhoneFact).map((f) => normalizePhone(f.value)).filter(Boolean));
  const emails = new Set(facts.filter(isEmailFact).map((f) => f.value.trim().toLowerCase()));
  if (!phones.size && !emails.size) return [];
  const out = [];
  const seen = new Set();
  for (const p of napPlaces(ctx)) {
    const known = p.kind === 'phone' ? phones : emails;
    if (!known.size || known.has(p.digits)) continue;
    if (p.kind === 'phone' && p.where !== 'tel link' && [...known].some((d) => phonePattern(d).test(p.value))) continue;
    const key = p.kind + '|' + p.digits + '|' + p.file + '|' + p.where;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      file: p.file,
      line: p.line,
      message: p.kind === 'phone'
        ? 'This number is not in the facts list. If it is real, add it as a fact with id phone-<name>.'
        : 'This email is not in the facts list. If it is real, add it as a fact with id email-<name>.',
      evidence: p.value + ' (' + p.where + ')',
    });
  }
  return out;
}

// ---------------------------------------------------------------- reader-noindex

function robotsDisallowAll(text) {
  const lines = String(text).split(/\r?\n/);
  let agents = [];
  let inAgents = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/#.*$/, '').trim();
    if (!line) continue;
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === 'user-agent') {
      if (!inAgents) agents = [];
      agents.push(val);
      inAgents = true;
    } else {
      inAgents = false;
      if (key === 'disallow' && val === '/' && agents.includes('*')) return i + 1;
    }
  }
  return 0;
}

function pageUrlPath(ctx, doc) {
  let rel = '/' + path.relative(ctx.root, doc.path).split(path.sep).join('/');
  rel = rel.replace(/\/index\.html?$/i, '/');
  return rel;
}

function allowedNoindex(ctx, doc) {
  const list = ctx.design && ctx.design.twoReader && Array.isArray(ctx.design.twoReader.noindex) ? ctx.design.twoReader.noindex : [];
  if (!list.length) return false;
  const norm = (u) => '/' + String(u).trim().replace(/^\/+/, '').replace(/\.html?$/i, '').replace(/\/+$/, '');
  const mine = norm(pageUrlPath(ctx, doc));
  return list.some((u) => typeof u === 'string' && norm(u) === mine);
}

function readerNoindex(ctx) {
  const staging = Boolean(ctx.design && ctx.design.project && ctx.design.project.stage === 'staging');
  const out = [];
  const entry = ctx.entryDoc;
  for (const doc of ctx.docs) {
    for (const m of doc.meta || []) {
      const name = String(m.name || '').toLowerCase();
      if (name !== 'robots' && name !== 'googlebot') continue;
      if (/(^|[\s,])(noindex|none)([\s,]|$)/i.test(String(m.content || ''))) {
        if (allowedNoindex(ctx, doc)) continue;
        const f = {
          file: doc.path,
          line: (m.node && m.node.line) || 1,
          message: 'Meta ' + name + ' says "' + String(m.content).trim() + '", which keeps this page out of search',
          evidence: String(m.content),
        };
        if (staging || (entry && doc !== entry)) f.downgrade = true;
        out.push(f);
      }
    }
  }
  const robots = ctx.siteFiles && ctx.siteFiles.robots;
  if (robots) {
    const line = robotsDisallowAll(robots.text);
    if (line) {
      const f = { file: robots.path, line, message: 'robots.txt blocks every crawler: User-agent * with Disallow /', evidence: 'Disallow: /' };
      if (staging) f.downgrade = true;
      out.push(f);
    }
  }
  return out;
}

// ---------------------------------------------------------------- reader-js-only

const MOUNT_IDS = new Set(['root', 'app', '__next']);

function readerJsOnly(ctx, item) {
  if (!isDoc(item) || !item.isPage) return [];
  const mounts = (item.elements || []).filter((n) => MOUNT_IDS.has((n.attrs || {}).id) || (n.attrs || {})['data-reactroot'] !== undefined);
  if (!mounts.length) return [];
  const count = wordCount(visibleText(item));
  if (count >= 50) return [];
  const m = mounts[0];
  return [{
    file: item.path,
    line: m.line,
    message: 'Only ' + count + ' visible words before scripts run, and the page has a mount node (' + (m.attrs.id ? '#' + m.attrs.id : 'data-reactroot') + ')',
    evidence: '<' + m.tag + (m.attrs.id ? ' id="' + m.attrs.id + '"' : '') + '>',
  }];
}

// ---------------------------------------------------------------- reader-hero-text

function readerHeroText(ctx, item) {
  if (!isDoc(item) || !item.isPage) return [];
  const scene = firstScene(item);
  if (!scene) return [];
  const els = elementsUnder(scene.nodes);
  const img = els.find((e) => e.tag === 'img' || e.tag === 'picture');
  if (!img) return [];
  const h1 = els.find((e) => e.tag === 'h1');
  if (!h1) {
    return [{ file: item.path, line: img.line, message: 'The first scene has an image but no h1 text', evidence: '<' + img.tag + '>' }];
  }
  if (!item.textOf(h1, { mode: 'machine' }).trim()) {
    return [{ file: item.path, line: h1.line, message: 'The h1 holds no text (only an image or nothing)', evidence: '<h1>' }];
  }
  return [];
}

// ---------------------------------------------------------------- reader-jsonld

function timeForms(hhmm) {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm);
  if (!m) return [];
  const h = Number(m[1]);
  const mm = m[2];
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const ap = h >= 12 ? 'pm' : 'am';
  const forms = [String(h).padStart(2, '0') + ':' + mm, h + ':' + mm, h12 + ' ' + ap, h12 + ap, h12 + ':' + mm + ' ' + ap, h12 + ':' + mm + ap];
  if (mm === '00') {
    if (h === 12) forms.push('noon');
    if (h === 0 || h === 24) forms.push('midnight');
  }
  return forms;
}

function timesVisible(value, text) {
  const t = normalizeText(text);
  const compact = t.replace(/ /g, '');
  const times = String(value).match(/\d{1,2}:\d{2}/g) || [];
  if (!times.length) return true;
  return times.every((tm) => timeForms(tm).some((f) => t.includes(f) || compact.includes(f.replace(/ /g, ''))));
}

function readerJsonld(ctx, item) {
  if (!isDoc(item) || !item.isPage) return [];
  const out = [];
  const text = visibleText(item);
  const norm = normalizeText(text);
  const designHours = ((ctx.design && ctx.design.facts) || [])
    .map((f) => f && f.schema && f.schema.openingHours).filter(Boolean);
  for (const ld of item.jsonld || []) {
    if (!ld) continue;
    const line = ld.line || 1;
    if (ld.error || ld.data === undefined || ld.data === null) {
      out.push({ file: item.path, line, message: 'JSON-LD does not parse: ' + String(ld.error || 'empty').slice(0, 80) });
      continue;
    }
    const miss = (what, value) => out.push({
      file: item.path, line, message: 'JSON-LD ' + what + ' is not in the visible text of the page', evidence: String(value),
    });
    for (const node of jsonldNodes(ld.data)) {
      if (typeof node.name === 'string' && node.name.trim() && !norm.includes(normalizeText(node.name))) miss('name', node.name);
      const addr = node.address;
      if (typeof addr === 'string' && addr.trim() && !norm.includes(normalizeText(addr))) miss('address', addr);
      else if (isObj(addr) && typeof addr.streetAddress === 'string' && addr.streetAddress.trim() && !norm.includes(normalizeText(addr.streetAddress))) {
        miss('address', addr.streetAddress);
      }
    }
    for (const v of collectKey(ld.data, 'telephone')) {
      if (typeof v === 'string' && v.trim() && !phoneInText(v, text)) miss('telephone', v);
    }
    for (const v of collectKey(ld.data, 'openingHours')) {
      if (typeof v !== 'string' || !v.trim()) continue;
      if (designHours.includes(v)) continue;
      if (!timesVisible(v, text)) miss('openingHours', v);
    }
    for (const spec of collectKey(ld.data, 'openingHoursSpecification')) {
      if (!isObj(spec)) continue;
      for (const k of ['opens', 'closes']) {
        if (typeof spec[k] === 'string' && !timesVisible(spec[k], text)) miss('openingHoursSpecification ' + k, spec[k]);
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- reader-llms

function llmsLinks(text) {
  const out = [];
  const re = /\[[^\]]*\]\(([^)\s]+)\)/g;
  let m;
  while ((m = re.exec(text))) out.push({ href: m[1], line: (text.slice(0, m.index).match(/\n/g) || []).length + 1 });
  return out;
}

function localTarget(ctx, href) {
  let h = String(href).trim();
  const siteUrl = ctx.design && ctx.design.project && ctx.design.project.url;
  if (/^https?:\/\//i.test(h)) {
    if (!siteUrl || !h.toLowerCase().startsWith(String(siteUrl).replace(/\/+$/, '').toLowerCase())) return null;
    h = h.slice(String(siteUrl).replace(/\/+$/, '').length) || '/';
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(h) || h.startsWith('#')) return null;
  h = h.split('#')[0].split('?')[0];
  try { h = decodeURIComponent(h); } catch { /* keep */ }
  return path.join(ctx.root, h);
}

function targetExists(p) {
  try {
    const st = fs.statSync(p);
    if (st.isDirectory()) return fs.existsSync(path.join(p, 'index.html'));
    return true;
  } catch {
    return fs.existsSync(p + '.html');
  }
}

function readerLlms(ctx) {
  if (ctx.design && ctx.design.twoReader && ctx.design.twoReader.llms === false) return [];
  const index = ctx.docs.find((d) => path.resolve(d.path) === path.resolve(ctx.root, 'index.html'));
  if (!index) return [];
  const llms = ctx.siteFiles && ctx.siteFiles.llms;
  if (!llms) {
    return [{ file: index.path, line: 1, message: 'No llms.txt at the site root' }];
  }
  const out = [];
  for (const l of llmsLinks(llms.text)) {
    const target = localTarget(ctx, l.href);
    if (target && !targetExists(target)) {
      out.push({ file: llms.path, line: l.line, message: 'llms.txt links to a page that does not exist: ' + l.href, evidence: l.href });
    }
  }
  const facts = ctx.design ? designFacts(ctx) : [];
  const nameFact = facts.find((f) => f.id === 'name');
  if (nameFact) {
    const h = /^#\s+(.+)$/m.exec(llms.text);
    if (!h || normalizeText(h[1]) !== normalizeText(nameFact.value)) {
      out.push({ file: llms.path, line: h ? lineInText(llms.text, h[0]) : 1, message: 'llms.txt name differs from the design data', evidence: h ? h[1] : '(no heading)' });
    }
  }
  // A phone number in llms.txt that is not a fact is reported once, by reader-nap-mismatch.
  const linked = ctx.docs.some((d) => (d.elements || []).some((e) => {
    if (e.tag !== 'a') return false;
    const href = String((e.attrs || {}).href || '');
    if (/(^|\/)llms\.txt(\?|#|$)/i.test(href)) return true;
    const r = ctx.resolveRef(d.path, href);
    return Boolean(r && path.resolve(r) === path.resolve(llms.path));
  }));
  if (!linked) out.push({ file: llms.path, line: 1, message: 'llms.txt is not linked from any page' });
  return out;
}

// ---------------------------------------------------------------- reader-meta

function readerMeta(ctx) {
  const out = [];
  const pages = ctx.docs.filter((d) => d.isPage);
  const byDesc = new Map();
  for (const doc of pages) {
    const m = (doc.meta || []).find((x) => String(x.name || '').toLowerCase() === 'description');
    const content = m ? String(m.content || '').trim() : '';
    if (!content) {
      out.push({ file: doc.path, line: 1, message: 'No meta description' });
    } else {
      const key = normalizeText(content);
      if (!byDesc.has(key)) byDesc.set(key, []);
      byDesc.get(key).push({ doc, m });
    }
    const canon = (doc.links || []).filter((l) => /(^|\s)canonical(\s|$)/i.test(l.rel || ''));
    if (canon.length > 1) {
      out.push({ file: doc.path, line: (canon[1].node && canon[1].node.line) || 1, message: 'More than one canonical link (' + canon.length + ')' });
    }
  }
  for (const list of byDesc.values()) {
    if (list.length < 2) continue;
    for (const { doc, m } of list.slice(1)) {
      out.push({
        file: doc.path,
        line: (m.node && m.node.line) || 1,
        message: 'Same meta description as ' + path.basename(list[0].doc.path),
        evidence: String(m.content).trim(),
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------- reader-icons

function readerIcons(ctx) {
  const doc = ctx.entryDoc;
  if (!doc || !doc.isPage) return [];
  const out = [];
  const rels = (doc.links || []).map((l) => String(l.rel || '').toLowerCase().split(/\s+/));
  const iconLink = rels.some((r) => r.includes('icon') && !r.includes('apple-touch-icon') && !r.includes('apple-touch-icon-precomposed'));
  if (!iconLink && !fs.existsSync(path.join(ctx.root, 'favicon.ico'))) {
    out.push({ file: doc.path, line: 1, message: 'No icon link and no favicon.ico' });
  }
  if (!rels.some((r) => r.includes('apple-touch-icon') || r.includes('apple-touch-icon-precomposed'))) {
    out.push({ file: doc.path, line: 1, message: 'No apple-touch-icon link' });
  }
  const og = (doc.meta || []).find((m) => String(m.property || '').toLowerCase() === 'og:image');
  const line = (og && og.node && og.node.line) || 1;
  if (!og || !String(og.content || '').trim()) {
    out.push({ file: doc.path, line: 1, message: 'No og:image meta' });
  } else {
    const target = ctx.resolveRef(doc.path, og.content);
    if (target) {
      if (!fs.existsSync(target)) {
        out.push({ file: doc.path, line, message: 'og:image file is missing: ' + og.content, evidence: og.content });
      } else {
        const size = ctx.imageSize(target);
        if (size && (size.width < 1080 || size.width > 1320 || size.height < 567 || size.height > 693)) {
          out.push({ file: doc.path, line, message: 'og:image is ' + size.width + ' by ' + size.height + ', not about 1200 by 630', evidence: og.content });
        }
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- job helpers

function jobOf(ctx) {
  const j = ctx.design && ctx.design.job;
  return j && j.primary ? j : null;
}

function matchesForm(doc, form, selector) {
  if (!selector) return true;
  const sel = String(selector).trim();
  let hit = false;
  try { hit = doc.find(sel).includes(form); } catch { hit = false; }
  if (hit) return true;
  const a = form.attrs || {};
  const bare = sel.replace(/^[#.]/, '');
  return a.id === bare || a.name === bare;
}

function idTarget(doc, id) {
  return (doc.elements || []).find((e) => (e.attrs || {}).id === id) || null;
}

// A same-page anchor counts only when its target exists and is, or holds, what the job needs.
function anchorTargetOk(doc, id, primary) {
  const el = idTarget(doc, id);
  if (!el) return false;
  const under = elementsUnder([el]);
  if (['quote', 'contact', 'book', 'buy', 'signup'].includes(primary)) {
    return under.some((e) => e.tag === 'form');
  }
  if (primary === 'visit') {
    return under.some((e) => e.tag === 'a' && MAPS_RE.test(String((e.attrs || {}).href || ''))) || /\d/.test(doc.textOf(el, { mode: 'human' }));
  }
  return true;
}

function linksTo(doc, action, primary) {
  const want = String(action || '').trim();
  if (!want) return [];
  return (doc.elements || []).filter((e) => {
    if (e.tag !== 'a') return false;
    const href = String((e.attrs || {}).href || '').trim();
    if (want.startsWith('#')) return href === want && anchorTargetOk(doc, want.slice(1), primary);
    if (href === want) return true;
    if (href.startsWith('#') && !want.startsWith('#')) return false;
    return href.replace(/\/$/, '').endsWith(want.replace(/\/$/, ''));
  });
}

const MAPS_RE = /(google\.[a-z.]+\/maps|maps\.google\.|goo\.gl\/maps|maps\.app\.goo\.gl|openstreetmap\.org|bing\.com\/maps|maps\.apple\.com|^geo:)/i;

// Elements on this page that do the job. Returns an array of nodes (may be empty).
function jobActionNodes(ctx, doc) {
  const job = jobOf(ctx);
  if (!job) return [];
  const p = job.primary;
  const els = doc.elements || [];
  if (p === 'call') return els.filter((e) => e.tag === 'a' && /^tel:/i.test(String((e.attrs || {}).href || '').trim()));
  if (p === 'quote' || p === 'contact' || p === 'book' || p === 'buy' || p === 'signup') {
    const forms = (doc.forms || []).filter((f) => matchesForm(doc, f, job.form));
    return [...forms, ...linksTo(doc, job.action, p)];
  }
  if (p === 'visit') {
    const direct = linksTo(doc, job.action, p);
    const maps = els.filter((e) => e.tag === 'a' && MAPS_RE.test(String((e.attrs || {}).href || '')));
    return [...direct, ...maps];
  }
  return [];
}

// ---------------------------------------------------------------- job-action-missing

function jobActionMissing(ctx) {
  const docs = ctx.docs.filter((d) => d.root);
  if (!docs.length) return [];
  const file = entryPath(ctx);
  const job = jobOf(ctx);
  if (!job) {
    const anything = docs.some((d) => (d.forms || []).length
      || (d.elements || []).some((e) => e.tag === 'a' && /^(tel|mailto):/i.test(String((e.attrs || {}).href || '').trim())));
    if (anything) return [];
    return [{ file, line: 1, message: 'No phone link, email link or form found, and there is no design data to say what the job is', downgrade: true }];
  }
  const p = job.primary;
  if (p === 'call') {
    const has = docs.some((d) => (d.elements || []).some((e) => linkIsTel(e)));
    return has ? [] : [{ file, line: 1, message: 'The job is to call, but no page has a tel: link' }];
  }
  if (p === 'quote' || p === 'contact' || p === 'book') {
    const has = docs.some((d) => (d.forms || []).some((f) => matchesForm(d, f, job.form)) || linksTo(d, job.action, p).length);
    if (has) return [];
    const need = job.form ? 'a form matching ' + job.form : 'a form';
    const deadAnchor = job.action && String(job.action).startsWith('#') && docs.some((d) => linksTo(d, job.action).length === 0 && (d.elements || []).some((e) => e.tag === 'a' && (e.attrs || {}).href === job.action));
    return [{ file, line: 1, message: 'The job is to ' + p + ', but there is ' + (job.action ? (job.form ? 'no form matching ' + job.form : 'no form') + ' and no link to ' + job.action + (deadAnchor ? ' (the link points at an id that is not a form on that page)' : '') : 'no form') }];
  }
  return [];
}

// ---------------------------------------------------------------- job-fake-send

const FALLBACK_HOST_ATTRS = ['data-netlify', 'netlify', 'data-endpoint', 'data-formspree', 'data-form-endpoint', 'data-web3forms', 'data-static-form-name', 'data-staticforms'];

function formFieldsOf(form) {
  const out = [];
  walkEls(form, (e) => { if (['input', 'textarea', 'select'].includes(e.tag)) out.push(e); });
  return out;
}

const isSearchForm = (form) => String((form.attrs || {}).role || '').toLowerCase() === 'search';

function actionIsFake(form) {
  const a = form.attrs || {};
  if (a.action === undefined) return true;
  const v = String(a.action).trim();
  return v === '' || v === '#' || /^javascript:/i.test(v);
}

function handlerFor(ctx, doc, form) {
  const a = form.attrs || {};
  if (a.onsubmit !== undefined && String(a.onsubmit).trim()) return 'onsubmit attribute';
  const scripts = ctx.localScripts(doc);
  for (const s of scripts) {
    const t = String(s.text || '');
    if (/\bonsubmit\b/.test(t) || /addEventListener\(\s*['"]submit['"]/.test(t) || /\.on\(\s*['"]submit['"]/.test(t)) return s.inline ? 'inline script' : path.basename(s.path);
    for (const ref of [a.id, a.name]) {
      if (!ref) continue;
      const esc = ref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp('[\'"`#]' + esc + '[\'"`\\]\\s]|forms\\.' + esc + '\\b|forms\\[\\s*[\'"]' + esc).test(t)) return s.inline ? 'inline script' : path.basename(s.path);
    }
  }
  return '';
}

function jobFakeSend(ctx, item) {
  if (!isDoc(item)) return [];
  const hostAttrs = words(ctx, 'hostFormAttrs', FALLBACK_HOST_ATTRS).map((x) => String(x).toLowerCase());
  const out = [];
  for (const form of item.forms || []) {
    if (isSearchForm(form) || !formFieldsOf(form).length) continue;
    if (!actionIsFake(form)) continue;
    const attrNames = Object.keys(form.attrs || {}).map((k) => k.toLowerCase());
    if (attrNames.some((k) => hostAttrs.includes(k))) continue;
    const line = (form.attrPos && form.attrPos.action && form.attrPos.action.line) || form.line;
    const handler = handlerFor(ctx, item, form);
    const shown = (form.attrs || {}).action === undefined ? '<form> (no action)' : '<form action="' + form.attrs.action + '">';
    if (handler) {
      out.push({
        file: item.path, line, downgrade: true, evidence: shown,
        message: 'Form has no destination in its action; a submit handler was found (' + handler + '). Confirm it really sends',
      });
    } else {
      out.push({
        file: item.path, line, evidence: shown,
        message: 'Form has no destination: action is empty or "#", and there is no submit handler or host form attribute',
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------- job-consent

const FALLBACK_MARKETING = ['deals', 'mailing list', 'marketing', 'newsletter', 'offers', 'promotional', 'promotions', 'subscribe', 'updates'];
const FALLBACK_CONSENT = ['agree', 'consent', 'emails', 'opt in', 'opt-in', 'receive', 'send me', 'sign me up', 'subscribe'];

function checkboxContext(form, box) {
  const a = box.attrs || {};
  const parts = [];
  if (a.id) {
    walkEls(form, (e) => { if (e.tag === 'label' && (e.attrs || {}).for === a.id) parts.push(e); });
  }
  const label = ancestorOf(box, (n) => n.tag === 'label');
  if (label) parts.push(label);
  if (!parts.length && box.parent && box.parent.type === 'element') parts.push(box.parent);
  return parts;
}

function marketingWordIn(text, list) {
  const t = normalizeText(text);
  return list.some((w) => {
    const word = normalizeText(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return word && new RegExp('(?:^|[^a-z0-9])' + word + '(?:[^a-z0-9]|$)').test(t);
  });
}

// A box that is already ticked and whose own label offers marketing mail or texts. It blocks when CASL applies.
function jobConsent(ctx, item) {
  if (!isDoc(item)) return [];
  const casl = Boolean(ctx.design && ctx.design.compliance && ctx.design.compliance.casl === true);
  const marketing = words(ctx, 'marketingSignupWords', FALLBACK_MARKETING);
  const out = [];
  for (const form of item.forms || []) {
    for (const box of formFieldsOf(form)) {
      if (box.tag !== 'input' || String((box.attrs || {}).type || '').toLowerCase() !== 'checkbox') continue;
      if ((box.attrs || {}).checked === undefined) continue;
      const near = checkboxContext(form, box).map((n) => item.textOf(n, { mode: 'machine' })).join(' ');
      if (!marketingWordIn(near, marketing)) continue;
      const f = {
        file: item.path,
        line: (box.attrPos && box.attrPos.checked && box.attrPos.checked.line) || box.line,
        evidence: near.slice(0, 100),
        message: 'A marketing signup box is already ticked',
      };
      if (!casl) f.downgrade = true;
      out.push(f);
    }
  }
  return out;
}

// ---------------------------------------------------------------- job-lead-test

function jobLeadTest(ctx) {
  const d = ctx.design;
  if (!d || !d.project || d.project.stage !== 'live') return [];
  if ((d.approvals || []).some((a) => a && a.step === 'lead-test')) return [];
  for (const doc of ctx.docs) {
    if (!doc.root || !doc.isPage) continue;
    const form = (doc.forms || []).find((f) => !isSearchForm(f) && formFieldsOf(f).length);
    if (form) {
      return [{ file: doc.path, line: form.line, message: 'The site is live and has a form, but no lead-test approval is recorded', evidence: '<form>' }];
    }
  }
  return [];
}

// ---------------------------------------------------------------- job-action-late

function jobActionLate(ctx, item) {
  if (!isDoc(item) || !item.isPage || item !== ctx.entryDoc || !jobOf(ctx)) return [];
  const scene = firstScene(item);
  if (!scene) return [];
  const actions = jobActionNodes(ctx, item);
  if (!actions.length) return [];
  const sceneEls = new Set(elementsUnder(scene.nodes));
  if (actions.some((a) => sceneEls.has(a))) return [];
  const first = actions[0];
  return [{
    file: item.path,
    line: first.line,
    message: 'The main action (' + ctx.design.job.primary + ') first appears below the first scene',
    evidence: '<' + first.tag + '>',
  }];
}

// ---------------------------------------------------------------- job-tel-link

const SKIP_TEXT_TAGS = new Set(['script', 'style', 'template', 'noscript', 'head', 'title', 'textarea']);

function jobTelLink(ctx, item) {
  if (!isDoc(item)) return [];
  const out = [];
  const visit = (node) => {
    for (const c of node.children || []) {
      if (c.type === 'text') {
        if (!/\d/.test(c.text)) continue;
        if (ancestorOf(c, linkIsTel) || ancestorOf(c, (n) => SKIP_TEXT_TAGS.has(n.tag)) || isHiddenNode(c.parent)) continue;
        for (const raw of findPhones(c.text)) {
          const idx = c.text.indexOf(raw);
          const line = c.line + ((c.text.slice(0, Math.max(0, idx)).match(/\n/g) || []).length);
          out.push({ file: item.path, line, message: 'Phone number is not inside a tel: link: ' + raw, evidence: raw });
        }
      } else if (c.type === 'element') {
        if (SKIP_TEXT_TAGS.has(c.tag)) continue;
        visit(c);
      }
    }
  };
  visit(item.root);
  return out;
}

// ---------------------------------------------------------------- job-competing-actions

function isPrimaryStyled(el) {
  const a = el.attrs || {};
  if (a['data-primary'] !== undefined) return true;
  if (/^primary$/i.test(String(a['data-variant'] || a['data-style'] || ''))) return true;
  return String(a.class || '').split(/\s+/).some((c) => /(^|[-_])(primary|cta)($|[-_])/i.test(c));
}

function destinationOf(ctx, doc, el) {
  if (el.tag === 'a') {
    const href = String((el.attrs || {}).href || '').trim();
    if (/^tel:/i.test(href)) return 'tel:' + telDigits(href);
    if (/^mailto:/i.test(href)) return href.toLowerCase();
    const r = ctx.resolveRef(doc.path, href);
    if (r) return path.resolve(r);
    return href.replace(/\/$/, '');
  }
  const form = ancestorOf(el, (n) => n.tag === 'form');
  if (form) return 'form@' + form.line;
  return 'button@' + el.line;
}

function jobCompetingActions(ctx, item) {
  if (!isDoc(item) || !item.isPage) return [];
  const scene = firstScene(item);
  if (!scene) return [];
  const prim = elementsUnder(scene.nodes).filter((e) => (e.tag === 'a' || e.tag === 'button' || (e.tag === 'input' && ['submit', 'button'].includes(String((e.attrs || {}).type || '').toLowerCase()))) && isPrimaryStyled(e));
  const dests = new Map();
  for (const e of prim) {
    const d = destinationOf(ctx, item, e);
    if (!dests.has(d)) dests.set(d, e);
  }
  if (dests.size <= 2) return [];
  const third = [...dests.values()][2];
  return [{
    file: item.path,
    line: third.line,
    message: dests.size + ' primary-styled actions go to different places in the first scene',
    evidence: '<' + third.tag + ' class="' + String((third.attrs || {}).class || '') + '">',
  }];
}

// ---------------------------------------------------------------- job-form-friction

function formIsHidden(el) {
  const a = el.attrs || {};
  if (String(a.type || '').toLowerCase() === 'hidden') return true;
  if (a.hidden !== undefined || a['aria-hidden'] === 'true') return true;
  return Boolean(a.style && /display\s*:\s*none/i.test(a.style));
}

const HONEYPOT = /honeypot|honey-pot|(?:^|[-_ ])hp(?:[-_ ]|$)|bot-?field|trap|do-?not-?fill|leave-?(?:this-)?empty/i;

function isHoneypot(form, el) {
  const a = el.attrs || {};
  if (HONEYPOT.test([a.name, a.id, a.class].filter(Boolean).join(' '))) return true;
  if (String(a.tabindex || '').trim() === '-1' && String(a.autocomplete || '').toLowerCase() === 'off') return true;
  for (let n = el; n && n !== form.parent; n = n.parent) {
    if (n.type !== 'element') continue;
    const na = n.attrs || {};
    if (n !== el && (na.hidden !== undefined || na['aria-hidden'] === 'true')) return true;
    if (na.style && (/display\s*:\s*none|left\s*:\s*-\d{3,}|visibility\s*:\s*hidden/i.test(na.style))) return true;
    if (n !== el && HONEYPOT.test(String(na.class || ''))) return true;
  }
  return false;
}

function jobFormFriction(ctx, item) {
  if (!isDoc(item)) return [];
  const sel = ctx.design && ctx.design.job && ctx.design.job.form;
  const out = [];
  for (const form of item.forms || []) {
    if (isSearchForm(form) || !matchesForm(item, form, sel)) continue;
    const seenRadio = new Set();
    const fields = formFieldsOf(form).filter((f) => {
      if (formIsHidden(f) || isHoneypot(form, f)) return false;
      const t = String((f.attrs || {}).type || '').toLowerCase();
      if (f.tag === 'input' && ['submit', 'button', 'image', 'reset'].includes(t)) return false;
      if (f.tag === 'input' && t === 'radio' && (f.attrs || {}).name) {
        const key = f.attrs.name;
        if (seenRadio.has(key)) return false;
        seenRadio.add(key);
      }
      return true;
    });
    const isReq = (f) => (f.attrs || {}).required !== undefined || (f.attrs || {})['aria-required'] === 'true';
    const required = fields.filter((f) => {
      if (isReq(f)) return true;
      const t = String((f.attrs || {}).type || '').toLowerCase();
      if (f.tag === 'input' && t === 'radio' && (f.attrs || {}).name) {
        return formFieldsOf(form).some((r) => (r.attrs || {}).type === 'radio' && r.attrs.name === f.attrs.name && isReq(r));
      }
      return false;
    });
    if (required.length > 5 || fields.length > 8) {
      out.push({
        file: item.path,
        line: form.line,
        message: 'Form has ' + fields.length + ' visible fields and ' + required.length + ' required (limits: 8 and 5)',
        evidence: '<form>',
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------- job-privacy

const FIELD_HINT = /(^|[^a-z])(name|first-?name|last-?name|full-?name|email|e-mail|phone|tel|telephone|mobile)([^a-z]|$)/i;

function collectsPersonal(ctx, form) {
  const hints = words(ctx, 'personalFieldHints', []).map((h) => String(h).toLowerCase());
  return formFieldsOf(form).some((f) => {
    if (f.tag !== 'input' && f.tag !== 'textarea' && f.tag !== 'select') return false;
    const a = f.attrs || {};
    const type = String(a.type || '').toLowerCase();
    if (['email', 'tel'].includes(type)) return true;
    if (['hidden', 'submit', 'button', 'checkbox', 'radio', 'password'].includes(type)) return false;
    const ident = [a.name, a.id, a.autocomplete].filter(Boolean).join(' ');
    if (FIELD_HINT.test(ident)) return true;
    const low = ident.toLowerCase();
    return hints.some((h) => low.includes(h));
  });
}

function privacyLinkIn(ctx, doc, nodes) {
  const url = ctx.design && ctx.design.compliance && ctx.design.compliance.privacyUrl;
  const strip = (s) => String(s || '').trim().replace(/[?#].*$/, '').replace(/\/+$/, '').replace(/\.html?$/i, '');
  for (const n of nodes) {
    const els = n.type === 'element' ? [n, ...elementsUnder([n])] : [];
    for (const e of els) {
      if (e.tag !== 'a') continue;
      const href = String((e.attrs || {}).href || '');
      if (/privacy/i.test(href) || /privacy/i.test(doc.textOf(e, { mode: 'machine' }))) return true;
      if (url && strip(href) && strip(href).endsWith(strip(url))) return true;
    }
  }
  return false;
}

function jobPrivacy(ctx, item) {
  if (!isDoc(item)) return [];
  const footers = (item.elements || []).filter((e) => e.tag === 'footer' || (e.attrs || {}).role === 'contentinfo');
  const out = [];
  for (const form of item.forms || []) {
    if (isSearchForm(form) || !collectsPersonal(ctx, form)) continue;
    if (privacyLinkIn(ctx, item, [form, ...footers])) continue;
    out.push({
      file: item.path,
      line: form.line,
      message: 'Form collects name, email or phone and no privacy link is in the form or the footer',
      evidence: '<form>',
    });
  }
  return out;
}

// ---------------------------------------------------------------- job-proof-near

const NOT_SCENE = new Set(['header', 'nav', 'footer', 'script', 'style', 'link', 'meta', 'noscript', 'template']);

function topScenes(doc) {
  const els = doc.elements || [];
  const body = els.find((n) => n.tag === 'body') || doc.root;
  let container = els.find((n) => n.tag === 'main') || body;
  const kidsOf = (n) => (n.children || []).filter((c) => c.type === 'element');
  while (kidsOf(container).length === 1 && kidsOf(container)[0].tag === 'div') container = kidsOf(container)[0];
  let blocks = kidsOf(container).filter((c) => !NOT_SCENE.has(c.tag) && (c.attrs || {}).role !== 'banner' && (c.attrs || {}).role !== 'contentinfo');
  if (container === body) {
    const main = kidsOf(body).find((c) => c.tag === 'main');
    if (main) blocks = kidsOf(main);
  }
  return blocks.slice(0, 2);
}

function jobProofNear(ctx, item) {
  const job = jobOf(ctx);
  if (!isDoc(item) || !item.isPage || item !== ctx.entryDoc || !job) return [];
  if (!['call', 'quote', 'book'].includes(job.primary)) return [];
  const scenes = topScenes(item);
  if (!scenes.length) return [];
  const has = elementsUnder(scenes).some((e) => (e.attrs || {})['data-proof'] !== undefined);
  if (has) return [];
  return [{ file: item.path, line: scenes[0].line, message: 'No element with data-proof in the first two scenes' }];
}

// ---------------------------------------------------------------- job-map-link

function jobMapLink(ctx) {
  const job = jobOf(ctx);
  if (!job || job.primary !== 'visit') return [];
  const addr = designFacts(ctx).find((f) => f.id === 'address');
  if (!addr || /^not public/i.test(addr.value.trim())) return [];
  const has = ctx.docs.some((d) => (d.elements || []).some((e) => e.tag === 'a' && MAPS_RE.test(String((e.attrs || {}).href || ''))));
  if (has) return [];
  return [{ file: entryPath(ctx), line: 1, message: 'The job is to visit and the address is public, but there is no directions link', evidence: addr.value }];
}

// ---------------------------------------------------------------- exports

export const rules = [
  { id: 'reader-facts-missing', check: readerFactsMissing },
  { id: 'reader-nap-mismatch', check: readerNapMismatch },
  { id: 'reader-noindex', check: readerNoindex },
  { id: 'reader-js-only', check: readerJsOnly },
  { id: 'reader-hero-text', check: readerHeroText },
  { id: 'reader-jsonld', check: readerJsonld },
  { id: 'reader-llms', check: readerLlms },
  { id: 'reader-meta', check: readerMeta },
  { id: 'reader-icons', check: readerIcons },
  { id: 'job-action-missing', check: jobActionMissing },
  { id: 'job-fake-send', check: jobFakeSend },
  { id: 'job-consent', check: jobConsent },
  { id: 'job-action-late', check: jobActionLate },
  { id: 'job-tel-link', check: jobTelLink },
  { id: 'job-competing-actions', check: jobCompetingActions },
  { id: 'job-form-friction', check: jobFormFriction },
  { id: 'job-privacy', check: jobPrivacy },
  { id: 'job-proof-near', check: jobProofNear },
  { id: 'job-map-link', check: jobMapLink },
  { id: 'job-lead-test', check: jobLeadTest },
];
