import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { surnamesData } from '../data/clansData';

/* 展柱尺寸（前面宽 w0 / 柱高 h0 / 进深 d0），按 pedestal 等级 3~5 错落 */
const PILLAR = {
  5: { w0: 132, h0: 300, d0: 32 },
  4: { w0: 120, h0: 232, d0: 29 },
  3: { w0: 110, h0: 176, d0: 26 },
};
/* 姓氏字号基数（随展厅 --scale 同步缩放，保持与柱子的比例） */
const SURNAME_SF = { 5: 132, 4: 118, 3: 108 };
/* 各列的起始纵向相位（px）——让柱子高低错开，而非一字排开 */
const COLUMN_PHASE = [0, 118, 38, 156, 72, 18];
/* 同一列内自上而下的景深：越往下越近（越大） */
const ROW_DEPTH = [0.74, 0.88, 1.0];

/* 按视口宽度决定列数与整体缩放
   手机上收录的姓氏已逾三十，两列会拉出近四千像素的长卷，
   故 380px 以上改用三列并略缩比例，使一屏能看到更多立牌 */
function hallConfig(w) {
  if (w >= 1280) return { cols: 6, S: 0.72, gap: 86 };
  if (w >= 1024) return { cols: 5, S: 0.66, gap: 78 };
  if (w >= 768) return { cols: 4, S: 0.62, gap: 72 };
  if (w >= 560) return { cols: 3, S: 0.56, gap: 64 };
  if (w >= 380) return { cols: 3, S: 0.44, gap: 44 };
  return { cols: 2, S: 0.5, gap: 56 };
}

/* 字辈解析：剥离括号注释与标点，按每列 4 字切分（族谱竖排用） */
function parseZibei(raw) {
  if (!raw) return { columns: [], note: '' };
  const noteParts = raw.match(/[（(][^）)]*[）)]/g) || [];
  const note = noteParts.map((s) => s.replace(/[（()）]/g, '')).join(' ');
  const body = raw.replace(/[（(][^）)]*[）)]/g, '');
  const chars = (body.match(/[一-龥]/g) || []);
  const columns = [];
  for (let i = 0; i < chars.length; i += 4) columns.push(chars.slice(i, i + 4));
  return { columns, note };
}

/* 族谱竖栏：一组列，右起竖排，列间与左右外框画竖线
   fontPx 为空时用 Tailwind 类（窄屏卡内回退用） */
function ZibeiColumns({ columns, size = 'text-2xl', fontPx = null, padPx = 12, gapPx = 10 }) {
  if (!columns.length) return null;
  return (
    <div className="inline-flex border-x-2 border-[#b8912f]/70 bg-[#fffdf6]/75 shadow-sm">
      {columns
        .slice()
        .reverse()
        .map((col, i) => (
          <div
            key={i}
            className={`flex flex-col items-center ${i > 0 ? 'border-l border-[#b8912f]/40' : ''} ${
              fontPx ? '' : 'gap-2 px-3 py-4'
            }`}
            style={
              fontPx
                ? {
                    paddingLeft: padPx,
                    paddingRight: padPx,
                    paddingTop: padPx + 6,
                    paddingBottom: padPx + 6,
                    gap: gapPx,
                  }
                : undefined
            }
          >
            {col.map((ch, j) => (
              <span
                key={j}
                className={`font-lishu leading-none text-ink ${fontPx ? '' : size}`}
                style={fontPx ? { fontSize: `${fontPx}px` } : undefined}
              >
                {ch}
              </span>
            ))}
          </div>
        ))}
    </div>
  );
}

/* 单个展项的自然高度（姓氏 + 柱顶面 + 柱身） */
function itemHeight(item, S) {
  const p = PILLAR[item.pedestal] || PILLAR[4];
  const sf = SURNAME_SF[item.pedestal] || SURNAME_SF[4];
  return sf * S + p.h0 * S + p.d0 * 0.62 * S + 12;
}

