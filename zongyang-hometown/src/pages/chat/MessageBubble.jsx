import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { UserAvatar } from './ChatAvatars';
import { IcoCheck, IcoClip, IcoClock, IcoDownload, IcoForward, IcoPause, IcoPhone, IcoPlay, IcoVideo } from './ChatIcons';
import { chatFontFamily } from '../../utils/chatPersonalization';
import { formatClock, formatDuration, formatFileSize } from './chatApi';

function vipBubbleStyle(user) {
  if (!user?.isVip || !user.chatStyle) return null;
  const s = user.chatStyle;
  return {
    backgroundColor: s.bubbleColor || '#2d6a4f',
    color: s.textColor || '#ffffff',
    borderColor: s.borderColor || s.bubbleColor || '#2d6a4f',
    fontFamily: chatFontFamily(s.fontFamily),
  };
}

// Pseudo-waveform: stable per message, so a voice note always looks the same.
function waveform(seed, count = 28) {
  const text = String(seed || '');
  let hash = 7;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) % 100003;
  const bars = [];
  for (let i = 0; i < count; i += 1) {
    hash = (hash * 1103515245 + 12345) % 2147483648;
    bars.push(0.25 + ((hash >> 7) % 100) / 133);
  }
  return bars;
}

function VoicePlayer({ attachment, mine }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const bars = useRef(waveform(attachment.url)).current;
  const total = attachment.duration || 0;

  const toggle = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) { el.play().catch(() => {}); } else { el.pause(); }
  }, []);

  return (
    <div className={`flex min-w-[196px] items-center gap-3 ${mine ? 'text-white' : 'text-gray-800'}`}>
      <audio
        ref={audioRef}
        src={attachment.url}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setProgress(0); setElapsed(0); }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : total;
          setElapsed(el.currentTime);
          setProgress(dur ? Math.min(1, el.currentTime / dur) : 0);
        }}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? '暂停语音' : '播放语音'}
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${
          mine ? 'bg-white/25 hover:bg-white/35' : 'bg-jade text-white hover:bg-jade/90'
        }`}
      >
        {playing ? <IcoPause className="h-4 w-4" /> : <IcoPlay className="h-4 w-4" />}
      </button>
      <div className="flex-1">
        <div className="flex h-7 items-center gap-[2px]">
          {bars.map((h, i) => {
            const active = i / bars.length <= progress;
            return (
              <span
                key={i}
                className="w-[3px] rounded-full transition-opacity"
                style={{
                  height: `${Math.round(h * 26)}px`,
                  backgroundColor: 'currentColor',
                  opacity: active ? 0.95 : 0.35,
                }}
              />
            );
          })}
        </div>
        <div className="mt-0.5 text-[11px] opacity-70">{formatDuration(elapsed || total)}</div>
      </div>
    </div>
  );
}

function AttachmentView({ attachment, mine, vipStyle, onOpenImage }) {
  if (!attachment) return null;

  if (attachment.voice || (attachment.kind === 'audio' && attachment.duration)) {
    return <div className="mt-0.5"><VoicePlayer attachment={attachment} mine={mine && !vipStyle} /></div>;
  }
  if (attachment.kind === 'image') {
    return (
      <button
        type="button"
        onClick={() => onOpenImage?.(attachment)}
        className="mt-1 block max-w-full overflow-hidden rounded-xl border border-black/10 bg-black/5"
      >
        <img
          src={attachment.url}
          alt={attachment.name}
          className="max-h-[320px] w-full max-w-[280px] object-cover sm:max-w-[340px]"
          loading="lazy"
          draggable={false}
        />
      </button>
    );
  }
  if (attachment.kind === 'video') {
    return (
      <video
        src={attachment.url}
        controls
        playsInline
        preload="metadata"
        className="mt-1 max-h-[320px] w-full max-w-[280px] rounded-xl border border-black/10 bg-black sm:max-w-[340px]"
      />
    );
  }
  if (attachment.kind === 'audio') {
    return <audio src={attachment.url} controls className="mt-1 w-[220px] max-w-full sm:w-[260px]" />;
  }
  return (
    <a
      href={attachment.url}
      className={`mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 ${
        mine || vipStyle ? 'bg-white/15 hover:bg-white/25' : 'bg-black/[0.04] hover:bg-black/[0.07]'
      }`}
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${mine || vipStyle ? 'bg-white/25' : 'bg-jade text-white'}`}>
        <IcoClip className="h-[18px] w-[18px]" />
      </span>
      <span className="min-w-0">
        <span className="block max-w-[180px] truncate text-sm font-semibold">{attachment.name || '文件'}</span>
        <span className="block text-xs opacity-70">{formatFileSize(attachment.size)}</span>
      </span>
      <IcoDownload className="h-4 w-4 shrink-0 opacity-60" />
    </a>
  );
}

