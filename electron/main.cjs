const { app, BrowserWindow, ipcMain, screen, Notification, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { Tracker } = require('./tracker.cjs');
const { makeIconPng } = require('./icon.cjs');

const DEV_URL = process.env.VITE_DEV_SERVER_URL;
const PRELOAD = path.join(__dirname, 'preload.cjs');
const START_HIDDEN = process.argv.includes('--hidden');
const TRACKER_EXE = app.isPackaged
  ? path.join(process.resourcesPath, 'stint-tracker.exe')
  : path.join(__dirname, 'bin', 'stint-tracker.exe');

let mainWin = null;
let miniWin = null;
let lastState = null;
let tray = null;
let tracker = null;
let quitting = false;
let trayHintShown = false;

// Keep data in one fixed folder (%APPDATA%\stint) for both dev runs and the installed app.
// The app used to be called "Stint": move its old data folder over once, so nothing is lost.
const DATA_DIR = path.join(app.getPath('appData'), 'stint');
const OLD_DATA_DIR = path.join(app.getPath('appData'), 'focus-ninja');
const MIGRATED_MARK = path.join(DATA_DIR, '.migrated-from-focus-ninja');
try {
  if (fs.existsSync(OLD_DATA_DIR) && !fs.existsSync(MIGRATED_MARK)) {
    // Copy only the user's own data (activity history, tasks and sessions, settings), not browser caches or lock files.
    fs.mkdirSync(DATA_DIR, { recursive: true });
    for (const item of ['activity', 'Local Storage', 'settings.json']) {
      const from = path.join(OLD_DATA_DIR, item);
      if (fs.existsSync(from)) fs.cpSync(from, path.join(DATA_DIR, item), { recursive: true, force: true });
    }
    fs.writeFileSync(MIGRATED_MARK, new Date().toISOString());
  }
} catch {
  /* couldn't copy now (files in use); it is retried on the next start */
}
app.setPath('userData', DATA_DIR);

// Light on memory: this app draws simple 2D UI, so it doesn't need a GPU process (~100 MB saved).
app.disableHardwareAcceleration();
// Only the installed app claims an app ID; in dev, Windows would otherwise add an "Electron" Start menu entry.
if (app.isPackaged) app.setAppUserModelId('com.stint.app');

// Only one copy of the app at a time (two would double-count activity).
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else app.on('second-instance', () => showMain());

const DEFAULT_SETTINGS = { tracking: true, openAtLogin: true };
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
function readSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
function writeSettings(patch) {
  const next = { ...readSettings(), ...patch };
  fs.writeFileSync(settingsFile(), JSON.stringify(next));
  return next;
}

function applyLoginItem() {
  // Only the installed app registers itself; a dev run would register electron.exe instead.
  if (!app.isPackaged) return;
  app.setLoginItemSettings({ openAtLogin: readSettings().openAtLogin, args: ['--hidden'] });
}

const appIcon = () => nativeImage.createFromBuffer(makeIconPng(256));

function showMain() {
  if (!mainWin) return createMain(true);
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.show();
  mainWin.focus();
}

function setTracking(on) {
  writeSettings({ tracking: on });
  if (on) tracker.start();
  else tracker.stop();
  updateTrayMenu();
  if (mainWin) mainWin.webContents.send('tracking-changed', on);
}

function updateTrayMenu() {
  if (!tray) return;
  const s = readSettings();
  tray.setToolTip(s.tracking ? 'Stint: tracking your activity' : 'Stint: tracking paused');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open Stint', click: showMain },
      { label: s.tracking ? 'Pause activity tracking' : 'Resume activity tracking', click: () => setTracking(!s.tracking) },
      {
        label: 'Start with Windows',
        type: 'checkbox',
        checked: s.openAtLogin,
        enabled: app.isPackaged,
        click: (item) => {
          writeSettings({ openAtLogin: item.checked });
          applyLoginItem();
        },
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]),
  );
}

