// 3A (command line entry point, file prefix 3A)
// Purpose: command line checker: discovery, rule loading, tiers, silences, hook mode, reader view, facts-only, exit codes.
// Copyright 2026 Malik Baptiste. MIT License.

import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  buildContext, loadDesign, loadProduct, loadRegistry, applySilences, normalizePhone, normalizeText, findPhones,
  wordCount, toPosix, findDesign,
} from './3E_context.mjs';
import { buildReport, render, ascii, summaryLine, CATEGORIES, FORMATS } from './3L_report.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FACTS_ONLY_RULES = ['reader-facts-missing', 'reader-nap-mismatch', 'job-tel-link'];
const OPTIONS = {
  design: { type: 'string' }, 'no-design': { type: 'boolean' }, 'owner-file': { type: 'string' }, entry: { type: 'string' },
  format: { type: 'string' }, out: { type: 'string' }, only: { type: 'string' }, skip: { type: 'string' }, show: { type: 'string' },
  'max-per-rule': { type: 'string' }, 'list-rules': { type: 'boolean' }, explain: { type: 'string' },
  'baseline-file': { type: 'string' }, hook: { type: 'boolean' }, 'reader-view': { type: 'boolean' },
  'facts-only': { type: 'boolean' }, save: { type: 'boolean' }, ignore: { type: 'string' }, 'no-color': { type: 'boolean' },
  quiet: { type: 'boolean' }, version: { type: 'boolean' }, help: { type: 'boolean' },
};

class UsageError extends Error {}

function usageText(product) {
  return [
    'usage: node 3A_' + product.checker + '.mjs <paths...> [options]',
    '',
    '  --design <file>       design data (default: search upward for ' + product.projectDir + '/' + product.designData + ')',
    '  --no-design           ignore design data',
    '  --owner-file <f|none> owner file (default ' + product.homeDir + '/0A_owner.json when present)',
    '  --entry <file>        home page for facts rules',
    '  --format <f>          text, json, md, sarif or github',
    '  --out <file>          write the output to a file',
    '  --only <ids|cats>     run only these rules or categories (' + CATEGORIES.join(', ') + ')',
    '  --skip <ids|cats>     skip these rules or categories',
    '  --show block|all      display filter (everything is still counted)',
    '  --max-per-rule <n>    findings shown per rule (default 5)',
    '  --list-rules          print the rule registry',
    '  --explain <rule-id>   title, why, fix, reference',
    '  --baseline-file <f>   override the feature baseline',
    '  --hook                read hook JSON on stdin and check that one file (only inside a project that has design data)',
    '  --reader-view         print the machine reader view',
    '  --facts-only          run the facts rules and print a facts table',
    '  --save                write ' + product.projectDir + '/1A_last-check.json',
    '  --ignore <globs>      comma list of paths to skip',
    '  --no-color --quiet --version --help',
    '',
  ].join('\n');
}

const list = (v) => (v ? String(v).split(',').map((s) => s.trim()).filter(Boolean) : []);

// ---------------------------------------------------------------- rule loading and running

async function loadModules(registry, injected) {
  const impls = new Map();
  const notes = [];
  const addRules = (code, rules) => {
    for (const r of rules || []) if (r && r.id && typeof r.check === 'function') impls.set(r.id, { ...r, code });
  };
  if (injected) {
    if (Array.isArray(injected)) addRules('injected', injected);
    else for (const [code, rules] of Object.entries(injected)) addRules(code, rules);
    return { impls, notes };
  }
  const codes = [...new Set(registry.rules.map((r) => r.module))].sort();
  const files = fs.readdirSync(HERE);
  for (const code of codes) {
    const file = files.find((f) => f.startsWith(code + '_rules') && f.endsWith('.mjs'));
    const count = registry.rules.filter((r) => r.module === code).length;
    if (!file) {
      notes.push({ id: 'tool-rule-error', message: 'rule module ' + code + ' is not installed; its ' + count + ' rules did not run' });
      continue;
    }
    try {
      const mod = await import(pathToFileURL(path.join(HERE, file)).href);
      addRules(code, mod.rules);
    } catch (e) {
      notes.push({ id: 'tool-rule-error', message: 'rule module ' + code + ' failed to load: ' + (e && e.message ? e.message : e), file });
    }
  }
  return { impls, notes };
}

