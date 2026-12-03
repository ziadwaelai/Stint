import { motion, AnimatePresence } from 'framer-motion';
import { Sun, Timer, BarChart3, FileText, Settings, PictureInPicture2 } from 'lucide-react';
import { fmt, remainingOf, useNow } from '../lib.js';
import LogoMark from './LogoMark.jsx';

const items = [
  { id: 'today', label: 'Today', icon: Sun, color: '#e89a0c' },
  { id: 'focus', label: 'Focus', icon: Timer, color: '#ee3d24' },
  { id: 'insights', label: 'Insights', icon: BarChart3, color: '#2756f0' },
  { id: 'reports', label: 'Reports', icon: FileText, color: '#18a065' },
  { id: 'settings', label: 'Settings', icon: Settings, color: '#5b6474' },
];

export default function Sidebar({ view, setView, timer, miniOpen, onToggleMini }) {
  const running = timer.mode !== 'idle';
  // The sidebar only needs whole seconds, so it updates once a second instead of four times.
  const now = useNow(running && !timer.paused, 1000);
  const remaining = remainingOf(timer, now);
  return (
    <aside className="sidebar">
      <div className="logo">
        <LogoMark size={30} />
        <div>
          <div className="logo-name">Stint</div>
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
          <span>{miniOpen ? 'Hide floating timer' : 'Show floating timer'}</span>
        </motion.button>
      </div>
    </aside>
  );
}
