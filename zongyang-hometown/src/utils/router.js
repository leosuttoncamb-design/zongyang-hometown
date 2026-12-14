/**
 * 真路径路由（/scenery、/dialect/sound），取代原来的 #/ 哈希路由。
 *
 * 换掉哈希是为了让搜索引擎能把每个板块当成独立页面收录 —— 百度基本不执行 JS，
 * `#/scenery` 这种 fragment 它连看都不看，只会把整站当成一个 URL。
 *
 * 三个宿主都跑得通：
 *   - 线上 nginx：try_files 兜底到 index.html
 *   - 桌面版：electron/local-server.cjs 的 serveStatic 本来就有 index.html 兜底
 *   - 安卓壳：WebView 里就是普通的 https 页面，无差别
 */

/** 老书签、老二维码里还是 #/xxx，进站时原地换成真路径，不留历史记录 */
export function migrateLegacyHash() {
  const { hash, pathname, search } = window.location;
  if (!hash || !hash.startsWith('#/')) return;

  const legacy = hash.slice(1); // '#/scenery' -> '/scenery'
  // 已经在真路径上又带了哈希（比如 /scenery#/scenery），只把哈希抹掉
  const target = pathname === '/' || pathname === '' ? legacy : pathname;
  window.history.replaceState(null, '', `${target}${search}`);
}

/** 当前路径，永远以 / 开头、不带结尾斜杠（根路径除外） */
export function getPath() {
  const raw = window.location.pathname || '/';
  if (raw.length > 1 && raw.endsWith('/')) return raw.slice(0, -1);
  return raw || '/';
}

const ROUTE_EVENT = 'zy:route';

/** 站内跳转：不刷新页面，推一条历史记录 */
export function navigate(to, { replace = false } = {}) {
  const path = to.startsWith('/') ? to : `/${to}`;
  if (path === getPath()) return;
  if (replace) window.history.replaceState(null, '', path);
  else window.history.pushState(null, '', path);
  window.dispatchEvent(new Event(ROUTE_EVENT));
}

/** 订阅路径变化：前进/后退按钮走 popstate，站内跳转走自定义事件 */
export function subscribe(onChange) {
  window.addEventListener('popstate', onChange);
  window.addEventListener(ROUTE_EVENT, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(ROUTE_EVENT, onChange);
  };
}
