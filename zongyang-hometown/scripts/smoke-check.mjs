/**
 * 部署后自检。用法：
 *   node scripts/smoke-check.mjs                      # 查线上
 *   node scripts/smoke-check.mjs http://localhost:3199  # 查本地
 *
 * 为什么要有这个：2026-08-27 出过一次事故 —— nginx 配置里写了一个 server 级的
 * types{} 块，把整张 mime.types 冲掉了，于是 .js/.css/.html 全部退回
 * application/octet-stream。配上 nosniff，浏览器直接拒绝执行脚本，整站白屏。
 * 而当时我只检查了 HTTP 状态码，全是 200，看起来一切正常。
 *
 * 所以这里**必须查 Content-Type**，光看状态码是不够的。
 */

const BASE = (process.argv[2] || 'https://wenwu.online').replace(/\/$/, '');

let pass = 0;
let fail = 0;
const problems = [];

function ok(name, good, detail = '') {
  if (good) { pass += 1; console.log(`  ✓ ${name}`); }
  else { fail += 1; problems.push(`${name} — ${detail}`); console.log(`  ✗ ${name}  ${detail}`); }
}

async function head(pathname) {
  // 用 HEAD：只要响应头，不把 APK、大分包整个下下来（否则一轮自检要跑好几分钟）
  const res = await fetch(`${BASE}${pathname}`, { method: 'HEAD', redirect: 'manual' });
  return {
    status: res.status,
    type: (res.headers.get('content-type') || '').toLowerCase(),
    headers: res.headers,
  };
}

const page = async (p) => (await fetch(`${BASE}${p}`)).text();

console.log(`检查 ${BASE}\n`);

/* ---------- 1. Content-Type（这次事故的重灾区）---------- */
console.log('── Content-Type ──');
{
  const html = await page('/');
  const js = (html.match(/\/assets\/index-[A-Za-z0-9_-]+\.js/) || [])[0];
  const css = (html.match(/\/assets\/index-[A-Za-z0-9_-]+\.css/) || [])[0];

  ok('首页 index.html 引用得到 JS 和 CSS', Boolean(js && css), `js=${js} css=${css}`);

  const checks = [
    ['/', 'text/html'],
    [js, 'javascript'],
    [css, 'text/css'],
    ['/sw.js', 'javascript'],
    ['/manifest.webmanifest', 'manifest+json'],
    ['/sitemap.xml', 'xml'],
    ['/robots.txt', 'text/plain'],
  ];
  for (const [p, expect] of checks) {
    if (!p) continue;
    const r = await head(p);
    ok(`${p} → ${expect}`, r.type.includes(expect), `实际 ${r.type || '(无)'}`);
  }
}

/* ---------- 2. 页面路由 ---------- */
console.log('\n── 页面可达性 ──');
{
  for (const p of ['/', '/scenery', '/culture', '/dialect/sound', '/privacy', '/chat']) {
    const r = await head(p);
    ok(`${p} 返回 200`, r.status === 200, `${r.status}`);
  }
  const nf = await head('/definitely-not-a-page-xyz');
  ok('不存在的路径返回 404（不是软 404）', nf.status === 404, `${nf.status}`);
}

/* ---------- 3. 安全响应头 ---------- */
console.log('\n── 安全响应头 ──');
{
  const r = await head('/');
  const want = {
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'SAMEORIGIN',
    'referrer-policy': null,
    'content-security-policy': null,
    'strict-transport-security': null,
  };
  for (const [h, expect] of Object.entries(want)) {
    const v = r.headers.get(h);
    ok(`${h}`, expect ? v === expect : Boolean(v), `实际 ${v || '(缺失)'}`);
  }
}

/* ---------- 4. 接口 ---------- */
console.log('\n── 接口 ──');
{
  const health = await fetch(`${BASE}/api/health`);
  ok('/api/health 正常', health.ok, `${health.status}`);

  const me = await fetch(`${BASE}/api/auth/me`);
  const meBody = await me.json().catch(() => ({}));
  ok('未登录 /api/auth/me 返回 200 + user:null', me.status === 200 && meBody.user === null, `${me.status}`);

  if (process.env.TEST_ADMIN_EMAIL && process.env.TEST_OLD_PASSWORD) {
    const admin = await fetch(`${BASE}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: process.env.TEST_ADMIN_EMAIL, password: process.env.TEST_OLD_PASSWORD }),
    });
    ok('源码里的老默认口令已失效', admin.status !== 200, `${admin.status} —— 200 说明后台仍可被任何人登入！`);
  }

  const evil = await fetch(`${BASE}/api/health`, { headers: { Origin: 'https://evil.example.com' } });
  ok('陌生 Origin 拿不到 CORS 头', !evil.headers.get('access-control-allow-origin'), String(evil.headers.get('access-control-allow-origin')));
}

/* ---------- 5. SEO 产物 ---------- */
console.log('\n── SEO ──');
{
  const robots = await page('/robots.txt');
  ok('robots.txt 指向 sitemap', robots.includes('Sitemap:'), '');
  ok('robots.txt 挡住后台与接口', robots.includes('Disallow: /admin') && robots.includes('Disallow: /api/'), '');

  const sitemap = await page('/sitemap.xml');
  const n = (sitemap.match(/<loc>/g) || []).length;
  ok(`sitemap 有 ${n} 个页面`, n >= 10, `${n}`);
  ok('sitemap 不含需登录的页面', !/\/(chat|shiqu|personality|admin)</.test(sitemap), '');
}

/* ---------- 6. 下载 ---------- */
console.log('\n── 客户端下载 ──');
{
  const latest = await fetch(`${BASE}/downloads/latest.json`);
  const j = await latest.json().catch(() => ({}));
  ok('latest.json 可读', latest.ok && Boolean(j.android?.url), `${latest.status}`);
  if (j.android?.url) {
    const apk = await head(j.android.url);
    ok(`APK 可下载（${j.android.version}）`, apk.status === 200, `${apk.status}`);
    ok('APK 的 Content-Type 正确', apk.type.includes('android.package-archive'), apk.type);
  }
  const retired = await head('/downloads/zongyang.apk');
  ok('废弃的 TWA 老包已下架', retired.status === 404, `${retired.status}`);
}

console.log(`\n${'─'.repeat(52)}`);
console.log(`通过 ${pass}，失败 ${fail}`);
if (problems.length) {
  console.log('\n需要处理：');
  for (const p of problems) console.log(`  · ${p}`);
}
process.exit(fail ? 1 : 0);
