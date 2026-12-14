/**
 * 站内路由表 —— 同时是「谁要登录」和「搜索引擎看到什么标题」的唯一出处。
 *
 * requiresAuth 的只有会产生用户数据的那几页（聊天、拾趣、个性）。
 * 内容页一律开放：这些页面本来就是给外人看的，锁起来等于把 SEO 全废掉。
 * sitemap.xml 由 scripts/generate-seo.js 直接读这张表生成，不用两处维护。
 */

export const ROUTES = [
  {
    path: '/',
    title: '枞阳简介 | 安徽铜陵市枞阳县 — 山水人文，千年古县',
    description:
      '枞阳简介 —— 安徽省铜陵市枞阳县家乡网站。探索枞阳的自然风景（浮山、白云岩、白荡湖、菜子湖）、文化名人（方苞、刘大櫆、方以智）、乡镇地图与枞阳方言。',
    changefreq: 'weekly',
    priority: '1.0',
  },
  {
    path: '/map',
    navTitle: '乡镇地图',
    title: '枞阳乡镇地图 | 枞阳县各镇分布与村庄查询',
    description: '枞阳县乡镇地图：22 个乡镇的边界、位置与下辖村庄，可点击查看每个镇的详细介绍。',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/culture',
    navTitle: '人文历史',
    title: '枞阳人文历史 | 桐城派故里与千年文脉',
    description:
      '枞阳人文历史：桐城派方苞、刘大櫆，思想家方以智，以及汉武帝射蛟台、枞阳古县城的历史沿革。',
    changefreq: 'monthly',
    priority: '0.9',
  },
  {
    path: '/scenery',
    navTitle: '自然风景',
    title: '枞阳自然风景 | 浮山·白云岩·白荡湖·菜子湖',
    description:
      '枞阳自然风景实景照片：浮山国家地质公园、白云岩、岱鳌山、白荡湖、菜子湖、陈瑶湖等景点介绍与实拍图。',
    changefreq: 'monthly',
    priority: '0.9',
  },
  {
    path: '/clans',
    navTitle: '主要宗族',
    title: '枞阳主要宗族 | 姓氏源流与宗祠分布',
    description: '枞阳主要宗族与姓氏文化：各大族的迁入源流、聚居乡镇、宗祠与家谱概况。',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/dialect',
    navTitle: '枞阳方言',
    title: '枞阳方言 | 发音跟读与方言用字',
    description: '枞阳方言资料库：常用词条的本地发音音频跟读、方言用字考释与释义。',
    changefreq: 'weekly',
    priority: '0.9',
  },
  {
    path: '/dialect/sound',
    parent: '/dialect',
    navTitle: '方言发音',
    title: '枞阳方言发音 | 本地话音频跟读',
    description: '枞阳方言发音跟读：由本地人录制的常用词条音频，可逐条播放对照。',
    changefreq: 'weekly',
    priority: '0.7',
  },
  {
    path: '/dialect/char',
    parent: '/dialect',
    navTitle: '方言文字',
    title: '枞阳方言用字 | 本字考释与释义',
    description: '枞阳方言用字：常见方言词的本字考释、读音标注与例句释义。',
    changefreq: 'weekly',
    priority: '0.7',
  },
  {
    path: '/heritage',
    navTitle: '非遗名录',
    title: '枞阳非物质文化遗产名录 | 传统技艺与民俗',
    description: '枞阳县非物质文化遗产名录：传统戏曲、手工技艺、民俗节庆等项目介绍。',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/food',
    navTitle: '物产美食',
    title: '枞阳物产美食 | 地方特产与家常味道',
    description: '枞阳物产与美食：媒鸭、大闸蟹、山粉圆子烧肉等地方特产与家常菜的做法和由来。',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/discover',
    navTitle: '发现',
    title: '发现枞阳 | 山水、人文、方言与物产',
    description: '发现枞阳：乡镇地图、人文历史、自然风景、主要宗族、枞阳方言、非遗与物产美食的总入口。',
    changefreq: 'weekly',
    priority: '0.7',
  },
  {
    path: '/download',
    navTitle: '下载客户端',
    title: '下载遇见枞阳客户端 | 安卓 APP 与 Windows 桌面版',
    description: '下载「遇见枞阳」客户端：安卓 APP 与 Windows 桌面版安装包。',
    changefreq: 'monthly',
    priority: '0.6',
  },
  {
    path: '/privacy',
    navTitle: '隐私政策',
    title: '隐私政策 | 遇见枞阳',
    description: '「遇见枞阳」收集哪些信息、怎么用、存多久，以及如何注销账号与删除数据。',
    changefreq: 'yearly',
    priority: '0.3',
  },
  {
    path: '/terms',
    navTitle: '用户协议',
    title: '用户协议 | 遇见枞阳',
    description: '「遇见枞阳」的使用规则、内容规范、账号管理与免责说明。',
    changefreq: 'yearly',
    priority: '0.3',
  },

  /* ------- 以下需要登录，不进 sitemap ------- */
  {
    path: '/chat',
    navTitle: '聊天',
    title: '聊天 | 遇见枞阳',
    description: '',
    requiresAuth: true,
    authHint: '聊天需要先登录，登录后才能收发消息、加好友。',
  },
  {
    path: '/shiqu',
    navTitle: '拾趣',
    title: '拾趣 | 遇见枞阳',
    description: '',
    requiresAuth: true,
    authHint: '拾趣是大家一起发的图文板块，登录后才能发布和互动。',
  },
  {
    // 后台自己有一套管理员鉴权（见 server.js 的 requireAdmin），不走用户登录门。
    // 列在这里是为了让它有正经标题和 noindex —— 之前不在表里，
    // applyPageMeta 当成未知路径处理，标签页会显示「页面不存在」。
    // requiresAuth 让它自动被 sitemap 排除、并加上 noindex。
    path: '/admin',
    navTitle: '管理后台',
    title: '管理后台 | 遇见枞阳',
    description: '',
    requiresAuth: true,
    authHint: '',
  },
  {
    path: '/personality',
    navTitle: '个性',
    title: '个性设置 | 遇见枞阳',
    description: '',
    requiresAuth: true,
    authHint: '个性设置属于你的账号，需要先登录。',
  },
];

const BY_PATH = new Map(ROUTES.map((route) => [route.path, route]));

/** 未登录也能看的页面，供 sitemap 与鉴权门共用 */
export const PUBLIC_ROUTES = ROUTES.filter((route) => !route.requiresAuth);

/** 老的 #/home 和 /home 都归一到 /  */
export function normalizePath(path) {
  if (!path || path === '' || path === '/home') return '/';
  return path;
}

export function findRoute(path) {
  return BY_PATH.get(normalizePath(path)) || null;
}

/** '/dialect/sound' -> '/dialect'；一级页返回 '/' */
export function parentOf(path) {
  return findRoute(path)?.parent || '/';
}
