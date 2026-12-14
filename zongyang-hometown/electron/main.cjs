'use strict';

const { app, BrowserWindow, Menu, session, shell } = require('electron');
const path = require('node:path');
const { startLocalServer } = require('./local-server.cjs');

// 打包后站点资源在 resources/app-content，开发时直接用项目里的 dist
const WEB_ROOT = app.isPackaged
  ? path.join(process.resourcesPath, 'app-content')
  : path.join(__dirname, '..', 'dist');

let mainWindow = null;
let localServer = null;

function isInternal(url) {
  return Boolean(localServer && url.startsWith(localServer.origin));
}

/** 站外的链接交给系统浏览器，窗口本身永远停在本地服务上 */
function openExternal(url) {
  if (/^https?:\/\//i.test(url) && !isInternal(url)) {
    void shell.openExternal(url);
    return true;
  }
  return false;
}

/**
 * 权限策略：只有本地窗口自己的源能要麦克风（方言跟读、语音评论要录音），
 * 别的一律拒。不写这段的话放行与否取决于 Electron 的默认策略 ——
 * 既不该指望它默认给，也不该让它默认对所有来源给。
 */
function applyPermissionPolicy() {
  const allowed = new Set(['media', 'audioCapture']);

  session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => {
    callback(allowed.has(permission) && isInternal(details?.requestingUrl || contents.getURL()));
  });

  // navigator.permissions.query / 设备枚举走的是这个同步版本
  session.defaultSession.setPermissionCheckHandler((contents, permission, origin) => (
    allowed.has(permission) && isInternal(origin)
  ));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    title: '遇见枞阳',
    backgroundColor: '#1b4332',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (openExternal(url)) event.preventDefault();
  });

  // 没有菜单栏，快捷键得自己接
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const ctrl = input.control || input.meta;
    if (input.key === 'F5' || (ctrl && input.key.toLowerCase() === 'r')) {
      mainWindow.webContents.reload();
      event.preventDefault();
    }
    if (input.key === 'F12' || (ctrl && input.shift && input.key.toLowerCase() === 'i')) {
      mainWindow.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  void mainWindow.loadURL(localServer.origin);
}

// 第二次双击图标时唤回已开的窗口，而不是再开一个
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    localServer = await startLocalServer(WEB_ROOT);
    applyPermissionPolicy();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('will-quit', () => {
    localServer?.close();
  });
}
