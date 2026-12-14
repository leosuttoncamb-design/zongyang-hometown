// Debug 汤沟镇 长江 label placement. Self-tests the isPointInFill transform by
// feeding back a known-inside point, then reports where the 长江 label actually is.
const puppeteer = require('puppeteer-core');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://localhost:4188/#/map';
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
  page.on('pageerror', (e) => console.log('[PAGEERROR]', e.message));

  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {});
  await sleep(2500);
  const clickAt = async () => page.evaluate((name) => {
    const el = Array.from(document.querySelectorAll('.leaflet-tooltip.township-label')).find((x) => (x.textContent || '').trim() === name);
    if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, '汤沟镇');
  let c = await clickAt(); if (c) { await page.mouse.click(c.x, c.y); await sleep(2500); }

  const dbg = await page.evaluate(() => {
    function onWater(cx, cy, methodLog) {
      const paths = Array.from(document.querySelectorAll('path')).filter((p) => (p.getAttribute('fill') || '').toUpperCase() === '#5BA4D0');
      let hit = false;
      for (const p of paths) {
        const ctm = p.getScreenCTM(); if (!ctm) continue;
        try { const loc = new DOMPoint(cx, cy).matrixTransform(ctm.inverse()); if (p.isPointInFill(loc)) { hit = true; break; } } catch (e) {}
      }
      return hit;
    }
    const out = { blue: 0, selfTest: null, changjiang: [], svgRect: null };
    const svg = document.querySelector('.leaflet-overlay-pane svg');
    if (svg) { const r = svg.getBoundingClientRect(); out.svgRect = { left: r.left, top: r.top }; }
    const blues = Array.from(document.querySelectorAll('path')).filter((p) => (p.getAttribute('fill') || '').toUpperCase() === '#5BA4D0');
    out.blue = blues.length;
    // SELF-TEST: find a GENUINE interior user-space point of a blue path by scanning its bbox,
    // forward-map to screen, then round-trip through onWater(). Isolates transform correctness.
    for (const p of blues) {
      const bb = p.getBBox(); const ctm = p.getScreenCTM(); let found = null;
      for (let gx = 1; gx < 10 && !found; gx++) for (let gy = 1; gy < 10 && !found; gy++) {
        const ux = bb.x + (bb.width * gx) / 10, uy = bb.y + (bb.height * gy) / 10;
        if (p.isPointInFill(new DOMPoint(ux, uy))) found = { ux, uy };
      }
      if (found) {
        const screen = new DOMPoint(found.ux, found.uy).matrixTransform(ctm);
        out.selfTest = { interiorUser: [found.ux.toFixed(2), found.uy.toFixed(2)], screen: [screen.x.toFixed(1), screen.y.toFixed(1)], onWaterRoundTrip: onWater(screen.x, screen.y) };
        break;
      }
    }
    // 长江 tooltip center(s)
    const tips = Array.from(document.querySelectorAll('.leaflet-tooltip')).filter((t) => (t.textContent || '').includes('长江'));
    for (const t of tips) {
      const r = t.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      // distance from label center to nearest blue path bbox
      let nearest = Infinity;
      for (const p of blues) {
        const b = p.getBoundingClientRect();
        const dx = Math.max(b.left - cx, 0, cx - b.right), dy = Math.max(b.top - cy, 0, cy - b.bottom);
        nearest = Math.min(nearest, Math.hypot(dx, dy));
      }
      const stack = (document.elementsFromPoint(cx, cy) || []).map((e) => e.tagName + (e.getAttribute && e.getAttribute('fill') ? '[' + e.getAttribute('fill') + ']' : '')).slice(0, 6);
      out.changjiang.push({ text: (t.textContent || '').trim(), center: [cx.toFixed(1), cy.toFixed(1)], onWater: onWater(cx, cy), nearestBlueBoxPx: nearest.toFixed(1), stack });
    }
    return out;
  });
  console.log(JSON.stringify(dbg, null, 2));
  await browser.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
