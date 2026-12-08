// Privacy and secret scan for this repo. Plain Node, no packages, no network.
// Usage: node scripts/3C_scrub.mjs [--root <dir>]     Exit 0 clean, 1 findings.
// Run before every commit. Findings print as file:line and the rule, never the matched secret text.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const argRoot = process.argv.indexOf('--root');
const root = argRoot > 0 ? process.argv[argRoot + 1] : join(here, '..');
const SKIP_DIRS = new Set(['.git', 'node_modules']);
const SKIP_FILES = new Set(['3C_scrub.mjs']); // this file names the patterns it looks for
const BAD_NAMES = /(^|[\\/])(\.env[^\\/]*|.*\.pem|.*\.key|id_rsa.*|credentials\.json|.*\.sqlite3?|.*\.db)$/i;
const OK_EMAIL_DOMAIN = /@(example\.(com|ca|org)|x\.ca|b\.ca|users\.noreply\.github\.com|anthropic\.com)$/i;

const RULES = [
  ['secret-github-token', /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}/],
  ['secret-api-key', /\bsk-[A-Za-z0-9_-]{20,}|\bAKIA[0-9A-Z]{16}\b|\bAIza[0-9A-Za-z_-]{30,}|\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ['secret-telegram-bot', /\b\d{8,10}:[A-Za-z0-9_-]{35}\b/],
  ['secret-private-key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['secret-assignment', /\b(api[_-]?key|secret|password|passwd|auth[_-]?token)\b\s*[:=]\s*['"][^'"\s]{12,}['"]/i],
  ['secret-bearer', /\bBearer\s+[A-Za-z0-9._-]{24,}/],
  ['private-path', /[A-Za-z]:[\\/]+Users[\\/]+(?!<you>|you\b|name\b|USERNAME|user\b)[A-Za-z0-9._-]+/],
  ['private-username', /\bmbapt\b|schmeatmilk|\/home\/[a-z]+\//i],
  ['private-system-name', /\b(hermes|klaus|tower bot|agent[_ ]company|tailscale|ts\.net|mempalace|opencode)\b/i],
  ['private-client-name', /\b(mitch|nathan|donalea|task ?towing|night ?shift)\b/i],
];
const PHONE = /(?<![\d.])(?:\+?1[ .-])?\(?([2-9]\d{2})\)?[ .-]([2-9]\d{2})[ .-](\d{4})(?![\d])/g;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

const findings = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) { walk(p); continue; }
    const rel = relative(root, p).split(sep).join('/');
    if (SKIP_FILES.has(name)) continue;
    if (BAD_NAMES.test(rel)) { findings.push([rel, 0, 'forbidden-file-type']); continue; }
    if (st.size > 2_000_000) { findings.push([rel, 0, 'file-too-large-check-by-hand']); continue; }
    let text;
    try { text = readFileSync(p, 'utf8'); } catch { continue; }
    if (text.includes('\u0000')) continue; // binary
    text.split(/\r?\n/).forEach((line, i) => {
      for (const [id, re] of RULES) if (re.test(line)) findings.push([rel, i + 1, id]);
      for (const m of line.matchAll(EMAIL)) if (!OK_EMAIL_DOMAIN.test(m[0])) findings.push([rel, i + 1, 'real-looking-email']);
      for (const m of line.matchAll(PHONE)) if (m[2] !== '555') findings.push([rel, i + 1, 'real-looking-phone']);
    });
  }
}
walk(root);
if (findings.length) {
  for (const [f, l, id] of findings) console.log(`${f}:${l}  ${id}`);
  console.log(`SCRUB: FAIL (${findings.length} findings)`);
  process.exit(1);
}
console.log('SCRUB: PASS (0 findings)');
