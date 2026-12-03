import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api, dayKey, IDLE, isDesktop, playChime, remainingOf, fmt, uid, usePersistent } from './lib.js';
import Sidebar from './components/Sidebar.jsx';
import TodayView from './components/TodayView.jsx';
import FocusView from './components/FocusView.jsx';
import InsightsView from './components/InsightsView.jsx';
import Celebration from './components/Celebration.jsx';
import SettingsView from './components/SettingsView.jsx';
import ReportsView from './components/ReportsView.jsx';
import { generateReport, reportId, windowEnd } from './report.js';

const pageMotion = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.15 },
};

export default function App() {
  // `?view=focus` or `?view=insights` opens a specific screen (handy for screenshots and the browser preview).
  const [view, setView] = useState(() => {
    const v = new URLSearchParams(window.location.search).get('view');
    return ['today', 'focus', 'insights', 'reports', 'settings'].includes(v) ? v : 'today';
  });
  const [timer, setTimer] = usePersistent('fn.timer', IDLE);
  const [sessions, setSessions] = usePersistent('fn.sessions', []);
  const [plans, setPlans] = usePersistent('fn.plans', {});
  const [miniOpen, setMiniOpen] = useState(false);
  const [celebrate, setCelebrate] = useState(null);
  const lastTask = useRef(timer.mode === 'focus' ? timer.task : '');

  const running = timer.mode !== 'idle' && !timer.paused;

  // ---------- Weekly reports: one per 7-day window, saved so you can look back week by week ----------
  // The report for the 7 days ending yesterday is written the first time the app opens each day.
  const [reports, setReports] = usePersistent('fn.reports', {});
  const [reportSeen, setReportSeen] = usePersistent('fn.reportSeen', '');
  const [generatingId, setGeneratingId] = useState(null);
  const busy = useRef(false);
  const makeReport = useCallback(
    async (end) => {
      if (busy.current) return; // one at a time, to save the free AI quota
      busy.current = true;
      const id = reportId(end);
      setGeneratingId(id);
      try {
        let next;
        try {
          next = await generateReport(end, JSON.parse(localStorage.getItem('fn.sessions') || '[]'));
        } catch (err) {
          next = { id, generatedAt: Date.now(), report: null, source: 'empty', error: err.message };
        }
        // Keep the last 26 weeks.
        setReports((all) => Object.fromEntries(Object.entries({ ...all, [id]: next }).sort().slice(-26)));
        if (id === reportId(windowEnd(0)) && next.report && !document.hasFocus()) api.notify('Your weekly report is ready', next.report.headline);
      } finally {
        busy.current = false;
        setGeneratingId(null);
      }
    },
    [setReports],
  );
  useEffect(() => {
    const check = () => {
      const all = JSON.parse(localStorage.getItem('fn.reports') || '{}');
      const end = windowEnd(0);
      if (!all[reportId(end)]) makeReport(end);
    };
    check();
    const timerId = setInterval(check, 30 * 60000); // also catches a new day while the app stays open
    return () => clearInterval(timerId);
  }, [makeReport]);
  const latest = reports[reportId(windowEnd(0))];
  const reportProps = {
    report: latest && reportSeen !== latest.id ? latest : null,
    onReportSeen: () => latest && setReportSeen(latest.id),
    onOpenReport: () => setView('reports'),
  };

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
    if (timer.mode === 'focus') record(timer, timer.durationMs - remainingOf(timer, Date.now()), false);
    setTimer(IDLE);
  };

  // One alarm at the end of the session instead of checking the clock all the time.
  useEffect(() => {
    if (!running) return undefined;
    const finish = async () => {
      const t = timer;
      setTimer(IDLE);
      let data;
      if (t.mode === 'focus') {
        record(t, t.durationMs, true);
        lastTask.current = t.task || 'Focus time';
        data = { type: 'focus', task: t.task, minutes: Math.round(t.durationMs / 60000) };
      } else {
        data = { type: 'break', task: lastTask.current };
      }
      setView('focus');
      // In another app: the desktop shows an always-on-top popup with a chime.
      // App already in front: show the message here instead.
      const shownAsPopup = await api.sessionEnded(data);
      if (!shownAsPopup) {
        setCelebrate(data);
        playChime();
      }
    };
    const id = setTimeout(finish, Math.max(0, timer.endAt - Date.now()));
    return () => clearTimeout(id);
  }, [running, timer, record, setTimer]);

  // Window title shows the countdown; updated directly, without re-rendering React.
  useEffect(() => {
    if (timer.mode === 'idle') {
      document.title = 'Stint';
      return undefined;
    }
    const update = () => {
      document.title = `${fmt(remainingOf(timer, Date.now()))} left on ${timer.task || 'focus'}`;
    };
    update();
    if (timer.paused) return undefined;
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [timer]);

  // Browser-only demo (`?view=focus&demo=1`): shows a session 60% done, for screenshots. Ignored in the desktop app.
  useEffect(() => {
    if (isDesktop || !new URLSearchParams(window.location.search).has('demo')) return;
    const total = 25 * 60000;
    setTimer({ mode: 'focus', task: 'Fix the order sync bug', durationMs: total, endAt: Date.now() + total * 0.4, remainingMs: total * 0.4, paused: false, startedAt: Date.now() - total * 0.6 });
  }, [setTimer]);

  // Keep the floating timer in sync.
  useEffect(() => {
    api.sendState(timer);
  }, [timer]);

  const handlers = useRef({});
  handlers.current = { togglePause, stop, start };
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
  useEffect(() => api.onMiniOpened(() => setMiniOpen(true)), []);

  // Buttons pressed in the on-screen popup.
  useEffect(
    () =>
      api.onAlertCommand((cmd) => {
        if (cmd === 'break') handlers.current.start('Break', 5, 'break');
        if (cmd === 'again') handlers.current.start(lastTask.current || 'Focus time', 25);
      }),
    [],
  );

  const toggleMini = () => {
    api.toggleMini(!miniOpen);
    setMiniOpen(!miniOpen);
  };

  const shared = { timer, sessions, plans, setPlans, onStart: start };

  return (
    <div className={`app mode-${timer.mode}`}>
      <div className="titlebar" />
      <Sidebar view={view} setView={setView} timer={timer} miniOpen={miniOpen} onToggleMini={toggleMini} />
      <main className="content">
        <AnimatePresence mode="wait">
          <motion.div key={view} className="page" {...pageMotion}>
            {view === 'today' && <TodayView {...shared} {...reportProps} />}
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
            {view === 'reports' && (
              <ReportsView
                reports={reports}
                generatingId={generatingId}
                onGenerate={makeReport}
                onOpenSettings={() => setView('settings')}
                onSeen={reportProps.onReportSeen}
              />
            )}
            {view === 'settings' && <SettingsView />}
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
