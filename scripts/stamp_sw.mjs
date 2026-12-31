import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');

function safeGit(cmd, fallback = 'local') {
  try {
    return execSync(cmd, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf-8').trim() || fallback;
  } catch {
    return fallback;
  }
}

const distDir = path.join(root, 'dist');
const distSwPath = path.join(distDir, 'sw.js');
if (!fs.existsSync(distSwPath)) {
  console.warn('dist/sw.js not found — skipping cache stamp.');
  process.exit(0);
}

const shortSha = (process.env.GITHUB_SHA || safeGit('git rev-parse HEAD', 'local')).slice(0, 7);
const hash = crypto.createHash('sha256');
const indexHtmlPath = path.join(distDir, 'index.html');
if (fs.existsSync(indexHtmlPath)) hash.update(fs.readFileSync(indexHtmlPath));
const assetsDir = path.join(distDir, 'assets');
if (fs.existsSync(assetsDir)) {
  for (const name of fs.readdirSync(assetsDir).sort()) {
    hash.update(name);
  }
}
const contentHash = hash.digest('hex').slice(0, 8);
const cacheId = `tre-academy-${shortSha}-${contentHash}`;

const swSrc = fs.readFileSync(distSwPath, 'utf-8');
const stamped = swSrc.replace(/const CACHE = 'tre-academy-[^']*';/, `const CACHE = '${cacheId}';`);
fs.writeFileSync(distSwPath, stamped, 'utf-8');
console.log(`Stamped dist/sw.js with CACHE = '${cacheId}' (public/sw.js left untouched)`);
