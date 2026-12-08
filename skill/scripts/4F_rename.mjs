// 4F_rename.mjs
// Purpose: rebrand the skill: rewrites the product name, verb, checker name and file names across the folder.
// Copyright 2026 Malik Baptiste. MIT License.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TEXT_EXT = new Set(['.md', '.json', '.txt', '.css', '.html', '.htm', '.mjs', '.js']);
const SKIP_DIRS = new Set(['node_modules', '.git']);
const KEEP_FILES = new Set(['0B_CHANGELOG.md']);

function usage(msg) {
  if (msg) console.error('error: ' + msg);
  console.error('usage: node 4F_rename.mjs --name "<New Name>" [--verb <word>] [--skill <slug>] [--checker <word>] [--root <dir>] [--dry-run]');
  process.exit(64);
}

function parseArgs(argv) {
  const out = { dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') out.dryRun = true;
    else if (['--name', '--verb', '--skill', '--checker', '--root'].includes(a)) {
      if (i + 1 >= argv.length) usage(a + ' needs a value');
      out[a.slice(2)] = argv[++i];
    } else usage('unknown option ' + a);
  }
  if (!out.name) usage('--name is required');
  return out;
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue;
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) walk(abs, out);
    else out.push(abs);
  }
  return out;
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isUpper = (s) => s === s.toUpperCase() && s !== s.toLowerCase();
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Builds ordered replacement steps. Longest and most specific names first.
export function buildSteps(old, next) {
  const steps = [];
  // The display name matches exactly as written. Everything else ignores case and keeps the case style.
  if (old.name && next.name) steps.push([new RegExp(esc(old.name), 'g'), () => next.name]);
  const add = (from, to, bounded) => {
    if (!from || !to) return;
    const body = esc(from);
    const re = new RegExp(bounded ? '(?<![A-Za-z0-9])' + body + '(?![A-Za-z0-9])' : body, 'gi');
    steps.push([re, (m) => (isUpper(m) ? to.toUpperCase() : m === cap(m.toLowerCase()) ? cap(to) : to)]);
  };
  add(old.silenceTag, next.silenceTag, false);
  add(old.checker, next.checker, false);
  add(old.skill, next.skill, false);
  add(old.verb, next.verb, true);
  return steps;
}

export function rewrite(text, steps) {
  let out = text;
  for (const [re, fn] of steps) out = out.replace(re, fn);
  return out;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const root = path.resolve(args.root || path.join(HERE, '..'));
  const productFile = path.join(root, '0D_product.json');
  if (!fs.existsSync(productFile)) usage('no product file in ' + root);
  const old = JSON.parse(fs.readFileSync(productFile, 'utf8'));
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const next = {
    name: args.name,
    skill: args.skill || slug(args.name),
    verb: args.verb || slug(args.name).slice(0, 5),
    checker: args.checker || (args.verb || slug(args.name).slice(0, 5)) + 'check',
  };
  next.silenceTag = (args.verb || next.verb) + '-off';
  for (const k of ['skill', 'verb', 'checker']) if (!/^[a-z0-9]+$/.test(next[k])) usage(k + ' must be lowercase letters and digits');
  const steps = buildSteps(old, next);
  let changed = 0;
  const renames = [];
  for (const abs of walk(root)) {
    const rel = path.relative(root, abs);
    const base = path.basename(abs);
    if (!KEEP_FILES.has(base) && TEXT_EXT.has(path.extname(base).toLowerCase())) {
      const before = fs.readFileSync(abs, 'utf8');
      const after = rewrite(before, steps);
      if (after !== before) {
        changed++;
        console.log((args.dryRun ? 'would rewrite ' : 'rewrote ') + rel.split(path.sep).join('/'));
        if (!args.dryRun) fs.writeFileSync(abs, after);
      }
    }
    const renamed = rewrite(base, steps);
    if (renamed !== base) renames.push([abs, path.join(path.dirname(abs), renamed)]);
  }
  // Folders named after the checker, then files. Deepest paths first.
  const dirs = walk(root).map((f) => path.dirname(f)).filter((d, i, a) => a.indexOf(d) === i);
  for (const d of dirs) {
    const b = path.basename(d);
    const r = rewrite(b, steps);
    if (r !== b && d !== root) renames.push([d, path.join(path.dirname(d), r)]);
  }
  renames.sort((a, b) => b[0].split(path.sep).length - a[0].split(path.sep).length);
  for (const [from, to] of renames) {
    console.log((args.dryRun ? 'would rename ' : 'renamed ') + path.relative(root, from).split(path.sep).join('/') + ' -> ' + path.basename(to));
    if (!args.dryRun && fs.existsSync(from)) fs.renameSync(from, to);
  }
  console.log((args.dryRun ? 'dry run: ' : 'done: ') + changed + ' files changed, ' + renames.length + ' renames. History in 0B_CHANGELOG.md keeps the old names.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