export default function ClansPage() {
  const [selectedSurname, setSelectedSurname] = useState(null);
  const [selectedClan, setSelectedClan] = useState(null);
  const [viewportW, setViewportW] = useState(() =>
    typeof window === 'undefined' ? 1280 : window.innerWidth || 1280,
  );
  const [viewportH, setViewportH] = useState(() =>
    typeof window === 'undefined' ? 900 : window.innerHeight || 900,
  );

  useEffect(() => {
    const onResize = () => {
      setViewportW(window.innerWidth || 1280);
      setViewportH(window.innerHeight || 900);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const totalClans = useMemo(
    () => surnamesData.reduce((sum, item) => sum + item.clans.length, 0),
    [],
  );

  /* 错落散布布局：按列分配 + 列相位错开 + 自上而下景深递进
     同列内按实际高度累加，天然不会重叠；列间水平分隔，亦不会重叠 */
  const { placed, sceneHeight, hallScale } = useMemo(() => {
    const { cols, S, gap } = hallConfig(viewportW || 1280);
    const cursor = new Array(cols).fill(0).map((_, c) => COLUMN_PHASE[c % COLUMN_PHASE.length]);
    const rowOf = new Array(cols).fill(0);
    const out = [];

    surnamesData.forEach((item, idx) => {
      const c = idx % cols;
      const s = ROW_DEPTH[Math.min(rowOf[c], ROW_DEPTH.length - 1)];
      const h = itemHeight(item, S) * s;
      out.push({
        item,
        x: (100 / cols) * (c + 0.5),
        y: cursor[c],
        s,
        z: Math.round(s * 100),
      });
      cursor[c] += h + gap;
      rowOf[c] += 1;
    });

    return { placed: out, sceneHeight: Math.max(...cursor) - gap + 24, hallScale: S };
  }, [viewportW]);

  const overlayOpen = !!selectedSurname;

  // 打开书签墙时锁定滚动 + Esc 逐层返回
  useEffect(() => {
    if (overlayOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [overlayOpen]);

  useEffect(() => {
    if (!overlayOpen) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (selectedClan) setSelectedClan(null);
      else setSelectedSurname(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [overlayOpen, selectedClan]);

  const openSurname = (surname) => {
    setSelectedClan(null);
    setSelectedSurname(surname);
  };
  const closeOverlay = () => {
    setSelectedSurname(null);
    setSelectedClan(null);
  };

  return (
    <div className="min-h-screen bg-[#eef0f2] text-ink">
      <style>{`
        /* 行楷：优先本机「华文行楷」，其余环境回退到毛笔楷书网络字体 */
        .font-xingkai {
          font-family: 'STXingkai', '华文行楷', 'Xingkai SC', 'Ma Shan Zheng', 'KaiTi', 'STKaiti', serif;
        }
        .font-brush {
          font-family: 'Zhi Mang Xing', 'STXingkai', 'Xingkai SC', 'KaiTi', cursive;
        }
        /* 隶书：字辈用（本机隶书优先） */
        .font-lishu {
          font-family: 'LiSu', '隶书', 'SimLi', 'STLiti', '华文隶书', 'Baoli SC', 'STKaiti', serif;
          letter-spacing: 0.05em;
        }
        /* 立体汉字（青铜描金） */
        .surname-3d {
          font-family: 'Noto Serif SC', 'Source Han Serif SC', serif;
          font-weight: 900;
          color: #e7c565;
          line-height: 1;
          font-size: calc(var(--sf, 118) * 1px * var(--scale, 1));
          background: linear-gradient(180deg, #fbe9ac 0%, #e7c565 42%, #c99a3b 100%);
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          text-shadow: none;
          filter:
            drop-shadow(0 1px 0 #b6892f)
            drop-shadow(0 2px 0 #a97f2b)
            drop-shadow(0 3px 0 #9c7527)
            drop-shadow(0 4px 0 #8f6c24)
            drop-shadow(0 6px 6px rgba(60,40,10,0.35))
            drop-shadow(0 12px 18px rgba(60,40,10,0.25));
        }
        /* 明亮展厅 + 竖向光带（仿古籍陈列） */
        .gallery-hall {
          background:
            linear-gradient(180deg, #ffffff 0%, #f4f5f6 52%, #e8eaec 100%),
            repeating-linear-gradient(90deg, rgba(255,255,255,0) 0 64px, rgba(255,255,255,0.65) 64px 118px);
          background-blend-mode: normal, soft-light;
        }
        /* ===== 白色立体展柱（真正的长方体：顶面 + 正面 + 右侧面） ===== */
        .hall-grid { --scale: 0.50; }
        @media (min-width: 768px) { .hall-grid { --scale: 0.62; } }
        @media (min-width: 1280px) { .hall-grid { --scale: 0.72; } }

        .pillar {
          --w: calc(var(--w0) * 1px * var(--scale));
          --h: calc(var(--h0) * 1px * var(--scale));
          --d: calc(var(--d0) * 1px * var(--scale));
          --dy: calc(var(--d) * 0.62);
          position: relative;
          width: calc(var(--w) + var(--d));
          height: calc(var(--h) + var(--dy));
          filter: drop-shadow(0 24px 26px rgba(40,45,55,0.20));
          transition: filter .45s ease;
        }
        .group:hover .pillar { filter: drop-shadow(0 30px 34px rgba(40,45,55,0.26)); }

        /* 顶面：平行四边形，向右后方延伸 */
        .pillar-top {
          position: absolute; left: 0; top: 0;
          width: calc(var(--w) + var(--d)); height: var(--dy);
          clip-path: polygon(0 100%, var(--d) 0, 100% 0, calc(100% - var(--d)) 100%);
          background: linear-gradient(160deg, #ffffff 0%, #fbfcfd 45%, #eef1f5 100%);
        }
        /* 正面：受光最亮 */
        .pillar-face {
          position: absolute; left: 0; top: var(--dy);
          width: var(--w); height: var(--h);
          background: linear-gradient(180deg, #fdfefe 0%, #f5f7f9 46%, #e8ebef 100%);
          box-shadow: inset 1px 0 0 rgba(255,255,255,0.85);
        }
        /* 右侧面：背光更暗，形成前后左右的体块感 */
        .pillar-side {
          position: absolute; left: var(--w); top: 0;
          width: var(--d); height: calc(var(--h) + var(--dy));
          clip-path: polygon(0 var(--dy), 100% 0, 100% var(--h), 0 100%);
          background: linear-gradient(180deg, #dee3e9 0%, #d3d9e0 50%, #c3cad2 100%);
        }
        /* 三面交界的高光棱线 */
        .pillar-edge {
          position: absolute; left: calc(var(--w) - 1px); top: var(--dy);
          width: 1px; height: var(--h);
          background: linear-gradient(180deg, rgba(255,255,255,0.95), rgba(255,255,255,0.35));
        }
        /* 书签流苏 */
        .tassel-cord { width: 2px; height: 26px; background: linear-gradient(#c9a227, #8a6d13); }
        .tassel-bead { width: 10px; height: 10px; border-radius: 9999px; background: radial-gradient(circle at 35% 30%, #ffe9a8, #c9a227 65%, #7c5f12); box-shadow: 0 1px 2px rgba(0,0,0,.3); }
        .tassel-fringe { width: 14px; height: 16px; background: linear-gradient(#e2b93c, #a9801c); clip-path: polygon(0 0,100% 0,86% 100%,72% 0,58% 100%,44% 0,30% 100%,14% 0); }
        /* 书签本体（swallowtail 尾） */
        .bookmark-strip {
          clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 86%, 0 100%);
          background:
            linear-gradient(150deg, #a83c30 0%, #8f2820 55%, #7d1f19 100%);
          box-shadow: 0 10px 26px rgba(80,20,15,0.32), inset 0 0 0 1px rgba(255,220,150,0.35), inset 0 24px 40px rgba(255,255,255,0.05);
        }
        .bookmark-strip::after {
          content: ''; position: absolute; inset: 6px 5px 14px 5px;
          border: 1px solid rgba(240,205,120,0.45); border-radius: 2px;
          clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%); pointer-events: none;
        }
      `}</style>

      {/* ================= 单屏展厅（整屏铺满，无需滚动） ================= */}
      <section className="gallery-hall hall-grid relative min-h-screen w-full overflow-hidden">
        {/* 顶部柔光 */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-white/80 to-transparent" />
        {/* 巨幅"氏"水印 */}
        <div className="pointer-events-none absolute inset-0 flex select-none items-center justify-center opacity-[0.04]">
          <span className="font-brush text-[38vh] leading-none text-ink">氏</span>
        </div>

        {/* 标题（正常文档流，位于导航栏之下，不重叠） */}
        <div className="relative z-[60] px-4 pt-4 md:pt-28 pb-2 text-center">
          <motion.h1
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="font-heading text-2xl md:text-4xl font-black tracking-[0.18em] text-ink"
          >
            枞阳世家 · 姓氏立牌
          </motion.h1>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/85 px-4 py-1.5 text-[11px] md:text-sm font-bold text-ink/70 shadow-sm backdrop-blur-sm"
          >
            共收录 {surnamesData.length} 大姓 · {totalClans} 支氏族，点击姓氏查看
            <span className="text-gold-dark">›</span>
          </motion.div>
        </div>

        {/* ===== 展厅场景：错落散布，越靠下越近（大） ===== */}
        <div
          className="relative mx-auto max-w-7xl px-4 pt-8 md:px-10"
          style={{ height: `${sceneHeight}px`, '--scale': String(hallScale) }}
        >
          {placed.map(({ item, x, y, s, z }, idx) => {
            const size = PILLAR[item.pedestal] || PILLAR[4];
            return (
              /* 外层只负责定位与景深缩放（不参与动画，避免 transform 被覆盖） */
              <div
                key={item.surname}
                className="absolute"
                style={{
                  left: `${x}%`,
                  top: `${y}px`,
                  transform: `translateX(-50%) scale(${s})`,
                  transformOrigin: 'top center',
                  zIndex: z,
                }}
              >
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: (idx % 8) * 0.05, duration: 0.5 }}
                onClick={() => openSurname(item)}
                className="group flex flex-col items-center focus:outline-none"
                aria-label={`查看${item.fullName}氏族`}
              >
                {/* 立体姓氏：立于柱顶 */}
                <span
                  className="surname-3d relative z-10 transition-transform duration-500 group-hover:-translate-y-2.5"
                  style={{ '--sf': String(SURNAME_SF[item.pedestal] || SURNAME_SF[4]) }}
                >
                  {item.surname}
                </span>
                {/* 落在柱顶面的投影 */}
                <span className="-mt-1 h-2.5 w-[44%] rounded-[50%] bg-black/20 blur-[3px] transition-all duration-500 group-hover:w-[36%] group-hover:opacity-70" />

                {/* ===== 白色立体展柱（长方体：顶面 + 正面 + 右侧面） ===== */}
                <div
                  className="pillar"
                  style={{ '--w0': String(size.w0), '--h0': String(size.h0), '--d0': String(size.d0) }}
                >
                  <span className="pillar-top" />
                  <span className="pillar-side" />
                  <span className="pillar-face" />
                  <span className="pillar-edge" />

                  {/* 柱面铭牌：仅支数与郡望，分两行，严格限制在柱面内 */}
                  <div
                    className="absolute z-10 overflow-hidden text-center leading-tight"
                    style={{ left: '5px', top: 'calc(var(--dy) + 13%)', width: 'calc(var(--w) - 10px)' }}
                  >
                    <div className="text-[21px] font-black tracking-tight text-ink/70">
                      {item.clans.length} 支
                    </div>
                    <div className="mt-1 text-[19px] font-bold tracking-tight text-ink/55">
                      {item.junwang}
                    </div>
                  </div>
                </div>
              </motion.button>
              </div>
            );
          })}
        </div>

        {/* 地面 */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#d3d7dc]/60 to-transparent" />
      </section>

      {/* ================= 书签墙 / 详情浮层 ================= */}
      <AnimatePresence>
        {overlayOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[2000] overflow-y-auto bg-[#f4efe4]"
          >
            {/* 背景（fixed：滚动时也铺满，避免露出下层展厅） */}
            <div
              className="fixed inset-0 bg-[#f4efe4]"
              onClick={closeOverlay}
              style={{
                backgroundImage:
                  'radial-gradient(circle at 50% 0%, rgba(255,255,255,0.9), transparent 55%)',
              }}
            />
            {/* 巨幅姓氏水印 */}
            <div className="pointer-events-none fixed inset-0 flex items-center justify-center opacity-[0.045] select-none">
              <span className="font-brush text-[60vh] leading-none text-ink">{selectedSurname.surname}</span>
            </div>

            {/* 左上角返回：在支系详情里先退回书签墙，再退出浮层 */}
            <button
              onClick={selectedClan ? () => setSelectedClan(null) : closeOverlay}
              className="fixed left-4 top-4 z-30 flex h-12 items-center gap-2 rounded-full bg-white/85 px-5 text-[15px] font-bold text-ink-muted shadow-md backdrop-blur transition hover:bg-white hover:text-jade-dark md:text-base"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
              </svg>
              {selectedClan ? '返回书签墙' : '返回宗族列表'}
            </button>

            {/* ===== 字辈：写在卡片左右两侧的空白处（族谱竖栏，自右向左） ===== */}
            {selectedClan && (() => {
              const { columns, note } = parseZibei(selectedClan.zibei);
              /* 列数过多（如百字派 25 列）时两侧放不下，改为卡内横向展开 */
              if (!columns.length || columns.length > 8) return null;
              const half = Math.ceil(columns.length / 2);
              const rightCols = columns.slice(0, half);   // 先读的在右侧
              const leftCols = columns.slice(half);       // 后读的在左侧

              /* 依据两侧留白与屏高，算出尽量填满的字号 */
              const CARD_W = 768;                                  // 详情卡最大宽度
              const perSide = Math.max(rightCols.length, leftCols.length, 1);
              const maxChars = Math.max(...columns.map((c) => c.length), 1);
              const padPx = 14;
              const gapPx = 12;
              const sideSpace = (viewportW - CARD_W) / 2 - 44;      // 单侧可用宽度（留边距）
              const byWidth = sideSpace / perSide - padPx * 2 - 2;
              const byHeight = (viewportH - 150) / maxChars - gapPx;
              const fontPx = Math.round(Math.max(26, Math.min(byWidth, byHeight, 170)));

              return (
                <>
                  {/* 右侧空白 */}
                  <div className="pointer-events-none fixed right-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-center xl:flex">
                    <div className="mb-2 text-[11px] font-black tracking-[0.3em] text-gold-dark">字辈排行</div>
                    <ZibeiColumns columns={rightCols} fontPx={fontPx} padPx={padPx} gapPx={gapPx} />
                  </div>
                  {/* 左侧空白 */}
                  <div className="pointer-events-none fixed left-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-center xl:flex">
                    <ZibeiColumns columns={leftCols} fontPx={fontPx} padPx={padPx} gapPx={gapPx} />
                    {note && (
                      <div className="mt-2 max-w-[200px] text-center text-[11px] font-bold text-ink-muted/70">
                        （{note}）
                      </div>
                    )}
                  </div>
                </>
              );
            })()}

            <div className="relative z-10 mx-auto min-h-screen max-w-5xl px-4 py-14 md:py-16">
                <motion.div
                  key={selectedClan ? 'detail' : 'wall'}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.3 }}
                >
                  {/* ---------- 书签墙 ---------- */}
                  {!selectedClan ? (
                    <>
                    <div className="text-center">
                      <div className="mx-auto mb-2 flex items-center justify-center gap-3">
                        <span className="h-px w-10 bg-gradient-to-r from-transparent to-gold/60" />
                        <span className="text-xs font-bold tracking-[0.4em] text-gold-dark">{selectedSurname.junwang}</span>
                        <span className="h-px w-10 bg-gradient-to-l from-transparent to-gold/60" />
                      </div>
                      <h2 className="font-heading text-4xl md:text-6xl font-black text-ink">
                        {selectedSurname.fullName}
                      </h2>
                      <p className="mx-auto mt-4 max-w-xl text-sm md:text-base leading-relaxed text-ink-muted">
                        {selectedSurname.blurb}
                      </p>
                      <p className="mt-3 text-xs font-bold tracking-widest text-gold-dark/70">
                        · 点击书签，展阅氏族源流 ·
                      </p>
                    </div>

                    {/* 挂杆 */}
                    <div className="relative mx-auto mt-12 max-w-4xl">
                      <div className="absolute left-0 right-0 top-0 h-[3px] rounded-full bg-gradient-to-r from-transparent via-[#c9a227] to-transparent" />
                      <div className="flex flex-wrap items-start justify-center gap-4 md:gap-7 pt-0">
                        {selectedSurname.clans.map((clan, idx) => (
                          <motion.button
                            key={clan.name}
                            initial={{ opacity: 0, y: -18 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.07, type: 'spring', stiffness: 120, damping: 14 }}
                            onClick={() => setSelectedClan(clan)}
                            className="group flex flex-col items-center focus:outline-none"
                            aria-label={clan.name}
                          >
                            {/* 流苏 */}
                            <div className="flex flex-col items-center">
                              <span className="tassel-cord" />
                              <span className="tassel-bead -mt-0.5" />
                              <span className="tassel-fringe -mt-0.5" />
                            </div>
                            {/* 书签本体 */}
                            <div className="relative -mt-1 h-[236px] w-[74px] md:h-[300px] md:w-[92px] transition-transform duration-300 group-hover:-translate-y-1.5">
                              <div className="bookmark-strip absolute inset-0" />
                              <div className="absolute inset-0 flex items-start justify-center pt-6 md:pt-7">
                                <span
                                  className="font-xingkai text-[1.9rem] md:text-[2.5rem] leading-[1.15] text-[#fdeec4]"
                                  style={{ writingMode: 'vertical-rl', textShadow: '0 1px 2px rgba(0,0,0,0.35)' }}
                                >
                                  {clan.name}
                                </span>
                              </div>
                              {/* 底部印章点 */}
                              <span className="absolute bottom-9 left-1/2 h-4 w-4 -translate-x-1/2 rounded-[3px] border border-[#f0cd78]/70 bg-[#c0392b]/60" />
                            </div>
                            <div className="mt-2 text-[10px] font-bold tracking-wide text-ink-muted/70 opacity-0 transition-opacity group-hover:opacity-100">
                              {clan.tanghao || clan.junwang}
                            </div>
                          </motion.button>
                        ))}
                      </div>
                    </div>
                    </>
                  ) : (
                    /* ---------- 氏族详情 ---------- */
                    <div className="mx-auto max-w-3xl">
                    <button
                      onClick={() => setSelectedClan(null)}
                      className="mb-6 inline-flex items-center gap-1.5 rounded-full bg-white/70 px-4 py-2 text-sm font-bold text-jade-dark shadow-sm transition hover:bg-white"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                      </svg>
                      返回 {selectedSurname.fullName} 书签墙
                    </button>

                    <article className="relative overflow-hidden rounded-3xl border border-gold/25 bg-[#fffdf7] p-6 shadow-xl md:p-11">
                      <div className="pointer-events-none absolute -right-6 -top-6 h-40 w-40 rounded-full bg-gold/5" />
                      <div className="pointer-events-none absolute right-6 top-6 select-none font-brush text-7xl text-gold/10">
                        {selectedSurname.surname}
                      </div>

                      <header className="relative">
                        <h3 className="font-xingkai text-5xl md:text-6xl leading-tight text-jade-dark">
                          {selectedClan.name}
                        </h3>
                        {selectedClan.summary && (
                          <p className="mt-4 text-base leading-relaxed text-ink-muted">{selectedClan.summary}</p>
                        )}
                      </header>

                      {/* 信息卡 */}
                      <div className="mt-6 grid grid-cols-2 gap-2.5 md:grid-cols-4">
                        {[
                          ['郡望', selectedClan.junwang],
                          ['堂号', selectedClan.tanghao],
                          ['始迁祖', selectedClan.ancestor],
                          ['聚居地', selectedClan.locations],
                        ].map(([label, value]) =>
                          value ? (
                            <div key={label} className="rounded-xl border border-gold/15 bg-[#f9f5ea] px-3 py-2.5">
                              <div className="text-[10px] font-bold tracking-widest text-gold-dark/80">{label}</div>
                              <div className="mt-1 text-sm font-bold leading-snug text-ink">{value}</div>
                            </div>
                          ) : null,
                        )}
                      </div>

                      {/* 亮点标签 */}
                      {selectedClan.highlights?.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {selectedClan.highlights.map((tag) => (
                            <span key={tag} className="rounded-full bg-jade/10 px-3 py-1 text-xs font-bold text-jade-dark">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* 字辈：宽屏写在卡片左右空白处（见下方固定栏），窄屏才在卡内显示 */}
                      {(() => {
                        const { columns, note } = parseZibei(selectedClan.zibei);
                        if (!columns.length) return null;
                        const longPoem = columns.length > 8; // 百字派等长字辈：始终在卡内展示
                        return (
                          <div className={`mt-8 ${longPoem ? '' : 'xl:hidden'}`}>
                            <div className="mb-3 text-center text-xs font-black tracking-[0.3em] text-gold-dark">
                              字 辈 排 行
                            </div>
                            <div className={`flex ${longPoem ? 'justify-start overflow-x-auto pb-2' : 'justify-center'}`}>
                              <ZibeiColumns columns={columns} size={longPoem ? 'text-lg' : 'text-2xl'} />
                            </div>
                            {note && (
                              <p className="mt-3 text-center text-xs font-bold text-ink-muted/70">（{note}）</p>
                            )}
                          </div>
                        );
                      })()}

                      {/* 正文 */}
                      <div className="mt-7 border-t border-gold/15 pt-6">
                        {selectedClan.details.map((para, i) => (
                          <p key={i} className="mb-5 indent-8 text-justify leading-loose text-ink-light">
                            {para}
                          </p>
                        ))}
                      </div>

                      <div className="mt-6 border-t border-gold/15 pt-5 text-center font-brush tracking-[0.3em] text-ink-muted/60">
                        源远流长 · 世泽绵延
                      </div>
                    </article>
                    </div>
                  )}
                </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
