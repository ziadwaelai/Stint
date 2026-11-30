import { AnimatePresence, motion } from 'framer-motion';

// Each digit slides and blurs into place when it changes.
export default function RollingTime({ text, className = '' }) {
  return (
    <div className={`rolling ${className}`}>
      {text.split('').map((ch, i) => (
        <span key={i} className={ch === ':' ? 'digit colon' : 'digit'}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={ch}
              className="digit-inner"
              initial={{ y: '-55%', opacity: 0, filter: 'blur(6px)' }}
              animate={{ y: '0%', opacity: 1, filter: 'blur(0px)' }}
              exit={{ y: '55%', opacity: 0, filter: 'blur(6px)' }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              {ch}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </div>
  );
}
