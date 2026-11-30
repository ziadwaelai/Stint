// Stopwatch face: 60 ticks that light up as time passes, and a red hand that sweeps.
const LIT = { focus: '#ee3d24', break: '#18a065', idle: '#ee3d24' };

export default function Dial({ progress = 0, size = 380, mode = 'focus', showHand = true }) {
  const c = size / 2;
  const outer = c - 6;
  const p = Math.min(1, Math.max(0, progress));
  const lit = Math.floor(p * 60);
  const color = LIT[mode] ?? LIT.focus;

  const ticks = Array.from({ length: 60 }, (_, i) => {
    const major = i % 5 === 0;
    const a = (i / 60) * 2 * Math.PI - Math.PI / 2;
    const len = major ? size * 0.06 : size * 0.035;
    const r1 = outer - len;
    const on = i < lit;
    return (
      <line
        key={i}
        x1={c + r1 * Math.cos(a)}
        y1={c + r1 * Math.sin(a)}
        x2={c + outer * Math.cos(a)}
        y2={c + outer * Math.sin(a)}
        stroke={on ? color : major ? '#9aa3b2' : '#cfd5de'}
        strokeWidth={major ? 3 : 2}
        strokeLinecap="round"
        style={{ transition: 'stroke .4s ease' }}
      />
    );
  });

  const handIn = outer - size * 0.13;
  const handOut = outer + 2;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="ring" aria-hidden>
      <circle cx={c} cy={c} r={outer - size * 0.1} fill="#ffffff" stroke="#dde2e9" />
      {ticks}
      {showHand && (
        <g style={{ transform: `rotate(${p * 360}deg)`, transformOrigin: `${c}px ${c}px`, transition: 'transform .35s linear' }}>
          <line x1={c} y1={c - handIn} x2={c} y2={c - handOut} stroke={color} strokeWidth="3" strokeLinecap="round" />
          <circle cx={c} cy={c - handOut} r="5" fill={color} />
        </g>
      )}
    </svg>
  );
}
