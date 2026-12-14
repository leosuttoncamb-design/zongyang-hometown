import React, { useEffect, useState } from 'react';
import { isInstalledApp, isWeChat } from '../utils/platform';

/**
 * 手机端首页的下载入口 —— 只推安卓 APK，其余版本留个小字进下载页。
 *
 * 安装包的真实文件名带版本号（服务器上是 /downloads/zongyang-1.0.0.apk，
 * 且不在 dist 里，由 nginx 单独 alias 出去），所以链接一律以 latest.json 为准，
 * 这里不写死路径：拿不到 json 就退回下载页，别让人点出一个 404
 * —— Cloudflare 会把 .apk 的 404 缓存下来，自己好不了。
 */

const AndroidIcon = () => (
  <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="currentColor">
    <path d="M6 9.5h12v7.25a1.25 1.25 0 0 1-1.25 1.25H15v2.75a1.25 1.25 0 0 1-2.5 0V18h-1v2.75a1.25 1.25 0 0 1-2.5 0V18H7.25A1.25 1.25 0 0 1 6 16.75V9.5zM3.75 9.5A1.25 1.25 0 0 1 5 10.75v4.5a1.25 1.25 0 0 1-2.5 0v-4.5A1.25 1.25 0 0 1 3.75 9.5zm16.5 0a1.25 1.25 0 0 1 1.25 1.25v4.5a1.25 1.25 0 0 1-2.5 0v-4.5a1.25 1.25 0 0 1 1.25-1.25zM8.2 3.2l.86 1.55A6.6 6.6 0 0 1 12 4.1c1.04 0 2.03.23 2.94.65l.86-1.55a.4.4 0 1 1 .7.38l-.85 1.53A5.9 5.9 0 0 1 18.5 8.5h-13a5.9 5.9 0 0 1 2.85-3.39L7.5 3.58a.4.4 0 1 1 .7-.38zM9.25 6.6a.6.6 0 1 0 0-1.2.6.6 0 0 0 0 1.2zm5.5 0a.6.6 0 1 0 0-1.2.6.6 0 0 0 0 1.2z" />
  </svg>
);

const buttonClass =
  'flex w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-[#1b4332] to-[#2d6a4f] px-4 py-3 text-left text-white shadow-[0_6px_20px_rgba(27,67,50,0.28)] transition-transform active:scale-[0.99]';

export default function ApkDownloadCta({ onMore }) {
  const [release, setRelease] = useState(null);
  const [showWeChatHint, setShowWeChatHint] = useState(false);
  const inWeChat = isWeChat();

  useEffect(() => {
    let alive = true;
    fetch('/downloads/latest.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (alive && data?.android) setRelease(data.android);
      })
      .catch(() => {
        /* 读不到就用默认链接 */
      });
    return () => {
      alive = false;
    };
  }, []);

  if (isInstalledApp()) return null;

  const subtitle =
    [release?.version && `v${release.version}`, release?.size].filter(Boolean).join(' · ') ||
    '安装到手机，打开更快';

  /** 有确切链接才直接下载，否则交给下载页去判断 */
  const apkUrl = release?.url;

  const inner = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
        <AndroidIcon />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-black tracking-wide">下载安卓 APP</span>
        <span className="mt-0.5 block truncate text-[11px] text-white/70">{subtitle}</span>
      </span>
      <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-white/80" fill="none" stroke="currentColor" strokeWidth={2.2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3.75v12m0 0l4.5-4.5M12 15.75l-4.5-4.5M4.5 19.5h15" />
      </svg>
    </>
  );

  return (
    <div className="md:hidden">
      {inWeChat ? (
        <button type="button" className={buttonClass} onClick={() => setShowWeChatHint(true)}>
          {inner}
        </button>
      ) : apkUrl ? (
        <a className={buttonClass} href={apkUrl} download>
          {inner}
        </a>
      ) : (
        <button type="button" className={buttonClass} onClick={onMore}>
          {inner}
        </button>
      )}

      {showWeChatHint && (
        <p className="mt-2 rounded-xl border border-gold/30 bg-gold-faint px-3 py-2 text-[11px] leading-relaxed text-ink-muted">
          微信里没法直接下载安装包。点右上角 <span className="font-bold text-ink">⋯</span> 选「在浏览器打开」，再回来下载。
        </p>
      )}

      <button
        type="button"
        onClick={onMore}
        className="mt-2 w-full text-center text-[11px] font-semibold text-gray-400 active:text-gray-600"
      >
        安装说明 · 电脑版下载
      </button>
    </div>
  );
}
