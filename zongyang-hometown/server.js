import express from 'express';
import fs from 'fs';
import path from 'path';
import cors from 'cors';
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'crypto';
import { fileURLToPath } from 'url';
import { UAParser } from 'ua-parser-js';
import DeviceDetector from 'device-detector-js';
import nodemailer from 'nodemailer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;
// 管理员登录需要通过环境变量配置。
const ADMIN_EMAIL = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const ADMIN_PASSWORD = String(process.env.ADMIN_PASSWORD || '');
const ADMIN_ENABLED = Boolean(ADMIN_EMAIL && ADMIN_PASSWORD.length >= 12);
const ADMIN_SESSION_TTL_MS = Number(process.env.ADMIN_SESSION_TTL_MS || 12 * 60 * 60 * 1000);
// 拾趣的审核不走管理员后台，而是认这个枞川号：本人用普通账号登录后，
// 直接在拾趣页面里审。换人只要改这个环境变量，不用动代码。
const SHIQU_MODERATOR_ZONGCHUAN_ID = String(process.env.SHIQU_MODERATOR_ZONGCHUAN_ID || '12345');
const USER_SESSION_TTL_MS = Number(process.env.USER_SESSION_TTL_MS || 10 * 365 * 24 * 60 * 60 * 1000);
const USER_AUTH_COOKIE = 'zcToken';
// server-data/ is inside the project directory so it survives zip-based redeployment
// (the zip only contains dist/, server.js, package.json, package-lock.json and data/)
const DEFAULT_DATA_DIR = path.join(__dirname, 'server-data');
// Old external data directory — kept for one-time migration only
const LEGACY_EXTERNAL_DATA_DIR = path.join(path.dirname(__dirname), `${path.basename(__dirname)}-data`);
const DATA_DIR = process.env.ZONGYANG_DATA_DIR || DEFAULT_DATA_DIR;
const LEGACY_DB_FILE = path.join(__dirname, 'visitors.json');
const LEGACY_SOCIAL_DB_FILE = path.join(__dirname, 'social.json');
const LEGACY_RUNTIME_DB_FILE = path.join(__dirname, 'runtime-data', 'visitors.json');
const LEGACY_RUNTIME_SOCIAL_DB_FILE = path.join(__dirname, 'runtime-data', 'social.json');
const DB_FILE = process.env.VISITORS_DB_FILE || path.join(DATA_DIR, 'visitors.json');
const SOCIAL_DB_FILE = process.env.SOCIAL_DB_FILE || path.join(DATA_DIR, 'social.json');
const AVATAR_DIR = process.env.AVATAR_DIR || path.join(DATA_DIR, 'avatars');
const ATTACHMENT_DIR = process.env.ATTACHMENT_DIR || path.join(DATA_DIR, 'attachments');
const BACKUP_DIR = process.env.BACKUP_DIR || path.join(DATA_DIR, 'backups');
const LEGACY_RUNTIME_AVATAR_DIR = path.join(__dirname, 'runtime-data', 'avatars');
const DIST_DIR = path.join(__dirname, 'dist');
const DEVICE_MAP_FILE = process.env.DEVICE_MAP_FILE || path.join(__dirname, 'data', 'android-device-map.json');
// 昵称前缀用的乡镇名单。放在 data/ 而不是 src/，是因为部署包只含 dist/、server.js、
// package.json、data/ —— 这样前端和这里读的是同一份文件，不需要像下面 CHAT_FONT_KEYS
// 那样两边手工同步。
const TOWN_PREFIX_FILE = process.env.TOWN_PREFIX_FILE || path.join(__dirname, 'data', 'townPrefixes.json');
// 由 scripts/generate-seo.js 从 src/routes.js 生成，用来区分「真页面」和「不存在的地址」
const SITE_ROUTES_FILE = process.env.SITE_ROUTES_FILE || path.join(__dirname, 'data', 'site-routes.json');

const DIRECT_VISIT = 'Direct visit';
const UNKNOWN = 'Unknown';
const IP_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const REVERSE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const VISIT_MERGE_WINDOW_MS = 15 * 1000;
const EMAIL_CODE_TTL_MS = Number(process.env.EMAIL_CODE_TTL_MS || 10 * 60 * 1000);
const EMAIL_CODE_COOLDOWN_MS = Number(process.env.EMAIL_CODE_COOLDOWN_MS || 60 * 1000);
const CHAT_ATTACHMENT_LIMIT_BYTES = Number(process.env.CHAT_ATTACHMENT_LIMIT_BYTES || 20 * 1024 * 1024);
// 一个验证码最多允许猜错几次。原来 failCount 只加不看，等于没有上限 ——
// 验证码只有 6 位数字，一旦限流被绕过就能直接爆破出来。
const EMAIL_CODE_MAX_FAILURES = Number(process.env.EMAIL_CODE_MAX_FAILURES || 5);
// 见 getIpFullInfo：开启后只走 HTTPS 的归属地服务，代价是地名变英文
const HTTPS_ONLY_IP_LOOKUP = String(process.env.IP_LOOKUP_HTTPS_ONLY || '').toLowerCase() === 'true';

app.set('trust proxy', true);
app.disable('x-powered-by');

// 以前是 app.use(cors()) —— Access-Control-Allow-Origin: *，任何站点都能调本站接口。
// 站内请求本来就是同源的（桌面版的本地服务会把 Origin 摘掉再转发），
// 所以只留必要的几个来源，其余一律不给跨域头。
const ALLOWED_ORIGINS = new Set(
  String(process.env.ALLOWED_ORIGINS || 'https://wenwu.online,https://www.wenwu.online')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
);
app.use(cors({
  origin(origin, callback) {
    // 同源请求不带 Origin；带了就必须在白名单里
    if (!origin || ALLOWED_ORIGINS.has(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
}));

/**
 * 安全响应头。线上静态页由 nginx 直接发，所以 deploy/nginx-wenwu.conf 里有一份等价配置 ——
 * 两处都要改。这里这份覆盖 /api 以及桌面版走的本地服务。
 */
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'SAMEORIGIN');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.set('Cross-Origin-Opener-Policy', 'same-origin');
  if (isSecureRequest(req)) {
    res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});
app.use((req, res, next) => {
  const hints = [
    'Sec-CH-UA',
    'Sec-CH-UA-Mobile',
    'Sec-CH-UA-Platform',
    'Sec-CH-UA-Platform-Version',
    'Sec-CH-UA-Model',
    'Sec-CH-UA-Arch',
    'Sec-CH-UA-Bitness',
    'Sec-CH-UA-Full-Version-List',
  ];
  res.set('Accept-CH', hints.join(', '));
  res.set('Critical-CH', 'Sec-CH-UA-Model, Sec-CH-UA-Platform-Version');
  res.set('Permissions-Policy', 'ch-ua-model=*, ch-ua-platform-version=*, ch-ua-full-version-list=*');
  next();
});
/**
 * 请求体上限分两档。以前是全局 35mb —— /api/track 这种只收几百字节的埋点接口
 * 也顶着 35mb 敞着，配上 120 次/分的限流，单个 IP 就能往内存里灌几个 G。
 * 现在只有真要收图片的那几条路由放大，其余一律 1mb。
 */
const UPLOAD_BODY_LIMIT = process.env.JSON_BODY_LIMIT || '35mb';
const DEFAULT_BODY_LIMIT = process.env.DEFAULT_BODY_LIMIT || '1mb';

// 会带图片/附件的路由：拾趣发帖、聊天发消息、群聊发消息、改头像
const UPLOAD_PATHS = ['/api/shiqu', '/api/social/messages', '/api/social/groups', '/api/auth/profile'];
const uploadJson = express.json({ limit: UPLOAD_BODY_LIMIT });

app.use((req, res, next) => {
  if (req.method !== 'POST' && req.method !== 'PATCH' && req.method !== 'PUT') return next();
  const hit = UPLOAD_PATHS.some((prefix) => req.path === prefix || req.path.startsWith(`${prefix}/`));
  if (!hit) return next();
  return uploadJson(req, res, next);
});
// body-parser 解析过一次就会跳过，所以上面命中的路由不会被这道 1mb 再卡一次
app.use(express.json({ limit: DEFAULT_BODY_LIMIT }));

const ipCache = new Map();
const reverseGeoCache = new Map();
const adminSessions = new Map();
const userSessions = new Map();
const oauthStates = new Map();

/*
 * 安卓 APP 的第三方登录交接。
 *
 * 问题：APP 是个 WebView 壳子，而 Google 明确拒绝内嵌 WebView 里的 OAuth
 * （disallowed_useragent）。所以 MainActivity 会把 accounts.google.com 丢给系统浏览器 ——
 * 用户在浏览器里登录成功了，但 Cookie 落在浏览器的罐子里，APP 的 WebView 有自己独立的
 * Cookie 存储，回到 APP 还是未登录。
 *
 * 解法：浏览器里授权完成后，服务端不跳回网页，而是跳一个深度链接
 * zongyang://auth?code=<一次性码>，安卓把 APP 唤到前台，APP 再拿这个码在自己的
 * WebView 里换取 Cookie —— 登录态就落到 WebView 里了。
 *
 * 安全：自定义 scheme 是可以被别的应用抢注的，光有码就能换走会话。所以加 PKCE 绑定：
 * 发起时 APP 生成随机串 verifier，只把 SHA-256(verifier) 当 challenge 传上来；
 * 换取时必须出示原始 verifier。截到码但没有 verifier 的一方换不走。
 */
const oauthHandoffs = new Map();
const OAUTH_HANDOFF_TTL_MS = 3 * 60 * 1000;

function cleanupOAuthHandoffs() {
  const now = Date.now();
  for (const [code, item] of oauthHandoffs.entries()) {
    if (!item || item.expiresAt <= now) oauthHandoffs.delete(code);
  }
}

/** base64url(SHA-256(verifier))，和前端 pkceChallenge() 必须算法一致 */
function pkceChallengeOf(verifier) {
  return createHash('sha256').update(String(verifier)).digest('base64url');
}

function createOAuthHandoff(token, expiresAt, challenge) {
  cleanupOAuthHandoffs();
  const code = randomBytes(32).toString('base64url');
  oauthHandoffs.set(code, {
    token,
    expiresAt: Date.now() + OAUTH_HANDOFF_TTL_MS,
    sessionExpiresAt: expiresAt,
    challenge: String(challenge || ''),
  });
  return code;
}

/** 一次性：无论成功与否都删掉，防止重放 */
function consumeOAuthHandoff(code, verifier) {
  cleanupOAuthHandoffs();
  const item = oauthHandoffs.get(String(code || ''));
  if (!item) return null;
  oauthHandoffs.delete(String(code));
  if (item.expiresAt <= Date.now()) return null;
  if (item.challenge) {
    if (!verifier) return null;
    if (!safeEqualText(pkceChallengeOf(verifier), item.challenge)) return null;
  }
  return item;
}
// Chat runtime state kept in memory only — presence and typing change far too
// often to be worth persisting, and writing them would hammer social.json.
const presenceMap = new Map(); // userId -> last activity timestamp (ms)
const typingMap = new Map(); // `${chatType}:${chatId}` -> Map(userId -> timestamp)
const PRESENCE_ONLINE_MS = 45 * 1000;
const TYPING_TTL_MS = 6 * 1000;
const lastBackupAt = new Map(); // backup label -> timestamp (ms)
const BACKUP_MIN_INTERVAL_MS = 5 * 60 * 1000;
const deviceDetector = new DeviceDetector();
const androidDeviceCatalog = loadAndroidDeviceCatalog();
let mailTransporter = null;
let socialRecoveryChecked = false;

function copyLegacyJsonIfNeeded(targetFile, legacyFiles) {
  if (fs.existsSync(targetFile)) return;
  const candidates = Array.isArray(legacyFiles) ? legacyFiles : [legacyFiles];
  const legacyFile = candidates
    .filter((file) => file && fs.existsSync(file))
    .sort((a, b) => fs.statSync(b).size - fs.statSync(a).size)[0];
  if (!legacyFile) return;
  fs.mkdirSync(path.dirname(targetFile), { recursive: true });
  fs.copyFileSync(legacyFile, targetFile);
  console.log(`Migrated legacy data file to persistent storage: ${targetFile}`);
}

function backupJsonFile(filePath, label) {
  if (!fs.existsSync(filePath)) return;
  // Chat traffic writes social.json constantly; copying the whole file on every
  // write made sending a message noticeably slow. One snapshot per interval is
  // still plenty of safety net.
  const now = Date.now();
  if (now - (lastBackupAt.get(label) || 0) < BACKUP_MIN_INTERVAL_MS) return;
  lastBackupAt.set(label, now);
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = path.join(BACKUP_DIR, `${label}-${stamp}.json`);
  fs.copyFileSync(filePath, backupFile);

  const backups = fs
    .readdirSync(BACKUP_DIR)
    .filter((name) => name.startsWith(`${label}-`) && name.endsWith('.json'))
    .sort()
    .reverse();

  for (const oldBackup of backups.slice(30)) {
    fs.rmSync(path.join(BACKUP_DIR, oldBackup), { force: true });
  }
}

function migrateFilesFromDir(srcDir, destDir, filePattern) {
  if (!fs.existsSync(srcDir) || path.resolve(srcDir) === path.resolve(destDir)) return;
  try {
    for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
      if (!entry.isFile() || (filePattern && !filePattern.test(entry.name))) continue;
      const dest = path.join(destDir, entry.name);
      if (!fs.existsSync(dest)) fs.copyFileSync(path.join(srcDir, entry.name), dest);
    }
  } catch { /* best-effort migration */ }
}

function ensureAvatarStorage() {
  fs.mkdirSync(AVATAR_DIR, { recursive: true });
  const avatarPattern = /^[a-zA-Z0-9._-]+\.(png|jpg|jpeg|webp|gif)$/i;
  // Migrate from legacy runtime-data/ (old)
  migrateFilesFromDir(LEGACY_RUNTIME_AVATAR_DIR, AVATAR_DIR, avatarPattern);
  // Migrate from old external data directory (previous default)
  migrateFilesFromDir(path.join(LEGACY_EXTERNAL_DATA_DIR, 'avatars'), AVATAR_DIR, avatarPattern);
}

function ensureAttachmentStorage() {
  fs.mkdirSync(ATTACHMENT_DIR, { recursive: true });
  // Migrate attachments from old external data directory
  migrateFilesFromDir(path.join(LEGACY_EXTERNAL_DATA_DIR, 'attachments'), ATTACHMENT_DIR, null);
}

function emptySocialDb() {
  return { users: [], userSessions: [], friendRequests: [], friendships: [], messages: [], calls: [], emailVerifications: [], groups: [], groupMessages: [], chatReads: [] };
}

function normalizeSocialDbShape(parsed) {
  const value = parsed && typeof parsed === 'object' ? parsed : {};
  return {
    users: Array.isArray(value.users) ? value.users : [],
    userSessions: Array.isArray(value.userSessions) ? value.userSessions : [],
    friendRequests: Array.isArray(value.friendRequests) ? value.friendRequests : [],
    friendships: Array.isArray(value.friendships) ? value.friendships : [],
    messages: Array.isArray(value.messages) ? value.messages : [],
    calls: Array.isArray(value.calls) ? value.calls : [],
    emailVerifications: Array.isArray(value.emailVerifications) ? value.emailVerifications : [],
    groups: Array.isArray(value.groups) ? value.groups : [],
    groupMessages: Array.isArray(value.groupMessages) ? value.groupMessages : [],
    chatReads: Array.isArray(value.chatReads) ? value.chatReads : [],
  };
}

function readSocialDbFile(filePath) {
  try {
    if (!filePath || !fs.existsSync(filePath)) return null;
    return normalizeSocialDbShape(JSON.parse(fs.readFileSync(filePath, 'utf8') || '{}'));
  } catch {
    return null;
  }
}

function listSocialRecoveryFiles() {
  const files = [LEGACY_RUNTIME_SOCIAL_DB_FILE, LEGACY_SOCIAL_DB_FILE];
  for (const dir of [BACKUP_DIR, path.join(__dirname, 'runtime-data', 'backups')]) {
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) {
      if (/^social-.*\.json$/i.test(name)) files.push(path.join(dir, name));
    }
  }
  return [...new Set(files)]
    .filter((file) => file !== SOCIAL_DB_FILE && fs.existsSync(file))
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
}

function ensureDatabase() {
  copyLegacyJsonIfNeeded(DB_FILE, [
    LEGACY_RUNTIME_DB_FILE,
    LEGACY_DB_FILE,
    path.join(LEGACY_EXTERNAL_DATA_DIR, 'visitors.json'),
  ]);
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, '[]\n', 'utf8');
  }
}

function readRecords() {
  ensureDatabase();
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8') || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    const backupFile = `${DB_FILE}.corrupt.${Date.now()}.bak`;
    fs.copyFileSync(DB_FILE, backupFile);
    console.error(`Visitor database JSON was invalid. Backed up to ${backupFile}`, err);
    return [];
  }
}

// 访客日志是唯一一份没有上限的数据：每次访问都「整份读出 + 整份写回」，
// 条数越多，每个访客推动的全量重写就越大。邮箱验证码和会话都做了截断，这里补上。
const MAX_VISITOR_RECORDS = Number(process.env.MAX_VISITOR_RECORDS || 5000);

