// Thin fetch wrapper + formatting helpers shared by every chat component.

export const ATTACHMENT_LIMIT_BYTES = 20 * 1024 * 1024;

export const ICE_SERVERS = [
  { urls: 'stun:stun.miwifi.com:3478' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stunserver.stunprotocol.org:3478' },
  { urls: 'stun:stun.nextcloud.com:443' },
];

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

export const EMOJI_GROUPS = [
  {
    name: '常用',
    items: ['😀', '😄', '😁', '😆', '😊', '🙂', '😉', '😍', '🥰', '😘', '😜', '🤔', '🤗', '😎', '😢', '😭', '😡', '👍', '👎', '👌', '🙏', '👏', '💪', '🎉', '❤️', '💔', '🔥', '✨', '⭐', '🌸'],
  },
  {
    name: '生活',
    items: ['🍚', '🍜', '🥟', '🍲', '🫖', '🍵', '🍎', '🍉', '🍇', '🥮', '🎂', '🍺', '☕', '🏠', '🚗', '🚲', '✈️', '🌧️', '☀️', '🌙', '⛰️', '🌊', '🌳', '🐟', '🐦', '🐕', '🐈', '💡', '📷', '🎁'],
  },
  {
    name: '手势',
    items: ['👋', '🤝', '✌️', '🤞', '🤙', '👊', '✊', '🫶', '🙌', '👐', '💐', '🎊', '🧧', '🀄', '🏮', '🎏', '🎐', '🥢', '📚', '✍️', '🎣', '⚽', '🏀', '🏊', '🚶', '💃', '🕺', '😴', '🤒', '🤧'],
  },
];

export { apiFetch as api } from '../../utils/apiClient';

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsDataURL(file);
  });
}

export function blobToDataUrl(blob) {
  return fileToDataUrl(blob);
}

export function formatFileSize(n) {
  const b = Number(n || 0);
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

export function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function dayDiff(value, now = new Date()) {
  return Math.round((startOfDay(now) - startOfDay(value)) / 86400000);
}

/** HH:mm — used inside message bubbles. */
export function formatClock(value) {
  return new Date(value).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

/** Telegram-style relative stamp for the conversation list. */
export function formatListTime(value) {
  if (!value) return '';
  const diff = dayDiff(value);
  if (diff <= 0) return formatClock(value);
  if (diff === 1) return '昨天';
  if (diff < 7) return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][new Date(value).getDay()];
  const d = new Date(value);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

/** Sticky separator label between days of messages. */
export function formatDayLabel(value) {
  const diff = dayDiff(value);
  if (diff <= 0) return '今天';
  if (diff === 1) return '昨天';
  const d = new Date(value);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return sameYear ? `${d.getMonth() + 1}月${d.getDate()}日` : `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

export function formatLastSeen(user) {
  if (user?.online) return '在线';
  if (!user?.lastSeenAt) return '离线';
  const diff = dayDiff(user.lastSeenAt);
  if (diff <= 0) return `最后上线 ${formatClock(user.lastSeenAt)}`;
  if (diff === 1) return '昨天上线';
  return `最后上线 ${formatListTime(user.lastSeenAt)}`;
}

export function userInitial(user) {
  return String(user?.nickname || user?.email || '?').trim().slice(0, 1).toUpperCase();
}

export function sameDay(a, b) {
  return startOfDay(a) === startOfDay(b);
}

/**
 * Merges a polled batch into the current list while keeping object identity for
 * rows that did not change, so memoised bubbles skip re-rendering.
 */
export function mergeMessages(previous, incoming, { replace = false } = {}) {
  if (replace) return dedupeSorted(incoming);
  if (!incoming.length) return previous;
  const byId = new Map(previous.map((item) => [item.id, item]));
  let changed = false;
  for (const next of incoming) {
    const current = byId.get(next.id);
    if (!current) {
      byId.set(next.id, next);
      changed = true;
    } else if ((current.updatedAt || current.createdAt) !== (next.updatedAt || next.createdAt)
      || current.pending || current.failed) {
      byId.set(next.id, next);
      changed = true;
    }
  }
  if (!changed) return previous;
  return dedupeSorted([...byId.values()]);
}

function dedupeSorted(list) {
  const byId = new Map();
  for (const item of list) byId.set(item.id, item);
  return [...byId.values()].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

/** Newest timestamp we have seen, used as the `since` cursor for polling. */
export function newestStamp(messages) {
  let best = '';
  for (const message of messages) {
    if (message.pending || message.failed) continue;
    const stamp = message.updatedAt || message.createdAt || '';
    if (stamp > best) best = stamp;
  }
  return best;
}

export function messagePreview(message, currentUserId) {
  if (!message) return '';
  const prefix = message.fromUserId === currentUserId ? '你：' : '';
  return `${prefix}${message.preview || ''}`;
}

export function copyText(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const area = document.createElement('textarea');
  area.value = text;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  try { document.execCommand('copy'); } finally { document.body.removeChild(area); }
  return Promise.resolve();
}
