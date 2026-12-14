import React, { useCallback, useEffect, useMemo, useState, Suspense } from 'react';
import Header from './components/Header';
import Hero from './components/Hero';
import MobileBottomNav from './components/MobileBottomNav';
import AuthPage from './AuthPage';
import Modal from './components/Modal';
import Footer from './components/Footer';
import NotFound from './components/NotFound';
import AppUpdateBanner from './components/AppUpdateBanner';
import { collectDeviceInfo } from './utils/deviceInfo';
import lazyWithReload from './utils/lazyWithReload';
import { getPath, navigate, subscribe } from './utils/router';
import { findRoute, normalizePath, parentOf } from './routes';
import { clearSessionToken } from './utils/apiClient';
import { pendingHandoffCode, redeemHandoff } from './utils/oauthHandoff';

/* 分包一律走 lazyWithReload：换版本后旧页面取不到老文件名时自动刷新，不再白屏 */
const ZongyangMap = lazyWithReload(() => import('./components/ZongyangMap'));
const CulturePage = lazyWithReload(() => import('./pages/CulturePage'));
const SceneryPage = lazyWithReload(() => import('./pages/SceneryPage'));
const ClansPage = lazyWithReload(() => import('./pages/ClansPage'));
const HeritagePage = lazyWithReload(() => import('./pages/HeritagePage'));
const FoodPage = lazyWithReload(() => import('./pages/FoodPage'));
const DiscoverPage = lazyWithReload(() => import('./pages/DiscoverPage'));
const ChatPage = lazyWithReload(() => import('./pages/ChatPage'));
const PersonalityPage = lazyWithReload(() => import('./pages/PersonalityPage'));
const DialectPage = lazyWithReload(() => import('./pages/DialectPage'));
const DownloadPage = lazyWithReload(() => import('./pages/DownloadPage'));
const ShiquPage = lazyWithReload(() => import('./pages/ShiquPage'));
const LegalPage = lazyWithReload(() => import('./pages/LegalPage'));
/* 后台只有管理员会打开，但它引了 react-leaflet + leaflet（访客地图页之外的另一份）。
   以前是静态 import，等于把整个 Leaflet 和后台面板塞进每个访客都要下载的入口包。 */
const Admin = lazyWithReload(() => import('./Admin'));

const PageLoader = () => (
  <div className="min-h-[60vh] flex items-center justify-center text-jade text-sm font-bold tracking-widest">
    加载中...
  </div>
);

/**
 * 标题和描述跟着路由走。Google 会执行 JS，改了它就能按页收录；
 * 静态的那份（index.html 里）留给不执行 JS 的爬虫兜底。
 */