function writeRecords(input) {
  ensureDatabase();
  const records = Array.isArray(input) && input.length > MAX_VISITOR_RECORDS
    ? input.slice(-MAX_VISITOR_RECORDS)
    : input;
  backupJsonFile(DB_FILE, 'visitors');
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, `${JSON.stringify(records, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

function getHeader(req, name) {
  const value = req.headers[name.toLowerCase()];
  if (Array.isArray(value)) return value[0];
  return value || '';
}

function trimString(value, maxLength = 1000) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!text) return null;
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
}

function safeEqualText(a, b) {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function createAdminSession(email) {
  const token = randomBytes(32).toString('hex');
  const expiresAt = Date.now() + ADMIN_SESSION_TTL_MS;
  adminSessions.set(token, { email, expiresAt });
  return { token, expiresAt };
}

function cleanupAdminSessions() {
  const now = Date.now();
  for (const [token, session] of adminSessions.entries()) {
    if (!session || session.expiresAt <= now) adminSessions.delete(token);
  }
}

function getBearerToken(req) {
  const auth = getHeader(req, 'authorization');
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : getHeader(req, 'x-admin-token').trim();
}

function parseCookies(req) {
  const header = getHeader(req, 'cookie');
  if (!header) return {};
  return header.split(';').reduce((cookies, part) => {
    const index = part.indexOf('=');
    if (index === -1) return cookies;
    const key = part.slice(0, index).trim();
    const rawValue = part.slice(index + 1).trim();
    if (!key) return cookies;
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
    return cookies;
  }, {});
}

function getUserAuthToken(req) {
  return getBearerToken(req) || parseCookies(req)[USER_AUTH_COOKIE] || '';
}

function isSecureRequest(req) {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return Boolean(req.secure || forwardedProto === 'https');
}

function setUserAuthCookie(req, res, token, expiresAt) {
  if (!token) return;
  res.cookie(USER_AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(req),
    path: '/',
    maxAge: Math.max(0, Number(expiresAt) - Date.now()),
  });
}

function clearUserAuthCookie(req, res) {
  res.clearCookie(USER_AUTH_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(req),
    path: '/',
  });
}

function requireAdmin(req, res, next) {
  if (!ADMIN_ENABLED) return res.status(503).json({ error: '管理后台未启用' });
  cleanupAdminSessions();
  const token = getBearerToken(req);
  const session = token ? adminSessions.get(token) : null;
  if (!session || session.expiresAt <= Date.now()) {
    if (token) adminSessions.delete(token);
    return res.status(401).json({ error: 'Unauthorized' });
  }
  req.admin = { email: session.email };
  next();
}

function ensureSocialDatabase() {
  copyLegacyJsonIfNeeded(SOCIAL_DB_FILE, [
    LEGACY_RUNTIME_SOCIAL_DB_FILE,
    LEGACY_SOCIAL_DB_FILE,
    path.join(LEGACY_EXTERNAL_DATA_DIR, 'social.json'),
  ]);
  ensureAvatarStorage();
  ensureAttachmentStorage();
  fs.mkdirSync(path.dirname(SOCIAL_DB_FILE), { recursive: true });
  if (!fs.existsSync(SOCIAL_DB_FILE)) {
    fs.writeFileSync(
      SOCIAL_DB_FILE,
      `${JSON.stringify(emptySocialDb(), null, 2)}\n`,
      'utf8'
    );
  }
  recoverSocialDatabaseOnce();
}

function findMatchingUser(users, sourceUser) {
  return users.find((user) => (
    (sourceUser.id && user.id === sourceUser.id) ||
    (sourceUser.email && normalizeEmail(user.email) === normalizeEmail(sourceUser.email)) ||
    (sourceUser.zongchuanId && String(user.zongchuanId) === String(sourceUser.zongchuanId))
  ));
}

function mergeRecoveredUser(targetUser, sourceUser) {
  let changed = false;
  for (const key of ['email', 'nickname', 'zongchuanId', 'provider', 'providers', 'passwordHash', 'emailVerified', 'isVip', 'chatStyle']) {
    if ((targetUser[key] === undefined || targetUser[key] === null || targetUser[key] === '') && sourceUser[key] !== undefined && sourceUser[key] !== null && sourceUser[key] !== '') {
      targetUser[key] = sourceUser[key];
      changed = true;
    }
  }

  if (!hasUsableAvatar(targetUser.avatarUrl) && hasUsableAvatar(sourceUser.avatarUrl)) {
    if (isAvatarDataUrl(sourceUser.avatarUrl)) {
      const storedAvatar = saveAvatarDataUrl(targetUser, sourceUser.avatarUrl);
      if (storedAvatar) targetUser.avatarUrl = storedAvatar;
    } else {
      copyStoredAvatarIfNeeded(sourceUser.avatarUrl);
      targetUser.avatarUrl = sourceUser.avatarUrl;
    }
    targetUser.avatarRecoveredAt = new Date().toISOString();
    changed = true;
  }

  return changed;
}

function recoverSocialDatabaseOnce() {
  if (socialRecoveryChecked) return;
  socialRecoveryChecked = true;

  const target = readSocialDbFile(SOCIAL_DB_FILE) || emptySocialDb();
  let changed = normalizePersistedAvatars(target);

  for (const file of listSocialRecoveryFiles()) {
    const source = readSocialDbFile(file);
    if (!source?.users?.length) continue;

    for (const sourceUser of source.users) {
      if (!sourceUser?.id && !sourceUser?.email && !sourceUser?.zongchuanId) continue;
      const targetUser = findMatchingUser(target.users, sourceUser);
      if (targetUser) {
        changed = mergeRecoveredUser(targetUser, sourceUser) || changed;
      } else {
        const recoveredUser = { ...sourceUser, recoveredAt: new Date().toISOString() };
        if (isAvatarDataUrl(recoveredUser.avatarUrl)) {
          const storedAvatar = saveAvatarDataUrl(recoveredUser, recoveredUser.avatarUrl);
          if (storedAvatar) recoveredUser.avatarUrl = storedAvatar;
        } else if (avatarFileFromUrl(recoveredUser.avatarUrl)) {
          copyStoredAvatarIfNeeded(recoveredUser.avatarUrl);
        }
        target.users.push(recoveredUser);
        changed = true;
      }
    }
  }

  if (changed) {
    writeSocialDbFile(target);
    console.log(`Recovered persistent social data and avatars: ${SOCIAL_DB_FILE}`);
  }
}

function readSocialDb() {
  ensureSocialDatabase();
  try {
    const db = readSocialDbFile(SOCIAL_DB_FILE) || emptySocialDb();
    if (normalizePersistedAvatars(db)) writeSocialDbFile(db);
    return db;
  } catch (err) {
    const backupFile = `${SOCIAL_DB_FILE}.corrupt.${Date.now()}.bak`;
    fs.copyFileSync(SOCIAL_DB_FILE, backupFile);
    console.error(`Social database JSON was invalid. Backed up to ${backupFile}`, err);
    return emptySocialDb();
  }
}

function writeSocialDbFile(db) {
  backupJsonFile(SOCIAL_DB_FILE, 'social');
  const tmpFile = `${SOCIAL_DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, `${JSON.stringify(db, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpFile, SOCIAL_DB_FILE);
}

function writeSocialDb(db) {
  ensureSocialDatabase();
  writeSocialDbFile(db);
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function normalizeAvatarUrl(value) {
  const avatarUrl = trimString(value, 700000);
  if (!avatarUrl) return null;

  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(avatarUrl)) {
    return avatarUrl.length <= 700000 ? avatarUrl : false;
  }

  try {
    const url = new URL(avatarUrl);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.toString();
  } catch {
    return false;
  }

  return false;
}

function isAvatarDataUrl(value) {
  return /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(String(value || ''));
}

function avatarFileExtension(mimeExt) {
  const ext = String(mimeExt || '').toLowerCase();
  if (ext === 'jpeg') return 'jpg';
  if (['png', 'jpg', 'webp', 'gif'].includes(ext)) return ext;
  return 'jpg';
}

function avatarFileFromUrl(avatarUrl) {
  const match = String(avatarUrl || '').match(/^\/api\/user-avatars\/([a-zA-Z0-9._-]+)$/);
  return match ? match[1] : null;
}

function copyStoredAvatarIfNeeded(avatarUrl) {
  const fileName = avatarFileFromUrl(avatarUrl);
  if (!fileName) return false;
  const target = path.join(AVATAR_DIR, fileName);
  if (fs.existsSync(target)) return true;

  for (const dir of [LEGACY_RUNTIME_AVATAR_DIR, path.join(__dirname, 'avatars')]) {
    const source = path.join(dir, fileName);
    if (fs.existsSync(source)) {
      fs.mkdirSync(AVATAR_DIR, { recursive: true });
      fs.copyFileSync(source, target);
      return true;
    }
  }
  return false;
}

function hasUsableAvatar(avatarUrl) {
  if (!avatarUrl) return false;
  if (isAvatarDataUrl(avatarUrl)) return true;
  if (/^https?:\/\//i.test(String(avatarUrl))) return true;
  if (avatarFileFromUrl(avatarUrl)) return copyStoredAvatarIfNeeded(avatarUrl);
  return false;
}

function saveAvatarDataUrl(user, dataUrl) {
  const match = String(dataUrl || '').match(/^data:image\/(png|jpe?g|webp|gif);base64,([a-z0-9+/=]+)$/i);
  if (!match) return false;

  const ext = avatarFileExtension(match[1]);
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length || buffer.length > 700000) return false;

  fs.mkdirSync(AVATAR_DIR, { recursive: true });
  const fileName = `${user.id}-${Date.now()}-${randomBytes(6).toString('hex')}.${ext}`;
  const filePath = path.join(AVATAR_DIR, fileName);
  fs.writeFileSync(filePath, buffer);

  const oldFileName = avatarFileFromUrl(user.avatarUrl);
  if (oldFileName && oldFileName !== fileName) {
    fs.rmSync(path.join(AVATAR_DIR, oldFileName), { force: true });
  }

  return `/api/user-avatars/${fileName}`;
}

function normalizePersistedAvatars(db) {
  let changed = false;
  for (const user of db.users) {
    if (!user?.id || !user.avatarUrl) continue;
    if (isAvatarDataUrl(user.avatarUrl)) {
      const storedAvatar = saveAvatarDataUrl(user, user.avatarUrl);
      if (storedAvatar) {
        user.avatarUrl = storedAvatar;
        user.avatarMigratedAt = new Date().toISOString();
        changed = true;
      }
    } else if (avatarFileFromUrl(user.avatarUrl)) {
      copyStoredAvatarIfNeeded(user.avatarUrl);
    }
  }
  return changed;
}

function removeStoredAvatar(avatarUrl) {
  const fileName = avatarFileFromUrl(avatarUrl);
  if (!fileName) return;
  fs.rmSync(path.join(AVATAR_DIR, fileName), { force: true });
}

function safeAttachmentName(value) {
  const raw = String(value || 'file').trim().replace(/[\\/:*?"<>|]+/g, '_');
  const name = raw.replace(/\s+/g, ' ').slice(0, 120);
  return name || 'file';
}

/**
 * 允许上传的附件类型白名单。
 *
 * 以前这里直接采信前端传上来的 mimeType：传个 image/svg+xml 就会被判成 image，
 * 下载接口再以 Content-Disposition: inline 原样发回去 —— SVG 里可以塞 <script>，
 * 于是就成了本站同源的存储型 XSS。头像那条路径早就限死了 png/jpg/webp/gif，
 * 聊天附件这条一直漏着。
 *
 * 注意 SVG 不在白名单里，而且永远不该进：它是能执行脚本的「图片」。
 */
const ALLOWED_ATTACHMENT_MIME = new Set([
  'image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif',
  'video/mp4', 'video/webm', 'video/quicktime',
  'audio/mpeg', 'audio/mp4', 'audio/webm', 'audio/ogg', 'audio/wav',
  'application/pdf', 'application/zip', 'text/plain',
]);

function attachmentKind(mimeType) {
  const mime = String(mimeType || '').toLowerCase();
  if (!ALLOWED_ATTACHMENT_MIME.has(mime)) return 'file';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  return 'file';
}

/**
 * 落盘用的后缀只认 mimeType。以前会优先取用户传上来的文件名后缀，
 * 于是磁盘上能出现 xxx.html —— 虽然下发时 Content-Type 是我们自己设的，
 * 但没必要在服务器上留一个可执行后缀的文件。
 */
function attachmentExtension(mimeType) {
  const mime = String(mimeType || '').toLowerCase();
  const map = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
    'audio/mpeg': 'mp3',
    'audio/mp4': 'm4a',
    'audio/webm': 'webm',
    'application/pdf': 'pdf',
    'application/zip': 'zip',
    'text/plain': 'txt',
  };
  return map[mime] || 'bin';
}

/**
 * 解析 base64 的 data: URL，返回 { mimeType, base64 }，认不出来就是 null。
 *
 * 关键在于 MIME 后面**可能带参数**：Chromium 的 MediaRecorder 产出的 Blob 类型是
 * `audio/webm;codecs=opus`，FileReader 于是给出 `data:audio/webm;codecs=opus;base64,…`。
 * 老正则写成「类型后面直接跟 ;base64」，这类地址一概匹配失败 —— 表现就是安卓和桌面
 * （都是 Chromium）上语音怎么都发不出去，而 iOS Safari 给的是不带参数的 audio/mp4，
 * 反倒一直正常。参数在这里单独摘掉，只拿基础类型去比白名单。
 */
function parseBase64DataUrl(value) {
  const match = String(value || '').match(/^data:([^;,]+)((?:;[^;,]+)*);base64,([a-z0-9+/=]+)$/i);
  if (!match) return null;
  return { mimeType: match[1].trim().toLowerCase(), base64: match[3] };
}

/** 去掉 `audio/webm;codecs=opus` 里的参数，只留基础类型 */
function baseMimeType(value) {
  return String(value || '').toLowerCase().split(';')[0].trim();
}

function normalizeAttachmentPayload(value) {
  const attachment = value && typeof value === 'object' ? value : null;
  if (!attachment) return null;

  const parsed = parseBase64DataUrl(attachment.dataUrl);
  if (!parsed) return false;

  // 客户端报的 mimeType 同样可能带 codecs 参数，比对前一并剥掉
  const mimeType = baseMimeType(attachment.mimeType) || parsed.mimeType;
  // data: 里声明的类型和 mimeType 字段必须一致，且都得在白名单内 —— 不给「说是图其实是别的」的机会
  if (!ALLOWED_ATTACHMENT_MIME.has(mimeType) || mimeType !== parsed.mimeType) return false;
  const buffer = Buffer.from(parsed.base64, 'base64');
  if (!buffer.length || buffer.length > CHAT_ATTACHMENT_LIMIT_BYTES) return false;

  return {
    name: safeAttachmentName(attachment.name),
    mimeType,
    kind: attachmentKind(mimeType),
    buffer,
  };
}

function saveChatAttachment(user, payload) {
  const normalized = normalizeAttachmentPayload(payload);
  if (!normalized) return normalized;

  ensureAttachmentStorage();
  const ext = attachmentExtension(normalized.mimeType);
  const id = randomUUID();
  const fileName = `${user.id}-${Date.now()}-${randomBytes(6).toString('hex')}.${ext}`;
  const filePath = path.join(ATTACHMENT_DIR, fileName);
  fs.writeFileSync(filePath, normalized.buffer);

  return {
    id,
    fileName,
    name: normalized.name,
    mimeType: normalized.mimeType,
    kind: normalized.kind,
    size: normalized.buffer.length,
    url: `/api/social/attachments/${fileName}`,
  };
}

function publicAttachment(attachment) {
  if (!attachment) return null;
  return {
    id: attachment.id,
    name: attachment.name,
    mimeType: attachment.mimeType,
    kind: attachment.kind || attachmentKind(attachment.mimeType),
    size: attachment.size || null,
    url: attachment.url,
    voice: Boolean(attachment.voice),
    duration: attachment.duration || null,
  };
}

// ─── Chat message extras (reply / reactions / edits / recall) ────────────────

function messageStamp(message) {
  return message?.updatedAt || message?.createdAt || null;
}

function touchMessage(message) {
  message.updatedAt = new Date().toISOString();
  return message;
}

function messagePreviewText(message) {
  if (!message) return '';
  if (message.deletedAt) return '该消息已撤回';
  if (message.type === 'call') return message.callType === 'video' ? '[视频通话]' : '[语音通话]';
  if (message.text) return message.text;
  const kind = message.attachment?.kind;
  if (message.attachment?.voice) return '[语音]';
  if (kind === 'image') return '[图片]';
  if (kind === 'video') return '[视频]';
  if (kind === 'audio') return '[音频]';
  if (kind === 'file') return `[文件] ${message.attachment?.name || ''}`.trim();
  return '';
}

function publicReplyTo(message, db) {
  const source = message?.replyTo;
  if (!source) return null;
  const author = db?.users.find((user) => user.id === source.fromUserId);
  return {
    id: source.id,
    fromUserId: source.fromUserId,
    nickname: author?.nickname || source.nickname || '',
    text: source.text || '',
    kind: source.kind || 'text',
  };
}

function publicReactions(message) {
  const list = Array.isArray(message?.reactions) ? message.reactions : [];
  return list
    .filter((item) => item && item.emoji && Array.isArray(item.userIds) && item.userIds.length)
    .map((item) => ({ emoji: item.emoji, userIds: [...item.userIds] }));
}

function buildReplySnapshot(db, replyToId, allowed) {
  if (!replyToId) return null;
  const source = allowed.find((item) => item.id === replyToId);
  if (!source || source.deletedAt) return null;
  const author = db.users.find((user) => user.id === source.fromUserId);
  return {
    id: source.id,
    fromUserId: source.fromUserId,
    nickname: author?.nickname || '',
    text: messagePreviewText(source).slice(0, 120),
    kind: source.attachment?.kind || source.type || 'text',
  };
}

function toggleMessageReaction(message, userId, emoji) {
  if (!Array.isArray(message.reactions)) message.reactions = [];
  let entry = message.reactions.find((item) => item.emoji === emoji);
  if (!entry) {
    entry = { emoji, userIds: [] };
    message.reactions.push(entry);
  }
  const index = entry.userIds.indexOf(userId);
  if (index >= 0) entry.userIds.splice(index, 1);
  else entry.userIds.push(userId);
  message.reactions = message.reactions.filter((item) => item.userIds.length > 0);
  return touchMessage(message);
}

function recallMessage(message) {
  if (message.attachment?.fileName) {
    const filePath = path.join(ATTACHMENT_DIR, message.attachment.fileName);
    try { fs.rmSync(filePath, { force: true }); } catch { /* file already gone */ }
  }
  message.deletedAt = new Date().toISOString();
  message.text = '';
  message.attachment = null;
  message.reactions = [];
  message.replyTo = null;
  return touchMessage(message);
}

function markUserActive(userId) {
  if (userId) presenceMap.set(userId, Date.now());
}

function isUserOnline(userId) {
  const seen = presenceMap.get(userId);
  return Boolean(seen && Date.now() - seen < PRESENCE_ONLINE_MS);
}

function lastSeenIso(userId) {
  const seen = presenceMap.get(userId);
  return seen ? new Date(seen).toISOString() : null;
}

function chatKey(type, id) {
  return `${type}:${id}`;
}

function setTyping(type, id, userId) {
  const key = chatKey(type, id);
  if (!typingMap.has(key)) typingMap.set(key, new Map());
  typingMap.get(key).set(userId, Date.now());
}

function getTypingUsers(type, id, exceptUserId) {
  const entry = typingMap.get(chatKey(type, id));
  if (!entry) return [];
  const now = Date.now();
  const active = [];
  for (const [userId, stamp] of entry.entries()) {
    if (now - stamp > TYPING_TTL_MS) entry.delete(userId);
    else if (userId !== exceptUserId) active.push(userId);
  }
  return active;
}

function getChatRead(db, userId, type, id) {
  return (db.chatReads || []).find((item) => item.userId === userId && item.chatKey === chatKey(type, id)) || null;
}

function setChatRead(db, userId, type, id, at = new Date().toISOString()) {
  if (!Array.isArray(db.chatReads)) db.chatReads = [];
  const key = chatKey(type, id);
  const existing = db.chatReads.find((item) => item.userId === userId && item.chatKey === key);
  if (existing) {
    if (existing.readAt === at) return false;
    existing.readAt = at;
    return true;
  }
  db.chatReads.push({ userId, chatKey: key, readAt: at });
  return true;
}

function directMessagesBetween(db, userId, friendId) {
  return db.messages
    .filter((message) => (
      (message.fromUserId === userId && message.toUserId === friendId) ||
      (message.fromUserId === friendId && message.toUserId === userId)
    ))
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

// Incremental polling: after the first load the client only asks for rows whose
// updatedAt moved, which keeps a 2s poll cheap even on a long conversation.
function sliceUpdatedMessages(window, sinceValue, mapper) {
  const sinceStamp = sinceValue ? new Date(String(sinceValue)).getTime() : 0;
  const latest = window.reduce((acc, message) => {
    const stamp = new Date(messageStamp(message) || 0).getTime();
    return stamp > acc ? stamp : acc;
  }, 0);
  const selected = Number.isFinite(sinceStamp) && sinceStamp > 0
    ? window.filter((message) => new Date(messageStamp(message) || 0).getTime() > sinceStamp)
    : window;
  return {
    messages: selected.map(mapper),
    since: new Date(Math.max(latest, sinceStamp || 0) || Date.now()).toISOString(),
  };
}

// Looks up a message in either the direct or group collection, but only if the
// caller is allowed to see that conversation.
function findChatMessage(db, messageId, userId) {
  if (!messageId) return null;
  const direct = db.messages.find((item) => item.id === messageId);
  if (direct) {
    if (direct.fromUserId !== userId && direct.toUserId !== userId) return null;
    return { message: direct, scope: 'direct' };
  }
  const groupMessage = (db.groupMessages || []).find((item) => item.id === messageId);
  if (groupMessage) {
    const group = (db.groups || []).find((item) => item.id === groupMessage.groupId);
    if (!group || !isGroupMember(group, userId)) return null;
    return { message: groupMessage, scope: 'group', group };
  }
  return null;
}

function hydrateChatMessage(found, db) {
  return found.scope === 'group'
    ? publicGroupMessage(found.message, db)
    : publicMessage(found.message, db);
}

function publicMessage(message, db) {
  if (!message) return null;
  return {
    id: message.id,
    fromUserId: message.fromUserId,
    toUserId: message.toUserId,
    text: message.text || '',
    type: message.type || (message.attachment ? 'attachment' : 'text'),
    callType: message.callType || null,
    attachment: publicAttachment(message.attachment),
    createdAt: message.createdAt,
    updatedAt: messageStamp(message),
    readAt: message.readAt || null,
    editedAt: message.editedAt || null,
    deletedAt: message.deletedAt || null,
    forwardedFrom: message.forwardedFrom || null,
    replyTo: publicReplyTo(message, db),
    reactions: publicReactions(message),
  };
}

const CHAT_STYLE_DEFAULT = Object.freeze({
  bubbleColor: '#2d6a4f',
  textColor: '#ffffff',
  borderColor: '#2d6a4f',
  fontFamily: 'system',
  backgroundId: 'river',
});

// 这两份白名单必须与 src/utils/chatPersonalization.js 里的
// CHAT_FONT_OPTIONS / CHAT_BACKGROUND_OPTIONS 保持一致：前端加了新选项，
// 这里没加的话，保存时会被静默退回默认值。
// （不能直接 import src/ —— 部署包里只有 dist/、data/、server.js 和 package.json。）
const CHAT_FONT_KEYS = new Set([
  'system',
  'microsoft-yahei',
  'microsoft-yahei-light',
  'microsoft-jhenghei',
  'pingfang',
  'hiragino-gb',
  'noto-sans-sc',
  'noto-serif-sc',
  'sarasa-gothic',
  'simsun',
  'nsimsum',
  'mingliu',
  'simhei',
  'kaiti',
  'fangsong',
  'dengxian',
  'youyuan',
  'lisu',
  'stkaiti',
  'stsong',
  'stfangsong',
  'stzhongsong',
  'stxihei',
  'stliti',
  'dfkai',
  'fzkai',
  'fzhei',
  'fzyaoti',
  'stxingkai',
  'stxinwei',
  'stcaiyun',
  'sthupo',
  'fzshuti',
  'lxgw-wenkai',
  'segoe-script',
  'brush-script',
  'gabriola',
  'ink-free',
  'comic-sans',
  'papyrus',
  'impact',
  'copperplate',
  'segoe-ui',
  'calibri',
  'candara',
  'corbel',
  'cambria',
  'constantia',
  'arial',
  'helvetica',
  'roboto',
  'times-new-roman',
  'georgia',
  'garamond',
  'baskerville',
  'perpetua',
  'palatino',
  'book-antiqua',
  'bookman',
  'rockwell',
  'verdana',
  'tahoma',
  'trebuchet',
  'lucida-sans',
  'century-gothic',
  'franklin-gothic',
  'futura',
  'optima',
  'consolas',
  'cascadia',
  'jetbrains-mono',
  'courier-new',
  'menlo',
  'monaco',
]);
const CHAT_BACKGROUND_KEYS = new Set([
  // 枞阳实景（与「自然风景」页同源）
  'zy-fushan-01',
  'zy-fushan-06',
  'zy-fushan-05',
  'zy-baiyunya-01',
  'zy-baiyunya-02',
  'zy-daiao-01',
  'zy-daiao-03',
  'zy-daiao-04',
  'zy-sangong-01',
  'zy-sangong-02',
  'zy-sangong-03',
  'zy-sangong-04',
  'zy-hanwu-01',
  'zy-caizi-01',
  'zy-caizi-03',
  'zy-baidang-00',
  'zy-baidang-01',
  'zy-fengsha-01',
  'zy-fengsha-02',
  'zy-chenyao-01',
  'zy-chenyao-02',
  // 水墨底纹
  'river',
  'huizhou',
  'bamboo',
  'ink-mountain',
  'night-lantern',
  'gold-cloud',
  'rural-village',
  'jiangnan-canal',
  'lotus-pond',
  'wheat-harvest',
  'misty-lake',
  'plum-blossom',
  // 徽风皖韵
  'photo-xidi-05',
  'photo-hongcun-yuezhao',
  'photo-hongcun-south-lake',
  'photo-xidi-17',
  'photo-huizhou-vernacular',
  'photo-huangling',
]);

function normalizeHexColor(value, fallback) {
  const color = String(value || '').trim();
  if (/^#[0-9a-f]{6}$/i.test(color)) return color.toLowerCase();
  return fallback;
}

function normalizeChatStyle(value) {
  const style = value && typeof value === 'object' ? value : {};
  const fontFamily = CHAT_FONT_KEYS.has(String(style.fontFamily || ''))
    ? String(style.fontFamily)
    : CHAT_STYLE_DEFAULT.fontFamily;
  const backgroundId = CHAT_BACKGROUND_KEYS.has(String(style.backgroundId || ''))
    ? String(style.backgroundId)
    : CHAT_STYLE_DEFAULT.backgroundId;

  return {
    bubbleColor: normalizeHexColor(style.bubbleColor, CHAT_STYLE_DEFAULT.bubbleColor),
    textColor: normalizeHexColor(style.textColor, CHAT_STYLE_DEFAULT.textColor),
    borderColor: normalizeHexColor(style.borderColor, CHAT_STYLE_DEFAULT.borderColor),
    fontFamily,
    backgroundId,
  };
}

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  const [salt, hash] = String(storedHash || '').split(':');
  if (!salt || !hash) return false;
  const calculated = scryptSync(String(password), salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (calculated.length !== expected.length) return false;
  return timingSafeEqual(calculated, expected);
}

function getMailConfig() {
  const host = trimString(process.env.SMTP_HOST, 200);
  const user = trimString(process.env.SMTP_USER, 200);
  const pass = trimString(process.env.SMTP_PASS, 500);
  if (!host || !user || !pass) return null;

  const port = Number(process.env.SMTP_PORT || 587);
  return {
    host,
    port,
    secure: String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || port === 465,
    auth: { user, pass },
    from: trimString(process.env.SMTP_FROM, 200) || user,
  };
}

function getMailTransporter() {
  const config = getMailConfig();
  if (!config) return null;
  if (!mailTransporter) {
    mailTransporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: config.auth,
    });
  }
  return { transporter: mailTransporter, from: config.from };
}

function generateEmailCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function emailCodeSecret(email, code) {
  return `${normalizeEmail(email)}:${String(code || '').trim()}`;
}

function cleanupEmailVerifications(db) {
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  db.emailVerifications = (db.emailVerifications || [])
    .filter((item) => new Date(item.sentAt || item.createdAt || 0).getTime() >= cutoff)
    .slice(-1000);
}

async function sendEmailVerificationCode(email, code) {
  const mail = getMailTransporter();
  if (!mail) {
    throw new Error('服务器还没有配置 SMTP 邮箱服务');
  }

  await mail.transporter.sendMail({
    from: mail.from,
    to: email,
    subject: '枞川号邮箱验证码',
    text: `你的枞川号注册验证码是：${code}\n\n验证码 10 分钟内有效。如果不是你本人操作，请忽略这封邮件。`,
    html: `
      <div style="font-family:Arial,'Microsoft YaHei',sans-serif;line-height:1.7;color:#172033">
        <h2>枞川号邮箱验证码</h2>
        <p>你的注册验证码是：</p>
        <div style="font-size:28px;font-weight:800;letter-spacing:6px;color:#2d6a4f">${code}</div>
        <p>验证码 10 分钟内有效。如果不是你本人操作，请忽略这封邮件。</p>
      </div>
    `,
  });
}

function findUsableEmailVerification(db, email, purpose = 'register') {
  const now = Date.now();
  return [...(db.emailVerifications || [])]
    .reverse()
    .find((item) => (
      normalizeEmail(item.email) === normalizeEmail(email) &&
      item.purpose === purpose &&
      item.status === 'sent' &&
      // 猜错太多次的码直接作废，逼对方重新发一封（发信还有 60 秒冷却）
      (Number(item.failCount) || 0) < EMAIL_CODE_MAX_FAILURES &&
      new Date(item.expiresAt).getTime() > now
    ));
}

function createUserSession(userId) {
  const token = randomBytes(32).toString('hex');
  const now = Date.now();
  const expiresAt = now + USER_SESSION_TTL_MS;
  const session = {
    token,
    userId,
    expiresAt,
    createdAt: new Date(now).toISOString(),
    lastSeenAt: new Date(now).toISOString(),
  };
  userSessions.set(token, { userId, expiresAt });

  const db = readSocialDb();
  cleanupPersistentUserSessions(db);
  db.userSessions.push(session);
  writeSocialDb(db);

  return { token, expiresAt };
}

function cleanupUserSessions() {
  const now = Date.now();
  for (const [token, session] of userSessions.entries()) {
    if (!session || session.expiresAt <= now) userSessions.delete(token);
  }
}

function cleanupPersistentUserSessions(db) {
  const now = Date.now();
  const before = Array.isArray(db.userSessions) ? db.userSessions : [];
  db.userSessions = before
    .filter((session) => session?.token && session?.userId && Number(session.expiresAt) > now)
    .slice(-5000);
  return db.userSessions.length !== before.length;
}

function findPersistentUserSession(db, token) {
  cleanupPersistentUserSessions(db);
  return db.userSessions.find((session) => session.token === token && Number(session.expiresAt) > Date.now()) || null;
}

function revokePersistentUserSession(token) {
  if (!token) return;
  const db = readSocialDb();
  const before = db.userSessions.length;
  db.userSessions = db.userSessions.filter((session) => session.token !== token);
  if (db.userSessions.length !== before) writeSocialDb(db);
}

/** 拾趣审核权限：认枞川号，不认邮箱——本人换登录方式也不影响 */
function canModerateShiqu(user) {
  return Boolean(user) && String(user.zongchuanId || '') === SHIQU_MODERATOR_ZONGCHUAN_ID;
}

/**
 * 给「别人」看的用户信息 —— 默认不含 email。
 *
 * 这里刻意把「不带邮箱」设成默认：之前默认带 email，而它被用在好友列表、
 * 群成员、聊天对象、好友申请、搜索结果等一堆第三方场景里，于是任何登录用户
 * 都能看到别人的邮箱。想暴露邮箱必须显式调 publicSelf()，漏掉只会少给字段，
 * 不会多给 —— 这个方向的错误是安全的。
 */
function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    nickname: user.nickname,
    // 前端靠这个决定要不要显示「待审核」分页；真正的拦截在服务端每个审核接口里
    canModerateShiqu: canModerateShiqu(user),
    // 前端改昵称时要用 townId 预选下拉，老账号这两个字段是 null
    townId: user.townId || null,
    town: user.town || null,
    zongchuanId: user.zongchuanId,
    provider: user.provider || 'email',
    avatarUrl: user.avatarUrl || null,
    isVip: Boolean(user.isVip),
    chatStyle: user.isVip ? normalizeChatStyle(user.chatStyle) : null,
    createdAt: user.createdAt,
    online: isUserOnline(user.id),
    lastSeenAt: lastSeenIso(user.id),
  };
}

/** 只在「用户查看自己的账号」时用：在 publicUser 基础上加回 email */
function publicSelf(user) {
  const data = publicUser(user);
  if (!data) return null;
  return { ...data, email: user.email };
}

function adminUserRecord(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    nickname: user.nickname,
    zongchuanId: user.zongchuanId,
    provider: user.provider || 'email',
    providers: user.providers || null,
    avatarUrl: user.avatarUrl || null,
    emailVerified: Boolean(user.emailVerified || user.provider !== 'email'),
    isBlocked: Boolean(user.isBlocked),
    blockedAt: user.blockedAt || null,
    blockedBy: user.blockedBy || null,
    isVip: Boolean(user.isVip),
    chatStyle: user.isVip ? normalizeChatStyle(user.chatStyle) : null,
    vipUpdatedAt: user.vipUpdatedAt || null,
    vipUpdatedBy: user.vipUpdatedBy || null,
    nicknameUpdatedAt: user.nicknameUpdatedAt || null,
    nicknameUpdatedBy: user.nicknameUpdatedBy || null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt || null,
    lastLoginAt: user.lastLoginAt || null,
  };
}

function revokeUserSessions(userId) {
  for (const [token, session] of userSessions.entries()) {
    if (session?.userId === userId) userSessions.delete(token);
  }
  const db = readSocialDb();
  const before = db.userSessions.length;
  db.userSessions = db.userSessions.filter((session) => session.userId !== userId);
  if (db.userSessions.length !== before) writeSocialDb(db);
}

function revokeOtherUserSessions(userId, currentToken) {
  for (const [token, session] of userSessions.entries()) {
    if (session?.userId === userId && token !== currentToken) userSessions.delete(token);
  }
  const db = readSocialDb();
  const before = db.userSessions.length;
  db.userSessions = db.userSessions.filter((session) => session.userId !== userId || session.token === currentToken);
  if (db.userSessions.length !== before) writeSocialDb(db);
}

/** 解析登录态但不拒绝请求 —— 给「问一下有没有登录」的接口用 */
function resolveUser(req) {
  cleanupUserSessions();
  const token = getUserAuthToken(req);
  if (!token) return null;

  const db = readSocialDb();
  const memorySession = userSessions.get(token);
  const session = memorySession && memorySession.expiresAt > Date.now()
    ? memorySession
    : findPersistentUserSession(db, token);
  if (!session || session.expiresAt <= Date.now()) return null;

  const user = db.users.find((item) => item.id === session.userId);
  if (!user || user.isBlocked) return null;

  userSessions.set(token, { userId: session.userId, expiresAt: Number(session.expiresAt) });
  return { user, session, token };
}

function requireUser(req, res, next) {
  cleanupUserSessions();
  const token = getUserAuthToken(req);
  const db = readSocialDb();
  const memorySession = token ? userSessions.get(token) : null;
  const session = memorySession && memorySession.expiresAt > Date.now()
    ? memorySession
    : token
      ? findPersistentUserSession(db, token)
      : null;
  if (!session || session.expiresAt <= Date.now()) {
    if (token) userSessions.delete(token);
    clearUserAuthCookie(req, res);
    return res.status(401).json({ error: '请先登录' });
  }
  if (token) userSessions.set(token, { userId: session.userId, expiresAt: Number(session.expiresAt) });

  const user = db.users.find((item) => item.id === session.userId);
  if (!user) {
    userSessions.delete(token);
    revokePersistentUserSession(token);
    clearUserAuthCookie(req, res);
    return res.status(401).json({ error: '账号不存在，请重新登录' });
  }

  if (user.isBlocked) {
    userSessions.delete(token);
    revokePersistentUserSession(token);
    clearUserAuthCookie(req, res);
    return res.status(403).json({ error: '账号已被限制，请联系管理员' });
  }

  req.user = user;
  req.socialDb = db;
  req.userToken = token;
  req.userSession = session;
  markUserActive(user.id);
  next();
}

function generateZongchuanId(users) {
  const used = new Set(users.map((user) => String(user.zongchuanId)));
  if (users.length === 0) return '12345';

  for (let attempt = 0; attempt < 2000; attempt += 1) {
    const id = String(10000 + Math.floor(Math.random() * 90000));
    if (id !== '12345' && !used.has(id)) return id;
  }

  for (let id = 10000; id <= 99999; id += 1) {
    const text = String(id);
    if (text !== '12345' && !used.has(text)) return text;
  }

  throw new Error('No available Zongchuan ID');
}

function findUserByQuery(users, query) {
  const text = String(query || '').trim().toLowerCase();
  if (!text) return null;
  return users.find((user) => (
    normalizeEmail(user.email) === text ||
    String(user.zongchuanId) === text ||
    String(user.id) === text
  ));
}

function areFriends(db, userA, userB) {
  return db.friendships.some((friendship) => {
    const ids = Array.isArray(friendship.userIds) ? friendship.userIds : [];
    return ids.includes(userA) && ids.includes(userB);
  });
}

function getFriendStatus(db, currentUserId, targetUserId) {
  if (areFriends(db, currentUserId, targetUserId)) return 'friend';
  const pending = db.friendRequests.find((request) => (
    request.status === 'pending' &&
    ((request.fromUserId === currentUserId && request.toUserId === targetUserId) ||
      (request.fromUserId === targetUserId && request.toUserId === currentUserId))
  ));
  if (!pending) return 'none';
  return pending.fromUserId === currentUserId ? 'pending_sent' : 'pending_received';
}

function getFriendsForUser(db, userId) {
  const friendIds = db.friendships
    .filter((friendship) => Array.isArray(friendship.userIds) && friendship.userIds.includes(userId))
    .map((friendship) => friendship.userIds.find((id) => id !== userId))
    .filter(Boolean);

  return friendIds
    .map((id) => db.users.find((user) => user.id === id))
    .filter(Boolean)
    .map(publicUser);
}

function cleanupCalls(db) {
  const now = Date.now();
  const before = Array.isArray(db.calls) ? db.calls : [];
  db.calls = before.filter((call) => {
    const updatedAt = new Date(call.updatedAt || call.createdAt || 0).getTime();
    if (!updatedAt) return false;
    if (call.status === 'ended') return now - updatedAt < 24 * 60 * 60 * 1000;
    return now - updatedAt < 2 * 60 * 60 * 1000;
  });
  return db.calls.length !== before.length;
}

function isCallParticipant(call, userId) {
  return call && (call.fromUserId === userId || call.toUserId === userId);
}

function isGroupMember(group, userId) {
  return group && Array.isArray(group.memberIds) && group.memberIds.includes(userId);
}

function publicGroup(group, db) {
  if (!group) return null;
  return {
    id: group.id,
    name: group.name,
    creatorId: group.creatorId,
    memberIds: group.memberIds || [],
    members: (group.memberIds || [])
      .map((id) => db.users.find((u) => u.id === id))
      .filter(Boolean)
      .map(publicUser),
    createdAt: group.createdAt,
    updatedAt: group.updatedAt || group.createdAt,
  };
}

function publicGroupMessage(message, db) {
  if (!message) return null;
  return {
    id: message.id,
    groupId: message.groupId,
    fromUserId: message.fromUserId,
    fromUser: publicUser(db.users.find((u) => u.id === message.fromUserId)),
    text: message.text || '',
    type: message.type || 'text',
    attachment: publicAttachment(message.attachment),
    createdAt: message.createdAt,
    updatedAt: messageStamp(message),
    editedAt: message.editedAt || null,
    deletedAt: message.deletedAt || null,
    forwardedFrom: message.forwardedFrom || null,
    replyTo: publicReplyTo(message, db),
    reactions: publicReactions(message),
  };
}

function publicCall(call, db, userId) {
  if (!call || !isCallParticipant(call, userId)) return null;
  const otherUserId = call.fromUserId === userId ? call.toUserId : call.fromUserId;
  return {
    id: call.id,
    type: call.type,
    status: call.status,
    fromUserId: call.fromUserId,
    toUserId: call.toUserId,
    role: call.fromUserId === userId ? 'caller' : 'callee',
    otherUser: publicUser(db.users.find((user) => user.id === otherUserId)),
    offer: call.offer || null,
    answer: call.answer || null,
    iceCandidates: Array.isArray(call.iceCandidates) ? call.iceCandidates : [],
    createdAt: call.createdAt,
    updatedAt: call.updatedAt,
    endedAt: call.endedAt || null,
    endedBy: call.endedBy || null,
  };
}

function cleanupOAuthStates() {
  const now = Date.now();
  for (const [state, value] of oauthStates.entries()) {
    if (!value || value.expiresAt <= now) oauthStates.delete(state);
  }
}

function getOAuthConfig(provider, req) {
  const origin = getRequestOrigin(req);
  // 端点默认写死成各家官方地址；留出环境变量覆盖，是为了能用一个假的授权服务器
  // 把「授权 → 回调 → 签发交接码 → 换 Cookie」这条链路完整跑一遍做自动化测试。
  // 生产环境不设这些变量，行为和以前完全一致。
  const ep = (name, fallback) => process.env[`OAUTH_${provider.toUpperCase()}_${name}`] || fallback;
  if (provider === 'google') {
    return {
      provider,
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
      redirectUri: process.env.GOOGLE_REDIRECT_URI || `${origin}/api/auth/oauth/google/callback`,
      authUrl: ep('AUTH_URL', 'https://accounts.google.com/o/oauth2/v2/auth'),
      tokenUrl: ep('TOKEN_URL', 'https://oauth2.googleapis.com/token'),
      userInfoUrl: ep('USERINFO_URL', 'https://www.googleapis.com/oauth2/v3/userinfo'),
      scope: 'openid email profile',
    };
  }

  if (provider === 'github') {
    return {
      provider,
      clientId: process.env.GITHUB_CLIENT_ID || '',
      clientSecret: process.env.GITHUB_CLIENT_SECRET || '',
      redirectUri: process.env.GITHUB_REDIRECT_URI || `${origin}/api/auth/oauth/github/callback`,
      authUrl: ep('AUTH_URL', 'https://github.com/login/oauth/authorize'),
      tokenUrl: ep('TOKEN_URL', 'https://github.com/login/oauth/access_token'),
      userInfoUrl: ep('USERINFO_URL', 'https://api.github.com/user'),
      emailUrl: ep('EMAIL_URL', 'https://api.github.com/user/emails'),
      scope: 'read:user user:email',
    };
  }

  return null;
}

function createOAuthState(provider, options = {}) {
  cleanupOAuthStates();
  const state = randomBytes(24).toString('hex');
  oauthStates.set(state, {
    provider,
    // APP 发起的要走深度链接交接，网页发起的照常跳回页面
    client: options.client === 'app' ? 'app' : 'web',
    challenge: String(options.challenge || ''),
    expiresAt: Date.now() + 10 * 60 * 1000,
  });
  return state;
}

function consumeOAuthState(provider, state) {
  cleanupOAuthStates();
  const item = oauthStates.get(state);
  if (!item || item.provider !== provider) return null;
  oauthStates.delete(state);
  return item;   // 回调要靠它判断是网页还是 APP 发起的
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, options);
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!response.ok) {
    throw new Error(data.error_description || data.error || `HTTP ${response.status}`);
  }
  return data;
}

function makeNicknameFromEmail(email) {
  const name = String(email || '').split('@')[0] || '枞川用户';
  return name.slice(0, 24);
}

// id -> 前缀（"qianqiao" -> "钱桥"）。名单见 data/townPrefixes.json。
const TOWN_PREFIXES = (() => {
  try {
    const raw = JSON.parse(fs.readFileSync(TOWN_PREFIX_FILE, 'utf8'));
    const towns = Array.isArray(raw?.towns) ? raw.towns : [];
    return new Map(towns.filter((t) => t?.id && t?.prefix).map((t) => [String(t.id), String(t.prefix)]));
  } catch (err) {
    console.error(`乡镇名单读取失败，昵称前缀校验暂时停用：${TOWN_PREFIX_FILE}`, err);
    return new Map();
  }
})();

const NICKNAME_BODY_MAX = 12;

/**
 * 昵称统一存成「乡镇-正文」（如 钱桥-张三）。前缀只能来自 data/townPrefixes.json，
 * 由用户在下拉里挑，不接受自己敲进来的两个字，所以这里认的是 townId 而不是前缀文本。
 * 返回 { nickname, townId, town } 或 { error }。
 */
function buildTownNickname(townId, rawNickname) {
  const body = String(rawNickname ?? '').trim();
  if (!body) return { error: '请设置昵称' };
  // 𠙶山 这类名字是 UTF-16 代理对，按码点数才是用户看到的字数
  if ([...body].length > NICKNAME_BODY_MAX) return { error: `昵称最多 ${NICKNAME_BODY_MAX} 个字` };
  if (body.includes('-')) return { error: '昵称里不能包含“-”，前缀会自动加上' };

  if (!TOWN_PREFIXES.size) {
    // 名单文件缺失属于部署事故（上面已经报错）。这里放行而不是拦死，
    // 否则一个数据文件没上传就会导致全站没法注册。
    return { nickname: body, townId: null, town: null };
  }

  const prefix = TOWN_PREFIXES.get(String(townId || ''));
  if (!prefix) return { error: '请选择所在乡镇' };
  return { nickname: `${prefix}-${body}`, townId: String(townId), town: prefix };
}

function upsertOAuthUser(provider, profile) {
  const email = normalizeEmail(profile.email);
  if (!isValidEmail(email)) {
    throw new Error('第三方账号没有返回可用邮箱');
  }

  const db = readSocialDb();
  cleanupEmailVerifications(db);
  const now = new Date().toISOString();
  const providerId = String(profile.providerId || profile.sub || profile.id || '');

  /*
   * 同一邮箱可能有多个账号，得挑一个确定的：
   *   1. 先找已经绑过这个第三方账号（provider + providerId 都对得上）的 —— 那就是本人上次登的那个
   *   2. 否则取最早创建的那个，行为稳定可预期
   * 不这么排的话，同邮箱多账号时每次第三方登录可能落到不同账号上。
   */
  const sameEmail = db.users
    .filter((item) => normalizeEmail(item.email) === email)
    .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));

  let user = sameEmail.find((item) => (
    providerId && String(item.providers?.[provider]?.id || '') === providerId
  )) || sameEmail[0];
  const providers = user?.providers && typeof user.providers === 'object' ? user.providers : {};

  if (user) {
    if (user.isBlocked) {
      throw new Error('账号已被限制，请联系管理员');
    }
    user.nickname = trimString(user.nickname, 24) || trimString(profile.name, 24) || makeNicknameFromEmail(email);
    // 头像和昵称同理：用户自己设过就不能被第三方登录顶掉，否则每次 Google/GitHub 登录
    // 都会把自定义头像换回provider那张。avatarUpdatedAt 是改头像时打的标记，
    // 老账号可能没有，所以再认一次已经存到本地的头像文件。
    const keepsOwnAvatar = Boolean(user.avatarUpdatedAt) || Boolean(avatarFileFromUrl(user.avatarUrl));
    if (!keepsOwnAvatar) {
      user.avatarUrl = trimString(profile.avatarUrl, 500) || user.avatarUrl || null;
    }
    user.provider = user.provider || provider;
    user.providers = {
      ...providers,
      [provider]: {
        id: providerId,
        linkedAt: providers[provider]?.linkedAt || now,
        email,
      },
    };
    user.updatedAt = now;
    user.lastLoginAt = now;
  } else {
    user = {
      id: randomUUID(),
      email,
      nickname: trimString(profile.name, 24) || makeNicknameFromEmail(email),
      zongchuanId: generateZongchuanId(db.users),
      passwordHash: null,
      provider,
      providers: {
        [provider]: {
          id: providerId,
          linkedAt: now,
          email,
        },
      },
      avatarUrl: trimString(profile.avatarUrl, 500),
      emailVerified: true,
      emailVerifiedAt: now,
      isBlocked: false,
      isVip: false,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    };
    db.users.push(user);
  }

  writeSocialDb(db);
  return user;
}

function sendOAuthSuccess(req, res, token, expiresAt) {
  // 登录态只靠 HttpOnly Cookie。这里以前还会把 token 抄进 localStorage/sessionStorage，
  // 那等于把 HttpOnly 白设了 —— 已去掉。跳转地址也从旧的哈希路由 /#/home 改成 /。
  setUserAuthCookie(req, res, token, expiresAt);
  res.set('Cache-Control', 'no-store');
  res.type('html').send(`<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>登录成功</title>
<meta http-equiv="refresh" content="0; url=/"></head>
<body>
<script>window.location.replace('/');</script>
<noscript>登录成功，<a href="/">点这里回首页</a>。</noscript>
</body>
</html>`);
}

/**
 * APP 版收尾：跳 zongyang://auth?code=xxx 把安卓 APP 唤回前台。
 *
 * 这一步跑在系统浏览器里，所以不设 Cookie —— 设了也进不了 APP 的 WebView。
 * 页面上留一个可点的链接和说明：有的浏览器不会自动执行 scheme 跳转，
 * 或者用户把 APP 卸了，总得让他知道发生了什么。
 */
function sendOAuthAppHandoff(res, handoffCode) {
  const deepLink = `zongyang://auth?code=${encodeURIComponent(handoffCode)}`;
  res.set('Cache-Control', 'no-store');
  res.type('html').send(`<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>登录成功，正在返回 APP</title>
<style>
 body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;
      background:#1b4332;color:#f5f0e8;font-family:system-ui,-apple-system,"Noto Sans SC",sans-serif;text-align:center}
 .box{padding:32px 24px;max-width:340px}
 h1{font-size:20px;margin:0 0 12px}
 p{font-size:14px;line-height:1.8;opacity:.75;margin:0 0 20px}
 a.btn{display:inline-block;background:#52b788;color:#0a1f14;text-decoration:none;
       padding:12px 28px;border-radius:999px;font-weight:800;font-size:15px}
 a.alt{display:block;margin-top:18px;color:#f5f0e8;opacity:.5;font-size:13px}
</style></head>
<body>
<div class="box">
  <h1>登录成功</h1>
  <p>正在返回「遇见枞阳」APP…<br>没有自动跳转的话，点下面的按钮。</p>
  <a class="btn" href="${deepLink}">返回 APP</a>
  <a class="alt" href="/">或者留在网页版</a>
</div>
<script>window.location.replace(${JSON.stringify(deepLink)});</script>
</body>
</html>`);
}

function firstNonEmpty(...values) {
  for (const value of values) {
    const text = trimString(value);
    if (text && text !== '-') return text;
  }
  return null;
}

function uniqueJoin(parts) {
  const seen = new Set();
  return parts
    .map((part) => trimString(part, 120))
    .filter(Boolean)
    .filter((part) => {
      if (seen.has(part)) return false;
      seen.add(part);
      return true;
    })
    .join(' ');
}

function loadAndroidDeviceCatalog() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DEVICE_MAP_FILE, 'utf8'));
    const models = parsed?.models && typeof parsed.models === 'object' ? parsed.models : {};
    console.log(`Loaded Android device catalog: ${Object.keys(models).length} keys`);
    return models;
  } catch (err) {
    console.warn(`Android device catalog not loaded from ${DEVICE_MAP_FILE}: ${err.message}`);
    return {};
  }
}

