// Capture a map-cropped screenshot proving the 长江 label sits on the blue river
// in 汤沟镇 (the view the user reported). Fresh browser => correct selection.
const puppeteer = require('puppeteer-core');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://localhost:4188/#/map';
const OUT = 'D:/10993/zongyang-all/zongyang-hometown/scripts/_shots';
const TOWN = process.argv[2] || '汤沟镇';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--window-size=1400,1000'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 1000 });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = req.url();
    if (u.includes('/api/auth/me')) return req.respond({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ user: { id: 1, nickname: '测试', zongchuanId: 1, isVip: true, email: 't@t.com' } }) });
    if (u.includes('/api/')) return req.respond({ status: 200, contentType: 'application/json', body: '{}' });
    if (u.includes('autonavi') || u.includes('amap')) return req.abort();
    return req.continue();
  });
  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {});
  await sleep(2600);
  const c = await page.evaluate((nm) => {
    const el = Array.from(document.querySelectorAll('.leaflet-tooltip.township-label')).find((x) => (x.textContent || '').trim() === nm);
    if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, TOWN);
  if (c) { await page.mouse.click(c.x, c.y); await sleep(2800); }
  const box = await page.evaluate(() => { const m = document.querySelector('.leaflet-container'); if (!m) return null; const r = m.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
  const path = `${OUT}/proof_${TOWN}.png`;
  await page.screenshot({ path, clip: box || undefined });
  console.log('saved', path);
  await browser.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
