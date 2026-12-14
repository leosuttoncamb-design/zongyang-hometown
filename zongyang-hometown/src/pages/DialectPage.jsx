import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { dialectCategories, dialectWordCount } from '../data/dialectWords';
import { dialectDict } from '../data/dialectDict';
import { navigate } from '../utils/router';

const AUDIO_BASE = '/dialect-audio/';
const SERIF = { fontFamily: '"Noto Serif SC", serif' };
/* 字表一次先出多少条——347 条全铺开页面太长 */
const CHAR_PAGE = 60;

/* 县内三种口音（据国家语保工程枞阳调查点） */
const ACCENT_ZONES = [
  {
    zone: '北部口音',
    towns: '麒麟 · 钱桥 · 义津 等乡镇',
    feats: ['有舌尖后声母', '有 -ŋ 韵尾'],
    note: '三者之中最接近桐城话，与桐城方言连成一片。',
    bar: 'from-amber-400 to-orange-500',
    chip: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    zone: '东部口音',
    towns: '老洲 · 陈瑶湖 · 周潭 · 横埠 等乡镇',
    feats: ['无舌尖后声母', '有 -ŋ 韵尾'],
    note: '沿江圩区一带的口音，保留后鼻音而平翘不分。',
    bar: 'from-sky-400 to-blue-500',
    chip: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    zone: '县城及周边口音',
    towns: '枞阳镇 · 铁铜 · 鲟鱼 · 官桥 等',
    feats: ['无舌尖后声母', '无 -ŋ 韵尾'],
    note: '三种口音中影响力最大的一种，通常被视为「枞阳话」的代表音。',
    bar: 'from-rose-400 to-pink-500',
    chip: 'bg-rose-50 text-rose-700 border-rose-200',
    main: true,
  },
];

/* 分类封面用字：取类名首字，做卡片上的水印 */
const catGlyph = (label) => label.charAt(0);

/* 拼音去声调，让搜索框里打 "ou" 也能搜到 "ǒu" */
const plainPinyin = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

/* 跨分类找词条 */
function findWords(q) {
  const key = q.trim();
  if (!key) return [];
  const hits = [];
  dialectCategories.forEach((c) => {
    c.words.forEach((w) => {
      if (w.w.includes(key) || (w.note || '').includes(key)) hits.push({ ...w, _cat: c.label });
    });
  });
  return hits;
}

/* 找方言字：汉字 / 拼音（可不带声调）/ 释义 */
function findChars(q, letter = '全部') {
  const key = q.trim();
  const lower = key.toLowerCase();
  const toneless = plainPinyin(lower);
  return dialectDict.filter((e) => {
    if (letter !== '全部' && e.letter !== letter) return false;
    if (!key) return true;
    return (
      e.char.includes(key) ||
      e.pinyin.toLowerCase().includes(lower) ||
      plainPinyin(e.pinyin.toLowerCase()).includes(toneless) ||
      e.def.includes(key)
    );
  });
}

