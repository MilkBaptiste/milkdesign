// 5J_rename.test.mjs
// Purpose: checks the rename tool on a temporary copy of the skill folder.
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
const TOOL = path.join(ROOT, 'scripts', '4F_rename.mjs');
const product = JSON.parse(fs.readFileSync(path.join(ROOT, '0D_product.json'), 'utf8'));
const TEXT = /\.(md|json|txt|css|html|htm|mjs|js)$/i;

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) walk(abs, out);
    else out.push(abs);
  }
  return out;
}

function copyTree(tmp) {
  const dest = path.join(tmp, 'copy');
  fs.cpSync(ROOT, dest, { recursive: true, filter: (src) => !/[\\/](\.git|node_modules)([\\/]|$)/.test(src) });
  return dest;
}

function oldNamePattern() {
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = [product.name, product.skill, product.checker, product.silenceTag].map(esc);
  return new RegExp(parts.join('|') + '|(?<![A-Za-z0-9])' + esc(product.verb) + '(?![A-Za-z0-9])', 'i');
}

function run(args) {
  return spawnSync(process.execPath, [TOOL, ...args], { encoding: 'utf8' });
}

test('rename: usage errors exit 64', () => {
  assert.equal(run([]).status, 64);
  assert.equal(run(['--name']).status, 64);
  assert.equal(run(['--bogus']).status, 64);
  assert.equal(run(['--name', 'Zephyr Studio', '--verb', 'Bad Verb']).status, 64);
});

test('rename: dry run changes nothing', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mdrename-'));
  try {
    const dest = copyTree(tmp);
    const before = walk(dest).map((f) => path.relative(dest, f)).sort();
    const r = run(['--root', dest, '--dry-run', '--name', 'Zephyr Studio', '--verb', 'zeph']);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /dry run/);
    assert.deepEqual(walk(dest).map((f) => path.relative(dest, f)).sort(), before);
    assert.equal(fs.readFileSync(path.join(dest, '0D_product.json'), 'utf8'), fs.readFileSync(path.join(ROOT, '0D_product.json'), 'utf8'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('rename: a temp copy has zero old-name hits outside the changelog', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mdrename-'));
  try {
    const dest = copyTree(tmp);
    const r = run(['--root', dest, '--name', 'Zephyr Studio', '--verb', 'zeph', '--skill', 'zephyrstudio', '--checker', 'zephcheck']);
    assert.equal(r.status, 0, r.stderr);
    const pattern = oldNamePattern();
    const hits = [];
    for (const abs of walk(dest)) {
      const rel = path.relative(dest, abs);
      if (pattern.test(rel.split(path.sep).join('/'))) hits.push('name: ' + rel);
      if (path.basename(abs) === '0B_CHANGELOG.md' || !TEXT.test(abs)) continue;
      const lines = fs.readFileSync(abs, 'utf8').split('\n');
      lines.forEach((l, i) => { if (pattern.test(l)) hits.push(rel + ':' + (i + 1)); });
    }
    assert.deepEqual(hits.slice(0, 20), [], 'old names remain');
    const next = JSON.parse(fs.readFileSync(path.join(dest, '0D_product.json'), 'utf8'));
    assert.equal(next.name, 'Zephyr Studio');
    assert.equal(next.skill, 'zephyrstudio');
    assert.equal(next.verb, 'zeph');
    assert.equal(next.checker, 'zephcheck');
    assert.equal(next.silenceTag, 'zeph-off');
    assert.equal(next.designData, '0B_zephyrstudio.json');
    assert.equal(next.designHuman, '0A_ZEPHYRSTUDIO.md');
    assert.ok(fs.existsSync(path.join(dest, 'scripts', 'zephcheck')), 'checker folder renamed');
    assert.ok(fs.existsSync(path.join(dest, 'templates', '2A_zephyrstudio.template.json')), 'template renamed');
    assert.ok(fs.readFileSync(path.join(dest, '0B_CHANGELOG.md'), 'utf8').includes(product.name), 'changelog keeps old names');
    assert.ok(fs.readFileSync(path.join(dest, 'SKILL.md'), 'utf8').includes('name: zephyrstudio'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('rename: case styles are kept', async () => {
  const mod = await import(pathToFileURL(TOOL).href);
  const steps = mod.buildSteps(product, { name: 'Zephyr Studio', skill: 'zephyrstudio', verb: 'zeph', checker: 'zephcheck', silenceTag: 'zeph-off' });
  const sample = [product.name, product.skill, product.skill.toUpperCase(), product.checker.toUpperCase(), product.verb + ' start', product.silenceTag].join(' | ');
  assert.equal(mod.rewrite(sample, steps), 'Zephyr Studio | zephyrstudio | ZEPHYRSTUDIO | ZEPHCHECK | zeph start | zeph-off');
});
