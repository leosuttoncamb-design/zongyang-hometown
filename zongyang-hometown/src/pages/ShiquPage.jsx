import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { fileToPostImageDataUrl } from '../utils/postImage';
import { authHeaders } from '../utils/apiClient';
import CommentSection from './shiqu/CommentSection';
import Icon from '../components/Icon';

const MAX_IMAGES = 9;
const BODY_MAX = 2000;
const TITLE_MAX = 40;
// 视频改成流式上传（直接把文件传给 /api/shiqu/video，不再 base64 塞进 JSON），
// 内存占用和文件大小无关，所以上限可以放得很宽。服务端有同样的数字兜底。
const VIDEO_MAX_MB = 500;
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

const STATUS_BADGE = {
  pending: { label: '审核中', className: 'border-gold/40 bg-gold/15 text-gold-dark' },
  approved: { label: '已发布', className: 'border-jade/30 bg-jade/10 text-jade' },
  rejected: { label: '未通过', className: 'border-[#e0483b]/30 bg-[#e0483b]/10 text-[#c0392b]' },
};

const api = (url, options = {}) => fetch(url, {
  credentials: 'same-origin',
  ...options,
  headers: authHeaders(options.headers || {}),
}).then(async (res) => {
  // 图片超出网关限制时返回的是 HTML，解析不出 error 字段，得给句人话
  if (res.status === 413) throw new Error('图片太大了，少放几张或换张小一点的');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || '操作失败');
  return data;
});

