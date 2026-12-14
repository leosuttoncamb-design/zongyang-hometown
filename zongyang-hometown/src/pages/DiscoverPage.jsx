import React from 'react';
import ApkDownloadCta from '../components/ApkDownloadCta';

const cards = [
  {
    section: 'map',
    title: '乡镇地图',
    subtitle: 'Township Map',
    desc: '探索枞阳十七个乡镇的地理分布，了解每一处山水人文。',
    icon: (
      <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 6.75V15m6-6v8.25m.503 3.498l4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 00-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0z" />
      </svg>
    ),
    gradient: 'from-emerald-500 to-teal-600',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    text: 'text-emerald-700',
    badge: 'bg-emerald-100 text-emerald-700',
    tag: '17个乡镇',
  },
  {
    section: 'culture',
    title: '人文历史',
    subtitle: 'Culture & History',
    desc: '桐城派文脉，百年名人，枞阳两千年文化底蕴尽在此处。',
    icon: (
      <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
      </svg>
    ),
    gradient: 'from-purple-500 to-violet-600',
    bg: 'bg-purple-50',
    border: 'border-purple-200',
    text: 'text-purple-700',
    badge: 'bg-purple-100 text-purple-700',
    tag: '名人志略',
  },
  {
    section: 'scenery',
    title: '自然风景',
    subtitle: 'Natural Scenery',
    desc: '浮山奇岩、白荡湖蟹、菜子湖候鸟，好山好水诗画枞阳。',
    icon: (
      <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
      </svg>
    ),
    gradient: 'from-sky-500 to-blue-600',
    bg: 'bg-sky-50',
    border: 'border-sky-200',
    text: 'text-sky-700',
    badge: 'bg-sky-100 text-sky-700',
    tag: '山水胜境',
  },
  {
    section: 'clans',
    title: '主要宗族',
    subtitle: 'Clan Heritage',
    desc: '张、吴、方、左诸姓大族，宗祠文化与家谱渊源传承至今。',
    icon: (
      <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
      </svg>
    ),
    gradient: 'from-amber-500 to-orange-600',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    text: 'text-amber-700',
    badge: 'bg-amber-100 text-amber-800',
    tag: '宗谱族史',
  },
  {
    section: 'dialect',
    title: '枞阳方言',
    subtitle: 'Local Dialect',
    desc: '吴楚交界的江淮官话，独特词汇与腔调，乡音最是动人处。',
    icon: (
      <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 21l5.25-11.25L21 21m-9-3h7.5M3 5.621a48.474 48.474 0 016-.371m0 0c1.12 0 2.233.038 3.334.114M9 5.25V3m3.334 2.364C11.176 10.658 7.69 15.08 3 17.502m9.334-12.138c.896.061 1.785.147 2.666.257m-4.589 8.495a18.023 18.023 0 01-3.827-5.802" />
      </svg>
    ),
    gradient: 'from-rose-500 to-pink-600',
    bg: 'bg-rose-50',
    border: 'border-rose-200',
    text: 'text-rose-700',
    badge: 'bg-rose-100 text-rose-700',
    tag: '方言词典',
  },
  {
    section: 'heritage',
    title: '非遗名录',
    subtitle: 'Intangible Heritage',
    desc: '东乡武术、陆家湾老龙灯会、大鼓书与胡琴书，活着的枞阳记忆。',
    icon: (
      <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 18.75h-9m9 0a3 3 0 013 3h-15a3 3 0 013-3m9 0v-3.375c0-.621-.503-1.125-1.125-1.125h-.871M7.5 18.75v-3.375c0-.621.504-1.125 1.125-1.125h.872m5.007 0H9.497m5.007 0a7.454 7.454 0 01-.982-3.172M9.497 14.25a7.454 7.454 0 00.981-3.172M5.25 4.236c-.982.143-1.954.317-2.916.52A6.003 6.003 0 007.73 9.728M5.25 4.236V4.5c0 2.108.966 3.99 2.48 5.228M5.25 4.236V2.721C7.456 2.41 9.71 2.25 12 2.25c2.291 0 4.545.16 6.75.47v1.516M7.73 9.728a6.726 6.726 0 002.748 1.35m8.272-6.842V4.5c0 2.108-.966 3.99-2.48 5.228m2.48-5.492a46.32 46.32 0 012.916.52 6.003 6.003 0 01-5.395 4.972m0 0a6.726 6.726 0 01-2.749 1.35m0 0a6.772 6.772 0 01-3.044 0" />
      </svg>
    ),
    gradient: 'from-red-500 to-rose-700',
    bg: 'bg-red-50',
    border: 'border-red-200',
    text: 'text-red-700',
    badge: 'bg-red-100 text-red-700',
    tag: '省市级非遗',
  },
  {
    section: 'food',
    title: '物产美食',
    subtitle: 'Local Delicacies',
    desc: '媒鸭、大闸蟹、项铺生腐、义津米面，一县之味尽在舌尖。',
    icon: (
      <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
      </svg>
    ),
    gradient: 'from-orange-500 to-amber-600',
    bg: 'bg-orange-50',
    border: 'border-orange-200',
    text: 'text-orange-700',
    badge: 'bg-orange-100 text-orange-700',
    tag: '风物志',
  },
];

