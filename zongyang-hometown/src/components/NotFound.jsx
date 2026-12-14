import React from 'react';

/**
 * 换成真路径路由以后，不存在的地址就是真的不存在了 —— 以前哈希路由下
 * 任何 /xxx 都被兜底成首页，搜索引擎会把无数垃圾 URL 当成有效页面收进去。
 * 这里给用户一个明确的「没有这个页面」，服务端那边同时回 404 状态码。
 */
export default function NotFound({ onNavigate }) {
  return (
    <div className="flex min-h-[100svh] flex-col items-center justify-center gap-5 bg-cream px-8 text-center">
      <p className="font-heading text-6xl font-black tracking-widest text-jade/25">404</p>
      <p className="font-heading text-lg font-bold text-ink">这个页面不在枞阳</p>
      <p className="max-w-sm font-body text-sm leading-relaxed text-ink-muted">
        地址可能打错了，或者这个页面已经挪了地方。
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate?.('home')}
          className="rounded-xl bg-jade px-6 py-2.5 font-body text-sm font-black text-white transition active:bg-jade-dark"
        >
          回首页
        </button>
        <button
          type="button"
          onClick={() => onNavigate?.('discover')}
          className="rounded-xl border border-jade/30 px-6 py-2.5 font-body text-sm font-black text-jade transition hover:bg-jade/5"
        >
          去发现页看看
        </button>
      </div>
    </div>
  );
}