/* ── 板块大标题 ── */
function SectionBanner({ ordinal, eyebrow, title, subtitle }) {
  return (
    <div className="relative mb-8 overflow-hidden rounded-3xl border border-rose-100 bg-gradient-to-r from-rose-50/80 via-white to-white px-6 py-7 shadow-sm md:px-10 md:py-9">
      <span
        className="pointer-events-none absolute -right-3 -top-8 select-none text-[120px] font-black leading-none text-rose-500/[0.07] md:text-[160px]"
        style={SERIF}
      >
        {ordinal}
      </span>
      <div className="relative z-10">
        <div className="flex items-start gap-4">
          <div className="mt-1 h-14 w-1.5 shrink-0 rounded-full bg-gradient-to-b from-rose-500 to-pink-500" />
          <div className="min-w-0">
            <div className="text-[10px] font-bold tracking-[0.32em] text-rose-400">{eyebrow}</div>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-gray-900 md:text-3xl" style={SERIF}>
              {title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-500 md:text-base">{subtitle}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── 搜索框 ── */
function SearchBox({ value, onChange, placeholder }) {
  return (
    <div className="relative">
      <svg
        className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-rose-300"
        style={{ height: 18, width: 18 }}
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth={2.2}
        stroke="currentColor"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" />
      </svg>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-full border border-rose-200 bg-white py-3.5 pl-12 pr-11 text-base text-gray-700 shadow-sm outline-none transition placeholder:text-gray-300 focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
      />
      {value && (
        <button
          onClick={() => onChange('')}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-300 transition-colors hover:text-gray-500"
          aria-label="清除搜索"
        >
          ✕
        </button>
      )}
    </div>
  );
}

/* ── 总览页上的两个大入口 ── */
function EntryCard({ ordinal, eyebrow, title, desc, stats, action, onClick, index }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      className="group relative flex flex-col overflow-hidden rounded-3xl border border-rose-100 bg-white p-7 text-left shadow-sm transition-all hover:-translate-y-1 hover:border-rose-300 hover:shadow-xl md:p-9"
    >
      <span
        className="pointer-events-none absolute -right-2 -top-8 select-none text-[130px] font-black leading-none text-rose-500/[0.07] transition-colors group-hover:text-rose-500/[0.13] md:text-[160px]"
        style={SERIF}
      >
        {ordinal}
      </span>

      <div className="relative z-10 flex h-full flex-col">
        <div className="text-[10px] font-bold tracking-[0.32em] text-rose-400">{eyebrow}</div>
        <h3 className="mt-2 text-3xl font-black tracking-tight text-gray-900 md:text-4xl" style={SERIF}>
          {title}
        </h3>
        <p className="mt-3 text-sm leading-relaxed text-gray-500 md:text-base">{desc}</p>

        <div className="mt-5 flex flex-wrap gap-2">
          {stats.map((s) => (
            <span key={s} className="rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-600">
              {s}
            </span>
          ))}
        </div>

        <div className="mt-auto flex items-center gap-2 pt-7 text-sm font-black text-rose-600">
          {action}
          <svg
            className="h-4 w-4 transition-transform group-hover:translate-x-1"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </div>
    </motion.button>
  );
}

/* ── 单个词卡：大字 + 音标 + 喇叭 ── */
function WordCard({ item, playingKey, onPlay, index }) {
  const key = item.audio || item.w;
  const isPlaying = playingKey === key;
  const hasAudio = !!item.audio;

  return (
    <motion.div
      className={`group relative flex items-center gap-3 rounded-2xl border bg-white px-5 py-4 transition-all ${
        isPlaying
          ? 'border-rose-400 shadow-md ring-2 ring-rose-100'
          : 'border-gray-100 hover:border-rose-200 hover:shadow-sm'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="truncate text-[26px] font-black leading-tight text-gray-900 md:text-[30px]" style={SERIF}>
          {item.w}
        </div>
        {item.ipa && (
          <div className="mt-1 truncate font-mono text-[15px] leading-snug text-rose-600/90 md:text-[16px]">
            [{item.ipa}]
          </div>
        )}
      </div>

      {hasAudio ? (
        <button
          onClick={() => onPlay(key, AUDIO_BASE + item.audio)}
          aria-label={`播放 ${item.w} 的枞阳话读音`}
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-all active:scale-95 ${
            isPlaying ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
          }`}
        >
          {isPlaying ? (
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M11 5L6 9H2v6h4l5 4V5z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13" />
            </svg>
          )}
        </button>
      ) : (
        <span className="shrink-0 rounded-full bg-gray-50 px-2.5 py-1 text-[10px] font-bold text-gray-300">
          暂无音频
        </span>
      )}
    </motion.div>
  );
}

/* ── 分类封面卡：点进去才看到词条 ── */
function CategoryCard({ cat, onOpen, index }) {
  const audioCount = cat.words.filter((w) => w.audio).length;

  return (
    <motion.button
      type="button"
      onClick={() => onOpen(cat)}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-rose-100 bg-white p-5 text-left transition-all hover:-translate-y-1 hover:border-rose-300 hover:shadow-lg md:p-6"
    >
      <span
        className="pointer-events-none absolute -right-2 -top-3 select-none text-[76px] font-black leading-none text-rose-500/[0.07] transition-colors group-hover:text-rose-500/[0.13]"
        style={SERIF}
      >
        {catGlyph(cat.label)}
      </span>

      <div className="relative z-10">
        <h3 className="text-xl font-black text-gray-900 md:text-2xl" style={SERIF}>
          {cat.label}
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-gray-400 md:text-sm">{cat.desc}</p>
        <div className="mt-4 flex items-center gap-2">
          <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600">
            {cat.words.length} 词
          </span>
          <span className="rounded-full bg-gray-50 px-2.5 py-1 text-[11px] font-bold text-gray-400">
            {audioCount} 段录音
          </span>
          <svg
            className="ml-auto h-4 w-4 text-gray-300 transition-all group-hover:translate-x-0.5 group-hover:text-rose-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </div>
    </motion.button>
  );
}