function ReplyQuote({ replyTo, mine, onJump }) {
  if (!replyTo) return null;
  return (
    <button
      type="button"
      onClick={() => onJump?.(replyTo.id)}
      className={`mb-1 flex w-full max-w-full items-stretch gap-2 overflow-hidden rounded-lg px-2 py-1 text-left ${
        mine ? 'bg-white/15 hover:bg-white/25' : 'bg-jade/[0.08] hover:bg-jade/[0.14]'
      }`}
    >
      <span className={`w-[3px] shrink-0 rounded-full ${mine ? 'bg-white/70' : 'bg-jade'}`} />
      <span className="min-w-0 py-0.5">
        <span className={`block truncate text-[11px] font-bold ${mine ? 'text-white/90' : 'text-jade'}`}>
          {replyTo.nickname || '消息'}
        </span>
        <span className={`block truncate text-[11px] ${mine ? 'text-white/70' : 'text-gray-500'}`}>
          {replyTo.text || '附件'}
        </span>
      </span>
    </button>
  );
}

function Reactions({ reactions, currentUserId, onToggle, messageId }) {
  if (!reactions?.length) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {reactions.map((item) => {
        const active = item.userIds.includes(currentUserId);
        return (
          <button
            key={item.emoji}
            type="button"
            onClick={() => onToggle?.(messageId, item.emoji)}
            className={`flex items-center gap-1 rounded-full border px-2 py-[3px] text-[11px] font-bold leading-none transition active:scale-95 ${
              active ? 'border-jade bg-jade/15 text-jade' : 'border-gray-200 bg-white/90 text-gray-500 hover:border-jade/40'
            }`}
          >
            <span className="text-[13px] leading-none">{item.emoji}</span>
            {item.userIds.length > 1 && <span>{item.userIds.length}</span>}
          </button>
        );
      })}
    </div>
  );
}

