/** 运行环境判断：桌面版外壳、微信内置浏览器、访客的操作系统 */

const ua = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent || '');

/** 桌面版由 electron/preload.cjs 注入这个标记 */
export const isDesktopApp = () =>
  typeof window !== 'undefined' && Boolean(window.zongyangDesktop?.isDesktop);

export const isWeChat = () => /micromessenger/i.test(ua());

export const isAndroid = () => /android/i.test(ua());

export const isIOS = () => /iphone|ipad|ipod/i.test(ua());

export const isWindows = () => /windows nt/i.test(ua());

/** 安卓 APP 的 WebView 会在 UA 末尾加这个标记（见 zongyang-apk/webview-app） */
export const isAndroidApp = () => /ZongyangApp\//i.test(ua());

/** APP 的版本号，形如 ZongyangApp/2.1 -> 2.1；不是 APP 就返回 null */
export const androidAppVersion = () => {
  const m = ua().match(/ZongyangApp\/(\d+)\.(\d+)/i);
  return m ? { major: Number(m[1]), minor: Number(m[2]) } : null;
};

/**
 * APP 能不能接住第三方登录的回跳。
 *
 * 2.1 起 APP 注册了 zongyang:// 深度链接，浏览器里授权完成后能把登录态交回 WebView。
 * 2.0 及更早没有这个能力：点了会跳进系统浏览器，登录成功但 Cookie 落在浏览器里，
 * 回到 APP 还是未登录 —— 所以那些版本干脆不显示第三方登录按钮。
 */
export const appSupportsOAuthHandoff = () => {
  const v = androidAppVersion();
  if (!v) return false;
  return v.major > 2 || (v.major === 2 && v.minor >= 1);
};

/**
 * Google 会以 disallowed_useragent 拒绝内嵌 WebView 里的 OAuth。
 * 微信和桌面外壳属于这种情况，只保留邮箱登录。
 * 安卓 APP 也是 WebView，但 2.1 起可以把授权交给系统浏览器再交接回来，所以放行。
 */
export const canUseOAuth = () => {
  if (isWeChat() || isDesktopApp()) return false;
  if (isAndroidApp()) return appSupportsOAuthHandoff();
  return true;
};

/**
 * 已经装成 APP 在用：安卓 APP、添加到主屏的独立窗口、桌面外壳。
 * 这些地方不该再劝人下载安装包。
 */
export const isInstalledApp = () => {
  if (isDesktopApp() || isAndroidApp()) return true;
  if (typeof document !== 'undefined' && document.referrer.startsWith('android-app://')) return true;
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(display-mode: standalone)').matches);
};
