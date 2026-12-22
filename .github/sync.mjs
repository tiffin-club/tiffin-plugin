// Writes this repository from what tiffin has released: one answer that holds every file of it (tree.json), so the plugin
// is never ahead of the server it talks to, and never half of two releases. .github is this repository's own and is
// never written. Run by .github/workflows/sync.yml; by hand: node .github/sync.mjs [url]
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const from = process.argv[2] ?? 'https://hermes.tiffin.club/claude/tree.json';
const OURS = /^(?:README\.md|install\.sh|\.claude-plugin\/marketplace\.json|plugins\/tiffin(?:-hermes)?\/[\w./-]+)$/;
const NEEDED = ['README.md', 'install.sh', '.claude-plugin/marketplace.json', 'plugins/tiffin/.claude-plugin/plugin.json', 'plugins/tiffin/.mcp.json'];

const answer = await fetch(from, { redirect: 'error', signal: AbortSignal.timeout(30_000) });
if (!answer.ok) throw new Error(`${from} answered ${answer.status}: nothing was changed`);
const { version, files = {} } = await answer.json();
const paths = Object.keys(files);
const wrong = paths.filter((p) => !OURS.test(p) || p.split('/').includes('..') || typeof files[p] !== 'string');
if (wrong.length) throw new Error(`not a file of this repository: ${wrong.join(', ')}: nothing was changed`);
const missing = NEEDED.filter((p) => !files[p]);
if (missing.length) throw new Error(`the answer lacks ${missing.join(', ')}: nothing was changed`);
for (const p of paths) if (p.endsWith('.json')) JSON.parse(files[p]);

// A file the release no longer has goes, so what is here is what was released.
const walk = (d) => { try { return readdirSync(d).flatMap((n) => (statSync(`${d}/${n}`).isDirectory() ? walk(`${d}/${n}`) : [`${d}/${n}`])); } catch { return []; } };
for (const p of walk('plugins')) if (!(p in files)) rmSync(p);
for (const p of paths) { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, files[p], { mode: p.endsWith('.sh') ? 0o755 : 0o644 }); }
console.log(version);
