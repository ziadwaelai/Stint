import { useState } from 'react';
import { motion } from 'framer-motion';
import { Play } from 'lucide-react';

const presets = [
  { m: 15, label: 'Quick', color: '#22d3ee' },
  { m: 25, label: 'Pomodoro', color: '#ec4899' },
  { m: 50, label: 'Deep work', color: '#8b5cf6' },
  { m: 90, label: 'Flow', color: '#fb923c' },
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
      <label className="field-label" htmlFor="task">What will you focus on?</label>
      <input
        id="task"
        className="text-input"
        placeholder="e.g. Fix the order sync bug"
        value={task}
        onChange={(e) => setTask(e.target.value)}
        autoComplete="off"
      />
      <div className="chips">
        {presets.map((p) => {
          const active = minutes === p.m;
          return (
            <button type="button" key={p.m} className={`chip ${active ? 'active' : ''}`} style={{ '--c': p.color }} onClick={() => setMinutes(p.m)}>
              {active && <motion.span layoutId="chip-active" className="chip-bg" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
              <span className="chip-min">{p.m}</span>
              <span className="chip-label">min · {p.label}</span>
            </button>
          );
        })}
      </div>
      <motion.button type="submit" className="btn-primary" whileHover={{ scale: 1.02, y: -1 }} whileTap={{ scale: 0.97 }}>
        <Play size={18} fill="currentColor" />
        Start focusing
      </motion.button>
    </form>
  );
}