function selectRules(registry, only, skip) {
  const known = new Set([...registry.rules.map((r) => r.id), ...CATEGORIES]);
  for (const t of [...only, ...skip]) if (!known.has(t)) throw new UsageError('unknown rule or category: ' + t);
  const match = (r, tokens) => tokens.includes(r.id) || tokens.includes(r.category);
  return registry.rules.filter((r) => (!only.length || match(r, only)) && !match(r, skip));
}

function asList(v) {
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

function resolveTier(meta, f, ctx) {
  let tier = meta.tier;
  let priority = meta.priority;
  if (tier === 'block' && f.downgrade) { tier = 'suggestion'; priority = 'high'; }
  if (meta.upgradable && ctx.owner && ctx.owner.house && ctx.owner.house.dashes === 'block') { tier = 'block'; priority = 'high'; }
  return { tier, priority };
}

function runRules(ctx, impls, active, notes) {
  const out = [];
  const failed = new Set();
  const regById = new Map(ctx.registry.rules.map((r) => [r.id, r]));
  const absOf = (file) => (file ? (path.isAbsolute(file) ? file : path.resolve(ctx.root, file)) : null);
  const record = (meta, raw, item) => {
    for (const f of asList(raw)) {
      if (!f || typeof f !== 'object') continue;
      const file = absOf(f.file) || (item && item.path) || (ctx.entryDoc && ctx.entryDoc.path) || null;
      const { tier, priority } = resolveTier(meta, f, ctx);
      const evidence = f.evidence == null ? null : String(f.evidence).replace(/\s+/g, ' ').slice(0, 120);
      out.push({
        rule: meta.id, category: meta.category, group: meta.group || null, tier, priority, file, line: f.line || 0, col: f.col ?? null,
        message: f.message || meta.title, evidence, fix: f.fix || meta.fix, silenced: false,
      });
    }
  };
  for (const meta of active) {
    const impl = impls.get(meta.id);
    if (!impl) continue;
    try {
      if (meta.scope === 'site') record(meta, impl.check(ctx), null);
      else for (const item of [...ctx.docs, ...ctx.sheets]) record(meta, impl.check(ctx, item), item);
    } catch (e) {
      if (!failed.has(meta.id)) {
        failed.add(meta.id);
        notes.push({ id: 'tool-rule-error', message: meta.id + ' failed: ' + (e && e.message ? e.message : String(e)) });
      }
    }
  }
  for (const id of impls.keys()) {
    if (!regById.has(id)) notes.push({ id: 'tool-rule-error', message: 'rule ' + id + ' is not in the registry and was ignored' });
  }
  const seen = new Set();
  return out.filter((f) => {
    const key = [f.rule, f.file, f.line, f.col, f.message].join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ---------------------------------------------------------------- reader view and facts table

function textOfDoc(doc, mode) {
  try { return doc.textOf(doc.root, { mode }) || ''; } catch { return ''; }
}

function* walk(node) {
  if (!node) return;
  yield node;
  for (const c of node.children || []) yield* walk(c);
}

const byTag = (doc, tag) => [...walk(doc.root)].filter((n) => n.type === 'element' && n.tag === tag);

function factFound(fact, doc) {
  const text = textOfDoc(doc, 'machine');
  const value = String(fact.value || '');
  if (!value) return false;
  if (/^phone/.test(fact.id) || findPhones(value).length) {
    const want = normalizePhone(value);
    if (!want) return false;
    if (normalizePhone(text.replace(/[^\d]+/g, '')).includes(want) || text.replace(/\D/g, '').includes(want)) return true;
    return byTag(doc, 'a').some((a) => /^tel:/i.test((a.attrs || {}).href || '') && normalizePhone(a.attrs.href) === want);
  }
  return normalizeText(text).includes(normalizeText(value));
}

function fieldRows(doc, form) {
  const labels = byTag(doc, 'label');
  const rows = [];
  for (const el of walk(form)) {
    if (el.type !== 'element' || !['input', 'select', 'textarea'].includes(el.tag)) continue;
    const a = el.attrs || {};
    const type = el.tag === 'input' ? (a.type || 'text').toLowerCase() : el.tag;
    if (['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) continue;
    let label = '';
    if (a.id) {
      const l = labels.find((x) => (x.attrs || {}).for === a.id);
      if (l) label = doc.textOf(l, { mode: 'machine' });
    }
    if (!label) {
      for (let p = el.parent; p && p !== form.parent; p = p.parent) {
        if (p.tag === 'label') { label = doc.textOf(p, { mode: 'machine' }); break; }
      }
    }
    if (!label) label = a['aria-label'] || '';
    rows.push({
      label: String(label).replace(/\s+/g, ' ').trim() || '(none)', type, required: a.required !== undefined,
      autocomplete: a.autocomplete || '(none)',
    });
  }
  return rows;
}

function readerData(ctx, doc) {
  const metaDesc = (doc.meta || []).find((m) => m.name === 'description');
  const heads = byTag(doc, 'h1').concat(byTag(doc, 'h2'), byTag(doc, 'h3'))
    .sort((a, b) => a.line - b.line || a.col - b.col)
    .map((n) => ({ level: Number(n.tag[1]), text: textOfDoc({ textOf: doc.textOf, root: n }, 'machine').replace(/\s+/g, ' ').trim() }));
  const anchors = byTag(doc, 'a').filter((a) => (a.attrs || {}).href !== undefined);
  const facts = ((ctx.design && ctx.design.facts) || []).filter((f) => f.show !== false)
    .map((f) => ({ id: f.id, value: f.value, found: factFound(f, doc) }));
  const forms = (doc.forms || []).map((f) => {
    const node = f.node || f;
    return { line: node.line, action: (node.attrs || {}).action ?? null, fields: fieldRows(doc, node) };
  });
  const images = byTag(doc, 'img').map((n) => ({ src: (n.attrs || {}).src || '', alt: (n.attrs || {}).alt === undefined ? null : n.attrs.alt }));
  const ld = (doc.jsonld || []).map((j) => {
    if (j.error || !j.data) return { error: String(j.error || 'empty'), line: j.line };
    const items = Array.isArray(j.data) ? j.data : (Array.isArray(j.data['@graph']) ? j.data['@graph'] : [j.data]);
    return { types: items.map((i) => (i && i['@type']) || '?').flat(), keys: Object.keys(items[0] || {}).length, line: j.line };
  });
  const linkedLlms = anchors.some((a) => /llms\.txt(?:$|[?#])/i.test(a.attrs.href))
    || (doc.links || []).some((l) => /llms\.txt(?:$|[?#])/i.test(l.href || ''));
  return {
    file: doc.path, title: doc.title || '', description: metaDesc ? metaDesc.content || '' : '', lang: doc.lang || '',
    outline: heads, facts,
    links: anchors.slice(0, 30).map((a) => ({ text: textOfDoc({ textOf: doc.textOf, root: a }, 'machine').replace(/\s+/g, ' ').trim(), href: a.attrs.href })),
    linkCount: anchors.length, forms, images,
    words: { human: wordCount(textOfDoc(doc, 'human')), machine: wordCount(textOfDoc(doc, 'machine')) },
    jsonld: ld, llms: { present: Boolean(ctx.siteFiles.llms), linked: linkedLlms },
  };
}

function readerViewText(ctx) {
  const lines = [];
  for (const doc of ctx.docs) {
    const d = readerData(ctx, doc);
    lines.push('== ' + toPosix(path.relative(ctx.root, doc.path)) + ' ==');
    lines.push('title: ' + (d.title || '(none)'));
    lines.push('description: ' + (d.description || '(none)'));
    lines.push('lang: ' + (d.lang || '(none)'));
    lines.push('outline:');
    for (const h of d.outline) lines.push('  ' + '  '.repeat(h.level - 1) + 'h' + h.level + ' ' + h.text);
    lines.push('facts:');
    if (!d.facts.length) lines.push('  (no facts in design data)');
    for (const f of d.facts) lines.push('  [' + (f.found ? 'x' : ' ') + '] ' + f.id + ': ' + f.value);
    lines.push('links (first ' + d.links.length + ' of ' + d.linkCount + '):');
    for (const l of d.links) lines.push('  ' + (l.text || '(no text)') + ' -> ' + l.href);
    lines.push('forms:');
    if (!d.forms.length) lines.push('  (none)');
    for (const f of d.forms) {
      lines.push('  form line ' + f.line + ' action ' + (f.action ?? '(none)'));
      for (const r of f.fields) lines.push('    ' + r.label + ' | type ' + r.type + ' | required ' + (r.required ? 'yes' : 'no') + ' | autocomplete ' + r.autocomplete);
    }
    lines.push('images (alt):');
    if (!d.images.length) lines.push('  (none)');
    for (const i of d.images) lines.push('  ' + i.src + ': ' + (i.alt === null ? '(missing)' : i.alt === '' ? '(empty, decorative)' : i.alt));
    lines.push('visible words: human ' + d.words.human + ', machine ' + d.words.machine);
    lines.push('json-ld:');
    if (!d.jsonld.length) lines.push('  (none)');
    for (const j of d.jsonld) lines.push('  ' + (j.error ? 'error: ' + j.error : j.types.join(', ') + ' (' + j.keys + ' keys)'));
    lines.push('llms.txt: ' + (d.llms.present ? 'present' : 'missing') + ', ' + (d.llms.linked ? 'linked from this page' : 'not linked from this page'));
    lines.push('');
  }
  if (!ctx.docs.length) lines.push('(no HTML pages found)');
  return ascii(lines.join('\n')) + '\n';
}

function factsTable(ctx) {
  const lines = ['facts on ' + (ctx.entryDoc ? toPosix(path.relative(ctx.root, ctx.entryDoc.path)) : '(no entry page)')];
  const facts = ((ctx.design && ctx.design.facts) || []).filter((f) => f.show !== false);
  if (!facts.length) lines.push('  (no shown facts in design data)');
  for (const f of facts) {
    const found = ctx.entryDoc ? factFound(f, ctx.entryDoc) : false;
    lines.push('  [' + (found ? 'x' : ' ') + '] ' + f.id.padEnd(12) + ' ' + f.value);
  }
  return ascii(lines.join('\n')) + '\n\n';
}

// ---------------------------------------------------------------- main run

function finish(ctx, findings, extraNotes, root) {
  const rel = (f) => (f ? toPosix(path.relative(root, f)) || '.' : '(site)');
  const all = [...(ctx.notes || []), ...extraNotes];
  const seen = new Set();
  const toolNotes = [];
  for (const n of all) {
    const key = n.id + '|' + n.message + '|' + (n.file || '');
    if (seen.has(key)) continue;
    seen.add(key);
    toolNotes.push({ id: n.id, message: n.message, ...(n.file ? { file: rel(n.file) } : {}) });
  }
  const shaped = findings.map((f) => ({ ...f, file: rel(f.file) }));
  return { shaped, toolNotes };
}

function pickFiles(ctx) {
  return ctx.docs.length + ctx.sheets.filter((s) => !s.inline).length;
}

export async function run(argv, io = {}) {
  const product = loadProduct();
  const registry = loadRegistry();
  let outText = '';
  let errText = '';
  const result = (code) => ({ code, out: outText, err: errText });
  let parsed;
  try {
    parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true, strict: true });
  } catch (e) {
    errText = String(e.message || e) + '\n' + usageText(product);
    return result(64);
  }
  const flags = parsed.values;
  const positionals = parsed.positionals;
  try {
    if (flags.help) { outText = usageText(product); return result(0); }
    if (flags.version) { outText = product.checker + ' ' + product.version + '\n'; return result(0); }
    const format = flags.format || 'text';
    if (!FORMATS.includes(format)) throw new UsageError('format must be one of: ' + FORMATS.join(', '));
    const show = flags.show || 'all';
    if (!['block', 'all'].includes(show)) throw new UsageError('show must be block or all');
    let maxPer = 5;
    if (flags['max-per-rule'] !== undefined) {
      maxPer = Number(flags['max-per-rule']);
      if (!Number.isInteger(maxPer) || maxPer < 1) throw new UsageError('max-per-rule must be a whole number of 1 or more');
    }

    if (flags['list-rules']) {
      if (format === 'json') {
        outText = JSON.stringify({ tool: product.checker, version: product.version, count: registry.rules.length, rules: registry.rules }, null, 2) + '\n';
      } else {
        const rows = registry.rules.map((r) => [r.id, r.category, r.tier, r.priority, r.scope, r.title]);
        const widths = [0, 1, 2, 3, 4].map((i) => Math.max(...rows.map((r) => r[i].length)));
        outText = rows.map((r) => r.slice(0, 5).map((c, i) => c.padEnd(widths[i])).join('  ') + '  ' + r[5]).join('\n') +
          '\n' + registry.rules.length + ' rules, ' + registry.rules.filter((r) => r.tier === 'block').length + ' blocks\n';
      }
      outText = ascii(outText);
      return result(0);
    }
    if (flags.explain !== undefined) {
      const r = registry.rules.find((x) => x.id === flags.explain);
      if (!r) throw new UsageError('unknown rule: ' + flags.explain);
      outText = ascii([r.id + '  (' + r.category + ', ' + r.tier + (r.tier === 'block' ? '' : ', ' + r.priority) + ', ' + r.scope + ' scope)',
        'title: ' + r.title, 'why: ' + r.why, 'fix: ' + r.fix, 'wcag: ' + (r.wcag || 'n/a'), 'reference: references/' + r.ref, ''].join('\n'));
      return result(0);
    }

    const ignore = list(flags.ignore);
    const ownerFile = flags['owner-file'];
    const options = {
      noDesign: Boolean(flags['no-design']), ownerFile, baselineFile: flags['baseline-file'], entry: flags.entry, ignore,
    };
    if (flags.design && !flags['no-design']) options.design = path.resolve(io.cwd || process.cwd(), flags.design);

    // ---------------- hook mode
    if (flags.hook) {
      const raw = io.stdin !== undefined ? io.stdin : (() => { try { return fs.readFileSync(0, 'utf8'); } catch { return ''; } })();
      let payload;
      try { payload = JSON.parse(raw || '{}'); } catch { throw new UsageError('hook input is not valid JSON'); }
      const file = payload && payload.tool_input && (payload.tool_input.file_path || payload.tool_input.path);
      if (!file || !/\.(html?|css)$/i.test(file)) return result(0);
      const abs = path.resolve(io.cwd || process.cwd(), file);
      if (!fs.existsSync(abs)) return result(0);
      // The hook runs only inside a project that has design data above the edited file.
      if (!flags['no-design']) {
        const designFile = options.design || findDesign(path.dirname(abs));
        if (!designFile) return result(0);
        let hookDesign;
        try {
          hookDesign = loadDesign(designFile);
        } catch (e) {
          errText = product.checker + ': design data is broken: ' + oneLine(e) + ' Fix it, the checks cannot run.\n';
          return result(2);
        }
        const pub = hookDesign.project && typeof hookDesign.project.publishDir === 'string' ? hookDesign.project.publishDir.trim() : '';
        if (pub) {
          const publishAbs = path.resolve(path.dirname(path.dirname(designFile)), pub);
          const rel = path.relative(publishAbs, abs);
          if (rel.startsWith('..') || path.isAbsolute(rel)) return result(0);
        }
        options.design = designFile;
      }
      const ctx = buildContext({ paths: [abs], options: { ...options, entry: undefined, design: options.design } });
      if (ctx.docs.length && !ctx.docs[0].isPage) return result(0);
      const { impls, notes } = await loadModules(registry, io.modules);
      const active = selectRules(registry, list(flags.only), list(flags.skip)).filter((r) => {
        if (r.scope !== 'file') return false;
        return r.tier === 'block' || (r.upgradable && ctx.owner && ctx.owner.house && ctx.owner.house.dashes === 'block');
      });
      const raw2 = runRules(ctx, impls, active, notes);
      applySilences(raw2, ctx);
      const blocks = raw2.filter((f) => f.tier === 'block' && !f.silenced);
      if (!blocks.length) return result(0);
      const lines = [product.checker + ': ' + blocks.length + ' block' + (blocks.length === 1 ? '' : 's') + ' in ' + path.basename(abs)];
      for (const f of blocks) {
        lines.push('  ' + (f.line || 1) + ':' + (f.col ?? 1) + '  ' + f.rule + '  ' + describeForHook(f));
        lines.push('      fix: ' + f.fix);
      }
      errText = ascii(lines.join('\n')) + '\n';
      return result(2);
    }

    // ---------------- scan
    if (!positionals.length) throw new UsageError('give at least one file or folder to check');
    const cwd = io.cwd || process.cwd();
    const paths = positionals.map((p) => path.resolve(cwd, p));
    for (const p of paths) if (!fs.existsSync(p)) throw new UsageError('path not found: ' + p);

    if (options.entry) options.entry = path.resolve(cwd, options.entry);
    let ctx;
    try {
      ctx = buildContext({ paths, options });
    } catch (e) {
      throw new UsageError((e && e.message) || String(e));
    }
    if (ctx.designError) return brokenDesign(ctx.designError, format, result, (t) => { outText = t; });

    if (flags['reader-view']) {
      if (format === 'json') {
        outText = JSON.stringify(ctx.docs.map((d) => readerData(ctx, d)), null, 2).replace(/[\u007f-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + '\n';
      } else outText = readerViewText(ctx);
      return writeOut(flags.out, outText, result);
    }

    const only = flags['facts-only'] ? FACTS_ONLY_RULES : list(flags.only);
    const { impls, notes } = await loadModules(registry, io.modules);
    const active = selectRules(registry, only, list(flags.skip));
    ctx.activeRuleIds = new Set(active.map((r) => r.id));
    const found = runRules(ctx, impls, active, notes);
    applySilences(found, ctx);
    const { shaped, toolNotes } = finish(ctx, found, notes, ctx.root);
    const designRel = ctx.designFile ? (toPosix(path.relative(ctx.root, ctx.designFile)).startsWith('..') ? ctx.designFile : toPosix(path.relative(ctx.root, ctx.designFile))) : null;
    const report = buildReport({
      product, root: ctx.root, designRel, baselineChecked: ctx.baseline && ctx.baseline.checked, findings: shaped, toolNotes, files: pickFiles(ctx),
    });
    const color = !flags['no-color'] && !flags.out && Boolean(io.isTTY ?? process.stdout.isTTY) && !(io.env || process.env).NO_COLOR;
    let view = report;
    if (show === 'block' && (format === 'md' || format === 'github')) view = { ...report, findings: report.findings.filter((f) => f.tier === 'block') };
    outText = (flags['facts-only'] && format === 'text' ? factsTable(ctx) : '') +
      render(format, view, { registry, color, maxPerRule: maxPer, show, quiet: Boolean(flags.quiet) });

    if (flags.save) {
      const projectRoot = ctx.designFile ? path.dirname(path.dirname(ctx.designFile)) : ctx.root;
      const dir = path.join(projectRoot, product.projectDir);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, '1A_last-check.json'), render('json', report));
    }
    const done = writeOut(flags.out, outText, result);
    done.code = report.pass ? 0 : 1;
    return done;
  } catch (e) {
    if (e instanceof UsageError) {
      errText = e.message + '\n' + usageText(product);
      return result(64);
    }
    errText = 'internal error: ' + (e && e.stack ? e.stack : String(e)) + '\n';
    return result(70);
  }
}

function oneLine(e) {
  const msg = String((e && e.message) || e || 'unknown problem').replace(/\s+/g, ' ').trim();
  return msg.replace(/\.$/, '') + '.';
}

// A design file that is found but will not load stops the run: the fact checks cannot be trusted without it.
function brokenDesign(err, format, result, setOut) {
  const reason = oneLine(err);
  const checker = loadProduct().checker.toUpperCase();
  if (format === 'json') {
    setOut(JSON.stringify({ tool: loadProduct().checker, pass: false, error: 'tool-design-broken', message: ascii('Design data is broken: ' + reason), file: err.file ? ascii(String(err.file)) : null }, null, 2) + '\n');
  } else {
    setOut(ascii('BLOCK  tool-design-broken  Design data is broken: ' + reason + ' Fix it, the fact checks cannot run.') + '\n' + checker + ': FAIL (design data broken)\n');
  }
  return result(3);
}

function describeForHook(f) {
  return f.evidence && !(f.message || '').includes(f.evidence) ? f.message + ': ' + f.evidence : f.message;
}

function writeOut(outFile, text, result) {
  if (outFile) {
    fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
    fs.writeFileSync(outFile, text);
    const r = result(0);
    r.out = '';
    return r;
  }
  const r = result(0);
  r.out = text;
  return r;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const r = await run(process.argv.slice(2), {});
  if (r.out) process.stdout.write(r.out);
  if (r.err) process.stderr.write(r.err);
  process.exitCode = r.code;
}