/* ── 方言字条：字 + 拼音 + 词性 + 释义/例句/注意 ── */
function CharCard({ entry }) {
  const [open, setOpen] = useState(false);

  /* 释义开头的词性已经做成了标签，正文里就不再重复一遍 */
  let body = entry.def;
  if (entry.pos && (body.startsWith(entry.pos + '。') || body.startsWith(entry.pos + '，'))) {
    body = body.slice(entry.pos.length + 1);
  }

  const parts = body.split(/(?=例如：|又如：|【注意】)/).filter(Boolean);
  const long = body.length > 96;

  return (
    <div className="flex flex-col rounded-2xl border border-rose-100 bg-white p-5 transition-all hover:border-rose-200 hover:shadow-md">
      <div className="flex items-start gap-4">
        <div className="shrink-0 text-[44px] font-black leading-none text-gray-900" style={SERIF}>
          {entry.char}
        </div>
        <div className="min-w-0 flex-1 pt-1">
          <div className="font-mono text-lg leading-tight text-rose-600">{entry.pinyin}</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {entry.pos && (
              <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-600">
                {entry.pos}
              </span>
            )}
            <span className="rounded-full bg-gray-50 px-2 py-0.5 text-[11px] font-bold text-gray-400">
              {entry.letter} 部
            </span>
          </div>
        </div>
      </div>

      <div className={`mt-4 space-y-2 ${long && !open ? 'relative max-h-[7.5rem] overflow-hidden' : ''}`}>
        {parts.map((p, i) => {
          if (p.startsWith('【注意】')) {
            return (
              <p key={i} className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] leading-relaxed text-amber-800">
                {p}
              </p>
            );
          }
          if (p.startsWith('例如：') || p.startsWith('又如：')) {
            return (
              <p key={i} className="border-l-2 border-rose-200 pl-3 text-[13px] leading-relaxed text-gray-500">
                <span className="font-bold text-rose-500">{p.slice(0, 3)}</span>
                {p.slice(3)}
              </p>
            );
          }
          return (
            <p key={i} className="text-sm leading-relaxed text-gray-700">
              {p}
            </p>
          );
        })}
        {long && !open && (
          <span className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white to-transparent" />
        )}
      </div>

      {long && (
        <button
          onClick={() => setOpen((v) => !v)}
          className="mt-2 self-start text-xs font-bold text-rose-500 transition-colors hover:text-rose-700"
        >
          {open ? '收起' : '展开全文'}
        </button>
      )}
    </div>
  );
}

