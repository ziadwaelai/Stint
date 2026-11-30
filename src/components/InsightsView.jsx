import { motion } from 'framer-motion';
import { Clock, Trophy, Target, Flame } from 'lucide-react';
import { dayKey, fmtClock, fmtMinutes, streakOf } from '../lib.js';

const DOTS = ['#8b5cf6', '#ec4899', '#fb923c', '#22d3ee', '#34d399', '#facc15'];

export default function InsightsView({ sessions, plans }) {
  const today = dayKey();
  const todays = sessions.filter((s) => dayKey(s.start) === today).sort((a, b) => a.start - b.start);
  const minutes = todays.reduce((a, s) => a + s.minutes, 0);
  const completed = todays.filter((s) => s.completed).length;
  const streak = streakOf(sessions);
  const plan = plans[today] ?? [];
  const tasksDone = plan.filter((p) => p.done && p.text.trim()).length;

  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const k = dayKey(d);
    return {
      key: k,
      label: d.toLocaleDateString([], { weekday: 'short' }),
      minutes: sessions.filter((s) => dayKey(s.start) === k).reduce((a, s) => a + s.minutes, 0),
      isToday: k === today,
    };
  });
  const max = Math.max(60, ...week.map((w) => w.minutes));
  const weekTotal = week.reduce((a, w) => a + w.minutes, 0);

  const byTask = {};
  todays.forEach((s) => (byTask[s.task] = (byTask[s.task] ?? 0) + s.minutes));
  const topTask = Object.entries(byTask).sort((a, b) => b[1] - a[1])[0];

  const stats = [
    { label: 'Focused today', value: fmtMinutes(minutes), icon: Clock, c: '#8b5cf6' },
    { label: 'Full sessions', value: completed, icon: Trophy, c: '#ec4899' },
    { label: 'Top-3 tasks done', value: tasksDone, icon: Target, c: '#22d3ee' },
    { label: 'Day streak', value: streak, icon: Flame, c: '#fb923c' },
  ];

  return (
    <div className="insights">
      <header className="page-header">
        <div className="eyebrow">End of day report</div>
        <h1>
          Your <span className="grad-text">focus</span> story
        </h1>
      </header>

      <motion.div className="card summary-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
        {minutes === 0 ? (
          <p>No focus sessions yet today. Start with a short 15-minute session — starting is the hardest part.</p>
        ) : (
          <p>
            Today you focused for <b className="hl-violet">{fmtMinutes(minutes)}</b> across <b className="hl-pink">{todays.length} {todays.length === 1 ? 'session' : 'sessions'}</b>
            {topTask && (
              <>
                , mostly on <b className="hl-orange">{topTask[0]}</b>
              </>
            )}
            . {tasksDone > 0 ? `You finished ${tasksDone} of your top tasks.` : 'Keep going — tick off one of your top 3 next.'}
          </p>
        )}
      </motion.div>

      <div className="stats">
        {stats.map((s, i) => (
          <motion.div
            key={s.label}
            className="stat card"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 * i + 0.1 }}
          >
            <div className="stat-icon soft" style={{ '--c': s.c }}>
              <s.icon size={18} strokeWidth={2.4} />
            </div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </motion.div>
        ))}
      </div>

      <div className="insights-grid">
        <section className="card">
          <div className="card-head">
            <h2>This week</h2>
            <span className="muted small">{fmtMinutes(weekTotal)} total</span>
          </div>
          <div className="bars">
            {week.map((w, i) => (
              <div key={w.key} className={`bar-col ${w.isToday ? 'today' : ''}`}>
                <div className="bar-value">{w.minutes ? fmtMinutes(w.minutes) : ''}</div>
                <div className="bar-track">
                  <motion.div
                    className="bar-fill"
                    initial={{ height: 0 }}
                    animate={{ height: `${(w.minutes / max) * 100}%` }}
                    transition={{ type: 'spring', stiffness: 110, damping: 16, delay: 0.15 + i * 0.05 }}
                  />
                </div>
                <div className="bar-label">{w.label}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Today's timeline</h2>
            <span className="muted small">{todays.length} {todays.length === 1 ? 'session' : 'sessions'}</span>
          </div>
          {todays.length === 0 ? (
            <div className="empty">Your sessions will show up here.</div>
          ) : (
            <div className="timeline">
              {todays.map((s, i) => (
                <motion.div
                  key={s.id}
                  className="tl-row"
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 * i }}
                >
                  <span className="tl-dot" style={{ background: DOTS[i % DOTS.length], boxShadow: `0 0 12px ${DOTS[i % DOTS.length]}` }} />
                  <div className="tl-main">
                    <div className="tl-task">{s.task}</div>
                    <div className="tl-time">
                      {fmtClock(s.start)} – {fmtClock(s.end)}
                    </div>
                  </div>
                  <div className="tl-min">{fmtMinutes(s.minutes)}</div>
                  <span className={`tl-badge ${s.completed ? 'ok' : 'cut'}`}>{s.completed ? 'Completed' : 'Stopped'}</span>
                </motion.div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
