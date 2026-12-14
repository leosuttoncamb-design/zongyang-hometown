/**
 * 安卓 APP 的「有新版本」检查。
 *
 * 为什么做在网页端：APP 是个 WebView 壳子，页面是实时从服务器加载的。
 * 所以这套逻辑一上线，**已经装了旧版 APP 的用户也立刻能收到提示**，
 * 不存在「要先更新才能收到更新提示」的死循环。
 *
 * 版本从 UA 里读（MainActivity 在 UA 末尾追加 ZongyangApp/<versionName>），
 * 最新版本从 /downloads/latest.json 读 —— 那也是下载页在用的同一份清单，
 * 发新版时只要更新它，不用改代码。
 */

const DISMISS_KEY = 'zy-update-dismissed';

/** 从 UA 里取出 APP 版本号，形如 "2.1.1"；不在 APP 里就返回空 */
export function installedAppVersion() {
  if (typeof navigator === 'undefined') return '';
  const m = String(navigator.userAgent || '').match(/ZongyangApp\/([\d.]+)/i);
  return m ? m[1] : '';
}

/** "2.1.1" -> [2,1,1]；位数不足补 0 */
function parts(v) {
  return String(v || '')
    .split('.')
    .map((n) => Number(n) || 0);
}

/** a 比 b 新返回 1，旧返回 -1，相同返回 0 */
export function compareVersion(a, b) {
  const x = parts(a);
  const y = parts(b);
  const len = Math.max(x.length, y.length);
  for (let i = 0; i < len; i += 1) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d !== 0) return d > 0 ? 1 : -1;
  }
  return 0;
}

/**
 * 该不该提示更新。
 *
 * 有个坑要绕：2.1.1 及更早的 APK，UA 里写死的是两段版本号（"2.1"），
 * 拿它和三段的 "2.1.1" 比会得出「落后了」，于是已经是最新版的用户
 * 也会被反复提示。所以：
 *   · UA 是三段（新版 APK，版本号从 PackageInfo 读）→ 精确比对
 *   · UA 只有两段（老 APK）→ 只在「大版本或次版本」落后时才提示，
 *     补丁号差异一律忽略，宁可少提示也不误报
 */
export function shouldPromptUpdate(installed, latest) {
  if (!installed || !latest) return false;

  const precise = parts(installed).length >= 3;
  if (precise) return compareVersion(latest, installed) > 0;

  const [li, mi] = parts(installed);
  const [ll, ml] = parts(latest);
  if (ll !== li) return ll > li;
  return ml > mi;
}

/** 用户关掉过这个版本的提示就别再烦他 */
export function isDismissed(version) {
  try {
    return localStorage.getItem(DISMISS_KEY) === String(version);
  } catch {
    return false;
  }
}

export function dismiss(version) {
  try {
    localStorage.setItem(DISMISS_KEY, String(version));
  } catch { /* 隐私模式下存储不可用，忽略即可 */ }
}

/**
 * 查一次更新。返回 { version, url, notes } 或 null。
 * 任何一步失败都返回 null —— 检查更新失败不该打扰用户。
 */
export async function checkForUpdate() {
  const installed = installedAppVersion();
  if (!installed) return null; // 不在安卓 APP 里

  try {
    const res = await fetch('/downloads/latest.json', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    const android = data?.android;
    if (!android?.version || !android?.url) return null;

    if (!shouldPromptUpdate(installed, android.version)) return null;
    if (isDismissed(android.version)) return null;

    return {
      version: android.version,
      url: android.url,
      size: android.size || '',
      notes: android.notes || '',
      installed,
    };
  } catch {
    return null;
  }
}
