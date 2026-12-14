/**
 * 从 src/routes.js 这一份路由表生成三个文件，构建时自动跑（见 package.json 的 prebuild）：
 *
 *   public/sitemap.xml     —— 交给搜索引擎的页面清单，vite 会原样拷进 dist/
 *   public/robots.txt      —— 指向 sitemap，并挡掉需要登录的页面
 *   data/site-routes.json  —— 给 server.js 用：判断一个路径是不是真存在，
 *                             不存在就回 404 而不是照发 index.html
 *
 * 之所以要 data/site-routes.json 这一份，是因为部署包只带 dist、data、server.js、
 * package.json，服务端拿不到 src/。生成出来就不用两处手工同步。
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { ROUTES, PUBLIC_ROUTES } from '../src/routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(__dirname, '..');
const SITE = 'https://wenwu.online';

const today = new Date().toISOString().slice(0, 10);

/* ---------------- sitemap.xml ---------------- */
const urls = PUBLIC_ROUTES.map((route) => {
  const loc = `${SITE}${route.path === '/' ? '/' : route.path}`;
  return [
    '  <url>',
    `    <loc>${loc}</loc>`,
    `    <lastmod>${today}</lastmod>`,
    `    <changefreq>${route.changefreq || 'monthly'}</changefreq>`,
    `    <priority>${route.priority || '0.5'}</priority>`,
    '  </url>',
  ].join('\n');
}).join('\n');

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

/* ---------------- robots.txt ---------------- */
const disallow = ROUTES
  .filter((route) => route.requiresAuth)
  .map((route) => `Disallow: ${route.path}`)
  .join('\n');

const robots = `# 遇见枞阳 wenwu.online
# 这份文件由 scripts/generate-seo.js 生成，请改 src/routes.js 而不是直接改这里。

User-agent: *
Allow: /
${disallow}
Disallow: /api/

Sitemap: ${SITE}/sitemap.xml
`;

/* ---------------- data/site-routes.json ---------------- */
const siteRoutes = {
  generatedAt: new Date().toISOString(),
  note: '由 scripts/generate-seo.js 生成，勿手改。server.js 用它判断路径是否存在。',
  paths: ROUTES.map((route) => route.path).sort(),
};

const outputs = [
  [path.join(projectRoot, 'public', 'sitemap.xml'), sitemap],
  [path.join(projectRoot, 'public', 'robots.txt'), robots],
  [path.join(projectRoot, 'data', 'site-routes.json'), `${JSON.stringify(siteRoutes, null, 2)}\n`],
];

for (const [file, content] of outputs) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
  console.log(`generated ${path.relative(projectRoot, file)}`);
}

console.log(`  ${PUBLIC_ROUTES.length} 个公开页进 sitemap，${ROUTES.length - PUBLIC_ROUTES.length} 个登录页被 Disallow`);
