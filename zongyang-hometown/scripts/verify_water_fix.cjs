// Headless check: select each township, assert water bodies (白荡湖/长江/菜籽湖/赛湖)
// render as borderless blue water with a single deduped label (not repeated green admin blocks).
const puppeteer = require('puppeteer-core');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://localhost:4188/#/map';
const WATER_NAMES = ['白荡湖', '长江', '菜籽湖', '神灵赛湖', '羹脍赛湖'];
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
    if (u.includes('autonavi') || u.includes('amap')) return req.abort();
    return req.continue();
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push('[PAGEERROR] ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errors.push('[console] ' + m.text()); });

  const snapWater = () => page.evaluate((WN) => {
    const tips = Array.from(document.querySelectorAll('.leaflet-tooltip'));
    const counts = {};
    WN.forEach((n) => counts[n] = tips.filter((t) => (t.textContent || '').trim() === n).length);
    const paths = Array.from(document.querySelectorAll('path'));
    const waterFill = paths.filter((p) => (p.getAttribute('fill') || '').toUpperCase() === '#5BA4D0' && parseFloat(p.getAttribute('stroke-width') || '1') === 0).length;
    return { counts, waterFill, totalTips: tips.length };
  }, WATER_NAMES);

  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 }).catch((e) => errors.push('[GOTO] ' + e.message));
  await sleep(2500);
  const baseline = await snapWater();
  console.log('BASELINE (no selection): tooltips=' + baseline.totalTips);

  const TARGET = ['会宫镇', '𠙶山镇', '枞阳镇', '汤沟镇', '横埠镇'];
  const results = [];
  for (const town of TARGET) {
    await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {});
    await sleep(2500);
    const clickAt = async () => page.evaluate((name) => {
      const el = Array.from(document.querySelectorAll('.leaflet-tooltip.township-label')).find((x) => (x.textContent || '').trim() === name);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, town);
    let clicked = await clickAt();
    if (!clicked) { results.push(`${town}: label not found`); continue; }
    await page.mouse.click(clicked.x, clicked.y);
    await sleep(2200);
    let s = await snapWater();
    // retry once if selection didn't take (tooltip count still at baseline)
    if (s.totalTips <= baseline.totalTips + 2) {
      const again = await clickAt();
      if (again) { await page.mouse.click(again.x, again.y); await sleep(2200); s = await snapWater(); }
    }
    const waterShown = WATER_NAMES.filter((n) => s.counts[n] > 0);
    const dup = waterShown.filter((n) => s.counts[n] > 1);
    results.push(`${town.padEnd(6)} villages=${String(s.totalTips).padStart(3)} waterPaths=${s.waterFill} water{${waterShown.map((n) => n + ':' + s.counts[n]).join(', ') || '-'}} ${dup.length ? '*** DUPLICATE: ' + dup.join(',') : (waterShown.length ? 'OK(deduped)' : '')}`);
  }

  await browser.close();
  console.log('\n==== WATER RENDER CHECK ====');
  console.log(results.join('\n') || '(no township showed water — check selection)');
  console.log('\n---- page/console errors:', errors.length, '----');
  if (errors.length) console.log(errors.slice(0, 10).join('\n'));
})().catch((e) => { console.error('HARNESS-FAIL', e); process.exit(1); });
