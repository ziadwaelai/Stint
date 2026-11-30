// A soft color wash at the top of the window while a session runs.
export default function Background({ mode, active }) {
  return <div className={`bg ${mode} ${active ? 'active' : ''}`} aria-hidden />;
}
