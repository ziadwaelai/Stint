import { useState } from 'react';
import { motion } from 'framer-motion';
import { Play } from 'lucide-react';

const presets = [
  { m: 15, label: 'Quick' },
  { m: 25, label: 'Pomodoro' },
  { m: 50, label: 'Deep work' },
  { m: 90, label: 'Long run' },
];

export default function StartForm({ onStart, defaultTask = '', compact = false }) {
  const [task, setTask] = useState(defaultTask);
  const [minutes, setMinutes] = useState(25);

  return (
    <form
      className={`start-form ${compact ? 'compact' : ''}`}
      onSubmit={(e) => {
        e.preventDefault();
        onStart(task.trim() || 'Focus time', minutes);
      }}
    >
      <label className="field-label" htmlFor="task">
        What will you work on?
      </label>
      <input
        id="task"
        className="text-input"
        placeholder="Fix the order sync bug"
        value={task}
        onChange={(e) => setTask(e.target.value)}
        autoComplete="off"
      />
      <div className="chips" role="radiogroup" aria-label="Session length">
        {presets.map((p) => {
          const active = minutes === p.m;
          return (
            <button
              type="button"
              key={p.m}
              role="radio"
              aria-checked={active}
              className={`chip ${active ? 'active' : ''}`}
              onClick={() => setMinutes(p.m)}
            >
              {active && <motion.span layoutId="chip-active" className="chip-bg" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
              <span className="chip-min">
                {p.m}
                <small>min</small>
              </span>
              <span className="chip-label">{p.label}</span>
            </button>
          );
        })}
      </div>
      <motion.button type="submit" className="btn-primary" whileTap={{ scale: 0.98 }}>
        <Play size={16} fill="currentColor" />
        Start {minutes} minutes
      </motion.button>
    </form>
  );
}