function createTray() {
  tray = new Tray(nativeImage.createFromBuffer(makeIconPng(32), { scaleFactor: 2 }));
  tray.on('click', showMain);
  updateTrayMenu();
}

function load(win, hash) {
  if (DEV_URL) {
    win.loadURL(DEV_URL + (hash ? `#${hash}` : ''));
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'), hash ? { hash } : undefined);
  }
}

function createMain(show = true) {
  mainWin = new BrowserWindow({
    width: 1120,
    height: 760,
    minWidth: 940,
    minHeight: 640,
    backgroundColor: '#e8ecf1',
    title: 'Stint',
    icon: appIcon(),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#e8ecf1', symbolColor: '#1c212b', height: 44 },
    show: false,
    webPreferences: {
      preload: PRELOAD,
      spellcheck: false,
      // The session-end alarm must fire on time even when the window is hidden in the tray.
      backgroundThrottling: false,
    },
  });
  if (show) mainWin.once('ready-to-show', () => mainWin.show());
  load(mainWin);

  // Closing the window keeps the app in the tray so activity tracking continues.
  // With no session running, the window is destroyed to free its memory; it reopens from the tray.
  mainWin.on('close', (e) => {
    if (quitting) return;
    const idle = !lastState || lastState.mode === 'idle';
    if (idle && !miniWin) {
      // Let it close; 'window-all-closed' below keeps the app alive.
    } else {
      e.preventDefault();
      mainWin.hide();
    }
    if (!trayHintShown && Notification.isSupported()) {
      trayHintShown = true;
      new Notification({
        title: 'Stint is still running',
        body: 'It keeps tracking your activity from the tray. Right-click the tray icon to quit.',
      }).show();
    }
  });
  mainWin.on('closed', () => {
    mainWin = null;
    if (miniWin) miniWin.close();
  });
}

function openMini() {
  if (miniWin) {
    miniWin.showInactive();
    return;
  }
  const { workArea } = screen.getPrimaryDisplay();
  const width = 340;
  const height = 96;
  miniWin = new BrowserWindow({
    width,
    height,
    x: workArea.x + workArea.width - width - 24,
    y: workArea.y + 24,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    focusable: true,
    webPreferences: { preload: PRELOAD, spellcheck: false },
  });
  miniWin.setAlwaysOnTop(true, 'floating');
  load(miniWin, 'mini');
  miniWin.on('closed', () => {
    miniWin = null;
    if (mainWin) mainWin.webContents.send('mini-closed');
  });
}

function closeMini() {
  if (miniWin) miniWin.close();
}

ipcMain.on('timer-state', (_e, state) => {
  lastState = state;
  if (miniWin) miniWin.webContents.send('timer-state', state);
});

ipcMain.handle('get-state', () => lastState);

ipcMain.on('toggle-mini', (_e, show) => (show ? openMini() : closeMini()));

ipcMain.on('mini-command', (_e, cmd) => {
  if (cmd === 'open') showMain();
  if (mainWin) mainWin.webContents.send('mini-command', cmd);
});

ipcMain.on('notify', (_e, { title, body }) => {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title, body, icon: appIcon() });
  n.on('click', showMain);
  n.show();
});

ipcMain.handle('get-activity', (_e, day) => tracker.getDay(day));
ipcMain.handle('get-tracking', () => readSettings().tracking);
ipcMain.on('set-tracking', (_e, on) => setTracking(!!on));

app.whenReady().then(() => {
  if (!gotLock) return;
  tracker = new Tracker(path.join(app.getPath('userData'), 'activity'), TRACKER_EXE);
  if (readSettings().tracking) tracker.start();
  applyLoginItem();
  createTray();
  // Started by Windows at login: stay in the tray and don't load the UI until it is opened.
  if (!START_HIDDEN) createMain(true);
  app.on('activate', showMain);
});

app.on('before-quit', () => {
  quitting = true;
  if (tracker) tracker.stop();
});

// The tray keeps the app (and activity tracking) alive when no window is open.
app.on('window-all-closed', () => {
  if (quitting) app.quit();
});
