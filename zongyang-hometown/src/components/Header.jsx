import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { fileToAvatarDataUrl } from '../utils/avatarImage';
import { isDesktopApp } from '../utils/platform';
import { navigate } from '../utils/router';
import { authHeaders } from '../utils/apiClient';
// 和 server.js 共用 data/townPrefixes.json，见 src/AuthPage.jsx
import townPrefixes from '../../data/townPrefixes.json';

const TOWNS = townPrefixes.towns;

/** 昵称存的是「钱桥-张三」，编辑框里只放正文，前缀交给下拉。老账号没有 town，整串就是正文。 */
const nicknameBodyOf = (user) => {
  const full = String(user?.nickname || '');
  const prefix = user?.town ? `${user.town}-` : '';
  return prefix && full.startsWith(prefix) ? full.slice(prefix.length) : full;
};

const discoverLinks = [
  { label: '乡镇地图', section: 'map' },
  { label: '人文历史', section: 'culture' },
  { label: '自然风景', section: 'scenery' },
  { label: '主要宗族', section: 'clans' },
  { label: '枞阳方言', section: 'dialect' },
];

// VIP 头像描边参照 Google 会员（Google One）：品牌四色的圆环 + 一圈白色留白，
// 不再用会转色相的彩虹渐变。
const GOOGLE_MEMBER_RING =
  'conic-gradient(from 300deg at 50% 50%, #ea4335 0deg, #fbbc05 90deg, #34a853 180deg, #4285f4 270deg, #ea4335 360deg)';

function userInitial(user) {
  return String(user?.nickname || user?.email || '枞').trim().slice(0, 1).toUpperCase();
}

function Avatar({ user, atTop, className = '' }) {
  const isVip = user?.isVip;
  const inner = (
    <div
      className={`h-11 w-11 shrink-0 overflow-hidden shadow-sm transition-all duration-300 ${
        isVip
          ? 'rounded-full'
          : `rounded-none border-2 ${atTop ? 'border-[#f1cf55]/70' : 'border-white'}`
      }`}
    >
      {user?.avatarUrl ? (
        <img src={user.avatarUrl} alt={user.nickname || '用户头像'} className="h-full w-full object-cover" />
      ) : (
        <div className={`flex h-full w-full items-center justify-center font-black ${isVip ? 'bg-[#1b1b1b] text-white' : 'bg-jade text-white'}`}>
          {userInitial(user)}
        </div>
      )}
    </div>
  );

  if (!isVip) return <div className={`shrink-0 ${className}`}>{inner}</div>;

  return (
    <div
      className={`shrink-0 rounded-full p-[2.5px] shadow-md ${className}`}
      style={{ background: GOOGLE_MEMBER_RING }}
      title="VIP 会员"
    >
      <div className="rounded-full bg-white p-[2px]">
        {inner}
      </div>
    </div>
  );
}

