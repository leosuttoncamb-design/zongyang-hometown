import React from 'react';
import { navigate } from '../utils/router';

const quickLinks = [
  { label: '首页', section: 'home' },
  { label: '乡镇地图', section: 'map' },
  { label: '人文历史', section: 'culture' },
  { label: '自然风景', section: 'scenery' },
  { label: '主要宗族', section: 'clans' },
  { label: '聊天', section: 'chat' },
  { label: '关于', section: 'about' },
];

const Footer = ({ onNavigate }) => {
  const handleNav = (section) => {
    if (onNavigate) {
      onNavigate(section);
      return;
    }
    navigate(section === 'home' ? '/' : `/${section}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative overflow-hidden bg-[#1a1a2e] text-[#f5f0e8]/80">
      <div className="absolute left-0 right-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#c9a227] to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#1b4332]/10 via-transparent to-[#1b4332]/20" />

      <div className="relative mx-auto max-w-6xl px-6 py-16">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-3 md:gap-8">
          <div className="space-y-4">
            <h3 className="font-heading text-lg tracking-wide text-[#f5f0e8]">
              遇见枞阳
            </h3>
            <p className="font-body text-sm leading-relaxed text-[#f5f0e8]/60">
              枞阳，古称宗子国，安徽省铜陵市下辖县。千年文脉绵延不绝，
              山水相依，乡土记忆与人文故事在此相逢。
            </p>
          </div>

          <div className="space-y-4">
            <h3 className="font-heading text-lg tracking-wide text-[#f5f0e8]">
              快捷导航
            </h3>
            <div className="grid grid-cols-2 gap-x-5 gap-y-3 font-body text-sm">
              {quickLinks.map((link) => (
                <button
                  key={link.section}
                  type="button"
                  onClick={() => handleNav(link.section)}
                  className="group flex items-center gap-2 text-left text-[#f5f0e8]/60 transition-colors duration-200 hover:text-[#52b788] focus:outline-none focus-visible:text-[#52b788]"
                >
                  <span className="inline-block h-3 w-[3px] rounded-full bg-[#2d6a4f]/50 transition-colors duration-200 group-hover:bg-[#52b788] group-focus-visible:bg-[#52b788]" />
                  <span>{link.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="font-heading text-lg tracking-wide text-[#f5f0e8]">
              地理位置
            </h3>
            <div className="font-body text-sm space-y-3 text-[#f5f0e8]/60">
              <p>安徽省·铜陵市·枞阳县</p>
              <p>浮山·白云崖·岱鳌山</p>
              <p>长江北岸·皖江明珠</p>
            </div>
          </div>
        </div>

        <div className="mt-14">
          <div className="h-px bg-gradient-to-r from-transparent via-[#f5f0e8]/15 to-transparent" />
          <div className="flex flex-col items-center justify-between gap-3 pt-6 md:flex-row">
            <div className="flex flex-col items-center gap-2 md:items-start">
              <p className="font-body text-center text-xs text-[#f5f0e8]/40 md:text-left">
                © 2026 遇见枞阳 | 山水人文，千年古县
              </p>
              <div className="flex items-center gap-3 font-body text-xs">
                <button
                  type="button"
                  onClick={() => handleNav('privacy')}
                  className="text-[#f5f0e8]/45 underline-offset-4 transition-colors hover:text-[#52b788] hover:underline"
                >
                  隐私政策
                </button>
                <span className="text-[#f5f0e8]/20">·</span>
                <button
                  type="button"
                  onClick={() => handleNav('terms')}
                  className="text-[#f5f0e8]/45 underline-offset-4 transition-colors hover:text-[#52b788] hover:underline"
                >
                  用户协议
                </button>
              </div>
            </div>
            <p className="font-body text-center text-xs text-[#f5f0e8]/30 md:text-right">
              以代码之名，致敬故乡之美
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
