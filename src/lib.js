import { useEffect, useState } from 'react';

const noop = () => {};
const unsub = () => noop;

// Bridge to Electron. Falls back to no-ops so the UI also runs in a plain browser.
export const api = window.focusApi ?? {
  sendState: noop,
  getState: async () => null,
  onState: unsub,
  miniCommand: noop,
  onMiniCommand: unsub,
  toggleMini: noop,
  onMiniClosed: unsub,
  notify: (title, body) => {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  },
  onMiniOpened: unsub,
  onMiniExpand: unsub,
  sessionEnded: async () => false, // no popup window outside Electron: the app shows its own message
  getAlert: async () => null,
  alertCommand: noop,
  onAlertCommand: unsub,
  getActivity: null, // no tracker outside Electron; Insights shows demo data
  // No AI outside the desktop app.
  aiStatus: async () => ({ enabled: false, wanted: false, hasKey: false, keyHint: '', role: 'Software engineer', lisanAvailable: false }),
  aiSet: async () => ({ error: 'AI is only available in the desktop app.' }),
  aiImportLisan: async () => ({ error: 'AI is only available in the desktop app.' }),
  aiCategories: async () => ({}),
  aiClassify: async () => ({}),
  aiClear: async () => {},
  aiReport: async () => ({ error: 'AI is only available in the desktop app.' }),
  getTracking: async () => true,
  setTracking: noop,
  onTrackingChanged: unsub,
};

export const isDesktop = Boolean(window.focusApi);

/** A short three-note chime, generated in code (no sound file). */
export function playChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [659.25, 783.99, 1046.5]; // E5, G5, C6
    notes.forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.16;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.95);
    });
    setTimeout(() => ctx.close(), 1600);
  } catch {
    /* audio unavailable */
  }
}

export const IDLE = { mode: 'idle', task: '', durationMs: 0, endAt: 0, remainingMs: 0, paused: false, startedAt: 0 };

/** Current time that re-renders only the component using it, and only while `enabled` and visible. */
export function useNow(enabled, ms = 250) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!enabled) return undefined;
    let id = null;
    const start = () => {
      if (id === null && !document.hidden) {
        setNow(Date.now());
        id = setInterval(() => setNow(Date.now()), ms);
      }
    };
    const stop = () => {
      if (id !== null) clearInterval(id);
      id = null;
    };
    const onVis = () => (document.hidden ? stop() : start());
    start();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [enabled, ms]);
  return now;
}

export function remainingOf(timer, now) {
  if (!timer || timer.mode === 'idle') return 0;
  return timer.paused ? timer.remainingMs : Math.max(0, timer.endAt - now);
}

export function dayKey(d = new Date()) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

export function fmt(ms) {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function fmtMinutes(min) {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function fmtClock(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export function usePersistent(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable */
    }
  }, [key, value]);
  return [value, setValue];
}

export function streakOf(sessions) {
  const days = new Set(sessions.map((s) => dayKey(s.start)));
  const d = new Date();
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

// Stable ids so inputs keep focus between re-renders.
export const emptyPlan = (key) => [0, 1, 2].map((i) => ({ id: `${key}-${i}`, text: '', done: false }));
