import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play } from 'lucide-react';
import StartForm from './StartForm.jsx';
import { dayKey, emptyPlan, greeting, streakOf, usePersistent } from '../lib.js';

const GRASS = '#18a065';

// Greeting with the user's own name, which they type once and can change by clicking it.
function Greeting() {
  const [name, setName] = usePersistent('fn.name', '');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const save = (e) => {
    e.preventDefault();
    setName(draft.trim());
    setEditing(false);
  };

  if (editing || !name) {
    return (
      <form className="name-form" onSubmit={save}>
        <h1>{greeting()},</h1>
        <input
          className="name-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={() => setEditing(true)}
          placeholder="your name"
          aria-label="Your name"
          maxLength={30}
          autoFocus={editing}
        />
        {editing && (
          <button type="submit" className="btn-soft name-save">
            Save
          </button>
        )}
      </form>
    );
  }
  return (
    <h1>
      {greeting()},{' '}
      <button
        className="name-btn"
        onClick={() => {
          setDraft(name);
          setEditing(true);
        }}
        title="Change your name"
      >
        {name}
      </button>
    </h1>
  );
}

function Check({ done }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24">
      <circle
        cx="12"
        cy="12"
        r="10"
        strokeWidth="1.75"
        fill={done ? GRASS : 'transparent'}
        stroke={done ? GRASS : '#c9d0da'}
        style={{ transition: 'fill .2s ease, stroke .2s ease' }}
      />
      <motion.path
        d="M7.5 12.5l3 3L16.5 9"
        fill="none"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={false}
        animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
        transition={{ duration: 0.25, delay: done ? 0.06 : 0 }}
      />
    </svg>
  );
}

function Minutes({ value }) {
  if (value < 60) {
    return (
      <>
        {value}
        <small>m</small>
      </>
    );
  }
  return (
    <>
      {Math.floor(value / 60)}
      <small>h</small> {value % 60}
      <small>m</small>
    </>
  );
}

function ReportBanner({ report, onOpenReport, onReportSeen }) {
  if (!report?.report) return null;
  return (
    <div className="report-banner">
      <div>
        <b>Your weekly report is ready</b>
        <span>{report.report.headline}</span>
      </div>
      <button
        className="btn-primary"
        onClick={() => {
          onReportSeen();
          onOpenReport();
        }}
      >
        Read it
      </button>
      <button className="link-btn" onClick={onReportSeen}>
        Later
      </button>
    </div>
  );
}

export default function TodayView({ sessions, plans, setPlans, onStart, timer, report, onOpenReport, onReportSeen }) {
  const key = dayKey();
  const plan = plans[key] ?? emptyPlan(key);
  const todays = sessions.filter((s) => dayKey(s.start) === key);
  const minutes = todays.reduce((a, s) => a + s.minutes, 0);
  const streak = streakOf(sessions);
  const doneCount = plan.filter((p) => p.done && p.text.trim()).length;

  const update = (id, patch) => setPlans((all) => ({ ...all, [key]: (all[key] ?? plan).map((p) => (p.id === id ? { ...p, ...patch } : p)) }));

  const dateLabel = new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <div className="today">
      <header className="page-header">
        <Greeting />
        <p className="sub">{dateLabel}. Pick three things that matter today, then work on one at a time.</p>
      </header>

      <ReportBanner report={report} onOpenReport={onOpenReport} onReportSeen={onReportSeen} />

      <div className="readout">
        <div className="readout-item">
          <div className="readout-value">
            <Minutes value={minutes} />
          </div>
          <div className="readout-label">focused today</div>
        </div>
        <div className="readout-item">
          <div className="readout-value">{todays.length}</div>
          <div className="readout-label">{todays.length === 1 ? 'session' : 'sessions'}</div>
        </div>
        <div className="readout-item">
          <div className="readout-value">
            {streak}
            <small>{streak === 1 ? 'day' : 'days'}</small>
          </div>
          <div className="readout-label">in a row</div>
        </div>
        <div className="readout-item">
          <div className="readout-value">
            {doneCount}
            <small>of 3</small>
          </div>
          <div className="readout-label">top tasks done</div>
        </div>
      </div>

      <div className="today-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>Top three for today</h2>
            <span className="small">In order of importance</span>
          </div>
          <div className="plan-list">
            {plan.map((p, i) => (
              <div key={p.id} className={`plan-row ${p.done ? 'done' : ''}`}>
                <span className="plan-num">{i + 1}</span>
                <input
                  className="plan-input"
                  value={p.text}
                  placeholder={['The one that matters most', 'Next most important', 'If there is time'][i]}
                  onChange={(e) => update(p.id, { text: e.target.value })}
                  aria-label={`Task ${i + 1}`}
                />
                <AnimatePresence>
                  {p.text.trim() && !p.done && timer.mode === 'idle' && (
                    <motion.button
                      className="play-btn"
                      onClick={() => onStart(p.text.trim(), 25)}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      title="Focus on this for 25 minutes"
                    >
                      <Play size={11} fill="currentColor" /> Start
                    </motion.button>
                  )}
                </AnimatePresence>
                <button
                  className="check-btn"
                  onClick={() => p.text.trim() && update(p.id, { done: !p.done })}
                  title={p.done ? 'Mark as not done' : 'Mark as done'}
                  aria-label={p.done ? 'Mark as not done' : 'Mark as done'}
                >
                  <Check done={p.done} />
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Start a session</h2>
          </div>
          {timer.mode === 'idle' ? (
            <StartForm onStart={onStart} compact />
          ) : (
            <div className="busy-note">
              <span className="live-dot" /> A session is running. Open Focus to see the timer.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