function CallRow({ message }) {
  const missed = /未接|拒绝/.test(message.text || '');
  return (
    <div className="flex justify-center py-1">
      <div className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold backdrop-blur-sm ${
        missed ? 'bg-red-500/10 text-red-700' : 'bg-black/[0.06] text-gray-600'
      }`}>
        {message.callType === 'video' ? <IcoVideo className="h-3.5 w-3.5" /> : <IcoPhone className="h-3.5 w-3.5" />}
        <span>{message.callType === 'video' ? '视频通话' : '语音通话'} · {message.text || '通话记录'}</span>
        <span className="opacity-60">{formatClock(message.createdAt)}</span>
      </div>
    </div>
  );
}

function MessageBubble({
  message, currentUser, otherUser, isGroup,
  isFirstOfRun, isLastOfRun, highlighted,
  onContextMenu, onOpenImage, onToggleReaction, onJumpTo, onRetry,
}) {
  const mine = message.fromUserId === currentUser?.id;
  const sender = mine ? currentUser : (isGroup ? (message.fromUser || otherUser) : otherUser);
  const vipStyle = message.deletedAt ? null : vipBubbleStyle(sender);
  const pressTimer = useRef(null);
  const pressed = useRef(false);

  useEffect(() => () => clearTimeout(pressTimer.current), []);

  if (message.type === 'call') return <CallRow message={message} />;

  const openMenu = (event) => {
    if (message.pending) return;
    const rect = event.currentTarget?.getBoundingClientRect?.();
    onContextMenu?.(message, rect, mine);
  };

  // Touch devices get the menu on long-press; pointer devices use right-click.
  const handleTouchStart = (event) => {
    pressed.current = false;
    const target = event.currentTarget;
    pressTimer.current = setTimeout(() => {
      pressed.current = true;
      if (navigator.vibrate) navigator.vibrate(12);
      const rect = target.getBoundingClientRect();
      onContextMenu?.(message, rect, mine);
    }, 420);
  };
  const cancelPress = () => clearTimeout(pressTimer.current);

  const bubbleBase = 'relative max-w-full px-3 py-2 text-[15px] leading-[1.45] shadow-[0_1px_1px_rgba(0,0,0,0.06)] transition-colors';
  const corners = mine
    ? `rounded-2xl ${isLastOfRun ? 'rounded-br-md' : ''}`
    : `rounded-2xl ${isLastOfRun ? 'rounded-bl-md' : ''}`;
  const skin = message.deletedAt
    ? 'border border-dashed border-gray-300 bg-white/70 text-gray-400 italic'
    : vipStyle ? 'border'
      : mine ? 'bg-jade text-white'
        : 'bg-white text-gray-800';

  return (
    <div
      data-message-id={message.id}
      className={`group flex items-end gap-2 ${mine ? 'flex-row-reverse' : 'flex-row'} ${isLastOfRun ? 'mb-2' : 'mb-[2px]'}`}
    >
      {!mine && (
        <div className="w-9 shrink-0">
          {isLastOfRun && <UserAvatar user={sender} size="sm" />}
        </div>
      )}

      <div className={`flex min-w-0 max-w-[82%] flex-col sm:max-w-[72%] ${mine ? 'items-end' : 'items-start'}`}>
        {!mine && isGroup && isFirstOfRun && sender?.nickname && (
          <div className="mb-0.5 ml-1 text-[11px] font-bold text-jade">{sender.nickname}</div>
        )}

        <div
          onContextMenu={(e) => { e.preventDefault(); openMenu(e); }}
          onTouchStart={handleTouchStart}
          onTouchEnd={cancelPress}
          onTouchMove={cancelPress}
          onTouchCancel={cancelPress}
          onDoubleClick={() => !message.deletedAt && !message.pending && onToggleReaction?.(message.id, '❤️')}
          className={`${bubbleBase} ${corners} ${skin} ${highlighted ? 'ring-2 ring-gold ring-offset-1' : ''} select-none sm:select-text`}
          style={vipStyle || undefined}
        >
          {message.forwardedFrom && !message.deletedAt && (
            <div className={`mb-1 flex items-center gap-1 text-[11px] font-bold ${mine || vipStyle ? 'text-white/75' : 'text-jade/80'}`}>
              <IcoForward className="h-3 w-3" /> 转发自 {message.forwardedFrom.nickname || '好友'}
            </div>
          )}

          <ReplyQuote replyTo={message.replyTo} mine={mine && !vipStyle} onJump={onJumpTo} />

          {message.deletedAt ? (
            <div className="pr-1 text-sm">该消息已撤回</div>
          ) : (
            <>
              {message.text && <div className="whitespace-pre-wrap break-words">{message.text}</div>}
              <AttachmentView attachment={message.attachment} mine={mine} vipStyle={vipStyle} onOpenImage={onOpenImage} />
            </>
          )}

          <div
            className={`mt-0.5 flex items-center justify-end gap-1 text-[10px] leading-none ${
              vipStyle ? '' : mine ? 'text-white/65' : 'text-gray-400'
            }`}
            style={vipStyle ? { color: vipStyle.color, opacity: 0.65 } : undefined}
          >
            {message.editedAt && !message.deletedAt && <span>已编辑</span>}
            <span>{formatClock(message.createdAt)}</span>
            {mine && !isGroup && !message.deletedAt && (
              message.pending ? <IcoClock className="h-3 w-3" />
                : message.failed ? <span className="text-red-200">!</span>
                  : <IcoCheck double={Boolean(message.readAt)} />
            )}
          </div>

          {message.failed && (
            <button
              type="button"
              onClick={() => onRetry?.(message)}
              className="mt-1 w-full rounded-lg bg-white/20 py-1 text-[11px] font-bold"
            >
              发送失败，点击重试
            </button>
          )}
        </div>

        <Reactions
          reactions={message.reactions}
          currentUserId={currentUser?.id}
          messageId={message.id}
          onToggle={onToggleReaction}
        />
      </div>

      {/* Desktop affordance: a quiet "⋯" that only shows on hover. */}
      {!message.pending && (
        <button
          type="button"
          onClick={openMenu}
          aria-label="消息操作"
          className="mb-1 hidden h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-400 opacity-0 transition hover:bg-black/5 hover:text-gray-600 focus:opacity-100 group-hover:opacity-100 md:flex"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" />
          </svg>
        </button>
      )}
    </div>
  );
}

export default memo(MessageBubble);
