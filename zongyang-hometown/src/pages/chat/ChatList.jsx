import React, { useEffect, useRef, useState } from 'react';
import { ChatAvatar, UserAvatar } from './ChatAvatars';
import { IcoCheck, IcoClose, IcoGroup, IcoPlus, IcoSearch, IcoUser } from './ChatIcons';
import { formatListTime } from './chatApi';

const SEGMENTS = [
  { id: 'chats', label: '消息' },
  { id: 'friends', label: '好友' },
  { id: 'groups', label: '群聊' },
];

function UnreadBadge({ count }) {
  if (!count) return null;
  return (
    <span className="ml-auto flex h-[20px] min-w-[20px] items-center justify-center rounded-full bg-jade px-1.5 text-[11px] font-bold leading-none text-white shadow-sm">
      {count > 99 ? '99+' : count}
    </span>
  );
}

function ChatRow({ chat, active, currentUserId, onSelect }) {
  const last = chat.lastMessage;
  const mineLast = last && last.fromUserId === currentUserId;
  const preview = chat.typing
    ? '正在输入…'
    : last
      ? `${chat.kind === 'group' && last.nickname && !mineLast ? `${last.nickname}: ` : ''}${mineLast ? '你：' : ''}${last.preview || ''}`
      : chat.kind === 'group' ? '还没有消息' : `枞川号 ${chat.data?.zongchuanId || ''}`;

  return (
    <button
      type="button"
      onClick={() => onSelect(chat)}
      className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors ${
        active ? 'bg-jade/[0.12]' : 'hover:bg-black/[0.035] active:bg-black/[0.06]'
      }`}
    >
      <ChatAvatar chat={chat} size="md" showPresence />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-gray-900">{chat.name}</span>
          {last && <span className="shrink-0 text-[11px] font-medium text-gray-400">{formatListTime(last.createdAt)}</span>}
        </div>
        <div className="mt-0.5 flex items-center gap-1.5">
          {mineLast && !chat.typing && chat.kind === 'friend' && (
            <IcoCheck double={Boolean(last.readAt)} className={last.readAt ? 'text-jade' : 'text-gray-400'} />
          )}
          <span className={`min-w-0 flex-1 truncate text-[13px] ${chat.typing ? 'font-semibold text-jade' : 'text-gray-500'}`}>
            {preview}
          </span>
          <UnreadBadge count={chat.unreadCount} />
        </div>
      </div>
    </button>
  );
}

function RequestsPanel({ requests, onRespond }) {
  if (!requests.incoming.length && !requests.outgoing.length) return null;
  return (
    <div className="border-b border-black/5 px-3 py-2">
      <div className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-wide text-gray-400">好友申请</div>
      <div className="space-y-1.5">
        {requests.incoming.map((r) => (
          <div key={r.id} className="flex items-center gap-2.5 rounded-xl bg-jade/[0.07] px-2.5 py-2">
            <UserAvatar user={r.fromUser} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold text-gray-800">{r.fromUser?.nickname}</div>
              <div className="truncate text-[11px] text-gray-400">枞川号 {r.fromUser?.zongchuanId}</div>
            </div>
            <button onClick={() => onRespond(r.id, 'accept')} className="rounded-lg bg-jade px-2.5 py-1.5 text-xs font-bold text-white active:scale-95">同意</button>
            <button onClick={() => onRespond(r.id, 'reject')} className="rounded-lg bg-black/[0.06] px-2.5 py-1.5 text-xs font-bold text-gray-600 active:scale-95">拒绝</button>
          </div>
        ))}
        {requests.outgoing.map((r) => (
          <div key={r.id} className="flex items-center gap-2.5 rounded-xl bg-black/[0.03] px-2.5 py-2">
            <UserAvatar user={r.toUser} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-gray-500">{r.toUser?.nickname}</div>
              <div className="text-[11px] text-gray-400">等待对方同意</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ChatList({
  currentUser, chats, friends, groups, requests,
  activeKey, segment, onSegmentChange,
  query, onQueryChange,
  onSelect, onRespondRequest,
  onOpenCreateGroup, onSearchUsers, searchResults, onAddFriend, onClearSearch,
  totalUnread, className = '',
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [addQuery, setAddQuery] = useState('');
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  const list = segment === 'friends' ? friends : segment === 'groups' ? groups : chats;
  const emptyText = segment === 'friends'
    ? '还没有好友，点右上角 + 添加吧'
    : segment === 'groups'
      ? '还没有群聊，点右上角 + 创建吧'
      : query ? '没有匹配的聊天' : '还没有会话，先去添加好友吧';

  return (
    <aside className={`flex min-h-0 flex-col bg-white ${className}`}>
      <header className="flex items-center gap-2 px-4 pb-2 pt-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-[19px] font-black tracking-tight text-gray-900">聊天</h1>
            {totalUnread > 0 && (
              <span className="rounded-full bg-jade px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">{totalUnread}</span>
            )}
          </div>
          <div className="mt-0.5 truncate text-[11px] font-medium text-gray-400">
            {currentUser?.nickname} · 枞川号 {currentUser?.zongchuanId}
          </div>
        </div>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="新建"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-jade text-white shadow-sm transition active:scale-95"
          >
            <IcoPlus className="h-5 w-5" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-11 z-30 w-40 overflow-hidden rounded-2xl border border-black/5 bg-white py-1 shadow-xl">
              <button
                type="button"
                onClick={() => { setMenuOpen(false); setAddOpen(true); }}
                className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold text-gray-700 hover:bg-black/[0.04]"
              >
                <IcoUser className="h-[18px] w-[18px] text-jade" /> 添加好友
              </button>
              <button
                type="button"
                onClick={() => { setMenuOpen(false); onOpenCreateGroup(); }}
                className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold text-gray-700 hover:bg-black/[0.04]"
              >
                <IcoGroup className="h-[18px] w-[18px] text-jade" /> 创建群聊
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="px-3 pb-2">
        <div className="relative">
          <IcoSearch className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-400" />
          <input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="搜索聊天"
            className="h-10 w-full rounded-full bg-black/[0.05] pl-10 pr-9 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-jade/30"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="清除搜索"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <IcoClose className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="mx-3 mb-2 flex rounded-xl bg-black/[0.05] p-1">
        {SEGMENTS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSegmentChange(item.id)}
            className={`flex-1 rounded-lg py-1.5 text-[13px] font-bold transition-all ${
              segment === item.id ? 'bg-white text-jade shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {addOpen && (
        <div className="border-y border-black/5 bg-cream/40 p-3">
          <div className="flex gap-2">
            <input
              value={addQuery}
              onChange={(e) => setAddQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && onSearchUsers(addQuery)}
              placeholder="邮箱 / 枞川号 / 昵称"
              autoFocus
              className="h-10 flex-1 rounded-xl border border-black/10 bg-white px-3 text-sm outline-none focus:border-jade"
            />
            <button
              type="button"
              onClick={() => onSearchUsers(addQuery)}
              className="h-10 rounded-xl bg-gray-900 px-4 text-sm font-bold text-white active:scale-95"
            >
              搜索
            </button>
            <button
              type="button"
              onClick={() => { setAddOpen(false); setAddQuery(''); onClearSearch(); }}
              aria-label="关闭"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-black/[0.06] text-gray-500"
            >
              <IcoClose className="h-4 w-4" />
            </button>
          </div>
          {searchResults.length > 0 && (
            <div className="mt-2 overflow-hidden rounded-xl border border-black/5 bg-white">
              {searchResults.map((u) => (
                <div key={u.id} className="flex items-center gap-2.5 border-b border-black/5 px-3 py-2 last:border-0">
                  <UserAvatar user={u} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-gray-800">{u.nickname}</div>
                    <div className="truncate text-[11px] text-gray-400">枞川号 {u.zongchuanId}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddFriend(u.id)}
                    disabled={u.friendStatus !== 'none'}
                    className="shrink-0 rounded-lg bg-jade/10 px-2.5 py-1.5 text-xs font-bold text-jade disabled:bg-black/[0.05] disabled:text-gray-400"
                  >
                    {u.friendStatus === 'friend' ? '已是好友'
                      : u.friendStatus === 'pending_sent' ? '已申请'
                        : u.friendStatus === 'pending_received' ? '待同意'
                          : '添加'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" style={{ WebkitOverflowScrolling: 'touch' }}>
        {segment !== 'groups' && <RequestsPanel requests={requests} onRespond={onRespondRequest} />}
        {list.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-gray-400">{emptyText}</div>
        ) : (
          list.map((chat) => (
            <ChatRow
              key={chat.key}
              chat={chat}
              active={activeKey === chat.key}
              currentUserId={currentUser?.id}
              onSelect={onSelect}
            />
          ))
        )}
        <div className="h-4" />
      </div>
    </aside>
  );
}
