import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, FlaskConical, RefreshCw } from 'lucide-react';
import { CATS } from '../activity.js';
import { fmtH, reportId, windowDates, windowEnd } from '../report.js';

const short = (d) => d.toLocaleDateString([], { month: 'short', day: 'numeric' });

/** "+12% vs the week before" style change, coloured by whether it's good. */
function Change({ now, before, goodWhenUp = true, unit = '%' }) {
  if (before === null) return null;
  let diff;
  if (before === undefined) return <span className="delta">nothing to compare with yet</span>;
  if (unit === 'pts') diff = now - before;
  else if (!before) return <span className="delta">new this week</span>;
  else diff = Math.round(((now - before) / before) * 100);
  if (!diff) return <span className="delta">same as the week before</span>;
  const good = goodWhenUp ? diff > 0 : diff < 0;
  return (
    <span className={`delta ${good ? 'good' : 'bad'}`}>
      {diff > 0 ? '+' : ''}
      {unit === 'pts' ? `${diff} pts` : `${diff}%`} vs the week before
    </span>
  );
}

function Numbers({ t, p: before }) {
  // No comparison when nothing was recorded the week before.
  const p = before?.activeMinutes ? before : {};
  const cells = [
    { value: fmtH(t.productiveMinutes), label: 'productive', change: <Change now={t.productiveMinutes} before={p.productiveMinutes} /> },
    { value: `${t.focusScorePercent}%`, label: 'focus score', change: <Change now={t.focusScorePercent} before={p.focusScorePercent} unit="pts" /> },
    {
      value: fmtH(t.deepWorkMinutes),
      label: `deep work, ${t.deepWorkBlocks} ${t.deepWorkBlocks === 1 ? 'block' : 'blocks'}`,
      change: <Change now={t.deepWorkMinutes} before={p.deepWorkMinutes} />,
    },
    {
      value: fmtH(t.distractingMinutes),
      label: 'on distractions',
      color: CATS.distracting.color,
      change: <Change now={t.distractingMinutes} before={p.distractingMinutes} goodWhenUp={false} />,
    },
    { value: t.switchesPerHour, label: 'app switches an hour', change: <Change now={t.switchesPerHour} before={p.switchesPerHour} goodWhenUp={false} /> },
    { value: t.focusSessions, label: 'focus sessions', change: <Change now={t.focusSessions} before={p.focusSessions} /> },
  ];
  return (
    <div className="rep-numbers">
      {cells.map((c) => (
        <div key={c.label} className="rep-num">
          <div className="readout-value" style={c.color ? { color: c.color } : undefined}>
            {c.value}
          </div>
          <div className="readout-label">{c.label}</div>
          {c.change}
        </div>
      ))}
    </div>
  );
}

function DayTable({ days }) {
  const max = Math.max(60, ...days.map((d) => d.activeMinutes));
  const parts = ['productiveMinutes', 'communicationMinutes', 'neutralMinutes', 'distractingMinutes'];
  const colors = [CATS.productive.color, CATS.communication.color, CATS.neutral.color, CATS.distracting.color];
  return (
    <div className="day-table">
      <div className="day-row head">
        <span>Day</span>
        <span>Hours</span>
        <span>Active</span>
        <span className="num">Deep work</span>
        <span className="num">Score</span>
      </div>
      {days.map((d, i) => (
        <div key={d.date} className={`day-row ${d.activeMinutes ? '' : 'empty'}`}>
          <span className="day-name">{d.weekday.slice(0, 3)}</span>
          <span className="day-hours">{d.start ? `${d.start} to ${d.end}` : 'No activity'}</span>
          <span className="day-bar">
            <motion.span
              className="day-bar-fill"
              initial={{ width: 0 }}
              animate={{ width: `${(d.activeMinutes / max) * 100}%` }}
              transition={{ type: 'spring', stiffness: 110, damping: 20, delay: 0.03 * i }}
            >
              {parts.map((k, j) => (d[k] > 0 ? <span key={k} style={{ flexGrow: d[k], background: colors[j] }} /> : null))}
            </motion.span>
            {d.activeMinutes > 0 && <span className="day-bar-label">{fmtH(d.activeMinutes)}</span>}
          </span>
          <span className="num">{d.deepWorkMinutes ? fmtH(d.deepWorkMinutes) : ''}</span>
          <span className="num">{d.activeMinutes ? `${d.focusScorePercent}%` : ''}</span>
        </div>
      ))}
    </div>
  );
}

