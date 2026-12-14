import React from 'react';
import { userInitial } from './chatApi';

const SIZES = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-14 w-14 text-lg',
  xl: 'h-20 w-20 text-2xl',
};

// Deterministic tint so avatar placeholders stay stable per person.
const TINTS = [
  'from-[#2d6a4f] to-[#52b788]',
  'from-[#3a86a8] to-[#6db4d8]',
  'from-[#a1683a] to-[#d4a373]',
  'from-[#7b4b94] to-[#b185c9]',
  'from-[#b3543f] to-[#e0876a]',
  'from-[#4a6f8a] to-[#7fa8c4]',
];

function tintFor(key) {
  const text = String(key || '');
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) % 997;
  return TINTS[hash % TINTS.length];
}

export function UserAvatar({ user, size = 'md', showPresence = false, className = '' }) {
  const sz = SIZES[size] || SIZES.md;
  return (
    <div className={`relative shrink-0 ${className}`}>
      <div className={`${sz} overflow-hidden rounded-full ring-2 ring-white/90 shadow-sm`}>
        {user?.avatarUrl ? (
          <img src={user.avatarUrl} alt={user?.nickname || ''} className="h-full w-full object-cover" loading="lazy" draggable={false} />
        ) : (
          <div className={`flex h-full w-full items-center justify-center bg-gradient-to-br font-bold text-white ${user?.isVip ? 'from-[#e0b640] to-[#f1cf55] !text-[#4a3400]' : tintFor(user?.id || user?.nickname)}`}>
            {userInitial(user)}
          </div>
        )}
      </div>
      {showPresence && user?.online && (
        <span className="absolute bottom-0 right-0 block h-3 w-3 rounded-full border-2 border-white bg-[#4ade80]" />
      )}
      {user?.isVip && (
        <span className="absolute -right-0.5 -top-0.5 block h-3 w-3 rounded-full border-2 border-white bg-[#f1cf55]" />
      )}
    </div>
  );
}

export function GroupAvatar({ group, size = 'md', className = '' }) {
  const sz = SIZES[size] || SIZES.md;
  return (
    <div className={`shrink-0 ${className}`}>
      <div className={`${sz} flex items-center justify-center overflow-hidden rounded-full bg-gradient-to-br ${tintFor(group?.id || group?.name)} font-bold text-white ring-2 ring-white/90 shadow-sm`}>
        {String(group?.name || '群').slice(0, 1)}
      </div>
    </div>
  );
}

export function ChatAvatar({ chat, size = 'md', showPresence = false, className = '' }) {
  return chat?.kind === 'group'
    ? <GroupAvatar group={chat.data} size={size} className={className} />
    : <UserAvatar user={chat?.data} size={size} showPresence={showPresence} className={className} />;
}