export default function DialectPage({ onNavigate, view: routeView = 'home' }) {
  /* 板块由路由决定：#/dialect 总览 → #/dialect/sound 方言发音 / #/dialect/char 方言文字 */
  const view = routeView === 'sound' || routeView === 'char' ? routeView : 'home';
  const [playingKey, setPlayingKey] = useState(null);
  const [hubQuery, setHubQuery] = useState('');
  const [query, setQuery] = useState('');
  const [openCatId, setOpenCatId] = useState(null);
  const [charQuery, setCharQuery] = useState('');
  const [letter, setLetter] = useState('全部');
  const [charLimit, setCharLimit] = useState(CHAR_PAGE);
  const audioRef = useRef(null);
  const boardRef = useRef(null);
  const listTopRef = useRef(null);

  useEffect(() => {
    const a = new Audio();
    a.preload = 'none';
    a.addEventListener('ended', () => setPlayingKey(null));
    a.addEventListener('error', () => setPlayingKey(null));
    audioRef.current = a;
    return () => {
      a.pause();
      audioRef.current = null;
    };
  }, []);

  const stopAudio = () => {
    if (audioRef.current) audioRef.current.pause();
    setPlayingKey(null);
  };

  const handlePlay = (key, src) => {
    const a = audioRef.current;
    if (!a) return;
    if (playingKey === key) {
      a.pause();
      setPlayingKey(null);
      return;
    }
    a.pause();
    a.src = src;
    a.currentTime = 0;
    a.play().then(() => setPlayingKey(key)).catch(() => setPlayingKey(null));
  };

  /* 进入某个板块：走路由，浏览器的前进/后退也就跟着能用了 */
  const enterBoard = (next, keyword = '') => {
    stopAudio();
    setOpenCatId(null);
    if (next === 'sound') setQuery(keyword);
    if (next === 'char') {
      setCharQuery(keyword);
      setLetter('全部');
    }
    navigate(`/dialect/${next}`);
  };

  const backToHub = () => {
    stopAudio();
    setOpenCatId(null);
    navigate('/dialect');
  };

  /* 换板块＝换一页：进板块回到页首，回总览则落在两个入口上 */
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (view === 'home') {
      requestAnimationFrame(() => {
        boardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } else {
      window.scrollTo({ top: 0 });
    }
  }, [view]);

  const audioTotal = useMemo(
    () => dialectCategories.reduce((s, c) => s + c.words.filter((w) => w.audio).length, 0),
    [],
  );

  /* 总览页：词条和方言字一起搜 */
  const hubWordHits = useMemo(() => findWords(hubQuery), [hubQuery]);
  const hubCharHits = useMemo(() => findChars(hubQuery), [hubQuery]);
  const hubSearching = hubQuery.trim().length > 0;

  /* 方言发音板块内的搜索 */
  const searchHits = useMemo(() => (query.trim() ? findWords(query) : null), [query]);

  const openCat = useMemo(
    () => dialectCategories.find((c) => c.id === openCatId) || null,
    [openCatId],
  );

  /* 一个分类看完，直接翻到相邻的分类，不用退回去再点 */
  const catIndex = openCat ? dialectCategories.indexOf(openCat) : -1;
  const prevCat = catIndex > 0 ? dialectCategories[catIndex - 1] : null;
  const nextCat = catIndex >= 0 ? dialectCategories[catIndex + 1] || null : null;

  const handleOpenCat = (cat) => {
    stopAudio();
    setOpenCatId(cat.id);
    requestAnimationFrame(() => {
      listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleBackToCats = () => {
    stopAudio();
    setOpenCatId(null);
    requestAnimationFrame(() => {
      listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  /* ── 方言文字：字母表 + 检索 ── */
  const letters = useMemo(
    () => ['全部', ...Array.from(new Set(dialectDict.map((e) => e.letter)))],
    [],
  );

  const charHits = useMemo(() => findChars(charQuery, letter), [charQuery, letter]);

  /* 换字母、改关键词都从头再数 */
  useEffect(() => {
    setCharLimit(CHAR_PAGE);
  }, [charQuery, letter]);

  return (
    <div className="min-h-screen bg-[#fdfbf7] pt-2 md:pt-20">
      {/* ── 页头：轻量标题条 ── */}
      <section className="mx-auto max-w-7xl px-4 pt-8 md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            {(view !== 'home' || onNavigate) && (
              <button
                onClick={view !== 'home' ? backToHub : () => onNavigate('discover')}
                className="mb-3 -ml-3 inline-flex min-h-[48px] items-center gap-2 rounded-full px-3 text-base font-bold tracking-wide text-gray-500 transition-colors hover:text-rose-600 md:mb-2 md:text-lg"
              >
                <svg className="h-5 w-5 md:h-6 md:w-6" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                </svg>
                {view !== 'home' ? '返回方言总览' : '返回发现枞阳'}
              </button>
            )}
            <h1
              className="text-3xl font-black tracking-tight text-gray-900 md:text-4xl"
              style={{ fontFamily: '"Noto Serif SC", "STSong", serif' }}
            >
              枞阳方言
            </h1>
            <p className="mt-2 text-sm text-gray-500 md:text-base">
              江淮官话 · 黄孝片　·　乡音最是动人处，一半在嘴上，一半在纸上
            </p>
          </div>

          <div className="flex gap-6 md:gap-9">
            {[
              { num: dialectWordCount, label: '收录词条' },
              { num: audioTotal, label: '段乡音录音' },
              { num: dialectDict.length, label: '个方言用字' },
            ].map(({ num, label }) => (
              <div key={label} className="text-center">
                <div className="text-2xl font-black text-rose-600 md:text-3xl">{num}</div>
                <div className="mt-0.5 text-[11px] tracking-wide text-gray-400">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 语言背景 + 县内三种口音（左右并排）：只在总览页上 ── */}
      {view === 'home' && (
      <section className="mx-auto max-w-7xl px-4 pb-4 pt-8 md:px-8">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <motion.div
          className="relative h-full overflow-hidden rounded-3xl border border-rose-100 bg-white p-7 shadow-sm md:p-9"
        >
          <div className="pointer-events-none absolute right-0 top-0 h-40 w-40 rounded-bl-[80px] bg-gradient-to-bl from-rose-50 to-transparent" />
          <div className="relative z-10">
            <div className="mb-5 flex items-center gap-3">
              <div className="h-8 w-1 rounded-full bg-gradient-to-b from-rose-500 to-pink-500" />
              <h2 className="text-2xl font-black text-gray-900" style={SERIF}>
                语言背景
              </h2>
            </div>
            <div className="space-y-4 text-sm leading-loose text-gray-600 md:text-base">
              <p className="indent-8 text-justify">
                枞阳方言属于<strong className="text-rose-700">汉语官话方言中的江淮官话</strong>。江淮官话通常分为洪巢、泰如、黄孝三片，枞阳话归入
                <strong className="text-rose-700">黄孝片</strong>——这也是国家语保工程在枞阳设立调查点时所采用的归属。江淮官话与北方官话（即普通话的基础方言）存在显著差异，同时又受到周边吴语、赣语的渗透影响，形成独特的音韵体系。
              </p>
              <p className="indent-8 text-justify">
                枞阳历史上长期隶属<strong className="text-rose-700">桐城县</strong>，与桐城派文化同根同源，方言上亦与桐城话一脉相承，民间合称"桐枞方言"。这一方言区以声调保留入声、词汇古雅、语气词丰富而著称，至今仍留存大量古汉语词汇与语法结构。
              </p>
              <p className="indent-8 text-justify">
                下面分成两个板块：<strong className="text-rose-700">方言发音</strong>收录带音标与录音的常用词条，音标采用国际音标（IPA），数字为调值，ø 表示零声母，如"雨"[øy334]；
                <strong className="text-rose-700">方言文字</strong>则回答另一个问题——枞阳人天天挂在嘴边的那些话，究竟该写成哪个字。
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {['江淮官话', '黄孝片', '入声保留', '吴楚交界', '古汉语词汇', '桐枞方言', '三种口音'].map((tag) => (
                <span key={tag} className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-600">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </motion.div>

        <motion.div
          className="h-full rounded-3xl border border-rose-100 bg-white p-7 shadow-sm md:p-9"
        >
          <div className="mb-3 flex items-center gap-3">
            <div className="h-8 w-1 rounded-full bg-gradient-to-b from-rose-500 to-pink-500" />
            <h2 className="text-2xl font-black text-gray-900" style={SERIF}>
              县内三种口音
            </h2>
          </div>
          <p className="mb-6 text-sm leading-relaxed text-gray-500">
            枞阳虽一县之地，县内口音却并不划一。据国家语保工程枞阳调查点的记录，全县大致可分为三种口音，彼此交流并无障碍，差别主要在
            <strong className="text-rose-700">舌尖后声母</strong>（zh/ch/sh 一类）与 <strong className="text-rose-700">-ŋ 韵尾</strong>（后鼻音）这两处。
          </p>

          <div className="space-y-4">
            {ACCENT_ZONES.map((z) => (
              <div
                key={z.zone}
                className={`relative rounded-2xl border p-5 transition-shadow hover:shadow-md md:p-6 ${
                  z.main ? 'border-rose-200 bg-rose-50/40' : 'border-gray-100 bg-gray-50/60'
                }`}
              >
                <div className={`absolute bottom-5 left-0 top-5 w-1 rounded-full bg-gradient-to-b ${z.bar}`} />
                <div className="pl-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-black text-gray-900">{z.zone}</h3>
                    {z.main && <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">代表音</span>}
                  </div>
                  <p className="mt-1 text-sm text-gray-500">{z.towns}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {z.feats.map((f) => (
                      <span key={f} className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${z.chip}`}>{f}</span>
                    ))}
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-gray-600">{z.note}</p>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-6 border-t border-rose-100 pt-4 text-xs leading-relaxed text-gray-400">
            口音分区依据中国语言资源保护工程枞阳调查点（江淮官话·黄孝片）的调查记录，调查单位为安徽师范大学文学院。
          </p>
        </motion.div>
        </div>
      </section>
      )}

      {/* ══════════ 总览 / 方言发音 / 方言文字 ══════════ */}
      <section ref={boardRef} className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-24 pt-10 md:px-8">
        {/* ── 总览：搜索框 + 一行说明 + 两个入口 ── */}
        {view === 'home' && (
          <>
            <div className="mx-auto max-w-xl">
              <SearchBox
                value={hubQuery}
                onChange={setHubQuery}
                placeholder="搜索词条或方言字，如「太阳」「搛」「ou」"
              />
            </div>

            {hubSearching ? (
              <div className="mt-10">
                {hubWordHits.length === 0 && hubCharHits.length === 0 ? (
                  <p className="py-16 text-center text-sm text-gray-400">没有找到「{hubQuery}」相关的内容</p>
                ) : (
                  <div className="space-y-12">
                    {hubWordHits.length > 0 && (
                      <div>
                        <div className="mb-4 flex flex-wrap items-baseline gap-3">
                          <h3 className="text-xl font-black text-gray-900" style={SERIF}>方言发音</h3>
                          <span className="text-xs font-bold text-gray-400">{hubWordHits.length} 个词条</span>
                          <button
                            onClick={() => enterBoard('sound', hubQuery)}
                            className="ml-auto text-xs font-bold text-rose-600 hover:text-rose-700"
                          >
                            进入板块 →
                          </button>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {hubWordHits.slice(0, 6).map((item, i) => (
                            <WordCard
                              key={(item.audio || item.w) + i}
                              item={item}
                              index={i}
                              playingKey={playingKey}
                              onPlay={handlePlay}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {hubCharHits.length > 0 && (
                      <div>
                        <div className="mb-4 flex flex-wrap items-baseline gap-3">
                          <h3 className="text-xl font-black text-gray-900" style={SERIF}>方言文字</h3>
                          <span className="text-xs font-bold text-gray-400">{hubCharHits.length} 个字</span>
                          <button
                            onClick={() => enterBoard('char', hubQuery)}
                            className="ml-auto text-xs font-bold text-rose-600 hover:text-rose-700"
                          >
                            进入板块 →
                          </button>
                        </div>
                        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
                          {hubCharHits.slice(0, 6).map((e, i) => (
                            <CharCard key={e.char + e.pinyin + i} entry={e} />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <>
                <p className="mt-5 text-center text-base leading-relaxed text-gray-500 md:text-lg">
                  枞阳话，一半在嘴上，一半在纸上——先挑一边进去
                </p>

                <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6">
                  <EntryCard
                    index={0}
                    ordinal="音"
                    eyebrow="PART ONE"
                    title="方言发音"
                    desc="按天文、农事、身体、饮食等分类收词，每个词都有国际音标和一段录音——点开喇叭，听本站作者用枞阳话读一遍。"
                    stats={[`${dialectWordCount} 个词条`, `${audioTotal} 段录音`, `${dialectCategories.length} 个分类`]}
                    action="进入方言发音"
                    onClick={() => enterBoard('sound')}
                  />
                  <EntryCard
                    index={1}
                    ordinal="字"
                    eyebrow="PART TWO"
                    title="方言文字"
                    desc="那些以为「只能说、写不出」的枞阳话，其实大多规规矩矩收在《新华字典》里。按 A—Z 排的字表，逐字给出读音、字义和枞阳例句。"
                    stats={[`${dialectDict.length} 个方言用字`, 'A—Z 字表', '带例句']}
                    action="进入方言文字"
                    onClick={() => enterBoard('char')}
                  />
                </div>
              </>
            )}
          </>
        )}

        {/* ── 板块一：方言发音 ── */}
        {view === 'sound' && (
          <>
            <SectionBanner
              ordinal="音"
              eyebrow="PART ONE"
              title="方言发音"
              subtitle="乡音是听出来的。下面的每一段录音，都是本站作者本人用枞阳话读的。"
            />

            <div ref={listTopRef} className="scroll-mt-24" />

            <div className="mb-8">
              <div className="mx-auto max-w-xl">
                <SearchBox value={query} onChange={setQuery} placeholder="搜索词条，如「太阳」「昨天」" />
              </div>
              <p className="mt-4 text-center text-base leading-relaxed text-gray-500 md:text-lg">
                先选一个分类，再点喇叭听这个词的枞阳话读音
              </p>
            </div>

            {/* 1) 搜索态：跨分类直接列词条 */}
            {searchHits !== null ? (
              searchHits.length === 0 ? (
                <p className="py-16 text-center text-sm text-gray-400">没有找到「{query}」相关的词条</p>
              ) : (
                <>
                  <p className="mb-4 text-center text-xs text-gray-400">找到 {searchHits.length} 个词条</p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {searchHits.map((item, i) => (
                      <WordCard
                        key={(item.audio || item.w) + i}
                        item={item}
                        index={i}
                        playingKey={playingKey}
                        onPlay={handlePlay}
                      />
                    ))}
                  </div>
                </>
              )
            ) : openCat ? (
              /* 2) 分类详情态 */
              <>
                <div className="mb-6 flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleBackToCats}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-4 py-2 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-50"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                    </svg>
                    全部分类
                  </button>
                  <div className="flex items-baseline gap-3">
                    <h3 className="text-2xl font-black text-gray-900 md:text-3xl" style={SERIF}>
                      {openCat.label}
                    </h3>
                    <span className="text-xs font-bold text-gray-400">
                      {openCat.words.length} 词 · {openCat.words.filter((w) => w.audio).length} 段录音
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {openCat.words.map((item, i) => (
                    <WordCard
                      key={item.w + i}
                      item={item}
                      index={i}
                      playingKey={playingKey}
                      onPlay={handlePlay}
                    />
                  ))}
                </div>

                {/* ── 看完这一类，接着翻下一类 ── */}
                <div className="mt-10 grid grid-cols-1 gap-3 border-t border-rose-100 pt-6 sm:grid-cols-2">
                  {prevCat ? (
                    <button
                      onClick={() => handleOpenCat(prevCat)}
                      className="group flex items-center gap-3 rounded-2xl border border-rose-100 bg-white px-5 py-4 text-left transition-all hover:border-rose-300 hover:shadow-md"
                    >
                      <svg
                        className="h-5 w-5 shrink-0 text-rose-400 transition-transform group-hover:-translate-x-0.5"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={2.5}
                        stroke="currentColor"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                      </svg>
                      <span className="min-w-0">
                        <span className="block text-[11px] font-bold tracking-[0.2em] text-gray-400">上一页</span>
                        <span className="mt-0.5 block truncate text-lg font-black text-gray-900" style={SERIF}>
                          {prevCat.label}
                        </span>
                      </span>
                    </button>
                  ) : (
                    <div className="hidden sm:block" />
                  )}

                  {nextCat ? (
                    <button
                      onClick={() => handleOpenCat(nextCat)}
                      className="group flex items-center justify-end gap-3 rounded-2xl border border-rose-100 bg-white px-5 py-4 text-right transition-all hover:border-rose-300 hover:shadow-md"
                    >
                      <span className="min-w-0">
                        <span className="block text-[11px] font-bold tracking-[0.2em] text-gray-400">下一页</span>
                        <span className="mt-0.5 block truncate text-lg font-black text-gray-900" style={SERIF}>
                          {nextCat.label}
                        </span>
                      </span>
                      <svg
                        className="h-5 w-5 shrink-0 text-rose-400 transition-transform group-hover:translate-x-0.5"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={2.5}
                        stroke="currentColor"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                      </svg>
                    </button>
                  ) : (
                    <button
                      onClick={handleBackToCats}
                      className="flex items-center justify-center gap-2 rounded-2xl border border-rose-100 bg-white px-5 py-4 text-sm font-bold text-rose-600 transition-all hover:border-rose-300 hover:shadow-md"
                    >
                      这是最后一类，回到全部分类
                    </button>
                  )}
                </div>
              </>
            ) : (
              /* 3) 分类总览态 */
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">
                {dialectCategories.map((cat, i) => (
                  <CategoryCard key={cat.id} cat={cat} index={i} onOpen={handleOpenCat} />
                ))}
              </div>
            )}

            <p className="mt-10 border-t border-rose-100 pt-6 text-center text-xs leading-relaxed text-gray-400">
              词条与音标参照中国语言资源保护工程枞阳调查点整理；<strong className="text-gray-500">音频均为本站作者本人以枞阳话录制</strong>，非采录平台原声。
            </p>
          </>
        )}

        {/* ── 板块二：方言文字 ── */}
        {view === 'char' && (
          <>
            <SectionBanner
              ordinal="字"
              eyebrow="PART TWO"
              title="方言文字"
              subtitle="枞阳人天天挂在嘴边、却未必写得出的那些字——其实大多都在《新华字典》里。"
            />

            <div className="mb-8 rounded-3xl border border-rose-100 bg-white p-7 shadow-sm md:p-9">
              <div className="space-y-4 text-sm leading-loose text-gray-600 md:text-base">
                <p className="indent-8 text-justify">
                  说枞阳话的人常有一种错觉：这些词是"土话"，只能说、写不出。其实不然。像「
                  <strong className="text-rose-700">胣</strong>鱼」的胣、「<strong className="text-rose-700">搛</strong>菜」的搛、「
                  <strong className="text-rose-700">㸆</strong>菜」的㸆、「<strong className="text-rose-700">冇</strong>得」的冇，
                  一个个都规规矩矩地收在《新华字典》里，有本字、有音、有义，只是普通话里不常用，久而久之被当成了"有音无字"。
                </p>
                <p className="indent-8 text-justify">
                  下面这份字表按拼音首字母 A—Z 排列，共 <strong className="text-rose-700">{dialectDict.length}</strong> 条，
                  逐字给出读音、词性、字义与枞阳话里的例句；有些字后面还附了枞阳人的实际读法（如「掼」多读作 kuàn、「箍」读作 kū），
                  以及容易写错的地方。搜索框里输汉字、拼音（打不出声调可直接打 ou、sa）或释义里的任何一个词都能查。
                </p>
              </div>
            </div>

            <div className="mx-auto mb-6 max-w-xl">
              <SearchBox
                value={charQuery}
                onChange={setCharQuery}
                placeholder="查字，如「搛」「ou」「筷子」"
              />
            </div>

            {/* 字母索引 */}
            <div className="mb-6 flex flex-wrap justify-center gap-2">
              {letters.map((l) => (
                <button
                  key={l}
                  onClick={() => setLetter(l)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition-all ${
                    letter === l
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'border border-rose-100 bg-white text-gray-500 hover:border-rose-300 hover:text-rose-600'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>

            <p className="mb-6 text-center text-xs text-gray-400">
              {charQuery.trim() || letter !== '全部'
                ? `找到 ${charHits.length} 个字`
                : `共 ${charHits.length} 个字`}
              {charHits.length > charLimit && `，先显示前 ${charLimit} 个`}
            </p>

            {charHits.length === 0 ? (
              <p className="py-16 text-center text-sm text-gray-400">没有找到「{charQuery}」相关的字</p>
            ) : (
              <>
                <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {charHits.slice(0, charLimit).map((e, i) => (
                    <CharCard key={e.char + e.pinyin + i} entry={e} />
                  ))}
                </div>

                {charHits.length > charLimit && (
                  <div className="mt-8 text-center">
                    <button
                      onClick={() => setCharLimit((n) => n + CHAR_PAGE)}
                      className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-white px-7 py-3 text-sm font-bold text-rose-600 shadow-sm transition-all hover:-translate-y-0.5 hover:bg-rose-50"
                    >
                      再看 {Math.min(CHAR_PAGE, charHits.length - charLimit)} 个字
                      <span className="text-xs font-normal text-gray-400">
                        还剩 {charHits.length - charLimit} 个
                      </span>
                    </button>
                  </div>
                )}
              </>
            )}

            <p className="mt-10 border-t border-rose-100 pt-6 text-center text-xs leading-relaxed text-gray-400">
              字表整理自《〈新华字典〉上的枞阳话》（<strong className="text-gray-500">汪宝 编辑整理</strong>，内部资料），本站按拼音重排并逐条校对；
              「𠙶」「㧐」两个生僻字原稿存于字库私用区，已按字形还原。
            </p>
          </>
        )}
      </section>
    </div>
  );
}
