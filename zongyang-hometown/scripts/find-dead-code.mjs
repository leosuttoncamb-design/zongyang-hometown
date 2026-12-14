/**
 * 死代码扫描：从 src/main.jsx 出发做可达性分析，列出到不了的模块。
 * 用法：node scripts/find-dead-code.mjs
 *
 * 判定「孤儿」= 顺着 import / 动态 import / export-from 都走不到的文件。
 * 注意它只看静态 import；如果哪天有靠字符串拼路径的动态加载，这里会误报，需人工确认。
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src');

const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.jsx?$/.test(e.name)) files.push(p);
  }
})(srcDir);

const norm = (p) => path.resolve(p).toLowerCase();
const text = new Map(files.map((f) => [norm(f), fs.readFileSync(f, 'utf8')]));

const edges = new Map();
for (const f of files) {
  const t = text.get(norm(f));
  const set = new Set();
  const re = /(?:import\s+[\s\S]*?\s+from\s*|import\s*\(\s*|export\s+(?:\*|\{[\s\S]*?\})\s+from\s*)['"]([^'"]+)['"]/g;
  let m;
  while ((m = re.exec(t))) {
    const spec = m[1];
    if (!spec.startsWith('.')) continue;
    const target = path.resolve(path.dirname(f), spec);
    const cands = [target, `${target}.js`, `${target}.jsx`, path.join(target, 'index.js'), path.join(target, 'index.jsx')];
    const hit = cands.find((c) => text.has(norm(c)));
    if (hit) set.add(norm(hit));
  }
  edges.set(norm(f), set);
}

const entry = norm(path.join(srcDir, 'main.jsx'));
const reach = new Set();
(function dfs(n) {
  if (reach.has(n)) return;
  reach.add(n);
  for (const d of edges.get(n) || []) dfs(d);
})(entry);

const orphans = files.filter((f) => !reach.has(norm(f)));
if (!orphans.length) {
  console.log('✓ 没有孤儿模块：src/ 里每个文件都能从 main.jsx 到达');
} else {
  console.log(`⚠ ${orphans.length} 个从 main.jsx 到不了的模块：`);
  for (const f of orphans) console.log('  ' + path.relative(root, f));
}
process.exit(orphans.length ? 1 : 0);
