const { app, BrowserWindow, ipcMain, screen, Notification, Tray, Menu, nativeImage, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { Tracker } = require('./tracker.cjs');
const { AI } = require('./ai.cjs');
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
// STINT_DATA_DIR runs a separate copy with its own data (used for testing next to an installed copy).
const DATA_DIR = process.env.STINT_DATA_DIR || path.join(app.getPath('appData'), 'stint');
const OLD_DATA_DIR = path.join(app.getPath('appData'), 'focus-ninja');
const MIGRATED_MARK = path.join(DATA_DIR, '.migrated-from-focus-ninja');
try {
  if (!process.env.STINT_DATA_DIR && fs.existsSync(OLD_DATA_DIR) && !fs.existsSync(MIGRATED_MARK)) {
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

const DEFAULT_SETTINGS = { tracking: true, openAtLogin: true, autoFloat: true };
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
        label: 'Show floating timer when I leave the app',
        type: 'checkbox',
        checked: s.autoFloat,
        click: (item) => writeSettings({ autoFloat: item.checked }),
      },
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
  // Links (like "get a free key") open in your normal browser, not inside the app.
  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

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

  // Leaving the app during a session brings up the floating timer; coming back puts it away again.
  mainWin.on('blur', maybeAutoFloat);
  mainWin.on('minimize', maybeAutoFloat);
  mainWin.on('hide', maybeAutoFloat);
  mainWin.on('focus', () => {
    mainWin.flashFrame(false);
    if (miniWin && miniAuto) closeMini();
  });
}

const sessionRunning = () => Boolean(lastState && lastState.mode !== 'idle' && !lastState.paused);

// The floating timer opens by itself when you leave the app during a session, and closes itself when you come back.
// If you close it with its X during a session, it stays closed until the next session.
let miniAuto = false;
let miniDismissed = false;
let pinTimer = null;

function maybeAutoFloat() {
  if (!sessionRunning() || miniWin || miniDismissed || !readSettings().autoFloat) return;
  openMini(true);
}

// The floating timer rests as a small circle and grows into the full pill while the mouse is over it.
// The window itself is resized too (anchored at its right edge), so the resting circle doesn't block clicks
// on the app underneath. It shrinks back 3 seconds after the mouse leaves.
const MINI_SMALL = { width: 96, height: 96 };
const MINI_FULL = { width: 340, height: 96 };
const MINI_SHRINK_DELAY = 3000;
const MINI_ANIM_MS = 380;
let miniExpanded = false;
let shrinkTimer = null;
let hoverTimer = null;

function setMiniSize(size) {
  if (!miniWin) return;
  const b = miniWin.getBounds();
  const right = b.x + b.width;
  miniWin.setBounds({ x: right - size.width, y: b.y, width: size.width, height: size.height });
}

function expandMini() {
  clearTimeout(shrinkTimer);
  shrinkTimer = null;
  if (!miniWin || miniExpanded) return;
  miniExpanded = true;
  setMiniSize(MINI_FULL); // make room first, then the pill animates open inside it
  miniWin.webContents.send('mini-expand', true);
}

function shrinkMini() {
  if (!miniWin || !miniExpanded) return;
  miniExpanded = false;
  miniWin.webContents.send('mini-expand', false);
  // Shrink the window once the pill has finished closing.
  setTimeout(() => !miniExpanded && setMiniSize(MINI_SMALL), MINI_ANIM_MS);
}

// Hover is detected from the cursor position: the pill is a drag handle, and drag areas don't report hover to the page.
function watchMiniHover() {
  clearInterval(hoverTimer);
  hoverTimer = setInterval(() => {
    if (!miniWin) return clearInterval(hoverTimer);
    const p = screen.getCursorScreenPoint();
    const b = miniWin.getBounds();
    // The visible pill is inset 6px inside the window.
    const inside = p.x >= b.x + 6 && p.x <= b.x + b.width - 6 && p.y >= b.y + 6 && p.y <= b.y + b.height - 6;
    if (inside) expandMini();
    else if (miniExpanded && !shrinkTimer) shrinkTimer = setTimeout(() => {
      shrinkTimer = null;
      shrinkMini();
    }, MINI_SHRINK_DELAY);
  }, 100);
}

function openMini(auto = false) {
  if (miniWin) {
    miniWin.showInactive();
    return;
  }
  miniAuto = auto;
  miniExpanded = false;
  const { workArea } = screen.getPrimaryDisplay();
  const { width, height } = MINI_SMALL;
  miniWin = new BrowserWindow({
    width,
    height,
    x: workArea.x + workArea.width - width - 24,
    y: workArea.y + 24,
    frame: false,
    transparent: true, // lets the pill shape have fully round ends
    resizable: false,
    maximizable: false,
    minimizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    focusable: true,
    show: false, // shown with showInactive below, so it doesn't take focus from the app you're using
    webPreferences: { preload: PRELOAD, spellcheck: false },
  });
  // 'screen-saver' is the highest always-on-top level, above normal and most full-screen windows.
  // Windows sometimes drops a window's top-most flag when other apps take focus, so it is re-applied every few seconds.
  const pin = () => {
    if (!miniWin) return;
    miniWin.setAlwaysOnTop(true, 'screen-saver');
    miniWin.moveTop();
  };
  pin();
  miniWin.on('blur', pin);
  pinTimer = setInterval(pin, 3000);
  load(miniWin, 'mini');
  miniWin.webContents.once('did-finish-load', () => {
    if (!miniWin) return;
    miniWin.showInactive();
    pin();
    watchMiniHover();
  });
  if (mainWin) mainWin.webContents.send('mini-opened');
  miniWin.on('closed', () => {
    miniWin = null;
    miniExpanded = false;
    clearInterval(pinTimer);
    clearInterval(hoverTimer);
    clearTimeout(shrinkTimer);
    shrinkTimer = null;
    if (mainWin) mainWin.webContents.send('mini-closed');
  });
}

function closeMini() {
  if (miniWin) miniWin.close();
}

ipcMain.on('timer-state', (_e, state) => {
  const newSession = state && state.mode !== 'idle' && (!lastState || lastState.startedAt !== state.startedAt);
  lastState = state;
  if (newSession) miniDismissed = false;
  if (miniWin) miniWin.webContents.send('timer-state', state);
  // An automatically opened floating timer goes away when the session ends.
  if (state && state.mode === 'idle' && miniWin && miniAuto) closeMini();
  // Starting a session from the end-of-session popup while the app is in the background.
  if (newSession && mainWin && !mainWin.isFocused()) maybeAutoFloat();
});

ipcMain.handle('get-state', () => lastState);

ipcMain.on('toggle-mini', (e, show) => {
  if (show) return openMini(false);
  // Closed with its own X during a session: respect that until the next session.
  if (miniWin && e.sender === miniWin.webContents && sessionRunning()) miniDismissed = true;
  closeMini();
});

// ---------- End-of-session popup ----------
let alertWin = null;
let alertData = null;

function openAlert(data) {
  alertData = data;
  if (alertWin) alertWin.close();
  const width = 460;
  const height = 460;
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  alertWin = new BrowserWindow({
    width,
    height,
    x: Math.round(workArea.x + (workArea.width - width) / 2),
    y: Math.round(workArea.y + (workArea.height - height) / 2),
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    hasShadow: false,
    show: false,
    title: 'Stint',
    icon: appIcon(),
    webPreferences: { preload: PRELOAD, spellcheck: false },
  });
  alertWin.setAlwaysOnTop(true, 'screen-saver');
  load(alertWin, 'alert');
  alertWin.once('ready-to-show', () => {
    alertWin.show();
    alertWin.focus();
  });
  alertWin.on('closed', () => {
    alertWin = null;
  });
}

// Called by the app when a session or break ends. Returns true when the popup was shown,
// false when the app window is already in front (it then shows its own message).
ipcMain.handle('session-ended', (_e, data) => {
  const inFront = mainWin && mainWin.isVisible() && !mainWin.isMinimized() && mainWin.isFocused();
  if (inFront) return false;
  openAlert(data);
  if (mainWin) mainWin.flashFrame(true);
  return true;
});

ipcMain.handle('get-alert', () => alertData);

ipcMain.on('alert-command', (_e, cmd) => {
  if (alertWin) alertWin.close();
  if (mainWin) mainWin.flashFrame(false);
  if (cmd === 'open') showMain();
  if (mainWin) mainWin.webContents.send('alert-command', cmd);
});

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

// ---------- AI (optional, off until you turn it on and add a key) ----------
let ai = null;
// Errors go back as { error } so the page can show the message instead of failing.
const safely = (fn) => async (_e, ...args) => {
  try {
    return await fn(...args);
  } catch (err) {
    return { error: err.message };
  }
};
ipcMain.handle('ai-status', () => ai.status());
ipcMain.handle(
  'ai-set',
  safely((patch = {}) => {
    if ('key' in patch) ai.setKey(patch.key);
    if ('enabled' in patch) writeSettings({ aiEnabled: Boolean(patch.enabled) });
    if ('role' in patch) writeSettings({ role: String(patch.role || '').trim().slice(0, 60) || 'Software engineer' });
    return ai.status();
  }),
);
ipcMain.handle(
  'ai-import-lisan',
  safely(() => {
    ai.importFromLisan();
    return ai.status();
  }),
);
ipcMain.handle('ai-categories', () => ai.getCategories());
ipcMain.handle('ai-classify', safely((items) => ai.classify(items)));
ipcMain.handle('ai-clear', () => ai.clearCategories());
ipcMain.handle('ai-report', safely((stats) => ai.report(stats)));
ipcMain.handle('get-tracking', () => readSettings().tracking);
ipcMain.on('set-tracking', (_e, on) => setTracking(!!on));

app.whenReady().then(() => {
  if (!gotLock) return;
  tracker = new Tracker(path.join(app.getPath('userData'), 'activity'), TRACKER_EXE);
  ai = new AI(app.getPath('userData'), readSettings, writeSettings);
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
