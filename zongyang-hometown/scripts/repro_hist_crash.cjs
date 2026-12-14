// Headless verification: load /#/map, open 历史版图, click through every era + phase,
// assert the error boundary never trips and Leaflet stays alive.
const puppeteer = require('puppeteer-core');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://localhost:4188/#/map';
const ERAS = ['秦汉','魏晋南北朝','隋唐','宋元','明清','民国','建国初期','并入桐城','复县','现代'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const errors = [];
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--window-size=1280,900'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });

  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = req.url();
    if (u.includes('/api/auth/me')) {
      return req.respond({ status: 200, contentType: 'application/json',
        body: JSON.stringify({ user: { id: 1, nickname: '测试用户', zongchuanId: 12345, isVip: true, email: 't@t.com' } }) });
    }
    if (u.includes('/api/')) return req.respond({ status: 200, contentType: 'application/json', body: '{}' });
    // block external map tiles fast (no network in sandbox) — not an error for our test
    if (u.includes('autonavi.com')) return req.abort();
    return req.continue();
  });

  page.on('console', (msg) => {
    const t = msg.text();
    if (msg.type() === 'error' || /渲染异常|Error:|Uncaught|TypeError|Cannot read/.test(t)) {
      errors.push(`[console.${msg.type()}] ${t}`);
    }
  });
  page.on('pageerror', (err) => errors.push(`[PAGEERROR] ${err.message}`));

  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 }).catch((e) => errors.push('[GOTO] ' + e.message));
  await sleep(1200);

  const clicked = await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('历史版图'));
    if (b) { b.click(); return true; } return false;
  });

  const clickByText = (txt) => page.evaluate((t) => {
    const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').trim().startsWith(t));
    if (b) { b.click(); return true; } return false;
  }, txt);

  const snapshot = () => page.evaluate(() => ({
    fallback: (document.body.innerText || '').includes('历史版图暂时无法显示'),
    leaflet: !!document.querySelector('.leaflet-container'),
    tiles: document.querySelectorAll('.leaflet-tile').length,
    markers: document.querySelectorAll('.leaflet-interactive').length,
    tooltips: document.querySelectorAll('.leaflet-tooltip').length,
  }));

  const results = [];
  results.push(`open 历史版图 = ${clicked}`);

  for (const era of ERAS) {
    const errBefore = errors.length;
    const ok = await clickByText(era);
    await sleep(1100);
    // try phase toggles if present (建国/复县)
    for (const ph of ['区制时期','人民公社','建县初期','撤乡并镇后']) {
      const phClicked = await clickByText(ph);
      if (phClicked) await sleep(700);
    }
    const snap = await snapshot();
    const newErrs = errors.slice(errBefore);
    results.push(`${era.padEnd(6)} click=${ok} fallback=${snap.fallback} leaflet=${snap.leaflet} markers=${snap.markers} tooltips=${snap.tooltips} ${newErrs.length ? 'ERR:' + newErrs.join(' | ') : 'ok'}`);
  }

  await browser.close();
  console.log('==== ERA SWEEP RESULT ====');
  console.log(results.join('\n'));
  console.log('---- total captured errors:', errors.length, '----');
  if (errors.length) console.log(errors.join('\n'));
})().catch((e) => { console.error('HARNESS-FAIL', e); process.exit(1); });
