import { motion } from 'framer-motion';
import { Pause, Play, Square, Plus, PictureInPicture2, Coffee } from 'lucide-react';
import Dial from './Dial.jsx';
import RollingTime from './RollingTime.jsx';
import StartForm from './StartForm.jsx';
import { fmt, remainingOf, useNow } from '../lib.js';

export default function FocusView({ timer, onStart, onTogglePause, onStop, onAddFive, miniOpen, onToggleMini }) {
  const now = useNow(timer.mode !== 'idle' && !timer.paused, 250);
  const remaining = remainingOf(timer, now);
  if (timer.mode === 'idle') {
    return (
      <div className="focus-idle">
        <div className="idle-dial">
          <Dial progress={0} size={300} showHand={false} />
          <div className="ring-center">
            <div className="big-time" style={{ fontSize: 60, color: '#929aa8' }}>
              00:00
            </div>
          </div>
        </div>
        <div>
          <h1 className="hero-title">One task. One timer.</h1>
          <p className="hero-sub">Write down what you'll work on, pick a length, and keep everything else closed until the dial fills up.</p>
          <StartForm onStart={onStart} />
        </div>
      </div>
    );
  }

  const isBreak = timer.mode === 'break';
  const progress = timer.durationMs ? 1 - remaining / timer.durationMs : 0;

  return (
    <div className="focus-stage">
      <div className={`mode-pill ${timer.mode}`}>
        {isBreak ? <Coffee size={14} /> : <span className={`live-dot ${timer.paused ? 'paused' : ''}`} />}
        {timer.paused ? 'Paused' : isBreak ? 'Break. Look away from the screen.' : 'Focusing'}
      </div>

      <div className="ring-wrap" style={{ opacity: timer.paused ? 0.55 : 1, transition: 'opacity .3s' }}>
        <div className="ring-breath">
          <Dial progress={progress} size={380} mode={timer.mode} />
        </div>
        <div className="ring-center">
          <RollingTime text={fmt(remaining)} className="big-time" />
          <div className="ring-task" title={timer.task}>
            {timer.task}
          </div>
          <div className="ring-percent">{Math.floor(progress * 100)}% done</div>
        </div>
      </div>

      <div className="controls">
        <motion.button className="ctrl-btn" onClick={onAddFive} whileTap={{ scale: 0.92 }} title="Add 5 minutes">
          <Plus size={17} />
          <span>5 min</span>
        </motion.button>
        <motion.button
          className={`ctrl-main ${timer.mode}`}
          onClick={onTogglePause}
          whileTap={{ scale: 0.92 }}
          title={timer.paused ? 'Resume' : 'Pause'}
          aria-label={timer.paused ? 'Resume' : 'Pause'}
        >
          {timer.paused ? <Play size={26} fill="currentColor" /> : <Pause size={26} fill="currentColor" />}
        </motion.button>
        <motion.button className="ctrl-btn danger" onClick={onStop} whileTap={{ scale: 0.92 }} title="Stop session">
          <Square size={14} fill="currentColor" />
          <span>Stop</span>
        </motion.button>
      </div>

      <button className={`ghost-btn ${miniOpen ? 'on' : ''}`} onClick={onToggleMini}>
        <PictureInPicture2 size={16} />
        {miniOpen ? 'Hide the floating timer' : 'Show a floating timer over other windows'}
      </button>
    </div>
  );
}