/** 「刚刚 / 3小时前 / 8月14日」——比裸时间戳好读 */
function friendlyTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diff = Date.now() - date.getTime();
  if (diff < 60 * 1000) return '刚刚';
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3600000)} 小时前`;
  if (diff < 7 * 24 * 60 * 60 * 1000) return `${Math.floor(diff / 86400000)} 天前`;
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

function AuthorAvatar({ author }) {
  if (author?.avatarUrl) {
    return <img src={author.avatarUrl} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />;
  }
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-jade/15 font-bold text-jade">
      {String(author?.nickname || '枞').trim().slice(0, 1)}
    </span>
  );
}

function ImageGrid({ images, onOpen }) {
  if (!images?.length) return null;
  const cols = images.length === 1 ? 'grid-cols-1' : images.length === 2 ? 'grid-cols-2' : 'grid-cols-3';
  return (
    <div className={`mt-3 grid gap-1.5 ${cols}`}>
      {images.map((src, i) => (
        <button
          key={src}
          type="button"
          onClick={() => onOpen(i)}
          className={`overflow-hidden rounded-xl bg-mist-light ${images.length === 1 ? 'max-h-[420px]' : 'aspect-square'}`}
        >
          <img
            src={src}
            alt=""
            loading="lazy"
            className={images.length === 1 ? 'max-h-[420px] w-full object-contain' : 'h-full w-full object-cover'}
          />
        </button>
      ))}
    </div>
  );
}

function Lightbox({ images, index, onClose }) {
  const [current, setCurrent] = useState(index);
  useEffect(() => setCurrent(index), [index]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setCurrent((c) => Math.min(c + 1, images.length - 1));
      if (e.key === 'ArrowLeft') setCurrent((c) => Math.max(c - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [images.length, onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/90 p-4"
    >
      <img src={images[current]} alt="" className="max-h-full max-w-full object-contain" />
      {images.length > 1 && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-sm text-white">
          {current + 1} / {images.length}
        </div>
      )}
    </motion.div>
  );
}

/** 点赞条：先本地翻转再发请求，失败回滚 —— 等网络往返再变会很迟钝 */
function LikeBar({ post, currentUser, onOpenComments, commentsOpen }) {
  const [liked, setLiked] = useState(Boolean(post.liked));
  const [count, setCount] = useState(post.likeCount || 0);
  const [commentCount, setCommentCount] = useState(post.commentCount || 0);

  const toggle = async () => {
    if (!currentUser) return;
    const next = !liked;
    setLiked(next);
    setCount((c) => c + (next ? 1 : -1));
    try {
      const data = await api(`/api/shiqu/${post.id}/like`, { method: 'POST' });
      setLiked(data.liked);
      setCount(data.likeCount);
    } catch {
      setLiked(!next);                       // 回滚
      setCount((c) => c + (next ? -1 : 1));
    }
  };

  return (
    <>
      <div className="mt-3 flex items-center gap-5 border-t border-black/5 pt-2.5">
        <button
          type="button"
          onClick={toggle}
          disabled={!currentUser}
          aria-pressed={liked}
          className={`flex items-center gap-1.5 text-sm font-bold transition disabled:opacity-50 ${liked ? 'text-[#e0483b]' : 'text-ink-muted'}`}
        >
          <Icon name={liked ? 'like-filled' : 'like-outline'} className="h-[18px] w-[18px]" />
          {count > 0 && <span className="tabular-nums">{count}</span>}
        </button>

        <button
          type="button"
          onClick={onOpenComments}
          className="flex items-center gap-1.5 text-sm font-bold text-ink-muted"
        >
          <Icon name="comment" className="h-[18px] w-[18px]" />
          {commentCount > 0 && <span className="tabular-nums">{commentCount}</span>}
        </button>
      </div>

      {commentsOpen && (
        <div className="mt-2">
          <CommentSection
            post={post}
            currentUser={currentUser}
            onCountChange={(delta) => setCommentCount((c) => Math.max(0, c + delta))}
          />
        </div>
      )}
    </>
  );
}

export default function ShiquPage({ currentUser }) {
  const canModerate = Boolean(currentUser?.canModerateShiqu);

  const [tab, setTab] = useState('all');
  const [allPosts, setAllPosts] = useState([]);
  const [minePosts, setMinePosts] = useState([]);
  const [reviewPosts, setReviewPosts] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingComments, setPendingComments] = useState(0);
  const [commentQueue, setCommentQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [composing, setComposing] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [images, setImages] = useState([]);
  const [video, setVideo] = useState(null);   // { dataUrl, mimeType, name, duration }
  const [posting, setPosting] = useState(false);
  const [composerError, setComposerError] = useState('');
  const fileInput = useRef(null);
  const videoInput = useRef(null);

  const [lightbox, setLightbox] = useState(null);
  // 同一时刻只展开一条帖子的评论，避免一屏塞满
  const [openComments, setOpenComments] = useState(null);

  const loadAll = useCallback(async () => {
    const data = await api('/api/shiqu');
    setAllPosts(data.posts || []);
  }, []);

  const loadMine = useCallback(async () => {
    const data = await api('/api/shiqu/mine');
    setMinePosts(data.posts || []);
  }, []);

  const loadReview = useCallback(async () => {
    // 帖子和评论两条队列一起拉，标签上的数字才对得上点进去看到的东西
    const [posts, comments] = await Promise.all([
      api('/api/shiqu/review?status=pending'),
      api('/api/shiqu/comments/review').catch(() => ({ pending: [] })),
    ]);
    setReviewPosts(posts.posts || []);
    setPendingCount(posts.counts?.pending || 0);
    setCommentQueue(comments.pending || []);
    setPendingComments(comments.pending?.length || 0);
  }, []);

  const reviewComment = async (commentId, action) => {
    try {
      await api(`/api/shiqu/comments/review/${commentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      setCommentQueue((prev) => prev.filter((c) => c.id !== commentId));
      setPendingComments((n) => Math.max(0, n - 1));
      if (action === 'approve') loadAll().catch(() => {});
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (canModerate) loadReview().catch(() => {});
  }, [canModerate, loadReview]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    const load = tab === 'all' ? loadAll : tab === 'mine' ? loadMine : loadReview;
    load()
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [tab, loadAll, loadMine, loadReview]);

  const review = async (id, action) => {
    let reason;
    if (action === 'reject') {
      reason = window.prompt('退回原因（会显示给作者，可留空）：') ?? undefined;
      if (reason === undefined) return;
    }
    try {
      const data = await api(`/api/shiqu/review/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action, reason }),
      });
      setReviewPosts((prev) => prev.filter((post) => post.id !== id));
      setPendingCount(data.counts?.pending ?? 0);
      if (action === 'approve') loadAll().catch(() => {});
    } catch (err) {
      setError(err.message);
    }
  };

  const pickImages = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;

    const room = MAX_IMAGES - images.length;
    if (room <= 0) {
      setComposerError(`最多 ${MAX_IMAGES} 张图片`);
      return;
    }
    setComposerError('');
    try {
      const added = await Promise.all(files.slice(0, room).map(fileToPostImageDataUrl));
      setImages((prev) => [...prev, ...added]);
      if (files.length > room) setComposerError(`最多 ${MAX_IMAGES} 张，多余的没有添加`);
    } catch (err) {
      setComposerError(err.message);
    }
  };

  const pickVideo = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!VIDEO_TYPES.includes(file.type)) {
      // accept 放宽到 video/* 之后，用户可能选到 3gp、avi 之类，这里给出能用的格式
      setComposerError(`这个格式暂时不支持（${file.type || '未知格式'}）。手机拍的视频一般是 mp4 或 mov，都可以直接发。`);
      return;
    }
    if (file.size > VIDEO_MAX_MB * 1024 * 1024) {
      setComposerError(`视频太大了（${(file.size / 1024 / 1024).toFixed(0)}MB），上限 ${VIDEO_MAX_MB}MB`);
      return;
    }
    setComposerError('');

    // 本地预览用 blob，不读进内存 —— 几百 MB 的文件 readAsDataURL 会直接卡死
    const previewUrl = URL.createObjectURL(file);

    // 时长只为显示，读不出来也不影响上传
    const duration = await new Promise((resolve) => {
      const el = document.createElement('video');
      el.preload = 'metadata';
      el.onloadedmetadata = () => resolve(Math.round(el.duration) || 0);
      el.onerror = () => resolve(0);
      el.src = previewUrl;
    });

    setVideo({ previewUrl, name: file.name, duration, size: file.size, uploading: true, progress: 0 });

    // 边传边报进度。用 XHR 而不是 fetch —— fetch 至今没有上传进度事件
    try {
      const uploaded = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/shiqu/video');
        xhr.withCredentials = true;
        xhr.setRequestHeader('Content-Type', file.type);
        xhr.upload.onprogress = (e) => {
          if (!e.lengthComputable) return;
          setVideo((v) => (v ? { ...v, progress: Math.round((e.loaded / e.total) * 100) } : v));
        };
        xhr.onload = () => {
          let data = {};
          try { data = JSON.parse(xhr.responseText); } catch { /* 非 JSON */ }
          if (xhr.status >= 200 && xhr.status < 300 && data.video) resolve(data.video);
          else reject(new Error(data.error || `上传失败（${xhr.status}）`));
        };
        xhr.onerror = () => reject(new Error('网络中断，上传失败'));
        xhr.send(file);
      });

      setVideo((v) => (v ? { ...v, ...uploaded, uploading: false, progress: 100 } : v));
    } catch (err) {
      setComposerError(err.message);
      URL.revokeObjectURL(previewUrl);
      setVideo(null);
    }
  };

  const resetComposer = () => {
    setTitle('');
    setBody('');
    setImages([]);
    setVideo(null);
    setComposerError('');
    setComposing(false);
  };

  const publish = async () => {
    if (!body.trim() && !images.length && !video) {
      setComposerError('写点什么，或者配张图/一段视频');
      return;
    }
    if (video?.uploading) {
      setComposerError('视频还在上传，传完再发');
      return;
    }
    setPosting(true);
    setComposerError('');
    try {
      await api('/api/shiqu', {
        method: 'POST',
        // 视频这时已经传完了，只把服务端返回的 url 带过去
        body: JSON.stringify({
          title,
          body,
          images,
          video: video?.url ? { url: video.url, duration: video.duration } : undefined,
        }),
      });
      resetComposer();
      setTab('mine');
      await loadMine();
    } catch (err) {
      setComposerError(err.message);
    } finally {
      setPosting(false);
    }
  };

  const removePost = async (id) => {
    if (!window.confirm('确定删掉这条吗？删了就找不回来了。')) return;
    try {
      await api(`/api/shiqu/${id}`, { method: 'DELETE' });
      setMinePosts((prev) => prev.filter((post) => post.id !== id));
      setAllPosts((prev) => prev.filter((post) => post.id !== id));
      setReviewPosts((prev) => {
        const next = prev.filter((post) => post.id !== id);
        if (next.length !== prev.length) setPendingCount((c) => Math.max(c - 1, 0));
        return next;
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const list = tab === 'all' ? allPosts : tab === 'mine' ? minePosts : reviewPosts;
  const minePending = useMemo(() => minePosts.filter((p) => p.status === 'pending').length, [minePosts]);

  const tabs = [
    { key: 'all', label: '大家的' },
    { key: 'mine', label: minePending > 0 ? `我的 · ${minePending} 条审核中` : '我的' },
    ...(canModerate
      ? [{
          key: 'review',
          // 帖子和评论合并计数 —— 只算帖子的话，有人评论了你不会知道
          label: pendingCount + pendingComments > 0
            ? `待审核 ${pendingCount + pendingComments}`
            : '待审核',
        }]
      : []),
  ];

  return (
    <div className="min-h-screen bg-[#fdfbf7] pt-2 md:pt-20">
      <section className="mx-auto max-w-3xl px-4 py-8 md:px-8 md:py-14">
        <header className="mb-6">
          <h1 className="font-heading text-3xl font-black text-jade-dark md:text-4xl">拾趣</h1>
          <p className="mt-2 text-sm text-ink-muted">
            身边的趣事、路过的风景、忽然想说的一句话，都可以放在这儿。发布后经管理员审核再公开。
          </p>
        </header>

        <div className="mb-6 rounded-2xl border border-jade/10 bg-white p-4 shadow-sm">
          {!composing ? (
            <button
              onClick={() => setComposing(true)}
              className="flex w-full items-center gap-3 rounded-xl bg-cream/60 px-4 py-3 text-left text-sm text-ink-muted transition hover:bg-cream"
            >
              <AuthorAvatar author={currentUser} />
              <span>说说今天遇到的事…</span>
            </button>
          ) : (
            <div className="space-y-3">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value.slice(0, TITLE_MAX))}
                placeholder="起个标题（可不填）"
                className="w-full rounded-xl border border-mist bg-white px-3 py-2 text-sm font-bold text-ink outline-none focus:border-jade"
              />
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value.slice(0, BODY_MAX))}
                rows={5}
                placeholder="讲讲身边发生的趣事…"
                className="w-full resize-none rounded-xl border border-mist bg-white px-3 py-2 text-sm leading-relaxed text-ink outline-none focus:border-jade"
              />

              {images.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {images.map((src, i) => (
                    <div key={i} className="relative aspect-square overflow-hidden rounded-xl">
                      <img src={src} alt="" className="h-full w-full object-cover" />
                      <button
                        onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                        className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-sm text-white"
                        aria-label="移除这张图"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {video && (
                <div className="relative overflow-hidden rounded-xl bg-black">
                  {/* 预览用本地 blob，几百 MB 的文件也不会卡 */}
                  <video src={video.previewUrl} controls playsInline className="max-h-[280px] w-full" />

                  <button
                    onClick={() => {
                      if (video.previewUrl) URL.revokeObjectURL(video.previewUrl);
                      setVideo(null);
                    }}
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-sm text-white"
                    aria-label="移除视频"
                  >
                    ×
                  </button>

                  {video.uploading && (
                    <div className="absolute inset-x-0 bottom-0">
                      <div className="h-1 w-full bg-black/40">
                        <div
                          className="h-full bg-[#52b788] transition-all duration-200"
                          style={{ width: `${video.progress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <p className="bg-black/60 px-3 py-1 text-xs text-white/80">
                    {video.uploading
                      ? `上传中 ${video.progress}%…`
                      : `${video.name}${video.duration ? ` · ${video.duration} 秒` : ''}${video.size ? ` · ${(video.size / 1024 / 1024).toFixed(1)}MB` : ''}`}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => fileInput.current?.click()}
                    disabled={images.length >= MAX_IMAGES}
                    className="flex items-center gap-1.5 rounded-xl border border-jade/30 px-3 py-2 text-sm font-bold text-jade transition hover:bg-jade/5 disabled:opacity-40"
                  >
                    <Icon name="image" className="h-4 w-4" />
                    添加图片 {images.length}/{MAX_IMAGES}
                  </button>
                  <button
                    onClick={() => videoInput.current?.click()}
                    disabled={Boolean(video)}
                    className="flex items-center gap-1.5 rounded-xl border border-jade/30 px-3 py-2 text-sm font-bold text-jade transition hover:bg-jade/5 disabled:opacity-40"
                  >
                    <Icon name="video" className="h-4 w-4" />
                    {video ? (video.uploading ? `上传中 ${video.progress}%` : '已选视频') : '添加视频'}
                  </button>
                  <span className="text-xs text-ink-muted">{body.length}/{BODY_MAX}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={resetComposer}
                    className="rounded-xl px-3 py-2 text-sm font-bold text-ink-muted transition hover:bg-cream"
                  >
                    取消
                  </button>
                  <button
                    onClick={publish}
                    disabled={posting}
                    className="rounded-xl bg-jade px-5 py-2 text-sm font-black text-white transition hover:bg-jade-dark disabled:opacity-50"
                  >
                    {posting ? '发布中…' : '发布'}
                  </button>
                </div>
              </div>

              <input
                ref={fileInput}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                multiple
                className="hidden"
                onChange={pickImages}
              />
              <input
                ref={videoInput}
                type="file"
                /* 必须用 video/*。写成 "video/mp4,video/webm,video/quicktime" 时，
                   安卓要把这串转成系统 intent 的 MIME 类型，遇到 video/quicktime 这种
                   在 Android MimeTypeMap 里没有扩展名映射的会解析失败，回退成默认选择器
                   —— 表现就是点「添加视频」弹出来的是相册照片。国内定制 ROM 上尤其常见。
                   放宽到 video/* 之后，具体格式由下面 pickVideo 里的校验兜住。 */
                accept="video/*"
                className="hidden"
                onChange={pickVideo}
              />
              {composerError && <p className="text-sm font-bold text-[#c0392b]">{composerError}</p>}
            </div>
          )}
        </div>

        <div className="mb-4 flex gap-2">
          {tabs.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`rounded-full px-4 py-1.5 text-sm font-bold transition ${
                tab === key ? 'bg-jade text-white' : 'bg-jade/10 text-jade hover:bg-jade/15'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <p className="mb-4 rounded-xl bg-[#e0483b]/10 px-4 py-3 text-sm font-bold text-[#c0392b]">{error}</p>
        )}

        {/* 待审评论单独一块，放在帖子队列上面 —— 评论比帖子多，先处理 */}
        {tab === 'review' && commentQueue.length > 0 && (
          <div className="mb-4 rounded-2xl border border-gold/30 bg-gold/5 p-4">
            <h2 className="mb-3 text-sm font-black text-gold-dark">待审评论 {commentQueue.length} 条</h2>
            <ul className="space-y-3">
              {commentQueue.map((c) => (
                <li key={c.id} className="rounded-xl bg-white p-3">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs">
                    <span className="font-black text-ink">{c.author.nickname}</span>
                    <span className="text-ink-muted/70">评论于「{c.postTitle}」</span>
                    <span className="text-ink-muted/60">{friendlyTime(c.createdAt)}</span>
                  </div>
                  {c.text && <p className="mt-1 break-words text-sm text-ink">{c.text}</p>}
                  {c.audio && (
                    <audio src={c.audio.url} controls preload="none" className="mt-2 h-9 w-full max-w-[260px]" />
                  )}
                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={() => reviewComment(c.id, 'approve')}
                      className="rounded-lg bg-jade px-4 py-1.5 text-xs font-black text-white"
                    >
                      通过
                    </button>
                    <button
                      onClick={() => reviewComment(c.id, 'reject')}
                      className="rounded-lg border border-[#e0483b]/40 px-4 py-1.5 text-xs font-black text-[#c0392b]"
                    >
                      删除
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {loading ? (
          <p className="py-16 text-center text-sm text-ink-muted">正在加载…</p>
        ) : list.length === 0 ? (
          <p className="py-16 text-center text-sm text-ink-muted">
            {tab === 'all' ? '还没有人发过，做第一个吧。' : tab === 'mine' ? '你还没发过内容。' : commentQueue.length > 0 ? '没有待审核的帖子（评论在上面）。' : '没有待审核的内容。'}
          </p>
        ) : (
          <div className="space-y-4">
            {list.map((post) => {
              const badge = STATUS_BADGE[post.status];
              return (
                <article key={post.id} className="rounded-2xl border border-jade/10 bg-white p-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <AuthorAvatar author={post.author} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-black text-ink">{post.author.nickname}</div>
                      <div className="text-xs text-ink-muted">{friendlyTime(post.createdAt)}</div>
                    </div>
                    {tab === 'mine' && badge && (
                      <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-bold ${badge.className}`}>
                        {badge.label}
                      </span>
                    )}
                  </div>

                  {post.title && <h2 className="mt-3 font-heading text-lg font-bold text-jade-dark">{post.title}</h2>}
                  {post.body && (
                    <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-ink">{post.body}</p>
                  )}

                  <ImageGrid images={post.images} onOpen={(i) => setLightbox({ images: post.images, index: i })} />

                  {post.video && (
                    <video
                      src={post.video.url}
                      controls
                      playsInline
                      preload="metadata"
                      className="mt-3 max-h-[420px] w-full rounded-xl bg-black"
                    />
                  )}

                  {tab !== 'review' && post.status === 'approved' && (
                    <LikeBar
                      post={post}
                      currentUser={currentUser}
                      commentsOpen={openComments === post.id}
                      onOpenComments={() => setOpenComments((prev) => (prev === post.id ? null : post.id))}
                    />
                  )}

                  {tab === 'mine' && post.status === 'rejected' && post.rejectReason && (
                    <p className="mt-3 rounded-xl bg-[#e0483b]/10 px-3 py-2 text-xs font-bold text-[#c0392b]">
                      未通过原因：{post.rejectReason}
                    </p>
                  )}

                  {tab === 'mine' && (
                    <div className="mt-3 flex justify-end">
                      <button
                        onClick={() => removePost(post.id)}
                        className="rounded-lg px-3 py-1.5 text-xs font-bold text-[#c0392b] transition hover:bg-[#e0483b]/10"
                      >
                        删除
                      </button>
                    </div>
                  )}

                  {tab === 'review' && (
                    <div className="mt-4 flex gap-2 border-t border-mist pt-3">
                      <button
                        onClick={() => review(post.id, 'approve')}
                        className="flex-1 rounded-xl bg-jade py-2.5 text-sm font-black text-white transition hover:bg-jade-dark"
                      >
                        通过
                      </button>
                      <button
                        onClick={() => review(post.id, 'reject')}
                        className="flex-1 rounded-xl border border-[#e0483b]/40 py-2.5 text-sm font-black text-[#c0392b] transition hover:bg-[#e0483b]/10"
                      >
                        退回
                      </button>
                      <button
                        onClick={() => removePost(post.id)}
                        className="rounded-xl px-3 py-2.5 text-sm font-bold text-ink-muted transition hover:bg-cream"
                      >
                        删除
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <AnimatePresence>
        {lightbox && (
          <Lightbox images={lightbox.images} index={lightbox.index} onClose={() => setLightbox(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}
