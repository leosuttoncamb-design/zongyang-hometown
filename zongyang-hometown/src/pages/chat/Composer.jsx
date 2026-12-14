import React, { useCallback, useEffect, useRef, useState } from 'react';
import { IcoClip, IcoClose, IcoEmoji, IcoFilm, IcoMic, IcoPhoto, IcoPlus, IcoSend, IcoStop } from './ChatIcons';
import { EMOJI_GROUPS, formatDuration } from './chatApi';

function AttachMenu({ onPick, onClose }) {
  const items = [
    { key: 'image/*', label: '图片', Icon: IcoPhoto, tint: 'bg-[#3a86a8]' },
    { key: 'video/*', label: '视频', Icon: IcoFilm, tint: 'bg-[#a1683a]' },
    { key: '', label: '文件', Icon: IcoClip, tint: 'bg-[#2d6a4f]' },
  ];
  return (
    <>
      <div className="fixed inset-0 z-20" onClick={onClose} />
      <div className="absolute bottom-14 left-0 z-30 w-40 overflow-hidden rounded-2xl border border-black/5 bg-white py-1 shadow-xl">
        {items.map(({ key, label, Icon, tint }) => (
          <button
            key={label}
            type="button"
            onClick={() => { onClose(); onPick(key); }}
            className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm font-semibold text-gray-700 hover:bg-black/[0.04]"
          >
            <span className={`flex h-8 w-8 items-center justify-center rounded-full text-white ${tint}`}>
              <Icon className="h-[18px] w-[18px]" />
            </span>
            {label}
          </button>
        ))}
      </div>
    </>
  );
}

