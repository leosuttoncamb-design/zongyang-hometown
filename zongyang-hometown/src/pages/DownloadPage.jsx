import React, { useEffect, useState } from 'react';
import { isAndroid, isWeChat, isWindows } from '../utils/platform';

/**
 * 客户端下载页 —— Windows 安装包与 Android 安装包。
 *
 * 版本号和体积从 /downloads/latest.json 读，这样换构建只要替换服务器上的
 * 文件和这个 json，不用重新发布整个站点。读不到就退回下面的默认值。
 */

const FALLBACK = {
  windows: { url: '/downloads/zongyang-setup.exe', version: '', size: '', updated: '' },
  android: { url: '/downloads/zongyang.apk', version: '', size: '', updated: '' },
};

function WindowsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-8 w-8" aria-hidden="true" fill="currentColor">
      <path d="M3 5.5l7.5-1.03v7.24H3V5.5zm0 13l7.5 1.03v-7.15H3v6.12zm8.5 1.16L21 21V12.5h-9.5v7.16zM11.5 4.34v7.37H21V3l-9.5 1.34z" />
    </svg>
  );
}

function AndroidIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-8 w-8" aria-hidden="true" fill="currentColor">
      <path d="M6 9.5h12v7.25a1.25 1.25 0 0 1-1.25 1.25H15v2.75a1.25 1.25 0 0 1-2.5 0V18h-1v2.75a1.25 1.25 0 0 1-2.5 0V18H7.25A1.25 1.25 0 0 1 6 16.75V9.5zM3.75 9.5A1.25 1.25 0 0 1 5 10.75v4.5a1.25 1.25 0 0 1-2.5 0v-4.5A1.25 1.25 0 0 1 3.75 9.5zm16.5 0a1.25 1.25 0 0 1 1.25 1.25v4.5a1.25 1.25 0 0 1-2.5 0v-4.5a1.25 1.25 0 0 1 1.25-1.25zM8.2 3.2l.86 1.55A6.6 6.6 0 0 1 12 4.1c1.04 0 2.03.23 2.94.65l.86-1.55a.4.4 0 1 1 .7.38l-.85 1.53A5.9 5.9 0 0 1 18.5 8.5h-13a5.9 5.9 0 0 1 2.85-3.39L7.5 3.58a.4.4 0 1 1 .7-.38zM9.25 6.6a.6.6 0 1 0 0-1.2.6.6 0 0 0 0 1.2zm5.5 0a.6.6 0 1 0 0-1.2.6.6 0 0 0 0 1.2z" />
    </svg>
  );
}

const DownloadCard = ({ icon, title, subtitle, meta, notes, action }) => (
  <div className="flex flex-col rounded-3xl border border-mist bg-white p-7 shadow-card transition-shadow hover:shadow-card-hover">
    <div className="flex items-center gap-4">
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-jade-faint text-jade-dark">
        {icon}
      </span>
      <div className="min-w-0">
        <h3 className="font-heading text-xl font-bold tracking-wide text-ink">{title}</h3>
        <p className="mt-0.5 font-body text-sm text-ink-muted">{subtitle}</p>
      </div>
    </div>

    {meta.length > 0 && (
      <div className="mt-5 flex flex-wrap gap-x-4 gap-y-1 font-body text-xs text-ink-muted/80">
        {meta.map((item) => (
          <span key={item}>{item}</span>
        ))}
      </div>
    )}

    <div className="mt-6">{action}</div>

    <ul className="mt-5 space-y-1.5 font-body text-xs leading-relaxed text-ink-muted/90">
      {notes.map((note) => (
        <li key={note} className="flex gap-2">
          <span className="mt-[7px] inline-block h-1 w-1 shrink-0 rounded-full bg-jade-light" />
          <span>{note}</span>
        </li>
      ))}
    </ul>
  </div>
);

const primaryButton =
  'block w-full rounded-xl bg-jade px-5 py-3 text-center font-body text-sm font-black text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-jade-dark';

const mutedButton =
  'block w-full cursor-not-allowed rounded-xl bg-mist px-5 py-3 text-center font-body text-sm font-black text-ink-muted';

/**
 * 安装包没上传时，服务器的单页回落会把 index.html 当成 200 返回，
 * 浏览器就会存下一个几 KB 的假 exe。所以先 HEAD 一下，拿到 HTML 就当没发布。
 * 网络本身出错时不拦，让用户点了再说。
 */