function normalizeDeviceLookupKey(value) {
  const text = trimString(value, 120);
  if (!text) return null;
  const key = text.replace(/^"+|"+$/g, '').trim();
  if (!key || key === '-') return null;
  return key.toUpperCase();
}

function lookupAndroidDevice(...values) {
  for (const value of values) {
    const key = normalizeDeviceLookupKey(value);
    if (!key) continue;
    const entry = androidDeviceCatalog[key];
    if (entry) {
      return {
        ...entry,
        lookupKey: key,
        displayName: firstNonEmpty(entry.displayName, uniqueJoin([entry.brand, entry.name]), entry.name, entry.model),
      };
    }
  }
  return null;
}

function normalizeIp(value) {
  if (!value) return '';
  let ip = String(value).split(',')[0].trim();
  if (!ip) return '';

  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (ip === '::1') return '127.0.0.1';

  const bracketedIpv6 = ip.match(/^\[([^\]]+)\](?::\d+)?$/);
  if (bracketedIpv6) return bracketedIpv6[1];

  const ipv4WithPort = ip.match(/^(\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?$/);
  if (ipv4WithPort) return ipv4WithPort[1];

  return ip;
}

/**
 * 取访客真实 IP。
 *
 * 以前这里按顺序采信 cf-connecting-ip / true-client-ip / x-real-ip / x-client-ip /
 * x-forwarded-for —— 这些全是请求方自己就能填的头。配合源站 IP 可直连（当时 3001
 * 和 80 都对公网开着），攻击者每次请求换一个伪造 IP，基于 IP 的限流就完全失效：
 * 登录、注册、发帖的频率限制等于不存在。
 *
 * 现在只认 x-real-ip，而且它由我们自己的 nginx 写入：
 * nginx 侧配了 set_real_ip_from <Cloudflare 网段> + real_ip_header CF-Connecting-IP，
 * 只有确实来自 Cloudflare 的连接，CF-Connecting-IP 才会被解析成 $remote_addr，
 * 再由 proxy_set_header X-Real-IP $remote_addr 传下来。伪造这个头的直连请求，
 * 在 nginx 那一层就已经被还原成它自己的真实来源了。
 * 见 deploy/nginx-cloudflare-realip.conf。
 */