const HOURS = Array.from({ length: 17 }, (_, i) => i + 7); // 7am to 11pm
const hourShort = (h) => `${((h + 11) % 12) + 1}${h < 12 ? 'a' : 'p'}`;

/** Days by hours: green where you were productive, red where distractions took over. */
function Heatmap({ heat, days }) {
  return (
    <div className="heatmap">
      <div className="heat-row heat-head">
        <span />
        {HOURS.map((h) => (
          <span key={h}>{h % 2 ? '' : hourShort(h)}</span>
        ))}
      </div>
      {heat.map((row, i) => (
        <div key={days[i].date} className="heat-row">
          <span className="heat-day">{days[i].weekday.slice(0, 3)}</span>
          {HOURS.map((h) => {
            const c = row[h];
            if (!c || c.active < 3) return <span key={h} className="heat-cell" />;
            const share = c.productive / c.active;
            const distracted = c.distracting / c.active > 0.35;
            const strength = Math.min(1, c.active / 50);
            const color = distracted ? CATS.distracting.color : CATS.productive.color;
            const alpha = distracted ? 0.35 + 0.55 * strength : 0.12 + 0.88 * share * strength;
            return (
              <span
                key={h}
                className="heat-cell"
                style={{ background: color, opacity: Math.max(0.12, alpha) }}
                title={`${days[i].weekday} ${hourShort(h)}: ${c.active}m active, ${c.productive}m productive, ${c.distracting}m distracted`}
              />
            );
          })}
        </div>
      ))}
      <div className="heat-legend">
        <span className="heat-swatch" style={{ background: CATS.productive.color, opacity: 0.25 }} /> some focus
        <span className="heat-swatch" style={{ background: CATS.productive.color }} /> deep focus
        <span className="heat-swatch" style={{ background: CATS.distracting.color, opacity: 0.7 }} /> mostly distracted
      </div>
    </div>
  );
}

function TopList({ title, items, color }) {
  if (!items.length) return null;
  const max = items[0].minutes;
  return (
    <div className="top-list">
      <h3>{title}</h3>
      {items.slice(0, 6).map((x) => (
        <div key={x.name} className="top-row">
          <span className="top-name">{x.name}</span>
          <span className="top-bar">
            <span style={{ width: `${(x.minutes / max) * 100}%`, background: color }} />
          </span>
          <span className="top-min">{fmtH(x.minutes)}</span>
        </div>
      ))}
    </div>
  );
}

