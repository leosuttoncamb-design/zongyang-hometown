import React, { useEffect, useState } from 'react';
import { UserAvatar, ChatAvatar } from './ChatAvatars';
import {
  IcoClose, IcoCopy, IcoDownload, IcoForward, IcoLogout, IcoPencil, IcoPhone, IcoReply, IcoTrash, IcoVideo,
} from './ChatIcons';
import { QUICK_REACTIONS } from './chatApi';

// ─── Message context menu ─────────────────────────────────────────────────────

export function MessageMenu({ target, onClose, onAction, onReact, currentUserId }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!target) return null;
  const { message, rect, mine } = target;
  const canEdit = mine && !message.deletedAt && message.text && !message.attachment;
  const canDelete = mine && !message.deletedAt;

  const actions = [
    { id: 'reply', label: '回复', Icon: IcoReply, show: !message.deletedAt },
    { id: 'copy', label: '复制文字', Icon: IcoCopy, show: Boolean(message.text) && !message.deletedAt },
    { id: 'forward', label: '转发', Icon: IcoForward, show: !message.deletedAt },
    { id: 'download', label: '保存附件', Icon: IcoDownload, show: Boolean(message.attachment) },
    { id: 'edit', label: '编辑', Icon: IcoPencil, show: canEdit },
    { id: 'delete', label: '撤回', Icon: IcoTrash, show: canDelete, danger: true },
  ].filter((item) => item.show);

  // Desktop anchors the menu to the bubble; phones get a bottom sheet.
  const top = rect ? Math.min(rect.bottom + 8, window.innerHeight - 320) : 120;
  const left = rect
    ? Math.max(12, Math.min(mine ? rect.right - 216 : rect.left, window.innerWidth - 228))
    : 12;

  return (
    <div className="fixed inset-0 z-[95]" onClick={onClose}>
      <div className="absolute inset-0 bg-black/25 backdrop-blur-[2px] sm:bg-transparent sm:backdrop-blur-0" />

      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute bottom-0 left-0 right-0 rounded-t-3xl bg-white pb-[max(env(safe-area-inset-bottom),12px)] shadow-2xl sm:bottom-auto sm:left-auto sm:right-auto sm:w-[216px] sm:rounded-2xl sm:border sm:border-black/5 sm:pb-1.5"
        style={typeof window !== 'undefined' && window.innerWidth >= 640 ? { top, left } : undefined}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-black/10 sm:hidden" />

        {!message.deletedAt && (
          <div className="flex items-center justify-around gap-1 border-b border-black/5 px-2 py-2.5 sm:px-1.5 sm:py-1.5">
            {QUICK_REACTIONS.map((emoji) => {
              const active = message.reactions?.some((r) => r.emoji === emoji && r.userIds.includes(currentUserId));
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => { onReact(message.id, emoji); onClose(); }}
                  className={`flex h-10 w-10 items-center justify-center rounded-full text-[22px] transition active:scale-90 sm:h-8 sm:w-8 sm:text-lg ${
                    active ? 'bg-jade/15' : 'hover:bg-black/[0.05]'
                  }`}
                >
                  {emoji}
                </button>
              );
            })}
          </div>
        )}

        <div className="py-1">
          {actions.map(({ id, label, Icon, danger }) => (
            <button
              key={id}
              type="button"
              onClick={() => { onAction(id, message); onClose(); }}
              className={`flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-semibold transition sm:px-3.5 sm:py-2.5 sm:text-sm ${
                danger ? 'text-red-600 hover:bg-red-50' : 'text-gray-700 hover:bg-black/[0.04]'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" /> {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Image lightbox ───────────────────────────────────────────────────────────

export function ImageLightbox({ attachment, onClose }) {
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!attachment) return null;
  return (
    <div className="fixed inset-0 z-[110] flex flex-col bg-black/90" onClick={onClose}>
      <div
        className="flex items-center justify-between px-4 pb-2 pt-[max(env(safe-area-inset-top),12px)] text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 truncate text-sm font-semibold">{attachment.name || '图片'}</div>
        <div className="flex items-center gap-1">
          <a
            href={attachment.url}
            download={attachment.name || 'image'}
            className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10"
            aria-label="下载图片"
          >
            <IcoDownload className="h-5 w-5" />
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10"
          >
            <IcoClose className="h-5 w-5" />
          </button>
        </div>
      </div>
      <div className="flex flex-1 items-center justify-center overflow-auto p-3">
        <img
          src={attachment.url}
          alt={attachment.name || ''}
          onClick={(e) => { e.stopPropagation(); setZoomed((v) => !v); }}
          className={`rounded-lg transition-transform duration-300 ${zoomed ? 'max-w-none scale-[1.8] cursor-zoom-out' : 'max-h-full max-w-full cursor-zoom-in'}`}
        />
      </div>
    </div>
  );
}

// ─── Forward picker ───────────────────────────────────────────────────────────

export function ForwardModal({ chats, onClose, onForward }) {
  const [selected, setSelected] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');

  const toggle = (key) => setSelected((prev) => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });

  const visible = chats.filter((c) => !query || c.name.toLowerCase().includes(query.toLowerCase()));

  const submit = async () => {
    if (!selected.size) return;
    setBusy(true);
    try {
      await onForward(chats.filter((c) => selected.has(c.key)).map((c) => ({ type: c.kind, id: c.id })));
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="转发到" onClose={onClose}>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="搜索聊天"
        className="mb-3 h-11 w-full rounded-xl bg-black/[0.05] px-3.5 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-jade/25"
      />
      <div className="max-h-[46vh] overflow-y-auto rounded-xl border border-black/5">
        {visible.length === 0 && <div className="p-6 text-center text-sm text-gray-400">没有可转发的聊天</div>}
        {visible.map((chat) => (
          <label key={chat.key} className="flex cursor-pointer items-center gap-3 border-b border-black/5 px-3 py-2.5 last:border-0 hover:bg-black/[0.03]">
            <input
              type="checkbox"
              checked={selected.has(chat.key)}
              onChange={() => toggle(chat.key)}
              className="h-4 w-4 accent-[#2d6a4f]"
            />
            <ChatAvatar chat={chat} size="sm" />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-800">{chat.name}</span>
            <span className="text-[11px] text-gray-400">{chat.kind === 'group' ? '群聊' : '好友'}</span>
          </label>
        ))}
      </div>
      <button
        type="button"
        onClick={submit}
        disabled={!selected.size || busy}
        className="mt-4 h-12 w-full rounded-xl bg-jade text-[15px] font-bold text-white transition active:scale-[0.98] disabled:opacity-45"
      >
        {busy ? '转发中…' : `转发${selected.size ? ` (${selected.size})` : ''}`}
      </button>
    </ModalShell>
  );
}

// ─── Shared modal shell ───────────────────────────────────────────────────────

export function ModalShell({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/45 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="absolute inset-0" onClick={onClose} />
      <div
        className={`relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-2xl sm:rounded-3xl sm:pb-5 ${wide ? 'sm:max-w-lg' : 'sm:max-w-md'}`}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-black/10 sm:hidden" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[17px] font-black text-gray-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label="关闭" className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 hover:bg-black/5">
            <IcoClose className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ─── Create group ─────────────────────────────────────────────────────────────

export function CreateGroupModal({ friends, onClose, onCreate }) {
  const [name, setName] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [busy, setBusy] = useState(false);

  const toggle = (id) => setSelected((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const submit = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      await onCreate(name.trim(), [...selected]);
      onClose();
    } catch {
      // parent surfaces the error
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="创建群聊" onClose={onClose}>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="群名称（最多 40 字）"
        maxLength={40}
        autoFocus
        className="mb-4 h-12 w-full rounded-xl border border-black/10 px-4 text-[15px] outline-none focus:border-jade focus:ring-2 focus:ring-jade/20"
      />
      <div className="mb-2 text-xs font-bold text-gray-500">选择成员（可选）</div>
      <div className="max-h-[38vh] overflow-y-auto rounded-xl border border-black/5">
        {friends.length === 0 && <div className="p-5 text-center text-sm text-gray-400">暂无好友</div>}
        {friends.map((f) => (
          <label key={f.id} className="flex cursor-pointer items-center gap-3 border-b border-black/5 px-3 py-2.5 last:border-0 hover:bg-black/[0.03]">
            <input type="checkbox" checked={selected.has(f.id)} onChange={() => toggle(f.id)} className="h-4 w-4 accent-[#2d6a4f]" />
            <UserAvatar user={f} size="sm" />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-800">{f.nickname}</span>
          </label>
        ))}
      </div>
      <button
        type="button"
        onClick={submit}
        disabled={!name.trim() || busy}
        className="mt-4 h-12 w-full rounded-xl bg-jade text-[15px] font-bold text-white transition active:scale-[0.98] disabled:opacity-45"
      >
        {busy ? '创建中…' : '创建群聊'}
      </button>
    </ModalShell>
  );
}

// ─── Group info / member management ───────────────────────────────────────────

export function GroupInfoModal({ group, friends, currentUser, onAdd, onLeave, onClose }) {
  const memberSet = new Set(group?.memberIds || []);
  const eligible = friends.filter((f) => !memberSet.has(f.id));

  return (
    <ModalShell title={group?.name || '群聊'} onClose={onClose}>
      <div className="mb-4 rounded-2xl bg-cream/60 p-4 text-center">
        <div className="text-sm font-bold text-gray-800">{group?.name}</div>
        <div className="mt-0.5 text-xs text-gray-500">{group?.memberIds?.length || 0} 位成员</div>
      </div>

      <div className="mb-2 text-xs font-bold text-gray-500">群成员</div>
      <div className="mb-4 max-h-40 overflow-y-auto rounded-xl border border-black/5">
        {(group?.members || []).map((m) => (
          <div key={m.id} className="flex items-center gap-3 border-b border-black/5 px-3 py-2 last:border-0">
            <UserAvatar user={m} size="sm" showPresence />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-800">{m.nickname}</span>
            {m.id === group?.creatorId && <span className="rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-bold text-[#8a6d15]">群主</span>}
            {m.id === currentUser?.id && <span className="text-[11px] text-gray-400">我</span>}
          </div>
        ))}
      </div>

      <div className="mb-2 text-xs font-bold text-gray-500">添加好友进群</div>
      <div className="max-h-40 overflow-y-auto rounded-xl border border-black/5">
        {eligible.length === 0 ? (
          <div className="p-4 text-center text-sm text-gray-400">所有好友都已在群里</div>
        ) : eligible.map((f) => (
          <div key={f.id} className="flex items-center gap-3 border-b border-black/5 px-3 py-2 last:border-0">
            <UserAvatar user={f} size="sm" />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-800">{f.nickname}</span>
            <button
              type="button"
              onClick={() => onAdd(f.id)}
              className="rounded-lg bg-jade/10 px-3 py-1.5 text-xs font-bold text-jade active:scale-95"
            >
              添加
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onLeave}
        className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-50 text-[15px] font-bold text-red-600 transition active:scale-[0.98]"
      >
        <IcoLogout className="h-[18px] w-[18px]" /> 退出群聊
      </button>
    </ModalShell>
  );
}

// ─── Call overlay ─────────────────────────────────────────────────────────────

export function CallOverlay({
  incomingCall, activeCall, localStream, remoteStream,
  localVideoRef, remoteVideoRef, remoteAudioRef,
  callStatus, remotePlaybackBlocked,
  onPlayRemoteAudio, onAccept, onReject, onEnd,
}) {
  if (!incomingCall && !activeCall) return null;
  const call = activeCall || incomingCall;
  const isVideo = call?.type === 'video';
  const other = call?.otherUser;
  const otherName = other?.nickname || '好友';

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0b1620]/95 px-4 py-[max(env(safe-area-inset-top),16px)] backdrop-blur-md">
      <div className="w-full max-w-2xl">
        <div className="mb-6 text-center">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-white/40">{isVideo ? '视频通话' : '语音通话'}</div>
          <div className="mt-1 text-2xl font-black text-white sm:text-3xl">{otherName}</div>
          <div className="mt-1 text-sm text-white/50">
            {activeCall ? (remoteStream ? '通话中' : callStatus || '连接中') : '来电邀请'}
          </div>
        </div>

        <audio ref={remoteAudioRef} autoPlay playsInline />

        {isVideo ? (
          <div className="relative overflow-hidden rounded-3xl bg-black">
            <video ref={remoteVideoRef} autoPlay muted playsInline className="h-[42vh] w-full object-cover sm:h-[46vh]" />
            {!remoteStream && (
              <div className="absolute inset-0 flex items-center justify-center text-sm text-white/40">等待对方画面…</div>
            )}
            <div className="absolute bottom-3 right-3 h-28 w-20 overflow-hidden rounded-2xl border-2 border-white/25 bg-black sm:h-36 sm:w-24">
              <video ref={localVideoRef} autoPlay muted playsInline className="h-full w-full object-cover" />
              {!localStream && <div className="absolute inset-0 flex items-center justify-center text-[10px] text-white/40">本机</div>}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center rounded-3xl border border-white/10 bg-white/5 py-10">
            <UserAvatar user={other} size="xl" />
            <div className="mt-4 text-sm text-white/50">{activeCall ? '麦克风已开启' : '对方正在邀请你语音通话'}</div>
          </div>
        )}

        {remotePlaybackBlocked && (
          <button
            type="button"
            onClick={onPlayRemoteAudio}
            className="mt-4 w-full rounded-2xl border border-white/20 bg-white/10 py-3 text-sm font-bold text-white"
          >
            点击开启对方声音
          </button>
        )}

        {activeCall && !remoteStream && (
          <div className="mt-4 rounded-2xl border border-amber-300/25 bg-amber-300/10 px-4 py-3 text-xs text-amber-100 sm:text-sm">
            如果长时间停在"连接中"，通常是双方网络无法直连，需要配置 TURN 中转服务器。
          </div>
        )}

        <div className="mt-7 flex justify-center gap-5">
          {incomingCall && !activeCall ? (
            <>
              <button
                type="button"
                onClick={onReject}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-red-500 text-white shadow-lg transition active:scale-90"
                aria-label="拒绝"
              >
                <IcoClose className="h-7 w-7" />
              </button>
              <button
                type="button"
                onClick={onAccept}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg transition active:scale-90"
                aria-label="接听"
              >
                {isVideo ? <IcoVideo className="h-7 w-7" /> : <IcoPhone className="h-7 w-7" />}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onEnd}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-red-500 text-white shadow-lg transition active:scale-90"
              aria-label="挂断"
            >
              <IcoPhone className="h-7 w-7 rotate-[135deg]" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