function getClientIp(req) {
  const candidates = [
    getHeader(req, 'x-real-ip'),   // 由本站 nginx 写入，可信
    req.ip,                        // Express 按 trust proxy 解析
    req.socket?.remoteAddress,
  ];

  for (const candidate of candidates) {
    const ip = normalizeIp(candidate);
    if (ip) return ip;
  }

  return UNKNOWN;
}

function isPrivateIp(ip) {
  const cleanIp = normalizeIp(ip).toLowerCase();
  if (!cleanIp || cleanIp === 'unknown' || cleanIp === 'localhost') return true;

  if (cleanIp.includes(':')) {
    return (
      cleanIp === '::1' ||
      cleanIp.startsWith('fc') ||
      cleanIp.startsWith('fd') ||
      cleanIp.startsWith('fe80:')
    );
  }

  const parts = cleanIp.split('.').map(Number);
  if (parts.length !== 4 || parts.some((part) => Number.isNaN(part))) return false;

  return (
    parts[0] === 10 ||
    parts[0] === 127 ||
    (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
    (parts[0] === 192 && parts[1] === 168) ||
    (parts[0] === 169 && parts[1] === 254)
  );
}

function withTimeout(ms) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);
  return { controller, timeout };
}

/* ── IP 定位 ──────────────────────────────────────────────────────────────
   只用 ip-api 一家时，国内移动网络经常整省错位。实测 2409:8a30::/32 段里
   一台在铜陵枞阳的手机（同一条记录的 GPS 实测点在枞阳县）：
     ip-api.com  → 广东 广州市      ✗
     ipwho.is    → 安徽 (Hefei)     ✓ 省对
     ipapi.co    → 安徽 (Hefei)     ✓ 省对
   所以按 IP 版本调换优先级，并让三家互为兜底 —— 任何一家超时/限流/返回失败
   都不再直接落成「未知城市」。国内 IPv6 段几家给的「市」其实都是省会兜底值，
   不可信，统一降级到省级并在记录里标出精度，前台不再假装知道是哪个市。   */

const IP_NEGATIVE_CACHE_TTL_MS = 10 * 60 * 1000;
const IP_LOOKUP_TIMEOUT_MS = Number(process.env.IP_LOOKUP_TIMEOUT_MS || 5000);

const EN_TO_CN_COUNTRY = {
  China: '中国', 'United States': '美国', Japan: '日本', 'South Korea': '韩国',
  Singapore: '新加坡', 'Hong Kong': '中国香港', Taiwan: '中国台湾', Macao: '中国澳门',
  'United Kingdom': '英国', Germany: '德国', France: '法国', Canada: '加拿大',
  Australia: '澳大利亚', Russia: '俄罗斯', India: '印度', Netherlands: '荷兰',
  Malaysia: '马来西亚', Thailand: '泰国', Vietnam: '越南',
};

const EN_TO_CN_PROVINCE = {
  Anhui: '安徽', Beijing: '北京', Chongqing: '重庆', Fujian: '福建', Gansu: '甘肃',
  Guangdong: '广东', Guangxi: '广西', Guizhou: '贵州', Hainan: '海南', Hebei: '河北',
  Heilongjiang: '黑龙江', Henan: '河南', Hubei: '湖北', Hunan: '湖南',
  'Inner Mongolia': '内蒙古', 'Nei Mongol': '内蒙古', Jiangsu: '江苏', Jiangxi: '江西',
  Jilin: '吉林', Liaoning: '辽宁', Ningxia: '宁夏', Qinghai: '青海', Shaanxi: '陕西',
  Shandong: '山东', Shanghai: '上海', Shanxi: '山西', Sichuan: '四川', Tianjin: '天津',
  Tibet: '西藏', Xizang: '西藏', Xinjiang: '新疆', Yunnan: '云南', Zhejiang: '浙江',
  'Hong Kong': '香港', Macau: '澳门', Taiwan: '台湾',
};

const EN_TO_CN_CITY = {
  Hefei: '合肥市', Wuhu: '芜湖市', Bengbu: '蚌埠市', Anqing: '安庆市', Tongling: '铜陵市',
  Beijing: '北京市', Shanghai: '上海市', Guangzhou: '广州市', Shenzhen: '深圳市',
  Hangzhou: '杭州市', Nanjing: '南京市', Suzhou: '苏州市', Wuhan: '武汉市',
  Chengdu: '成都市', Chongqing: '重庆市', Tianjin: '天津市', Xian: '西安市',
  "Xi'an": '西安市', Zhengzhou: '郑州市', Jinan: '济南市', Qingdao: '青岛市',
  Changsha: '长沙市', Fuzhou: '福州市', Xiamen: '厦门市', Kunming: '昆明市',
  Shenyang: '沈阳市', Harbin: '哈尔滨市', Dalian: '大连市', Ningbo: '宁波市',
  'Los Angeles': '洛杉矶', 'San Jose': '圣何塞', 'New York': '纽约',
};

// ipwho.is / ipapi.co 返回英文地名（"Anhui Sheng" / "Hefei"），查表转中文，查不到就原样保留
function toChinesePlace(value, dict) {
  const raw = String(value || '').trim().replace(/\s+(Sheng|Shi|Province|City)$/i, '');
  if (!raw) return '';
  return dict[raw] || raw;
}

async function lookupViaIpApi(ip, signal) {
  const fields = 'status,message,country,countryCode,regionName,city,zip,lat,lon,timezone,isp,org,as,query';
  const response = await fetch(
    `http://ip-api.com/json/${encodeURIComponent(ip)}?lang=zh-CN&fields=${fields}`,
    { signal }
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  if (data.status !== 'success') throw new Error(data.message || 'lookup failed');
  return {
    provider: 'ip-api.com',
    country: data.country || '',
    countryCode: data.countryCode || '',
    region: data.regionName || '',
    city: data.city || '',
    lat: toFiniteNumber(data.lat),
    lng: toFiniteNumber(data.lon),
    isp: data.isp || '',
    org: data.org || '',
    as: data.as || '',
    timezone: data.timezone || '',
    zip: data.zip || '',
    query: data.query || ip,
  };
}

async function lookupViaIpWhoIs(ip, signal) {
  const response = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  if (data.success === false) throw new Error(data.message || 'lookup failed');
  const connection = data.connection || {};
  return {
    provider: 'ipwho.is',
    country: EN_TO_CN_COUNTRY[data.country] || data.country || '',
    countryCode: data.country_code || '',
    region: toChinesePlace(data.region, EN_TO_CN_PROVINCE),
    city: toChinesePlace(data.city, EN_TO_CN_CITY),
    lat: toFiniteNumber(data.latitude),
    lng: toFiniteNumber(data.longitude),
    isp: connection.isp || connection.org || '',
    org: connection.org || '',
    as: connection.asn ? `AS${connection.asn} ${connection.org || ''}`.trim() : '',
    timezone: data.timezone?.id || '',
    zip: data.postal || '',
    query: data.ip || ip,
  };
}

async function lookupViaIpApiCo(ip, signal) {
  const response = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/json/`, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  if (data.error) throw new Error(data.reason || 'lookup failed');
  return {
    provider: 'ipapi.co',
    country: EN_TO_CN_COUNTRY[data.country_name] || data.country_name || '',
    countryCode: data.country_code || '',
    region: toChinesePlace(data.region, EN_TO_CN_PROVINCE),
    city: toChinesePlace(data.city, EN_TO_CN_CITY),
    lat: toFiniteNumber(data.latitude),
    lng: toFiniteNumber(data.longitude),
    isp: data.org || '',
    org: data.org || '',
    as: data.asn ? `${data.asn} ${data.org || ''}`.trim() : '',
    timezone: data.timezone || '',
    zip: data.postal || '',
    query: data.ip || ip,
  };
}

function shapeIpResult(raw, isIpv6) {
  const isChina = raw.countryCode === 'CN' || raw.country === '中国';
  let accuracy = 'city';
  if (!raw.region && !raw.city) accuracy = 'country';
  // 国内 IPv6：几家给的「市」都是省会兜底，只认到省
  else if (isChina && isIpv6) accuracy = 'province';

  const cityText = accuracy === 'province'
    ? uniqueJoin([raw.region])
    : uniqueJoin([raw.region, raw.city]);
  const countryPrefix = raw.country && raw.country !== '中国' ? `[${raw.country}] ` : '';

  return {
    ipCity: `${countryPrefix}${cityText || raw.country || UNKNOWN}`.trim(),
    ipCountry: raw.country || UNKNOWN,
    ipRegion: raw.region || UNKNOWN,
    ipDistrict: '-',
    ipCityRaw: raw.city || '-',
    ipIsp: raw.isp || UNKNOWN,
    ipOrg: raw.org || '-',
    ipAs: raw.as || '-',
    ipTimezone: raw.timezone || '-',
    ipLat: raw.lat,
    ipLng: raw.lng,
    ipZip: raw.zip || '-',
    ipQuery: raw.query || '',
    ipAccuracy: accuracy,
    ipSource: raw.provider,
  };
}

async function getIpFullInfo(ip) {
  const cleanIp = normalizeIp(ip);

  if (isPrivateIp(cleanIp)) {
    return {
      ipCity: '本机/内网',
      ipCountry: '-',
      ipRegion: '-',
      ipDistrict: '-',
      ipCityRaw: '-',
      ipIsp: '-',
      ipOrg: '-',
      ipAs: '-',
      ipTimezone: '-',
      ipLat: null,
      ipLng: null,
      ipZip: '-',
      ipAccuracy: 'local',
      ipSource: '-',
    };
  }

  const cached = ipCache.get(cleanIp);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const isIpv6 = cleanIp.includes(':');
  // v6 段 ip-api 实测整省错位，排到最后；v4 上它的中文字段最全，排第一
  //
  // ⚠️ 隐私取舍：ip-api 免费版只有明文 HTTP，也就是说访客 IP 是不加密发出去的。
  // 但它是三家里唯一返回中文地名的（另两家给 "Jiangsu Sheng / Nanjing"），
  // 换掉之后后台的访客列表会变成一片英文。
  // 想优先保隐私就在 .env 里设 IP_LOOKUP_HTTPS_ONLY=true —— 只用 HTTPS 的那两家，
  // 代价是地名变英文。默认保持原样（中文可读性优先）。
  const chain = HTTPS_ONLY_IP_LOOKUP
    ? [lookupViaIpWhoIs, lookupViaIpApiCo]
    : isIpv6
      ? [lookupViaIpWhoIs, lookupViaIpApiCo, lookupViaIpApi]
      : [lookupViaIpApi, lookupViaIpWhoIs, lookupViaIpApiCo];

  const failures = [];
  for (const lookup of chain) {
    const { controller, timeout } = withTimeout(IP_LOOKUP_TIMEOUT_MS);
    try {
      const raw = await lookup(cleanIp, controller.signal);
      const result = shapeIpResult(raw, isIpv6);
      ipCache.set(cleanIp, { value: result, expiresAt: Date.now() + IP_CACHE_TTL_MS });
      return result;
    } catch (err) {
      failures.push(`${lookup.name}: ${err.message}`);
    } finally {
      clearTimeout(timeout);
    }
  }

  console.error('IP resolution failed:', cleanIp, failures.join(' | '));
  const fallback = {
    ipCity: '未知城市',
    ipCountry: UNKNOWN,
    ipRegion: UNKNOWN,
    ipDistrict: '-',
    ipCityRaw: '-',
    ipIsp: UNKNOWN,
    ipOrg: '-',
    ipAs: '-',
    ipTimezone: '-',
    ipLat: null,
    ipLng: null,
    ipZip: '-',
    ipAccuracy: 'none',
    ipSource: '-',
    ipLookupError: failures.join(' | '),
  };
  // 失败结果只短暂缓存，避免一次网络抖动把这个 IP 钉死 12 小时
  ipCache.set(cleanIp, { value: fallback, expiresAt: Date.now() + IP_NEGATIVE_CACHE_TTL_MS });
  return fallback;
}

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function hasValidCoordinates(lat, lng) {
  return lat !== null && lng !== null && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

function reverseCacheKey(lat, lng) {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

async function reverseGeocode(lat, lng, fallbackCity = null) {
  if (!hasValidCoordinates(lat, lng)) return {};

  const key = reverseCacheKey(lat, lng);
  const cached = reverseGeoCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const { controller, timeout } = withTimeout(6000);
  try {
    const url = new URL('https://nominatim.openstreetmap.org/reverse');
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('lat', String(lat));
    url.searchParams.set('lon', String(lng));
    url.searchParams.set('zoom', '16');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('accept-language', 'zh-CN,zh,en');

    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ZongyangHometown/1.0 visitor-analytics',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.7',
      },
    });

    if (!response.ok) throw new Error(`reverse geocode HTTP ${response.status}`);

    const data = await response.json();
    const address = data?.address || {};
    const province = firstNonEmpty(address.province, address.state, address.region);
    const city = firstNonEmpty(
      address.city,
      address.town,
      address.municipality,
      address.county,
      address.state_district,
      province,
      fallbackCity
    );
    const district = firstNonEmpty(
      address.city_district,
      address.district,
      address.county,
      address.borough,
      address.suburb,
      address.town,
      address.village
    );
    const street = uniqueJoin([
      address.neighbourhood,
      address.road,
      address.pedestrian,
      address.house_number,
    ]);
    const gpsCity = uniqueJoin([province, city, district]) || fallbackCity || UNKNOWN;
    const gpsFullAddress =
      trimString(data?.display_name, 1000) ||
      uniqueJoin([province, city, district, street]) ||
      fallbackCity ||
      null;

    const result = {
      gpsCountry: firstNonEmpty(address.country),
      gpsProvince: province,
      gpsCity,
      gpsDistrict: district,
      gpsStreet: street || null,
      gpsPostcode: firstNonEmpty(address.postcode),
      gpsFullAddress,
      gpsOsmType: data?.osm_type || null,
      gpsOsmId: data?.osm_id || null,
    };

    reverseGeoCache.set(key, { value: result, expiresAt: Date.now() + REVERSE_CACHE_TTL_MS });
    return result;
  } catch (err) {
    console.error('GPS reverse geocode failed:', lat, lng, err.message);
    return {
      gpsCity: fallbackCity || UNKNOWN,
      gpsDistrict: null,
      gpsFullAddress: fallbackCity || null,
    };
  } finally {
    clearTimeout(timeout);
  }
}

function parseDevice(userAgent) {
  const parsed = new UAParser(userAgent).getResult();
  const detected = deviceDetector.parse(userAgent) || {};
  const detectedDevice = detected.device || {};
  const detectedClient = detected.client || {};
  const detectedOs = detected.os || {};

  return {
    deviceType: detectedDevice.type || parsed.device?.type || (/\bMobile\b/i.test(userAgent) ? 'mobile' : 'desktop'),
    deviceVendor: firstNonEmpty(detectedDevice.brand, parsed.device?.vendor),
    deviceModel: firstNonEmpty(detectedDevice.model, parsed.device?.model),
    osName: firstNonEmpty(detectedOs.name, parsed.os?.name),
    osVersion: firstNonEmpty(detectedOs.version, parsed.os?.version),
    browserName: firstNonEmpty(detectedClient.name, parsed.browser?.name),
    browserVersion: firstNonEmpty(detectedClient.version, parsed.browser?.version),
    browserMajor: parsed.browser?.major || null,
    engineName: firstNonEmpty(detectedClient.engine, parsed.engine?.name),
    engineVersion: firstNonEmpty(detectedClient.engineVersion, parsed.engine?.version),
    cpuArchitecture: parsed.cpu?.architecture || null,
  };
}

function getRequestOrigin(req) {
  const host = getHeader(req, 'host');
  const proto = firstNonEmpty(getHeader(req, 'x-forwarded-proto'), req.protocol, 'http');
  return host ? `${proto}://${host}` : '';
}

function getFullUrl(req) {
  const origin = getRequestOrigin(req);
  return origin ? `${origin}${req.originalUrl || req.url || ''}` : req.originalUrl || req.url || '';
}

function isSameHostUrl(candidateUrl, req) {
  if (!candidateUrl) return false;
  try {
    const parsed = new URL(candidateUrl, getRequestOrigin(req) || 'http://localhost');
    const host = getHeader(req, 'host');
    return Boolean(host && parsed.host === host);
  } catch {
    return false;
  }
}

function getReferrerInfo(req, frontendReferrer) {
  const httpReferer = firstNonEmpty(getHeader(req, 'referer'), getHeader(req, 'referrer'));
  const frontend = firstNonEmpty(frontendReferrer);
  const externalReferrer = firstNonEmpty(frontend, isSameHostUrl(httpReferer, req) ? null : httpReferer);

  return {
    referer: externalReferrer || DIRECT_VISIT,
    externalReferrer: externalReferrer || null,
    requestReferer: httpReferer || null,
  };
}

function getRequestMeta(req, frontendReferrer) {
  const referrer = getReferrerInfo(req, frontendReferrer);
  return {
    ...referrer,
    host: getHeader(req, 'host') || null,
    origin: getHeader(req, 'origin') || null,
    pageUrl: getFullUrl(req),
    requestPath: req.originalUrl || req.url || null,
    method: req.method,
    acceptLanguage: getHeader(req, 'accept-language') || null,
    accept: trimString(getHeader(req, 'accept'), 500),
    cfCountry: getHeader(req, 'cf-ipcountry') || null,
    cfRay: getHeader(req, 'cf-ray') || null,
    forwardedFor: getHeader(req, 'x-forwarded-for') || null,
    forwardedProto: getHeader(req, 'x-forwarded-proto') || null,
    secChUa: getHeader(req, 'sec-ch-ua') || null,
    secChUaMobile: getHeader(req, 'sec-ch-ua-mobile') || null,
    secChUaPlatform: getHeader(req, 'sec-ch-ua-platform') || null,
    secChUaPlatformVersion: getHeader(req, 'sec-ch-ua-platform-version') || null,
    secChUaModel: getHeader(req, 'sec-ch-ua-model') || null,
    secChUaArch: getHeader(req, 'sec-ch-ua-arch') || null,
    secChUaBitness: getHeader(req, 'sec-ch-ua-bitness') || null,
    secChUaFullVersionList: getHeader(req, 'sec-ch-ua-full-version-list') || null,
    vercelCountry: getHeader(req, 'x-vercel-ip-country') || null,
    vercelRegion: getHeader(req, 'x-vercel-ip-country-region') || null,
    vercelCity: getHeader(req, 'x-vercel-ip-city') || null,
  };
}

async function buildVisitorRecord(req, body = {}, options = {}) {
  const normalizedType = options.type || body.type || (body.lat && body.lng ? 'measure' : 'visit');
  const source = options.source || 'frontend-track';
  const lat = toFiniteNumber(body.lat);
  const lng = toFiniteNumber(body.lng);
  const ip = getClientIp(req);
  const userAgent = getHeader(req, 'user-agent') || UNKNOWN;
  const timestamp = new Date().toISOString();
  const frontendCity = firstNonEmpty(body.city);

  const [ipInfo, gpsInfo] = await Promise.all([
    getIpFullInfo(ip),
    normalizedType === 'measure' && hasValidCoordinates(lat, lng)
      ? reverseGeocode(lat, lng, frontendCity)
      : Promise.resolve({}),
  ]);

  const requestMeta = getRequestMeta(req, body.referrer);
  const deviceInfo = parseDevice(userAgent);
  const clientModel = firstNonEmpty(body.uaModel, requestMeta.secChUaModel, deviceInfo.deviceModel);
  const clientPlatformVersion = firstNonEmpty(body.uaPlatformVersion, requestMeta.secChUaPlatformVersion);
  const deviceCatalogEntry = lookupAndroidDevice(clientModel, deviceInfo.deviceModel, body.uaModel, requestMeta.secChUaModel);
  const resolvedDeviceModel = firstNonEmpty(deviceCatalogEntry?.model, clientModel, deviceInfo.deviceModel);
  const resolvedDeviceVendor = firstNonEmpty(deviceCatalogEntry?.brand, deviceInfo.deviceVendor);

  return {
    id: `${Date.now()}-${randomUUID().slice(0, 8)}`,
    type: normalizedType,
    source,
    sources: [source],
    timestamp,
    lastSeenAt: timestamp,
    hitCount: 1,

    ip,
    userAgent,
    ...deviceInfo,
    deviceModel: resolvedDeviceModel,
    deviceModelCode: resolvedDeviceModel,
    deviceVendor: resolvedDeviceVendor,
    deviceMarketingName: deviceCatalogEntry?.name || null,
    deviceDisplayName: deviceCatalogEntry?.displayName || null,
    deviceCatalogDevice: deviceCatalogEntry?.device || null,
    deviceCatalogKey: deviceCatalogEntry?.lookupKey || null,
    deviceModelSource: deviceCatalogEntry ? 'Google Play supported devices' : (body.uaModel ? 'Client Hints' : (deviceInfo.deviceModel ? 'User-Agent' : null)),
    uaModel: firstNonEmpty(body.uaModel, requestMeta.secChUaModel),
    uaPlatformVersion: clientPlatformVersion,
    uaArchitecture: firstNonEmpty(body.uaArchitecture, requestMeta.secChUaArch),
    uaBitness: firstNonEmpty(body.uaBitness, requestMeta.secChUaBitness),
    uaBrands: body.uaBrands || null,
    uaFullVersion: body.uaFullVersion || null,
    uaFullVersionList: body.uaFullVersionList || requestMeta.secChUaFullVersionList || null,
    uaMobile: body.uaMobile ?? null,
    uaWow64: body.uaWow64 ?? null,

    ipCity: ipInfo.ipCity,
    ipCountry: ipInfo.ipCountry,
    ipRegion: ipInfo.ipRegion,
    ipDistrict: ipInfo.ipDistrict,
    ipIsp: ipInfo.ipIsp,
    ipOrg: ipInfo.ipOrg,
    ipAs: ipInfo.ipAs,
    ipTimezone: ipInfo.ipTimezone,
    ipLat: ipInfo.ipLat,
    ipLng: ipInfo.ipLng,
    ipZip: ipInfo.ipZip,
    ipQuery: ipInfo.ipQuery || ip,
    ipCityRaw: ipInfo.ipCityRaw || '-',
    ipAccuracy: ipInfo.ipAccuracy || null,   // city | province | country | none
    ipSource: ipInfo.ipSource || null,       // 命中的定位源，便于回头核对哪家准

    ...requestMeta,
    pageUrl: options.pageUrl || requestMeta.pageUrl,

    screenWidth: body.screenWidth ?? null,
    screenHeight: body.screenHeight ?? null,
    screenColorDepth: body.screenColorDepth ?? null,
    language: body.language ?? null,
    platform: body.platform ?? null,
    cookieEnabled: body.cookieEnabled ?? null,
    doNotTrack: body.doNotTrack ?? null,
    connectionType: body.connectionType ?? null,
    deviceMemory: body.deviceMemory ?? null,
    hardwareConcurrency: body.hardwareConcurrency ?? null,
    touchPoints: body.touchPoints ?? null,

    lat: hasValidCoordinates(lat, lng) ? lat : null,
    lng: hasValidCoordinates(lat, lng) ? lng : null,
    city: gpsInfo.gpsCity || frontendCity || ipInfo.ipCity || null,
    gpsCountry: gpsInfo.gpsCountry || null,
    gpsProvince: gpsInfo.gpsProvince || null,
    gpsCity: gpsInfo.gpsCity || frontendCity || null,
    gpsDistrict: gpsInfo.gpsDistrict || null,
    gpsStreet: gpsInfo.gpsStreet || null,
    gpsPostcode: gpsInfo.gpsPostcode || null,
    gpsFullAddress: gpsInfo.gpsFullAddress || frontendCity || null,
    gpsOsmType: gpsInfo.gpsOsmType || null,
    gpsOsmId: gpsInfo.gpsOsmId || null,
    targetTown: body.targetTown || '-',
    distance: body.distance || 0,
  };
}

function hasUsefulValue(value) {
  return value !== null && value !== undefined && value !== '' && value !== '-';
}

function getTimestampMs(record) {
  const value = Date.parse(record.timestamp || record.lastSeenAt || 0);
  return Number.isFinite(value) ? value : 0;
}

function shouldMergeVisit(existing, incoming) {
  if (existing.type === 'measure' || incoming.type === 'measure') return false;
  if (existing.ip !== incoming.ip || existing.userAgent !== incoming.userAgent) return false;

  const sources = new Set([
    ...(Array.isArray(existing.sources) ? existing.sources : []),
    existing.source,
    ...(Array.isArray(incoming.sources) ? incoming.sources : []),
    incoming.source,
  ].filter(Boolean));

  if (!sources.has('server-pageview') || !sources.has('frontend-track')) return false;
  return Math.abs(getTimestampMs(incoming) - getTimestampMs(existing)) <= VISIT_MERGE_WINDOW_MS;
}

function mergeVisit(existing, incoming) {
  const merged = { ...existing };
  const sources = new Set([
    ...(Array.isArray(existing.sources) ? existing.sources : []),
    existing.source,
    ...(Array.isArray(incoming.sources) ? incoming.sources : []),
    incoming.source,
  ].filter(Boolean));

  for (const [key, value] of Object.entries(incoming)) {
    if (['id', 'timestamp', 'hitCount', 'source', 'sources'].includes(key)) continue;
    if (hasUsefulValue(value) && !hasUsefulValue(merged[key])) {
      merged[key] = value;
    }
  }

  merged.sources = [...sources];
  merged.source = merged.sources.join('+');
  merged.hitCount = (Number(existing.hitCount) || 1) + 1;
  merged.lastSeenAt = incoming.timestamp || new Date().toISOString();
  return merged;
}

function saveRecord(record) {
  const records = readRecords();

  if (record.type !== 'measure') {
    const mergeIndex = records.findLastIndex((existing) => shouldMergeVisit(existing, record));
    if (mergeIndex !== -1) {
      records[mergeIndex] = mergeVisit(records[mergeIndex], record);
      writeRecords(records);
      return records[mergeIndex];
    }
  }

  records.push(record);
  writeRecords(records);
  return record;
}

function isHtmlNavigation(req) {
  if (req.method !== 'GET') return false;
  if ((req.path || '').startsWith('/api')) return false;
  if (path.extname(req.path || '')) return false;
  return (getHeader(req, 'accept') || '').includes('text/html');
}

async function recordServerPageView(req) {
  try {
    const record = await buildVisitorRecord(
      req,
      { type: 'visit' },
      { type: 'visit', source: 'server-pageview', pageUrl: getFullUrl(req) }
    );
    saveRecord(record);
  } catch (err) {
    console.error('Server pageview tracking failed:', err);
  }
}

/* ── 限流 ──────────────────────────────────────────────────────────────────
   不引第三方依赖（服务器上的 node_modules 是手工装的，能不加就不加）。
   单进程 + 内存滑动窗口，足够挡住脚本刷接口；进程重启即清空，不影响正常用户。
   必须用 getClientIp 取真实访客 IP —— 站在 Cloudflare 后面时 req.ip 全是
   CF 边缘节点的地址，拿它做键会把所有访客算成同一个人，一起被限。          */
const rateBuckets = new Map();
let rateSweepCounter = 0;

function rateLimit({ name, windowMs, max, message = '操作太频繁，请稍后再试' }) {
  return (req, res, next) => {
    const now = Date.now();
    const key = `${name}|${getClientIp(req)}`;
    const bucket = rateBuckets.get(key);
    const hits = (bucket?.hits || []).filter((time) => now - time < windowMs);

    // 每 500 次请求扫一遍，丢掉过期的桶，避免 Map 无限长大
    if ((rateSweepCounter += 1) % 500 === 0) {
      for (const [otherKey, other] of rateBuckets) {
        if (!other.hits.some((time) => now - time < other.windowMs)) rateBuckets.delete(otherKey);
      }
    }

    if (hits.length >= max) {
      const retryAfter = Math.max(1, Math.ceil((windowMs - (now - hits[0])) / 1000));
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({ error: message });
    }

    hits.push(now);
    rateBuckets.set(key, { windowMs, hits });
    return next();
  };
}

// 聊天页是 2 秒轮询一次消息、5 秒一次概览（约 42 次/分钟/人），所以读接口一律不限，
// 只卡「猜密码」和「往库里写东西」这两类。阈值都留了十几倍余量，正常用户碰不到。
const limitAdminLogin = rateLimit({ name: 'admin-login', windowMs: 5 * 60 * 1000, max: 10, message: '尝试次数过多，请 5 分钟后再试' });
const limitLogin = rateLimit({ name: 'login', windowMs: 5 * 60 * 1000, max: 20, message: '登录尝试过于频繁，请稍后再试' });
const limitRegister = rateLimit({ name: 'register', windowMs: 60 * 60 * 1000, max: 10, message: '注册太频繁，请稍后再试' });
const limitTrack = rateLimit({ name: 'track', windowMs: 60 * 1000, max: 120, message: 'Too many requests' });
const limitSendMessage = rateLimit({ name: 'send-message', windowMs: 60 * 1000, max: 60, message: '发送太快了，缓一缓' });
const limitShiquPost = rateLimit({ name: 'shiqu-post', windowMs: 60 * 60 * 1000, max: 20, message: '发布太频繁，请稍后再试' });

/*
 * 下面几条是补上的。原来这些接口一条限流都没有：
 *
 * send-email-code 最要命 —— 它自带的 60 秒冷却是「按邮箱」算的，换个邮箱地址就能接着发。
 * 于是任何人都能用我们的 SMTP 账号往任意信箱灌邮件，或者把 yeah.net 的配额刷爆，
 * 让全站注册瘫痪；而且每次请求都要跑一遍 scrypt + 整份读写 social.json。
 *
 * auth/password 是「猜当前密码」的探测口，而且 scrypt 很吃 CPU，不限流等于送 CPU。
 * 群聊发消息之前没限，私聊却限了 —— 同样会整份重写 social.json，得对齐。
 */
const limitSendCode = rateLimit({ name: 'send-code', windowMs: 60 * 60 * 1000, max: 5, message: '验证码请求太频繁，请一小时后再试' });
const limitPasswordChange = rateLimit({ name: 'password-change', windowMs: 15 * 60 * 1000, max: 10, message: '操作太频繁，请稍后再试' });
const limitFriendRequest = rateLimit({ name: 'friend-request', windowMs: 60 * 60 * 1000, max: 30, message: '好友申请太频繁，请稍后再试' });
const limitCreateGroup = rateLimit({ name: 'create-group', windowMs: 60 * 60 * 1000, max: 10, message: '建群太频繁，请稍后再试' });
// profile 在 UPLOAD_PATHS 里，请求体上限是 35mb（改头像走这条）。
// 不限流的话，一个登录用户就能靠连续提交大请求体把内存和 CPU 拖垮。
const limitProfile = rateLimit({ name: 'profile', windowMs: 10 * 60 * 1000, max: 30, message: '修改太频繁，请稍后再试' });

app.get('/api/health', (req, res) => {
  res.json({ ok: true, dbFile: DB_FILE, time: new Date().toISOString() });
});

app.post('/api/admin/login', limitAdminLogin, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (!ADMIN_ENABLED) {
    return res.status(503).json({
      error: '管理后台未启用：服务器还没有配置 ADMIN_EMAIL / ADMIN_PASSWORD（口令至少 12 位）',
    });
  }

  if (!safeEqualText(email, ADMIN_EMAIL) || !safeEqualText(password, ADMIN_PASSWORD)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const session = createAdminSession(email);
  res.set('Cache-Control', 'no-store');
  res.json({
    success: true,
    token: session.token,
    expiresAt: new Date(session.expiresAt).toISOString(),
  });
});

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  const token = getBearerToken(req);
  if (token) adminSessions.delete(token);
  res.json({ success: true });
});

