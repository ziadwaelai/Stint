import { useEffect, useState } from 'react';
import { api, playChime } from '../lib.js';
import Celebration from './Celebration.jsx';

// The always-on-top popup shown in the middle of the screen when a session or break ends
// while you're in another app. Its buttons are carried out by the main window.
export default function Alert() {
  const [data, setData] = useState(null);

  useEffect(() => {
    document.body.classList.add('alert-body');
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
