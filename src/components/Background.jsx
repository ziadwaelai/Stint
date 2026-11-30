import { motion } from 'framer-motion';

const palettes = {
  focus: ['#8b5cf6', '#ec4899', '#fb923c'],
  break: ['#22d3ee', '#34d399', '#60a5fa'],
};

const blobs = [
  { size: 520, x: '-8%', y: '-12%', path: { x: [0, 60, -30, 0], y: [0, 40, 80, 0] } },
  { size: 460, x: '58%', y: '48%', path: { x: [0, -70, 20, 0], y: [0, -50, 30, 0] } },
  { size: 380, x: '62%', y: '-14%', path: { x: [0, -40, 50, 0], y: [0, 60, 10, 0] } },
];

export default function Background({ mode, active }) {
  const colors = palettes[mode];
  return (
    <div className="bg" aria-hidden>
      {blobs.map((b, i) => (
        <motion.div
          key={i}
          className="blob"
          style={{ width: b.size, height: b.size, left: b.x, top: b.y }}
          animate={{
            ...b.path,
            backgroundColor: colors[i],
            opacity: active ? 0.5 : 0.32,
            scale: active ? [1, 1.08, 1] : 1,
          }}
          transition={{
            x: { duration: 22 + i * 4, repeat: Infinity, ease: 'easeInOut' },
            y: { duration: 26 + i * 3, repeat: Infinity, ease: 'easeInOut' },
            scale: { duration: 6, repeat: Infinity, ease: 'easeInOut' },
            backgroundColor: { duration: 1.6 },
            opacity: { duration: 1.2 },
          }}
        />
      ))}
      <div className="bg-vignette" />
    </div>
  );
}
