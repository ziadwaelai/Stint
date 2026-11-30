import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Pause, Play, Maximize2, X } from 'lucide-react';
import Ring from './Ring.jsx';
import RollingTime from './RollingTime.jsx';
import { api, fmt, remainingOf } from '../lib.js';

export default function Mini() {
  const [timer, setTimer] = useState(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    document.body.classList.add('mini-body');
    api.getState().then((s) => s && setTimer(s));
    const off = api.onState(setTimer);
    const i = setInterval(() => setNow(Date.now()), 250);
    return () => {
      off();
      clearInterval(i);
    };
  }, []);

  const idle = !timer || timer.mode === 'idle';
  const remaining = remainingOf(timer, now);
  const progress = idle || !timer.durationMs ? 0 : 1 - remaining / timer.durationMs;

  return (
    <motion.div
      className={`mini ${idle ? 'idle' : timer.mode}`}
      initial={{ opacity: 0, y: -12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
    >
      <div className="mini-ring">
        <Ring progress={progress} size={58} stroke={6} mode={idle ? 'focus' : timer.mode} />
      </div>
      <div className="mini-info">
        {idle ? <div className="mini-time idle-time">00:00</div> : <RollingTime text={fmt(remaining)} className="mini-time" />}
        <div className="mini-task">{idle ? 'Ready when you are' : timer.paused ? `Paused: ${timer.task}` : timer.task}</div>
      </div>
      <div className="mini-actions">
        {!idle && (
          <button className="mini-btn" onClick={() => api.miniCommand('toggle-pause')} title={timer.paused ? 'Resume' : 'Pause'}>
            {timer.paused ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
          </button>
        )}
        {idle && (
          <button className="mini-btn mini-start" onClick={() => api.miniCommand('open')} title="Open Focus Ninja to start a session">
            <Play size={14} fill="currentColor" />
          </button>
        )}
        <button className="mini-btn" onClick={() => api.miniCommand('open')} title="Open app">
          <Maximize2 size={14} />
        </button>
        <button className="mini-btn" onClick={() => api.toggleMini(false)} title="Hide mini timer">
          <X size={15} />
        </button>
      </div>
    </motion.div>
  );
}
