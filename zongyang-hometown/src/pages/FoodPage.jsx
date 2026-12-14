import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import Modal from '../components/Modal';
import Icon from '../components/Icon';
import { countySpecialties, getTownFoods } from '../data/foodData';
import { heritageItems, FOOD_HERITAGE_IDS } from '../data/heritageData';

const townFoods = getTownFoods();
const foodHeritage = heritageItems.filter((item) =>
  FOOD_HERITAGE_IDS.includes(item.id)
);
const totalItems = townFoods.reduce((sum, g) => sum + g.items.length, 0);

export default function FoodPage({ onNavigate }) {
  const [query, setQuery] = useState('');
  const [activeTown, setActiveTown] = useState('all');
  const [selectedHeritage, setSelectedHeritage] = useState(null);

  const filtered = useMemo(() => {
    const keyword = query.trim();
    return townFoods
      .filter((group) => activeTown === 'all' || group.townId === activeTown)
      .map((group) => ({
        ...group,
        items: keyword
          ? group.items.filter(
              (item) =>
                item.name.includes(keyword) ||
                item.desc.includes(keyword) ||
                group.townName.includes(keyword)
            )
          : group.items,
      }))
      .filter((group) => group.items.length > 0);
  }, [query, activeTown]);

  const shownCount = filtered.reduce((sum, g) => sum + g.items.length, 0);

  return (
    <div className="min-h-screen bg-[#fdfbf7] pt-2 md:pt-20">
      <section className="mx-auto max-w-7xl px-4 py-12 md:px-8 md:py-14">
        <div className="mb-10 text-center">
          <p className="font-body text-ink-muted">
            县域名产 {countySpecialties.length} 味 · {townFoods.length} 个乡镇的 {totalItems} 样风物 ·
            其中 {foodHeritage.length} 项列入非物质文化遗产
          </p>
        </div>

        {/* ── 县域名产 ─────────────────────── */}
        <h2 className="mb-5 flex items-center justify-center gap-3 font-heading text-2xl font-bold text-jade-dark">
          <span className="h-px w-10 bg-jade/30" />
          县域名产
          <span className="h-px w-10 bg-jade/30" />
        </h2>
        <div className="mb-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {countySpecialties.map((item, index) => (
            <motion.div
              key={item.id}
              className="rounded-3xl border border-gold/20 bg-white p-5 shadow-sm transition-shadow hover:shadow-xl"
            >
              <div className="mb-3 flex items-center justify-between">
                <Icon name={item.emoji} className="h-8 w-8 text-gold-dark" />
                <span className="rounded-full bg-gold-faint/60 px-2.5 py-0.5 text-[11px] font-semibold text-gold-dark">
                  {item.tag}
                </span>
              </div>
              <h3 className="mb-2 font-heading text-xl font-bold text-jade-dark">
                {item.name}
              </h3>
              <p className="text-[13px] leading-relaxed text-ink/75">{item.desc}</p>
              {item.heritageId && (
                <button
                  onClick={() =>
                    setSelectedHeritage(
                      foodHeritage.find((h) => h.id === item.heritageId) || null
                    )
                  }
                  className="mt-3 text-[12px] font-semibold text-gold-dark underline underline-offset-2 hover:text-jade"
                >
                  已列入非遗名录，查看技艺 →
                </button>
              )}
            </motion.div>
          ))}
        </div>

        {/* ── 非遗食品技艺 ─────────────────── */}
        <h2 className="mb-5 flex items-center justify-center gap-3 font-heading text-2xl font-bold text-jade-dark">
          <span className="h-px w-10 bg-jade/30" />
          非遗里的手艺
          <span className="h-px w-10 bg-jade/30" />
        </h2>
        <div className="mb-14 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {foodHeritage.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedHeritage(item)}
              className="group rounded-3xl border border-jade/15 bg-gradient-to-br from-white to-cream-light p-6 text-left shadow-sm transition-all hover:-translate-y-1.5 hover:shadow-2xl"
            >
              <div className="mb-3 flex items-center gap-3">
                <Icon name={item.icon} className="h-8 w-8 text-jade" />
                <span className="rounded-full border border-jade/30 bg-jade/10 px-2.5 py-1 text-[11px] font-bold text-jade">
                  {item.level}非遗
                </span>
              </div>
              <h3 className="mb-1.5 font-heading text-xl font-bold text-jade-dark group-hover:text-gold-dark">
                {item.name}
              </h3>
              <p className="mb-2 font-serif text-sm italic text-ink-muted">
                「{item.tagline}」
              </p>
              <p className="line-clamp-3 text-[13px] leading-relaxed text-ink/75">
                {item.story[0]}
              </p>
            </button>
          ))}
        </div>

        {/* ── 乡镇风物 ─────────────────────── */}
        <h2 className="mb-5 flex items-center justify-center gap-3 font-heading text-2xl font-bold text-jade-dark">
          <span className="h-px w-10 bg-jade/30" />
          乡镇风物
          <span className="h-px w-10 bg-jade/30" />
        </h2>

        <div className="mb-6 flex flex-col items-center gap-4">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索菜名、食材或乡镇…"
            className="w-full max-w-md rounded-full border border-jade/20 bg-white px-5 py-2.5 text-sm placeholder:text-ink-muted/50 focus:border-jade/60 focus:outline-none"
          />
          <div className="flex flex-wrap justify-center gap-2">
            <button
              onClick={() => setActiveTown('all')}
              className={`rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
                activeTown === 'all'
                  ? 'border-jade bg-jade text-cream'
                  : 'border-jade/25 bg-white text-ink-muted hover:border-jade/60 hover:text-jade'
              }`}
            >
              全部乡镇
            </button>
            {townFoods.map((group) => (
              <button
                key={group.townId}
                onClick={() => setActiveTown(group.townId)}
                className={`rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
                  activeTown === group.townId
                    ? 'border-jade bg-jade text-cream'
                    : 'border-jade/25 bg-white text-ink-muted hover:border-jade/60 hover:text-jade'
                }`}
              >
                {group.townName}
              </button>
            ))}
          </div>
          <p className="text-xs text-ink-muted/70">当前显示 {shownCount} 样</p>
        </div>

        <div className="space-y-8">
          {filtered.map((group) => (
            <div key={group.townId}>
              <h3 className="mb-3 flex items-center gap-2 font-heading text-lg font-bold text-jade-dark">
                {group.townName}
                {group.currentBelong && (
                  <span className="rounded bg-gold/10 px-2 py-0.5 text-[10px] font-semibold text-gold-dark">
                    今属{group.currentBelong}
                  </span>
                )}
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {group.items.map((item, i) => (
                  <div
                    key={`${group.townId}-${i}`}
                    className="rounded-2xl border border-jade/10 bg-white p-5 shadow-sm transition-shadow hover:shadow-lg"
                  >
                    {item.name && (
                      <h4 className="mb-2 font-heading text-base font-bold text-ink">
                        {item.name}
                      </h4>
                    )}
                    <p className="text-[13px] leading-relaxed text-ink/75">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="py-10 text-center text-sm text-ink-muted">
              没有匹配的风物，换个词试试。
            </p>
          )}
        </div>

        <p className="mt-12 text-center text-[11px] leading-relaxed text-ink-muted/60">
          乡镇风物取自本站乡镇志略；县域名产与非遗技艺资料来源：枞阳县人民政府门户网站、博雅地名网《枞阳县特产与美食》。
        </p>
      </section>

      {/* 非遗技艺详情 */}
      <Modal isOpen={!!selectedHeritage} onClose={() => setSelectedHeritage(null)}>
        {selectedHeritage && (
          <div className="pr-2">
            <div className="mb-6 border-b border-jade/10 pb-5">
              <div className="flex items-center gap-3">
                <Icon name={selectedHeritage.icon} className="h-12 w-12 text-jade-dark" />
                <div>
                  <h2 className="font-heading text-3xl font-bold text-jade-dark">
                    {selectedHeritage.name}
                  </h2>
                  <p className="mt-1 font-serif text-sm italic text-ink-muted">
                    「{selectedHeritage.tagline}」
                  </p>
                </div>
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-sm text-ink-muted">
                <Icon name="location-pin" className="h-4 w-4" />
                {selectedHeritage.place}
              </p>
            </div>

            <div className="space-y-4 text-justify text-[15px] leading-loose text-ink">
              {selectedHeritage.story.map((paragraph, i) => (
                <p key={i} className="indent-8">
                  {paragraph}
                </p>
              ))}
            </div>

            {selectedHeritage.inheritors.length > 0 && (
              <div className="mt-8 rounded-2xl border border-jade/10 bg-white p-5">
                <h4 className="mb-3 font-heading text-lg font-bold text-jade-dark">
                  代表性传承人
                </h4>
                <div className="flex flex-wrap gap-2">
                  {selectedHeritage.inheritors.map((person) => (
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

            {onNavigate && (
              <button
                onClick={() => {
                  setSelectedHeritage(null);
                  onNavigate('heritage');
                }}
                className="mt-6 w-full rounded-xl border border-jade/25 bg-white py-3 text-sm font-semibold text-jade transition-colors hover:border-jade hover:bg-jade/5"
              >
                前往非遗馆查看全部项目 →
              </button>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
