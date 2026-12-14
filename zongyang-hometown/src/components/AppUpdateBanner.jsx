import React, { useEffect, useState } from 'react';
import { checkForUpdate, dismiss } from '../utils/appUpdate';
import Icon from './Icon';

/**
 * 安卓 APP 里的「有新版本」提示条。
 *
 * 只在 APP 内出现（网页版和桌面版看不到），贴在底部导航栏上方，
 * 不遮挡内容、可以关掉。关掉后这个版本就不再提示，除非又发了更新的版本。
 *
 * 点「立即更新」直接下载 APK —— MainActivity 里的 DownloadListener 会把
 * 下载交给系统下载器，下完在通知栏点一下就能安装（签名一致，覆盖安装）。
 */
export default function AppUpdateBanner() {
  const [info, setInfo] = useState(null);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    let alive = true;
    // 进站先让页面把内容渲染出来，别和首屏抢资源
    const timer = setTimeout(() => {
      checkForUpdate().then((found) => {
        if (alive && found) setInfo(found);
      });
    }, 2500);
    return () => { alive = false; clearTimeout(timer); };
  }, []);

  if (!info || closing) return null;

  const close = () => {
    dismiss(info.version);
    setClosing(true);
  };

  return (
    <div
      className="fixed inset-x-0 z-[1100] px-3 md:hidden"
      style={{ bottom: 'calc(var(--app-nav-h) + env(safe-area-inset-bottom) + 0.5rem)' }}
      role="status"
    >
      <div className="mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-[#c9a227]/30 bg-[#1b4332] px-4 py-3 shadow-[0_6px_24px_rgba(0,0,0,0.28)]">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#52b788]/20 text-[#52b788]">
          <Icon name="download" className="h-[18px] w-[18px]" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="font-body text-sm font-black text-cream">
            新版本 {info.version} 可以更新了
          </p>
          <p className="mt-0.5 truncate font-body text-xs text-cream/60">
            {info.notes || `当前 ${info.installed}${info.size ? ` · ${info.size}` : ''}`}
          </p>
        </div>

        <a
          href={info.url}
          className="shrink-0 rounded-full bg-[#52b788] px-4 py-2 font-body text-xs font-black text-[#0a1f14] active:bg-[#40916c]"
        >
          立即更新
        </a>

        <button
          type="button"
          onClick={close}
          aria-label="以后再说"
          className="shrink-0 rounded-full p-1.5 text-cream/40 active:bg-white/10"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}
