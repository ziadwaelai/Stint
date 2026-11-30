// The Stint mark (same design as the app icon drawn in electron/icon.cjs).
export default function LogoMark({ size = 30 }) {
  const r = 9.3;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="16" fill="#1c212b" />
      <circle cx="16" cy="16" r={r} fill="none" stroke="#4a515e" strokeWidth="2.6" />
      <circle
        cx="16"
        cy="16"
        r={r}
        fill="none"
        stroke="#ee3d24"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeDasharray={`${c * (2 / 3)} ${c}`}
        transform="rotate(-90 16 16)"
      />
      <circle cx="16" cy="16" r="1.9" fill="#ffffff" />
    </svg>
  );
}
