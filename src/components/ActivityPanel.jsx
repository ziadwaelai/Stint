import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ChevronDown, Monitor, Globe, Radio, PauseCircle } from 'lucide-react';
import { api, isDesktop, fmtClock, usePersistent } from '../lib.js';
import { analyze, CATS, CAT_ORDER, demoDay, hourLabel, nextCat } from '../activity.js';
import { classifyUnknown, useAiCategories } from '../ai.js';

function fmtDur(ms) {
  const min = Math.round(ms / 60000);
  if (min < 1) return ms > 0 ? '<1m' : '0m';
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

// Sections appear without entrance animations; only the charts grow in once.
const fade = () => ({});

function useActivity(day, isToday) {
  const [segments, setSegments] = useState(null);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const segs = api.getActivity ? await api.getActivity(day) : demoDay(day);
      if (alive) setSegments(segs || []);
    };
    load();
    const i = isToday ? setInterval(load, 10000) : null;
    return () => {
      alive = false;
      if (i) clearInterval(i);
    };
  }, [day, isToday]);
  return segments;
}

function TrackingToggle() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    api.getTracking().then((v) => setOn(v !== false));
    return api.onTrackingChanged(setOn);
  }, []);
  return (
    <motion.button
      className={`track-toggle ${on ? 'on' : 'off'}`}
      onClick={() => {
        api.setTracking(!on);
        setOn(!on);
      }}
      whileTap={{ scale: 0.95 }}
      title={on ? 'Pause activity tracking' : 'Resume activity tracking'}
    >
      {on ? <Radio size={14} /> : <PauseCircle size={14} />}
      {on ? 'Tracking on' : 'Tracking paused'}
    </motion.button>
  );
}

