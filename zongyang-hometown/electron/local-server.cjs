'use strict';

/**
 * 桌面版的本地服务：静态资源从安装包里读，/api 转发到线上。
 *
 * 之所以不用 file:// 直接开 dist，是因为站内所有请求都写成 /api/... 这样的
 * 绝对路径，file:// 下会解析成 file:///api/... 直接失败。起一个 127.0.0.1 的
 * 小服务，页面就还是普通的 http 源，fetch、cookie、hash 路由全部照旧。
 */

const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');

const UPSTREAM_HOST = 'wenwu.online';

// 这些前缀走网络，其余一律读本地打包的资源
const PROXY_PREFIXES = ['/api/', '/downloads/'];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.geojson': 'application/geo+json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function contentTypeOf(filePath) {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

function statOrNull(filePath) {
  try {
    return fs.statSync(filePath);
  } catch {
    return null;
  }
}

/** 把 URL 路径映射到 webRoot 里的文件，挡掉 ../ 之类的穿越 */
function resolveInRoot(webRoot, urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath.split('?')[0]);
  } catch {
    return null;
  }
  const resolved = path.normalize(path.join(webRoot, decoded));
  const root = path.normalize(webRoot + path.sep);
  return resolved.startsWith(root) || resolved === path.normalize(webRoot) ? resolved : null;
}

/** 方言音频有 1000 多条、要拖进度条，所以必须支持 Range */
function sendFile(req, res, filePath, stat) {
  const headers = {
    'Content-Type': contentTypeOf(filePath),
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
  };

  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= stat.size) {
      res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      ...headers,
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Content-Length': end - start + 1,
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, { ...headers, 'Content-Length': stat.size });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
}

function serveStatic(webRoot, req, res) {
  let filePath = resolveInRoot(webRoot, req.url || '/');
  if (!filePath) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  let stat = statOrNull(filePath);
  if (stat && stat.isDirectory()) {
    filePath = path.join(filePath, 'index.html');
    stat = statOrNull(filePath);
  }

  // 站内用的是 hash 路由，正常不会走到这，留个兜底
  if (!stat) {
    filePath = path.join(webRoot, 'index.html');
    stat = statOrNull(filePath);
    if (!stat) {
      res.writeHead(404).end('Not found');
      return;
    }
  }

  sendFile(req, res, filePath, stat);
}

/** 本地窗口跑在 http://127.0.0.1，带 Secure 或 Domain 的 cookie 会被浏览器丢掉 */
function rewriteSetCookie(cookie) {
  return cookie
    .split(';')
    .filter((part) => {
      const flag = part.trim().toLowerCase();
      return flag !== 'secure' && !flag.startsWith('domain=');
    })
    .join(';');
}

function proxyToUpstream(req, res) {
  const headers = { ...req.headers, host: UPSTREAM_HOST };
  delete headers.connection;
  delete headers['keep-alive'];
  delete headers['proxy-connection'];
  // 本地 origin 传上去会被当成跨站请求，直接摘掉，等同于同源访问
  delete headers.origin;
  delete headers.referer;

  const upstream = https.request(
    { host: UPSTREAM_HOST, port: 443, method: req.method, path: req.url, headers },
    (upstreamRes) => {
      const outHeaders = { ...upstreamRes.headers };
      delete outHeaders.connection;
      delete outHeaders['keep-alive'];
      delete outHeaders['transfer-encoding'];

      if (outHeaders['set-cookie']) {
        outHeaders['set-cookie'] = outHeaders['set-cookie'].map(rewriteSetCookie);
      }
      // 跳转回本站的，改成相对路径，免得窗口跳出本地服务
      if (outHeaders.location) {
        outHeaders.location = String(outHeaders.location).replace(
          new RegExp(`^https?://${UPSTREAM_HOST}`, 'i'),
          ''
        );
      }

      res.writeHead(upstreamRes.statusCode || 502, outHeaders);
      upstreamRes.pipe(res);
    }
  );

  upstream.on('error', (error) => {
    if (res.headersSent) {
      res.destroy();
      return;
    }
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: '连不上枞阳服务器，请检查网络', detail: error.message }));
  });

  req.pipe(upstream);
}

/**
 * @param {string} webRoot 打包进安装包的站点目录
 * @returns {Promise<{ origin: string, close: () => void }>}
 */
function startLocalServer(webRoot) {
  const server = http.createServer((req, res) => {
    const url = req.url || '/';
    if (PROXY_PREFIXES.some((prefix) => url.startsWith(prefix))) {
      proxyToUpstream(req, res);
      return;
    }
    serveStatic(webRoot, req, res);
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    // 端口交给系统分配，避免和用户机器上别的程序抢
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ origin: `http://127.0.0.1:${port}`, close: () => server.close() });
    });
  });
}

module.exports = { startLocalServer };
