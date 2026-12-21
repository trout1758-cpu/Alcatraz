// Harris Party Pack — the desktop app (Electron) for Windows and Mac.
// Opens the pack's home screen in its own full-screen window instead of a
// browser, serves the phone pages to phones on the same Wi-Fi, and updates
// every game from GitHub when you press "Check for updates" in Settings.
'use strict';

const { app, BrowserWindow, Menu, ipcMain, session, shell, net, powerSaveBlocker } = require('electron');
const path = require('path');
const { start } = require('./lib/server');
const { Updater, REPO } = require('./lib/updater');

const NAME = 'Harris Party Pack';
const NINTENDO = 0x057e; // Wii Remotes and the DolphinBar (Ricochet Rumble)
const MAC = process.platform === 'darwin';

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

let win = null;
let port = 0;
let updater = null;
let webDir = null;

function bundledWeb() {
  // packaged: resources/web · running from the repository: ../web
  return app.isPackaged ? path.join(process.resourcesPath, 'web') : path.join(__dirname, '..', 'web');
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 720, fullscreen: true, autoHideMenuBar: true,
    backgroundColor: '#1a2133', title: NAME, icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false },
  });
  if (!MAC) win.removeMenu();
  win.loadURL(`http://localhost:${port}/`);
  // F11 (Ctrl+Cmd+F on a Mac): full screen on/off · Ctrl/Cmd+Shift+I: developer tools · Ctrl/Cmd+R: reload
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const mod = MAC ? input.meta : input.control;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (mod && input.shift && input.key.toLowerCase() === 'i') { win.webContents.toggleDevTools(); e.preventDefault(); }
    else if (mod && !input.shift && input.key.toLowerCase() === 'r') { win.webContents.reloadIgnoringCache(); e.preventDefault(); }
  });
  // the page title would otherwise replace the window's name
  win.on('page-title-updated', (e) => e.preventDefault());
  // links (the Releases page) open in the normal browser
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(`http://localhost:${port}/`)) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); }
  });

  // ---- Bluetooth (Ricochet Rumble's old phone app): pick the first matching phone ----
  let btPick = null;
  win.webContents.on('select-bluetooth-device', (event, devices, callback) => {
    event.preventDefault();
    if (devices.length) {
      if (btPick) clearTimeout(btPick.timer);
      btPick = null;
      callback(devices[0].deviceId);
    } else if (!btPick) {
      // keep scanning for a while; the list fills in as phones are found
      btPick = { timer: setTimeout(() => { btPick = null; callback(''); }, 20000) };
    }
  });
}

// Ricochet Rumble: Wii Remotes (direct or through a DolphinBar in mode 4) and
// Bluetooth phones connect without the browser's device pickers.
function setupDevices() {
  const ses = session.defaultSession;
  ses.setPermissionCheckHandler((wc, permission) => ['hid', 'bluetooth', 'media', 'fullscreen', 'clipboard-sanitized-write'].includes(permission));
  ses.setDevicePermissionHandler((details) => {
    if (details.deviceType === 'hid') return details.device.vendorId === NINTENDO;
    return details.deviceType === 'bluetooth';
  });
  ses.on('select-hid-device', (event, details, callback) => {
    event.preventDefault();
    const dev = details.deviceList.find((d) => d.vendorId === NINTENDO);
    callback(dev ? dev.deviceId : '');
  });
  ses.setPermissionRequestHandler((wc, permission, cb) => cb(['fullscreen', 'clipboard-sanitized-write', 'hid', 'bluetooth', 'media'].includes(permission)));
}

// A Mac app needs its menu for Cmd+Q, Cmd+C/V and full screen.
function setupMenu() {
  if (!MAC) { Menu.setApplicationMenu(null); return; }
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'appMenu' },
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { role: 'windowMenu' },
  ]));
}

function setupIpc() {
  const info = () => {
    const cur = updater.current();
    return { app: app.getVersion(), platform: MAC ? 'mac' : 'windows', game: { sha: cur.sha, date: cur.date, source: cur.source }, repo: REPO, fullscreen: !!(win && win.isFullScreen()) };
  };
  ipcMain.handle('pack:info', () => info());
  ipcMain.handle('pack:check', async () => {
    try { return { ok: true, ...(await updater.check()) }; } catch (e) { return { ok: false, error: friendly(e) }; }
  });
  ipcMain.handle('pack:install', async (e, latest) => {
    try {
      const cur = await updater.install(latest, (p) => { if (win) win.webContents.send('pack:progress', p); });
      webDir = cur.dir;
      return { ok: true, info: info() };
    } catch (err) {
      return { ok: false, error: friendly(err) };
    }
  });
  ipcMain.handle('pack:reset', () => { webDir = updater.reset().dir; return info(); });
  ipcMain.handle('pack:reload', () => { if (win) win.webContents.reloadIgnoringCache(); });
  ipcMain.handle('pack:fullscreen', () => { if (win) win.setFullScreen(!win.isFullScreen()); return !!(win && win.isFullScreen()); });
  ipcMain.handle('pack:open', (e, url) => { if (/^https:\/\/github\.com\//.test(url)) shell.openExternal(url); });
  ipcMain.handle('pack:quit', () => app.quit());
}

function friendly(e) {
  const m = String((e && e.message) || e);
  if (/ENOTFOUND|EAI_AGAIN|ERR_INTERNET|ERR_NAME|fetch failed|network/i.test(m)) return 'No internet connection. Connect to the internet to check for updates.';
  return m;
}

app.whenReady().then(async () => {
  updater = new Updater({ bundledDir: bundledWeb(), dataDir: app.getPath('userData'), appVersion: app.getVersion(), fetch: (u, o) => net.fetch(u, o) });
  webDir = updater.current().dir;
  setupDevices();
  setupMenu();
  setupIpc();
  ({ port } = await start({ root: () => webDir }));
  createWindow();
  // the TV shouldn't dim or sleep in the middle of a game
  powerSaveBlocker.start('prevent-display-sleep');
});

app.on('second-instance', () => {
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
});
app.on('window-all-closed', () => app.quit());
