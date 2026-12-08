// 3L_report.mjs
// Purpose: score the findings and print them as text, json, md, sarif or github output (ASCII only).
// Copyright 2026 Malik Baptiste. MIT License.

export const CATEGORIES = ['tells', 'copy', 'a11y', 'perf', 'css', 'reader', 'job'];
export const FORMATS = ['text', 'json', 'md', 'sarif', 'github'];

const PENALTY = { block: [15, 30], high: [4, 12], low: [1, 2] };
const SARIF_SCHEMA = 'https://json.schemastore.org/sarif-2.1.0.json';

// Non-ASCII characters print as <U+XXXX>, so dashes in evidence stay visible and output stays ASCII.
export function ascii(s) {
  return String(s ?? '').replace(/[^\x00-\x7f]/gu, (ch) => '<U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0') + '>');
}

function asciiJSON(value) {
  return JSON.stringify(value, null, 2).replace(/[\u007f-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
}

function bucket(f) {
  return f.tier === 'block' ? 'block' : f.priority === 'low' ? 'low' : 'high';
}

function penaltyOf(findings) {
  const groups = new Map();
  for (const f of findings) {
    if (f.silenced) continue;
    const b = bucket(f);
    const key = f.rule + '|' + b;
    groups.set(key, { b, n: (groups.get(key) ? groups.get(key).n : 0) + 1 });
  }
  let total = 0;
  for (const { b, n } of groups.values()) total += Math.min(PENALTY[b][0] * n, PENALTY[b][1]);
  return total;
}

function countsOf(findings) {
  const c = { block: 0, suggestion: 0, silenced: 0, high: 0, same: 0 };
  for (const f of findings) {
    if (f.silenced) c.silenced++;
    else if (f.tier === 'block') c.block++;
    else {
      c.suggestion++;
      if (f.priority !== 'low') c.high++;
      if (f.group === 'sameness') c.same++;
    }
  }
  return c;
}

// Score is information only. Silenced findings and tool notes cost nothing.
export function scoreFindings(findings) {
  const real = findings.filter((f) => f.category !== 'tool');
  const categories = {};
  for (const cat of CATEGORIES) {
    const own = real.filter((f) => f.category === cat);
    categories[cat] = { score: Math.max(0, 100 - penaltyOf(own)), counts: countsOf(own) };
  }
  return { score: Math.max(0, 100 - penaltyOf(real)), counts: countsOf(real), categories };
}

export function bandOf(score) {
  if (score >= 85) return 'strong';
  if (score >= 70) return 'good';
  if (score >= 50) return 'fair';
  return 'weak';
}

// The one summary line every output ends with. Also used for the broken design case.
export function summaryLine(report) {
  const c = report.counts;
  return report.tool.toUpperCase() + ': ' + (report.pass ? 'PASS' : 'FAIL') + ' (block ' + c.block + ', high ' + c.high + ', same ' + c.same +
    ', suggestion ' + c.suggestion + ', silenced ' + c.silenced + ') score ' + report.score + ' (' + bandOf(report.score) + ')';
}

const TIER_ORDER = (f) => (f.tier === 'block' ? 0 : f.priority === 'low' ? 2 : 1);

export function sortFindings(list) {
  return [...list].sort((a, b) =>
    String(a.file).localeCompare(String(b.file)) || TIER_ORDER(a) - TIER_ORDER(b) || (a.line || 0) - (b.line || 0) ||
    (a.col || 0) - (b.col || 0) || a.rule.localeCompare(b.rule));
}

// input: { product, root, designRel, baselineChecked, findings (final, relative file), toolNotes, files }
export function buildReport(input) {
  const findings = sortFindings(input.findings);
  const scored = scoreFindings(findings);
  return {
    tool: input.product.checker,
    version: input.product.version,
    root: input.root,
    design: input.designRel || null,
    baselineChecked: input.baselineChecked || null,
    pass: scored.counts.block === 0,
    score: scored.score,
    counts: scored.counts,
    categories: scored.categories,
    findings: findings.map((f) => ({
      rule: f.rule, tier: f.tier, priority: f.priority, category: f.category, group: f.group || null, file: f.file,
      line: f.line, col: f.col ?? null, message: f.message, evidence: f.evidence ?? null, fix: f.fix ?? null,
      silenced: Boolean(f.silenced),
    })),
    toolNotes: input.toolNotes || [],
    files: input.files || 0,
  };
}

function useColor(opts) {
  return Boolean(opts.color);
}

function paint(opts, code, s) {
  return useColor(opts) ? '\x1b[' + code + 'm' + s + '\x1b[0m' : s;
}

function describe(f) {
  let msg = f.message || '';
  if (f.evidence && !msg.includes(f.evidence)) msg += ': ' + f.evidence;
  return ascii(msg);
}

export function formatText(report, opts = {}) {
  const lines = [];
  const maxPer = opts.maxPerRule ?? 5;
  const show = opts.show || 'all';
  const quiet = Boolean(opts.quiet);
  if (!quiet) {
    lines.push(report.tool + ' ' + report.version + '  files ' + report.files + '  design ' + (report.design || 'none') +
      '  baseline ' + (report.baselineChecked || 'none'));
    lines.push('');
  }
  const perRule = new Map();
  const hidden = new Map();
  let lastFile = null;
  for (const f of report.findings) {
    if (f.silenced) continue;
    if (quiet && f.tier !== 'block') continue;
    if (show === 'block' && f.tier !== 'block') continue;
    const n = (perRule.get(f.rule) || 0) + 1;
    perRule.set(f.rule, n);
    if (n > maxPer) { hidden.set(f.rule, (hidden.get(f.rule) || 0) + 1); continue; }
    if (f.file !== lastFile) {
      lines.push(ascii(f.file));
      lastFile = f.file;
    }
    const where = (f.line ? f.line + ':' + (f.col ?? 1) : '-').padEnd(8);
    const label = (f.tier === 'block' ? 'BLOCK' : f.priority === 'low' ? 'SUGGESTION low' : 'SUGGESTION high').padEnd(16);
    const head = '  ' + where + paint(opts, f.tier === 'block' ? '31;1' : f.priority === 'low' ? '33' : '33;1', label) + f.rule.padEnd(27) + describe(f);
    lines.push(head);
    if (f.tier === 'block' && f.fix) lines.push(' '.repeat(26) + 'fix: ' + ascii(f.fix));
  }
  for (const [rule, n] of hidden) lines.push('  +' + n + ' more ' + rule + ' (raise --max-per-rule to see them)');
  if (lines.length && lines[lines.length - 1] !== '') lines.push('');
  if (!quiet && report.toolNotes.length) {
    for (const n of report.toolNotes) lines.push('note  ' + n.id + '  ' + ascii(n.message) + (n.file ? '  [' + ascii(n.file) + ']' : ''));
    lines.push('');
  }
  if (!quiet) {
    lines.push(CATEGORIES.map((c) => c + ' ' + report.categories[c].score).join('  '));
  }
  if (!report.pass) lines.push('Fix the ' + report.counts.block + ' BLOCK line' + (report.counts.block === 1 ? '' : 's') + ' above, then run again.');
  lines.push(paint(opts, report.pass ? '32;1' : '31;1', summaryLine(report)));
  return lines.join('\n') + '\n';
}

export function formatJSON(report) {
  const out = {
    tool: report.tool, version: report.version, root: report.root, design: report.design,
    baselineChecked: report.baselineChecked, pass: report.pass, score: report.score, counts: report.counts,
    categories: report.categories, findings: report.findings, toolNotes: report.toolNotes,
  };
  return asciiJSON(out) + '\n';
}

function sarifLevel(f) {
  return f.tier === 'block' ? 'error' : f.priority === 'low' ? 'note' : 'warning';
}

export function formatSarif(report, registry) {
  const rules = registry.rules.map((r) => ({
    id: r.id,
    name: r.id,
    shortDescription: { text: r.title },
    fullDescription: { text: r.why },
    help: { text: r.fix },
    defaultConfiguration: { level: r.tier === 'block' ? 'error' : r.priority === 'low' ? 'note' : 'warning' },
    properties: { category: r.category, tier: r.tier, priority: r.priority, scope: r.scope, reference: r.ref, tags: [r.category].concat(r.wcag ? ['wcag-' + r.wcag] : []) },
  }));
  const index = new Map(rules.map((r, i) => [r.id, i]));
  const results = report.findings.map((f) => {
    const res = {
      ruleId: f.rule,
      ruleIndex: index.has(f.rule) ? index.get(f.rule) : -1,
      level: sarifLevel(f),
      message: { text: describe(f) },
      locations: [{
        physicalLocation: {
          artifactLocation: { uri: f.file },
          region: { startLine: Math.max(1, f.line || 1), startColumn: Math.max(1, f.col || 1) },
        },
      }],
    };
    if (f.silenced) res.suppressions = [{ kind: 'inSource' }];
    return res;
  });
  const doc = {
    $schema: SARIF_SCHEMA,
    version: '2.1.0',
    runs: [{
      tool: { driver: { name: report.tool, version: report.version, rules } },
      results,
      invocations: [{ executionSuccessful: true, toolExecutionNotifications: report.toolNotes.map((n) => ({ level: 'note', message: { text: n.id + ': ' + n.message } })) }],
    }],
  };
  return asciiJSON(doc) + '\n';
}

function ghEscape(s, prop) {
  let out = String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  if (prop) out = out.replace(/:/g, '%3A').replace(/,/g, '%2C');
  return out;
}

export function formatGithub(report) {
  const out = [];
  for (const f of report.findings) {
    if (f.silenced) continue;
    const kind = f.tier === 'block' ? 'error' : f.priority === 'low' ? 'notice' : 'warning';
    const props = 'file=' + ghEscape(f.file, true) + ',line=' + Math.max(1, f.line || 1) + (f.col ? ',col=' + f.col : '') + ',title=' + ghEscape(f.rule, true);
    out.push('::' + kind + ' ' + props + '::' + ghEscape(describe(f)));
  }
  for (const n of report.toolNotes) out.push('::notice title=' + ghEscape(n.id, true) + '::' + ghEscape(ascii(n.message)));
  out.push('::' + (report.pass ? 'notice' : 'error') + ' title=' + ghEscape(report.tool, true) + '::' +
    summaryLine(report));
  return out.join('\n') + '\n';
}

export function formatMarkdown(report) {
  const c = report.counts;
  const out = [];
  out.push('# ' + report.tool + ' ' + report.version, '');
  out.push('**' + (report.pass ? 'PASS' : 'FAIL') + '**: block ' + c.block + ', high ' + c.high + ', same ' + c.same + ', suggestion ' + c.suggestion + ', silenced ' + c.silenced + ', score ' + report.score + ' (' + bandOf(report.score) + ')', '');
  out.push('| Category | Score | Blocks | Suggestions |', '|---|---|---|---|');
  for (const cat of CATEGORIES) {
    const k = report.categories[cat];
    out.push('| ' + cat + ' | ' + k.score + ' | ' + k.counts.block + ' | ' + k.counts.suggestion + ' |');
  }
  out.push('');
  const byFile = new Map();
  for (const f of report.findings) {
    if (f.silenced) continue;
    if (!byFile.has(f.file)) byFile.set(f.file, []);
    byFile.get(f.file).push(f);
  }
  for (const [file, list] of byFile) {
    out.push('## ' + ascii(file), '');
    for (const f of list) {
      out.push('- `' + (f.line ? f.line + ':' + (f.col ?? 1) : '-') + '` **' + (f.tier === 'block' ? 'BLOCK' : 'suggestion ' + (f.priority === 'low' ? 'low' : 'high')) + '** `' + f.rule + '`: ' + describe(f).replace(/\|/g, '/'));
      if (f.tier === 'block' && f.fix) out.push('  - fix: ' + ascii(f.fix));
    }
    out.push('');
  }
  if (report.toolNotes.length) {
    out.push('## Notes', '');
    for (const n of report.toolNotes) out.push('- `' + n.id + '`: ' + ascii(n.message));
    out.push('');
  }
  return out.join('\n');
}

// format: text | json | md | sarif | github. registry is needed for sarif rule metadata.
export function render(format, report, opts = {}) {
  switch (format) {
    case 'json': return formatJSON(report);
    case 'md': return formatMarkdown(report);
    case 'sarif': return formatSarif(report, opts.registry);
    case 'github': return formatGithub(report);
    default: return formatText(report, opts);
  }
}
