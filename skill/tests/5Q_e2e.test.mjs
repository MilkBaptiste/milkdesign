// 5Q_e2e.test.mjs
// Purpose: integration run of the checker on a clean fixture site (must pass) and a tell-filled fixture site (must fail on every block).
// Copyright 2026 Malik Baptiste. MIT License.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const CHECK = path.join(ROOT, 'scripts', 'milkcheck');
const FIX = path.join(HERE, 'fixtures');
const ctxMod = await import(pathToFileURL(path.join(CHECK, '3E_context.mjs')).href);
const product = ctxMod.loadProduct();
const CLI = path.join(CHECK, '3A_' + product.checker + '.mjs');
const registry = ctxMod.loadRegistry();

// Suggestions the clean site is allowed to carry. The aim is none.
const EXPECTED_CLEAN_SUGGESTIONS = [];

function run(site, extra = []) {
  const r = spawnSync(process.execPath, [CLI, path.join(FIX, site), '--owner-file', 'none', '--no-color', '--max-per-rule', '500', ...extra], { encoding: 'utf8' });
  return { status: r.status, out: r.stdout || '', err: r.stderr || '' };
}

function runJson(site) {
  const r = run(site, ['--format', 'json']);
  return { status: r.status, json: JSON.parse(r.out) };
}

test('clean site: exit 0, zero blocks, only expected suggestions', () => {
  const { status, json } = runJson('5R_clean-site');
  assert.equal(status, 0);
  assert.equal(json.pass, true);
  assert.equal(json.counts.block, 0);
  const suggested = [...new Set(json.findings.filter((f) => f.tier === 'suggestion').map((f) => f.rule))].sort();
  assert.deepEqual(suggested, [...EXPECTED_CLEAN_SUGGESTIONS].sort());
  assert.deepEqual(json.toolNotes, []);
});

test('clean site: text output ends with the pass line', () => {
  const { status, out } = run('5R_clean-site');
  assert.equal(status, 0);
  const last = out.trim().split('\n').pop();
  assert.ok(last.startsWith(product.checker.toUpperCase() + ': PASS'), last);
});

test('clean site: reader view shows every fact ticked on the home page', () => {
  const { status, out } = run('5R_clean-site', ['--reader-view']);
  assert.equal(status, 0);
  assert.ok(/\[x\] name:/.test(out));
  assert.ok(/\[x\] phone:/.test(out));
  assert.ok(/\[x\] hours:/.test(out));
  assert.equal((out.match(/\[ \]/g) || []).length, 0, 'a fact is unticked in the reader view');
});

test('tell site: exit 1 and all 18 block ids fire', () => {
  const { status, json } = runJson('5S_tell-site');
  assert.equal(status, 1);
  assert.equal(json.pass, false);
  const blockIds = registry.rules.filter((r) => r.tier === 'block').map((r) => r.id);
  assert.equal(blockIds.length, 18);
  const fired = new Set(json.findings.filter((f) => f.tier === 'block').map((f) => f.rule));
  const missing = blockIds.filter((id) => !fired.has(id));
  assert.deepEqual(missing, []);
});

test('tell site: 25 or more distinct ids across all 7 categories', () => {
  const { json } = runJson('5S_tell-site');
  const ids = new Set(json.findings.map((f) => f.rule));
  assert.ok(ids.size >= 25, 'only ' + ids.size + ' distinct ids');
  const cats = new Set(json.findings.map((f) => f.category));
  for (const c of ['tells', 'copy', 'a11y', 'perf', 'css', 'reader', 'job']) assert.ok(cats.has(c), 'no finding in category ' + c);
});

test('tell site: every finding id is a registered rule', () => {
  const { json } = runJson('5S_tell-site');
  const known = new Set(registry.rules.map((r) => r.id));
  for (const f of json.findings) assert.ok(known.has(f.rule), f.rule);
});

test('base stylesheet on a minimal page gives only the starter marker finding', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdq-'));
  try {
    fs.copyFileSync(path.join(ROOT, 'templates', '2E_base.css'), path.join(dir, 'base.css'));
    fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Minimal page</title>\n<meta name="description" content="A minimal page used to test the base stylesheet.">\n<link rel="stylesheet" href="base.css">\n</head>\n<body>\n<a class="skip-link" href="#main">Skip to content</a>\n<header><a href="/">Home</a></header>\n<main id="main"><h1>Minimal page</h1><p>Plain text.</p><button type="button">Press</button></main>\n<footer><p>Footer</p></footer>\n</body>\n</html>\n');
    const r = spawnSync(process.execPath, [CLI, dir, '--no-design', '--owner-file', 'none', '--skip', 'reader,job', '--format', 'json'], { encoding: 'utf8' });
    assert.equal(r.status, 0);
    const json = JSON.parse(r.stdout);
    const ids = [...new Set(json.findings.filter((f) => !f.silenced).map((f) => f.rule))];
    assert.deepEqual(ids.filter((id) => id !== 'tell-base-unchanged'), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('design template loads through the loader', () => {
  const d = ctxMod.loadDesign(path.join(ROOT, 'templates', '2A_milkdesign.template.json'), { allowMarkers: true });
  assert.equal(d.milkdesign, 1);
  assert.ok(Array.isArray(d.facts) && d.facts.length > 0);
  assert.equal(d.lane, 'fast');
});
