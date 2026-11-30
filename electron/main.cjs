const { app, BrowserWindow, ipcMain, screen, Notification, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { Tracker } = require('./tracker.cjs');
const { makeIconPng } = require('./icon.cjs');

const DEV_URL = process.env.VITE_DEV_SERVER_URL;
const PRELOAD = path.join(__dirname, 'preload.cjs');

let mainWin = null;
let miniWin = null;
let lastState = null;
let tray = null;
let tracker = null;
let quitting = false;
let trayHintShown = false;

app.setAppUserModelId('com.focusninja.app');

// Only one copy of the app at a time (two would double-count activity).
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else app.on('second-instance', () => showMain());

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
function readSettings() {
  try {
    return { tracking: true, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) };
  } catch {
    return { tracking: true };
  }
}
function writeSettings(patch) {
  const next = { ...readSettings(), ...patch };
  fs.writeFileSync(settingsFile(), JSON.stringify(next));
  return next;
}

function showMain() {
  if (!mainWin) return createMain();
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
  const on = readSettings().tracking;
  tray.setToolTip(on ? 'Focus Ninja — tracking your activity' : 'Focus Ninja — tracking paused');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open Focus Ninja', click: showMain },
      { label: on ? 'Pause activity tracking' : 'Resume activity tracking', click: () => setTracking(!on) },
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

function createMain() {
  mainWin = new BrowserWindow({
    width: 1120,
    height: 760,
    minWidth: 940,
    minHeight: 640,
    backgroundColor: '#e8ecf1',
    title: 'Focus Ninja',
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#e8ecf1', symbolColor: '#1c212b', height: 44 },
    show: false,
    webPreferences: { preload: PRELOAD },
  });
  mainWin.once('ready-to-show', () => mainWin.show());
  load(mainWin);
  // Closing the window hides it to the tray so activity tracking keeps running.
  mainWin.on('close', (e) => {
    if (quitting) return;
    e.preventDefault();
    mainWin.hide();
    if (!trayHintShown && Notification.isSupported()) {
      trayHintShown = true;
      new Notification({
        title: 'Focus Ninja is still running',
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
    webPreferences: { preload: PRELOAD },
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
  if (!mainWin) return;
  if (cmd === 'open') {
    if (mainWin.isMinimized()) mainWin.restore();
    mainWin.show();
    mainWin.focus();
  }
  mainWin.webContents.send('mini-command', cmd);
});

ipcMain.on('notify', (_e, { title, body }) => {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title, body });
  n.on('click', () => {
    if (mainWin) {
      mainWin.show();
      mainWin.focus();
    }
  });
  n.show();
});

ipcMain.handle('get-activity', (_e, day) => tracker.getDay(day));
ipcMain.handle('get-tracking', () => readSettings().tracking);
ipcMain.on('set-tracking', (_e, on) => setTracking(!!on));

app.whenReady().then(() => {
  if (!gotLock) return;
  tracker =new Tracker(path.join(app.getPath('userData'), 'activity'));
  if (readSettings().tracking) tracker.start();
  createTray();
  createMain();
  app.on('activate', showMain);
});

app.on('before-quit', () => {
  quitting = true;
  if (tracker) tracker.stop();
});

app.on('window-all-closed', () => {
  if (quitting) app.quit();
});
