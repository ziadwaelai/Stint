import { motion, AnimatePresence } from 'framer-motion';
import { Sun, Target, BarChart3, Zap, PictureInPicture2 } from 'lucide-react';
import { fmt } from '../lib.js';

const items = [
  { id: 'today', label: 'Today', icon: Sun, color: '#fb923c' },
  { id: 'focus', label: 'Focus', icon: Target, color: '#ec4899' },
  { id: 'insights', label: 'Insights', icon: BarChart3, color: '#22d3ee' },
];

export default function Sidebar({ view, setView, timer, remaining, miniOpen, onToggleMini }) {
  const running = timer.mode !== 'idle';
  return (
    <aside className="sidebar">
      <div className="logo">
        <motion.div className="logo-mark" whileHover={{ rotate: -12, scale: 1.08 }} transition={{ type: 'spring', stiffness: 400, damping: 12 }}>
          <Zap size={18} strokeWidth={2.6} />
        </motion.div>
        <div>
          <div className="logo-name">Focus Ninja</div>
          <div className="logo-sub">Stay on one thing</div>
        </div>
      </div>

      <nav className="nav">
        {items.map((it) => {
          const active = view === it.id;
          const Icon = it.icon;
          return (
            <button key={it.id} className={`nav-item ${active ? 'active' : ''}`} onClick={() => setView(it.id)}>
              {active && (
                <motion.div layoutId="nav-active" className="nav-active" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />
              )}
              <span className="nav-icon" style={{ '--c': it.color }}>
                <Icon size={17} strokeWidth={2.4} />
              </span>
              <span className="nav-label">{it.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-bottom">
        <AnimatePresence>
          {running && (
            <motion.button
              className={`live-pill ${timer.mode}`}
              onClick={() => setView('focus')}
              initial={{ opacity: 0, y: 12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.95 }}
            >
              <span className={`live-dot ${timer.paused ? 'paused' : ''}`} />
              <span className="live-time">{fmt(remaining)}</span>
              <span className="live-task">{timer.paused ? 'Paused' : timer.task}</span>
            </motion.button>
          )}
        </AnimatePresence>
        <motion.button className={`mini-toggle ${miniOpen ? 'on' : ''}`} onClick={onToggleMini} whileTap={{ scale: 0.96 }}>
          <PictureInPicture2 size={16} />
          <span>{miniOpen ? 'Hide mini timer' : 'Show mini timer'}</span>
        </motion.button>
      </div>
    </aside>
  );
}
