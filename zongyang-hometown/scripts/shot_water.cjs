// Screenshot the water rendering after selecting a lake-adjacent township.
// Captures BEFORE-style problem area (白荡湖 / 长江) to visually confirm the fix:
// borderless blue water, single deduped label, no green/blue clash, no triangulation.
const puppeteer = require('puppeteer-core');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://localhost:4188/#/map';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--window-size=1400,1000'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 1000 });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = req.url();
    if (u.includes('/api/auth/me')) return req.respond({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ user: { id: 1, nickname: '测试', zongchuanId: 1, isVip: true, email: 't@t.com' } }) });
    if (u.includes('/api/')) return req.respond({ status: 200, contentType: 'application/json', body: '{}' });
    return req.continue();
  });

  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {});
  await sleep(2500);

  const town = process.argv[2] || '汤沟镇';
  const clickAt = async () => page.evaluate((name) => {
    const el = Array.from(document.querySelectorAll('.leaflet-tooltip.township-label')).find((x) => (x.textContent || '').trim() === name);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, town);
  let c = await clickAt();
  if (c) { await page.mouse.click(c.x, c.y); await sleep(2500); }
  // retry to make sure selection took
  c = await clickAt();
  if (c) { await page.mouse.click(c.x, c.y); await sleep(2500); }

  // Clip to the leaflet map container so water detail is legible.
  const box = await page.evaluate(() => {
    const el = document.querySelector('.leaflet-container');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: Math.max(0, r.left), y: Math.max(0, r.top), width: r.width, height: r.height };
  });
  await page.screenshot({ path: `scripts/shot_${town}.png`, clip: box || undefined });
  console.log(`saved scripts/shot_${town}.png clip=${JSON.stringify(box)}`);
  await browser.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