export default function ReportsView({ reports, generatingId, onGenerate, onOpenSettings, onSeen }) {
  const [weeksBack, setWeeksBack] = useState(0);
  const end = windowEnd(weeksBack);
  const id = reportId(end);
  const data = reports[id];
  const generating = generatingId === id;
  const dates = windowDates(end);

  // Past weeks are written the first time you open them, from your recorded history.
  useEffect(() => {
    if (!data && !generatingId) onGenerate(end);
  }, [id, data, generatingId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Opening the latest report counts as reading it, so the banner on Today goes away.
  useEffect(() => {
    if (weeksBack === 0 && data?.report) onSeen?.();
  }, [weeksBack, data]); // eslint-disable-line react-hooks/exhaustive-deps

  const r = data?.report;
  const s = data?.stats;

  return (
    <div className="reports">
      <header className="page-header insights-header">
        <div>
          <h1>Reports</h1>
          <p className="sub">A look back at each week, with what to change next.</p>
        </div>
        <div className="day-nav">
          <button className="day-btn" onClick={() => setWeeksBack(weeksBack + 1)} title="Earlier week" aria-label="Earlier week">
            <ChevronLeft size={18} />
          </button>
          <div className="day-label week-label-nav">
            <b>
              {short(dates[0])} to {short(dates[6])}
            </b>
            <span>{weeksBack === 0 ? 'Last 7 days' : weeksBack === 1 ? 'The week before' : `${weeksBack} weeks back`}</span>
          </div>
          <button
            className="day-btn"
            onClick={() => setWeeksBack(weeksBack - 1)}
            disabled={weeksBack === 0}
            title="Later week"
            aria-label="Later week"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </header>

      {!data && (
        <section className="panel report report-loading">
          <RefreshCw size={16} className="spin" /> Writing the report for this week…
        </section>
      )}

      {data && !r && (
        <section className="panel report">
          <h2 className="report-headline">Nothing was recorded these days</h2>
          <p className="muted">Stint only records while it's running. Try a more recent week.</p>
        </section>
      )}

      {r && (
        <motion.div key={id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
          <section className="panel report">
            <div className="report-top">
              <div>
                <h2 className="report-headline">{r.headline}</h2>
                <p className="report-summary">{r.summary}</p>
              </div>
              <button className="link-btn report-refresh" onClick={() => onGenerate(end, true)} disabled={generating} title="Write this report again">
                <RefreshCw size={13} className={generating ? 'spin' : ''} /> {generating ? 'Writing…' : 'Rewrite'}
              </button>
            </div>
            <Numbers t={s.totals} p={s.previousWeek} />
          </section>

          {r.insights?.length > 0 && (
            <section className="rep-section">
              <h2 className="rep-title">What the data says</h2>
              <div className="insight-grid">
                {r.insights.map((x) => (
                  <div key={x.title} className="panel insight">
                    <b>{x.title}</b>
                    <p>{x.detail}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="rep-section rep-two">
            <div className="panel">
              <div className="panel-head">
                <h2>Day by day</h2>
                {s.schedule.usualStart && (
                  <span className="small">
                    Usually {s.schedule.usualStart} to {s.schedule.usualEnd}
                  </span>
                )}
              </div>
              <DayTable days={s.days} />
            </div>
            <div className="panel">
              <div className="panel-head">
                <h2>When you focus</h2>
                {s.mostProductiveHours[0] && <span className="small">Best hour: {s.mostProductiveHours[0].hour}</span>}
              </div>
              <Heatmap heat={data.heat} days={s.days} />
            </div>
          </section>

          <section className="rep-section panel">
            <div className="report-lists">
              <div>
                <h3>What went well</h3>
                <ul>{r.wins.map((w) => <li key={w}>{w}</li>)}</ul>
              </div>
              <div>
                <h3>What held you back</h3>
                <ul className="bad">{r.problems.map((p) => <li key={p}>{p}</li>)}</ul>
              </div>
            </div>
            {s.distractionTriggers.length > 0 && (
              <p className="triggers">
                Distractions most often started after:{' '}
                {s.distractionTriggers.map((x, i) => (
                  <span key={x.after}>
                    <b>{x.after}</b> ({x.times}×){i < s.distractionTriggers.length - 1 ? ', ' : ''}
                  </span>
                ))}
              </p>
            )}
          </section>

          <section className="rep-section">
            <h2 className="rep-title">Try this week</h2>
            <div className="report-suggestions">
              {r.suggestions.map((x) => (
                <div key={x.title} className="suggestion">
                  <b>{x.title}</b>
                  <span>{x.detail}</span>
                </div>
              ))}
            </div>
            {r.experiment && (
              <div className="experiment">
                <FlaskConical size={18} />
                <div>
                  <b>This week's experiment: {r.experiment.title}</b>
                  <span>{r.experiment.detail}</span>
                </div>
              </div>
            )}
          </section>

          <section className="rep-section panel rep-tops">
            <TopList title="Where productive time went" items={s.topProductive} color={CATS.productive.color} />
            <TopList title="Where distractions came from" items={s.topDistracting} color={CATS.distracting.color} />
          </section>

          <p className="report-source">
            {data.source === 'ai' ? (
              'Written by Gemini from your totals. Only app and site names and minutes were sent.'
            ) : (
              <>
                {data.error ? `AI couldn't write it this time (${data.error}), so this is the basic report. ` : 'Basic report from your numbers. '}
                <button className="link-btn" onClick={onOpenSettings}>
                  Turn on AI help
                </button>{' '}
                for a personal one.
              </>
            )}
          </p>
        </motion.div>
      )}
    </div>
  );
}
