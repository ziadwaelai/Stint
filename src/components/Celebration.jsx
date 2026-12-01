import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Coffee, Repeat, Sparkles, Target } from 'lucide-react';

const COLORS = ['#ee3d24', '#2756f0', '#18a065', '#e89a0c', '#1c212b'];

function Burst() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => {
        const angle = (i / 36) * Math.PI * 2 + Math.random() * 0.3;
        const dist = 140 + Math.random() * 120;
        return {
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist,
          rotate: Math.random() * 540 - 270,
          color: COLORS[i % COLORS.length],
          size: 6 + Math.random() * 8,
          round: Math.random() > 0.5,
          delay: Math.random() * 0.12,
        };
      }),
    [],
  );
  return (
    <div className="burst" aria-hidden>
      {pieces.map((p, i) => (
        <motion.span
          key={i}
          className="burst-piece"
          style={{ background: p.color, width: p.size, height: p.round ? p.size : p.size * 0.5, borderRadius: p.round ? '50%' : 3 }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 0.4 }}
          animate={{ x: p.x, y: p.y + 60, opacity: 0, scale: 1, rotate: p.rotate }}
          transition={{ duration: 1.5, delay: p.delay, ease: [0.16, 1, 0.3, 1] }}
        />
      ))}
    </div>
  );
}

// The end-of-session message. Shown inside the app, or on its own in the always-on-top popup (`standalone`).
export default function Celebration({ data, onBreak, onAgain, onClose, standalone = false }) {
  const isFocus = data.type === 'focus';
  return (
    <motion.div
      className={standalone ? 'overlay standalone' : 'overlay'}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={standalone ? undefined : onClose}
    >
      <motion.div
        className={`celebrate-card ${isFocus ? 'focus' : 'break'}`}
        initial={{ scale: 0.7, opacity: 0, y: 30 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 10 }}
        transition={{ type: 'spring', stiffness: 260, damping: 20 }}
        onClick={(e) => e.stopPropagation()}
      >
        {isFocus && <Burst />}
        <motion.div
          className="celebrate-icon"
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 12, delay: 0.1 }}
        >
          {isFocus ? <Sparkles size={34} /> : <Target size={34} />}
        </motion.div>
        {isFocus ? (
          <>
            <h2>Session complete!</h2>
            <p>
              You focused <b>{data.minutes} minutes</b> on <b>{data.task || 'your task'}</b>. Your brain earned a short break.
            </p>
            <div className="celebrate-actions">
              <motion.button className="btn-primary break" onClick={onBreak} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }}>
                <Coffee size={18} /> Take a 5 min break
              </motion.button>
              <motion.button className="btn-soft" onClick={onAgain} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }}>
                <Repeat size={16} /> Another round
              </motion.button>
            </div>
          </>
        ) : (
          <>
            <h2>Break is over</h2>
            <p>
              Ready for the next round{data.task && data.task !== 'Break' ? <> on <b>{data.task}</b></> : null}?
            </p>
            <div className="celebrate-actions">
              <motion.button className="btn-primary" onClick={onAgain} whileTap={{ scale: 0.96 }}>
                <Target size={18} /> Start 25 minutes
              </motion.button>
            </div>
          </>
        )}
        <button className="link-btn" onClick={onClose}>
          {standalone ? 'Not now' : 'Close'}
        </button>
      </motion.div>
    </motion.div>
  );
}