export default function Header({ onNavigate, currentUser, onLogout, onUserUpdate }) {
  const [scrolled, setScrolled] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountView, setAccountView] = useState('menu');
  const [avatarDraft, setAvatarDraft] = useState(currentUser?.avatarUrl || '');
  const [nicknameDraft, setNicknameDraft] = useState(nicknameBodyOf(currentUser));
  const [townDraft, setTownDraft] = useState(currentUser?.townId || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [accountMessage, setAccountMessage] = useState('');
  const [accountError, setAccountError] = useState('');
  const [accountLoading, setAccountLoading] = useState(false);
  const accountRef = useRef(null);
  const atTop = !scrolled;

  const navTextClass = atTop
    ? 'text-[#dfb52f] [text-shadow:0_1px_0_rgba(255,255,255,0.42)] hover:text-[#f1cf55]'
    : 'text-[#1a1a2e] hover:text-[#2d6a4f]';
  const navButtonClass = `relative font-body text-sm font-black tracking-wider antialiased transition-all duration-300 hover:-translate-y-0.5 after:absolute after:left-1/2 after:-bottom-2 after:h-[2px] after:w-0 after:-translate-x-1/2 after:rounded-full after:bg-[#f1cf55] after:shadow-[0_0_4px_rgba(241,207,85,0.24)] after:transition-all after:duration-300 hover:after:w-full ${navTextClass}`;

  // 下载做成描边胶囊，和其余纯文字导航区分开
  const navDownloadClass = `flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 font-body text-sm font-black tracking-wider antialiased transition-all duration-300 hover:-translate-y-0.5 ${
    atTop
      ? 'border-[#dfb52f]/55 text-[#dfb52f] [text-shadow:0_1px_0_rgba(255,255,255,0.42)] hover:border-[#f1cf55] hover:bg-[#f1cf55]/15 hover:text-[#f1cf55]'
      : 'border-[#2d6a4f]/35 text-[#2d6a4f] hover:border-[#2d6a4f] hover:bg-[#2d6a4f]/10'
  }`;

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setAvatarDraft(currentUser?.avatarUrl || '');
  }, [currentUser?.avatarUrl]);

  useEffect(() => {
    setNicknameDraft(nicknameBodyOf(currentUser));
    setTownDraft(currentUser?.townId || '');
  }, [currentUser?.nickname, currentUser?.town, currentUser?.townId]);

  useEffect(() => {
    if (!accountOpen) return undefined;
    const close = (event) => {
      if (accountRef.current && !accountRef.current.contains(event.target)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [accountOpen]);

  const resetAccountState = () => {
    setAccountMessage('');
    setAccountError('');
    setAccountLoading(false);
  };

  const handleNav = (section) => {
    onNavigate?.(section);
  };

  const openAccount = () => {
    resetAccountState();
    setAccountView('menu');
    setAccountOpen((value) => !value);
  };

  const saveAvatar = async (nextAvatar = avatarDraft) => {
    setAccountLoading(true);
    setAccountError('');
    setAccountMessage('');
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: authHeaders(),
        body: JSON.stringify({ avatarUrl: nextAvatar || '' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '头像保存失败');
      onUserUpdate?.(data.user);
      setAvatarDraft(data.user?.avatarUrl || '');
      setAccountMessage(nextAvatar ? '头像已更新' : '头像已清除');
      setAccountView('menu');
    } catch (err) {
      setAccountError(err.message);
    } finally {
      setAccountLoading(false);
    }
  };

  const saveNickname = async () => {
    setAccountLoading(true);
    setAccountError('');
    setAccountMessage('');
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: authHeaders(),
        body: JSON.stringify({ nickname: nicknameDraft, townId: townDraft }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '昵称保存失败');
      onUserUpdate?.(data.user);
      setNicknameDraft(nicknameBodyOf(data.user));
      setTownDraft(data.user?.townId || '');
      setAccountMessage('昵称已更新');
      setAccountView('menu');
    } catch (err) {
      setAccountError(err.message);
    } finally {
      setAccountLoading(false);
    }
  };

  const handleAvatarFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setAccountError('');
    setAccountMessage('');
    try {
      const dataUrl = await fileToAvatarDataUrl(file);
      setAvatarDraft(dataUrl);
      await saveAvatar(dataUrl);
    } catch (err) {
      setAccountError(err.message);
    } finally {
      event.target.value = '';
    }
  };

  const changePassword = async () => {
    if (newPassword !== confirmPassword) {
      setAccountError('两次输入的新密码不一致');
      return;
    }

    setAccountLoading(true);
    setAccountError('');
    setAccountMessage('');
    try {
      const res = await fetch('/api/auth/password', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: authHeaders(),
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '密码修改失败');
      onUserUpdate?.(data.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setAccountMessage('密码已修改');
      setAccountView('menu');
    } catch (err) {
      setAccountError(err.message);
    } finally {
      setAccountLoading(false);
    }
  };

  const switchAccount = () => {
    setAccountOpen(false);
    onLogout?.();
  };

  const accountPanel = currentUser && (
    <AnimatePresence>
      {accountOpen && (
        <motion.div
          initial={{ opacity: 0, y: -8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.98 }}
          className="fixed left-3 right-3 top-[calc(var(--app-header-h)+0.25rem)] z-[1200] max-h-[calc(100dvh-var(--app-header-h)-1.5rem)] overflow-y-auto rounded-2xl border border-white/70 bg-[#fffaf0]/95 p-4 text-left shadow-2xl backdrop-blur-xl md:absolute md:left-auto md:right-0 md:top-14 md:max-h-[75vh] md:w-[330px]"
        >
          <div className="flex items-center gap-3 border-b border-[#e6d6ae] pb-3">
            <Avatar user={currentUser} atTop={false} />
            <div className="min-w-0">
              <div className="truncate text-base font-black text-ink">{currentUser.nickname}</div>
              <div className="truncate text-xs font-bold text-ink-muted">{currentUser.email}</div>
              <div className="text-xs font-bold text-jade">枞川号 {currentUser.zongchuanId}</div>
            </div>
          </div>

          {accountView === 'menu' && (
            <div className="mt-3 space-y-2">
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-transparent px-3 py-3 text-sm font-black text-ink transition hover:border-[#d6b24a]/40 hover:bg-white/70">
                <span>更改头像</span>
                <span className="text-lg">›</span>
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={handleAvatarFile} />
              </label>
              <button
                onClick={() => {
                  resetAccountState();
                  setAccountView('avatar');
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-sm font-black text-ink transition hover:bg-white/70"
              >
                <span>使用图片链接</span>
                <span className="text-lg">›</span>
              </button>
              <button
                onClick={() => {
                  resetAccountState();
                  setNicknameDraft(nicknameBodyOf(currentUser));
                  setTownDraft(currentUser?.townId || '');
                  setAccountView('nickname');
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-sm font-black text-ink transition hover:bg-white/70"
              >
                <span>更改昵称</span>
                <span className="text-lg">›</span>
              </button>
              <button
                onClick={() => {
                  resetAccountState();
                  setAccountOpen(false);
                  setAccountView('menu');
                  navigate('/personality');
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-3 text-left text-sm font-black text-ink transition hover:bg-white/70"
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    个性
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] text-amber-700">VIP</span>
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] font-bold text-ink-muted">
                    字体 · 背景板 · 气泡颜色
                  </span>
                </span>
                <span className="text-lg">›</span>
              </button>
              <button
                onClick={() => {
                  resetAccountState();
                  setAccountView('password');
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-sm font-black text-ink transition hover:bg-white/70"
              >
                <span>更改密码</span>
                <span className="text-lg">›</span>
              </button>
              <button onClick={switchAccount} className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-sm font-black text-[#9a3412] transition hover:bg-orange-50">
                <span>更换账号</span>
                <span className="text-lg">›</span>
              </button>
            </div>
          )}

          {accountView === 'nickname' && (
            <div className="mt-3 space-y-3">
              <button onClick={() => setAccountView('menu')} className="text-xs font-black text-jade">返回</button>
              <div className="text-sm font-black text-ink">所在乡镇</div>
              <select
                value={townDraft}
                onChange={(event) => setTownDraft(event.target.value)}
                className="w-full rounded-xl border border-[#d6b24a]/50 bg-white/75 px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-[#d6b24a]/30"
              >
                <option value="">请选择乡镇</option>
                {TOWNS.map((town) => (
                  <option key={town.id} value={town.id}>{town.name}</option>
                ))}
              </select>

              <div className="text-sm font-black text-ink">新的昵称</div>
              <div className="flex items-center gap-2">
                <span className="shrink-0 rounded-xl bg-jade/10 px-3 py-3 text-sm font-black text-jade">
                  {TOWNS.find((town) => town.id === townDraft)?.prefix || '乡镇'}-
                </span>
                <input
                  value={nicknameDraft}
                  /* 前缀来自上面的下拉，正文里不能再出现分隔符；按码点截断避免劈开 emoji */
                  onChange={(event) => setNicknameDraft([...event.target.value.replace(/-/g, '')].slice(0, 12).join(''))}
                  onKeyDown={(event) => event.key === 'Enter' && saveNickname()}
                  placeholder="请输入昵称（最多12字）"
                  className="w-full rounded-xl border border-[#d6b24a]/50 bg-white/75 px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-[#d6b24a]/30"
                />
              </div>
              <button disabled={accountLoading} onClick={saveNickname} className="w-full rounded-xl bg-jade px-3 py-3 text-sm font-black text-white disabled:opacity-60">
                保存昵称
              </button>
            </div>
          )}

          {accountView === 'avatar' && (
            <div className="mt-3 space-y-3">
              <button onClick={() => setAccountView('menu')} className="text-xs font-black text-jade">返回</button>
              <div className="text-sm font-black text-ink">头像图片链接</div>
              <input
                value={avatarDraft}
                onChange={(event) => setAvatarDraft(event.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-[#d6b24a]/50 bg-white/75 px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-[#d6b24a]/30"
              />
              <div className="grid grid-cols-2 gap-2">
                <button disabled={accountLoading} onClick={() => saveAvatar()} className="rounded-xl bg-jade px-3 py-3 text-sm font-black text-white disabled:opacity-60">
                  保存头像
                </button>
                <button disabled={accountLoading} onClick={() => saveAvatar('')} className="rounded-xl border border-red-100 bg-red-50 px-3 py-3 text-sm font-black text-red-700 disabled:opacity-60">
                  清除头像
                </button>
              </div>
            </div>
          )}

          {accountView === 'password' && (
            <div className="mt-3 space-y-3">
              <button onClick={() => setAccountView('menu')} className="text-xs font-black text-jade">返回</button>
              <input
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                type="password"
                placeholder="当前密码"
                className="w-full rounded-xl border border-[#d6b24a]/50 bg-white/75 px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-[#d6b24a]/30"
              />
              <input
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                type="password"
                placeholder="新密码"
                className="w-full rounded-xl border border-[#d6b24a]/50 bg-white/75 px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-[#d6b24a]/30"
              />
              <input
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                type="password"
                placeholder="确认新密码"
                className="w-full rounded-xl border border-[#d6b24a]/50 bg-white/75 px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-[#d6b24a]/30"
              />
              <button disabled={accountLoading} onClick={changePassword} className="w-full rounded-xl bg-jade px-3 py-3 text-sm font-black text-white disabled:opacity-60">
                保存新密码
              </button>
            </div>
          )}

          {accountMessage && <div className="mt-3 rounded-xl border border-green-100 bg-green-50 px-3 py-2 text-xs font-bold text-green-700">{accountMessage}</div>}
          {accountError && <div className="mt-3 rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">{accountError}</div>}
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <header
      className={`fixed left-0 right-0 top-0 z-[1000] h-[var(--app-header-h)] pt-[env(safe-area-inset-top)] transition-all duration-300 ${
        scrolled
          ? 'border-b border-[#c9a227]/20 bg-[#f5f0e8]/95 shadow-sm backdrop-blur-md'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-5 md:px-6 lg:px-10">
        <button
          onClick={() => handleNav('home')}
          className={`select-none font-heading text-xl font-black tracking-wider transition-all duration-300 hover:-translate-y-0.5 ${
            atTop
              ? 'text-[#dfb52f] [text-shadow:0_1px_0_rgba(255,255,255,0.42)] hover:text-[#f1cf55]'
              : 'text-[#2d6a4f] hover:text-[#52b788]'
          }`}
        >
          枞阳
        </button>

        <nav className="hidden items-center gap-4 lg:gap-6 md:flex">
          <button onClick={() => handleNav('home')} className={navButtonClass}>首页</button>
          {discoverLinks.map((link) => (
            <button key={link.section} onClick={() => handleNav(link.section)} className={navButtonClass}>
              {link.label}
            </button>
          ))}
          <button onClick={() => handleNav('chat')} className={navButtonClass}>聊天</button>
          <button onClick={() => handleNav('shiqu')} className={navButtonClass}>拾趣</button>
          <button onClick={() => handleNav('about')} className={navButtonClass}>关于</button>
          {!isDesktopApp() && (
            <button onClick={() => handleNav('download')} className={navDownloadClass} aria-label="下载客户端">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3.75v10.5m0 0l-3.75-3.75M12 14.25l3.75-3.75M4.5 17.25v1.5a1.5 1.5 0 001.5 1.5h12a1.5 1.5 0 001.5-1.5v-1.5" />
              </svg>
              下载
            </button>
          )}
        </nav>

        <div className="flex items-center gap-3">
          {/* 内容页现在不拦人了，所以未登录时得有个明显的入口 */}
          {!currentUser && (
            <button
              onClick={() => handleNav('chat')}
              className={`whitespace-nowrap rounded-full border px-4 py-1.5 font-body text-sm font-black tracking-wider antialiased transition-all duration-300 hover:-translate-y-0.5 ${
                atTop
                  ? 'border-[#dfb52f]/55 text-[#dfb52f] [text-shadow:0_1px_0_rgba(255,255,255,0.42)] hover:border-[#f1cf55] hover:bg-[#f1cf55]/15 hover:text-[#f1cf55]'
                  : 'border-[#2d6a4f]/35 text-[#2d6a4f] hover:border-[#2d6a4f] hover:bg-[#2d6a4f]/10'
              }`}
            >
              登录 / 注册
            </button>
          )}

          {currentUser && (
            <div className="relative" ref={accountRef}>
              <button onClick={openAccount} className="flex items-center gap-3 rounded-xl p-1 transition hover:bg-white/15" aria-label="打开账户设置">
                <div className="hidden text-right leading-tight md:block">
                  <div className={`max-w-[140px] truncate text-sm font-black antialiased ${atTop ? 'text-[#dfb52f] [text-shadow:0_1px_0_rgba(255,255,255,0.42)]' : 'text-ink'}`}>
                    {currentUser.nickname}
                  </div>
                  <div className={`text-[11px] font-bold antialiased ${atTop ? 'text-[#d6ad2a] [text-shadow:0_1px_0_rgba(255,255,255,0.38)]' : 'text-ink-muted'}`}>
                    枞川号 {currentUser.zongchuanId}
                  </div>
                </div>
                <Avatar user={currentUser} atTop={atTop} />
              </button>
              {accountPanel}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