function EmojiPanel({ onPick, onClose }) {
  const [group, setGroup] = useState(0);
  return (
    <>
      <div className="fixed inset-0 z-20" onClick={onClose} />
      <div className="absolute bottom-14 right-0 z-30 w-[min(320px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-black/5 bg-white shadow-xl">
        <div className="flex border-b border-black/5">
          {EMOJI_GROUPS.map((g, i) => (
            <button
              key={g.name}
              type="button"
              onClick={() => setGroup(i)}
              className={`flex-1 py-2 text-xs font-bold transition ${group === i ? 'text-jade' : 'text-gray-400 hover:text-gray-600'}`}
            >
              {g.name}
            </button>
          ))}
        </div>
        <div className="grid max-h-52 grid-cols-8 gap-0.5 overflow-y-auto p-2">
          {EMOJI_GROUPS[group].items.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onPick(emoji)}
              className="flex h-9 items-center justify-center rounded-lg text-xl transition hover:bg-black/[0.05] active:scale-90"
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

export default function Composer({
  draft, onDraftChange, onSend, onPickAttachment, onSendVoice,
  replyTo, onCancelReply, editing, onCancelEdit,
  uploading, disabled, onTyping, onHeightChange,
}) {
  const [attachOpen, setAttachOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordError, setRecordError] = useState('');
  const textareaRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const cancelledRef = useRef(false);
  const typingRef = useRef(0);
  const recordSecondsRef = useRef(0);

  const autoGrow = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
    onHeightChange?.();
  }, [onHeightChange]);

  useEffect(() => { autoGrow(); }, [draft, autoGrow]);

  useEffect(() => {
    if (replyTo || editing) textareaRef.current?.focus();
  }, [replyTo, editing]);

  useEffect(() => () => {
    clearInterval(timerRef.current);
    recorderRef.current?.stream?.getTracks?.().forEach((t) => t.stop());
  }, []);

  const handleChange = (event) => {
    onDraftChange(event.target.value);
    const now = Date.now();
    if (now - typingRef.current > 2500) {
      typingRef.current = now;
      onTyping?.();
    }
  };

  const insertEmoji = (emoji) => {
    const el = textareaRef.current;
    if (!el) { onDraftChange(`${draft}${emoji}`); return; }
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? draft.length;
    const next = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`;
    onDraftChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const caret = start + emoji.length;
      el.setSelectionRange(caret, caret);
    });
  };

  const startRecording = async () => {
    setRecordError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecordError('当前浏览器不支持录音');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
        .find((type) => MediaRecorder.isTypeSupported?.(type)) || '';
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      cancelledRef.current = false;
      recorder.ondataavailable = (e) => { if (e.data?.size) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        clearInterval(timerRef.current);
        const seconds = recordSecondsRef.current;
        setRecording(false);
        setRecordSeconds(0);
        if (cancelledRef.current || seconds < 1) return;
        // 和 utils/useVoiceRecorder.js 同理：Chromium 给的是 'audio/webm;codecs=opus'，
        // 带着参数发上去，服务端的 data: URL 解析会认不出来
        const blob = new Blob(chunksRef.current, { type: String(recorder.mimeType || 'audio/webm').split(';')[0] });
        onSendVoice?.(blob, seconds);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      recordSecondsRef.current = 0;
      timerRef.current = setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
        if (recordSecondsRef.current >= 120) recorderRef.current?.stop();
      }, 1000);
    } catch (err) {
      setRecordError(err.name === 'NotAllowedError' ? '没有麦克风权限' : '无法开始录音');
    }
  };

  const stopRecording = (cancel = false) => {
    cancelledRef.current = cancel;
    recorderRef.current?.stop();
  };

  const canSend = Boolean(draft.trim()) && !uploading;

  return (
    <div className="relative border-t border-black/5 bg-white/95 backdrop-blur-md">
      {(replyTo || editing) && (
        <div className="flex items-center gap-2 border-b border-black/5 px-3 py-2">
          <span className="h-8 w-[3px] shrink-0 rounded-full bg-jade" />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold text-jade">
              {editing ? '编辑消息' : `回复 ${replyTo?.nickname || '消息'}`}
            </div>
            <div className="truncate text-[12px] text-gray-500">{editing ? editing.text : replyTo?.text}</div>
          </div>
          <button
            type="button"
            onClick={editing ? onCancelEdit : onCancelReply}
            aria-label="取消"
            className="flex h-7 w-7 items-center justify-center rounded-full text-gray-400 hover:bg-black/5"
          >
            <IcoClose className="h-4 w-4" />
          </button>
        </div>
      )}

      {recordError && (
        <div className="px-3 pt-2 text-[11px] font-semibold text-red-500">{recordError}</div>
      )}

      <div className="flex items-end gap-1.5 px-2 py-2 sm:px-3">
        {recording ? (
          <div className="flex h-11 flex-1 items-center gap-3 rounded-2xl bg-red-50 px-4">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
            <span className="font-mono text-sm font-bold text-red-600">{formatDuration(recordSeconds)}</span>
            <span className="text-xs text-red-400">正在录音…</span>
            <button
              type="button"
              onClick={() => stopRecording(true)}
              className="ml-auto rounded-lg px-2 py-1 text-xs font-bold text-gray-500 hover:bg-black/5"
            >
              取消
            </button>
          </div>
        ) : (
          <>
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => { setAttachOpen((v) => !v); setEmojiOpen(false); }}
                disabled={disabled || uploading}
                aria-label="添加附件"
                className="flex h-11 w-11 items-center justify-center rounded-full text-gray-500 transition hover:bg-black/[0.05] hover:text-jade disabled:opacity-40"
              >
                <IcoPlus className="h-[22px] w-[22px]" />
              </button>
              {attachOpen && <AttachMenu onPick={onPickAttachment} onClose={() => setAttachOpen(false)} />}
            </div>

            <div className="flex min-w-0 flex-1 items-end rounded-[22px] bg-black/[0.05] px-1.5 transition focus-within:bg-white focus-within:ring-2 focus-within:ring-jade/25">
              <textarea
                ref={textareaRef}
                value={draft}
                onChange={handleChange}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    onSend();
                  }
                  if (e.key === 'Escape') { onCancelReply?.(); onCancelEdit?.(); }
                }}
                disabled={disabled || uploading}
                rows={1}
                placeholder={uploading ? '正在发送…' : '发送消息'}
                className="max-h-[132px] min-h-[44px] w-full resize-none bg-transparent px-2.5 py-[11px] text-[15px] leading-[1.4] outline-none placeholder:text-gray-400 disabled:opacity-60"
              />
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => { setEmojiOpen((v) => !v); setAttachOpen(false); }}
                  aria-label="表情"
                  className="flex h-11 w-9 items-center justify-center text-gray-400 transition hover:text-jade"
                >
                  <IcoEmoji className="h-[22px] w-[22px]" />
                </button>
                {emojiOpen && <EmojiPanel onPick={insertEmoji} onClose={() => setEmojiOpen(false)} />}
              </div>
            </div>
          </>
        )}

        {canSend || editing || recording ? (
          <button
            type="button"
            onClick={recording ? () => stopRecording(false) : onSend}
            disabled={!recording && !canSend}
            aria-label={recording ? '发送语音' : '发送'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-jade text-white shadow-sm transition active:scale-90 disabled:opacity-40"
          >
            {recording ? <IcoStop className="h-4 w-4" /> : <IcoSend className="h-[18px] w-[18px]" />}
          </button>
        ) : (
          <button
            type="button"
            onClick={startRecording}
            disabled={disabled || uploading}
            aria-label="录制语音"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-gray-500 transition hover:bg-black/[0.05] hover:text-jade disabled:opacity-40"
          >
            <IcoMic className="h-[22px] w-[22px]" />
          </button>
        )}
      </div>
    </div>
  );
}
