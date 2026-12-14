import React from 'react';
import { motion } from 'framer-motion';

/**
 * Hero 组件 — 全屏英雄区
 * 包含：渐变背景、山峦剪影、浮动粒子、标题动画、滚动提示、底部波浪过渡
 */

/* ── 动画变体 ── */
const containerVariants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.2, delayChildren: 0.3 },
  },
};

const fadeInUp = {
  hidden: { opacity: 0, y: 40 },
  visible: (custom = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, ease: 'easeOut', delay: custom },
  }),
};

/* ── 浮动粒子数据 ── */
const particles = [
  { size: 4, left: '15%', top: '20%', delay: 0 },
  { size: 6, left: '75%', top: '30%', delay: 1.5 },
  { size: 3, left: '45%', top: '15%', delay: 3 },
  { size: 5, left: '85%', top: '55%', delay: 0.8 },
];

/* ── 山峦 SVG 路径 ── */
const MountainSilhouette = () => (
  <svg
    className="absolute bottom-0 left-0 w-full h-[380px] pointer-events-none"
    viewBox="0 0 1440 260"
    preserveAspectRatio="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* 远山 — 最浅 */}
    <path
      d="M0,260 L0,180 Q120,80 280,140 Q400,60 520,120 Q640,40 760,100 Q880,30 1000,90 Q1120,50 1240,110 Q1360,70 1440,130 L1440,260 Z"
      fill="#1b4332"
      fillOpacity="0.3"
    />
    {/* 中山 */}
    <path
      d="M0,260 L0,200 Q100,110 240,160 Q380,80 500,140 Q620,70 740,130 Q860,60 980,120 Q1100,80 1220,140 Q1340,100 1440,160 L1440,260 Z"
      fill="#1b4332"
      fillOpacity="0.5"
    />
    {/* 近山 — 最深 */}
    <path
      d="M0,260 L0,210 Q80,140 200,180 Q340,110 480,170 Q580,120 700,160 Q820,100 940,150 Q1060,110 1180,160 Q1300,130 1440,180 L1440,260 Z"
      fill="#1b4332"
      fillOpacity="0.75"
    />
    {/* 最前山脊 */}
    <path
      d="M0,260 L0,230 Q160,170 320,210 Q480,160 640,200 Q800,150 960,190 Q1120,160 1280,200 Q1380,180 1440,210 L1440,260 Z"
      fill="#1b4332"
      fillOpacity="1"
    />
  </svg>
);

/* ── 底部波浪 SVG ── */
const WaveDivider = () => (
  <svg
    className="absolute bottom-0 left-0 w-full pointer-events-none"
    viewBox="0 0 1440 120"
    preserveAspectRatio="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M0,60 C240,120 480,0 720,60 C960,120 1200,0 1440,60 L1440,120 L0,120 Z"
      fill="#f5f0e8"
    />
  </svg>
);

/* ── 滚动指示箭头 ── */
const ScrollIndicator = () => (
  <motion.div
    className="absolute bottom-28 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5"
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    transition={{ delay: 1.8 }}
  >
    <span
      className="text-xs text-cream font-body tracking-widest"
      style={{ textShadow: '0 1px 6px rgba(0,0,0,0.6)' }}
    >
      向下滚动
    </span>
    <motion.div
      className="flex flex-col items-center gap-0.5"
      animate={{ y: [0, 6, 0] }}
      transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ filter: 'drop-shadow(0 1px 4px rgba(0,0,0,0.5))' }}>
        <polyline points="6 9 12 15 18 9" />
      </svg>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="6 9 12 15 18 9" />
      </svg>
    </motion.div>
  </motion.div>
);

/* ══════════════════════════════════════
   Hero 主组件
   ══════════════════════════════════════ */
export default function Hero() {
  return (
    <section
      id="hero"
      className="relative h-[100svh] flex items-center justify-center overflow-hidden"
      style={{
        background:
          'linear-gradient(180deg, #1a1a2e 0%, #1b4332 35%, #2d6a4f 65%, #52b788 100%)',
      }}
    >
      {/* ── 浮动粒子 ── */}
      {particles.map((p, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full bg-cream/20 pointer-events-none animate-float"
          style={{
            width: p.size,
            height: p.size,
            left: p.left,
            top: p.top,
            animationDelay: `${p.delay}s`,
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 + p.delay * 0.3 }}
        />
      ))}

      {/* ── 中心文案 ── */}
      <motion.div
        className="relative z-10 text-center px-6"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* 诗句 */}
        <motion.p
          variants={fadeInUp}
          custom={-0.15}
          className="text-gold-light/90 font-serif text-lg md:text-xl tracking-[0.2em] mb-4 drop-shadow-md"
        >
          长江万里此咽喉，吴楚分疆第一州
        </motion.p>

        {/* 地理标签 */}
        <motion.span
          variants={fadeInUp}
          custom={0}
          className="inline-block text-gold-light text-xs md:text-sm font-body tracking-widest border border-gold-light/40 rounded-full px-4 py-1 mb-6"
        >
          安徽省 · 铜陵市 · 枞阳县
        </motion.span>

        {/* 主标题 */}
        <motion.h1
          variants={fadeInUp}
          custom={0.15}
          className="text-4xl md:text-6xl lg:text-7xl font-heading font-bold text-cream leading-tight"
        >
          遇见枞阳
        </motion.h1>

        {/* 副标题 */}
        <motion.p
          variants={fadeInUp}
          custom={0.3}
          className="mt-4 text-lg md:text-xl text-cream/80 font-body max-w-xl mx-auto"
        >
          展示枞阳的山水、人文、历史与乡镇记忆
        </motion.p>
      </motion.div>

      {/* ── 山峦剪影 ── */}
      <MountainSilhouette />

      {/* ── 滚动提示 ── */}
      <ScrollIndicator />

      {/* ── 底部波浪过渡 ── */}
      <WaveDivider />
    </section>
  );
}
