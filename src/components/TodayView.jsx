import { motion, AnimatePresence } from 'framer-motion';
import { Clock, Flame, CheckCircle2, Play, Sparkles } from 'lucide-react';
import StartForm from './StartForm.jsx';
import { dayKey, emptyPlan, fmtMinutes, greeting, streakOf } from '../lib.js';

const container = { animate: { transition: { staggerChildren: 0.07 } } };
const item = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
};

const BADGES = ['#8b5cf6', '#ec4899', '#fb923c'];

function Check({ done, color }) {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26">
      <circle
        cx="13"
        cy="13"
        r="11"
        strokeWidth="2"
        fill={done ? color : 'transparent'}
        stroke={done ? color : 'rgba(255,255,255,0.28)'}
        style={{ transition: 'fill .25s ease, stroke .25s ease' }}
      />
      <motion.path
        d="M8 13.5l3.4 3.4L18.2 9.6"
        fill="none"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={false}
        animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
        transition={{ duration: 0.3, delay: done ? 0.08 : 0 }}
      />
    </svg>
  );
}

export default function TodayView({ sessions, plans, setPlans, onStart, timer }) {
  const key = dayKey();
  const plan = plans[key] ?? emptyPlan(key);
  const todays = sessions.filter((s) => dayKey(s.start) === key);
  const minutes = todays.reduce((a, s) => a + s.minutes, 0);
  const streak = streakOf(sessions);
  const doneCount = plan.filter((p) => p.done && p.text.trim()).length;
  const planned = plan.filter((p) => p.text.trim()).length;

  const update = (id, patch) => setPlans((all) => ({ ...all, [key]: (all[key] ?? plan).map((p) => (p.id === id ? { ...p, ...patch } : p)) }));

  const stats = [
    { label: 'Focused today', value: fmtMinutes(minutes), icon: Clock, grad: 'linear-gradient(135deg,#8b5cf6,#6366f1)' },
    { label: 'Sessions', value: todays.length, icon: Sparkles, grad: 'linear-gradient(135deg,#ec4899,#f43f5e)' },
    { label: 'Day streak', value: `${streak} ${streak === 1 ? 'day' : 'days'}`, icon: Flame, grad: 'linear-gradient(135deg,#fb923c,#facc15)' },
    { label: 'Tasks done', value: `${doneCount}/${planned || 3}`, icon: CheckCircle2, grad: 'linear-gradient(135deg,#22d3ee,#34d399)' },
  ];

  const dateLabel = new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <motion.div className="today" variants={container} initial="initial" animate="animate">
      <motion.header className="page-header" variants={item}>
        <div className="eyebrow">{dateLabel}</div>
        <h1>
          {greeting()}, <span className="grad-text">ninja</span> 👋
        </h1>
        <p className="sub">Plan your top 3, then focus on one at a time.</p>
      </motion.header>

      <motion.div className="stats" variants={item}>
        {stats.map((s) => (
          <motion.div key={s.label} className="stat card" whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }}>
            <div className="stat-icon" style={{ background: s.grad }}>
              <s.icon size={18} strokeWidth={2.4} />
            </div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </motion.div>
        ))}
      </motion.div>

      <div className="today-grid">
        <motion.section className="card plan-card" variants={item}>
          <div className="card-head">
            <h2>Today's top 3</h2>
            <span className="muted small">If you only do these, it's a good day.</span>
          </div>
          <div className="plan-list">
            {plan.map((p, i) => (
              <motion.div key={p.id} className={`plan-row ${p.done ? 'done' : ''}`} layout style={{ '--c': BADGES[i] }}>
                <button className="check-btn" onClick={() => p.text.trim() && update(p.id, { done: !p.done })} title="Mark done">
                  <Check done={p.done} color={BADGES[i]} />
                </button>
                <input
                  className="plan-input"
                  value={p.text}
                  placeholder={['Most important task', 'Second task', 'Third task'][i]}
                  onChange={(e) => update(p.id, { text: e.target.value })}
                />
                <AnimatePresence>
                  {p.text.trim() && !p.done && timer.mode === 'idle' && (
                    <motion.button
                      className="play-btn"
                      onClick={() => onStart(p.text.trim(), 25)}
                      initial={{ opacity: 0, scale: 0.6 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.6 }}
                      whileHover={{ scale: 1.12 }}
                      whileTap={{ scale: 0.9 }}
                      title="Focus on this for 25 min"
                    >
                      <Play size={14} fill="currentColor" />
                    </motion.button>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </div>
          <div className="progress-track">
            <motion.div
              className="progress-fill"
              animate={{ width: `${planned ? (doneCount / planned) * 100 : 0}%` }}
              transition={{ type: 'spring', stiffness: 120, damping: 20 }}
            />
          </div>
        </motion.section>

        <motion.section className="card" variants={item}>
          <div className="card-head">
            <h2>Quick start</h2>
            <span className="muted small">One task. One timer. No tabs.</span>
          </div>
          {timer.mode === 'idle' ? (
            <StartForm onStart={onStart} compact />
          ) : (
            <div className="busy-note">
              <span className="live-dot" /> A session is running — open <b>Focus</b> to see it.
            </div>
          )}
        </motion.section>
      </div>
    </motion.div>
  );
}
