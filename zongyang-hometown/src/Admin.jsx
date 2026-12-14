import React, { useState, useEffect, useMemo, useRef } from 'react';
import Icon from './components/Icon';
import { MapContainer, TileLayer, Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import { navigate } from './utils/router';

const visitorIcon = L.divIcon({
  className: '',
  html: `<div style="width:16px;height:16px;background:linear-gradient(135deg, #ef4444, #b91c1c);border:2px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8]
});

// 常见手机型号映射字典
const DEVICE_MAP = {
  // Vivo / iQOO
  'V2352A': 'vivo X100 Pro', 'V2309A': 'vivo X100', 'V2241A': 'vivo X90', 'V2242A': 'vivo X90 Pro', 'V2227A': 'vivo X90 Pro+',
  'V2337A': 'iQOO 12', 'V2338A': 'iQOO 12 Pro', 'V2304A': 'iQOO 11S', 'V2243A': 'iQOO 11', 'V2247A': 'iQOO 11 Pro',
  'V2324A': 'vivo X Fold3',
  // Huawei / Honor
  'ALN-AL00': '华为 Mate 60 Pro', 'ALN-AL80': '华为 Mate 60 Pro', 'BRA-AL00': '华为 Mate 60', 'ALT-AL10': '华为 Mate 60 Pro+',
  'PGT-AN00': '华为 P60 Pro', 'LNA-AL00': '华为 P60', 'MNA-AL00': '华为 P60 Art',
  'FIN-AL60': '华为 nova 12', 'FIN-AL60a': '华为 nova 12 Pro', 'FIN-AL60b': '华为 nova 12 Ultra',
  'BVL-AN00': '荣耀 Magic6', 'BVL-AN16': '荣耀 Magic6 Pro', 'BVL-AN20': '荣耀 Magic6 终极版',
  // Xiaomi / Redmi
  '23116PN5BC': '小米 14', '23113RKC6C': 'Redmi K70', '23117RK66C': 'Redmi K70 Pro',
  '2304FPN6DC': '小米 13 Ultra', '2211133C': '小米 13', '2210132C': '小米 13 Pro',
  // OPPO / OnePlus
  'PHY110': 'OPPO Find X7', 'PHZ110': 'OPPO Find X7 Ultra',
  'PHB110': 'OnePlus 11', 'PJD110': 'OnePlus 12',
  // Samsung
  'SM-S928B': 'Samsung Galaxy S24 Ultra', 'SM-S926B': 'Samsung Galaxy S24+', 'SM-S921B': 'Samsung Galaxy S24',
  'SM-S918B': 'Samsung Galaxy S23 Ultra', 'SM-S916B': 'Samsung Galaxy S23+',
  '25060RK16C': 'Redmi Note 14 Pro',
};

// 增强版 User-Agent 解析函数
function parseUserAgent(ua) {
  if (!ua || ua === 'Unknown') return { os: '未知系统', osVersion: '', browser: '未知浏览器', browserVersion: '', device: '未知设备', rawModel: '-' };
  
  let os = '未知系统';
  let osVersion = '';
  if (ua.includes('Windows')) {
    os = 'Windows';
    const m = ua.match(/Windows NT ([\d.]+)/);
    if (m) {
      const v = { '10.0': '10/11', '6.3': '8.1', '6.2': '8', '6.1': '7' };
      osVersion = v[m[1]] || m[1];
    }
  } else if (ua.includes('Mac OS')) {
    os = 'macOS';
    const m = ua.match(/Mac OS X ([\d_]+)/);
    if (m) osVersion = m[1].replace(/_/g, '.');
  } else if (ua.includes('Android')) {
    os = 'Android';
    const m = ua.match(/Android ([\d.]+)/);
    if (m) osVersion = m[1];
  } else if (ua.includes('iPhone')) {
    os = 'iOS';
    const m = ua.match(/iPhone OS ([\d_]+)/);
    if (m) osVersion = m[1].replace(/_/g, '.');
  } else if (ua.includes('iPad')) {
    os = 'iPadOS';
    const m = ua.match(/CPU OS ([\d_]+)/);
    if (m) osVersion = m[1].replace(/_/g, '.');
  } else if (ua.includes('Linux')) { os = 'Linux'; }

  let browser = '未知浏览器';
  let browserVersion = '';
  if (ua.includes('MicroMessenger')) {
    browser = '微信内嵌';
    const m = ua.match(/MicroMessenger\/([\d.]+)/);
    if (m) browserVersion = m[1];
  } else if (ua.includes('QQ/')) {
    browser = 'QQ内嵌';
    const m = ua.match(/QQ\/([\d.]+)/);
    if (m) browserVersion = m[1];
  } else if (ua.includes('Edg')) {
    browser = 'Edge';
    const m = ua.match(/Edg\/([\d.]+)/);
    if (m) browserVersion = m[1];
  } else if (ua.includes('Chrome')) {
    browser = 'Chrome';
    const m = ua.match(/Chrome\/([\d.]+)/);
    if (m) browserVersion = m[1];
  } else if (ua.includes('Safari') && !ua.includes('Chrome')) {
    browser = 'Safari';
    const m = ua.match(/Version\/([\d.]+)/);
    if (m) browserVersion = m[1];
  } else if (ua.includes('Firefox')) {
    browser = 'Firefox';
    const m = ua.match(/Firefox\/([\d.]+)/);
    if (m) browserVersion = m[1];
  }

  let device = '电脑设备 (隐私保护)';
  let rawModel = 'PC';

  if (os === 'Android') {
    const match = ua.match(/Android[^;]*;\s*(?:[a-zA-Z]{2,3}(?:-[a-zA-Z]{2,3})?\s*;\s*)?([^;)]+?)\s*(?:Build\/|\))/i);
    if (match && match[1] && !match[1].includes('AppleWebKit')) {
      rawModel = match[1].trim();
      device = DEVICE_MAP[rawModel] || `安卓手机 (${rawModel})`;
    } else {
      device = '安卓手机';
    }
  } else if (os === 'iOS' || os === 'iPadOS') {
    device = os === 'iOS' ? '苹果 iPhone' : '苹果 iPad';
    rawModel = 'Apple';
  } else if (ua.includes('Mobile')) {
    device = '手机';
  }

  return { os, osVersion, browser, browserVersion, device, rawModel };
}

function cleanDeviceToken(value) {
  if (!value) return null;
  const text = String(value).replace(/^"+|"+$/g, '').trim();
  if (!text || text === '-' || text.toLowerCase() === 'unknown') return null;
  return text;
}

function getVisitorDeviceInfo(visitor) {
  const uaInfo = parseUserAgent(visitor.userAgent);
  const serverDisplayName = cleanDeviceToken(visitor.deviceDisplayName) || cleanDeviceToken(visitor.deviceMarketingName);
  const rawModel = cleanDeviceToken(visitor.deviceModelCode) || cleanDeviceToken(visitor.uaModel) || cleanDeviceToken(visitor.deviceModel) || cleanDeviceToken(uaInfo.rawModel);
  const usableRawModel = rawModel && !['PC', 'Apple'].includes(rawModel) ? rawModel : null;
  const friendlyModel = serverDisplayName || (usableRawModel ? (DEVICE_MAP[usableRawModel] || usableRawModel) : null);

  return {
    ...uaInfo,
    device: friendlyModel
      ? friendlyModel
      : (visitor.deviceType === 'mobile' ? '手机设备 (隐私保护)' : uaInfo.device),
    rawModel: usableRawModel || uaInfo.rawModel,
    os: visitor.osName || uaInfo.os,
    osVersion: visitor.uaPlatformVersion || visitor.osVersion || uaInfo.osVersion,
    browser: visitor.browserName || uaInfo.browser,
    browserVersion: visitor.browserVersion || uaInfo.browserVersion,
    modelSource: visitor.deviceModelSource || (visitor.uaModel ? 'Client Hints' : (visitor.deviceModel ? 'User-Agent' : null)),
  };
}

// 辅助：格式化网络类型为中文
function isKnownPlace(value) {
  if (value === null || value === undefined) return false;
  const text = String(value).trim();
  return Boolean(text && text !== '-' && !/未知|Unknown|Local\/private|本地|内网/.test(text));
}

function cleanPlace(value) {
  if (!isKnownPlace(value)) return null;
  return String(value)
    .replace(/^\[[^\]]+\]\s*/, '')
    .replace(/\s*\((WiFi|移动数据|4G|5G|Cellular|cellular)\)\s*$/i, '')
    .trim();
}

function uniqueParts(parts) {
  const seen = new Set();
  return parts
    .map(cleanPlace)
    .filter(Boolean)
    .filter((part) => {
      const key = part.replace(/\s+/g, '');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function formatVisitLocation(visitor) {
  const region = cleanPlace(visitor.ipRegion);
  // 省级/国家级精度：只报到省，别把省会硬当成访客所在市
  if (visitor.ipAccuracy === 'province' && region) return region;
  if (visitor.ipAccuracy === 'none') return '未知城市';
  if (visitor.ipAccuracy === 'local') return '本机/内网';
  const cityText = cleanPlace(visitor.ipCity || visitor.city);
  const cityParts = cityText ? cityText.split(/[\s,，;；]+/).filter(Boolean) : [];
  const city = cityParts.find((part) => part !== region && !/中国|China/i.test(part));
  const parts = uniqueParts([region, city || cityText]);
  return parts.slice(0, 2).join(' ') || '未知城市';
}

function placeTokens(...values) {
  const text = values.map(cleanPlace).filter(Boolean).join(' ');
  return text.match(/[\u4e00-\u9fa5·]+(?:自治州|自治县|地区|盟|市|区|县|旗|街道|镇|乡|苏木)/g) || [];
}

function formatMeasureLocation(visitor) {
  const tokens = placeTokens(visitor.gpsCity, visitor.gpsFullAddress, visitor.city);
  const city = tokens.find((part) => /市$|自治州$|地区$|盟$/.test(part) && part !== visitor.gpsProvince);
  const district = cleanPlace(visitor.gpsDistrict) || tokens.find((part) => /区$|县$|自治县$|旗$/.test(part));
  const street = cleanPlace(visitor.gpsStreet) || tokens.find((part) => /街道$|镇$|乡$|苏木$/.test(part));
  const parts = uniqueParts([city, district, street]);

  if (parts.length) return parts.join(' ');
  return cleanPlace(visitor.gpsCity || visitor.gpsFullAddress || visitor.city) || '未知位置';
}

// IP 定位的精度。后端从 2026-08-19 起会写 ipAccuracy，老记录没有这个字段，
// 统一按「粗略」显示，不再让人误以为那个市名是准的。
function ipPrecisionLabel(visitor) {
  switch (visitor.ipAccuracy) {
    case 'city': return 'IP 市级';
    case 'province': return 'IP 省级';
    case 'country': return 'IP 国家级';
    case 'none': return '定位失败';
    case 'local': return '内网/本机';
    default: return 'IP 粗略';
  }
}

// 同一台设备只要授权过一次 GPS，之后的进站记录就能标出它上次的真实位置 ——
// 比任何 IP 库都准。移动网络的 IPv6 后缀每次拨号都会变，所以按前 4 段（/64）归并。
function deviceGeoKey(visitor) {
  const ip = String(visitor.ip || '').trim();
  if (!ip || ip === 'Unknown') return '';
  const prefix = ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;
  const model = visitor.deviceModel || visitor.deviceModelCode || '';
  return `${prefix}|${model}`;
}

function formatConnectionType(type) {
  if (!type) return null;
  const map = { '4g': '4G 蜂窝', '3g': '3G 蜂窝', '2g': '2G 蜂窝', 'slow-2g': '极慢2G', 'wifi': 'WiFi 无线', 'ethernet': '有线网络' };
  return map[type.toLowerCase()] || type;
}

// 详情弹窗中的一行信息
function DetailRow({ label, value, valueClass = 'text-gray-800', bgClass = '' }) {
  if (value === null || value === undefined || value === '' || value === '-') return null;
  return (
    <div className={`flex p-3 border-b border-gray-100 ${bgClass}`}>
      <span className="w-36 text-gray-500 shrink-0 text-sm">{label}</span>
      <span className={`font-bold text-sm break-all ${valueClass}`}>{value}</span>
    </div>
  );
}

function userFilterLabel(filter) {
  const labels = {
    all: '全部注册用户',
    verified: '已验证邮箱用户',
    vip: 'VIP 用户',
    blocked: '已拉黑用户',
  };
  return labels[filter] || labels.all;
}

function filterUsersByStatus(users, filter) {
  if (filter === 'verified') return users.filter((user) => user.emailVerified);
  if (filter === 'vip') return users.filter((user) => user.isVip);
  if (filter === 'blocked') return users.filter((user) => user.isBlocked);
  return users;
}

export default function Admin() {
  const [email, setEmail] = useState(() => sessionStorage.getItem('adminEmail') || '');
  const [pwd, setPwd] = useState('');
  const [adminToken, setAdminToken] = useState(() => sessionStorage.getItem('adminToken') || '');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [visitors, setVisitors] = useState([]);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('list');
  const [selectedVisitor, setSelectedVisitor] = useState(null);
  const [users, setUsers] = useState([]);
  const [userStats, setUserStats] = useState(null);
  const [userQuery, setUserQuery] = useState('');
  const [userFilter, setUserFilter] = useState('all');
  const [usersLoading, setUsersLoading] = useState(false);
  const [userNotice, setUserNotice] = useState('');
  const userListRef = useRef(null);

  const fetchVisitors = async (token) => {
    const res = await fetch('/api/visitors', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) {
      sessionStorage.removeItem('adminToken');
      setAdminToken('');
      setIsAuthenticated(false);
      throw new Error('登录已过期，请重新输入邮箱和密码');
    }
    const data = await res.json();
    setVisitors(data.reverse());
    setIsAuthenticated(true);
    setError('');
  };

  const fetchUsers = async (token = adminToken, query = userQuery, filter = userFilter) => {
    if (!token) return;
    setUsersLoading(true);
    try {
      const res = await fetch(`/api/admin/users?q=${encodeURIComponent(query.trim())}&filter=${encodeURIComponent(filter)}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) throw new Error('用户列表读取失败，请重新登录后台');
      const data = await res.json();
      const serverUsers = data.users || [];
      setUsers(data.filter ? serverUsers : filterUsersByStatus(serverUsers, filter));
      setUserStats(data.stats || null);
      setUserFilter(data.filter || filter);
      setUserNotice('');
    } catch (e) {
      setUserNotice(e.message);
    } finally {
      setUsersLoading(false);
    }
  };

  const updateUserStatus = async (userId, patch) => {
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '用户状态更新失败');
      setUsers((prev) => prev.map((user) => (user.id === userId ? data.user : user)));
      setUserNotice('用户状态已更新');
      fetchUsers(adminToken, userQuery, userFilter).catch(() => {});
    } catch (e) {
      setUserNotice(e.message);
    }
  };

  const renameUser = (user) => {
    const nextNickname = window.prompt('请输入新的用户昵称，最多 24 个字', user.nickname || '');
    if (nextNickname === null) return;
    const nickname = nextNickname.trim();
    if (!nickname) {
      setUserNotice('昵称不能为空');
      return;
    }
    updateUserStatus(user.id, { nickname });
  };

  const selectUserFilter = (filter) => {
    setActiveTab('users');
    setUserFilter(filter);
    fetchUsers(adminToken, userQuery, filter);
    window.requestAnimationFrame(() => {
      userListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleLogin = async () => {
    try {
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || !pwd) throw new Error('请输入管理员邮箱和密码');

      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, password: pwd }),
      });
      if (!res.ok) throw new Error('密码错误或无权限');
      const data = await res.json();
      sessionStorage.setItem('adminEmail', normalizedEmail);
      sessionStorage.setItem('adminToken', data.token);
      setEmail(normalizedEmail);
      setAdminToken(data.token);
      setPwd('');
      await fetchVisitors(data.token);
      await fetchUsers(data.token, '');
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    if (!adminToken) return;
    fetchVisitors(adminToken).catch(e => setError(e.message));
    fetchUsers(adminToken, '').catch(() => {});
  }, []);

  // 设备 → 它最近一次 GPS 实测记录
  const lastGpsByDevice = useMemo(() => {
    const map = new Map();
    [...visitors]
      .filter((v) => v.type === 'measure' && v.lat && v.lng)
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
      .forEach((v) => {
        const key = deviceGeoKey(v);
        if (key) map.set(key, v); // 后来的覆盖先前的，留最新一次
      });
    return map;
  }, [visitors]);

  const stats = useMemo(() => {
    if (!visitors.length) return null;
    const today = new Date().toDateString();
    let todayCount = 0;
    const townCount = {};
    const cityCount = {};

    visitors.forEach(v => {
      if (new Date(v.timestamp).toDateString() === today) todayCount++;
      if (v.targetTown && v.targetTown !== '-' && v.targetTown !== '未知') {
        townCount[v.targetTown] = (townCount[v.targetTown] || 0) + 1;
      }
      const displayCity = v.ipCity || v.city || '未知城市';
      const noise = ['未知', '网页访问', '未知IP归属地', '未知城市', '本机/内网', 'Local/private network', 'Unknown IP location'];
      if (displayCity && !noise.includes(displayCity)) {
        cityCount[displayCity] = (cityCount[displayCity] || 0) + 1;
      }
    });

    const topTown = Object.entries(townCount).sort((a, b) => b[1] - a[1])[0] || ['暂无', 0];
    const topCity = Object.entries(cityCount).sort((a, b) => b[1] - a[1])[0] || ['暂无', 0];

    return { todayCount, topTown: topTown[0], topCity: topCity[0] };
  }, [visitors]);

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#1b4332] to-[#081c15] flex items-center justify-center p-4">
        <div className="bg-white/10 backdrop-blur-md p-8 md:p-10 rounded-3xl shadow-2xl max-w-md w-full text-center border border-white/20">
          <div className="w-20 h-20 bg-jade/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <Icon name="lock" className="h-9 w-9 text-jade" />
          </div>
          <h2 className="text-3xl font-heading font-bold text-cream mb-2 tracking-widest">数据中心</h2>
          <p className="text-cream/60 text-sm mb-8">Data Control Center</p>
          
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="请输入管理员邮箱"
            className="w-full bg-black/20 border border-white/10 rounded-xl px-5 py-3.5 mb-3 text-cream placeholder-cream/30 focus:outline-none focus:border-gold/50 focus:ring-1 focus:ring-gold/50 transition-all text-center"
            onKeyDown={e => e.key === 'Enter' && handleLogin()}
          />
          <input 
            type="password" 
            value={pwd} 
            onChange={e => setPwd(e.target.value)}
            placeholder="请输入管理员密码"
            className="w-full bg-black/20 border border-white/10 rounded-xl px-5 py-3.5 mb-4 text-cream placeholder-cream/30 focus:outline-none focus:border-gold/50 focus:ring-1 focus:ring-gold/50 transition-all text-center tracking-widest"
            onKeyDown={e => e.key === 'Enter' && handleLogin()}
          />
          {error && <p className="text-red-400 text-sm mb-4 bg-red-900/20 py-2 rounded-lg">{error}</p>}
          <button 
            onClick={handleLogin}
            className="w-full bg-gradient-to-r from-gold to-[#a68520] text-[#081c15] font-bold text-lg py-3.5 rounded-xl hover:opacity-90 transition-all shadow-lg hover:shadow-gold/20 hover:-translate-y-0.5">
            验 证 进 入
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col h-screen font-sans">
      {/* 顶部导航 */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center shadow-sm z-10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-jade text-white rounded-lg flex items-center justify-center shadow-md"><Icon name="layers" className="h-5 w-5" /></div>
          <div>
            <h1 className="text-xl font-bold text-gray-800 leading-tight">家乡访客雷达</h1>
            <p className="text-[11px] text-gray-500 uppercase tracking-wider">Visitor Analytics Dashboard</p>
          </div>
        </div>
        
        <div className="hidden md:flex bg-gray-100 p-1 rounded-lg">
          <button 
            onClick={() => setActiveTab('list')}
            className={`flex items-center justify-center gap-1.5 px-6 py-2 rounded-md text-sm font-bold transition-all ${activeTab === 'list' ? 'bg-white text-jade shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            <Icon name="list" className="h-4 w-4" /> 数据列表
          </button>
          <button 
            onClick={() => setActiveTab('map')}
            className={`flex items-center justify-center gap-1.5 px-6 py-2 rounded-md text-sm font-bold transition-all ${activeTab === 'map' ? 'bg-white text-jade shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            <Icon name="map" className="h-4 w-4" /> 精准地图
          </button>
          <button
            onClick={() => {
              setActiveTab('users');
              fetchUsers(adminToken, userQuery);
            }}
            className={`px-6 py-2 rounded-md text-sm font-bold transition-all ${activeTab === 'users' ? 'bg-white text-jade shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            用户管理
          </button>
        </div>

        <button onClick={() => navigate('/')} className="text-sm font-medium px-4 py-2 bg-gray-100 text-gray-600 hover:bg-gray-200 rounded-lg transition-colors">
          退出返回前台
        </button>
      </div>
      
      {/* 移动端选项卡 */}
      <div className="md:hidden bg-white border-b border-gray-200 flex p-2 shrink-0">
        <button 
          onClick={() => setActiveTab('list')}
          className={`flex flex-1 items-center justify-center gap-1.5 py-2 rounded-md text-sm font-bold transition-all ${activeTab === 'list' ? 'bg-jade/10 text-jade' : 'text-gray-500'}`}>
          <Icon name="list" className="h-4 w-4" /> 数据列表
        </button>
        <button 
          onClick={() => setActiveTab('map')}
          className={`flex flex-1 items-center justify-center gap-1.5 py-2 rounded-md text-sm font-bold transition-all ${activeTab === 'map' ? 'bg-jade/10 text-jade' : 'text-gray-500'}`}>
          <Icon name="map" className="h-4 w-4" /> 精准地图
        </button>
        <button
          onClick={() => {
            setActiveTab('users');
            fetchUsers(adminToken, userQuery);
          }}
          className={`flex-1 py-2 rounded-md text-sm font-bold transition-all ${activeTab === 'users' ? 'bg-jade/10 text-jade' : 'text-gray-500'}`}>
          用户管理
        </button>
      </div>

      <div className="flex-1 p-4 md:p-6 overflow-hidden flex flex-col">
        
        {/* ==== 列表视图 ==== */}
        {activeTab === 'list' && (
          <div className="flex-1 flex flex-col max-w-5xl mx-auto w-full gap-6 min-h-0">
            {/* 数据概览卡片 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 shrink-0">
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex flex-col justify-center">
                <span className="text-gray-400 text-xs font-medium mb-1">总计访客 (次)</span>
                <span className="text-3xl font-bold text-gray-800">{visitors.length}</span>
              </div>
              <div className="bg-gradient-to-br from-jade to-jade-dark rounded-2xl p-5 shadow-sm text-white flex flex-col justify-center">
                <span className="text-white/70 text-xs font-medium mb-1">今日新增 (次)</span>
                <span className="text-3xl font-bold">{stats?.todayCount || 0}</span>
              </div>
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex flex-col justify-center">
                <span className="text-gray-400 text-xs font-medium mb-1">最受关注乡镇</span>
                <span className="text-lg font-bold text-gray-800">{stats?.topTown || '-'}</span>
              </div>
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex flex-col justify-center">
                <span className="text-gray-400 text-xs font-medium mb-1">最热客源城市</span>
                <span className="text-lg font-bold text-gray-800">{stats?.topCity || '-'}</span>
              </div>
            </div>

            {/* 详细列表 */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col flex-1 min-h-0">
              <div className="px-5 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50 rounded-t-2xl">
                <h3 className="font-bold text-gray-800">全量访客日志</h3>
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                </span>
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                {visitors.length === 0 && <div className="p-8 text-center text-gray-400 text-sm">还没有访客留下足迹</div>}
                

                {/* 列表内容 */}
                <div className="space-y-3">
                  {visitors.map(v => {
                    const uaInfo = getVisitorDeviceInfo(v);
                    const isMeasure = v.type === 'measure';
                    const displayCity = isMeasure ? formatMeasureLocation(v) : formatVisitLocation(v);
                    const lastGps = isMeasure ? null : lastGpsByDevice.get(deviceGeoKey(v));

                    return (
                      <div key={v.id} className={`bg-white border rounded-xl shadow-sm transition-all overflow-hidden ${isMeasure ? 'border-orange-200 hover:border-orange-400' : 'border-gray-100 hover:border-jade/40'}`}>
                        {/* Row 1: 动作类型 + 城市 + 时间 */}
                        <div className={`flex items-center gap-3 px-4 py-3 ${isMeasure ? 'bg-orange-50' : 'bg-blue-50/50'}`}>
                          <span className={`flex shrink-0 items-center gap-1 text-xs px-2.5 py-1 rounded-md font-bold ${isMeasure ? 'bg-orange-200 text-orange-800' : 'bg-blue-200 text-blue-800'}`}>
                            <Icon name="current-location" className="h-3.5 w-3.5" />
                            {isMeasure ? '测距' : '进站'}
                          </span>
                          <span className={`font-bold text-base leading-tight flex-1 ${isMeasure ? 'text-orange-800' : 'text-gray-800'}`}>
                            {displayCity}
                            {!isMeasure && v.ipAccuracy !== 'local' && (
                              <span className="ml-2 align-middle text-[10px] font-medium text-gray-400 bg-gray-100 rounded px-1.5 py-0.5">
                                {ipPrecisionLabel(v)}
                              </span>
                            )}
                            {lastGps && (
                              <span className="ml-2 align-middle text-[11px] font-medium text-emerald-700 bg-emerald-50 rounded px-1.5 py-0.5">
                                该设备曾实测：{formatMeasureLocation(lastGps)}
                              </span>
                            )}
                          </span>
                          <span className="text-xs text-gray-400 shrink-0 font-mono">
                            {new Date(v.timestamp).toLocaleString([], {month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'})}
                          </span>
                          <button
                            onClick={() => setSelectedVisitor(v)}
                            className="shrink-0 text-xs bg-white border border-jade/30 text-jade hover:bg-jade hover:text-white px-3 py-1 rounded-lg transition-colors font-bold">
                            完整档案
                          </button>
                        </div>

                        {/* Row 2: 设备 + 系统 + 浏览器 + 屏幕 */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 border-t border-gray-50 text-xs">
                          <span className="font-bold text-gray-800">{uaInfo.device}</span>
                          <span className="text-gray-300">·</span>
                          <span className="text-gray-600">{uaInfo.os}{uaInfo.osVersion ? ` ${uaInfo.osVersion}` : ''}</span>
                          <span className="text-gray-300">·</span>
                          <span className="text-gray-600">{uaInfo.browser}{uaInfo.browserVersion ? ` ${uaInfo.browserVersion.split('.')[0]}` : ''}</span>
                          {v.screenWidth && v.screenHeight && (
                            <>
                              <span className="text-gray-300">·</span>
                              <span className="flex items-center gap-1 text-gray-500"><Icon name="desktop-platform" className="h-3.5 w-3.5" />{v.screenWidth}×{v.screenHeight}</span>
                            </>
                          )}
                          {v.deviceMemory && (
                            <>
                              <span className="text-gray-300">·</span>
                              <span className="text-gray-500">内存 {v.deviceMemory}GB</span>
                            </>
                          )}
                          {v.connectionType && (
                            <>
                              <span className="text-gray-300">·</span>
                              <span className="text-blue-500">{formatConnectionType(v.connectionType)}</span>
                            </>
                          )}
                          {v.hardwareConcurrency && (
                            <>
                              <span className="text-gray-300">·</span>
                              <span className="text-gray-500">{v.hardwareConcurrency}核</span>
                            </>
                          )}
                          {v.touchPoints !== null && v.touchPoints !== undefined && (
                            <>
                              <span className="text-gray-300">·</span>
                              <span className="text-gray-500">{v.touchPoints === 0 ? '非触屏' : `${v.touchPoints}点触控`}</span>
                            </>
                          )}
                        </div>

                        {/* Row 3: IP + 运营商 + 来源 / GPS坐标(测距) */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 border-t border-gray-50 bg-gray-50/30 text-xs">
                          <span className="font-mono text-gray-400">{v.ip}</span>
                          {v.ipIsp && v.ipIsp !== '未知' && v.ipIsp !== '未知运营商' && (
                            <>
                              <span className="text-gray-300">·</span>
                              <span className="text-purple-600 font-medium">{v.ipIsp}</span>
                            </>
                          )}
                          {v.language && (
                            <>
                              <span className="text-gray-300">·</span>
                              <span className="flex items-center gap-1 text-gray-400"><Icon name="language-globe" className="h-3.5 w-3.5" />{v.language}</span>
                            </>
                          )}
                          {v.referer && !v.referer.includes('直接访问') && !v.referer.includes('Direct visit') && (
                            <>
                              <span className="text-gray-300">·</span>
                              <span className="flex items-center gap-1 text-blue-500 truncate max-w-[160px]" title={v.referer}>
                                <Icon name="external-link" className="h-3.5 w-3.5" />
                                {(() => { try { return new URL(v.referer).hostname; } catch { return v.referer; } })()}
                              </span>
                            </>
                          )}
                          {isMeasure && v.lat && v.lng && (
                            <>
                              <span className="text-gray-300">·</span>
                              <span className="flex items-center gap-1 font-mono text-orange-600 font-bold">
                                <Icon name="location-pin" className="h-3.5 w-3.5" />
                                {parseFloat(v.lat).toFixed(5)}, {parseFloat(v.lng).toFixed(5)}
                              </span>
                              <span className="text-gray-300">·</span>
                              <span className="text-jade font-bold">{v.targetTown}</span>
                              <span className="text-gray-600"> {v.distance}km</span>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==== 地图视图 ==== */}
        {activeTab === 'users' && (
          <div className="flex-1 flex flex-col max-w-6xl mx-auto w-full gap-5 min-h-0">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 shrink-0">
              <button type="button" onClick={() => selectUserFilter('all')} className={`group cursor-pointer bg-white rounded-2xl p-5 shadow-sm border text-left transition-all hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-jade/15 ${userFilter === 'all' ? 'border-jade ring-2 ring-jade/15' : 'border-gray-100'}`}>
                <span className="text-gray-400 text-xs font-medium mb-1 block">注册用户</span>
                <span className="text-3xl font-bold text-gray-800">{userStats?.total || 0}</span>
                <span className="mt-3 block text-xs font-bold text-jade group-hover:underline">点击查看具体用户</span>
              </button>
              <button type="button" onClick={() => selectUserFilter('verified')} className={`group cursor-pointer bg-white rounded-2xl p-5 shadow-sm border text-left transition-all hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-jade/15 ${userFilter === 'verified' ? 'border-jade ring-2 ring-jade/15' : 'border-gray-100'}`}>
                <span className="text-gray-400 text-xs font-medium mb-1 block">已验证邮箱</span>
                <span className="text-3xl font-bold text-jade">{userStats?.emailVerified || 0}</span>
                <span className="mt-3 block text-xs font-bold text-jade group-hover:underline">点击查看具体用户</span>
              </button>
              <button type="button" onClick={() => selectUserFilter('vip')} className={`group cursor-pointer bg-white rounded-2xl p-5 shadow-sm border text-left transition-all hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-amber-100 ${userFilter === 'vip' ? 'border-amber-500 ring-2 ring-amber-200' : 'border-gray-100'}`}>
                <span className="text-gray-400 text-xs font-medium mb-1 block">VIP 用户</span>
                <span className="text-3xl font-bold text-amber-600">{userStats?.vip || 0}</span>
                <span className="mt-3 block text-xs font-bold text-amber-600 group-hover:underline">点击查看具体用户</span>
              </button>
              <button type="button" onClick={() => selectUserFilter('blocked')} className={`group cursor-pointer bg-white rounded-2xl p-5 shadow-sm border text-left transition-all hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-red-100 ${userFilter === 'blocked' ? 'border-red-500 ring-2 ring-red-100' : 'border-gray-100'}`}>
                <span className="text-gray-400 text-xs font-medium mb-1 block">已拉黑</span>
                <span className="text-3xl font-bold text-red-600">{userStats?.blocked || 0}</span>
                <span className="mt-3 block text-xs font-bold text-red-600 group-hover:underline">点击查看具体用户</span>
              </button>
            </div>

            <div ref={userListRef} className="bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col flex-1 min-h-0 scroll-mt-24">
              <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/50 rounded-t-2xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-gray-800">正在查看：{userFilterLabel(userFilter)}</h3>
                    <p className="text-xs text-gray-400 mt-1">共显示 {users.length} 个具体用户，可以查看枞川号、邮箱、注册方式，并管理拉黑和 VIP 状态。</p>
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={userQuery}
                      onChange={(e) => setUserQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && fetchUsers(adminToken, userQuery)}
                      placeholder="搜索邮箱、枞川号、昵称"
                      className="w-64 max-w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm outline-none focus:border-jade"
                    />
                    <button
                      onClick={() => fetchUsers(adminToken, userQuery)}
                      className="px-4 py-2.5 rounded-xl bg-jade text-white text-sm font-bold hover:bg-jade-dark transition-colors disabled:opacity-60"
                      disabled={usersLoading}
                    >
                      {usersLoading ? '搜索中' : '搜索'}
                    </button>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-gray-400">当前筛选：</span>
                  <span className="rounded-full bg-jade/10 px-3 py-1 font-bold text-jade">
                    {userFilterLabel(userFilter)}
                  </span>
                  {userFilter !== 'all' && (
                    <button onClick={() => selectUserFilter('all')} className="rounded-full bg-gray-100 px-3 py-1 font-bold text-gray-500 hover:bg-gray-200">
                      清除筛选
                    </button>
                  )}
                </div>
                {userNotice && (
                  <div className="mt-3 rounded-xl bg-jade/5 border border-jade/10 px-4 py-2 text-sm font-semibold text-jade">
                    {userNotice}
                  </div>
                )}
              </div>

              <div className="hidden md:grid grid-cols-12 gap-4 px-5 py-3 text-xs font-bold text-gray-400 border-b border-gray-100">
                <div className="col-span-3">用户</div>
                <div className="col-span-3">绑定邮箱</div>
                <div className="col-span-2">状态</div>
                <div className="col-span-2">注册信息</div>
                <div className="col-span-2 text-right">操作</div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {users.length === 0 && (
                  <div className="p-8 text-center text-gray-400 text-sm">没有找到用户</div>
                )}
                {users.map((user) => (
                  <div key={user.id} className={`rounded-xl border p-4 shadow-sm transition-all md:grid md:grid-cols-12 md:gap-4 md:items-center ${user.isBlocked ? 'bg-red-50/70 border-red-100' : 'bg-white border-gray-100 hover:border-jade/30'}`}>
                    <div className="md:col-span-3 min-w-0">
                      <div className="flex items-center gap-2">
                        {user.avatarUrl ? (
                          <img src={user.avatarUrl} alt="avatar" className="w-6 h-6 rounded-full object-cover shrink-0 border border-gray-200" />
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-jade/10 text-jade flex items-center justify-center shrink-0 text-xs font-bold border border-jade/20">
                            {(user.nickname || user.email || '?').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <span className="font-black text-gray-900 truncate">{user.nickname || '未设置昵称'}</span>
                        {user.isVip && <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-700">VIP</span>}
                        {user.isBlocked && <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-black text-red-700">已拉黑</span>}
                      </div>
                      <div className="mt-1 font-mono text-sm font-bold text-jade">枞川号 {user.zongchuanId}</div>
                    </div>

                    <div className="md:col-span-3 mt-3 md:mt-0 min-w-0">
                      <div className="font-mono text-sm text-gray-800 break-all">{user.email}</div>
                      <div className="mt-1 text-xs text-gray-400">{user.emailVerified ? '邮箱已验证' : '邮箱未验证'}</div>
                    </div>

                    <div className="md:col-span-2 mt-3 md:mt-0 flex flex-wrap gap-2">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${user.isBlocked ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                        {user.isBlocked ? '禁止登录/聊天' : '正常'}
                      </span>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${user.isVip ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-500'}`}>
                        {user.isVip ? 'VIP' : '普通用户'}
                      </span>
                    </div>

                    <div className="md:col-span-2 mt-3 md:mt-0 text-xs text-gray-500">
                      <div>方式：{user.provider || 'email'}</div>
                      <div>注册：{user.createdAt ? new Date(user.createdAt).toLocaleString() : '-'}</div>
                      {user.lastLoginAt && <div>最近：{new Date(user.lastLoginAt).toLocaleString()}</div>}
                    </div>

                    <div className="md:col-span-2 mt-4 md:mt-0 flex flex-col md:items-end gap-2">
                      <button
                        onClick={() => renameUser(user)}
                        className="w-full md:w-28 rounded-lg bg-jade/10 px-3 py-2 text-xs font-bold text-jade transition-colors hover:bg-jade/20"
                      >
                        改昵称
                      </button>
                      <button
                        onClick={() => updateUserStatus(user.id, { isVip: !user.isVip })}
                        className={`w-full md:w-28 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${user.isVip ? 'bg-gray-100 text-gray-600 hover:bg-gray-200' : 'bg-amber-100 text-amber-700 hover:bg-amber-200'}`}
                      >
                        {user.isVip ? '取消VIP' : '升级VIP'}
                      </button>
                      <button
                        onClick={() => {
                          if (!user.isBlocked && !window.confirm(`确定拉黑 ${user.nickname || user.email} 吗？`)) return;
                          updateUserStatus(user.id, { isBlocked: !user.isBlocked });
                        }}
                        className={`w-full md:w-28 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${user.isBlocked ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-red-100 text-red-700 hover:bg-red-200'}`}
                      >
                        {user.isBlocked ? '解除拉黑' : '拉黑'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'map' && (
          <div className="flex-1 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden relative">
            <div className="absolute top-4 left-4 z-[400] bg-white/90 backdrop-blur-sm px-4 py-3 rounded-xl shadow-lg border border-gray-100 pointer-events-none">
              <h3 className="font-bold text-gray-800">测距访客精确打点</h3>
              <p className="text-xs text-gray-500 mt-1">（仅展示已授权GPS并执行过测距的用户）</p>
            </div>
            <MapContainer center={[30.87, 117.40]} zoom={6} style={{ height: '100%', width: '100%' }} zoomControl={true}>
              <TileLayer 
                url="https://wprd01.is.autonavi.com/appmaptile?lang=zh_cn&size=1&style=7&x={x}&y={y}&z={z}"
                attribution="高德地图"
              />
              {visitors.filter(v => v.type === 'measure' && v.lat && v.lng).map(v => {
                const displayCity = v.ipCity || v.city || '未知城市';
                return (
                  <Marker key={v.id} position={[v.lat, v.lng]} icon={visitorIcon}>
                    <Tooltip direction="top" className="font-sans font-bold shadow-lg" opacity={1}>
                      <div className="text-center p-1">
                        <div className="text-gray-800 text-sm mb-1">{displayCity}</div>
                        <div className="text-xs text-gray-500 bg-gray-50 px-2 py-1 rounded">测距目标: <span className="text-jade">{v.targetTown}</span></div>
                        <div className="text-[10px] text-gray-400 mt-1 font-mono">{parseFloat(v.lat).toFixed(4)}, {parseFloat(v.lng).toFixed(4)}</div>
                      </div>
                    </Tooltip>
                  </Marker>
                );
              })}
            </MapContainer>
          </div>
        )}

      </div>

      {/* ====== 详情弹窗 (完整信息展示) ====== */}
      {selectedVisitor && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col border border-gray-100">
            {/* Header */}
            <div className="px-6 py-5 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                <Icon name="list" className="h-5 w-5" /> 访客详细档案
              </h2>
              <button 
                onClick={() => setSelectedVisitor(null)}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-200 hover:bg-gray-300 text-gray-600 transition-colors">
                ×
              </button>
            </div>
            
            {/* Body */}
            <div className="p-6 space-y-4 overflow-y-auto max-h-[70vh]">
              {/* 核心身份 */}
              <div className="flex gap-4 items-center bg-gray-50 p-4 rounded-2xl border border-gray-100">
                <div className="w-14 h-14 bg-white rounded-full flex items-center justify-center text-jade shadow-sm">
                  <Icon name={selectedVisitor.type === 'measure' ? 'current-location' : 'home'} className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-gray-500 text-xs mb-1">主要动作</div>
                  <div className="font-bold text-lg text-gray-800">
                    {selectedVisitor.type === 'measure' ? '执行精确测距' : '浏览网站页面'}
                  </div>
                </div>
                <div className="ml-auto text-right">
                  <div className="text-gray-500 text-xs mb-1">发生时间</div>
                  <div className="font-bold text-sm text-gray-800">
                    {new Date(selectedVisitor.timestamp).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* === 网络与位置 === */}
              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-bold text-gray-400 mb-2 uppercase tracking-wider"><Icon name="language-globe" className="h-3.5 w-3.5" />网络与位置 (Network & Location)</h3>
                <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden text-sm">
                  <DetailRow label="服务器识别IP" value={selectedVisitor.ip} valueClass="font-mono font-bold text-gray-800" />
                  <DetailRow label="IP 归属地" value={selectedVisitor.ipCity || '无记录'} bgClass="bg-gray-50/50" />
                  <DetailRow label="定位精度" value={ipPrecisionLabel(selectedVisitor)} valueClass="text-gray-600" />
                  <DetailRow label="定位来源" value={selectedVisitor.ipSource} bgClass="bg-gray-50/50" valueClass="text-gray-600" />
                  <DetailRow label="定位源原始城市" value={selectedVisitor.ipCityRaw} valueClass="text-gray-500" />
                  <DetailRow label="国家" value={selectedVisitor.ipCountry} />
                  <DetailRow label="省份/地区" value={selectedVisitor.ipRegion} bgClass="bg-gray-50/50" />
                  <DetailRow label="运营商 (ISP)" value={selectedVisitor.ipIsp} valueClass="text-purple-700 font-bold" />
                  <DetailRow label="组织 (Org)" value={selectedVisitor.ipOrg} bgClass="bg-gray-50/50" />
                  <DetailRow label="AS 自治系统" value={selectedVisitor.ipAs} />
                  <DetailRow label="时区" value={selectedVisitor.ipTimezone} bgClass="bg-gray-50/50" />
                  <DetailRow label="邮编" value={selectedVisitor.ipZip} />
                  {selectedVisitor.ipLat && selectedVisitor.ipLng && (
                    <DetailRow label="IP 推测坐标" value={`${selectedVisitor.ipLat}, ${selectedVisitor.ipLng}`} valueClass="font-mono text-blue-600" bgClass="bg-blue-50/30" />
                  )}
                  {selectedVisitor.cfCountry && (
                    <DetailRow label="Cloudflare 国家" value={selectedVisitor.cfCountry} bgClass="bg-orange-50/30" valueClass="text-orange-600 font-bold" />
                  )}
                </div>
              </div>

              {/* === 来源信息 === */}
              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-bold text-gray-400 mb-2 uppercase tracking-wider"><Icon name="external-link" className="h-3.5 w-3.5" />来源信息 (Referrer)</h3>
                <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden text-sm">
                  <DetailRow label="来源页面" value={selectedVisitor.referer} valueClass="text-blue-600 break-all" />
                  <DetailRow label="浏览器语言" value={selectedVisitor.acceptLanguage ? selectedVisitor.acceptLanguage.split(',').slice(0, 3).join(', ') : null} bgClass="bg-gray-50/50" />
                </div>
              </div>

              {/* === GPS 测距 === */}
              {selectedVisitor.type === 'measure' && (
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-bold text-gray-400 mb-2 uppercase tracking-wider"><Icon name="location-pin" className="h-3.5 w-3.5" />GPS 测距详情 (Measurement)</h3>
                  <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden text-sm">
                    <DetailRow label="目标乡镇" value={selectedVisitor.targetTown} valueClass="text-jade font-bold" />
                    <DetailRow label="直线距离" value={`${selectedVisitor.distance} 公里`} valueClass="text-jade font-bold" bgClass="bg-jade/5" />
                    <DetailRow label="GPS 精确经纬度" value={`${selectedVisitor.lat}, ${selectedVisitor.lng}`} valueClass="font-mono text-orange-700" />
                    <DetailRow label="GPS 反查城市" value={selectedVisitor.gpsCity} valueClass="font-bold text-orange-600" bgClass="bg-orange-50/30" />
                    <DetailRow label="GPS 详细地址" value={selectedVisitor.gpsFullAddress} valueClass="text-orange-600 text-xs" bgClass="bg-orange-50/50" />
                  </div>
                </div>
              )}

              {/* === 设备指纹 === */}
              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-bold text-gray-400 mb-2 uppercase tracking-wider"><Icon name="desktop-platform" className="h-3.5 w-3.5" />设备指纹 (Device Fingerprint)</h3>
                <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden text-sm">
                  {(() => {
                    const uaInfo = getVisitorDeviceInfo(selectedVisitor);
                    return (
                      <>
                        <DetailRow label="设备型号" value={uaInfo.device} />
                        {uaInfo.rawModel && uaInfo.rawModel !== 'PC' && uaInfo.rawModel !== 'Apple' && (
                          <DetailRow label="工厂设备代号" value={uaInfo.rawModel} valueClass="font-mono text-gray-600" bgClass="bg-gray-50/50" />
                        )}
                        <DetailRow label="操作系统" value={`${uaInfo.os}${uaInfo.osVersion ? ' ' + uaInfo.osVersion : ''}`} />
                        <DetailRow label="浏览器" value={`${uaInfo.browser}${uaInfo.browserVersion ? ' v' + uaInfo.browserVersion : ''}`} bgClass="bg-gray-50/50" />
                      </>
                    )
                  })()}
                  <DetailRow label="屏幕分辨率" value={selectedVisitor.screenWidth && selectedVisitor.screenHeight ? `${selectedVisitor.screenWidth} × ${selectedVisitor.screenHeight}` : null} />
                  <DetailRow label="色彩深度" value={selectedVisitor.screenColorDepth ? `${selectedVisitor.screenColorDepth} bit` : null} bgClass="bg-gray-50/50" />
                  <DetailRow label="浏览器语言" value={selectedVisitor.language} />
                  <DetailRow label="系统平台" value={selectedVisitor.platform} bgClass="bg-gray-50/50" />
                  <DetailRow label="网络类型" value={formatConnectionType(selectedVisitor.connectionType)} valueClass="text-blue-700 font-bold" />
                  <DetailRow label="设备内存" value={selectedVisitor.deviceMemory ? `${selectedVisitor.deviceMemory} GB` : null} bgClass="bg-gray-50/50" />
                  <DetailRow label="CPU 线程数" value={selectedVisitor.hardwareConcurrency} />
                  <DetailRow label="触控点数" value={selectedVisitor.touchPoints !== null && selectedVisitor.touchPoints !== undefined ? `${selectedVisitor.touchPoints} 点${selectedVisitor.touchPoints === 0 ? ' (非触屏)' : ' (触屏设备)'}` : null} bgClass="bg-gray-50/50" />
                  <DetailRow label="Cookie 状态" value={selectedVisitor.cookieEnabled !== null && selectedVisitor.cookieEnabled !== undefined ? (selectedVisitor.cookieEnabled ? '已启用' : '已禁用') : null} />
                  <DetailRow label="Do Not Track" value={selectedVisitor.doNotTrack ? (selectedVisitor.doNotTrack === '1' ? '已开启' : '关闭') : null} bgClass="bg-gray-50/50" />
                  <div className="flex p-3 flex-col bg-gray-50/50">
                    <span className="text-gray-500 mb-1 text-sm">原始 User-Agent 字符串</span>
                    <span className="font-mono text-[10px] text-gray-400 break-all">{selectedVisitor.userAgent}</span>
                  </div>
                </div>
              </div>
              
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-end">
              <button 
                onClick={() => setSelectedVisitor(null)}
                className="px-6 py-2 bg-gray-800 text-white font-bold rounded-xl hover:bg-gray-700 transition-colors shadow-md">
                关闭档案
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
