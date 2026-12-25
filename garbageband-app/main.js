// Garbage Band — the game on its own, as a Windows app (Electron).
// Shows the game in its own window, serves the phone page to phones on the same
// Wi-Fi, and keeps itself up to date: a new version is downloaded while the app is
// open and goes in when it closes, or straight away from Settings > Update now.
'use strict';

const { app, BrowserWindow, Menu, ipcMain, session, shell, powerSaveBlocker } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const { start } = require('./stage/server');

const NAME = 'Garbage Band';
const PAGE = '/games/garbageband/';
// The pack uses 8080 to 8090. Songs people add and recordings are kept per address,
// so this app needs a port that is its own every time.
const PORTS = [8100, 8110];

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

let win = null;
let port = 0;

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 720, fullscreen: true, autoHideMenuBar: true,
    backgroundColor: '#1b1230', title: NAME, icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' },
  });
  win.removeMenu();
  const home = `http://localhost:${port}${PAGE}`;
  win.loadURL(home);
  // F11: full screen on/off · Ctrl+R: reload · Ctrl+Shift+I: developer tools
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const key = input.key.toLowerCase();
    if (key === 'f11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (input.control && input.shift && key === 'i') { win.webContents.toggleDevTools(); e.preventDefault(); }
    else if (input.control && !input.shift && key === 'r') { win.webContents.reloadIgnoringCache(); e.preventDefault(); }
  });
  win.on('page-title-updated', (e) => e.preventDefault());
  win.on('closed', () => { win = null; });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(home)) e.preventDefault(); });
}

// ---- updates ---------------------------------------------------------------------
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;
// the release holds one installer, always the newest, so there's no older one to compare with
autoUpdater.disableDifferentialDownload = true;
autoUpdater.on('error', () => { /* each call below reports its own */ });
autoUpdater.on('download-progress', (p) => { if (win) win.webContents.send('pack:progress', { step: 'download', bytes: p.transferred }); });

function friendly(e) {
  const m = String((e && e.message) || e);
  if (/ENOTFOUND|EAI_AGAIN|ERR_INTERNET|ERR_NAME|ERR_NETWORK|ETIMEDOUT|ECONNRE|net::/i.test(m)) return 'No internet connection. Connect to the internet to check for updates.';
  return 'The update could not be reached. Try again later.';
}

function setupIpc() {
  ipcMain.handle('pack:info', () => ({ app: app.getVersion(), platform: 'windows' }));
  ipcMain.handle('pack:check', async (e, quiet) => {
    try {
      const r = await autoUpdater.checkForUpdates();
      const fresh = !!r && r.isUpdateAvailable;
      if (fresh && quiet) autoUpdater.downloadUpdate().catch(() => { /* the next start tries again */ });
      return { ok: true, available: false, app: fresh ? { version: r.updateInfo.version, download: true } : null };
    } catch (err) { return { ok: false, error: friendly(err) }; }
  });
  ipcMain.handle('pack:installApp', async () => {
    try {
      await autoUpdater.downloadUpdate();
      // a moment for the page to say so, then: quiet install, and open again after
      setTimeout(() => autoUpdater.quitAndInstall(true, true), 900);
      return { ok: true };
    } catch (err) { return { ok: false, error: friendly(err) }; }
  });
  ipcMain.handle('pack:fullscreen', () => { if (win) win.setFullScreen(!win.isFullScreen()); return !!(win && win.isFullScreen()); });
  ipcMain.handle('pack:quit', () => app.quit());
}

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  const allowed = ['fullscreen', 'clipboard-sanitized-write', 'screen-wake-lock'];
  session.defaultSession.setPermissionCheckHandler((wc, permission) => allowed.includes(permission));
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(allowed.includes(permission)));
  setupIpc();
  const root = path.join(__dirname, 'stage', 'web');
  ({ port } = await start({ root: () => root, ports: PORTS }));
  createWindow();
  // the screen shouldn't dim in the middle of a song
  powerSaveBlocker.start('prevent-display-sleep');
});

app.on('second-instance', () => {
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
});
app.on('window-all-closed', () => app.quit());