app.get('/api/admin/users', requireAdmin, (req, res) => {
  const query = String(trimString(req.query.q, 120) || '').toLowerCase();
  const filter = String(req.query.filter || 'all').toLowerCase();
  const db = readSocialDb();
  let users = db.users;

  if (query) {
    users = users.filter((user) => (
      normalizeEmail(user.email).includes(query) ||
      String(user.zongchuanId || '').includes(query) ||
      String(user.nickname || '').toLowerCase().includes(query) ||
      String(user.provider || '').toLowerCase().includes(query)
    ));
  }

  if (filter === 'verified') {
    users = users.filter((user) => user.emailVerified || user.provider !== 'email');
  } else if (filter === 'vip') {
    users = users.filter((user) => user.isVip);
  } else if (filter === 'blocked') {
    users = users.filter((user) => user.isBlocked);
  }

  const allUsers = db.users || [];
  const stats = {
    total: allUsers.length,
    blocked: allUsers.filter((user) => user.isBlocked).length,
    vip: allUsers.filter((user) => user.isVip).length,
    emailVerified: allUsers.filter((user) => user.emailVerified || user.provider !== 'email').length,
  };

  res.set('Cache-Control', 'no-store');
  res.json({
    users: users
      .slice()
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 300)
      .map(adminUserRecord),
    stats,
    filter,
  });
});

app.patch('/api/admin/users/:id', requireAdmin, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const db = readSocialDb();
  const user = db.users.find((item) => item.id === req.params.id);
  if (!user) return res.status(404).json({ error: '用户不存在' });

  const now = new Date().toISOString();
  let changed = false;

  if (Object.prototype.hasOwnProperty.call(body, 'isBlocked')) {
    const nextBlocked = Boolean(body.isBlocked);
    if (Boolean(user.isBlocked) !== nextBlocked) {
      user.isBlocked = nextBlocked;
      user.blockedAt = nextBlocked ? now : null;
      user.blockedBy = nextBlocked ? req.admin.email : null;
      if (nextBlocked) revokeUserSessions(user.id);
      changed = true;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'isVip')) {
    const nextVip = Boolean(body.isVip);
    if (Boolean(user.isVip) !== nextVip) {
      user.isVip = nextVip;
      user.vipUpdatedAt = now;
      user.vipUpdatedBy = req.admin.email;
      changed = true;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'nickname')) {
    const nickname = trimString(body.nickname, 24);
    if (!nickname) {
      return res.status(400).json({ error: '昵称不能为空' });
    }
    if (user.nickname !== nickname) {
      user.nickname = nickname;
      user.nicknameUpdatedAt = now;
      user.nicknameUpdatedBy = req.admin.email;
      changed = true;
    }
  }

  if (changed) {
    user.updatedAt = now;
    writeSocialDb(db);
  }

  res.json({ success: true, user: adminUserRecord(user) });
});

app.post('/api/auth/register', limitRegister, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const email = normalizeEmail(body.email);
  const password = String(body.password || '');
  const builtNickname = buildTownNickname(body.townId, body.nickname);
  const verificationCode = String(body.verificationCode || '').trim();

  if (!/^\d{6}$/.test(verificationCode)) {
    return res.status(400).json({ error: '请输入 6 位邮箱验证码' });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({ error: '请输入正确的邮箱地址' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: '密码至少需要 6 位' });
  }
  if (builtNickname.error) {
    return res.status(400).json({ error: builtNickname.error });
  }

  const db = readSocialDb();
  cleanupEmailVerifications(db);

  // 同一个邮箱可以注册多个账号（一家人共用一个信箱、或者一个人想要几个号）。
  // 邮箱因此不再是身份标识 —— 真正唯一的是枞川号。
  // 配套改动见 /api/auth/login：登录时要在所有同邮箱账号里逐个试密码，
  // 否则除第一个以外的账号永远登不上。

  const verification = findUsableEmailVerification(db, email, 'register');
  if (!verification) {
    writeSocialDb(db);
    return res.status(400).json({ error: '验证码不存在或已过期，请重新发送' });
  }

  if (!verifyPassword(emailCodeSecret(email, verificationCode), verification.codeHash)) {
    verification.failCount = (Number(verification.failCount) || 0) + 1;
    verification.lastFailedAt = new Date().toISOString();
    const burned = verification.failCount >= EMAIL_CODE_MAX_FAILURES;
    if (burned) verification.status = 'burned';
    writeSocialDb(db);
    return res.status(400).json({
      error: burned ? '验证码错误次数过多，已失效，请重新获取' : '邮箱验证码错误',
    });
  }

  const now = new Date().toISOString();
  verification.status = 'verified';
  verification.verifiedAt = now;

  const user = {
    id: randomUUID(),
    email,
    nickname: builtNickname.nickname,
    townId: builtNickname.townId,
    town: builtNickname.town,
    zongchuanId: generateZongchuanId(db.users),
    passwordHash: hashPassword(password),
    provider: 'email',
    emailVerified: true,
    emailVerifiedAt: now,
    emailVerificationId: verification.id,
    isBlocked: false,
    isVip: false,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
  };

  db.users.push(user);
  writeSocialDb(db);

  const session = createUserSession(user.id);
  setUserAuthCookie(req, res, session.token, session.expiresAt);
  res.status(201).json({
    success: true,
    user: publicSelf(user),
    token: session.token,
    expiresAt: new Date(session.expiresAt).toISOString(),
  });
});

app.post('/api/auth/login', limitLogin, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const identifier = String(body.email || '').trim();
  const email = normalizeEmail(identifier);
  const password = String(body.password || '');
  const db = readSocialDb();

  /*
   * 一个邮箱可以对应多个账号，所以不能再用 find() 取「第一个」——
   * 那样第二个以后的账号会永远登不上（密码只会拿去和第一个账号比对）。
   *
   * 这里改成：把所有同邮箱的账号都列出来，逐个验密码，谁对就登谁。
   * 也就是说「邮箱 + 密码」共同定位账号，而不再只看邮箱。
   *
   * 另外允许直接用枞川号登录 —— 它是全站唯一的，同邮箱多账号时
   * 这是最省事的区分方式（输入框里填枞川号而不是邮箱即可）。
   */
  const candidates = isValidEmail(email)
    ? db.users.filter((item) => normalizeEmail(item.email) === email)
    : db.users.filter((item) => String(item.zongchuanId) === identifier);

  // 按创建时间排序，保证多个账号密码恰好相同时，命中的那个是确定的（最早创建的）
  candidates.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));

  const user = candidates.find((item) => verifyPassword(password, item.passwordHash));

  if (!user) {
    return res.status(401).json({ error: '邮箱或密码错误' });
  }

  if (user.isBlocked) {
    return res.status(403).json({ error: '账号已被限制，请联系管理员' });
  }

  user.lastLoginAt = new Date().toISOString();
  writeSocialDb(db);

  const session = createUserSession(user.id);
  setUserAuthCookie(req, res, session.token, session.expiresAt);
  res.json({
    success: true,
    user: publicSelf(user),
    token: session.token,
    expiresAt: new Date(session.expiresAt).toISOString(),
  });
});

app.get('/api/auth/me', (req, res) => {
  res.set('Cache-Control', 'no-store');

  // 没登录不是错误，是一种正常状态。以前这里挂 requireUser，未登录一律 401，
  // 每个访客的控制台都会留一行红字 —— 内容页对外开放后更是每次访问都报。
  const resolved = resolveUser(req);
  if (!resolved) return res.json({ user: null });

  setUserAuthCookie(req, res, resolved.token, resolved.session?.expiresAt);
  res.json({ user: publicSelf(resolved.user) });
});

/**
 * 交接码换 Cookie —— 安卓 APP 第三方登录的最后一步。
 *
 * 浏览器里授权完成后拿到的一次性码，由 APP 自己的 WebView 拿来换会话 Cookie，
 * 登录态这才落到 WebView 里。码是一次性的、3 分钟过期，并且要用 PKCE 的
 * verifier 证明「发起授权的和来换码的是同一个 WebView」——
 * 防止别的应用抢注 zongyang:// 把码截走。
 */
app.post('/api/auth/handoff', limitLogin, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const item = consumeOAuthHandoff(body.code, body.verifier);
  if (!item) {
    return res.status(400).json({ error: '登录信息已失效，请重新登录' });
  }

  const db = readSocialDb();
  const session = findPersistentUserSession(db, item.token);
  const user = session ? db.users.find((u) => u.id === session.userId) : null;
  if (!user) {
    return res.status(400).json({ error: '登录信息已失效，请重新登录' });
  }
  if (user.isBlocked) {
    return res.status(403).json({ error: '账号已被限制，请联系管理员' });
  }

  setUserAuthCookie(req, res, item.token, item.sessionExpiresAt);
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, user: publicSelf(user) });
});

app.post('/api/auth/logout', requireUser, (req, res) => {
  if (req.userToken) userSessions.delete(req.userToken);
  revokePersistentUserSession(req.userToken);
  clearUserAuthCookie(req, res);
  res.json({ success: true });
});

app.patch('/api/auth/profile', limitProfile, requireUser, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const hasAvatar = Object.prototype.hasOwnProperty.call(body, 'avatarUrl');
  const hasNickname = Object.prototype.hasOwnProperty.call(body, 'nickname');
  const hasChatStyle = Object.prototype.hasOwnProperty.call(body, 'chatStyle');

  if (!hasAvatar && !hasNickname && !hasChatStyle) {
    return res.status(400).json({ error: '没有需要修改的信息' });
  }

  if (hasAvatar) {
    const avatarUrl = normalizeAvatarUrl(body.avatarUrl);
    if (avatarUrl === false) {
      return res.status(400).json({ error: '头像必须是图片链接，或 PNG/JPG/WebP/GIF 图片文件' });
    }
    if (!avatarUrl) {
      removeStoredAvatar(req.user.avatarUrl);
      req.user.avatarUrl = null;
      // 主动清空也算"设过"，否则下次第三方登录又把 provider 头像塞回来
      req.user.avatarUpdatedAt = new Date().toISOString();
    } else if (isAvatarDataUrl(avatarUrl)) {
      const storedAvatar = saveAvatarDataUrl(req.user, avatarUrl);
      if (!storedAvatar) {
        return res.status(400).json({ error: '头像保存失败，请换一张图片' });
      }
      req.user.avatarUrl = storedAvatar;
      req.user.avatarUpdatedAt = new Date().toISOString();
    } else {
      removeStoredAvatar(req.user.avatarUrl);
      req.user.avatarUrl = avatarUrl;
      req.user.avatarUpdatedAt = new Date().toISOString();
    }
  }

  if (hasNickname) {
    // 只传昵称没传乡镇时沿用账号已有的，避免老客户端改个昵称就把前缀弄丢
    const built = buildTownNickname(body.townId ?? req.user.townId, body.nickname);
    if (built.error) {
      return res.status(400).json({ error: built.error });
    }
    req.user.nickname = built.nickname;
    req.user.townId = built.townId;
    req.user.town = built.town;
  }

  if (hasChatStyle) {
    if (!req.user.isVip) {
      return res.status(403).json({ error: '只有 VIP 用户可以设置聊天个性' });
    }
    req.user.chatStyle = normalizeChatStyle(body.chatStyle);
    req.user.chatStyleUpdatedAt = new Date().toISOString();
  }

  req.user.updatedAt = new Date().toISOString();
  writeSocialDb(req.socialDb);

  res.json({ success: true, user: publicSelf(req.user) });
});

app.patch('/api/auth/password', limitPasswordChange, requireUser, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const currentPassword = String(body.currentPassword || '');
  const newPassword = String(body.newPassword || '');

  if (!req.user.passwordHash) {
    return res.status(400).json({ error: '这个账号暂时没有邮箱密码，请使用原来的第三方登录方式' });
  }

  if (!verifyPassword(currentPassword, req.user.passwordHash)) {
    return res.status(401).json({ error: '当前密码不正确' });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({ error: '新密码至少需要 6 位' });
  }

  if (verifyPassword(newPassword, req.user.passwordHash)) {
    return res.status(400).json({ error: '新密码不能和当前密码一样' });
  }

  req.user.passwordHash = hashPassword(newPassword);
  req.user.updatedAt = new Date().toISOString();
  req.user.passwordUpdatedAt = req.user.updatedAt;
  writeSocialDb(req.socialDb);
  revokeOtherUserSessions(req.user.id, req.userToken);

  res.json({ success: true, user: publicSelf(req.user) });
});

app.post('/api/auth/send-email-code', limitSendCode, async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const email = normalizeEmail(body.email);
  const purpose = 'register';

  if (!isValidEmail(email)) {
    return res.status(400).json({ error: '请输入正确的邮箱地址' });
  }

  const db = readSocialDb();
  cleanupEmailVerifications(db);

  // 同一邮箱允许注册多个账号，所以「已注册」不再是拒发验证码的理由。
  // 防滥用靠 limitSendCode（每 IP 每小时 5 次）+ 每个邮箱 60 秒冷却。

  const now = Date.now();
  const latest = [...db.emailVerifications]
    .reverse()
    .find((item) => normalizeEmail(item.email) === email && item.purpose === purpose);

  if (latest && now - new Date(latest.sentAt || 0).getTime() < EMAIL_CODE_COOLDOWN_MS) {
    writeSocialDb(db);
    return res.status(429).json({ error: '验证码发送太频繁，请稍后再试' });
  }

  const code = generateEmailCode();
  const record = {
    id: randomUUID(),
    email,
    purpose,
    codeHash: hashPassword(emailCodeSecret(email, code)),
    status: 'sent',
    sentAt: new Date(now).toISOString(),
    expiresAt: new Date(now + EMAIL_CODE_TTL_MS).toISOString(),
    ip: getClientIp(req),
    userAgent: trimString(getHeader(req, 'user-agent'), 500),
    failCount: 0,
  };

  try {
    await sendEmailVerificationCode(email, code);
    // 发信这几秒里别的请求可能已经写过 social.json，重新读一份再追加，
    // 否则会把人家刚写进去的用户/消息整个覆盖掉。
    const freshDb = readSocialDb();
    cleanupEmailVerifications(freshDb);
    freshDb.emailVerifications.push(record);
    writeSocialDb(freshDb);
    res.json({ success: true, expiresAt: record.expiresAt });
  } catch (err) {
    console.error('Email verification send failed:', err);
    db.emailVerifications.push({
      ...record,
      status: 'failed',
      failReason: trimString(err.message, 300),
    });
    writeSocialDb(db);
    res.status(500).json({ error: err.message || '验证码发送失败' });
  }
});

