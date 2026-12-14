import React, { useState } from 'react';
import { canUseOAuth, isAndroidApp, isDesktopApp, isWeChat } from './utils/platform';
import { createPkcePair } from './utils/oauthHandoff';
import { navigate } from './utils/router';
import { setSessionToken } from './utils/apiClient';
// 乡镇名单和 server.js 读的是同一份 data/townPrefixes.json，不需要两边手工同步
import townPrefixes from '../data/townPrefixes.json';

const TOWNS = townPrefixes.towns;

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.29h6.47c-.28 1.5-1.13 2.77-2.4 3.62v3.01h3.89c2.27-2.09 3.53-5.17 3.53-8.65z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.89-3.01c-1.08.72-2.46 1.15-4.04 1.15-3.13 0-5.78-2.11-6.73-4.96h-4v3.1C3.24 21.29 7.29 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.27A7.17 7.17 0 0 1 4.89 12c0-.78.14-1.55.38-2.27v-3.1h-4A11.94 11.94 0 0 0 0 12c0 1.94.46 3.76 1.27 5.37l4-3.1z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0 7.29 0 3.24 2.71 1.27 6.63l4 3.1C6.22 6.88 8.87 4.77 12 4.77z" />
    </svg>
  );
}

function GithubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path fill="currentColor" d="M12 .5C5.73.5 1 5.23 1 11.5c0 4.86 3.15 8.98 7.52 10.43.55.1.75-.24.75-.53 0-.26-.01-1.13-.02-2.05-3.06.66-3.71-1.3-3.71-1.3-.5-1.27-1.22-1.6-1.22-1.6-.99-.68.08-.67.08-.67 1.1.08 1.68 1.13 1.68 1.13.98 1.67 2.57 1.19 3.2.91.1-.71.38-1.19.69-1.46-2.44-.28-5.01-1.22-5.01-5.43 0-1.2.43-2.18 1.13-2.95-.11-.28-.49-1.4.11-2.91 0 0 .92-.29 3.02 1.13.88-.24 1.82-.37 2.75-.37.93 0 1.87.13 2.75.37 2.09-1.42 3.01-1.13 3.01-1.13.6 1.51.22 2.63.11 2.91.7.77 1.13 1.75 1.13 2.95 0 4.22-2.57 5.15-5.02 5.42.39.34.74 1.01.74 2.04 0 1.47-.01 2.65-.01 3.01 0 .29.2.64.76.53A10.98 10.98 0 0 0 23 11.5C23 5.23 18.27.5 12 .5z" />
    </svg>
  );
}

const inputClass = 'w-full border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-800 outline-none focus:border-[#2d6a4f] focus:ring-2 focus:ring-[#2d6a4f]/20 bg-white placeholder:text-gray-400 transition';