/*
 * 板块卡片以前是「初始透明 + 下移 28px，再按 staggerChildren 逐个浮现」。
 * 手机上往下滑的时候，内容跟不上视线：先是一片空白，然后文字一个个飘出来。
 * 八张卡片最后一张要等 0.64 秒才到位 —— 首页主体内容不该让人等。
 * 现在直接渲染，不做入场动画。悬停和点击的反馈仍然保留（在 className 里）。
 */

/**
 * 手机端当首页用（variant="home"），电脑端仍是原来的「发现」页。
 * 两处只有标题不同，其余卡片内容完全一致。
 *
 * 手机端整页压扁过：横幅收窄、卡片两列且只留图标和标题，
 * 七个板块加下载入口一屏多一点就能看完，别让人一直往下翻。
 * md 以上一律保持原样。
 */
export default function DiscoverPage({ onNavigate, variant = 'discover' }) {
  const asHome = variant === 'home';

  return (
    <div className="min-h-screen bg-[#fdfbf7]">
      {/* 顶部横幅 */}
      {/* 手机端当首页用时要给固定 Header 让高度；电脑端维持原来的 md:pt-16 */}
      <section className="relative overflow-hidden pt-[var(--app-header-h)] md:pt-16">
        <div className="absolute inset-0 bg-gradient-to-br from-[#1b4332] via-[#2d6a4f] to-[#1a3d5c]" />
        <div className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: `radial-gradient(circle at 20% 80%, #c9a227 0%, transparent 50%),
                              radial-gradient(circle at 80% 20%, #52b788 0%, transparent 50%)`,
          }}
        />
        {/* Decorative Chinese characters */}
        <div className="absolute right-8 top-8 text-[120px] font-bold text-white/5 select-none leading-none hidden md:block"
          style={{ fontFamily: '"STXingkai", "KaiTi", serif' }}>
          {asHome ? '枞阳' : '发现'}
        </div>

        <div className="relative z-10 max-w-5xl mx-auto px-5 sm:px-6 py-5 md:py-20">
          <div>
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 text-white/80 text-[11px] md:text-xs font-semibold px-2.5 py-1 md:px-3 md:py-1.5 rounded-full mb-2.5 md:mb-5 tracking-widest">
              <span className="w-1.5 h-1.5 rounded-full bg-[#c9a227] animate-pulse" />
              枞阳县 · 安徽铜陵
            </div>
            <h1 className="text-[26px] md:text-6xl font-black text-white mb-1.5 md:mb-4 leading-tight tracking-tight">
              {asHome ? '遇见枞阳' : '发现枞阳'}
            </h1>
            <p className="text-white/70 text-[13px] md:text-lg max-w-xl leading-relaxed">
              地图、历史、风景、宗族、方言 — 家乡的一切都在这里。
            </p>
          </div>

          {/* Stats row */}
          <div className="mt-4 grid grid-cols-4 gap-2 sm:mt-10 sm:flex sm:flex-wrap sm:gap-6 md:gap-10">
            {[
              { num: '2000+', label: '年建县历史' },
              { num: '17', label: '个乡镇街道' },
              { num: '70万+', label: '枞阳人口' },
              { num: '480+', label: '浮山摩崖石刻' },
            ].map(({ num, label }) => (
              <div key={label} className="text-center">
                <div className="text-[17px] sm:text-2xl md:text-3xl font-black text-[#c9a227]">{num}</div>
                <div className="text-white/60 text-[9px] sm:text-xs mt-0.5 tracking-wide">{label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Wave divider */}
        <div className="relative h-6 md:h-14">
          <svg viewBox="0 0 1440 56" preserveAspectRatio="none" className="absolute bottom-0 w-full h-full">
            <path d="M0,32 C360,56 1080,0 1440,32 L1440,56 L0,56 Z" fill="#fdfbf7"/>
          </svg>
        </div>
      </section>

      {/* Cards grid */}
      <section className="max-w-6xl mx-auto px-4 md:px-8 py-5 pb-8 md:py-14 md:pb-20">
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 md:gap-6">
          {cards.map((card) => (
            <button
              key={card.section}
              type="button"
              onClick={() => onNavigate?.(card.section)}
              className={`group text-left rounded-2xl border ${card.border} bg-white hover:shadow-xl transition-all duration-300 overflow-hidden relative`}
            >
              {/* Top gradient bar */}
              <div className={`h-1 w-full bg-gradient-to-r ${card.gradient}`} />

              <div className="p-3 md:p-7">
                {/* Icon + tag row */}
                <div className="flex items-start justify-between mb-1.5 md:mb-4">
                  {/* 图标本身写死 h-8，手机端在容器上按下来 */}
                  <div className={`${card.bg} ${card.text} p-1.5 rounded-lg md:p-2.5 md:rounded-xl [&_svg]:h-5 [&_svg]:w-5 md:[&_svg]:h-8 md:[&_svg]:w-8`}>
                    {card.icon}
                  </div>
                  <span className={`text-[9px] md:text-[10px] font-bold tracking-wider md:tracking-widest px-1.5 py-0.5 md:px-2.5 md:py-1 rounded-full ${card.badge}`}>
                    {card.tag}
                  </span>
                </div>

                {/* Title */}
                <h2 className="text-[15px] md:text-2xl font-black text-gray-900 mb-0.5 group-hover:text-gray-700 transition-colors">
                  {card.title}
                </h2>
                <p className={`truncate text-[10px] md:text-xs font-semibold mb-0 md:mb-3 ${card.text} opacity-60`}>
                  {card.subtitle}
                </p>

                {/* Description — 手机端为了压高度不显示 */}
                <p className="hidden md:block text-sm text-gray-500 leading-relaxed">
                  {card.desc}
                </p>

                {/* Arrow */}
                <div className={`mt-5 hidden md:flex items-center gap-1 text-xs font-bold ${card.text} opacity-0 transition-opacity duration-200 group-hover:opacity-100`}>
                  <span>立即探索</span>
                  <svg className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </div>
              </div>

              {/* Hover overlay glow */}
              <div className={`absolute inset-0 bg-gradient-to-br ${card.gradient} opacity-0 group-hover:opacity-[0.04] transition-opacity duration-300 pointer-events-none`} />
            </button>
          ))}
        </div>

        {/* 下载安卓包 — 只在手机端出现，组件内部再判断是不是已经装成 APP 了 */}
        <div className="mt-4 md:hidden">
          <ApkDownloadCta onMore={() => onNavigate?.('download')} />
        </div>

        {/* Bottom decorative quote */}
        <div className="mt-8 md:mt-16 text-center">
          <p className="text-gray-300 text-[11px] md:text-sm tracking-[0.18em] md:tracking-[0.3em] select-none"
            style={{ fontFamily: '"STXingkai", "KaiTi", serif' }}>
            长江万里此咽喉 · 吴楚分疆第一州
          </p>
        </div>
      </section>
    </div>
  );
}
