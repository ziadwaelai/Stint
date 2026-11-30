import { useId } from 'react';

const stops = {
  focus: ['#8b5cf6', '#ec4899', '#fb923c'],
  break: ['#22d3ee', '#34d399', '#a3e635'],
  idle: ['#8b5cf6', '#ec4899', '#fb923c'],
};

export default function Ring({ progress, size = 320, stroke = 16, mode = 'focus', glow = true }) {
  const id = useId().replace(/:/g, '');
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.min(1, Math.max(0, progress));
  const colors = stops[mode] ?? stops.focus;
  const angle = p * 2 * Math.PI - Math.PI / 2;
  const knobX = size / 2 + r * Math.cos(angle);
  const knobY = size / 2 + r * Math.sin(angle);

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="ring">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={colors[0]} />
          <stop offset="55%" stopColor={colors[1]} />
          <stop offset="100%" stopColor={colors[2]} />
        </linearGradient>
        <filter id={`f${id}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation={stroke * 0.55} result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={`url(#g${id})`}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - p)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        filter={glow ? `url(#f${id})` : undefined}
        style={{ transition: 'stroke-dashoffset 0.35s linear' }}
      />
      {p > 0.005 && (
        <circle
          cx={knobX}
          cy={knobY}
          r={stroke * 0.34}
          fill="#fff"
          style={{ transition: 'cx 0.35s linear, cy 0.35s linear', filter: 'drop-shadow(0 0 6px rgba(255,255,255,.8))' }}
        />
      )}
    </svg>
  );
}
