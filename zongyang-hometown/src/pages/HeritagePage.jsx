import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import Modal from '../components/Modal';
import Icon from '../components/Icon';
import {
  heritageItems,
  HERITAGE_CATEGORIES,
  HERITAGE_STATS,
} from '../data/heritageData';

const LEVEL_STYLE = {
  省级: {
    badge: 'bg-gold/15 text-gold-dark border-gold/40',
    ribbon: 'from-[#c9a227] to-[#a68520]',
  },
  市级: {
    badge: 'bg-jade/10 text-jade border-jade/30',
    ribbon: 'from-jade-light to-jade',
  },
};

export default function HeritagePage({ onNavigate }) {
  const [category, setCategory] = useState('all');
  const [selected, setSelected] = useState(null);

  const visible = useMemo(
    () =>
      category === 'all'
        ? heritageItems
        : heritageItems.filter((item) => item.category === category),
    [category]
  );

  const availableCategories = useMemo(() => {
    const used = new Set(heritageItems.map((i) => i.category));
    return HERITAGE_CATEGORIES.filter((c) => c.key === 'all' || used.has(c.key));
  }, []);

  return (
    <div className="min-h-screen bg-[#fdfbf7] pt-2 md:pt-20">
      <section className="mx-auto max-w-7xl px-4 py-12 md:px-8 md:py-14">
        {/* 概述 */}
        <div className="mb-8 text-center">
          <p className="font-body text-ink-muted">
            已收录 {heritageItems.length} 项可逐条查证的枞阳非遗（省级 {HERITAGE_STATS.provincial} 项 · 市级{' '}
            {HERITAGE_STATS.municipal} 项）· 点击卡片阅读完整志略
          </p>
          <p className="mt-1.5 text-xs text-ink-muted/70">
            {HERITAGE_STATS.countyTotalNote}，其余条目待补充
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {availableCategories.map((c) => (
              <button
                key={c.key}
                onClick={() => setCategory(c.key)}
                className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
                  category === c.key
                    ? 'border-jade bg-jade text-cream'
                    : 'border-jade/25 bg-white text-ink-muted hover:border-jade/60 hover:text-jade'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* 卡片网格 */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((item, index) => {
            const style = LEVEL_STYLE[item.level] || LEVEL_STYLE['市级'];
            return (
              <motion.button
                key={item.id}
                type="button"
                onClick={() => setSelected(item)}
                className="group relative overflow-hidden rounded-3xl border border-jade/10 bg-white p-6 text-left shadow-sm transition-all hover:-translate-y-1.5 hover:shadow-2xl"
              >
                <div
                  className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${style.ribbon}`}
                />
                <div className="mb-4 flex items-start justify-between gap-3">
                  <Icon name={item.icon} className="h-10 w-10 text-jade-dark transition-colors group-hover:text-gold-dark" />
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-wider ${style.badge}`}
                  >
                    {item.level}非遗
                  </span>
                </div>

                <h3 className="mb-1.5 font-heading text-2xl font-bold text-jade-dark transition-colors group-hover:text-gold-dark">
                  {item.name}
                </h3>
                <p className="mb-3 font-serif text-sm italic text-ink-muted">
                  「{item.tagline}」
                </p>

                <div className="mb-3 flex flex-wrap gap-1.5">
                  <span className="rounded bg-cream-dark/50 px-2 py-0.5 text-[11px] text-ink-muted">
                    {item.categoryLabel}
                  </span>
                  {item.inheritors.length > 0 && (
                    <span className="rounded bg-cream-dark/50 px-2 py-0.5 text-[11px] text-ink-muted">
                      传承人 {item.inheritors.length} 位
                    </span>
                  )}
                </div>

                <p className="line-clamp-3 text-[13px] leading-relaxed text-ink/75">
                  {item.story[0]}
                </p>
                <p className="mt-3 flex items-center gap-1 text-[11px] text-ink-muted/70">
                  <Icon name="location-pin" className="h-3 w-3" />
                  {item.place}
                </p>
              </motion.button>
            );
          })}
        </div>

        <p className="mt-10 text-center text-[11px] leading-relaxed text-ink-muted/60">
          资料来源：枞阳县人民政府门户网站（县文化馆《枞阳县市级非物质文化遗产项目线上展览》）、
          枞阳县政府「陆家湾老龙灯会」「浮山的传说」专题页、安徽省与铜陵市/安庆市非遗名录。
        </p>
      </section>

      {/* 详情弹窗 */}
      <Modal isOpen={!!selected} onClose={() => setSelected(null)}>
        {selected && (
          <div className="pr-2">
            <div className="mb-6 border-b border-jade/10 pb-5">
              <div className="mb-2 flex items-center gap-3">
                <Icon name={selected.icon} className="h-12 w-12 text-jade-dark" />
                <div>
                  <h2 className="font-heading text-3xl font-bold text-jade-dark md:text-4xl">
                    {selected.name}
                  </h2>
                  <p className="mt-1 font-serif text-sm italic text-ink-muted">
                    「{selected.tagline}」
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-bold ${
                    (LEVEL_STYLE[selected.level] || LEVEL_STYLE['市级']).badge
                  }`}
                >
                  {selected.level}非物质文化遗产
                </span>
                <span className="rounded-full border border-jade/20 bg-white px-3 py-1 text-xs text-ink-muted">
                  {selected.categoryLabel}
                </span>
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-sm text-ink-muted">
                <Icon name="location-pin" className="h-4 w-4" />
                {selected.place}
              </p>
            </div>

            <div className="space-y-4 text-justify text-[15px] leading-loose text-ink">
              {selected.story.map((paragraph, i) => (
                <p key={i} className="indent-8">
                  {paragraph}
                </p>
              ))}
            </div>

            {selected.inheritors.length > 0 && (
              <div className="mt-8 rounded-2xl border border-jade/10 bg-white p-5">
                <h4 className="mb-3 font-heading text-lg font-bold text-jade-dark">
                  代表性传承人
                </h4>
                <div className="flex flex-wrap gap-2">
                  {selected.inheritors.map((person) => (
                    <span
                      key={person}
                      className="rounded-full bg-jade/10 px-3 py-1.5 text-sm text-jade-dark"
                    >
                      {person}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 rounded-2xl border border-gold/20 bg-gold-faint/30 p-5">
              <h4 className="mb-3 font-heading text-lg font-bold text-gold-dark">
                入选与公布
              </h4>
              <ul className="space-y-2">
                {selected.listings.map((listing, i) => (
                  <li key={i} className="flex gap-3 text-sm text-ink">
                    <span className="w-24 shrink-0 font-semibold text-gold-dark">
                      {listing.year}
                    </span>
                    <span className="flex-1">{listing.text}</span>
                  </li>
                ))}
              </ul>
            </div>

            {selected.townId && onNavigate && (
              <button
                onClick={() => {
                  setSelected(null);
                  onNavigate('map');
                }}
                className="mt-6 w-full rounded-xl border border-jade/25 bg-white py-3 text-sm font-semibold text-jade transition-colors hover:border-jade hover:bg-jade/5"
              >
                在乡镇地图上查看所在乡镇 →
              </button>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