function SplitBar({ a }) {
  const total = a.activeMs || 1;
  return (
    <div className="split">
      <div className="split-bar">
        {CAT_ORDER.map((c, i) =>
          a.totals[c] > 0 ? (
            <motion.div
              key={c}
              className="split-seg"
              style={{ background: CATS[c].color }}
              initial={{ width: 0 }}
              animate={{ width: `${(a.totals[c] / total) * 100}%` }}
              transition={{ type: 'spring', stiffness: 90, damping: 18, delay: 0.1 + i * 0.06 }}
              title={`${CATS[c].label}: ${fmtDur(a.totals[c])}`}
            />
          ) : null,
        )}
      </div>
      <div className="legend">
        {CAT_ORDER.map((c) => (
          <div key={c} className="legend-item">
            <span className="legend-dot" style={{ background: CATS[c].color }} />
            <span className="legend-label">{CATS[c].label}</span>
            <span className="legend-value">{fmtDur(a.totals[c])}</span>
            <span className="legend-pct">{a.activeMs ? Math.round((a.totals[c] / a.activeMs) * 100) : 0}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DayStrip({ a, isToday }) {
  const [hover, setHover] = useState(null);
  const end = isToday ? Math.max(a.last, Date.now()) : a.last;
  const d0 = new Date(a.first);
  let startH = d0.getHours();
  let endH = Math.min(24, Math.ceil((end - new Date(d0.getFullYear(), d0.getMonth(), d0.getDate()).getTime()) / 3600000));
  if (endH - startH < 4) endH = Math.min(24, startH + 4);
  if (endH - startH < 4) startH = Math.max(0, endH - 4);
  const dayStart = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate()).getTime();
  const from = dayStart + startH * 3600000;
  const span = (endH - startH) * 3600000;
  const pct = (t) => ((t - from) / span) * 100;
  const hours = Array.from({ length: endH - startH + 1 }, (_, i) => startH + i);

  return (
    <div className="strip-wrap" onMouseLeave={() => setHover(null)}>
      <div className="strip">
        {a.blocks.map((b, i) => (
          <motion.div
            key={i}
            className={`strip-block ${b.cat}`}
            style={{ left: `${pct(b.start)}%`, width: `max(2px, ${pct(b.end) - pct(b.start)}%)`, background: CATS[b.cat].color }}
            initial={{ scaleY: 0, opacity: 0 }}
            animate={{ scaleY: 1, opacity: 1 }}
            transition={{ duration: 0.4, delay: Math.min(0.6, i * 0.01) }}
            onMouseEnter={() => setHover({ b, x: pct((b.start + b.end) / 2) })}
          />
        ))}
        {isToday && <div className="strip-now" style={{ left: `${pct(Date.now())}%` }} />}
      </div>
      <div className="strip-axis">
        {hours.map((h) => (
          <span key={h} style={{ left: `${((h - startH) / (endH - startH)) * 100}%` }}>
            {hourLabel(h)}
          </span>
        ))}
      </div>
      <AnimatePresence>
        {hover && (
          <motion.div
            className="strip-tip"
            style={{ left: `clamp(110px, ${hover.x}%, calc(100% - 110px))` }}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.15 }}
          >
            <div className="tip-head">
              <span className="legend-dot" style={{ background: CATS[hover.b.cat].color }} />
              {CATS[hover.b.cat].label}
              <span className="tip-time">
                {fmtClock(hover.b.start)} – {fmtClock(hover.b.end)}
              </span>
            </div>
            {hover.b.cat !== 'away' &&
              [...hover.b.apps.entries()]
                .sort((x, y) => y[1] - x[1])
                .slice(0, 4)
                .map(([k, ms]) => (
                  <div key={k} className="tip-row">
                    <span>{k}</span>
                    <b>{fmtDur(ms)}</b>
                  </div>
                ))}
            {hover.b.cat === 'away' && <div className="tip-row muted">No keyboard or mouse use</div>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function HourlyChart({ a, isToday }) {
  const used = a.hourly.map((h, i) => ({ i, total: CAT_ORDER.reduce((s, c) => s + h[c], 0), h }));
  const nowH = new Date().getHours();
  const firstH = new Date(a.first).getHours();
  const lastH = Math.max(new Date(a.last).getHours(), isToday ? nowH : 0);
  const rows = used.slice(firstH, lastH + 1);
  return (
    <div className="hourly">
      {rows.map(({ i, total, h }, idx) => (
        <div key={i} className={`hour-col ${i === a.worstHour ? 'worst' : ''}`} title={`${hourLabel(i)}: ${fmtDur(total)} active`}>
          <div className="hour-track">
            <motion.div
              className="hour-stack"
              initial={{ height: 0 }}
              animate={{ height: `${Math.min(100, (total / 3600000) * 100)}%` }}
              transition={{ type: 'spring', stiffness: 110, damping: 18, delay: 0.1 + idx * 0.03 }}
            >
              {CAT_ORDER.map((c) =>
                h[c] > 0 ? <div key={c} style={{ flexGrow: h[c], background: CATS[c].color }} /> : null,
              )}
            </motion.div>
          </div>
          <div className="hour-label">{hourLabel(i)}</div>
        </div>
      ))}
    </div>
  );
}

function AppList({ a, onCycle }) {
  const [open, setOpen] = useState(null);
  const [all, setAll] = useState(false);
  const list = all ? a.apps : a.apps.slice(0, 10);
  const max = a.apps[0]?.ms || 1;
  return (
    <div className="app-list">
      {list.map((g, i) => (
        <motion.div key={g.key} className={`app-row ${open === g.key ? 'open' : ''}`} {...fade(i)} layout="position">
          <div className="app-main" onClick={() => setOpen(open === g.key ? null : g.key)}>
            <span className="app-icon" style={{ '--c': CATS[g.cat].color }}>
              {g.browser ? <Globe size={15} /> : <Monitor size={15} />}
            </span>
            <div className="app-name-wrap">
              <div className="app-name">{g.key}</div>
              <div className="app-bar">
                <motion.div
                  className="app-bar-fill"
                  style={{ background: CATS[g.cat].color }}
                  initial={{ width: 0 }}
                  animate={{ width: `${(g.ms / max) * 100}%` }}
                  transition={{ type: 'spring', stiffness: 100, damping: 18, delay: 0.1 + i * 0.03 }}
                />
              </div>
            </div>
            <button
              className="cat-chip"
              style={{ '--c': CATS[g.cat].color }}
              onClick={(e) => {
                e.stopPropagation();
                onCycle(g.key, nextCat(g.cat));
              }}
              title={
                g.source === 'ai'
                  ? 'Sorted by AI. Click to change it.'
                  : g.source === 'you'
                    ? 'You chose this. Click to change it.'
                    : 'Click to change the category'
              }
            >
              {CATS[g.cat].label}
              {g.source === 'ai' && <span className="ai-tag">AI</span>}
            </button>
            <div className="app-time">{fmtDur(g.ms)}</div>
            <ChevronDown size={16} className="app-chevron" />
          </div>
          <AnimatePresence initial={false}>
            {open === g.key && (
              <motion.div
                className="app-details"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              >
                {g.details.length === 0 && <div className="detail-row muted">No window titles recorded</div>}
                {g.details.map(([title, ms]) => (
                  <div key={title} className="detail-row">
                    <span className="detail-title">{title}</span>
                    <span className="detail-time">{fmtDur(ms)}</span>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      ))}
      {a.apps.length > 10 && (
        <button className="link-btn show-all" onClick={() => setAll(!all)}>
          {all ? 'Show less' : `Show all ${a.apps.length} apps & sites`}
        </button>
      )}
    </div>
  );
}

export default function ActivityPanel({ day, isToday }) {
  const segments = useActivity(day, isToday);
  const [overrides, setOverrides] = usePersistent('fn.categories', {});
  const aiCats = useAiCategories();
  const a = useMemo(() => (segments ? analyze(segments, overrides, aiCats) : null), [segments, overrides, aiCats]);
  const onCycle = (key, cat) => setOverrides((o) => ({ ...o, [key]: cat }));

  // Ask the AI (if it's on) about apps and sites no rule recognises.
  useEffect(() => {
    if (a) classifyUnknown(a.apps);
  }, [a]);

  const head = (
    <div className="section-head">
      <div>
        <h2>Computer activity</h2>
        <p className="muted small">Recorded every few seconds from the app or website in front of you.</p>
      </div>
      <div className="section-actions">
        {!isDesktop && !new URLSearchParams(window.location.search).has('screenshot') && <span className="demo-badge">Demo data</span>}
        <TrackingToggle />
      </div>
    </div>
  );

  if (!a) return <section className="activity">{head}</section>;

  if (a.items.length === 0) {
    return (
      <section className="activity">
        {head}
        <div className="panel empty-activity">
          <Monitor size={22} />
          <div>
            <b>{isToday ? 'Nothing recorded yet today' : 'Nothing was recorded on this day'}</b>
            <p className="muted">
              {isToday
                ? 'Keep Stint running, in the window or the tray, and this fills in as you work.'
                : 'Stint only records while it is running. Pick another day with the arrows above.'}
            </p>
          </div>
        </div>
      </section>
    );
  }

  const wasters = a.apps.filter((g) => g.cat === 'distracting').slice(0, 3);
  const scoreColor = a.score >= 60 ? '#18a065' : a.score >= 35 ? '#c47f00' : '#ee3d24';

  const readout = [
    { label: 'on the computer', value: fmtDur(a.activeMs), sub: `${fmtClock(a.first)} to ${fmtClock(a.last)}` },
    { label: 'productive', value: fmtDur(a.totals.productive), sub: 'Coding, docs and work tools' },
    { label: 'on distractions', value: fmtDur(a.totals.distracting), sub: 'Social, video and chat apps', color: a.totals.distracting ? '#ee3d24' : undefined },
    { label: 'focus score', value: `${a.score}%`, sub: 'Share of active time that was productive', color: scoreColor },
  ];

  return (
    <section className="activity">
      {head}

      <div className="readout">
        {readout.map((s) => (
          <div key={s.label} className="readout-item">
            <div className="readout-value" style={s.color ? { color: s.color } : undefined}>
              {s.value}
            </div>
            <div className="readout-label">{s.label}</div>
            <div className="readout-sub">{s.sub}</div>
          </div>
        ))}
      </div>

      {wasters.length > 0 && (
        <div className="waste-card">
          <div className="waste-icon">
            <AlertTriangle size={18} />
          </div>
          <div className="waste-body">
            <div className="waste-title">
              <b>{fmtDur(a.totals.distracting)}</b> went to distractions.
              {a.worstHour !== null && (
                <>
                  {' '}
                  The worst hour started at <b>{hourLabel(a.worstHour)}</b>.
                </>
              )}
            </div>
            <div className="waste-list">
              {wasters.map((w) => (
                <span key={w.key} className="waste-pill">
                  {w.key} <b>{fmtDur(w.ms)}</b>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="panel">
        <div className="panel-head">
          <h2>Timeline</h2>
          <span className="small">Point at the bar to see what you were doing</span>
        </div>
        <DayStrip a={a} isToday={isToday} />
        <SplitBar a={a} />
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>Each hour</h2>
          <span className="small">Bar height shows minutes active in that hour</span>
        </div>
        <HourlyChart a={a} isToday={isToday} />
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>Apps and websites</h2>
          <span className="small">Click a category to change it</span>
        </div>
        <AppList a={a} onCycle={onCycle} />
      </div>
    </section>
  );
}
