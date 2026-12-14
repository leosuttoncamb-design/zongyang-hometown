import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CHAT_BACKGROUND_GROUPS,
  CHAT_BACKGROUND_OPTIONS,
  CHAT_FONT_GROUPS,
  CHAT_FONT_OPTIONS,
  DEFAULT_CHAT_STYLE,
  chatBackgroundCredit,
  chatBackgroundMeta,
  chatBackgroundSrc,
  chatFontFamily,
  isFontAvailable,
  normalizeChatStyleDraft,
} from '../utils/chatPersonalization';
import { fileToAvatarDataUrl } from '../utils/avatarImage';
import { navigate } from '../utils/router';
import { authHeaders } from '../utils/apiClient';

const CARD = 'rounded-2xl border border-white/80 bg-white/80 p-5 shadow-sm';
const VIP_CHIP = 'rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-700';
const FREE_CHIP = 'rounded-full bg-jade/10 px-2 py-0.5 text-[10px] font-black text-jade';

function userInitial(user) {
  return String(user?.nickname || user?.email || '枞').trim().slice(0, 1).toUpperCase();
}

export default function PersonalityPage({ currentUser, onUserUpdate }) {
  const isVip = Boolean(currentUser?.isVip);

  const [styleDraft, setStyleDraft] = useState(() => normalizeChatStyleDraft(currentUser?.chatStyle));
  const [fontQuery, setFontQuery] = useState('');
  const [hideMissingFonts, setHideMissingFonts] = useState(true);
  const [nicknameDraft, setNicknameDraft] = useState(currentUser?.nickname || '');
  const [avatarUrlDraft, setAvatarUrlDraft] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    setStyleDraft(normalizeChatStyleDraft(currentUser?.chatStyle));
  }, [currentUser?.chatStyle]);

  useEffect(() => {
    setNicknameDraft(currentUser?.nickname || '');
  }, [currentUser?.nickname]);

  const selectedBackground = chatBackgroundMeta(styleDraft.backgroundId);
  const selectedFont = CHAT_FONT_OPTIONS.find((item) => item.value === styleDraft.fontFamily) || CHAT_FONT_OPTIONS[0];

  // 字体可用性只跟当前设备有关，算一次就够了。
  const fontAvailability = useMemo(() => {
    const map = new Map();
    for (const font of CHAT_FONT_OPTIONS) map.set(font.value, isFontAvailable(font.family));
    return map;
  }, []);

  const missingFontCount = useMemo(
    () => CHAT_FONT_OPTIONS.filter((font) => !fontAvailability.get(font.value)).length,
    [fontAvailability]
  );

  const fontGroups = useMemo(() => {
    const query = fontQuery.trim().toLowerCase();
    const matched = CHAT_FONT_OPTIONS.filter((font) => {
      // 已经选中的字体永远留在列表里，否则会看不到自己当前用的是哪一个。
      const selected = font.value === styleDraft.fontFamily;
      if (!selected && hideMissingFonts && !fontAvailability.get(font.value)) return false;
      if (!query) return true;
      return selected
        || font.label.toLowerCase().includes(query)
        || font.value.toLowerCase().includes(query);
    });

    return CHAT_FONT_GROUPS
      .map((group) => ({ group, fonts: matched.filter((font) => font.group === group) }))
      .filter((entry) => entry.fonts.length > 0);
  }, [fontQuery, hideMissingFonts, fontAvailability, styleDraft.fontFamily]);

  const backgroundGroups = useMemo(() => (
    CHAT_BACKGROUND_GROUPS
      .map((group) => ({ group, items: CHAT_BACKGROUND_OPTIONS.filter((item) => item.group === group) }))
      .filter((entry) => entry.items.length > 0)
  ), []);

  const updateStyle = (key, value) => {
    setStyleDraft((style) => ({ ...style, [key]: value }));
    setMessage('');
    setError('');
  };

  const patchProfile = async (body, successMessage) => {
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '保存失败');
      onUserUpdate?.(data.user);
      setMessage(successMessage);
      return data.user;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const saveStyle = async (nextStyle = styleDraft) => {
    if (!isVip) {
      setError('当前账号不是 VIP，不能保存聊天装扮');
      return;
    }
    const user = await patchProfile({ chatStyle: normalizeChatStyleDraft(nextStyle) }, '聊天装扮已保存');
    if (user) setStyleDraft(normalizeChatStyleDraft(user.chatStyle));
  };

  const resetStyle = () => {
    setStyleDraft(DEFAULT_CHAT_STYLE);
    saveStyle(DEFAULT_CHAT_STYLE);
  };

  const saveNickname = async () => {
    const nickname = nicknameDraft.trim();
    if (!nickname) {
      setError('昵称不能为空');
      return;
    }
    const user = await patchProfile({ nickname }, '昵称已更新');
    if (user) setNicknameDraft(user.nickname || '');
  };

  const saveAvatar = async (nextAvatar) => {
    const user = await patchProfile({ avatarUrl: nextAvatar || '' }, nextAvatar ? '头像已更新' : '头像已清除');
    if (user) setAvatarUrlDraft('');
  };

  const handleAvatarFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setMessage('');
    setError('');
    try {
      await saveAvatar(await fileToAvatarDataUrl(file));
    } catch (err) {
      setError(err.message);
    } finally {
      event.target.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f4ee] px-4 pb-16 pt-[calc(var(--app-header-h)+1rem)] md:px-8 md:pt-24">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <div className={`mb-2 inline-flex rounded-full border px-4 py-1 text-xs font-black ${
              isVip ? 'border-[#d6b24a]/40 bg-white/70 text-jade' : 'border-gray-200 bg-white/70 text-ink-muted'
            }`}>
              {isVip ? 'VIP 会员' : '普通用户'}
            </div>
            <h1 className="text-3xl font-black text-ink md:text-5xl">个性装扮</h1>
            <p className="mt-2 text-sm font-bold text-ink-muted">
              {currentUser?.nickname} · 枞川号 {currentUser?.zongchuanId}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => { navigate('/chat'); }}
              className="rounded-xl border border-jade/20 bg-white px-5 py-3 text-sm font-black text-jade shadow-sm transition hover:bg-jade/10"
            >
              返回聊天
            </button>
            <button
              type="button"
              disabled={saving || !isVip}
              onClick={() => saveStyle()}
              className="rounded-xl bg-jade px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-jade-dark disabled:bg-gray-300"
            >
              保存装扮
            </button>
          </div>
        </div>

        {(message || error) && (
          <div className={`mb-5 rounded-2xl border px-5 py-4 text-sm font-bold ${error ? 'border-red-100 bg-red-50 text-red-700' : 'border-green-100 bg-green-50 text-green-700'}`}>
            {error || message}
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_440px]">
          <div className="space-y-6">
            {/* —— 所有用户都能改：头像、昵称 —— */}
            <section className={CARD}>
              <div className="mb-4 flex items-center gap-2">
                <h2 className="text-xl font-black text-ink">头像与昵称</h2>
                <span className={FREE_CHIP}>所有用户</span>
              </div>

              <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <div className="flex flex-col items-center gap-3">
                  <div className="h-24 w-24 overflow-hidden rounded-full border-4 border-white shadow-md">
                    {currentUser?.avatarUrl ? (
                      <img src={currentUser.avatarUrl} alt="当前头像" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-jade text-3xl font-black text-white">
                        {userInitial(currentUser)}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-xl bg-jade px-4 py-2 text-xs font-black text-white transition hover:bg-jade-dark disabled:bg-gray-300"
                    >
                      上传图片
                    </button>
                    <button
                      type="button"
                      disabled={saving || !currentUser?.avatarUrl}
                      onClick={() => saveAvatar('')}
                      className="rounded-xl border border-red-100 bg-red-50 px-4 py-2 text-xs font-black text-red-700 transition disabled:opacity-50"
                    >
                      清除
                    </button>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={handleAvatarFile}
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-4">
                  <label className="block">
                    <span className="mb-2 block text-sm font-black text-ink">昵称</span>
                    <div className="flex gap-2">
                      <input
                        value={nicknameDraft}
                        onChange={(event) => setNicknameDraft(event.target.value.slice(0, 24))}
                        onKeyDown={(event) => event.key === 'Enter' && saveNickname()}
                        placeholder="请输入昵称"
                        maxLength={24}
                        className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold outline-none focus:border-jade"
                      />
                      <button
                        type="button"
                        disabled={saving}
                        onClick={saveNickname}
                        className="shrink-0 rounded-xl bg-jade px-4 py-3 text-sm font-black text-white transition hover:bg-jade-dark disabled:bg-gray-300"
                      >
                        保存
                      </button>
                    </div>
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm font-black text-ink">或使用图片链接</span>
                    <div className="flex gap-2">
                      <input
                        value={avatarUrlDraft}
                        onChange={(event) => setAvatarUrlDraft(event.target.value)}
                        placeholder="https://..."
                        className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-jade"
                      />
                      <button
                        type="button"
                        disabled={saving || !avatarUrlDraft.trim()}
                        onClick={() => saveAvatar(avatarUrlDraft.trim())}
                        className="shrink-0 rounded-xl bg-jade px-4 py-3 text-sm font-black text-white transition hover:bg-jade-dark disabled:bg-gray-300"
                      >
                        保存
                      </button>
                    </div>
                  </label>
                </div>
              </div>
            </section>

            {!isVip && (
              <div className="rounded-2xl border border-amber-100 bg-amber-50 px-5 py-4 text-sm font-bold text-amber-700">
                下面的<strong className="mx-1">字体、背景板、气泡颜色</strong>是 VIP 专属。
                当前账号可以随意预览，但保存时会被拒绝。
              </div>
            )}

            {/* —— VIP 专属：颜色 / 字体 / 背景板 —— */}
            <section className={CARD}>
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-black text-ink">气泡颜色</h2>
                  <span className={VIP_CHIP}>VIP</span>
                </div>
                <button
                  type="button"
                  onClick={resetStyle}
                  disabled={saving || !isVip}
                  className="rounded-xl border border-[#d6b24a]/40 bg-white px-4 py-2 text-xs font-black text-ink transition hover:bg-[#fff8df] disabled:opacity-50"
                >
                  恢复默认
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ['bubbleColor', '聊天框颜色'],
                  ['textColor', '字体颜色'],
                  ['borderColor', '边框颜色'],
                ].map(([key, label]) => (
                  <label key={key} className="rounded-2xl border border-gray-100 bg-[#fbfaf7] p-4">
                    <span className="mb-3 block text-sm font-black text-ink">{label}</span>
                    <div className="flex items-center gap-3">
                      <input
                        type="color"
                        value={styleDraft[key]}
                        onChange={(event) => updateStyle(key, event.target.value)}
                        className="h-12 w-16 cursor-pointer rounded-xl border border-gray-200 bg-transparent p-1"
                      />
                      <input
                        value={styleDraft[key]}
                        onChange={(event) => updateStyle(key, event.target.value)}
                        className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3 py-3 font-mono text-sm outline-none focus:border-jade"
                      />
                    </div>
                  </label>
                ))}
              </div>
            </section>

            <section className={CARD}>
              <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-black text-ink">字体</h2>
                  <span className={VIP_CHIP}>VIP</span>
                  <span className="text-xs font-bold text-ink-muted">共 {CHAT_FONT_OPTIONS.length} 款</span>
                </div>
                <input
                  value={fontQuery}
                  onChange={(event) => setFontQuery(event.target.value)}
                  placeholder="搜索字体"
                  className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold outline-none focus:border-jade md:w-72"
                />
              </div>

              {missingFontCount > 0 && (
                <label className="mb-4 flex cursor-pointer items-center gap-2 text-xs font-bold text-ink-muted">
                  <input
                    type="checkbox"
                    checked={hideMissingFonts}
                    onChange={(event) => setHideMissingFonts(event.target.checked)}
                    className="h-4 w-4 accent-[#2d6a4f]"
                  />
                  只显示本机装了的字体（当前设备缺 {missingFontCount} 款，选了也看不出效果）
                </label>
              )}

              <div className="max-h-[460px] space-y-5 overflow-y-auto pr-1">
                {fontGroups.map(({ group, fonts }) => (
                  <div key={group}>
                    <div className="mb-2 text-xs font-black tracking-wider text-ink-muted">{group}</div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {fonts.map((font) => {
                        const active = styleDraft.fontFamily === font.value;
                        const available = fontAvailability.get(font.value);
                        return (
                          <button
                            type="button"
                            key={font.value}
                            onClick={() => updateStyle('fontFamily', font.value)}
                            className={`rounded-2xl border p-4 text-left transition ${
                              active
                                ? 'border-[#d6b24a] bg-[#fff8df] ring-2 ring-[#d6b24a]/25'
                                : 'border-gray-100 bg-[#fbfaf7] hover:border-jade/30'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-lg text-ink" style={{ fontFamily: font.family }}>
                                {font.label}
                              </span>
                              {!available && (
                                <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-black text-gray-500">
                                  本机没有
                                </span>
                              )}
                            </div>
                            <div className="mt-2 truncate text-xs font-bold text-ink-muted" style={{ fontFamily: font.family }}>
                              枞阳山水人文
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {fontGroups.length === 0 && (
                  <div className="rounded-2xl border border-gray-100 bg-[#fbfaf7] px-4 py-6 text-center text-sm font-bold text-ink-muted">
                    没有匹配的字体
                  </div>
                )}
              </div>
            </section>

            <section className={CARD}>
              <div className="mb-4 flex items-center gap-2">
                <h2 className="text-xl font-black text-ink">聊天背景板</h2>
                <span className={VIP_CHIP}>VIP</span>
              </div>
              <div className="space-y-6">
                {backgroundGroups.map(({ group, items }) => (
                  <div key={group}>
                    <div className="mb-3 text-xs font-black tracking-wider text-ink-muted">
                      {group}
                      {group === '枞阳实景' && (
                        <span className="ml-2 font-bold">图片取自本站「自然风景」，均为枞阳境内实景</span>
                      )}
                      {group === '徽风皖韵' && (
                        <span className="ml-2 font-bold">皖南开放授权照片，非枞阳境内</span>
                      )}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {items.map((background) => {
                        const active = styleDraft.backgroundId === background.value;
                        const credit = chatBackgroundCredit(background);
                        return (
                          <button
                            key={background.value}
                            type="button"
                            onClick={() => updateStyle('backgroundId', background.value)}
                            className={`overflow-hidden rounded-2xl border text-left shadow-sm transition ${
                              active
                                ? 'border-[#d6b24a] ring-4 ring-[#d6b24a]/25'
                                : 'border-white hover:border-jade/40'
                            }`}
                          >
                            <div className="h-32 bg-cover bg-center" style={{ backgroundImage: `url(${background.src})` }} />
                            <div className="bg-white px-4 py-3">
                              <div className="truncate font-black text-ink">{background.label}</div>
                              {background.spot && (
                                <div className="mt-0.5 truncate text-xs font-bold text-jade">{background.spot}</div>
                              )}
                              {credit && (
                                <div className="mt-1 truncate text-xs font-bold text-ink-muted">{credit}</div>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs font-bold text-ink-muted">
                所有照片均标注来源，如涉版权请联系站主删除。
              </p>
            </section>
          </div>

          <aside className="xl:sticky xl:top-24 xl:self-start">
            <section className="overflow-hidden rounded-3xl border border-white/80 bg-white shadow-xl">
              <div className="border-b border-gray-100 px-5 py-4">
                <div className="font-black text-ink">实时预览</div>
                <div className="mt-1 text-xs font-bold text-ink-muted">{selectedFont.label} · {selectedBackground.label}</div>
              </div>
              <div
                className="min-h-[520px] space-y-4 bg-cover bg-center p-5"
                style={{
                  backgroundImage: `linear-gradient(rgba(251,250,247,0.62), rgba(251,250,247,0.62)), url(${chatBackgroundSrc(styleDraft.backgroundId)})`,
                }}
              >
                <div className="max-w-[72%] rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 shadow-sm">
                  <div>这边是好友发来的消息</div>
                  <div className="mt-1 text-[10px] text-gray-400">05/28 10:18</div>
                </div>
                <div
                  className="ml-auto max-w-[78%] rounded-2xl border px-4 py-3 text-sm leading-relaxed shadow-sm"
                  style={{
                    backgroundColor: styleDraft.bubbleColor,
                    color: styleDraft.textColor,
                    borderColor: styleDraft.borderColor,
                    fontFamily: chatFontFamily(styleDraft.fontFamily),
                  }}
                >
                  <div className="whitespace-pre-wrap break-words">我设置了新的 VIP 聊天气泡和背景板。</div>
                  <div className="mt-1 text-[10px]" style={{ color: styleDraft.textColor, opacity: 0.72 }}>05/28 10:20</div>
                </div>
                <div
                  className="ml-auto max-w-[70%] rounded-2xl border px-4 py-3 text-sm leading-relaxed shadow-sm"
                  style={{
                    backgroundColor: styleDraft.bubbleColor,
                    color: styleDraft.textColor,
                    borderColor: styleDraft.borderColor,
                    fontFamily: chatFontFamily(styleDraft.fontFamily),
                  }}
                >
                  <div>枞阳山水人文，换个字体看看。</div>
                  <div className="mt-1 text-[10px]" style={{ color: styleDraft.textColor, opacity: 0.72 }}>05/28 10:21</div>
                </div>
              </div>
              {(selectedBackground.spot || chatBackgroundCredit(selectedBackground)) && (
                <div className="border-t border-gray-100 px-5 py-3 text-xs font-bold text-ink-muted">
                  {selectedBackground.spot && <span className="mr-2 text-jade">{selectedBackground.spot}</span>}
                  图片来源：
                  {selectedBackground.source ? (
                    <a href={selectedBackground.source} target="_blank" rel="noreferrer" className="ml-1 text-jade underline">
                      {chatBackgroundCredit(selectedBackground)}
                    </a>
                  ) : (
                    <span className="ml-1">{chatBackgroundCredit(selectedBackground)}</span>
                  )}
                </div>
              )}
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