function setMeta(name, content) {
  let tag = document.querySelector(`meta[name="${name}"]`);
  if (content === null) {
    if (tag) tag.remove();
    return;
  }
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute('name', name);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function applyPageMeta(route) {
  // route 为 null 表示这个地址根本不存在。以前这里直接 return，标题就一直停在
  // 上一个页面上 —— 打开一个不存在的地址，标签页写着「聊天」。
  if (!route) {
    document.title = '页面不存在 | 遇见枞阳';
    setMeta('robots', 'noindex, nofollow');
    document.querySelector('link[rel="canonical"]')?.remove();
    return;
  }

  if (route.title) document.title = route.title;
  if (route.description) setMeta('description', route.description);

  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', `https://wenwu.online${route.path === '/' ? '/' : route.path}`);

  // 需要登录的页面不该被收录，免得搜索结果里全是登录框
  setMeta('robots', route.requiresAuth ? 'noindex, nofollow' : null);
}

const App = () => {
  const [selectedTownId, setSelectedTownId] = useState(null);
  const [path, setPath] = useState(() => normalizePath(getPath()));
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [authChecked, setAuthChecked] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => subscribe(() => setPath(normalizePath(getPath()))), []);

  /* /home 是老地址，原地换成 / ，避免同一个页面两个 URL 分散权重 */
  useEffect(() => {
    if (getPath() === '/home') navigate('/', { replace: true });
  }, [path]);

  useEffect(() => {
    if (isMobile && path === '/discover') navigate('/', { replace: true });
  }, [isMobile, path]);

  const route = useMemo(() => findRoute(path), [path]);

  useEffect(() => {
    applyPageMeta(route);
  }, [route]);

  useEffect(() => {
    let alive = true;

    const resolveUser = async () => {
      /*
       * 安卓 APP 走第三方登录时，授权是在系统浏览器里完成的，Cookie 落在那边。
       * APP 被深度链接唤回后会带着 ?handoff=<一次性码> 重新加载这个页面，
       * 这里先把码换成本 WebView 的 Cookie，登录态才算真正到位。
       * 详见 src/utils/oauthHandoff.js。
       */
      const code = pendingHandoffCode();
      if (code) {
        const user = await redeemHandoff(code);
        if (user) return user;
        // 换失败就往下走正常流程，可能本来就已经登录着
      }

      try {
        const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
        if (!res.ok) return null;
        const data = await res.json();
        return data.user || null;
      } catch {
        return null;
      }
    };

    resolveUser()
      .then((user) => { if (alive) setCurrentUser(user); })
      .catch(() => { if (alive) setCurrentUser(null); })
      .finally(() => { if (alive) setAuthChecked(true); });

    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (getPath() === '/admin') return;

    const trackVisit = async () => {
      const deviceInfo = await collectDeviceInfo();
      fetch('/api/track', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'visit',
          ...deviceInfo,
          referrer: document.referrer || null,
        }),
      }).catch(() => { /* 埋点失败不该影响用户 */ });
    };

    void trackVisit();
  }, []);

  // Badge on the 聊天 tab, so unread messages are visible from any page.
  useEffect(() => {
    if (!currentUser) { setUnread(0); return undefined; }
    let alive = true;
    let timer = null;
    const poll = async () => {
      try {
        const res = await fetch('/api/social/unread', { credentials: 'same-origin' });
        if (res.ok && alive) setUnread((await res.json()).total || 0);
      } catch { /* offline — keep the last known count */ }
      if (alive) timer = setTimeout(poll, path === '/chat' ? 15000 : 25000);
    };
    poll();
    return () => { alive = false; clearTimeout(timer); };
  }, [currentUser, path]);

  useEffect(() => {
    if (path !== '/map') return;
    const timer = setTimeout(() => {
      const element = document.getElementById('interactive-map');
      if (element && !isMobile) element.scrollIntoView({ behavior: 'smooth' });
    }, 100);
    return () => clearTimeout(timer);
  }, [path, isMobile]);

  const handleAuthSuccess = useCallback((user) => {
    setCurrentUser(user);
    setAuthChecked(true);
  }, []);

  const handleLogout = useCallback(() => {
    fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
    clearSessionToken();
    setCurrentUser(null);
    navigate('/');
  }, []);

  const handleUserUpdate = useCallback((user) => {
    if (user) setCurrentUser(user);
  }, []);

  const handleNavigate = useCallback((section) => {
    if (section === 'about') {
      setShowAboutModal(true);
      return;
    }
    navigate(section === 'home' ? '/' : `/${section.replace(/^\//, '')}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  if (path === '/admin') {
    return (
      <Suspense fallback={<PageLoader />}>
        <Admin />
      </Suspense>
    );
  }

  // 下载页不设登录门槛，链接发出去谁都能打开
  if (path === '/download') {
    return (
      <Suspense fallback={<PageLoader />}>
        <DownloadPage onBack={() => handleNavigate('home')} />
      </Suspense>
    );
  }

  if (!route) return <NotFound onNavigate={handleNavigate} />;

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center text-jade font-bold">
        正在进入枞阳...
      </div>
    );
  }

  /* 只有会产生用户数据的页面才拦；内容页一律放行 */
  if (route.requiresAuth && !currentUser) {
    return (
      <AuthPage
        onAuthSuccess={handleAuthSuccess}
        hint={route.authHint}
        onBack={() => handleNavigate('home')}
      />
    );
  }

  const isHomePage = path === '/';
  const isMapPage = path === '/map';
  const isChatPage = path === '/chat';

  // 页面还能再往下分一级，如 /dialect/sound —— routeBase 取一级，routeSub 取二级
  const segments = path.split('/').filter(Boolean);
  const routeBase = segments.length ? `/${segments[0]}` : '/';
  const routeSub = segments[1] || '';

  // 板块子页面（移动端隐藏主Header，改用轻量返回条）
  const SECTION_PAGES = ['/map', '/culture', '/scenery', '/clans', '/dialect', '/heritage', '/food', '/privacy', '/terms'];
  const hideMobileHeader = isMobile && SECTION_PAGES.includes(routeBase);

  const navTitleOf = (target) => findRoute(target)?.navTitle || '';

  return (
    <div className="min-h-screen bg-cream">
      {/* 主导航 — 移动端在发现页隐藏 */}
      {!hideMobileHeader && (
        <Header
          onNavigate={handleNavigate}
          currentUser={currentUser}
          onLogout={handleLogout}
          onUserUpdate={handleUserUpdate}
        />
      )}

      {/* 移动端轻量返回条 */}
      {hideMobileHeader && (
        <div className="md:hidden fixed top-0 left-0 right-0 z-[1000] h-[var(--app-topbar-h)] flex items-center gap-2 px-2 pt-[env(safe-area-inset-top)] bg-[#1b4332]/95 backdrop-blur-md shadow-[0_1px_12px_rgba(0,0,0,0.18)]">
          <button
            onClick={() => handleNavigate(parentOf(path).slice(1) || 'home')}
            className="flex h-10 items-center gap-1 rounded-full px-2.5 text-cream/90 text-sm font-bold active:bg-white/10"
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
            </svg>
            {routeSub ? navTitleOf(routeBase) || '返回' : '首页'}
          </button>
          <span className="flex-1 truncate text-center font-heading text-[15px] font-bold tracking-wider text-cream">
            {navTitleOf(path)}
          </span>
          <div className="w-[74px] shrink-0" />
        </div>
      )}

      <main className={`${isChatPage ? '' : 'pb-[calc(var(--app-nav-h)+1.5rem)] md:pb-10'} ${hideMobileHeader ? 'pt-[var(--app-topbar-h)] md:pt-0' : ''}`}>
        {/* 电脑端首页保持原来的封面；手机端首页直接是板块卡片 */}
        {isHomePage && !isMobile && <Hero />}

        <Suspense fallback={<PageLoader />}>
          {isHomePage && isMobile && <DiscoverPage onNavigate={handleNavigate} variant="home" />}
          {path === '/discover' && <DiscoverPage onNavigate={handleNavigate} />}
          {isChatPage && <ChatPage currentUser={currentUser} />}
          {path === '/personality' && <PersonalityPage currentUser={currentUser} onUserUpdate={handleUserUpdate} />}
          {path === '/shiqu' && <ShiquPage currentUser={currentUser} />}
          {path === '/culture' && <CulturePage />}
          {path === '/scenery' && <SceneryPage />}
          {path === '/clans' && <ClansPage />}
          {path === '/heritage' && <HeritagePage onNavigate={handleNavigate} />}
          {path === '/food' && <FoodPage onNavigate={handleNavigate} />}
          {routeBase === '/dialect' && <DialectPage onNavigate={handleNavigate} view={routeSub} />}
          {(path === '/privacy' || path === '/terms') && <LegalPage doc={path.slice(1)} />}

          {isMapPage && (
            <div className={hideMobileHeader ? '' : 'pt-16'}>
              <ZongyangMap onSelectTown={setSelectedTownId} selectedTown={selectedTownId} />
            </div>
          )}
        </Suspense>
      </main>

      {/* 聊天页是满屏应用式布局，塞页脚会把输入框顶掉；其余页面都挂上，
          既是隐私政策/用户协议的入口，也给爬虫留一组站内链接 */}
      {!isChatPage && <Footer onNavigate={handleNavigate} />}

      {isMobile && <MobileBottomNav onNavigate={handleNavigate} currentPath={path} unread={unread} />}

      {/* 安卓 APP 里才会出现，组件内部判断；网页版和桌面版不渲染任何东西 */}
      <AppUpdateBanner />

      <Modal isOpen={showAboutModal} onClose={() => setShowAboutModal(false)}>
        <div className="flex items-center justify-center min-h-[320px] p-8 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-cream to-white opacity-60 pointer-events-none" />
          <div className="relative z-10 text-center">
            <h2 className="text-3xl md:text-5xl text-ink font-bold leading-relaxed tracking-widest font-heading">
              枞阳家乡网站
            </h2>
            <p className="mt-5 text-ink-muted leading-relaxed">
              这里保留首页、发现与聊天功能。地图、历史、风景、宗族已经放进“发现”导航。
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default App;
