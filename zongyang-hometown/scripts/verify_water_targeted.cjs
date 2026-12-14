// Robust per-township water-label verification for the 6 townships that (per
// water_town_map.cjs) host a water label. Selects each township, confirms the
// selection actually took, dumps every water-name tooltip with onWater status,
// and writes a clipped screenshot. PASS = every water label center isPointInFill
// a blue (#5BA4D0) water path.
const fs = require('fs');
const puppeteer = require('puppeteer-core');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://localhost:4188/#/map';
const OUT = 'D:/10993/zongyang-all/zongyang-hometown/scripts/_shots';
const TARGETS = ['汤沟镇', '𠙶山镇', '枞阳镇', '会宫镇', '义津镇', '雨坛镇'];
const WATER_NAMES = ['白荡湖', '长江', '菜籽湖', '神灵赛湖', '羹脍赛湖'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });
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
  const errors = [];
  page.on('pageerror', (e) => errors.push('[PAGEERROR] ' + e.message));

  const snap = () => page.evaluate((WN) => {
    function onWater(cx, cy) {
      const paths = Array.from(document.querySelectorAll('path')).filter((p) => (p.getAttribute('fill') || '').toUpperCase() === '#5BA4D0');
      for (const p of paths) { const ctm = p.getScreenCTM(); if (!ctm) continue;
        try { const loc = new DOMPoint(cx, cy).matrixTransform(ctm.inverse()); if (p.isPointInFill(loc)) return true; } catch (e) {} }
      return false;
    }
    const tips = Array.from(document.querySelectorAll('.leaflet-tooltip'));
    const water = [];
    for (const t of tips) { const txt = (t.textContent || '').trim(); if (!WN.includes(txt)) continue;
      const r = t.getBoundingClientRect(); water.push({ name: txt, onWater: onWater(r.left + r.width / 2, r.top + r.height / 2) }); }
    const blue = Array.from(document.querySelectorAll('path')).filter((p) => (p.getAttribute('fill') || '').toUpperCase() === '#5BA4D0').length;
    return { total: tips.length, blue, water };
  }, WATER_NAMES);

  const clickTown = (name) => page.evaluate((nm) => {
    const el = Array.from(document.querySelectorAll('.leaflet-tooltip.township-label')).find((x) => (x.textContent || '').trim() === nm);
    if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, name);

  let totalLabels = 0, offWater = 0;
  const lines = [];
  for (const town of TARGETS) {
    await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {});
    await sleep(2500);
    let s0 = await snap();
    const base = s0.total;
    let took = false;
    for (let attempt = 0; attempt < 3 && !took; attempt++) {
      const c = await clickTown(town);
      if (!c) { await sleep(800); continue; }
      await page.mouse.click(c.x, c.y);
      await sleep(2300);
      const s = await snap();
      if (s.blue > 0 || s.total > base + 3) took = true;
    }
    const s = await snap();
    const parts = s.water.map((w) => { totalLabels++; if (!w.onWater) offWater++; return `${w.name}:${w.onWater ? 'onWater' : '*** OFF-WATER'}`; });
    lines.push(`${town.padEnd(5)} took=${took} total=${String(s.total).padStart(3)} blue=${String(s.blue).padStart(2)} water=[${parts.join(' ') || 'NONE'}]`);
    await page.screenshot({ path: `${OUT}/water_${town}.png` }).catch(() => {});
  }

  await browser.close();
  console.log('==== TARGETED WATER LABEL CHECK ====');
  console.log(lines.join('\n'));
  console.log(`\n>>> water labels: ${totalLabels} total, ${offWater} OFF-WATER (want 0)`);
  console.log('>>> shots in', OUT);
  if (errors.length) console.log('errors:', errors.slice(0, 5).join('\n'));
})().catch((e) => { console.error('HARNESS-FAIL', e); process.exit(1); });
