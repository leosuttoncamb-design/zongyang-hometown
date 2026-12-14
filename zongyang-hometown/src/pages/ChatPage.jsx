import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { chatBackgroundSrc } from '../utils/chatPersonalization';
import Icon from '../components/Icon';
import ChatList from './chat/ChatList';
import Composer from './chat/Composer';
import MessageBubble from './chat/MessageBubble';
import { ChatAvatar } from './chat/ChatAvatars';
import {
  CallOverlay, CreateGroupModal, ForwardModal, GroupInfoModal, ImageLightbox, MessageMenu,
} from './chat/ChatOverlays';
import {
  IcoBack, IcoChevronDown, IcoClose, IcoDots, IcoPhone, IcoSearch, IcoVideo,
} from './chat/ChatIcons';
import {
  ATTACHMENT_LIMIT_BYTES, ICE_SERVERS, api, blobToDataUrl, copyText, fileToDataUrl,
  formatDayLabel, formatLastSeen, mergeMessages, newestStamp, sameDay,
} from './chat/chatApi';

const RUN_GAP_MS = 5 * 60 * 1000; // messages closer than this collapse into one run
const MESSAGE_POLL_MS = 2000;
const OVERVIEW_POLL_MS = 5000;

function chatBoardStyle(user) {
  if (!user?.isVip || !user.chatStyle) return undefined;
  const src = chatBackgroundSrc(user.chatStyle.backgroundId);
  return {
    backgroundImage: `linear-gradient(rgba(251,250,247,0.72),rgba(251,250,247,0.72)),url(${src})`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };
}

