import { lazy } from 'react';

/**
 * 换版本以后，还开着旧页面的浏览器去按老文件名取分包，
 * 服务器上那个文件已经没了 —— nginx 的单页回落会把 index.html 当成 JS 返回，
 * import() 直接失败，整棵树卸载，用户看到的就是一片白。
 *
 * 这里兜住这种失败：刷新一次页面就能拿到新的 index.html 和新的文件名。
 * 用 sessionStorage 记一笔，避免真的坏了的时候无限刷。
 */

const RELOAD_FLAG = 'zy-chunk-reloaded';

export default function lazyWithReload(factory) {
  return lazy(() =>
    factory()
      .then((mod) => {
        sessionStorage.removeItem(RELOAD_FLAG);
        return mod;
      })
      .catch((error) => {
        if (sessionStorage.getItem(RELOAD_FLAG)) throw error; // 刷过一次还是不行，交给错误边界
        sessionStorage.setItem(RELOAD_FLAG, '1');
        window.location.reload();
        return new Promise(() => {}); // 页面正在重载，别让 Suspense 先报错
      })
  );
}
