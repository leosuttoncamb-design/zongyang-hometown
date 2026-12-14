// Diagnose township selection: for 会宫镇 and 义津镇, after clicking the township
// label, read the actual selected-township name from the right-side panel header,
// and dump water labels + onWater. Uses a FRESH incognito context per township to
// eliminate any cross-run state. Also lists whether the label was found pre-click.
const puppeteer = require('puppeteer-core');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://localhost:4188/#/map';
const WATER_NAMES = ['白荡湖', '长江', '菜籽湖', '神灵赛湖', '羹脍赛湖'];
const TARGETS = ['会宫镇', '义津镇'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function stub(page) {
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = req.url();
    if (u.includes('/api/auth/me')) return req.respond({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ user: { id: 1, nickname: '测试', zongchuanId: 1, isVip: true, email: 't@t.com' } }) });
    if (u.includes('/api/')) return req.respond({ status: 200, contentType: 'application/json', body: '{}' });
    if (u.includes('autonavi') || u.includes('amap')) return req.abort();
    return req.continue();
  });
}

const snap = (page) => page.evaluate((WN) => {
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
  // try to read the selected-township header (largest heading mentioning 镇/乡)
  const heads = Array.from(document.querySelectorAll('h1,h2,h3,.town-name,[class*="title"],[class*="header"]'))
    .map((e) => (e.textContent || '').trim()).filter((t) => /[乡镇]$/.test(t) && t.length <= 6);
  return { total: tips.length, water, heads: [...new Set(heads)].slice(0, 6) };
}, WATER_NAMES);

(async () => {
  for (const town of TARGETS) {
    // fresh browser per township => zero cross-run state
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
      args: ['--no-sandbox', '--disable-gpu', '--window-size=1400,1000'] });
    const page = await browser.newPage();
    await page.setViewport({ width: 1400, height: 1000 });
    await stub(page);
    await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {});
    await sleep(2600);
    const found = await page.evaluate((nm) => {
      const el = Array.from(document.querySelectorAll('.leaflet-tooltip.township-label')).find((x) => (x.textContent || '').trim() === nm);
      if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, town);
    let clicked = false;
    if (found) { await page.mouse.click(found.x, found.y); await sleep(2600); clicked = true; }
    const s = await snap(page);
    console.log(`\n=== requested ${town} ===`);
    console.log('  labelFound=', !!found, found || '', 'clicked=', clicked);
    console.log('  panel heads:', JSON.stringify(s.heads));
    console.log('  total tips:', s.total);
    console.log('  water:', s.water.map((w) => `${w.name}:${w.onWater ? 'onWater' : 'OFF'}`).join(' ') || 'NONE');
    await browser.close();
  }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
