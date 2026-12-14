// Verify each water label sits ON its blue water polygon (not floating onto land).
// For every water-name tooltip, take its screen-center and test SVG isPointInFill
// against the blue (#5BA4D0) water <path>s. PASS = label center is inside water.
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

  // For each water-name tooltip: center point + whether it lies inside a blue water path.
  const checkLabels = () => page.evaluate((WN) => {
    function onWater(cx, cy) {
      const paths = Array.from(document.querySelectorAll('path'))
        .filter((p) => (p.getAttribute('fill') || '').toUpperCase() === '#5BA4D0');
      for (const p of paths) {
        const ctm = p.getScreenCTM(); if (!ctm) continue;
        try {
          const loc = new DOMPoint(cx, cy).matrixTransform(ctm.inverse());
          if (p.isPointInFill(loc)) return true;
        } catch (e) { /* ignore */ }
      }
      return false;
    }
    const tips = Array.from(document.querySelectorAll('.leaflet-tooltip'));
    const out = [];
    for (const t of tips) {
      const txt = (t.textContent || '').trim();
      if (!WN.includes(txt)) continue;
      const r = t.getBoundingClientRect();
      out.push({ name: txt, onWater: onWater(r.left + r.width / 2, r.top + r.height / 2) });
    }
    const totalTips = tips.length;
    const bluePaths = Array.from(document.querySelectorAll('path')).filter((p) => (p.getAttribute('fill') || '').toUpperCase() === '#5BA4D0').length;
    return { out, totalTips, bluePaths };
  }, WATER_NAMES);

  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 }).catch((e) => errors.push('[GOTO] ' + e.message));
  await sleep(2500);
  const baseTips = (await checkLabels()).totalTips;

  // township names present on base map
  const TOWNS = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.leaflet-tooltip.township-label')).map((t) => (t.textContent || '').trim()).filter(Boolean));

  const results = [];
  let totalLabels = 0, failLabels = 0;
  for (const town of TOWNS) {
    await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {});
    await sleep(2300);
    const clickAt = async () => page.evaluate((name) => {
      const el = Array.from(document.querySelectorAll('.leaflet-tooltip.township-label')).find((x) => (x.textContent || '').trim() === name);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, town);
    let c = await clickAt();
    if (!c) { results.push(`${town.padEnd(5)} (label not found)`); continue; }
    await page.mouse.click(c.x, c.y); await sleep(2000);
    let snap = await checkLabels();
    if (snap.totalTips <= baseTips + 2) { // retry once if selection didn't take
      const again = await clickAt();
      if (again) { await page.mouse.click(again.x, again.y); await sleep(2000); snap = await checkLabels(); }
    }
    if (!snap.out.length) { results.push(`${town.padEnd(5)} villages=${snap.totalTips} (no water labels)`); continue; }
    const parts = snap.out.map((w) => { totalLabels++; if (!w.onWater) failLabels++; return `${w.name}:${w.onWater ? 'onWater' : '*** OFF-WATER'}`; });
    results.push(`${town.padEnd(5)} villages=${String(snap.totalTips).padStart(3)} blue=${snap.bluePaths} ${parts.join(' ')}`);
  }

  await browser.close();
  console.log('==== WATER LABEL POSITION CHECK ====');
  console.log(results.join('\n'));
  console.log(`\n>>> water labels: ${totalLabels} total, ${failLabels} OFF-WATER (want 0)`);
  console.log('---- page/console errors:', errors.length, '----');
  if (errors.length) console.log(errors.slice(0, 8).join('\n'));
})().catch((e) => { console.error('HARNESS-FAIL', e); process.exit(1); });