app.get('/api/auth/oauth-start/:provider', (req, res) => {
  const provider = String(req.params.provider || '').toLowerCase();
  if (!['google', 'github'].includes(provider)) {
    return res.status(404).json({ error: '不支持这个登录方式' });
  }

  const config = getOAuthConfig(provider, req);
  const envName = provider === 'google'
    ? 'GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET'
    : 'GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET';

  if (!config?.clientId || !config?.clientSecret) {
    return res.status(501).send(`${provider === 'google' ? 'Google' : 'GitHub'} 登录还需要在服务器配置 ${envName}`);
  }

  // 安卓 APP 发起时会带上 client=app 和 PKCE 的 challenge
  const state = createOAuthState(provider, {
    client: String(req.query.client || ''),
    challenge: trimString(req.query.challenge, 200),
  });
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: config.scope,
    state,
  });

  if (provider === 'google') {
    params.set('access_type', 'offline');
    params.set('prompt', 'select_account');
  }

  res.redirect(`${config.authUrl}?${params.toString()}`);
});

app.get('/api/auth/oauth/:provider/callback', async (req, res) => {
  const provider = String(req.params.provider || '').toLowerCase();
  const code = trimString(req.query.code, 4000);
  const state = trimString(req.query.state, 200);

  if (!['google', 'github'].includes(provider)) {
    return res.status(404).send('不支持这个登录方式');
  }
  const stateInfo = code && state ? consumeOAuthState(provider, state) : null;
  if (!stateInfo) {
    return res.status(400).send('登录状态已过期，请返回网站重新点击登录');
  }

  const config = getOAuthConfig(provider, req);
  if (!config?.clientId || !config?.clientSecret) {
    return res.status(501).send('服务器还没有配置第三方登录密钥');
  }

  try {
    let profile;

    if (provider === 'google') {
      const tokenData = await fetchJson(config.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: config.clientId,
          client_secret: config.clientSecret,
          redirect_uri: config.redirectUri,
          grant_type: 'authorization_code',
        }),
      });

      const userInfo = await fetchJson(config.userInfoUrl, {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });

      profile = {
        providerId: userInfo.sub,
        email: userInfo.email,
        name: userInfo.name,
        avatarUrl: userInfo.picture,
      };
    } else {
      const tokenData = await fetchJson(config.tokenUrl, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          code,
          client_id: config.clientId,
          client_secret: config.clientSecret,
          redirect_uri: config.redirectUri,
        }),
      });

      const [userInfo, emails] = await Promise.all([
        fetchJson(config.userInfoUrl, {
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
            'User-Agent': 'zongyang-hometown',
          },
        }),
        fetchJson(config.emailUrl, {
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
            'User-Agent': 'zongyang-hometown',
          },
        }),
      ]);

      const primaryEmail = Array.isArray(emails)
        ? emails.find((item) => item.primary && item.verified)?.email || emails.find((item) => item.verified)?.email
        : null;

      profile = {
        providerId: userInfo.id,
        email: primaryEmail || userInfo.email,
        name: userInfo.name || userInfo.login,
        avatarUrl: userInfo.avatar_url,
      };
    }

    const user = upsertOAuthUser(provider, profile);
    const session = createUserSession(user.id);

    // APP 发起的：这一步跑在系统浏览器里，Cookie 写在浏览器罐子里对 APP 没用。
    // 改成签发一次性交接码 + 跳深度链接，把 APP 唤回前台自己去换 Cookie。
    if (stateInfo.client === 'app') {
      const handoff = createOAuthHandoff(session.token, session.expiresAt, stateInfo.challenge);
      return sendOAuthAppHandoff(res, handoff);
    }

    sendOAuthSuccess(req, res, session.token, session.expiresAt);
  } catch (err) {
    console.error(`${provider} OAuth callback failed:`, err);
    res.status(500).send('第三方登录失败，请稍后重试');
  }
});

app.get('/api/auth/oauth/:provider', (req, res) => {
  const provider = String(req.params.provider || '').toLowerCase();
  if (!['google', 'github'].includes(provider)) {
    return res.status(404).json({ error: '不支持这个登录方式' });
  }

  const envName = provider === 'google' ? 'GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET' : 'GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET';
  res.status(501).json({
    error: `${provider === 'google' ? 'Google' : 'GitHub'} 登录入口已经放好，但还需要在服务器配置 ${envName} 才能正式启用`,
  });
});

app.get('/api/social/search', requireUser, (req, res) => {
  const query = trimString(req.query.q, 120);
  // 至少 2 个字符：单字符搜索配合下面的模糊匹配，等于可以逐字母把用户表遍历一遍
  if (!query || query.length < 2) return res.json({ results: [] });

  const text = query.toLowerCase();
  const results = req.socialDb.users
    .filter((user) => user.id !== req.user.id)
    .filter((user) => (
      // 邮箱必须一字不差地打全。原来是 includes()，搜 "@qq" 就能捞出一批人的邮箱，
      // 换着子串搜几十次就能把全站邮箱枚举出来。
      normalizeEmail(user.email) === text ||
      String(user.zongchuanId).includes(text) ||
      String(user.nickname || '').toLowerCase().includes(text)
    ))
    .slice(0, 10)
    .map((user) => ({
      ...publicUser(user),
      friendStatus: getFriendStatus(req.socialDb, req.user.id, user.id),
    }));

  res.json({ results });
});

app.get('/api/social/friends', requireUser, (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ friends: getFriendsForUser(req.socialDb, req.user.id) });
});

app.get('/api/social/friend-requests', requireUser, (req, res) => {
  const hydrate = (request) => ({
    ...request,
    fromUser: publicUser(req.socialDb.users.find((user) => user.id === request.fromUserId)),
    toUser: publicUser(req.socialDb.users.find((user) => user.id === request.toUserId)),
  });

  res.set('Cache-Control', 'no-store');
  res.json({
    incoming: req.socialDb.friendRequests
      .filter((request) => request.toUserId === req.user.id && request.status === 'pending')
      .map(hydrate),
    outgoing: req.socialDb.friendRequests
      .filter((request) => request.fromUserId === req.user.id && request.status === 'pending')
      .map(hydrate),
  });
});

app.post('/api/social/friend-requests', limitFriendRequest, requireUser, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const target = body.targetUserId
    ? req.socialDb.users.find((user) => user.id === body.targetUserId)
    : findUserByQuery(req.socialDb.users, body.query);

  if (!target) return res.status(404).json({ error: '没有找到这个用户' });
  if (target.id === req.user.id) return res.status(400).json({ error: '不能添加自己为好友' });
  if (areFriends(req.socialDb, req.user.id, target.id)) {
    return res.status(409).json({ error: '你们已经是好友了' });
  }

  const existing = req.socialDb.friendRequests.find((request) => (
    request.status === 'pending' &&
    ((request.fromUserId === req.user.id && request.toUserId === target.id) ||
      (request.fromUserId === target.id && request.toUserId === req.user.id))
  ));

  if (existing) {
    return res.status(409).json({ error: '已经有一条待处理的好友申请' });
  }

  const request = {
    id: randomUUID(),
    fromUserId: req.user.id,
    toUserId: target.id,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  req.socialDb.friendRequests.push(request);
  writeSocialDb(req.socialDb);
  res.status(201).json({ success: true, request });
});

app.post('/api/social/friend-requests/:id/respond', requireUser, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const action = String(body.action || '').toLowerCase();
  if (!['accept', 'reject'].includes(action)) {
    return res.status(400).json({ error: '请选择同意或拒绝' });
  }

  const request = req.socialDb.friendRequests.find((item) => item.id === req.params.id);
  if (!request || request.toUserId !== req.user.id || request.status !== 'pending') {
    return res.status(404).json({ error: '好友申请不存在或已经处理' });
  }

  request.status = action === 'accept' ? 'accepted' : 'rejected';
  request.respondedAt = new Date().toISOString();

  if (action === 'accept' && !areFriends(req.socialDb, request.fromUserId, request.toUserId)) {
    req.socialDb.friendships.push({
      id: randomUUID(),
      userIds: [request.fromUserId, request.toUserId],
      createdAt: new Date().toISOString(),
    });
  }

  writeSocialDb(req.socialDb);
  res.json({ success: true });
});

app.get('/api/social/calls', requireUser, (req, res) => {
  const changed = cleanupCalls(req.socialDb);
  if (changed) writeSocialDb(req.socialDb);

  const calls = req.socialDb.calls
    .filter((call) => isCallParticipant(call, req.user.id) && call.status !== 'ended')
    .map((call) => publicCall(call, req.socialDb, req.user.id))
    .filter(Boolean);

  res.set('Cache-Control', 'no-store');
  res.json({ calls });
});

app.post('/api/social/calls/start', requireUser, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const toUserId = String(body.toUserId || '');
  const type = String(body.type || '').toLowerCase();
  const offer = body.offer && typeof body.offer === 'object' ? body.offer : null;

  if (!['voice', 'video'].includes(type)) {
    return res.status(400).json({ error: '请选择语音或视频通话' });
  }
  if (!toUserId || !areFriends(req.socialDb, req.user.id, toUserId)) {
    return res.status(403).json({ error: '只能给好友发起通话' });
  }
  if (!offer) return res.status(400).json({ error: '通话连接信息缺失' });

  cleanupCalls(req.socialDb);
  const now = new Date().toISOString();
  const call = {
    id: randomUUID(),
    fromUserId: req.user.id,
    toUserId,
    type,
    status: 'ringing',
    offer,
    answer: null,
    iceCandidates: [],
    createdAt: now,
    updatedAt: now,
  };

  req.socialDb.calls.push(call);
  req.socialDb.messages.push({
    id: randomUUID(),
    fromUserId: req.user.id,
    toUserId,
    type: 'call',
    callType: type,
    text: type === 'video' ? '发起了视频通话' : '发起了语音通话',
    createdAt: now,
    updatedAt: now,
  });
  writeSocialDb(req.socialDb);
  res.status(201).json({ success: true, call: publicCall(call, req.socialDb, req.user.id) });
});

app.post('/api/social/calls/:id/answer', requireUser, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const answer = body.answer && typeof body.answer === 'object' ? body.answer : null;
  const call = req.socialDb.calls.find((item) => item.id === req.params.id);

  if (!call || !isCallParticipant(call, req.user.id)) return res.status(404).json({ error: '通话不存在' });
  if (call.toUserId !== req.user.id) return res.status(403).json({ error: '只有接听方可以接听' });
  if (!answer) return res.status(400).json({ error: '通话连接信息缺失' });
  if (call.status === 'ended') return res.status(409).json({ error: '通话已经结束' });

  call.answer = answer;
  call.status = 'active';
  call.updatedAt = new Date().toISOString();
  writeSocialDb(req.socialDb);
  res.json({ success: true, call: publicCall(call, req.socialDb, req.user.id) });
});

app.post('/api/social/calls/:id/ice', requireUser, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const candidate = body.candidate && typeof body.candidate === 'object' ? body.candidate : null;
  const call = req.socialDb.calls.find((item) => item.id === req.params.id);

  if (!call || !isCallParticipant(call, req.user.id)) return res.status(404).json({ error: '通话不存在' });
  if (!candidate || call.status === 'ended') return res.json({ success: true });

  if (!Array.isArray(call.iceCandidates)) call.iceCandidates = [];
  call.iceCandidates.push({
    id: randomUUID(),
    fromUserId: req.user.id,
    candidate,
    createdAt: new Date().toISOString(),
  });
  call.iceCandidates = call.iceCandidates.slice(-80);
  call.updatedAt = new Date().toISOString();
  writeSocialDb(req.socialDb);
  res.json({ success: true });
});

app.post('/api/social/calls/:id/end', requireUser, (req, res) => {
  const call = req.socialDb.calls.find((item) => item.id === req.params.id);
  if (!call || !isCallParticipant(call, req.user.id)) return res.status(404).json({ error: '通话不存在' });

  call.status = 'ended';
  call.endedAt = new Date().toISOString();
  call.endedBy = req.user.id;
  call.updatedAt = call.endedAt;
  writeSocialDb(req.socialDb);
  res.json({ success: true });
});

app.get('/api/social/messages', requireUser, (req, res) => {
  const friendId = String(req.query.friendId || '');
  if (!friendId || !areFriends(req.socialDb, req.user.id, friendId)) {
    return res.status(403).json({ error: '只能查看好友聊天' });
  }

  const now = new Date().toISOString();
  let dirty = false;
  req.socialDb.messages.forEach((msg) => {
    if (msg.fromUserId === friendId && msg.toUserId === req.user.id && !msg.readAt) {
      msg.readAt = now;
      msg.updatedAt = now;
      dirty = true;
    }
  });
  if (setChatRead(req.socialDb, req.user.id, 'friend', friendId, now)) dirty = true;
  if (dirty) writeSocialDb(req.socialDb);

  const window = directMessagesBetween(req.socialDb, req.user.id, friendId).slice(-200);
  const { messages, since } = sliceUpdatedMessages(window, req.query.since, (msg) => publicMessage(msg, req.socialDb));

  res.set('Cache-Control', 'no-store');
  res.json({
    messages,
    since,
    partial: Boolean(req.query.since),
    oldestId: window[0]?.id || null,
    typing: getTypingUsers('friend', friendId, req.user.id),
  });
});

app.patch('/api/social/messages/:id', requireUser, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const text = trimString(body.text, 1000);
  const found = findChatMessage(req.socialDb, req.params.id, req.user.id);
  if (!found) return res.status(404).json({ error: '消息不存在' });
  if (found.message.fromUserId !== req.user.id) return res.status(403).json({ error: '只能编辑自己发送的消息' });
  if (found.message.deletedAt) return res.status(409).json({ error: '消息已撤回' });
  if (!text) return res.status(400).json({ error: '消息不能为空' });

  found.message.text = text;
  found.message.editedAt = new Date().toISOString();
  touchMessage(found.message);
  writeSocialDb(req.socialDb);
  res.json({ success: true, message: hydrateChatMessage(found, req.socialDb) });
});

app.delete('/api/social/messages/:id', requireUser, (req, res) => {
  const found = findChatMessage(req.socialDb, req.params.id, req.user.id);
  if (!found) return res.status(404).json({ error: '消息不存在' });
  if (found.message.fromUserId !== req.user.id) return res.status(403).json({ error: '只能撤回自己发送的消息' });
  if (found.message.deletedAt) return res.json({ success: true, message: hydrateChatMessage(found, req.socialDb) });

  recallMessage(found.message);
  writeSocialDb(req.socialDb);
  res.json({ success: true, message: hydrateChatMessage(found, req.socialDb) });
});

app.post('/api/social/messages/:id/reactions', requireUser, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const emoji = trimString(body.emoji, 8);
  const found = findChatMessage(req.socialDb, req.params.id, req.user.id);
  if (!found) return res.status(404).json({ error: '消息不存在' });
  if (!emoji) return res.status(400).json({ error: '请选择表情' });
  if (found.message.deletedAt) return res.status(409).json({ error: '消息已撤回' });

  toggleMessageReaction(found.message, req.user.id, emoji);
  writeSocialDb(req.socialDb);
  res.json({ success: true, message: hydrateChatMessage(found, req.socialDb) });
});

app.post('/api/social/messages/forward', limitSendMessage, requireUser, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const targets = Array.isArray(body.targets) ? body.targets.slice(0, 12) : [];
  const found = findChatMessage(req.socialDb, String(body.messageId || ''), req.user.id);
  if (!found) return res.status(404).json({ error: '消息不存在' });
  if (found.message.deletedAt) return res.status(409).json({ error: '消息已撤回' });
  if (!targets.length) return res.status(400).json({ error: '请选择要转发到的聊天' });

  const author = req.socialDb.users.find((user) => user.id === found.message.fromUserId);
  const forwardedFrom = { userId: found.message.fromUserId, nickname: author?.nickname || '' };
  const now = new Date().toISOString();
  let delivered = 0;

  for (const target of targets) {
    const type = String(target?.type || '');
    const id = String(target?.id || '');
    if (type === 'friend') {
      if (!areFriends(req.socialDb, req.user.id, id)) continue;
      req.socialDb.messages.push({
        id: randomUUID(),
        fromUserId: req.user.id,
        toUserId: id,
        text: found.message.text || '',
        type: found.message.attachment ? 'attachment' : 'text',
        callType: null,
        attachment: found.message.attachment ? { ...found.message.attachment, id: randomUUID() } : null,
        forwardedFrom,
        createdAt: now,
        updatedAt: now,
      });
      delivered += 1;
    } else if (type === 'group') {
      const group = (req.socialDb.groups || []).find((item) => item.id === id);
      if (!group || !isGroupMember(group, req.user.id)) continue;
      req.socialDb.groupMessages = req.socialDb.groupMessages || [];
      req.socialDb.groupMessages.push({
        id: randomUUID(),
        groupId: group.id,
        fromUserId: req.user.id,
        text: found.message.text || '',
        type: found.message.attachment ? 'attachment' : 'text',
        attachment: found.message.attachment ? { ...found.message.attachment, id: randomUUID() } : null,
        forwardedFrom,
        createdAt: now,
        updatedAt: now,
      });
      delivered += 1;
    }
  }

  if (!delivered) return res.status(400).json({ error: '没有可转发的聊天' });
  writeSocialDb(req.socialDb);
  res.json({ success: true, delivered });
});

app.post('/api/social/typing', requireUser, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const type = String(body.chatType || '');
  const id = String(body.chatId || '');
  if (type === 'friend' && areFriends(req.socialDb, req.user.id, id)) setTyping(type, id, req.user.id);
  else if (type === 'group') {
    const group = (req.socialDb.groups || []).find((item) => item.id === id);
    if (group && isGroupMember(group, req.user.id)) setTyping(type, id, req.user.id);
  }
  res.json({ success: true });
});

app.post('/api/social/chats/read', requireUser, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const type = String(body.chatType || '');
  const id = String(body.chatId || '');
  if (!['friend', 'group'].includes(type) || !id) return res.status(400).json({ error: '参数不正确' });

  const now = new Date().toISOString();
  let dirty = setChatRead(req.socialDb, req.user.id, type, id, now);
  if (type === 'friend') {
    req.socialDb.messages.forEach((msg) => {
      if (msg.fromUserId === id && msg.toUserId === req.user.id && !msg.readAt) {
        msg.readAt = now;
        msg.updatedAt = now;
        dirty = true;
      }
    });
  }
  if (dirty) writeSocialDb(req.socialDb);
  res.json({ success: true });
});

// Cheap badge feed for the site chrome — no message bodies, just totals.
app.get('/api/social/unread', requireUser, (req, res) => {
  const db = req.socialDb;
  const me = req.user.id;

  const direct = db.messages.filter((msg) => msg.toUserId === me && !msg.readAt).length;
  const grouped = (db.groups || [])
    .filter((group) => isGroupMember(group, me))
    .reduce((sum, group) => {
      const readAt = getChatRead(db, me, 'group', group.id)?.readAt || null;
      const readStamp = readAt ? new Date(readAt).getTime() : 0;
      return sum + (db.groupMessages || []).filter((msg) => (
        msg.groupId === group.id && msg.fromUserId !== me && new Date(msg.createdAt).getTime() > readStamp
      )).length;
    }, 0);
  const pendingRequests = db.friendRequests.filter((r) => r.toUserId === me && r.status === 'pending').length;

  // 最近一条未读是谁发的 —— 安卓的后台通知拿它当标题（「张三 发来 2 条新消息」），
  // 只有一个数字的通知看不出该不该点开。群消息报群名。
  let latestFrom = '';
  let latestAt = 0;
  for (const msg of db.messages) {
    if (msg.toUserId !== me || msg.readAt) continue;
    const at = new Date(msg.createdAt).getTime();
    if (at > latestAt) {
      latestAt = at;
      latestFrom = db.users.find((u) => u.id === msg.fromUserId)?.nickname || '';
    }
  }
  for (const group of db.groups || []) {
    if (!isGroupMember(group, me)) continue;
    const readAt = getChatRead(db, me, 'group', group.id)?.readAt || null;
    const readStamp = readAt ? new Date(readAt).getTime() : 0;
    for (const msg of db.groupMessages || []) {
      if (msg.groupId !== group.id || msg.fromUserId === me) continue;
      const at = new Date(msg.createdAt).getTime();
      if (at > readStamp && at > latestAt) {
        latestAt = at;
        latestFrom = group.name || '群聊';
      }
    }
  }

  res.set('Cache-Control', 'no-store');
  res.json({
    messages: direct + grouped,
    requests: pendingRequests,
    total: direct + grouped + pendingRequests,
    latestFrom,
  });
});

// One poll to rule them all: chat list previews, unread counts, friend requests,
// presence and pending calls in a single round trip.
app.get('/api/social/overview', requireUser, (req, res) => {
  const db = req.socialDb;
  const me = req.user.id;

  const friends = getFriendsForUser(db, me).map((friend) => {
    const thread = directMessagesBetween(db, me, friend.id);
    const last = thread[thread.length - 1] || null;
    const unreadCount = thread.filter((msg) => msg.fromUserId === friend.id && !msg.readAt).length;
    return {
      ...friend,
      lastMessage: last ? {
        id: last.id,
        fromUserId: last.fromUserId,
        preview: messagePreviewText(last),
        createdAt: last.createdAt,
        readAt: last.readAt || null,
      } : null,
      unreadCount,
      typing: getTypingUsers('friend', friend.id, me).length > 0,
      sortAt: last?.createdAt || null,
    };
  });

  const groups = (db.groups || [])
    .filter((group) => isGroupMember(group, me))
    .map((group) => {
      const thread = (db.groupMessages || []).filter((msg) => msg.groupId === group.id);
      const last = thread[thread.length - 1] || null;
      const readAt = getChatRead(db, me, 'group', group.id)?.readAt || null;
      const readStamp = readAt ? new Date(readAt).getTime() : 0;
      const unreadCount = thread.filter((msg) => (
        msg.fromUserId !== me && new Date(msg.createdAt).getTime() > readStamp
      )).length;
      const author = last ? db.users.find((user) => user.id === last.fromUserId) : null;
      return {
        ...publicGroup(group, db),
        lastMessage: last ? {
          id: last.id,
          fromUserId: last.fromUserId,
          nickname: author?.nickname || '',
          preview: messagePreviewText(last),
          createdAt: last.createdAt,
        } : null,
        unreadCount,
        typing: getTypingUsers('group', group.id, me).length > 0,
        sortAt: last?.createdAt || group.updatedAt || group.createdAt,
      };
    });

  const hydrateRequest = (request) => ({
    ...request,
    fromUser: publicUser(db.users.find((user) => user.id === request.fromUserId)),
    toUser: publicUser(db.users.find((user) => user.id === request.toUserId)),
  });

  res.set('Cache-Control', 'no-store');
  res.json({
    serverTime: new Date().toISOString(),
    friends,
    groups,
    requests: {
      incoming: db.friendRequests.filter((r) => r.toUserId === me && r.status === 'pending').map(hydrateRequest),
      outgoing: db.friendRequests.filter((r) => r.fromUserId === me && r.status === 'pending').map(hydrateRequest),
    },
  });
});

