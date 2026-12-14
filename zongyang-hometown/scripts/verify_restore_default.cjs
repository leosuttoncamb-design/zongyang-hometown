// Verify option A: the 复县 (restore) historical era now DEFAULTS to its "建县初期"
// (1981—1992) phase — showing the historically-accurate small 乡镇 (circle markers,
// mostly 乡) instead of the modern consolidated 镇 polygons. Then toggling
// "撤乡并镇后" must restore the modern township-polygon view.
//
// PASS criteria:
//   default(early): 0 modern .hist-twp-label polygons, "建县初期" phase active,
//                   >=8 CircleMarker vector paths, NO "绿色细线" overlay note.
//   merged:         many .hist-twp-label polygons, "撤乡并镇后" active, "绿色细线" note present.
const fs = require('fs');
const puppeteer = require('puppeteer-core');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://localhost:4188/#/map';
const OUT = 'D:/10993/zongyang-all/zongyang-hometown/scripts/_shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const clickByText = (page, text) => page.evaluate((t) => {
  const el = Array.from(document.querySelectorAll('button')).find((b) => (b.textContent || '').trim().includes(t));
  if (!el) return false;
  el.scrollIntoView({ block: 'center' });
  el.click();
  return true;
}, text);

const snap = (page) => page.evaluate(() => {
  const phaseBtns = Array.from(document.querySelectorAll('button'))
    .filter((b) => /撤乡并镇前|撤乡并镇后/.test(b.textContent || ''))
    .map((b) => ({
      label: (b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 14),
      active: /bg-jade|border-jade/.test(b.className) && b.className.includes('text-white'),
    }));
  const histTwp = document.querySelectorAll('.hist-twp-label').length;
  const circlePaths = document.querySelectorAll('.leaflet-interactive').length;
  const eraLabel = (document.querySelector('.absolute.top-3.left-3') || {}).textContent || '';
  const bodyTxt = document.body.innerText || '';
  return {
    phaseBtns,
    histTwp,
    circlePaths,
    eraLabel: eraLabel.trim(),
    greenLineNote: bodyTxt.includes('绿色细线'),
  };
});

(async () => {
  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--window-size=1500,1050'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1500, height: 1050 });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = req.url();
    if (u.includes('/api/auth/me')) return req.respond({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ user: { id: 1, nickname: '测试', zongchuanId: 1, isVip: true, email: 't@t.com' } }) });
    if (u.includes('/api/')) return req.respond({ status: 200, contentType: 'application/json', body: '{}' });
    return req.continue();
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push('[PAGEERROR] ' + e.message));

  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {});
  await sleep(2200);

  const toHist = await clickByText(page, '历史版图');
  await sleep(1200);
  const toRestore = await clickByText(page, '复县');
  await sleep(2600);

  const early = await snap(page);
  await page.screenshot({ path: `${OUT}/restore_default_early.png` }).catch(() => {});

  // now toggle to the merged phase
  const toMerged = await clickByText(page, '撤乡并镇后');
  await sleep(2600);
  const merged = await snap(page);
  await page.screenshot({ path: `${OUT}/restore_merged.png` }).catch(() => {});

  await browser.close();

  const earlyActive = (early.phaseBtns.find((b) => b.active) || {}).label || 'NONE';
  const mergedActive = (merged.phaseBtns.find((b) => b.active) || {}).label || 'NONE';
  const earlyPass = toHist && toRestore && /撤乡并镇前/.test(earlyActive) &&
    early.histTwp === 0 && early.circlePaths >= 20 && !early.greenLineNote;
  const mergedPass = toMerged && /撤乡并镇后/.test(mergedActive) &&
    merged.histTwp >= 8 && merged.greenLineNote;

  console.log('==== RESTORE DEFAULT-PHASE CHECK ====');
  console.log('clicks: 历史版图=%s 复县=%s 撤乡并镇后=%s', toHist, toRestore, toMerged);
  console.log('\n[DEFAULT / early]');
  console.log('  active phase :', earlyActive, '(want 撤乡并镇前)');
  console.log('  hist-twp polys:', early.histTwp, '(want 0)');
  console.log('  circle paths :', early.circlePaths, '(want >=20)');
  console.log('  绿色细线 note :', early.greenLineNote, '(want false)');
  console.log('  era label    :', JSON.stringify(early.eraLabel));
  console.log('\n[toggled / merged]');
  console.log('  active phase :', mergedActive, '(want 撤乡并镇后)');
  console.log('  hist-twp polys:', merged.histTwp, '(want >=8)');
  console.log('  绿色细线 note :', merged.greenLineNote, '(want true)');
  console.log('\n>>> EARLY  PASS =', earlyPass);
  console.log('>>> MERGED PASS =', mergedPass);
  console.log('>>> OVERALL', earlyPass && mergedPass ? 'PASS ✓' : 'FAIL ✗');
  console.log('>>> shots:', OUT, '/ restore_default_early.png, restore_merged.png');
  if (errors.length) console.log('errors:', errors.slice(0, 5).join('\n'));
  if (!(earlyPass && mergedPass)) process.exit(1);
})().catch((e) => { console.error('HARNESS-FAIL', e); process.exit(1); });
