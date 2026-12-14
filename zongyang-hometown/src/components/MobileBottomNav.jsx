import React from 'react';

const IcoHome = () => (
  <svg className="h-[22px] w-[22px]" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
  </svg>
);

const IcoChat = () => (
  <svg className="h-[22px] w-[22px]" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
  </svg>
);

const IcoShiqu = () => (
  <svg className="h-[22px] w-[22px]" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
  </svg>
);

const navItems = [
  { id: 'home', title: '首页', Icon: IcoHome },
  { id: 'chat', title: '聊天', Icon: IcoChat },
  { id: 'shiqu', title: '拾趣', Icon: IcoShiqu },
];

/* 各板块页并入首页，停在这些页面时首页保持高亮 */
const SECTION_ROUTES = ['map', 'culture', 'scenery', 'clans', 'dialect', 'heritage', 'food'];

export default function MobileBottomNav({ onNavigate, currentPath, unread = 0 }) {
  /* 只看一级路由，/dialect/sound 这类二级页也算在所属板块里 */
  const activeId = String(currentPath || '/').split('/').filter(Boolean)[0] || '';

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-[1000] border-t border-[#c9a227]/20 bg-[#f5f0e8]/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_18px_rgba(26,26,46,0.07)] backdrop-blur-xl">
      <div className="flex h-[52px] items-stretch justify-around px-1">
        {navItems.map(({ id, title, Icon }) => {
          const isActive =
            activeId === id ||
            (id === 'home' && (activeId === '' || SECTION_ROUTES.includes(activeId)));
          const badge = id === 'chat' && unread > 0 ? unread : 0;
          return (
            <button
              key={id}
              onClick={() => onNavigate(id)}
              aria-current={isActive ? 'page' : undefined}
              className="relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl active:bg-[#2d6a4f]/[0.06]"
            >
              {/* Active pill sits behind the icon, Telegram/iOS style. */}
              <span
                className={`absolute left-1/2 top-1 h-7 w-[54px] -translate-x-1/2 rounded-full bg-[#2d6a4f]/10 transition-all duration-300 ${
                  isActive ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
                }`}
              />
              <span className={`relative transition-all duration-300 ${isActive ? 'text-[#2d6a4f] -translate-y-0.5' : 'text-gray-400'}`}>
                <Icon />
                {badge > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-[#f5f0e8] bg-[#e0483b] px-1 text-[10px] font-bold leading-none text-white">
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
              </span>
              <span className={`relative text-[10px] transition-colors duration-200 ${isActive ? 'font-bold text-[#2d6a4f]' : 'font-medium text-gray-400'}`}>
                {title}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
