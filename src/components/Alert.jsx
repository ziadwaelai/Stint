import { useEffect, useState } from 'react';
import { api, isDesktop, playChime } from '../lib.js';
import Celebration from './Celebration.jsx';

// The always-on-top popup shown in the middle of the screen when a session or break ends
// while you're in another app. Its buttons are carried out by the main window.
export default function Alert() {
  const [data, setData] = useState(null);

  useEffect(() => {
    document.body.classList.add('alert-body');
    // Browser-only demo for screenshots: `?demo=1#alert`. Ignored in the desktop app.
    if (!isDesktop && new URLSearchParams(window.location.search).has('demo')) {
      setData({ type: 'focus', task: 'Fix the order sync bug', minutes: 25 });
      return undefined;
    }
    api.getAlert().then((d) => {
      setData(d);
      playChime();
    });
    const onKey = (e) => e.key === 'Escape' && api.alertCommand('dismiss');
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!data) return null;
  return (
    <Celebration
      standalone
      data={data}
      onBreak={() => api.alertCommand('break')}
      onAgain={() => api.alertCommand('again')}
      onClose={() => api.alertCommand('dismiss')}
    />
  );
}
