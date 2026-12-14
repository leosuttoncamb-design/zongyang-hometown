/**
 * 全站统一的带鉴权 fetch。
 *
 * 登录凭证的主通道是服务端下发的 HttpOnly Cookie —— 网页脚本读不到它，
 * 所以就算站内某处被注入了脚本，也偷不走登录态。
 *
 * 以前这个 token 还额外抄了一份进 localStorage 当 Bearer 兜底（原因见
 * ShiquPage 的老注释：有的机型不回传 cookie，只靠 credentials 会被当成没登录）。
 * 但 localStorage 是明文且长期驻留的，等于把 HttpOnly 白设了。
 *
 * 现在的做法：token 只放在这个模块的内存变量里。
 *   - 当前这次会话仍有 Bearer 兜底，cookie 万一没带上也不会掉登录；
 *   - 刷新或重开页面后内存清空，改由 cookie 接管，存储里不留任何可被读走的凭证。
 * 安卓壳那边配套加了 CookieManager.flush()，保证进程被杀后 cookie 还在。
 */

let sessionToken = '';

export function setSessionToken(token) {
  sessionToken = String(token || '');
}

export function clearSessionToken() {
  sessionToken = '';
}

/** 顺手把历史版本遗留在存储里的 token 清掉，老用户升级后不再留一份明文凭证 */
export function purgeLegacyStoredToken() {
  try {
    localStorage.removeItem('zcToken');
    sessionStorage.removeItem('zcToken');
  } catch { /* 隐私模式下存储不可用，忽略 */ }
}

export function authHeaders(extra = {}) {
  return {
    'Content-Type': 'application/json',
    ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
    ...extra,
  };
}

/** 返回 JSON 的接口都走这个：统一带凭证、统一把 error 字段翻成异常 */
export async function apiFetch(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers: authHeaders(options.headers || {}),
  });

  // 图片超出网关限制时返回的是 HTML，解析不出 error 字段，得给句人话
  if (res.status === 413) throw new Error('内容太大了，换小一点的再试');

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || '操作失败');
  return data;
}
