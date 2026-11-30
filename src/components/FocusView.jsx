import { motion } from 'framer-motion';
import { Pause, Play, Square, Plus, PictureInPicture2, Coffee, Target } from 'lucide-react';
import Ring from './Ring.jsx';
import RollingTime from './RollingTime.jsx';
import StartForm from './StartForm.jsx';
import { fmt } from '../lib.js';

export default function FocusView({ timer, remaining, onStart, onTogglePause, onStop, onAddFive, miniOpen, onToggleMini }) {
  if (timer.mode === 'idle') {
    return (
      <div className="focus-idle">
        <motion.div className="hero-icon" animate={{ rotate: [0, -6, 6, 0], y: [0, -6, 0] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}>
          <Target size={34} strokeWidth={2.2} />
        </motion.div>
        <h1 className="hero-title">
          Ready to <span className="grad-text">focus</span>?
        </h1>
        <p className="hero-sub">Pick one task. Close the other tabs. Let's go.</p>
        <div className="card focus-start-card">
          <StartForm onStart={onStart} />
        </div>
      </div>
    );
  }

  const isBreak = timer.mode === 'break';
  const progress = timer.durationMs ? 1 - remaining / timer.durationMs : 0;

  return (
    <div className="focus-stage">
      <motion.div
        className={`mode-pill ${timer.mode}`}
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        {isBreak ? <Coffee size={15} /> : <span className={`live-dot ${timer.paused ? 'paused' : ''}`} />}
        {timer.paused ? 'Paused' : isBreak ? 'Break time — relax your eyes' : 'Focus session'}
      </motion.div>

      <motion.div
        className="ring-wrap"
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: timer.paused ? 0.6 : 1 }}
        transition={{ type: 'spring', stiffness: 160, damping: 18 }}
      >
        <motion.div
          className="ring-breath"
          animate={timer.paused ? { scale: 1 } : { scale: [1, 1.025, 1] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <Ring progress={progress} size={340} stroke={18} mode={timer.mode} />
        </motion.div>
        <div className="ring-center">
          <RollingTime text={fmt(remaining)} className="big-time" />
          <div className="ring-task" title={timer.task}>{timer.task}</div>
          <div className="ring-percent">{Math.floor(progress * 100)}% done</div>
        </div>
      </motion.div>

      <motion.div className="controls" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
        <motion.button className="ctrl-btn" onClick={onAddFive} whileHover={{ y: -2 }} whileTap={{ scale: 0.92 }} title="Add 5 minutes">
          <Plus size={18} />
          <span>5 min</span>
        </motion.button>
        <motion.button
          className={`ctrl-main ${timer.mode}`}
          onClick={onTogglePause}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.9 }}
          title={timer.paused ? 'Resume' : 'Pause'}
        >
          {timer.paused ? <Play size={28} fill="currentColor" /> : <Pause size={28} fill="currentColor" />}
        </motion.button>
        <motion.button className="ctrl-btn danger" onClick={onStop} whileHover={{ y: -2 }} whileTap={{ scale: 0.92 }} title="Stop session">
          <Square size={16} fill="currentColor" />
          <span>Stop</span>
        </motion.button>
      </motion.div>

      <motion.button
        className={`ghost-btn ${miniOpen ? 'on' : ''}`}
        onClick={onToggleMini}
        whileTap={{ scale: 0.96 }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
      >
        <PictureInPicture2 size={16} />
        {miniOpen ? 'Mini timer is on — it stays on top of every window' : 'Pop out a mini timer that stays on top'}
      </motion.button>
    </div>
  );
}
