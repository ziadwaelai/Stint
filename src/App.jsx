import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api, IDLE, remainingOf, fmt, uid, usePersistent } from './lib.js';
import Background from './components/Background.jsx';
import Sidebar from './components/Sidebar.jsx';
import TodayView from './components/TodayView.jsx';
import FocusView from './components/FocusView.jsx';
import InsightsView from './components/InsightsView.jsx';
import Celebration from './components/Celebration.jsx';

const pageMotion = {
  initial: { opacity: 0, y: 18, filter: 'blur(8px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -12, filter: 'blur(6px)' },
  transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
};

export default function App() {
  const [view, setView] = useState('today');
  const [timer, setTimer] = usePersistent('fn.timer', IDLE);
  const [sessions, setSessions] = usePersistent('fn.sessions', []);
  const [plans, setPlans] = usePersistent('fn.plans', {});
  const [miniOpen, setMiniOpen] = useState(false);
  const [celebrate, setCelebrate] = useState(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(i);
  }, []);

  const remaining = remainingOf(timer, now);

  const record = useCallback(
    (t, elapsedMs, completed) => {
      const minutes = Math.round(elapsedMs / 60000);
      if (minutes < 1) return;
      setSessions((s) => [
        ...s,
        { id: uid(), task: t.task || 'Focus time', start: t.startedAt || Date.now() - elapsedMs, end: Date.now(), minutes, completed },
      ]);
    },
    [setSessions],
  );

  const start = useCallback(
    (task, minutes, mode = 'focus') => {
      const ms = minutes * 60000;
      setTimer({ mode, task, durationMs: ms, endAt: Date.now() + ms, remainingMs: ms, paused: false, startedAt: Date.now() });
      setCelebrate(null);
      if (mode === 'focus') setView('focus');
    },
    [setTimer],
  );

  const togglePause = () =>
    setTimer((t) => {
      if (t.mode === 'idle') return t;
      return t.paused
        ? { ...t, paused: false, endAt: Date.now() + t.remainingMs }
        : { ...t, paused: true, remainingMs: Math.max(0, t.endAt - Date.now()) };
    });

  const addFive = () =>
    setTimer((t) =>
      t.paused
        ? { ...t, remainingMs: t.remainingMs + 300000, durationMs: t.durationMs + 300000 }
        : { ...t, endAt: t.endAt + 300000, durationMs: t.durationMs + 300000 },
    );

  const stop = () => {
    if (timer.mode === 'focus') record(timer, timer.durationMs - remaining, false);
    setTimer(IDLE);
  };

  // Finish a session when the clock reaches zero.
  useEffect(() => {
    if (timer.mode === 'idle' || timer.paused || remaining > 0) return;
    const t = timer;
    setTimer(IDLE);
    if (t.mode === 'focus') {
      record(t, t.durationMs, true);
      api.notify('Focus complete 🎉', `Great work on "${t.task || 'your task'}". Time for a short break.`);
      setCelebrate({ type: 'focus', task: t.task, minutes: Math.round(t.durationMs / 60000) });
      setView('focus');
    } else {
      api.notify('Break is over ☀️', 'Ready for the next focus session?');
      setCelebrate({ type: 'break' });
    }
  }, [remaining, timer, record, setTimer]);

  // Keep the floating mini timer in sync.
  useEffect(() => {
    api.sendState(timer);
  }, [timer]);

  const handlers = useRef({});
  handlers.current = { togglePause, stop };
  useEffect(
    () =>
      api.onMiniCommand((cmd) => {
        if (cmd === 'toggle-pause') handlers.current.togglePause();
        if (cmd === 'stop') handlers.current.stop();
        if (cmd === 'open') setView('focus');
      }),
    [],
  );
  useEffect(() => api.onMiniClosed(() => setMiniOpen(false)), []);

  const toggleMini = () => {
    api.toggleMini(!miniOpen);
    setMiniOpen(!miniOpen);
  };

  useEffect(() => {
    document.title = timer.mode === 'idle' ? 'Focus Ninja' : `${fmt(remaining)} · ${timer.task || 'Focus'}`;
  }, [remaining, timer]);

  const shared = { timer, remaining, sessions, plans, setPlans, onStart: start };

  return (
    <div className={`app mode-${timer.mode}`}>
      <Background mode={timer.mode === 'break' ? 'break' : 'focus'} active={timer.mode !== 'idle' && !timer.paused} />
      <div className="titlebar" />
      <Sidebar view={view} setView={setView} timer={timer} remaining={remaining} miniOpen={miniOpen} onToggleMini={toggleMini} />
      <main className="content">
        <AnimatePresence mode="wait">
          <motion.div key={view} className="page" {...pageMotion}>
            {view === 'today' && <TodayView {...shared} />}
            {view === 'focus' && (
              <FocusView
                {...shared}
                onTogglePause={togglePause}
                onStop={stop}
                onAddFive={addFive}
                miniOpen={miniOpen}
                onToggleMini={toggleMini}
              />
            )}
            {view === 'insights' && <InsightsView {...shared} />}
          </motion.div>
        </AnimatePresence>
      </main>
      <AnimatePresence>
        {celebrate && (
          <Celebration
            data={celebrate}
            onBreak={() => start('Break', 5, 'break')}
            onAgain={() => start(celebrate.task || 'Focus time', 25)}
            onClose={() => setCelebrate(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
