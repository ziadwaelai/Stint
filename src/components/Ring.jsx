// Small progress ring used by the floating mini timer (dark background).
const COLORS = { focus: '#ee3d24', break: '#18a065', idle: '#ee3d24' };

export default function Ring({ progress, size = 58, stroke = 6, mode = 'focus' }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.min(1, Math.max(0, progress));
  // Tick marks every 5 minutes, like a stopwatch bezel, so the ring never looks empty.
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * 2 * Math.PI - Math.PI / 2;
    const r1 = r - stroke * 0.35;
    const r2 = r + stroke * 0.35;
    return (
      <line
        key={i}
        x1={size / 2 + r1 * Math.cos(a)}
        y1={size / 2 + r1 * Math.sin(a)}
        x2={size / 2 + r2 * Math.cos(a)}
        y2={size / 2 + r2 * Math.sin(a)}
        stroke="rgba(255,255,255,0.35)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    );
  });
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="ring" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth={stroke} />
      {p === 0 && ticks}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={COLORS[mode] ?? COLORS.focus}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - p)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: 'stroke-dashoffset 0.35s linear' }}
      />
    </svg>
  );
}
