import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * 录音。从聊天输入框那段逻辑抽出来的，拾趣的语音评论也用这一份，
 * 免得两处各写一遍（改一处忘另一处是迟早的事）。
 *
 * 用法：
 *   const rec = useVoiceRecorder({ maxSeconds: 60, onDone: (blob, seconds) => {...} });
 *   rec.start() / rec.stop() / rec.cancel()
 *   rec.recording / rec.seconds / rec.error
 *
 * 到达 maxSeconds 会自动停止并回调；不足 1 秒当误触，直接丢弃。
 */
/** 'audio/webm;codecs=opus' → 'audio/webm'；取不到就按 webm 算 */
function baseMimeType(value) {
  return String(value || '').split(';')[0].trim().toLowerCase() || 'audio/webm';
}

export default function useVoiceRecorder({ maxSeconds = 60, onDone } = {}) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');

  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const cancelledRef = useRef(false);
  const secondsRef = useRef(0);
  const timerRef = useRef(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  // 组件卸载时确保麦克风被释放，否则手机上会一直亮着录音标志
  useEffect(() => () => {
    clearInterval(timerRef.current);
    try {
      recorderRef.current?.stream?.getTracks?.().forEach((t) => t.stop());
    } catch { /* 已经停了 */ }
  }, []);

  const start = useCallback(async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('当前浏览器不支持录音');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // 服务端只收 webm/mp4/mpeg/ogg/wav，这里挑浏览器支持的第一个
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
        .find((type) => MediaRecorder.isTypeSupported?.(type)) || '';
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);

      chunksRef.current = [];
      cancelledRef.current = false;
      recorder.ondataavailable = (e) => { if (e.data?.size) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        clearInterval(timerRef.current);
        const secs = secondsRef.current;
        setRecording(false);
        setSeconds(0);
        if (cancelledRef.current || secs < 1) return;   // 不足 1 秒当误触
        // recorder.mimeType 在 Chromium 上是 'audio/webm;codecs=opus'，照抄进 Blob 的话
        // FileReader 会给出 data:audio/webm;codecs=opus;base64,… —— 服务端按基础类型比白名单，
        // 这里先把参数剥掉，省得两边为了这个参数各写一套解析。
        const blob = new Blob(chunksRef.current, { type: baseMimeType(recorder.mimeType) });
        doneRef.current?.(blob, secs);
      };

      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setSeconds(0);
      secondsRef.current = 0;
      timerRef.current = setInterval(() => {
        secondsRef.current += 1;
        setSeconds(secondsRef.current);
        if (secondsRef.current >= maxSeconds) recorderRef.current?.stop();
      }, 1000);
    } catch (err) {
      setError(err.name === 'NotAllowedError' ? '没有麦克风权限' : '无法开始录音');
    }
  }, [maxSeconds]);

  const stop = useCallback(() => {
    cancelledRef.current = false;
    recorderRef.current?.stop();
  }, []);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    recorderRef.current?.stop();
  }, []);

  return { recording, seconds, error, start, stop, cancel, setError };
}

/** Blob → data URL，发给服务端用 */
export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('语音读取失败'));
    reader.readAsDataURL(blob);
  });
}