export default function AuthPage({ onAuthSuccess, hint, onBack }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [townId, setTownId] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [codeNotice, setCodeNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);

  const isRegister = mode === 'register';
  const oauthAvailable = canUseOAuth();
  const selectedTown = TOWNS.find((town) => town.id === townId) || null;
  const nicknamePreview = `${selectedTown ? selectedTown.prefix : '乡镇'}-${nickname || '昵称'}`;

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setCodeNotice('');
  };

  const submitEmail = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await fetch(isRegister ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, nickname, townId, verificationCode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '操作失败，请稍后再试');
      setSessionToken(data.token);
      onAuthSuccess?.(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const submitOAuth = async (provider) => {
    setError('');

    // 网页版直接跳走就行。安卓 APP 里这一跳会被壳子丢给系统浏览器
    // （Google 不接受内嵌 WebView 授权），所以要先备好 PKCE：
    // 只把哈希发上去，授权完成后 APP 拿原串把登录态换回自己的 WebView。
    if (!isAndroidApp()) {
      window.location.href = `/api/auth/oauth-start/${provider}`;
      return;
    }

    try {
      const { challenge } = await createPkcePair();
      const q = new URLSearchParams({ client: 'app', challenge });
      window.location.href = `/api/auth/oauth-start/${provider}?${q}`;
    } catch {
      // 极老的 WebView 可能没有 crypto.subtle，退回普通流程总比点了没反应强
      window.location.href = `/api/auth/oauth-start/${provider}`;
    }
  };

  const sendEmailCode = async () => {
    setError('');
    setCodeNotice('');
    setSendingCode(true);
    try {
      const res = await fetch('/api/auth/send-email-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '验证码发送失败');
      setCodeNotice('验证码已发送，请查看邮箱');
    } catch (err) {
      setError(err.message);
    } finally {
      setSendingCode(false);
    }
  };

  return (
    <div className="min-h-[100svh] relative flex items-center justify-center overflow-hidden px-4 py-8 pt-[max(env(safe-area-inset-top),2rem)] pb-[max(env(safe-area-inset-bottom),2rem)]">
      {/* 背景：陈瑶湖畔渔舟晚照（实景） */}
      <div className="absolute inset-0">
        <img
          src="/scenery/chenyao-01.jpg"
          alt=""
          className="w-full h-full object-cover"
          onError={(e) => { e.target.style.display = 'none'; }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0a1f14]/85 via-[#0f2d1e]/70 to-[#1b4332]/90" />
      </div>

      <div className="relative z-10 w-full max-w-sm">
        {/* 顶部品牌 */}
        <div className="text-center mb-5 sm:mb-6">
          <div
            className="text-4xl sm:text-5xl font-black text-white tracking-widest"
            style={{ fontFamily: "'Noto Serif SC', serif", textShadow: '0 2px 16px rgba(0,0,0,0.5)' }}
          >
            枞阳
          </div>
          <p className="text-white/70 text-sm mt-1 tracking-wider">安徽铜陵 · 千年古县</p>
        </div>

        {/* 从需要登录的板块跳进来时，说清楚为什么要登录，并留一条退路 */}
        {hint && (
          <div className="mb-4 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-center backdrop-blur-sm">
            <p className="text-sm leading-relaxed text-white/85">{hint}</p>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="mt-2 text-xs font-bold text-white/60 underline underline-offset-4 transition hover:text-white/90"
              >
                先随便逛逛，不登录
              </button>
            )}
          </div>
        )}

        {/* 卡片 */}
        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden">
          {/* 模式切换标签 */}
          <div className="flex border-b border-gray-100">
            <button
              onClick={() => switchMode('login')}
              className={`flex-1 py-4 text-sm font-black transition-colors border-b-2 ${!isRegister ? 'border-[#2d6a4f] text-[#2d6a4f]' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
            >
              登录
            </button>
            <button
              onClick={() => switchMode('register')}
              className={`flex-1 py-4 text-sm font-black transition-colors border-b-2 ${isRegister ? 'border-[#2d6a4f] text-[#2d6a4f]' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
            >
              注册枞川号
            </button>
          </div>

          <div className="p-5 space-y-3.5 sm:p-6 sm:space-y-4">
            {/* 邮箱（登录时也可以填枞川号）*/}
            <div>
              <label className="block text-xs font-bold text-gray-500 mb-1.5">
                {isRegister ? '邮箱地址' : '邮箱地址 或 枞川号'}
              </label>
              <input
                /* 登录时不能用 type="email"：一个邮箱可以注册多个账号，
                   用枞川号登录是最省事的区分方式，而 email 类型会被浏览器拦掉。
                   注册时仍然强制邮箱格式。 */
                type={isRegister ? 'email' : 'text'}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete={isRegister ? 'email' : 'username'}
                placeholder={isRegister ? '请输入邮箱' : '邮箱或枞川号'}
                className={inputClass}
              />
              {!isRegister && (
                <p className="mt-1 text-xs text-gray-400">
                  一个邮箱下有多个账号时，填枞川号可直接指定
                </p>
              )}
            </div>

            {/* 注册专用：验证码 + 昵称 */}
            {isRegister && (
              <>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-gray-500">邮箱验证码</label>
                    <button
                      type="button"
                      onClick={sendEmailCode}
                      disabled={sendingCode || !email}
                      className="text-xs font-black text-[#2d6a4f] border border-[#2d6a4f]/40 rounded-full px-3 py-1 hover:bg-[#2d6a4f]/5 disabled:opacity-50 transition"
                    >
                      {sendingCode ? '发送中...' : '发送验证码'}
                    </button>
                  </div>
                  <input
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    onKeyDown={(e) => e.key === 'Enter' && submitEmail()}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="6位验证码"
                    className={inputClass}
                  />
                  {codeNotice && <p className="text-xs text-[#2d6a4f] font-bold mt-1">{codeNotice}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1.5">所在乡镇</label>
                  <select value={townId} onChange={(e) => setTownId(e.target.value)} className={inputClass}>
                    <option value="">请选择乡镇</option>
                    {TOWNS.map((town) => (
                      <option key={town.id} value={town.id}>{town.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1.5">昵称</label>
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 rounded-xl bg-[#2d6a4f]/10 px-3 py-3 text-sm font-bold text-[#2d6a4f]">
                      {selectedTown ? selectedTown.prefix : '乡镇'}-
                    </span>
                    <input
                      value={nickname}
                      /* 前缀由乡镇决定，正文里不能再出现分隔符；按码点截断，别把 emoji 劈成两半 */
                      onChange={(e) => setNickname([...e.target.value.replace(/-/g, '')].slice(0, 12).join(''))}
                      type="text"
                      placeholder="你的昵称（最多12字）"
                      className={inputClass}
                    />
                  </div>
                  <p className="mt-1 text-xs text-gray-400">
                    昵称会显示为 <span className="font-bold text-[#2d6a4f]">{nicknamePreview}</span>，前缀请在上方选择
                  </p>
                </div>
              </>
            )}

            {/* 密码 */}
            <div>
              <label className="block text-xs font-bold text-gray-500 mb-1.5">密码</label>
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submitEmail()}
                type="password"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                placeholder="请输入密码"
                className={inputClass}
              />
            </div>

            {/* 错误提示 */}
            {error && (
              <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-600">
                {error}
              </div>
            )}

            {/* 提交按钮 */}
            <button
              onClick={submitEmail}
              disabled={loading}
              className="w-full bg-[#2d6a4f] hover:bg-[#1b4332] text-white font-black text-base py-3.5 rounded-xl shadow-md transition-all hover:-translate-y-0.5 disabled:opacity-60 disabled:translate-y-0"
            >
              {loading ? '处理中...' : isRegister ? '注册枞川号  →' : '登录  →'}
            </button>

            {/* OAuth — 仅登录模式，且当前环境允许（微信与桌面版只能走邮箱） */}
            {!isRegister && !oauthAvailable && (
              <p className="rounded-xl bg-gray-50 px-4 py-2.5 text-center text-xs leading-relaxed text-gray-500">
                {isWeChat()
                  ? '微信内打开时无法使用 Google / GitHub 登录，请用邮箱登录，或点右上角 ⋯ 在浏览器中打开'
                  : '桌面版暂不支持 Google / GitHub 登录，请使用邮箱登录'}
              </p>
            )}

            {!isRegister && oauthAvailable && (
              <>
                <div className="flex items-center gap-3 py-1">
                  <div className="flex-1 h-px bg-gray-200" />
                  <span className="text-gray-400 text-xs font-bold">或</span>
                  <div className="flex-1 h-px bg-gray-200" />
                </div>

                <button
                  onClick={() => submitOAuth('google')}
                  className="w-full flex items-center gap-3 border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-bold text-sm py-3 px-4 rounded-xl transition-all hover:border-gray-300 shadow-sm"
                >
                  <span className="flex items-center justify-center w-6 h-6 shrink-0">
                    <GoogleIcon />
                  </span>
                  <span className="flex-1 text-center">使用 Google 登录</span>
                </button>

                <button
                  onClick={() => submitOAuth('github')}
                  className="w-full flex items-center gap-3 bg-[#24292f] hover:bg-[#1a1e22] text-white font-bold text-sm py-3 px-4 rounded-xl transition-all shadow-sm"
                >
                  <span className="flex items-center justify-center w-6 h-6 shrink-0 text-white">
                    <GithubIcon />
                  </span>
                  <span className="flex-1 text-center">使用 GitHub 登录</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-col items-center gap-3">
          <p className="text-white/40 text-center text-xs">
            首位注册用户枞川号为 12345
          </p>
          {!isDesktopApp() && (
            <button
              type="button"
              onClick={() => { navigate('/download'); }}
              className="rounded-full border border-white/20 px-4 py-1.5 text-xs font-bold text-white/70 transition-colors hover:border-white/40 hover:text-white"
            >
              下载客户端 · Windows / Android
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
