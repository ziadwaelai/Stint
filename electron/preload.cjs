const { contextBridge, ipcRenderer } = require('electron');

function listen(channel, cb) {
  const handler = (_e, payload) => cb(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

contextBridge.exposeInMainWorld('focusApi', {
  sendState: (state) => ipcRenderer.send('timer-state', state),
  getState: () => ipcRenderer.invoke('get-state'),
  onState: (cb) => listen('timer-state', cb),
  miniCommand: (cmd) => ipcRenderer.send('mini-command', cmd),
  onMiniCommand: (cb) => listen('mini-command', cb),
  toggleMini: (show) => ipcRenderer.send('toggle-mini', show),
  onMiniClosed: (cb) => listen('mini-closed', cb),
  onMiniOpened: (cb) => listen('mini-opened', cb),
  onMiniExpand: (cb) => listen('mini-expand', cb),
  sessionEnded: (data) => ipcRenderer.invoke('session-ended', data),
  getAlert: () => ipcRenderer.invoke('get-alert'),
  alertCommand: (cmd) => ipcRenderer.send('alert-command', cmd),
  onAlertCommand: (cb) => listen('alert-command', cb),
  notify: (title, body) => ipcRenderer.send('notify', { title, body }),
  getActivity: (day) => ipcRenderer.invoke('get-activity', day),
  getTracking: () => ipcRenderer.invoke('get-tracking'),
  setTracking: (on) => ipcRenderer.send('set-tracking', on),
  onTrackingChanged: (cb) => listen('tracking-changed', cb),
});
