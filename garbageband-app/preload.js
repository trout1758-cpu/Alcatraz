// Garbage Band app — what the page may ask the app to do (web/shared/pack.js uses it).
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('packApp', {
  platform: 'windows',
  solo: { name: 'Garbage Band' }, // this game on its own: no shelf, no other games
  info: () => ipcRenderer.invoke('pack:info'),
  checkForUpdates: (quiet) => ipcRenderer.invoke('pack:check', !!quiet),
  installApp: () => ipcRenderer.invoke('pack:installApp'),
  toggleFullscreen: () => ipcRenderer.invoke('pack:fullscreen'),
  quit: () => ipcRenderer.invoke('pack:quit'),
  onProgress: (fn) => ipcRenderer.on('pack:progress', (e, p) => fn(p)),
});