app.post('/api/social/messages', limitSendMessage, requireUser, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const toUserId = String(body.toUserId || '');
  const text = trimString(body.text, 1000);
  const messageType = String(body.type || '').toLowerCase();
  const callType = String(body.callType || '').toLowerCase();
  const attachmentPayload = Object.prototype.hasOwnProperty.call(body, 'attachment') ? body.attachment : null;

  if (!toUserId || !areFriends(req.socialDb, req.user.id, toUserId)) {
    return res.status(403).json({ error: '只能给好友发消息' });
  }
  const attachment = attachmentPayload ? saveChatAttachment(req.user, attachmentPayload) : null;
  if (attachment === false) {
    return res.status(400).json({ error: `附件格式不支持，或超过 ${Math.round(CHAT_ATTACHMENT_LIMIT_BYTES / 1024 / 1024)}MB` });
  }
  if (!text && !attachment && messageType !== 'call') return res.status(400).json({ error: '消息不能为空' });
  if (attachment && attachmentPayload?.voice) {
    attachment.voice = true;
    attachment.duration = Math.max(0, Math.round(Number(attachmentPayload.duration) || 0));
  }

  const now = new Date().toISOString();
  const message = {
    id: randomUUID(),
    fromUserId: req.user.id,
    toUserId,
    text: text || '',
    type: attachment ? 'attachment' : messageType === 'call' ? 'call' : 'text',
    callType: ['voice', 'video'].includes(callType) ? callType : null,
    attachment: attachment || null,
    replyTo: buildReplySnapshot(req.socialDb, trimString(body.replyToId, 80), directMessagesBetween(req.socialDb, req.user.id, toUserId)),
    createdAt: now,
    updatedAt: now,
  };

  req.socialDb.messages.push(message);
  writeSocialDb(req.socialDb);
  res.status(201).json({ success: true, message: publicMessage(message, req.socialDb) });
});

app.get('/api/social/attachments/:fileName', requireUser, (req, res) => {
  const fileName = String(req.params.fileName || '');
  if (!/^[a-zA-Z0-9._-]+$/.test(fileName)) {
    return res.status(404).json({ error: '附件不存在' });
  }

  const db = req.socialDb;
  const message = db.messages.find((item) => (
    item?.attachment?.fileName === fileName &&
    (item.fromUserId === req.user.id || item.toUserId === req.user.id)
  )) || (db.groupMessages || []).find((item) => (
    item?.attachment?.fileName === fileName &&
    (db.groups || []).some((g) => g.id === item.groupId && isGroupMember(g, req.user.id))
  ));
  if (!message) return res.status(404).json({ error: '附件不存在或无权查看' });

  const filePath = path.join(ATTACHMENT_DIR, fileName);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: '附件文件不存在' });

  const attachment = message.attachment || {};
  const safeName = encodeURIComponent(attachment.name || fileName);
  const storedMime = String(attachment.mimeType || '').toLowerCase();

  // 白名单之外的一律按二进制下载。老记录里的 mimeType 是改造之前存的，可能是任意值，
  // 所以不能直接照发 —— inline + 可执行类型就是同源 XSS。
  const safeMime = ALLOWED_ATTACHMENT_MIME.has(storedMime) ? storedMime : 'application/octet-stream';
  const inlineOk = safeMime !== 'application/octet-stream'
    && (safeMime.startsWith('image/') || safeMime.startsWith('video/') || safeMime.startsWith('audio/'));

  res.set('Cache-Control', 'private, max-age=3600');
  res.set('Content-Type', safeMime);
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Content-Disposition', `${inlineOk ? 'inline' : 'attachment'}; filename*=UTF-8''${safeName}`);
  res.sendFile(filePath);
});

app.get('/api/social/groups', requireUser, (req, res) => {
  const db = req.socialDb;
  const groups = (db.groups || [])
    .filter((group) => isGroupMember(group, req.user.id))
    .map((group) => publicGroup(group, db));
  res.set('Cache-Control', 'no-store');
  res.json({ groups });
});

app.post('/api/social/groups', limitCreateGroup, requireUser, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const name = trimString(body.name, 40);
  const memberIds = Array.isArray(body.memberIds) ? body.memberIds : [];

  if (!name) return res.status(400).json({ error: '请输入群名称' });

  const validMemberIds = [...new Set(memberIds)]
    .filter((id) => typeof id === 'string' && id !== req.user.id)
    .filter((id) => areFriends(req.socialDb, req.user.id, id));

  const now = new Date().toISOString();
  const group = {
    id: randomUUID(),
    name,
    creatorId: req.user.id,
    memberIds: [req.user.id, ...validMemberIds],
    createdAt: now,
    updatedAt: now,
  };

  req.socialDb.groups = req.socialDb.groups || [];
  req.socialDb.groups.push(group);
  writeSocialDb(req.socialDb);
  res.status(201).json({ success: true, group: publicGroup(group, req.socialDb) });
});

app.post('/api/social/groups/:id/members', requireUser, (req, res) => {
  const group = (req.socialDb.groups || []).find((g) => g.id === req.params.id);
  if (!group) return res.status(404).json({ error: '群组不存在' });
  if (!isGroupMember(group, req.user.id)) return res.status(403).json({ error: '你不在这个群里' });

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const userId = String(body.userId || '');
  if (!userId) return res.status(400).json({ error: '请指定要添加的用户' });
  if (!areFriends(req.socialDb, req.user.id, userId)) return res.status(403).json({ error: '只能添加好友进群' });
  if (isGroupMember(group, userId)) return res.status(409).json({ error: '该用户已经在群里' });

  group.memberIds.push(userId);
  group.updatedAt = new Date().toISOString();
  writeSocialDb(req.socialDb);
  res.json({ success: true, group: publicGroup(group, req.socialDb) });
});

app.delete('/api/social/groups/:id/members/me', requireUser, (req, res) => {
  const group = (req.socialDb.groups || []).find((g) => g.id === req.params.id);
  if (!group) return res.status(404).json({ error: '群组不存在' });
  if (!isGroupMember(group, req.user.id)) return res.status(403).json({ error: '你不在这个群里' });

  group.memberIds = group.memberIds.filter((id) => id !== req.user.id);
  group.updatedAt = new Date().toISOString();
  writeSocialDb(req.socialDb);
  res.json({ success: true });
});

app.get('/api/social/groups/:id/messages', requireUser, (req, res) => {
  const db = req.socialDb;
  const group = (db.groups || []).find((g) => g.id === req.params.id);
  if (!group) return res.status(404).json({ error: '群组不存在' });
  if (!isGroupMember(group, req.user.id)) return res.status(403).json({ error: '你不在这个群里' });

  if (setChatRead(db, req.user.id, 'group', group.id)) writeSocialDb(db);

  const window = (db.groupMessages || [])
    .filter((msg) => msg.groupId === group.id)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .slice(-200);
  const { messages, since } = sliceUpdatedMessages(window, req.query.since, (msg) => publicGroupMessage(msg, db));

  res.set('Cache-Control', 'no-store');
  res.json({
    messages,
    since,
    partial: Boolean(req.query.since),
    oldestId: window[0]?.id || null,
    group: publicGroup(group, db),
    typing: getTypingUsers('group', group.id, req.user.id),
  });
});

app.post('/api/social/groups/:id/messages', limitSendMessage, requireUser, (req, res) => {
  const db = req.socialDb;
  const group = (db.groups || []).find((g) => g.id === req.params.id);
  if (!group) return res.status(404).json({ error: '群组不存在' });
  if (!isGroupMember(group, req.user.id)) return res.status(403).json({ error: '你不在这个群里' });

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const text = trimString(body.text, 1000);
  const attachmentPayload = Object.prototype.hasOwnProperty.call(body, 'attachment') ? body.attachment : null;

  const attachment = attachmentPayload ? saveChatAttachment(req.user, attachmentPayload) : null;
  if (attachment === false) {
    return res.status(400).json({ error: `附件格式不支持，或超过 ${Math.round(CHAT_ATTACHMENT_LIMIT_BYTES / 1024 / 1024)}MB` });
  }
  if (!text && !attachment) return res.status(400).json({ error: '消息不能为空' });
  if (attachment && attachmentPayload?.voice) {
    attachment.voice = true;
    attachment.duration = Math.max(0, Math.round(Number(attachmentPayload.duration) || 0));
  }

  db.groupMessages = db.groupMessages || [];
  const now = new Date().toISOString();
  const message = {
    id: randomUUID(),
    groupId: group.id,
    fromUserId: req.user.id,
    text: text || '',
    type: attachment ? 'attachment' : 'text',
    attachment: attachment || null,
    replyTo: buildReplySnapshot(db, trimString(body.replyToId, 80), db.groupMessages.filter((msg) => msg.groupId === group.id)),
    createdAt: now,
    updatedAt: now,
  };

  db.groupMessages.push(message);
  setChatRead(db, req.user.id, 'group', group.id, now);
  writeSocialDb(db);
  res.status(201).json({ success: true, message: publicGroupMessage(message, db) });
});

app.post('/api/track', limitTrack, async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const type = body.type || (body.lat && body.lng ? 'measure' : 'visit');
    const lat = toFiniteNumber(body.lat);
    const lng = toFiniteNumber(body.lng);

    if (type === 'measure' && !hasValidCoordinates(lat, lng)) {
      return res.status(400).json({ error: 'Missing or invalid coordinates for measurement' });
    }

    const record = await buildVisitorRecord(req, body, { type, source: 'frontend-track' });
    const saved = saveRecord(record);
    res.json({ success: true, id: saved.id });
  } catch (err) {
    console.error('Track save error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

app.get('/api/visitors', requireAdmin, (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(readRecords());
  } catch (err) {
    console.error('Visitor read error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

/* ------------------------------------------------------------------ *
 * 拾趣：人人可发的图文板块，发布后进待审队列，管理员审核通过才公开。
 *
 * 单独一个 shiqu.json，不并进 social.json —— 后者每条聊天消息都要整份重写，
 * 把帖子正文混进去等于让每条消息都重写一遍全部帖子。
 * 这里用常驻内存实例 + 改动后落盘：读请求不再每次解析整个文件，也就不存在
 * 「两个请求各读一份快照、后写的盖掉先写的」那种整份覆盖问题。
 * ------------------------------------------------------------------ */

const SHIQU_DB_FILE = process.env.SHIQU_DB_FILE || path.join(DATA_DIR, 'shiqu.json');
const SHIQU_IMAGE_DIR = process.env.SHIQU_IMAGE_DIR || path.join(DATA_DIR, 'shiqu-images');
// 单图 2MB × 9 张，base64 后约 24MB，留在 express 的 35mb 请求体上限之内
const SHIQU_IMAGE_LIMIT_BYTES = Number(process.env.SHIQU_IMAGE_LIMIT_BYTES || 2 * 1024 * 1024);
const SHIQU_MAX_IMAGES = 9;
const SHIQU_TITLE_MAX = 40;
const SHIQU_BODY_MAX = 2000;

/* ── 评论与点赞 ── */
const SHIQU_AUDIO_DIR = process.env.SHIQU_AUDIO_DIR || path.join(DATA_DIR, 'shiqu-audio');
// 语音评论按 60 秒上限估：webm/opus 约 1KB/秒，留足余量给别的编码
const SHIQU_AUDIO_LIMIT_BYTES = Number(process.env.SHIQU_AUDIO_LIMIT_BYTES || 2 * 1024 * 1024);
const SHIQU_AUDIO_MAX_SECONDS = 60;
const SHIQU_COMMENT_MAX = 500;

/* ── 视频 ── */
const SHIQU_VIDEO_DIR = process.env.SHIQU_VIDEO_DIR || path.join(DATA_DIR, 'shiqu-video');
// 一条帖子只允许一个视频。30MB 上限：base64 后约 40MB，正好卡在 express 的
// UPLOAD_BODY_LIMIT（35mb）之上，所以实际得再小一点，取 24MB 留出余量。
/*
 * 视频上限。
 *
 * 以前是 24MB，卡在「视频 base64 塞进 JSON」这个传法上：base64 会把体积撑大
 * 三分之一，而且整个请求体要在内存里展开 —— 服务器只有 1.9G 内存，
 * 几个人同时传大文件就会被 OOM 杀掉（压测时真发生过）。
 *
 * 现在改成流式上传（POST /api/shiqu/video 直接把请求体写盘），内存占用和
 * 文件大小无关，恒定几十 KB。所以这个数字可以放得很宽。
 *
 * 为什么不干脆不限：磁盘会被填满，站点一样会挂。500MB 是一个「手机随便拍
 * 都够用、又不至于几十个视频就把盘塞满」的值，改环境变量即可调整。
 */
const SHIQU_VIDEO_LIMIT_BYTES = Number(process.env.SHIQU_VIDEO_LIMIT_BYTES || 500 * 1024 * 1024);
// 留给磁盘的安全余量：低于这个值就不再接受上传，免得把服务器写满
const SHIQU_DISK_RESERVE_BYTES = Number(process.env.SHIQU_DISK_RESERVE_BYTES || 3 * 1024 * 1024 * 1024);
// 只收浏览器普遍能直接播的容器。和图片、语音同一套白名单思路。
const ALLOWED_SHIQU_VIDEO_MIME = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
// 语音容器格式白名单。和聊天附件同理：类型必须限死，否则「声明是音频、
// 实际是别的」会变成同源脚本执行的入口（SVG 那个坑就是这么来的）。
const ALLOWED_SHIQU_AUDIO_MIME = new Set(['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav']);

let shiquDbCache = null;

function writeShiquDb() {
  if (!shiquDbCache) return;
  backupJsonFile(SHIQU_DB_FILE, 'shiqu');
  fs.mkdirSync(path.dirname(SHIQU_DB_FILE), { recursive: true });
  const tmpFile = `${SHIQU_DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, `${JSON.stringify(shiquDbCache, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpFile, SHIQU_DB_FILE);
}

function readShiquDb() {
  if (shiquDbCache) return shiquDbCache;
  fs.mkdirSync(path.dirname(SHIQU_DB_FILE), { recursive: true });
  if (!fs.existsSync(SHIQU_DB_FILE)) {
    shiquDbCache = { posts: [] };
    writeShiquDb();
    return shiquDbCache;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(SHIQU_DB_FILE, 'utf8'));
    shiquDbCache = parsed && Array.isArray(parsed.posts) ? parsed : { posts: [] };
    // 老帖子没有这三个字段，读进来时补齐，省得后面每处都写 || []
    for (const post of shiquDbCache.posts) {
      if (!Array.isArray(post.likes)) post.likes = [];
      if (!Array.isArray(post.comments)) post.comments = [];
      if (!Array.isArray(post.blockedUserIds)) post.blockedUserIds = [];
      if (post.video === undefined) post.video = null;
    }
  } catch (err) {
    const backupFile = `${SHIQU_DB_FILE}.corrupt.${Date.now()}.bak`;
    fs.copyFileSync(SHIQU_DB_FILE, backupFile);
    console.error(`拾趣数据文件无法解析，已备份到 ${backupFile}`, err);
    shiquDbCache = { posts: [] };
  }
  return shiquDbCache;
}

function saveShiquImage(user, dataUrl) {
  const match = String(dataUrl || '').match(/^data:image\/(png|jpe?g|webp|gif);base64,([a-z0-9+/=]+)$/i);
  if (!match) return null;
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length || buffer.length > SHIQU_IMAGE_LIMIT_BYTES) return null;

  fs.mkdirSync(SHIQU_IMAGE_DIR, { recursive: true });
  const fileName = `${user.id}-${Date.now()}-${randomBytes(6).toString('hex')}.${avatarFileExtension(match[1])}`;
  fs.writeFileSync(path.join(SHIQU_IMAGE_DIR, fileName), buffer);
  return `/api/shiqu-images/${fileName}`;
}

/**
 * 保存语音评论。
 *
 * 类型走白名单，且 data: 里声明的和 mimeType 字段必须一致 —— 和聊天附件同一套防线，
 * 不给「说是音频其实是别的」留口子。落盘的后缀只由 mimeType 决定，不取用户传的文件名。
 */
function saveShiquAudio(user, payload) {
  const parsed = parseBase64DataUrl(payload?.dataUrl);
  if (!parsed) return null;

  const declared = baseMimeType(payload?.mimeType);
  const inUrl = parsed.mimeType;
  if (!ALLOWED_SHIQU_AUDIO_MIME.has(inUrl)) return null;
  if (declared && declared !== inUrl) return null;

  const buffer = Buffer.from(parsed.base64, 'base64');
  if (!buffer.length || buffer.length > SHIQU_AUDIO_LIMIT_BYTES) return null;

  const duration = Math.round(Number(payload?.duration) || 0);
  if (duration <= 0 || duration > SHIQU_AUDIO_MAX_SECONDS) return null;

  const extByMime = {
    'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3',
    'audio/ogg': 'ogg', 'audio/wav': 'wav',
  };
  fs.mkdirSync(SHIQU_AUDIO_DIR, { recursive: true });
  const fileName = `${user.id}-${Date.now()}-${randomBytes(6).toString('hex')}.${extByMime[inUrl]}`;
  fs.writeFileSync(path.join(SHIQU_AUDIO_DIR, fileName), buffer);

  return { url: `/api/shiqu-audio/${fileName}`, mimeType: inUrl, duration, size: buffer.length };
}

function removeShiquAudio(comment) {
  const name = String(comment?.audio?.url || '').split('/').pop();
  if (!name || !/^[a-zA-Z0-9._-]+$/.test(name)) return;
  try { fs.rmSync(path.join(SHIQU_AUDIO_DIR, name), { force: true }); } catch { /* 文件早没了也无所谓 */ }
}

/** 帖子作者本人，或审核人 */
function canManagePost(post, user) {
  return Boolean(user) && (post.authorId === user.id || canModerateShiqu(user));
}

/**
 * 评论对某个人可见吗。
 *
 * 规则：审核通过的所有人可见；**待审的只有作者自己看得见**。
 * 这样发垃圾评论的人不会立刻发现自己被过滤掉，也就不会马上换号重发；
 * 而正常用户看到自己的评论在列表里，体验上是连贯的。
 * 「评论需经审核」这件事写在用户协议里，政策层面是公开的。
 */
function commentVisibleTo(comment, viewer, post) {
  if (comment.status === 'approved') return true;
  if (!viewer) return false;
  if (comment.authorId === viewer.id) return true;
  return canManagePost(post, viewer);
}

function publicShiquComment(comment, usersById, viewer, post) {
  const author = usersById.get(comment.authorId);
  const mine = Boolean(viewer && comment.authorId === viewer.id);
  return {
    id: comment.id,
    text: comment.text || '',
    audio: comment.audio || null,
    createdAt: comment.createdAt,
    // 只告诉本人和管理者真实状态，其他人本来就看不到待审的
    status: mine || canManagePost(post, viewer) ? comment.status : 'approved',
    mine,
    canDelete: mine || canManagePost(post, viewer),
    author: {
      id: comment.authorId,
      nickname: author?.nickname || comment.authorNickname || '已注销用户',
      avatarUrl: author?.avatarUrl || null,
    },
  };
}

/**
 * 保存视频。类型走白名单，且 data: 里声明的必须和 mimeType 字段一致 ——
 * 和图片、语音同一套防线，不给「说是视频其实是别的」留口子。
 */
/**
 * 认领一个已经通过 POST /api/shiqu/video 传上来的视频。
 *
 * 视频不再走 base64 —— 那样要把整个文件在内存里展开，几十 MB 的视频几个人
 * 同传就能把这台 1.9G 内存的机器打爆。现在前端先流式传完拿到 url，发帖时
 * 只带 url 过来，这里核实「文件确实存在、且是这个人刚传的」。
 *
 * 文件名前缀就是上传者的 user id，所以能直接校验归属，防止认领别人的文件。
 */
function saveShiquVideo(user, payload) {
  const url = String(payload?.url || '');
  const fileName = url.split('/').pop() || '';
  if (!url.startsWith('/api/shiqu-video/')) return null;
  if (!/^[a-zA-Z0-9._-]+\.(mp4|webm|mov)$/i.test(fileName)) return null;
  if (!fileName.startsWith(`${user.id}-`)) return null;   // 只能认领自己传的

  const filePath = path.join(SHIQU_VIDEO_DIR, fileName);
  if (!fs.existsSync(filePath)) return null;

  const extToMime = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' };
  const ext = fileName.split('.').pop().toLowerCase();

  return {
    url: `/api/shiqu-video/${fileName}`,
    mimeType: extToMime[ext],
    size: fs.statSync(filePath).size,
    duration: Math.max(0, Math.round(Number(payload?.duration) || 0)),
  };
}

function removeShiquVideo(video) {
  const name = String(video?.url || '').split('/').pop();
  if (!name || !/^[a-zA-Z0-9._-]+$/.test(name)) return;
  try { fs.rmSync(path.join(SHIQU_VIDEO_DIR, name), { force: true }); } catch { /* 已经没了也无所谓 */ }
}

function removeShiquImages(images) {
  for (const url of images || []) {
    const match = String(url || '').match(/^\/api\/shiqu-images\/([a-zA-Z0-9._-]+)$/);
    if (match) fs.rmSync(path.join(SHIQU_IMAGE_DIR, match[1]), { force: true });
  }
}

/** 作者信息实时取自用户库，这样改了昵称/头像，旧帖子跟着变 */
function publicShiquPost(post, usersById, viewer = null) {
  const author = usersById.get(post.authorId);
  return {
    id: post.id,
    title: post.title || '',
    body: post.body || '',
    images: post.images || [],
    video: post.video || null,
    status: post.status,
    rejectReason: post.status === 'rejected' ? post.rejectReason || null : null,
    createdAt: post.createdAt,
    likeCount: (post.likes || []).length,
    // 列表里只报「已公开」的评论数，待审的不计入，否则别人能从数字变化推断出有待审内容
    commentCount: (post.comments || []).filter((c) => c.status === 'approved').length,
    blockedUserIds: viewer && canManagePost(post, viewer) ? (post.blockedUserIds || []) : undefined,
    isAuthor: Boolean(viewer && post.authorId === viewer.id),
    author: {
      id: post.authorId,
      nickname: author?.nickname || post.authorNickname || '已注销用户',
      avatarUrl: author?.avatarUrl || null,
    },
  };
}

/* 公开列表：只出审核通过的，新的在前 */
app.get('/api/shiqu', (req, res) => {
  const db = readShiquDb();
  // 未登录也能看列表，登录了才知道「我点没点赞」，所以这里用不拒绝的解析
  const viewer = resolveUser(req)?.user || null;
  const usersById = new Map(readSocialDb().users.map((user) => [user.id, user]));
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 50);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const approved = db.posts.filter((post) => post.status === 'approved');

  res.json({
    total: approved.length,
    posts: approved.slice(offset, offset + limit).map((post) => ({
      ...publicShiquPost(post, usersById, viewer),
      liked: Boolean(viewer && (post.likes || []).includes(viewer.id)),
    })),
  });
});

/* 「我的」要能看到自己还在审核中和被退回的，所以必须排在 :id 之类的路由前面 */
app.get('/api/shiqu/mine', requireUser, (req, res) => {
  const db = readShiquDb();
  const usersById = new Map([[req.user.id, req.user]]);
  res.json({
    posts: db.posts
      .filter((post) => post.authorId === req.user.id)
      .map((post) => ({
        ...publicShiquPost(post, usersById, req.user),
        liked: (post.likes || []).includes(req.user.id),
        // 自己的帖子才看得到待审评论数，好知道有没有东西要处理
        pendingCommentCount: (post.comments || []).filter((c) => c.status === 'pending').length,
      })),
  });
});

function requireShiquModerator(req, res, next) {
  if (!canModerateShiqu(req.user)) {
    return res.status(403).json({ error: '没有审核权限' });
  }
  next();
}

function shiquCounts(db) {
  // pendingComments 单列出来：审核页要把「帖子待审」和「评论待审」分开显示，
  // 合成一个数字的话，点进去看到的东西和数字对不上。
  const pendingComments = db.posts
    .reduce((sum, post) => sum + (post.comments || []).filter((c) => c.status === 'pending').length, 0);
  return {
    pending: db.posts.filter((post) => post.status === 'pending').length,
    approved: db.posts.filter((post) => post.status === 'approved').length,
    rejected: db.posts.filter((post) => post.status === 'rejected').length,
    pendingComments,
  };
}

/** 通过/退回的实际动作，审核页和管理员后台共用 */
function applyShiquReview(id, action, reason, reviewer) {
  const db = readShiquDb();
  const post = db.posts.find((item) => item.id === id);
  if (!post) return { httpStatus: 404, error: '内容不存在' };

  post.status = action === 'approve' ? 'approved' : 'rejected';
  post.reviewedAt = new Date().toISOString();
  post.reviewedBy = reviewer;
  post.rejectReason = action === 'reject' ? trimString(reason, 100) || null : null;
  writeShiquDb();
  return { post };
}

/* 审核队列：本人用普通账号登录后，直接在拾趣页面里审，不用进管理员后台 */
app.get('/api/shiqu/review', requireUser, requireShiquModerator, (req, res) => {
  const db = readShiquDb();
  const usersById = new Map(readSocialDb().users.map((user) => [user.id, user]));
  const status = String(req.query.status || 'pending');
  const picked = status === 'all' ? db.posts : db.posts.filter((post) => post.status === status);

  res.json({
    counts: shiquCounts(db),
    posts: picked.map((post) => publicShiquPost(post, usersById, req.user)),
  });
});

app.patch('/api/shiqu/review/:id', requireUser, requireShiquModerator, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const action = String(body.action || '');
  if (action !== 'approve' && action !== 'reject') {
    return res.status(400).json({ error: '未知操作' });
  }

  const result = applyShiquReview(req.params.id, action, body.reason, `枞川号 ${req.user.zongchuanId}`);
  if (result.error) return res.status(result.httpStatus).json({ error: result.error });

  res.json({ success: true, status: result.post.status, counts: shiquCounts(readShiquDb()) });
});

app.post('/api/shiqu', limitShiquPost, requireUser, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const title = trimString(body.title, SHIQU_TITLE_MAX);
  const text = trimString(body.body, SHIQU_BODY_MAX);
  const rawImages = Array.isArray(body.images) ? body.images : [];
  const rawVideo = body.video && typeof body.video === 'object' ? body.video : null;

  if (!text && !rawImages.length && !rawVideo) {
    return res.status(400).json({ error: '写点什么，或者配张图/一段视频' });
  }
  if (rawImages.length > SHIQU_MAX_IMAGES) {
    return res.status(400).json({ error: `最多只能放 ${SHIQU_MAX_IMAGES} 张图片` });
  }

  const images = [];
  for (const raw of rawImages) {
    const saved = saveShiquImage(req.user, raw);
    if (!saved) {
      removeShiquImages(images); // 前面已存盘的要回滚，别在磁盘上留孤儿文件
      return res.status(400).json({ error: '图片格式不支持，或者单张超过 2MB' });
    }
    images.push(saved);
  }

  let video = null;
  if (rawVideo) {
    video = saveShiquVideo(req.user, rawVideo);
    if (!video) {
      removeShiquImages(images);  // 图片已存盘的要回滚，别留孤儿文件
      return res.status(400).json({ error: '视频还没上传完，或者已经过期，请重新选一次' });
    }
  }

  const post = {
    id: randomUUID(),
    authorId: req.user.id,
    authorNickname: req.user.nickname || '',
    title,
    body: text,
    images,
    video,
    status: 'pending',
    // 这三个必须在这里初始化。readShiquDb() 里的补齐只在「从磁盘读」时跑，
    // 新建的帖子直接进内存缓存，不补的话 post.comments.filter(...) 会当场抛错。
    likes: [],
    comments: [],
    blockedUserIds: [],
    createdAt: new Date().toISOString(),
    reviewedAt: null,
    reviewedBy: null,
    rejectReason: null,
  };

  const db = readShiquDb();
  db.posts.unshift(post);
  writeShiquDb();

  res.json({ success: true, post: publicShiquPost(post, new Map([[req.user.id, req.user]])) });
});

app.delete('/api/shiqu/:id', requireUser, (req, res) => {
  const db = readShiquDb();
  const index = db.posts.findIndex((post) => post.id === req.params.id);
  if (index < 0) return res.status(404).json({ error: '内容不存在' });
  // 作者删自己的；审核人可以删任何一条——退回只是不公开，违规内容得能连图片一起清掉
  if (db.posts[index].authorId !== req.user.id && !canModerateShiqu(req.user)) {
    return res.status(403).json({ error: '只能删除自己发的内容' });
  }

  removeShiquImages(db.posts[index].images);
  removeShiquVideo(db.posts[index].video);
  // 评论里的语音也要一起清，否则删了帖子磁盘上还留着一堆录音
  for (const c of db.posts[index].comments || []) removeShiquAudio(c);
  db.posts.splice(index, 1);
  writeShiquDb();
  res.json({ success: true });
});

const limitShiquComment = rateLimit({ name: 'shiqu-comment', windowMs: 10 * 60 * 1000, max: 30, message: '评论太频繁，歇一会儿再发' });

/* ── 点赞 ── */
app.post('/api/shiqu/:id/like', requireUser, (req, res) => {
  const db = readShiquDb();
  const post = db.posts.find((item) => item.id === req.params.id);
  if (!post || post.status !== 'approved') return res.status(404).json({ error: '内容不存在' });

  const idx = post.likes.indexOf(req.user.id);
  if (idx >= 0) post.likes.splice(idx, 1);
  else post.likes.push(req.user.id);
  writeShiquDb();

  res.json({ success: true, liked: idx < 0, likeCount: post.likes.length });
});

/* ── 评论列表 ── */
app.get('/api/shiqu/:id/comments', (req, res) => {
  const db = readShiquDb();
  const post = db.posts.find((item) => item.id === req.params.id);
  if (!post || post.status !== 'approved') return res.status(404).json({ error: '内容不存在' });

  const viewer = resolveUser(req)?.user || null;
  const usersById = new Map(readSocialDb().users.map((u) => [u.id, u]));
  const visible = post.comments
    .filter((c) => commentVisibleTo(c, viewer, post))
    .map((c) => publicShiquComment(c, usersById, viewer, post));

  res.json({ comments: visible, likeCount: post.likes.length, liked: Boolean(viewer && post.likes.includes(viewer.id)) });
});

/* ── 发评论（文字或语音）── */
app.post('/api/shiqu/:id/comments', limitShiquComment, requireUser, (req, res) => {
  const db = readShiquDb();
  const post = db.posts.find((item) => item.id === req.params.id);
  if (!post || post.status !== 'approved') return res.status(404).json({ error: '内容不存在' });

  // 被作者拉黑的人：给和正常发布一模一样的响应，但内容不入库。
  // 直接告诉他「你被拉黑了」只会招来换号骚扰。
  if (post.blockedUserIds.includes(req.user.id)) {
    return res.status(201).json({
      success: true,
      comment: {
        id: `blocked-${randomUUID()}`,
        text: trimString(req.body?.text, SHIQU_COMMENT_MAX),
        audio: null,
        createdAt: new Date().toISOString(),
        status: 'pending',
        mine: true,
        canDelete: true,
        author: { id: req.user.id, nickname: req.user.nickname, avatarUrl: req.user.avatarUrl || null },
      },
    });
  }

  const text = trimString(req.body?.text, SHIQU_COMMENT_MAX);
  const audio = req.body?.audio ? saveShiquAudio(req.user, req.body.audio) : null;
  if (req.body?.audio && !audio) {
    return res.status(400).json({ error: `语音格式不支持，或超过 ${SHIQU_AUDIO_MAX_SECONDS} 秒` });
  }
  if (!text && !audio) return res.status(400).json({ error: '说点什么吧' });

  const now = new Date().toISOString();
  const comment = {
    id: randomUUID(),
    authorId: req.user.id,
    authorNickname: req.user.nickname,
    text,
    audio,
    status: 'pending',          // 一律先待审，审核通过别人才看得见
    createdAt: now,
    updatedAt: now,
  };
  post.comments.push(comment);
  writeShiquDb();

  const usersById = new Map(readSocialDb().users.map((u) => [u.id, u]));
  res.status(201).json({ success: true, comment: publicShiquComment(comment, usersById, req.user, post) });
});

/* ── 删评论：本人、帖子作者、审核人都能删 ── */
app.delete('/api/shiqu/:id/comments/:commentId', requireUser, (req, res) => {
  const db = readShiquDb();
  const post = db.posts.find((item) => item.id === req.params.id);
  if (!post) return res.status(404).json({ error: '内容不存在' });

  const idx = post.comments.findIndex((c) => c.id === req.params.commentId);
  if (idx < 0) return res.status(404).json({ error: '评论不存在' });

  const comment = post.comments[idx];
  if (comment.authorId !== req.user.id && !canManagePost(post, req.user)) {
    return res.status(403).json({ error: '不能删除别人的评论' });
  }

  removeShiquAudio(comment);
  post.comments.splice(idx, 1);
  writeShiquDb();
  res.json({ success: true });
});

/* ── 作者拉黑/解除：被拉黑的人在这条帖子下发的评论不再入库 ── */
app.post('/api/shiqu/:id/block', requireUser, (req, res) => {
  const db = readShiquDb();
  const post = db.posts.find((item) => item.id === req.params.id);
  if (!post) return res.status(404).json({ error: '内容不存在' });
  if (!canManagePost(post, req.user)) return res.status(403).json({ error: '只有作者能拉黑' });

  const targetId = String(req.body?.userId || '');
  if (!targetId || targetId === post.authorId) return res.status(400).json({ error: '参数不对' });

  const block = req.body?.block !== false;
  const idx = post.blockedUserIds.indexOf(targetId);
  if (block && idx < 0) post.blockedUserIds.push(targetId);
  if (!block && idx >= 0) post.blockedUserIds.splice(idx, 1);

  // 拉黑时把这个人在本帖下已有的评论一并清掉
  if (block) {
    for (const c of post.comments.filter((c) => c.authorId === targetId)) removeShiquAudio(c);
    post.comments = post.comments.filter((c) => c.authorId !== targetId);
  }
  writeShiquDb();
  res.json({ success: true, blocked: block, blockedUserIds: post.blockedUserIds });
});

/* ── 评论审核队列 ── */
app.get('/api/shiqu/comments/review', requireUser, requireShiquModerator, (req, res) => {
  const db = readShiquDb();
  const usersById = new Map(readSocialDb().users.map((u) => [u.id, u]));
  const pending = [];
  for (const post of db.posts) {
    for (const c of post.comments.filter((c) => c.status === 'pending')) {
      pending.push({
        ...publicShiquComment(c, usersById, req.user, post),
        postId: post.id,
        postTitle: post.title || '(无标题)',
      });
    }
  }
  pending.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  res.json({ pending, total: pending.length, counts: shiquCounts(db) });
});

app.patch('/api/shiqu/comments/review/:commentId', requireUser, requireShiquModerator, (req, res) => {
  const action = String(req.body?.action || '');
  if (!['approve', 'reject'].includes(action)) return res.status(400).json({ error: '参数不对' });

  const db = readShiquDb();
  for (const post of db.posts) {
    const c = post.comments.find((item) => item.id === req.params.commentId);
    if (!c) continue;
    if (action === 'approve') {
      c.status = 'approved';
      c.updatedAt = new Date().toISOString();
    } else {
      removeShiquAudio(c);
      post.comments = post.comments.filter((item) => item.id !== c.id);
    }
    writeShiquDb();
    return res.json({ success: true });
  }
  res.status(404).json({ error: '评论不存在' });
});

/* ── 语音文件下发 ── */
app.get('/api/shiqu-audio/:fileName', (req, res) => {
  const fileName = String(req.params.fileName || '');
  if (!/^[a-zA-Z0-9._-]+\.(webm|m4a|mp3|ogg|wav)$/i.test(fileName)) {
    return res.status(404).json({ error: 'Not found' });
  }
  const filePath = path.join(SHIQU_AUDIO_DIR, fileName);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: '语音不存在' });

  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  res.set('X-Content-Type-Options', 'nosniff');
  res.sendFile(filePath);
});