/** Tracks the phone breakpoint without re-rendering on every resize pixel. */
function useIsPhone() {
  const [isPhone, setIsPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e) => setIsPhone(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isPhone;
}

/**
 * On phones the on-screen keyboard shrinks the visual viewport but not the
 * layout viewport, which would hide the composer behind the keyboard. Following
 * visualViewport keeps the input glued above it.
 */
function useViewportBox(enabled) {
  const [box, setBox] = useState(null);
  useEffect(() => {
    const vp = window.visualViewport;
    if (!enabled || !vp) { setBox(null); return undefined; }
    const sync = () => setBox({ top: vp.offsetTop, height: vp.height });
    sync();
    vp.addEventListener('resize', sync);
    vp.addEventListener('scroll', sync);
    return () => {
      vp.removeEventListener('resize', sync);
      vp.removeEventListener('scroll', sync);
    };
  }, [enabled]);
  return box;
}

function upsertMessage(list, message, dropId) {
  const next = list.filter((item) => item.id !== message.id && item.id !== dropId);
  next.push(message);
  return next.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

export default function ChatPage({ currentUser }) {
  const isPhone = useIsPhone();

  // ── Chat list state ───────────────────────────────────────────────────────
  const [segment, setSegment] = useState('chats');
  const [query, setQuery] = useState('');
  const [friends, setFriends] = useState([]);
  const [groups, setGroups] = useState([]);
  const [requests, setRequests] = useState({ incoming: [], outgoing: [] });
  const [searchResults, setSearchResults] = useState([]);

  // ── Conversation state ────────────────────────────────────────────────────
  const [selected, setSelected] = useState(null); // { kind, id }
  const [messages, setMessages] = useState([]);
  const [typingCount, setTypingCount] = useState(0);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState('');
  const [newBelow, setNewBelow] = useState(0);
  const [atBottom, setAtBottom] = useState(true);
  const [highlightId, setHighlightId] = useState(null);
  const [unreadMarkAt, setUnreadMarkAt] = useState(null);
  const [chatSearch, setChatSearch] = useState(null); // null = closed, '' = open

  // ── Overlay state ─────────────────────────────────────────────────────────
  const [menuTarget, setMenuTarget] = useState(null);
  const [lightbox, setLightbox] = useState(null);
  const [forwarding, setForwarding] = useState(null);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showGroupInfo, setShowGroupInfo] = useState(false);

  // ── Call state ────────────────────────────────────────────────────────────
  const [incomingCall, setIncomingCall] = useState(null);
  const [activeCall, setActiveCallState] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [callStatus, setCallStatus] = useState('');
  const [remotePlaybackBlocked, setRemotePlaybackBlocked] = useState(false);

  // ── Refs ──────────────────────────────────────────────────────────────────
  const fileInputRef = useRef(null);
  const msgEndRef = useRef(null);
  const msgListRef = useRef(null);
  const sinceRef = useRef('');
  const atBottomRef = useRef(true);
  const selectedRef = useRef(null);
  const peerRef = useRef(null);
  const activeCallRef = useRef(null);
  const callIdRef = useRef(null);
  const pendingIceRef = useRef([]);
  const seenIceRef = useRef(new Set());
  const localStreamRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);

  const setActiveCall = useCallback((call) => {
    activeCallRef.current = call;
    setActiveCallState(call);
  }, []);

  useEffect(() => { selectedRef.current = selected; }, [selected]);

  const fullscreen = isPhone && Boolean(selected);
  const viewportBox = useViewportBox(fullscreen);

  // ── Derived chat rows ─────────────────────────────────────────────────────

  const friendChats = useMemo(() => friends.map((f) => ({
    key: `friend:${f.id}`,
    kind: 'friend',
    id: f.id,
    name: f.nickname || f.email || '好友',
    data: f,
    lastMessage: f.lastMessage,
    unreadCount: f.unreadCount || 0,
    typing: Boolean(f.typing),
    sortAt: f.sortAt,
  })), [friends]);

  const groupChats = useMemo(() => groups.map((g) => ({
    key: `group:${g.id}`,
    kind: 'group',
    id: g.id,
    name: g.name,
    data: g,
    lastMessage: g.lastMessage,
    unreadCount: g.unreadCount || 0,
    typing: Boolean(g.typing),
    sortAt: g.sortAt,
  })), [groups]);

  const allChats = useMemo(
    () => [...friendChats, ...groupChats].sort((a, b) => new Date(b.sortAt || 0) - new Date(a.sortAt || 0)),
    [friendChats, groupChats],
  );

  const matches = useCallback((chat) => {
    const text = query.trim().toLowerCase();
    if (!text) return true;
    return chat.name.toLowerCase().includes(text)
      || String(chat.data?.zongchuanId || '').includes(text)
      || String(chat.lastMessage?.preview || '').toLowerCase().includes(text);
  }, [query]);

  const visibleChats = useMemo(
    () => allChats.filter((c) => c.lastMessage || c.unreadCount).filter(matches),
    [allChats, matches],
  );
  const visibleFriends = useMemo(() => friendChats.filter(matches), [friendChats, matches]);
  const visibleGroups = useMemo(() => groupChats.filter(matches), [groupChats, matches]);
  const totalUnread = useMemo(() => allChats.reduce((sum, c) => sum + (c.unreadCount || 0), 0), [allChats]);

  const activeChat = useMemo(() => {
    if (!selected) return null;
    const pool = selected.kind === 'friend' ? friendChats : groupChats;
    return pool.find((c) => c.id === selected.id) || null;
  }, [selected, friendChats, groupChats]);

  const isFriendChat = selected?.kind === 'friend';
  const isGroupChat = selected?.kind === 'group';
  const otherUser = isFriendChat ? activeChat?.data : null;

  // ── Notices auto-dismiss ──────────────────────────────────────────────────

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 3600);
    return () => clearTimeout(timer);
  }, [notice]);

  // ── Loading ───────────────────────────────────────────────────────────────

  const loadOverview = useCallback(async () => {
    const data = await api('/api/social/overview');
    setFriends(data.friends || []);
    setGroups(data.groups || []);
    setRequests({ incoming: data.requests?.incoming || [], outgoing: data.requests?.outgoing || [] });
    try {
      sessionStorage.setItem('zy_chat_overview_v2', JSON.stringify({
        friends: data.friends, groups: data.groups, requests: data.requests,
      }));
    } catch { /* private mode */ }
  }, []);

  // Warm start from the last snapshot so the list is never blank on entry.
  useEffect(() => {
    try {
      const cached = JSON.parse(sessionStorage.getItem('zy_chat_overview_v2') || 'null');
      if (cached?.friends) {
        setFriends(cached.friends);
        setGroups(cached.groups || []);
        setRequests({ incoming: cached.requests?.incoming || [], outgoing: cached.requests?.outgoing || [] });
      }
    } catch { /* ignore */ }
  }, []);

  const scrollToBottom = useCallback((behavior = 'smooth') => {
    msgEndRef.current?.scrollIntoView({ behavior, block: 'end' });
    atBottomRef.current = true;
    setAtBottom(true);
    setNewBelow(0);
  }, []);

  const loadMessages = useCallback(async ({ reset = false } = {}) => {
    const chat = selectedRef.current;
    if (!chat) return;
    const since = reset ? '' : sinceRef.current;
    const suffix = since ? `since=${encodeURIComponent(since)}` : '';
    const url = chat.kind === 'friend'
      ? `/api/social/messages?friendId=${encodeURIComponent(chat.id)}${suffix ? `&${suffix}` : ''}`
      : `/api/social/groups/${encodeURIComponent(chat.id)}/messages${suffix ? `?${suffix}` : ''}`;

    const data = await api(url);
    if (selectedRef.current?.id !== chat.id) return; // user switched mid-flight

    setTypingCount((data.typing || []).length);
    const incoming = data.messages || [];
    setMessages((prev) => {
      const merged = mergeMessages(prev, incoming, { replace: reset });
      if (merged === prev) return prev;
      const added = incoming.filter((m) => !prev.some((p) => p.id === m.id));
      const fromOthers = added.filter((m) => m.fromUserId !== currentUser?.id);
      if (reset || atBottomRef.current) {
        requestAnimationFrame(() => scrollToBottom(reset ? 'auto' : 'smooth'));
      } else if (fromOthers.length) {
        setNewBelow((n) => n + fromOthers.length);
      }
      return merged;
    });
    sinceRef.current = data.since || newestStamp(incoming) || sinceRef.current;
  }, [currentUser?.id, scrollToBottom]);

  // ── Open a conversation ───────────────────────────────────────────────────

  const openChat = useCallback((chat) => {
    setSelected({ kind: chat.kind, id: chat.id });
    setMessages([]);
    setDraft('');
    setReplyTo(null);
    setEditing(null);
    setChatSearch(null);
    setNewBelow(0);
    setTypingCount(0);
    sinceRef.current = '';
    atBottomRef.current = true;
    setAtBottom(true);
    setUnreadMarkAt(chat.unreadCount > 0 ? chat.unreadCount : null);

    // Optimistically clear the badge; the server confirms on the next poll.
    if (chat.kind === 'friend') {
      setFriends((prev) => prev.map((f) => (f.id === chat.id ? { ...f, unreadCount: 0 } : f)));
    } else {
      setGroups((prev) => prev.map((g) => (g.id === chat.id ? { ...g, unreadCount: 0 } : g)));
    }
    api('/api/social/chats/read', {
      method: 'POST',
      body: JSON.stringify({ chatType: chat.kind, chatId: chat.id }),
    }).catch(() => {});
  }, []);

  const closeChat = useCallback(() => {
    setSelected(null);
    setMessages([]);
    setChatSearch(null);
    sinceRef.current = '';
  }, []);

  useEffect(() => {
    if (!selected) return undefined;
    loadMessages({ reset: true }).catch((e) => setNotice(e.message));
    return undefined;
  }, [selected?.kind, selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // A full-screen chat behaves like its own screen: hardware/browser back closes
  // it instead of leaving the site, and the page underneath stops scrolling.
  const popGuard = useRef(false);
  useEffect(() => {
    if (!fullscreen) return undefined;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    window.history.pushState({ zyChat: true }, '');
    const onPop = () => { popGuard.current = true; closeChat(); };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      document.body.style.overflow = overflow;
      if (popGuard.current) popGuard.current = false;
      else if (window.history.state?.zyChat) window.history.back();
    };
  }, [fullscreen, closeChat]);

  // ── Polling ───────────────────────────────────────────────────────────────

  useEffect(() => {
    let alive = true;
    let timer = null;
    let first = true;
    const tick = async () => {
      if (!alive) return;
      // The first fetch always runs; later ticks idle while the tab is hidden.
      if (first || !document.hidden) {
        first = false;
        await loadOverview().catch(() => {});
      }
      if (alive) timer = setTimeout(tick, OVERVIEW_POLL_MS);
    };
    tick();
    const onVisible = () => { if (!document.hidden) loadOverview().catch(() => {}); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { alive = false; clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [loadOverview]);

  useEffect(() => {
    if (!selected) return undefined;
    let alive = true;
    let timer = null;
    const tick = async () => {
      if (!alive) return;
      if (!document.hidden) await loadMessages().catch(() => {});
      if (alive) timer = setTimeout(tick, MESSAGE_POLL_MS);
    };
    timer = setTimeout(tick, MESSAGE_POLL_MS);
    return () => { alive = false; clearTimeout(timer); };
  }, [selected?.kind, selected?.id, loadMessages]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Scroll tracking ───────────────────────────────────────────────────────

  const handleScroll = useCallback(() => {
    const el = msgListRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 100;
    if (near === atBottomRef.current) return; // avoid a render on every scroll frame
    atBottomRef.current = near;
    setAtBottom(near);
    if (near) setNewBelow(0);
  }, []);

  // ── Video element wiring ──────────────────────────────────────────────────

  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
      if (localStream) localVideoRef.current.play?.().catch(() => {});
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
      if (remoteStream) remoteVideoRef.current.play?.().catch(() => {});
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = remoteStream;
      if (remoteStream) {
        remoteAudioRef.current.play?.()
          .then(() => setRemotePlaybackBlocked(false))
          .catch(() => setRemotePlaybackBlocked(true));
      }
    }
  }, [remoteStream]);

  // ── WebRTC ────────────────────────────────────────────────────────────────

  const postIce = useCallback(async (callId, candidate) => {
    if (!callId || !candidate) return;
    await api(`/api/social/calls/${callId}/ice`, { method: 'POST', body: JSON.stringify({ candidate }) });
  }, []);

  const flushPendingIce = useCallback((callId) => {
    pendingIceRef.current.splice(0).forEach((c) => postIce(callId, c).catch(() => {}));
  }, [postIce]);

  const createPeer = useCallback(() => {
    if (!window.RTCPeerConnection) throw new Error('当前浏览器不支持网页通话');
    const peer = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    peer.onicecandidate = (e) => {
      if (!e.candidate) return;
      const c = e.candidate.toJSON ? e.candidate.toJSON() : e.candidate;
      if (callIdRef.current) postIce(callIdRef.current, c).catch(() => {});
      else pendingIceRef.current.push(c);
    };
    peer.ontrack = (e) => {
      setCallStatus('已接通');
      setRemoteStream(e.streams?.[0] || new MediaStream([e.track]));
    };
    peer.onconnectionstatechange = () => {
      const s = peer.connectionState;
      if (s === 'connecting') setCallStatus('连接中');
      if (s === 'connected') setCallStatus('已接通');
      if (['failed', 'disconnected'].includes(s)) setCallStatus('连接不稳定');
      if (s === 'closed') setCallStatus('已结束');
    };
    peer.oniceconnectionstatechange = () => {
      const s = peer.iceConnectionState;
      if (s === 'checking') setCallStatus('正在穿透网络');
      if (['connected', 'completed'].includes(s)) setCallStatus('已接通');
      if (['failed', 'disconnected'].includes(s)) setCallStatus('网络无法直连');
    };
    peerRef.current = peer;
    return peer;
  }, [postIce]);

  const stopLocalStream = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
  }, []);

  const clearCallState = useCallback(() => {
    peerRef.current?.close();
    peerRef.current = null;
    callIdRef.current = null;
    pendingIceRef.current = [];
    seenIceRef.current = new Set();
    stopLocalStream();
    setActiveCall(null);
    setIncomingCall(null);
    setCallStatus('');
    setRemotePlaybackBlocked(false);
  }, [setActiveCall, stopLocalStream]);

  const applyRemoteCandidates = useCallback(async (call) => {
    const peer = peerRef.current;
    if (!peer?.remoteDescription || !call?.iceCandidates?.length) return;
    const remote = call.iceCandidates.filter((item) => item.fromUserId !== currentUser?.id);
    for (const item of remote) {
      if (!item?.id || seenIceRef.current.has(item.id)) continue;
      try {
        await peer.addIceCandidate(new RTCIceCandidate(item.candidate));
        seenIceRef.current.add(item.id);
      } catch { /* retried on the next poll */ }
    }
  }, [currentUser?.id]);

  const fetchCallUpdates = useCallback(async () => {
    const data = await api('/api/social/calls');
    const calls = data.calls || [];
    const current = activeCallRef.current;

    if (current) {
      const call = calls.find((c) => c.id === current.id);
      if (!call || call.status === 'ended') {
        clearCallState();
        loadMessages().catch(() => {});
        return;
      }
      if (call.answer && current.role === 'caller' && peerRef.current && !peerRef.current.remoteDescription) {
        await peerRef.current.setRemoteDescription(new RTCSessionDescription(call.answer));
      }
      await applyRemoteCandidates(call);
      setActiveCall({ ...current, ...call });
      return;
    }

    setIncomingCall(calls.find((c) => c.toUserId === currentUser?.id && c.status === 'ringing') || null);
  }, [applyRemoteCandidates, clearCallState, currentUser?.id, loadMessages, setActiveCall]);

  useEffect(() => {
    let alive = true;
    let timer = null;
    // Calls keep polling even in a background tab so an incoming ring lands.
    const tick = async () => {
      if (!alive) return;
      await fetchCallUpdates().catch(() => {});
      if (alive) timer = setTimeout(tick, 2000);
    };
    tick();
    return () => { alive = false; clearTimeout(timer); };
  }, [fetchCallUpdates]);

  // ── Friend / group actions ────────────────────────────────────────────────

  const searchUsers = async (text) => {
    const value = String(text || '').trim();
    if (!value) { setSearchResults([]); return; }
    try {
      const data = await api(`/api/social/search?q=${encodeURIComponent(value)}`);
      setSearchResults(data.results || []);
      if (!data.results?.length) setNotice('没有找到这个用户');
    } catch (e) { setNotice(e.message); }
  };

  const addFriend = async (targetUserId) => {
    try {
      await api('/api/social/friend-requests', { method: 'POST', body: JSON.stringify({ targetUserId }) });
      setSearchResults((prev) => prev.map((u) => (u.id === targetUserId ? { ...u, friendStatus: 'pending_sent' } : u)));
      await loadOverview();
      setNotice('好友申请已发送');
    } catch (e) { setNotice(e.message); }
  };

  const respondRequest = async (requestId, action) => {
    try {
      await api(`/api/social/friend-requests/${requestId}/respond`, { method: 'POST', body: JSON.stringify({ action }) });
      await loadOverview();
      setNotice(action === 'accept' ? '已同意好友申请' : '已拒绝好友申请');
    } catch (e) { setNotice(e.message); }
  };

  const createGroup = async (name, memberIds) => {
    try {
      const data = await api('/api/social/groups', { method: 'POST', body: JSON.stringify({ name, memberIds }) });
      await loadOverview();
      setSegment('chats');
      openChat({ kind: 'group', id: data.group.id, unreadCount: 0 });
      setNotice('群聊创建成功');
    } catch (e) { setNotice(e.message); throw e; }
  };

  const addMember = async (userId) => {
    if (!selected) return;
    try {
      await api(`/api/social/groups/${selected.id}/members`, { method: 'POST', body: JSON.stringify({ userId }) });
      await loadOverview();
      setNotice('已添加成员');
    } catch (e) { setNotice(e.message); }
  };

  const leaveGroup = async () => {
    if (!selected) return;
    if (!window.confirm('确定要退出这个群聊吗？')) return;
    try {
      await api(`/api/social/groups/${selected.id}/members/me`, { method: 'DELETE' });
      setShowGroupInfo(false);
      closeChat();
      await loadOverview();
      setNotice('已退出群聊');
    } catch (e) { setNotice(e.message); }
  };

  // ── Sending ───────────────────────────────────────────────────────────────

  const postMessage = useCallback(async (payload) => {
    const chat = selectedRef.current;
    if (!chat) throw new Error('请先选择聊天');
    return chat.kind === 'friend'
      ? api('/api/social/messages', { method: 'POST', body: JSON.stringify({ toUserId: chat.id, ...payload }) })
      : api(`/api/social/groups/${chat.id}/messages`, { method: 'POST', body: JSON.stringify(payload) });
  }, []);

  const sendText = useCallback(async () => {
    const text = draft.trim();
    if (!selected || !text) return;

    if (editing) {
      const target = editing;
      setEditing(null);
      setDraft('');
      try {
        const data = await api(`/api/social/messages/${target.id}`, { method: 'PATCH', body: JSON.stringify({ text }) });
        setMessages((prev) => upsertMessage(prev, data.message));
      } catch (e) { setNotice(e.message); setDraft(text); }
      return;
    }

    const localId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const payload = { text, replyToId: replyTo?.id || undefined };
    const optimistic = {
      id: localId,
      fromUserId: currentUser?.id,
      toUserId: selected.kind === 'friend' ? selected.id : null,
      fromUser: currentUser,
      text,
      type: 'text',
      attachment: null,
      reactions: [],
      replyTo: replyTo ? { id: replyTo.id, nickname: replyTo.nickname, text: replyTo.text } : null,
      createdAt: new Date().toISOString(),
      pending: true,
    };
    setDraft('');
    setReplyTo(null);
    setMessages((prev) => [...prev, optimistic]);
    requestAnimationFrame(() => scrollToBottom('smooth'));

    try {
      const data = await postMessage(payload);
      setMessages((prev) => upsertMessage(prev, data.message, localId));
      loadOverview().catch(() => {});
    } catch (e) {
      setNotice(e.message);
      setMessages((prev) => prev.map((m) => (m.id === localId ? { ...m, pending: false, failed: true, _payload: payload } : m)));
    }
  }, [draft, selected, editing, replyTo, currentUser, postMessage, scrollToBottom, loadOverview]);

  const retryMessage = useCallback(async (message) => {
    setMessages((prev) => prev.map((m) => (m.id === message.id ? { ...m, failed: false, pending: true } : m)));
    try {
      const data = await postMessage(message._payload || { text: message.text });
      setMessages((prev) => upsertMessage(prev, data.message, message.id));
    } catch (e) {
      setNotice(e.message);
      setMessages((prev) => prev.map((m) => (m.id === message.id ? { ...m, pending: false, failed: true } : m)));
    }
  }, [postMessage]);

  const sendAttachment = useCallback(async (file, extra = {}) => {
    if (!selectedRef.current) return;
    if (file.size > ATTACHMENT_LIMIT_BYTES) { setNotice('文件太大，单个附件最多 20MB'); return; }
    setUploading(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      const data = await postMessage({
        text: draft.trim() || undefined,
        replyToId: replyTo?.id || undefined,
        attachment: {
          name: file.name || 'file',
          mimeType: file.type || 'application/octet-stream',
          dataUrl,
          ...extra,
        },
      });
      setDraft('');
      setReplyTo(null);
      setMessages((prev) => upsertMessage(prev, data.message));
      requestAnimationFrame(() => scrollToBottom('smooth'));
      loadOverview().catch(() => {});
    } catch (e) {
      setNotice(e.message);
    } finally {
      setUploading(false);
    }
  }, [draft, replyTo, postMessage, scrollToBottom, loadOverview]);

  const sendVoice = useCallback(async (blob, seconds) => {
    if (!selectedRef.current) return;
    setUploading(true);
    try {
      const dataUrl = await blobToDataUrl(blob);
      const data = await postMessage({
        attachment: {
          name: `voice-${Date.now()}.webm`,
          mimeType: blob.type || 'audio/webm',
          dataUrl,
          voice: true,
          duration: seconds,
        },
      });
      setMessages((prev) => upsertMessage(prev, data.message));
      requestAnimationFrame(() => scrollToBottom('smooth'));
      loadOverview().catch(() => {});
    } catch (e) {
      setNotice(e.message);
    } finally {
      setUploading(false);
    }
  }, [postMessage, scrollToBottom, loadOverview]);

  const pickAttachment = useCallback((accept) => {
    const input = fileInputRef.current;
    if (!input || uploading) return;
    input.accept = accept;
    input.value = '';
    input.click();
  }, [uploading]);

  const onFilePicked = (event) => {
    const file = event.target.files?.[0];
    if (file) sendAttachment(file);
  };

  const pingTyping = useCallback(() => {
    const chat = selectedRef.current;
    if (!chat) return;
    api('/api/social/typing', {
      method: 'POST',
      body: JSON.stringify({ chatType: chat.kind, chatId: chat.id }),
    }).catch(() => {});
  }, []);

  // Drag & drop plus clipboard paste, the way desktop chat apps behave.
  const onDrop = useCallback((event) => {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file && selectedRef.current) sendAttachment(file);
  }, [sendAttachment]);

  useEffect(() => {
    if (!selected) return undefined;
    const onPaste = (event) => {
      const item = [...(event.clipboardData?.items || [])].find((i) => i.kind === 'file');
      const file = item?.getAsFile();
      if (file) { event.preventDefault(); sendAttachment(file); }
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [selected, sendAttachment]);

  // ── Message actions ───────────────────────────────────────────────────────

  const toggleReaction = useCallback(async (messageId, emoji) => {
    if (String(messageId).startsWith('local-')) return;
    try {
      const data = await api(`/api/social/messages/${messageId}/reactions`, {
        method: 'POST', body: JSON.stringify({ emoji }),
      });
      setMessages((prev) => upsertMessage(prev, data.message));
    } catch (e) { setNotice(e.message); }
  }, []);

  const jumpToMessage = useCallback((messageId) => {
    const el = msgListRef.current?.querySelector(`[data-message-id="${messageId}"]`);
    if (!el) { setNotice('原消息不在当前记录里'); return; }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightId(messageId);
    setTimeout(() => setHighlightId((id) => (id === messageId ? null : id)), 1600);
  }, []);

  const runMenuAction = useCallback(async (action, message) => {
    if (action === 'reply') {
      setReplyTo({
        id: message.id,
        nickname: message.fromUserId === currentUser?.id ? '你' : (message.fromUser?.nickname || otherUser?.nickname || '对方'),
        text: message.text || (message.attachment ? `[${message.attachment.kind === 'image' ? '图片' : '附件'}]` : ''),
      });
      return;
    }
    if (action === 'copy') {
      await copyText(message.text || '');
      setNotice('已复制');
      return;
    }
    if (action === 'forward') { setForwarding(message); return; }
    if (action === 'download') { window.open(message.attachment.url, '_blank', 'noopener'); return; }
    if (action === 'edit') { setEditing(message); setDraft(message.text || ''); return; }
    if (action === 'delete') {
      try {
        const data = await api(`/api/social/messages/${message.id}`, { method: 'DELETE' });
        setMessages((prev) => upsertMessage(prev, data.message));
        loadOverview().catch(() => {});
      } catch (e) { setNotice(e.message); }
    }
  }, [currentUser?.id, otherUser?.nickname, loadOverview]);

  const forwardTo = useCallback(async (targets) => {
    try {
      await api('/api/social/messages/forward', {
        method: 'POST', body: JSON.stringify({ messageId: forwarding.id, targets }),
      });
      setNotice(`已转发到 ${targets.length} 个聊天`);
      loadOverview().catch(() => {});
    } catch (e) { setNotice(e.message); }
  }, [forwarding, loadOverview]);

  // ── Calls ─────────────────────────────────────────────────────────────────

  const getCallMedia = async (type) => {
    if (!window.isSecureContext) throw new Error('网页通话必须在 HTTPS 下使用');
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('当前浏览器不支持摄像头/麦克风');
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true, video: type === 'video' ? { facingMode: 'user' } : false,
    });
    localStreamRef.current = stream;
    setLocalStream(stream);
    return stream;
  };

  const startCall = async (type) => {
    if (!selected || !isFriendChat || activeCallRef.current) return;
    setCallStatus('正在打开麦克风');
    try {
      const stream = await getCallMedia(type);
      setCallStatus('正在呼叫');
      const peer = createPeer();
      stream.getTracks().forEach((t) => peer.addTrack(t, stream));
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      const data = await api('/api/social/calls/start', {
        method: 'POST', body: JSON.stringify({ toUserId: selected.id, type, offer }),
      });
      callIdRef.current = data.call.id;
      flushPendingIce(data.call.id);
      setCallStatus('等待对方接听');
      setActiveCall({ ...data.call, role: 'caller' });
      loadMessages().catch(() => {});
    } catch (e) {
      clearCallState();
      setNotice(e.name === 'NotAllowedError' ? '浏览器没有获得摄像头/麦克风权限' : e.message);
    }
  };

  const acceptIncomingCall = async () => {
    const call = incomingCall;
    if (!call || activeCallRef.current) return;
    setCallStatus('正在接听');
    try {
      callIdRef.current = call.id;
      const stream = await getCallMedia(call.type);
      setCallStatus('正在连接');
      const peer = createPeer();
      stream.getTracks().forEach((t) => peer.addTrack(t, stream));
      await peer.setRemoteDescription(new RTCSessionDescription(call.offer));
      await applyRemoteCandidates(call);
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      const data = await api(`/api/social/calls/${call.id}/answer`, { method: 'POST', body: JSON.stringify({ answer }) });
      flushPendingIce(call.id);
      setIncomingCall(null);
      setCallStatus('连接中');
      setActiveCall({ ...data.call, role: 'callee' });
    } catch (e) {
      clearCallState();
      setNotice(e.name === 'NotAllowedError' ? '浏览器没有获得摄像头/麦克风权限' : e.message);
    }
  };

  const rejectIncomingCall = async () => {
    if (!incomingCall) return;
    await api(`/api/social/calls/${incomingCall.id}/end`, { method: 'POST' }).catch(() => {});
    setIncomingCall(null);
  };

  const endActiveCall = async () => {
    const call = activeCallRef.current;
    if (call?.id) await api(`/api/social/calls/${call.id}/end`, { method: 'POST' }).catch(() => {});
    clearCallState();
    loadMessages().catch(() => {});
  };

  // ── Rendered message rows ─────────────────────────────────────────────────

  const searchTerm = (chatSearch || '').trim().toLowerCase();
  const rows = useMemo(() => {
    const source = searchTerm
      ? messages.filter((m) => (m.text || '').toLowerCase().includes(searchTerm))
      : messages;
    // Walk back from the newest message until we have passed as many incoming
    // messages as were unread when the chat was opened.
    let unreadIndex = -1;
    if (unreadMarkAt && !searchTerm) {
      let remaining = unreadMarkAt;
      for (let i = source.length - 1; i >= 0; i -= 1) {
        if (source[i].fromUserId === currentUser?.id) continue;
        remaining -= 1;
        if (remaining === 0) { unreadIndex = i; break; }
      }
    }

    const out = [];
    source.forEach((message, index) => {
      const prev = source[index - 1];
      const next = source[index + 1];
      if (!prev || !sameDay(prev.createdAt, message.createdAt)) {
        out.push({ type: 'day', key: `day-${message.id}`, label: formatDayLabel(message.createdAt) });
      }
      if (index === unreadIndex && message.fromUserId !== currentUser?.id) {
        out.push({ type: 'unread', key: `unread-${message.id}` });
      }
      const isRun = (a, b) => a && b
        && a.fromUserId === b.fromUserId
        && a.type !== 'call' && b.type !== 'call'
        && Math.abs(new Date(b.createdAt) - new Date(a.createdAt)) < RUN_GAP_MS
        && sameDay(a.createdAt, b.createdAt);
      out.push({
        type: 'msg',
        key: message.id,
        message,
        isFirstOfRun: !isRun(prev, message),
        isLastOfRun: !isRun(message, next),
      });
    });
    return out;
  }, [messages, searchTerm, unreadMarkAt, currentUser?.id]);

  // ── Layout ────────────────────────────────────────────────────────────────

  const rootClass = fullscreen
    ? 'fixed inset-0 z-[1100] flex overflow-hidden bg-cream'
    : 'fixed left-0 right-0 top-[var(--app-header-h)] bottom-[var(--app-nav-h)] z-20 flex overflow-hidden bg-cream md:bottom-0';
  const rootStyle = fullscreen && viewportBox
    ? { top: viewportBox.top, height: viewportBox.height, bottom: 'auto' }
    : undefined;

  const subtitle = isGroupChat
    ? (typingCount > 0 ? '有人正在输入…' : `${activeChat?.data?.memberIds?.length || 0} 位成员`)
    : (typingCount > 0 ? '正在输入…' : formatLastSeen(otherUser));

  return (
    <div className={rootClass} style={rootStyle}>
      <input ref={fileInputRef} type="file" className="hidden" onChange={onFilePicked} />

      <CallOverlay
        incomingCall={incomingCall}
        activeCall={activeCall}
        localStream={localStream}
        remoteStream={remoteStream}
        localVideoRef={localVideoRef}
        remoteVideoRef={remoteVideoRef}
        remoteAudioRef={remoteAudioRef}
        callStatus={callStatus}
        remotePlaybackBlocked={remotePlaybackBlocked}
        onPlayRemoteAudio={() => remoteAudioRef.current?.play?.()
          .then(() => setRemotePlaybackBlocked(false))
          .catch(() => setRemotePlaybackBlocked(true))}
        onAccept={acceptIncomingCall}
        onReject={rejectIncomingCall}
        onEnd={endActiveCall}
      />

      {showCreateGroup && (
        <CreateGroupModal friends={friends} onClose={() => setShowCreateGroup(false)} onCreate={createGroup} />
      )}
      {showGroupInfo && isGroupChat && activeChat && (
        <GroupInfoModal
          group={activeChat.data}
          friends={friends}
          currentUser={currentUser}
          onAdd={addMember}
          onLeave={leaveGroup}
          onClose={() => setShowGroupInfo(false)}
        />
      )}
      {forwarding && (
        <ForwardModal chats={allChats} onClose={() => setForwarding(null)} onForward={forwardTo} />
      )}
      {lightbox && <ImageLightbox attachment={lightbox} onClose={() => setLightbox(null)} />}
      {menuTarget && (
        <MessageMenu
          target={menuTarget}
          currentUserId={currentUser?.id}
          onClose={() => setMenuTarget(null)}
          onAction={runMenuAction}
          onReact={toggleReaction}
        />
      )}

      <div className="flex h-full w-full">
        <ChatList
          className={`${selected ? 'hidden md:flex' : 'flex'} w-full shrink-0 border-r border-black/[0.07] md:w-[300px]`}
          currentUser={currentUser}
          chats={visibleChats}
          friends={visibleFriends}
          groups={visibleGroups}
          requests={requests}
          activeKey={selected ? `${selected.kind}:${selected.id}` : ''}
          segment={segment}
          onSegmentChange={setSegment}
          query={query}
          onQueryChange={setQuery}
          onSelect={openChat}
          onRespondRequest={respondRequest}
          onOpenCreateGroup={() => setShowCreateGroup(true)}
          onSearchUsers={searchUsers}
          searchResults={searchResults}
          onAddFriend={addFriend}
          onClearSearch={() => setSearchResults([])}
          totalUnread={totalUnread}
        />

        <section
          className={`${selected ? 'flex' : 'hidden md:flex'} chat-wallpaper min-w-0 flex-1 flex-col`}
          style={chatBoardStyle(currentUser)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDrop}
        >
          {!selected ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <div className="mb-3 flex h-20 w-20 items-center justify-center rounded-full bg-white/70 text-jade/70 shadow-sm">
                    <Icon name="chat" className="h-9 w-9" />
                  </div>
              <div className="text-sm font-semibold text-gray-500">选择一个聊天开始吧</div>
              <div className="mt-1 text-xs text-gray-400">支持文字、图片、视频、文件、语音与通话</div>
            </div>
          ) : (
            <>
              {/* Header — clears the notch when the chat takes over the screen. */}
              <div
                className="flex shrink-0 items-center gap-2 border-b border-black/[0.07] bg-white/90 px-2 py-2 backdrop-blur-md sm:px-3"
                style={fullscreen && !viewportBox ? { paddingTop: 'max(env(safe-area-inset-top), 8px)' } : undefined}
              >
                <button
                  type="button"
                  onClick={closeChat}
                  aria-label="返回"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-gray-500 transition hover:bg-black/[0.05] md:hidden"
                >
                  <IcoBack className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={() => isGroupChat && setShowGroupInfo(true)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1 py-1 text-left transition hover:bg-black/[0.03]"
                >
                  <ChatAvatar chat={activeChat} size="md" showPresence />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold text-gray-900">{activeChat?.name}</span>
                    <span className={`block truncate text-[12px] ${typingCount > 0 || otherUser?.online ? 'text-jade' : 'text-gray-400'}`}>
                      {subtitle}
                    </span>
                  </span>
                </button>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => setChatSearch((v) => (v === null ? '' : null))}
                    aria-label="搜索聊天记录"
                    className={`flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-black/[0.05] ${chatSearch !== null ? 'text-jade' : 'text-gray-500'}`}
                  >
                    <IcoSearch className="h-[19px] w-[19px]" />
                  </button>
                  {isFriendChat && (
                    <>
                      <button
                        type="button"
                        onClick={() => startCall('voice')}
                        disabled={Boolean(activeCall)}
                        aria-label="语音通话"
                        className="flex h-10 w-10 items-center justify-center rounded-full text-gray-500 transition hover:bg-black/[0.05] hover:text-jade disabled:opacity-40"
                      >
                        <IcoPhone className="h-[19px] w-[19px]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startCall('video')}
                        disabled={Boolean(activeCall)}
                        aria-label="视频通话"
                        className="flex h-10 w-10 items-center justify-center rounded-full text-gray-500 transition hover:bg-black/[0.05] hover:text-jade disabled:opacity-40"
                      >
                        <IcoVideo className="h-[19px] w-[19px]" />
                      </button>
                    </>
                  )}
                  {isGroupChat && (
                    <button
                      type="button"
                      onClick={() => setShowGroupInfo(true)}
                      aria-label="群聊信息"
                      className="flex h-10 w-10 items-center justify-center rounded-full text-gray-500 transition hover:bg-black/[0.05]"
                    >
                      <IcoDots className="h-[19px] w-[19px]" />
                    </button>
                  )}
                </div>
              </div>

              {chatSearch !== null && (
                <div className="flex shrink-0 items-center gap-2 border-b border-black/[0.07] bg-white/90 px-3 py-2 backdrop-blur-md">
                  <IcoSearch className="h-[18px] w-[18px] shrink-0 text-gray-400" />
                  <input
                    value={chatSearch}
                    onChange={(e) => setChatSearch(e.target.value)}
                    placeholder="在聊天记录中搜索"
                    autoFocus
                    className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none"
                  />
                  <span className="shrink-0 text-xs text-gray-400">
                    {searchTerm ? `${rows.filter((r) => r.type === 'msg').length} 条` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => setChatSearch(null)}
                    aria-label="关闭搜索"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-black/5"
                  >
                    <IcoClose className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* Messages */}
              <div className="relative min-h-0 flex-1">
                <div
                  ref={msgListRef}
                  onScroll={handleScroll}
                  className="h-full overflow-y-auto overscroll-contain px-2 py-3 sm:px-4"
                  style={{ WebkitOverflowScrolling: 'touch', overflowAnchor: 'none' }}
                >
                  {rows.length === 0 && (
                    <div className="flex h-full items-center justify-center">
                      <div className="rounded-2xl bg-white/70 px-4 py-2.5 text-sm text-gray-500 shadow-sm">
                        {searchTerm ? '没有找到相关消息' : '还没有消息，打个招呼吧 👋'}
                      </div>
                    </div>
                  )}

                  {rows.map((row) => {
                    if (row.type === 'day') {
                      return (
                        <div key={row.key} className="sticky top-0 z-10 flex justify-center py-2">
                          <span className="rounded-full bg-black/[0.45] px-3 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
                            {row.label}
                          </span>
                        </div>
                      );
                    }
                    if (row.type === 'unread') {
                      return (
                        <div key={row.key} className="my-3 flex items-center gap-3">
                          <span className="h-px flex-1 bg-jade/30" />
                          <span className="text-[11px] font-bold text-jade">以下为新消息</span>
                          <span className="h-px flex-1 bg-jade/30" />
                        </div>
                      );
                    }
                    return (
                      <MessageBubble
                        key={row.key}
                        message={row.message}
                        currentUser={currentUser}
                        otherUser={otherUser}
                        isGroup={isGroupChat}
                        isFirstOfRun={row.isFirstOfRun}
                        isLastOfRun={row.isLastOfRun}
                        highlighted={highlightId === row.message.id}
                        onContextMenu={(message, rect, mine) => setMenuTarget({ message, rect, mine })}
                        onOpenImage={setLightbox}
                        onToggleReaction={toggleReaction}
                        onJumpTo={jumpToMessage}
                        onRetry={retryMessage}
                      />
                    );
                  })}
                  <div ref={msgEndRef} className="h-1" />
                </div>

                {!atBottom && (
                  <button
                    type="button"
                    onClick={() => scrollToBottom('smooth')}
                    aria-label="回到最新消息"
                    className="absolute bottom-4 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-gray-600 shadow-lg transition active:scale-90 sm:right-5"
                  >
                    <IcoChevronDown className="h-5 w-5" />
                    {newBelow > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-jade px-1 text-[10px] font-bold text-white">
                        {newBelow > 99 ? '99+' : newBelow}
                      </span>
                    )}
                  </button>
                )}
              </div>

              <div style={{ paddingBottom: fullscreen && !viewportBox ? 'env(safe-area-inset-bottom)' : 0 }}>
                <Composer
                  draft={draft}
                  onDraftChange={setDraft}
                  onSend={sendText}
                  onPickAttachment={pickAttachment}
                  onSendVoice={sendVoice}
                  replyTo={replyTo}
                  onCancelReply={() => setReplyTo(null)}
                  editing={editing}
                  onCancelEdit={() => { setEditing(null); setDraft(''); }}
                  uploading={uploading}
                  disabled={!selected}
                  onTyping={pingTyping}
                  onHeightChange={() => { if (atBottomRef.current) msgEndRef.current?.scrollIntoView({ block: 'end' }); }}
                />
              </div>
            </>
          )}
        </section>
      </div>

      {notice && (
        <div className="pointer-events-none absolute left-1/2 top-3 z-[130] -translate-x-1/2">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-gray-900/90 px-4 py-2 text-[13px] font-semibold text-white shadow-lg backdrop-blur-sm">
            {notice}
            <button type="button" onClick={() => setNotice('')} aria-label="关闭提示" className="text-white/60 hover:text-white">
              <IcoClose className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
