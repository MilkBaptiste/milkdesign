// 5A_helpers.mjs
// Purpose: shared test helpers: build an in-memory rule context, run one rule, assert findings.
// Copyright 2026 Malik Baptiste. MIT License.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const CHECK_DIR = path.join(HERE, '..', 'scripts', 'milkcheck');

const context = await import(pathToFileURL(path.join(CHECK_DIR, '3E_context.mjs')).href);

// Rule modules load once, by registry module code (for example "3F"). Missing modules are skipped.
const registry = context.loadRegistry();
const moduleCodes = [...new Set(registry.rules.map((r) => r.module))];
const modules = {};
for (const code of moduleCodes) {
  const file = fs.readdirSync(CHECK_DIR).find((f) => f.startsWith(code + '_rules'));
  if (!file) continue;
  const mod = await import(pathToFileURL(path.join(CHECK_DIR, file)).href);
  modules[code] = mod.rules || [];
}

function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
  return file;
}

// makeCtx({ files: { relPath: text }, design, owner, words, baseline })
// Writes the files to a fresh temp folder, then builds the context through 3E buildContext.
// design and owner are objects (or omitted). words and baseline are merged over the loaded
// data after the build, because 3E has no option to point at a words file.
// Returns the ctx with ctx.tmpDir set. Call cleanCtx(ctx) when done (optional).
export function makeCtx({ files = {}, design = null, owner = null, words = null, baseline = null } = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdtest-'));
  const siteDir = path.join(tmpDir, 'site');
  fs.mkdirSync(siteDir, { recursive: true });
  for (const [rel, text] of Object.entries(files)) {
    const abs = path.join(siteDir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, typeof text === 'string' ? text : Buffer.from(text));
  }
  const options = { ownerFile: 'none' };
  if (design) options.design = writeJSON(path.join(tmpDir, 'design.json'), design);
  else options.noDesign = true;
  if (owner) options.ownerFile = writeJSON(path.join(tmpDir, 'owner.json'), owner);
  if (baseline) options.baselineFile = writeJSON(path.join(tmpDir, 'baseline.json'), baseline);
  const ctx = context.buildContext({ paths: [siteDir], options });
  if (words) ctx.words = { ...ctx.words, ...words };
  ctx.tmpDir = tmpDir;
  return ctx;
}

export function cleanCtx(ctx) {
  if (ctx && ctx.tmpDir) fs.rmSync(ctx.tmpDir, { recursive: true, force: true });
}

// runRule(id, ctx): runs one rule and returns its findings (silences are not applied).
export function runRule(id, ctx) {
  const meta = ctx.registry.rules.find((r) => r.id === id);
  assert.ok(meta, 'unknown rule id: ' + id);
  const impl = (modules[meta.module] || []).find((r) => r.id === id);
  assert.ok(impl, 'rule not implemented yet: ' + id);
  let out = [];
  if (meta.scope === 'site') {
    out = impl.check(ctx) || [];
  } else {
    for (const item of [...ctx.docs, ...ctx.sheets]) out = out.concat(impl.check(ctx, item) || []);
  }
  return out.map((f) => ({ rule: id, ...f }));
}

// expectFinding(findings, id, line): passes when a finding for id exists (on that line, when line is given).
export function expectFinding(findings, id, line) {
  const hits = findings.filter((f) => f.rule === id);
  assert.ok(hits.length > 0, 'expected a finding for ' + id + ', got ' + JSON.stringify(findings.map((f) => f.rule + ':' + f.line)));
  if (line !== undefined) {
    assert.ok(hits.some((f) => f.line === line), 'expected ' + id + ' on line ' + line + ', got lines ' + hits.map((f) => f.line).join(','));
  }
  return hits;
}

// expectNone(findings, id): passes when no finding for id exists.
export function expectNone(findings, id) {
  const hits = findings.filter((f) => f.rule === id);
  assert.equal(hits.length, 0, 'expected no ' + id + ', got lines ' + hits.map((f) => f.line).join(','));
}
