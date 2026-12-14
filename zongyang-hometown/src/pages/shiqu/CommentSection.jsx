import React, { useCallback, useEffect, useRef, useState } from 'react';
import useVoiceRecorder, { blobToDataUrl } from '../../utils/useVoiceRecorder';
import Icon from '../../components/Icon';

const MAX_SECONDS = 60;
const TEXT_MAX = 500;

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 60_000) return '刚刚';
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)} 小时前`;
  const d = new Date(iso);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

function Avatar({ author }) {
  if (author?.avatarUrl) {
    return <img src={author.avatarUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />;
  }
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-jade text-xs font-black text-white">
      {String(author?.nickname || '枞').trim().slice(0, 1)}
    </div>
  );
}

/** 语音条：一个播放键 + 时长，点一下播/停 */
function VoiceBubble({ audio }) {
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const onEnd = () => setPlaying(false);
    el.addEventListener('ended', onEnd);
    el.addEventListener('pause', onEnd);
    return () => { el.removeEventListener('ended', onEnd); el.removeEventListener('pause', onEnd); };
  }, []);

  const toggle = () => {
    const el = ref.current;
    if (!el) return;
    if (playing) { el.pause(); return; }
    el.currentTime = 0;
    el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className="mt-1 inline-flex items-center gap-2 rounded-full bg-jade/10 px-3 py-1.5 text-jade active:bg-jade/20"
    >
      <Icon name={playing ? 'pause' : 'play'} className="h-4 w-4" />
      {/* 用时长画一条粗细一致的“波形”，比裸时间戳直观 */}
      <span className="flex items-end gap-[2px]" aria-hidden="true">
        {Array.from({ length: Math.min(Math.max(audio.duration, 3), 14) }).map((_, i) => (
          <span key={i} className="w-[2px] rounded-full bg-jade/50" style={{ height: `${6 + ((i * 7) % 11)}px` }} />
        ))}
      </span>
      <span className="text-xs font-bold tabular-nums">{audio.duration}″</span>
      <audio ref={ref} src={audio.url} preload="none" />
    </button>
  );
}

export default function CommentSection({ post, currentUser, onCountChange }) {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [blocked, setBlocked] = useState(post.blockedUserIds || []);

  const isAuthor = Boolean(currentUser && post.author?.id === currentUser.id);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/shiqu/${post.id}/comments`, { credentials: 'same-origin' });
      const data = await res.json();
      if (res.ok) setComments(data.comments || []);
    } catch { /* 加载失败就先空着，别打扰用户 */ } finally {
      setLoading(false);
    }
  }, [post.id]);

  useEffect(() => { load(); }, [load]);

  const submit = useCallback(async (audioPayload) => {
    if (sending) return;
    const text = draft.trim();
    if (!text && !audioPayload) return;

    setSending(true);
    setError('');
    try {
      const res = await fetch(`/api/shiqu/${post.id}/comments`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, audio: audioPayload || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '发送失败');

      setComments((prev) => [...prev, data.comment]);
      setDraft('');
      onCountChange?.(1);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }, [draft, post.id, sending, onCountChange]);

  const recorder = useVoiceRecorder({
    maxSeconds: MAX_SECONDS,
    onDone: async (blob, seconds) => {
      try {
        const dataUrl = await blobToDataUrl(blob);
        await submit({ dataUrl, mimeType: blob.type.split(';')[0], duration: seconds });
      } catch {
        setError('语音发送失败');
      }
    },
  });

  const remove = async (id) => {
    try {
      const res = await fetch(`/api/shiqu/${post.id}/comments/${id}`, { method: 'DELETE', credentials: 'same-origin' });
      if (!res.ok) return;
      setComments((prev) => prev.filter((c) => c.id !== id));
      onCountChange?.(-1);
    } catch { /* 删除失败下次刷新还在，不做提示 */ }
  };

  const toggleBlock = async (userId, nickname) => {
    const isBlocked = blocked.includes(userId);
    const word = isBlocked ? '解除拉黑' : '拉黑';
    if (!window.confirm(`确定${word}「${nickname}」吗？\n${isBlocked ? '解除后他可以重新评论。' : '拉黑后他在这条帖子下的评论不会再出现，已有的也会清掉。'}`)) return;

    try {
      const res = await fetch(`/api/shiqu/${post.id}/block`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, block: !isBlocked }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return;
      setBlocked(data.blockedUserIds || []);
      if (!isBlocked) setComments((prev) => prev.filter((c) => c.author.id !== userId));
    } catch { /* 忽略 */ }
  };

  return (
    <div className="border-t border-black/5 pt-3">
      {loading ? (
        <p className="py-2 text-center text-xs text-ink-muted/60">评论加载中…</p>
      ) : comments.length === 0 ? (
        <p className="py-2 text-center text-xs text-ink-muted/60">还没有评论，来说第一句</p>
      ) : (
        <ul className="space-y-3">
          {comments.map((c) => (
            <li key={c.id} className="flex gap-2.5">
              <Avatar author={c.author} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-xs font-black text-ink">{c.author.nickname}</span>
                  <span className="text-[11px] text-ink-muted/60">{timeAgo(c.createdAt)}</span>
                  {c.status === 'pending' && (
                    <span className="rounded-full bg-gold/15 px-1.5 py-0.5 text-[10px] font-bold text-gold-dark">
                      审核中
                    </span>
                  )}
                </div>

                {c.text && <p className="mt-0.5 break-words text-sm leading-relaxed text-ink-light">{c.text}</p>}
                {c.audio && <VoiceBubble audio={c.audio} />}

                {(c.canDelete || (isAuthor && c.author.id !== currentUser?.id)) && (
                  <div className="mt-1 flex items-center gap-3">
                    {c.canDelete && (
                      <button type="button" onClick={() => remove(c.id)} className="text-[11px] text-ink-muted/60 active:text-[#c0392b]">
                        删除
                      </button>
                    )}
                    {isAuthor && c.author.id !== currentUser?.id && (
                      <button
                        type="button"
                        onClick={() => toggleBlock(c.author.id, c.author.nickname)}
                        className="text-[11px] text-ink-muted/60 active:text-[#c0392b]"
                      >
                        {blocked.includes(c.author.id) ? '解除拉黑' : '拉黑此人'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {currentUser ? (
        <div className="mt-3">
          {recorder.recording ? (
            <div className="flex items-center gap-3 rounded-2xl border border-[#e0483b]/30 bg-[#e0483b]/5 px-4 py-2.5">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#e0483b]" />
              <span className="flex-1 text-sm font-bold text-[#c0392b]">
                录音中 {recorder.seconds}″ / {MAX_SECONDS}″
              </span>
              <button type="button" onClick={recorder.cancel} className="text-xs font-bold text-ink-muted">取消</button>
              <button type="button" onClick={recorder.stop} className="rounded-full bg-[#e0483b] px-3 py-1 text-xs font-black text-white">
                发送
              </button>
            </div>
          ) : (
            <div className="flex items-end gap-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value.slice(0, TEXT_MAX))}
                rows={1}
                placeholder="说点什么…"
                className="min-h-[38px] flex-1 resize-none rounded-2xl border border-black/10 bg-white px-3 py-2 text-sm outline-none focus:border-jade/50"
              />
              <button
                type="button"
                onClick={recorder.start}
                aria-label="录语音"
                className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full border border-black/10 text-ink-muted active:bg-black/5"
              >
                <Icon name="microphone" className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => submit(null)}
                disabled={!draft.trim() || sending}
                className="h-[38px] shrink-0 rounded-full bg-jade px-4 text-sm font-black text-white disabled:opacity-40"
              >
                {sending ? '…' : '发送'}
              </button>
            </div>
          )}
          {(error || recorder.error) && (
            <p className="mt-1 text-xs text-[#c0392b]">{error || recorder.error}</p>
          )}
        </div>
      ) : (
        <p className="mt-3 text-center text-xs text-ink-muted/60">登录后可以评论</p>
      )}
    </div>
  );
}
