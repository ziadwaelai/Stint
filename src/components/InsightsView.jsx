import { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Target } from 'lucide-react';
import { dayKey, fmtClock, fmtMinutes } from '../lib.js';
import ActivityPanel from './ActivityPanel.jsx';

const DOTS = ['#8b5cf6', '#ec4899', '#fb923c', '#22d3ee', '#34d399', '#facc15'];

function shift(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export default function InsightsView({ sessions, plans }) {
  const [date, setDate] = useState(() => new Date());
  const day = dayKey(date);
  const today = dayKey();
  const isToday = day === today;

  const daySessions = sessions.filter((s) => dayKey(s.start) === day).sort((a, b) => a.start - b.start);
  const minutes = daySessions.reduce((a, s) => a + s.minutes, 0);
  const plan = plans[day] ?? [];
  const tasksDone = plan.filter((p) => p.done && p.text.trim()).length;

  const week = Array.from({ length: 7 }, (_, i) => {
    const d = shift(date, i - 6);
    const k = dayKey(d);
    return {
      key: k,
      date: d,
      label: d.toLocaleDateString([], { weekday: 'short' }),
      minutes: sessions.filter((s) => dayKey(s.start) === k).reduce((a, s) => a + s.minutes, 0),
      selected: k === day,
    };
  });
  const max = Math.max(60, ...week.map((w) => w.minutes));

  const label = isToday
    ? 'Today'
    : day === dayKey(shift(new Date(), -1))
      ? 'Yesterday'
      : date.toLocaleDateString([], { weekday: 'long' });

  return (
    <div className="insights">
      <header className="page-header insights-header">
        <div>
          <div className="eyebrow">Insights</div>
          <h1>
            Where does your <span className="grad-text">time</span> go?
          </h1>
        </div>
        <div className="day-nav">
          <motion.button className="day-btn" onClick={() => setDate(shift(date, -1))} whileTap={{ scale: 0.9 }} title="Previous day">
            <ChevronLeft size={18} />
          </motion.button>
          <div className="day-label">
            <b>{label}</b>
            <span>{date.toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
          </div>
          <motion.button
            className="day-btn"
            onClick={() => setDate(shift(date, 1))}
            disabled={isToday}
            whileTap={{ scale: 0.9 }}
            title="Next day"
          >
            <ChevronRight size={18} />
          </motion.button>
        </div>
      </header>

      <motion.div key={day} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
        <ActivityPanel day={day} isToday={isToday} />

        <section className="focus-section">
          <div className="section-head">
            <div>
              <h2>
                <Target size={18} /> Focus sessions
              </h2>
              <p className="muted small">
                {minutes
                  ? `${fmtMinutes(minutes)} in ${daySessions.length} ${daySessions.length === 1 ? 'session' : 'sessions'} · ${tasksDone} top-3 ${tasksDone === 1 ? 'task' : 'tasks'} done`
                  : 'No focus sessions this day.'}
              </p>
            </div>
          </div>

          <div className="insights-grid">
            <section className="card">
              <div className="card-head">
                <h2>Focus this week</h2>
                <span className="muted small">{fmtMinutes(week.reduce((a, w) => a + w.minutes, 0))} total</span>
              </div>
              <div className="bars">
                {week.map((w, i) => (
                  <button key={w.key} className={`bar-col ${w.selected ? 'today' : ''}`} onClick={() => setDate(w.date)}>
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
                  </button>
                ))}
              </div>
            </section>

            <section className="card">
              <div className="card-head">
                <h2>Session log</h2>
                <span className="muted small">
                  {daySessions.length} {daySessions.length === 1 ? 'session' : 'sessions'}
                </span>
              </div>
              {daySessions.length === 0 ? (
                <div className="empty">Your focus sessions will show up here.</div>
              ) : (
                <div className="timeline">
                  {daySessions.map((s, i) => (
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
        </section>
      </motion.div>
    </div>
  );
}
