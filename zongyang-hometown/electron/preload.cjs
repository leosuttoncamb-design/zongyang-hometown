'use strict';

const { contextBridge } = require('electron');

// 页面靠这个标记判断自己跑在桌面版里（见 src/utils/platform.js）
contextBridge.exposeInMainWorld('zongyangDesktop', {
  isDesktop: true,
  platform: process.platform,
});
