// Harris Party Pack app — what the pages (home screen and games) may ask the app to do.
// web/shared/pack.js uses this for Settings: updates, full screen, quit.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('packApp', {
  platform: process.platform === 'darwin' ? 'mac' : process.platform === 'win32' ? 'windows' : 'linux',
  info: () => ipcRenderer.invoke('pack:info'),
  checkForUpdates: () => ipcRenderer.invoke('pack:check'),
  installUpdate: (latest) => ipcRenderer.invoke('pack:install', latest),
  resetGame: () => ipcRenderer.invoke('pack:reset'),
  reload: () => ipcRenderer.invoke('pack:reload'),
  toggleFullscreen: () => ipcRenderer.invoke('pack:fullscreen'),
  openLink: (url) => ipcRenderer.invoke('pack:open', url),
  quit: () => ipcRenderer.invoke('pack:quit'),
  onProgress: (fn) => ipcRenderer.on('pack:progress', (e, p) => fn(p)),
});