const limitVideoUpload = rateLimit({ name: 'shiqu-video', windowMs: 60 * 60 * 1000, max: 20, message: '上传太频繁，歇一会儿再传' });

/**
 * 视频流式上传。
 *
 * 和图片、语音不一样：那两个是 base64 塞进 JSON 一起提交的，简单但有两个硬伤 ——
 * base64 把体积撑大 1/3，而且整个请求体要在内存里展开。视频动辄几十上百 MB，
 * 这台机器只有 1.9G 内存，几个人同传就会被 OOM 杀掉。
 *
 * 所以视频单独走这条：请求体是原始二进制，边收边写盘，内存占用和文件大小无关。
 * 前端先调这个拿到 url，再带着 url 去发帖。
 *
 * 传完但没发帖的会变成孤儿文件，由下面的 sweepOrphanVideos 定期清掉。
 */
app.post('/api/shiqu/video', limitVideoUpload, requireUser, (req, res) => {
  const mime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_SHIQU_VIDEO_MIME.has(mime)) {
    return res.status(400).json({ error: '只支持 mp4 / webm / mov 格式的视频' });
  }

  // 先看磁盘还剩多少，别把服务器写满 —— 盘满了整个站都会挂
  try {
    const stat = fs.statfsSync(SHIQU_VIDEO_DIR.startsWith('/') ? '/' : DATA_DIR);
    const freeBytes = stat.bavail * stat.bsize;
    if (freeBytes < SHIQU_DISK_RESERVE_BYTES) {
      return res.status(507).json({ error: '服务器空间不足，暂时不能上传视频' });
    }
  } catch { /* 取不到就不拦，别因为这个挡住正常上传 */ }

  const declared = Number(req.headers['content-length'] || 0);
  if (declared && declared > SHIQU_VIDEO_LIMIT_BYTES) {
    return res.status(413).json({
      error: `视频不能超过 ${Math.round(SHIQU_VIDEO_LIMIT_BYTES / 1024 / 1024)}MB`,
    });
  }

  const extByMime = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
  fs.mkdirSync(SHIQU_VIDEO_DIR, { recursive: true });
  const fileName = `${req.user.id}-${Date.now()}-${randomBytes(6).toString('hex')}.${extByMime[mime]}`;
  const filePath = path.join(SHIQU_VIDEO_DIR, fileName);
  const tmpPath = `${filePath}.part`;

  const out = fs.createWriteStream(tmpPath);
  let written = 0;
  let aborted = false;

  const fail = (status, message) => {
    if (aborted) return;
    aborted = true;
    req.unpipe(out);
    out.destroy();
    try { fs.rmSync(tmpPath, { force: true }); } catch { /* 已经没了 */ }
    if (!res.headersSent) res.status(status).json({ error: message });
    req.resume();   // 把剩下的字节读完丢弃，否则连接会挂着
  };

  req.on('data', (chunk) => {
    written += chunk.length;
    // 没声明 Content-Length 也要能拦住：边写边数，超了立刻断
    if (written > SHIQU_VIDEO_LIMIT_BYTES) {
      fail(413, `视频不能超过 ${Math.round(SHIQU_VIDEO_LIMIT_BYTES / 1024 / 1024)}MB`);
    }
  });
  req.on('error', () => fail(400, '上传中断'));
  out.on('error', () => fail(500, '保存失败'));

  out.on('finish', () => {
    if (aborted) return;
    if (!written) {
      try { fs.rmSync(tmpPath, { force: true }); } catch { /* noop */ }
      return res.status(400).json({ error: '没有收到视频内容' });
    }
    // 写完才改成正式名字：中途失败不会留下半个可用的文件
    fs.renameSync(tmpPath, filePath);
    res.json({
      success: true,
      video: { url: `/api/shiqu-video/${fileName}`, mimeType: mime, size: written },
    });
  });

  req.pipe(out);
});

/**
 * 清理孤儿视频：上传了但最终没发帖的。
 * 只删「超过 6 小时且没有任何帖子引用」的，避免误删正在编辑中的。
 */
function sweepOrphanVideos() {
  try {
    if (!fs.existsSync(SHIQU_VIDEO_DIR)) return;
    const used = new Set(
      readShiquDb().posts
        .map((post) => String(post.video?.url || '').split('/').pop())
        .filter(Boolean)
    );
    const cutoff = Date.now() - 6 * 60 * 60 * 1000;
    for (const name of fs.readdirSync(SHIQU_VIDEO_DIR)) {
      if (used.has(name)) continue;
      const full = path.join(SHIQU_VIDEO_DIR, name);
      if (fs.statSync(full).mtimeMs > cutoff) continue;
      fs.rmSync(full, { force: true });
      console.log(`清理未使用的视频: ${name}`);
    }
  } catch (err) {
    console.warn('清理孤儿视频失败:', err.message);
  }
}
setInterval(sweepOrphanVideos, 60 * 60 * 1000).unref();

/* 视频下发。必须支持 Range —— 不支持的话手机播放器拖不动进度条，
   有些浏览器甚至干脆不播。res.sendFile 自带 Range 支持，这里只要别覆盖掉。 */
app.get('/api/shiqu-video/:fileName', (req, res) => {
  const fileName = String(req.params.fileName || '');
  if (!/^[a-zA-Z0-9._-]+\.(mp4|webm|mov)$/i.test(fileName)) {
    return res.status(404).json({ error: 'Not found' });
  }
  const filePath = path.join(SHIQU_VIDEO_DIR, fileName);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: '视频不存在' });

  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Accept-Ranges', 'bytes');
  res.sendFile(filePath);
});

/* 审核后台 */
app.get('/api/admin/shiqu', requireAdmin, (req, res) => {
  const db = readShiquDb();
  const usersById = new Map(readSocialDb().users.map((user) => [user.id, user]));
  const status = String(req.query.status || 'pending');
  const picked = status === 'all' ? db.posts : db.posts.filter((post) => post.status === status);

  res.json({
    counts: shiquCounts(db),
    posts: picked.map((post) => ({
      ...publicShiquPost(post, usersById, req.admin ? null : req.user),
      authorEmail: usersById.get(post.authorId)?.email || null,
      reviewedAt: post.reviewedAt,
      reviewedBy: post.reviewedBy,
    })),
  });
});

app.patch('/api/admin/shiqu/:id', requireAdmin, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const action = String(body.action || '');
  if (action !== 'approve' && action !== 'reject') {
    return res.status(400).json({ error: '未知操作' });
  }

  const result = applyShiquReview(req.params.id, action, body.reason, req.admin.email);
  if (result.error) return res.status(result.httpStatus).json({ error: result.error });

  res.json({ success: true, status: result.post.status });
});

app.delete('/api/admin/shiqu/:id', requireAdmin, (req, res) => {
  const db = readShiquDb();
  const index = db.posts.findIndex((post) => post.id === req.params.id);
  if (index < 0) return res.status(404).json({ error: '内容不存在' });

  removeShiquImages(db.posts[index].images);
  db.posts.splice(index, 1);
  writeShiquDb();
  res.json({ success: true });
});

app.get('/api/shiqu-images/:fileName', (req, res, next) => {
  const fileName = String(req.params.fileName || '');
  if (!/^[a-zA-Z0-9._-]+\.(png|jpg|jpeg|webp|gif)$/i.test(fileName)) {
    return res.status(404).json({ error: 'Not found' });
  }

  // 帖子删掉后图片文件也没了，这里必须自己回 404：交给 next() 会一路落到 SPA 兜底，
  // 结果是图片地址返回一份 200 的 index.html，反而可能被 CDN 缓存在这个 URL 上。
  const filePath = path.join(SHIQU_IMAGE_DIR, fileName);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: '图片不存在' });
  }

  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(filePath, (err) => {
    if (err) next();
  });
});

app.get('/api/user-avatars/:fileName', (req, res, next) => {
  const fileName = String(req.params.fileName || '');
  if (!/^[a-zA-Z0-9._-]+\.(png|jpg|jpeg|webp|gif)$/i.test(fileName)) {
    return res.status(404).json({ error: 'Not found' });
  }

  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(path.join(AVATAR_DIR, fileName), (err) => {
    if (err) next();
  });
});

app.use((req, res, next) => {
  if (isHtmlNavigation(req)) {
    void recordServerPageView(req);
  }
  next();
});

app.get('/manifest.webmanifest', (req, res, next) => {
  res.type('application/manifest+json');
  res.set('Cache-Control', 'no-cache');
  res.sendFile(path.join(DIST_DIR, 'manifest.webmanifest'), (err) => {
    if (err) next(err);
  });
});

app.get('/sw.js', (req, res, next) => {
  res.type('application/javascript');
  res.set('Cache-Control', 'no-cache');
  res.sendFile(path.join(DIST_DIR, 'sw.js'), (err) => {
    if (err) next(err);
  });
});

// redirect:false 很关键 —— 路由 /scenery 和图片目录 dist/scenery/ 同名，
// 默认行为会把 /scenery 301 到 /scenery/，风景页直接打不开。
// 关掉之后目录名不再拦截同名路由，图片本身（/scenery/xxx.jpg）照常走静态。
app.use(express.static(DIST_DIR, { redirect: false }));

/**
 * SPA 兜底 —— 但只兜真实存在的路由。
 *
 * 以前是「任何 GET 都发 index.html」，于是 /随便什么 都返回 200 + 首页。
 * 搜索引擎会把无限多的垃圾 URL 当成有效页面收进去（软 404），
 * 用户打错地址也只会看到首页，不知道自己错在哪。
 */
const KNOWN_PAGE_PATHS = (() => {
  try {
    const parsed = JSON.parse(fs.readFileSync(SITE_ROUTES_FILE, 'utf8'));
    return new Set(Array.isArray(parsed?.paths) ? parsed.paths : []);
  } catch (err) {
    console.warn(`读不到 ${SITE_ROUTES_FILE}，SPA 兜底退回「全部放行」：${err.message}`);
    return null; // 读不到就退回旧行为，宁可软 404 也不能把整站打成 404
  }
})();

function isKnownPagePath(urlPath) {
  if (!KNOWN_PAGE_PATHS) return true;
  const clean = urlPath.length > 1 && urlPath.endsWith('/') ? urlPath.slice(0, -1) : urlPath;
  return KNOWN_PAGE_PATHS.has(clean || '/');
}

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();

  // 接口路径走到这说明没有对应的 handler，回 JSON 的 404 而不是一份 HTML
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Not found' });
  }

  const known = isKnownPagePath(req.path);
  res.status(known ? 200 : 404);
  res.sendFile(path.join(DIST_DIR, 'index.html'), (err) => {
    if (err) next(err);
  });
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  // body-parser 的「请求体超限」带 status 413，以前被一律压成 500，
  // 前端那句「图片太大了，少放几张」的分支（判 res.status === 413）根本走不到。
  const status = Number(err?.status || err?.statusCode || 0);
  if (status >= 400 && status < 500) {
    const message = status === 413 ? '内容太大了，换小一点的再试' : (err.message || 'Bad request');
    return res.status(status).json({ error: message });
  }

  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Server error' });
});

// 只监听回环。以前是 app.listen(PORT) —— 默认绑 0.0.0.0，等于把 3001 直接摆到公网上：
// 谁都能用 http://<源站IP>:3001 绕开 nginx 和 Cloudflare 直连后端，
// nginx 那层的安全响应头、真 404、以及 Cloudflare 的防护全部形同虚设。
// 线上只通过 nginx 反代访问，绑回环没有任何副作用。
const BIND_HOST = process.env.BIND_HOST || '127.0.0.1';

app.listen(PORT, BIND_HOST, () => {
  ensureDatabase();
  ensureSocialDatabase();
  ensureAvatarStorage();
  console.log(`Backend server is running on http://${BIND_HOST}:${PORT}`);
  if (!ADMIN_ENABLED) {
    console.warn('⚠️  管理后台已关闭：.env 里没有配 ADMIN_EMAIL / ADMIN_PASSWORD，' +
      '或口令短于 12 位。配好后重启即可启用。');
  } else {
    console.log(`管理后台已启用，管理员账号：${ADMIN_EMAIL}`);
  }
  console.log(`Persistent data directory: ${DATA_DIR}`);
});