async function probe(url) {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    if (!res.ok) return 'missing';
    return /text\/html/i.test(res.headers.get('content-type') || '') ? 'missing' : 'ready';
  } catch {
    return 'ready';
  }
}

export default function DownloadPage({ onBack }) {
  const [releases, setReleases] = useState(FALLBACK);
  const [status, setStatus] = useState({ windows: 'checking', android: 'checking' });
  const inWeChat = isWeChat();

  useEffect(() => {
    let alive = true;
    fetch('/downloads/latest.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!alive || !data) return;
        setReleases({
          windows: { ...FALLBACK.windows, ...(data.windows || {}) },
          android: { ...FALLBACK.android, ...(data.android || {}) },
        });
      })
      .catch(() => {
        /* 拿不到就用默认值，下载链接本身是固定的 */
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.all([probe(releases.windows.url), probe(releases.android.url)]).then(([windows, android]) => {
      if (alive) setStatus({ windows, android });
    });
    return () => {
      alive = false;
    };
  }, [releases.windows.url, releases.android.url]);

  const actionFor = (key, label) => {
    if (inWeChat) return <span className={mutedButton}>请先在浏览器中打开</span>;
    if (status[key] === 'checking') return <span className={mutedButton}>检测中…</span>;
    if (status[key] === 'missing') return <span className={mutedButton}>暂未发布</span>;
    return (
      <a className={primaryButton} href={releases[key].url} download>
        {label}
      </a>
    );
  };

  const metaOf = (release) =>
    [release.version && `版本 ${release.version}`, release.size, release.updated && `更新于 ${release.updated}`].filter(
      Boolean
    );

  return (
    <div className="min-h-[100svh] bg-cream">
      <div className="mx-auto max-w-4xl px-5 py-12 sm:py-16">
        <button
          type="button"
          onClick={onBack}
          className="mb-8 inline-flex items-center gap-1.5 font-body text-sm font-bold text-jade transition-colors hover:text-jade-dark"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
          返回
        </button>

        <h1 className="font-heading text-3xl font-bold tracking-wider text-ink sm:text-4xl">下载枞阳客户端</h1>
        <p className="mt-3 max-w-2xl font-body text-sm leading-relaxed text-ink-muted">
          客户端与网页版是同一个枞阳，内容实时同步，装上之后不用再开浏览器。
          界面随安装包一起下载到本地，打开更快；登录、聊天等功能仍需联网。
        </p>

        {inWeChat && (
          <div className="mt-7 rounded-2xl border border-gold/30 bg-gold-faint px-5 py-4 font-body text-sm leading-relaxed text-ink-muted">
            微信内无法直接下载安装包。请点右上角 <span className="font-bold text-ink">⋯</span> 选择「在浏览器打开」，再回到本页下载。
          </div>
        )}

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <DownloadCard
            icon={<WindowsIcon />}
            title="Windows 版"
            subtitle={isWindows() ? '适合你当前的电脑' : '适用于 Windows 10 / 11'}
            meta={metaOf(releases.windows)}
            action={actionFor('windows', '下载安装包')}
            notes={[
              '下载后双击安装，可自选安装位置，装完桌面和开始菜单都有图标。',
              '安装包没有代码签名，Windows 可能提示「已保护你的电脑」，点「更多信息 → 仍要运行」即可。',
              '卸载走「设置 → 应用」，和普通软件一样。',
            ]}
          />

          <DownloadCard
            icon={<AndroidIcon />}
            title="Android 版"
            subtitle={isAndroid() ? '适合你当前的手机' : '适用于 Android 手机与平板'}
            meta={metaOf(releases.android)}
            action={actionFor('android', '下载 APK')}
            notes={[
              '国内应用商店暂未上架，请直接安装这个 APK 包。',
              '首次安装需要在系统里允许「安装未知来源应用」。',
              '若手机管家拦截，选择「继续安装」即可。',
            ]}
          />
        </div>

        <p className="mt-10 font-body text-xs leading-relaxed text-ink-muted/70">
          iPhone / iPad 暂无客户端，可以在 Safari 中打开本站，点分享按钮选择「添加到主屏幕」，效果与客户端接近。
        </p>
      </div>
    </div>
  );
}
