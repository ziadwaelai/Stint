import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Maximize2, X } from 'lucide-react';
import Ring from './Ring.jsx';
import RollingTime from './RollingTime.jsx';
import { api, fmt, isDesktop, remainingOf, useNow } from '../lib.js';

// The floating timer: a small progress ring that opens into the full pill on hover.
// In the desktop app the main process decides when it opens and closes (it also resizes the window);
// in a plain browser preview, the mouse events below do the same.
export default function Mini() {
  const [timer, setTimer] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const leaveTimer = useRef(null);

  useEffect(() => {
    document.body.classList.add('mini-body');
    // Browser-only demo for screenshots: `?demo=1#mini` (add `&expanded=1` for the open pill). Ignored in the desktop app.
    const params = new URLSearchParams(window.location.search);
    if (!isDesktop && params.has('demo')) {
      const total = 25 * 60000;
      setTimer({ mode: 'focus', task: 'Fix the order sync bug', durationMs: total, endAt: Date.now() + total * 0.4, remainingMs: total * 0.4, paused: false });
      setExpanded(params.has('expanded'));
    }
    api.getState().then((s) => s && setTimer(s));
    const offState = api.onState(setTimer);
    const offExpand = api.onMiniExpand(setExpanded);
    return () => {
      offState();
      offExpand();
    };
  }, []);

  const hover = isDesktop
    ? {}
    : {
        onMouseEnter: () => {
          clearTimeout(leaveTimer.current);
          setExpanded(true);
        },
        onMouseLeave: () => {
          leaveTimer.current = setTimeout(() => setExpanded(false), 3000);
        },
      };

  const idle = !timer || timer.mode === 'idle';
  const now = useNow(!idle && !timer.paused, 250);
  const remaining = remainingOf(timer, now);
  const progress = idle || !timer.durationMs ? 0 : 1 - remaining / timer.durationMs;

  return (
    <div className={`mini ${idle ? 'idle' : timer.mode} ${expanded ? 'expanded' : 'collapsed'}`} {...hover}>
      <div className="mini-ring">
        <Ring progress={progress} size={58} stroke={6} mode={idle ? 'focus' : timer.mode} />
      </div>
      <div className="mini-info">
        {idle ? <div className="mini-time idle-time">00:00</div> : <RollingTime text={fmt(remaining)} className="mini-time" />}
        <div className="mini-task">{idle ? 'Ready when you are' : timer.paused ? `Paused: ${timer.task}` : timer.task}</div>
      </div>
      <div className="mini-actions">
        {!idle && (
          <button className="mini-btn" onClick={() => api.miniCommand('toggle-pause')} title={timer.paused ? 'Resume' : 'Pause'}>
            {timer.paused ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
          </button>
        )}
        {idle && (
          <button className="mini-btn mini-start" onClick={() => api.miniCommand('open')} title="Open Stint to start a session">
            <Play size={14} fill="currentColor" />
          </button>
        )}
        <button className="mini-btn" onClick={() => api.miniCommand('open')} title="Open Stint">
          <Maximize2 size={14} />
        </button>
        <button className="mini-btn" onClick={() => api.toggleMini(false)} title="Hide floating timer">
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
