/**
 * 安卓 APP 第三方登录的「交接」。
 *
 * 为什么需要这一套：APP 是个 WebView 壳子，而 Google 明确拒绝内嵌 WebView 里的
 * OAuth（disallowed_useragent）。所以 APP 会把 accounts.google.com 丢给系统浏览器 ——
 * 用户在浏览器里登录成功了，Cookie 却落在浏览器的罐子里，APP 的 WebView 有自己
 * 独立的 Cookie 存储，回到 APP 还是未登录。
 *
 * 流程：
 *   1. APP 里点第三方登录 → 生成随机 verifier 存本地，只把 SHA-256 哈希当 challenge 发上去
 *   2. 服务端授权完成后签发一次性交接码，跳 zongyang://auth?code=xxx 把 APP 唤回前台
 *   3. APP 用 https://wenwu.online/?handoff=<code> 重新加载自己的 WebView
 *   4. 这里读到 handoff 参数，连同 verifier 一起换成 Cookie —— 登录态这才落进 WebView
 *
 * verifier 的意义：自定义 scheme 是可以被别的应用抢注的。只截到码但拿不出 verifier
 * 的一方换不走会话。它本身不是凭证，用完立刻删。
 */

const VERIFIER_KEY = 'zy-oauth-verifier';
const VERIFIER_TTL_MS = 10 * 60 * 1000;

function base64url(bytes) {
  let binary = '';
  for (const b of new Uint8Array(bytes)) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function safeStore(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch { /* 隐私模式下存储不可用 */ }
}

function safeRead(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch { /* 同上 */ }
}

/**
 * 生成 PKCE 的 verifier / challenge，verifier 存起来等回来时用。
 * 服务端用 createHash('sha256').digest('base64url')，两边算法必须一致。
 */
export async function createPkcePair() {
  const random = new Uint8Array(32);
  crypto.getRandomValues(random);
  const verifier = base64url(random);

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = base64url(digest);

  safeStore(VERIFIER_KEY, JSON.stringify({ verifier, at: Date.now() }));
  return { verifier, challenge };
}

function takeVerifier() {
  const raw = safeRead(VERIFIER_KEY);
  safeRemove(VERIFIER_KEY);           // 一次性，读完就删
  if (!raw) return '';
  try {
    const saved = JSON.parse(raw);
    if (!saved?.verifier) return '';
    if (Date.now() - Number(saved.at || 0) > VERIFIER_TTL_MS) return '';
    return String(saved.verifier);
  } catch {
    return '';
  }
}

/** 地址里带 ?handoff= 就说明是 APP 授权完回来了 */
export function pendingHandoffCode() {
  try {
    return new URLSearchParams(window.location.search).get('handoff') || '';
  } catch {
    return '';
  }
}

/** 把 handoff 参数从地址栏抹掉，免得刷新时重复提交、也免得留在历史里 */
export function stripHandoffParam() {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('handoff');
    const clean = url.pathname + (url.searchParams.toString() ? `?${url.searchParams}` : '') + url.hash;
    window.history.replaceState(null, '', clean);
  } catch { /* 地址处理失败不影响主流程 */ }
}

/**
 * 拿交接码换 Cookie。成功返回用户对象，失败返回 null。
 * 无论成败都会把地址栏里的 handoff 参数清掉。
 */
export async function redeemHandoff(code) {
  const verifier = takeVerifier();
  try {
    const res = await fetch('/api/auth/handoff', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, verifier }),
    });
    const data = await res.json().catch(() => ({}));
    return res.ok ? (data.user || null) : null;
  } catch {
    return null;
  } finally {
    stripHandoffParam();
  }
}
