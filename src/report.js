// Weekly reports: patterns found in 7 days of activity (deep work, context switching, distraction triggers, schedule,
// a focus heatmap), compared with the 7 days before. Written up by Gemini when AI help is on, or from the numbers alone.
import { analyze, demoDay, hourLabel } from './activity.js';
import { api, dayKey } from './lib.js';
import { classifyUnknown, loadAiCategories } from './ai.js';

const MIN = 60000;
const min = (ms) => Math.round(ms / MIN);
const DEEP_BLOCK_MS = 25 * MIN; // a stretch of productive work at least this long counts as deep work
const BREAK_GAP_MS = 2 * MIN; // short detours (a quick look at chat) don't end a deep-work stretch

export const fmtH = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`);
const clock = (ts) => new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** The last day of the 7-day window, `weeksBack` weeks before the one ending yesterday. */
export function windowEnd(weeksBack = 0) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - 1 - 7 * weeksBack);
  return d;
}
export function windowDates(end) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(end);
    d.setDate(d.getDate() - (6 - i));
    return d;
  });
}
export const reportId = (end) => dayKey(end);

function readOverrides() {
  try {
    return JSON.parse(localStorage.getItem('fn.categories')) || {};
  } catch {
    return {};
  }
}

async function loadDay(date) {
  const key = dayKey(date);
  return api.getActivity ? (await api.getActivity(key)) || [] : demoDay(key);
}

/** Patterns for one analyzed day. */
function dayPatterns(a) {
  const items = a.items.filter((it) => it.cat !== 'away');

  // Deep work: productive stretches of 25+ minutes; short detours under 2 minutes don't break them.
  const blocks = [];
  let cur = null;
  let detour = 0;
  const close = () => {
    if (cur && cur.ms >= DEEP_BLOCK_MS) blocks.push(cur);
    cur = null;
    detour = 0;
  };
  for (const it of a.items) {
    if (it.cat === 'productive') {
      if (cur && it.start - cur.end > BREAK_GAP_MS) close();
      if (!cur) cur = { start: it.start, end: it.end, ms: 0, apps: {} };
      cur.ms += it.dur;
      cur.end = it.end;
      cur.apps[it.key] = (cur.apps[it.key] || 0) + it.dur;
      detour = 0;
    } else if (cur) {
      detour += it.dur;
      if (it.cat === 'away' || detour > BREAK_GAP_MS) close();
    }
  }
  close();

  // Context switching: landing on a different app or site and staying at least 10 seconds (quick glances don't count).
  const DWELL = 10000;
  let switches = 0;
  let prev = null;
  for (const it of items) {
    if (it.dur < DWELL) continue;
    if (prev && prev.key !== it.key) switches++;
    prev = it;
  }

  // Distraction triggers: the real work (productive or communication) you left right before a distraction started.
  // Neutral pages in between (a new tab, a search) and Stint itself are skipped.
  const triggers = {};
  let visits = 0;
  let lastWork = null;
  let inDistraction = false;
  for (const it of items) {
    if (it.cat === 'distracting') {
      if (!inDistraction && it.dur >= DWELL) {
        visits++;
        if (lastWork) triggers[lastWork] = (triggers[lastWork] || 0) + 1;
        inDistraction = true;
      }
    } else if ((it.cat === 'productive' || it.cat === 'communication') && it.dur >= DWELL && it.key !== 'Stint') {
      lastWork = it.key;
      inDistraction = false;
    }
  }

  return {
    blocks,
    switches,
    triggers,
    visits,
    first: items[0]?.start ?? null,
    last: items[items.length - 1]?.end ?? null,
  };
}

async function analyzeWindow(end, overrides, aiCats) {
  const dates = windowDates(end);
  const segs = await Promise.all(dates.map(loadDay));
  return { dates, segs, days: segs.map((s) => analyze(s, overrides, aiCats)) };
}

function summarize(dates, days, sessions) {
  const per = days.map((a, i) => {
    const p = dayPatterns(a);
    const k = dayKey(dates[i]);
    const ds = sessions.filter((s) => dayKey(s.start) === k);
    return { a, p, date: dates[i], sessions: ds };
  });
  const sum = (f) => per.reduce((s, d) => s + f(d), 0);
  const activeMs = sum((d) => d.a.activeMs);
  const productiveMs = sum((d) => d.a.totals.productive);
  const blocks = per.flatMap((d) => d.p.blocks.map((b) => ({ ...b, date: d.date })));
  const longest = blocks.sort((x, y) => y.ms - x.ms)[0];
  return {
    per,
    totals: {
      activeMinutes: min(activeMs),
      productiveMinutes: min(productiveMs),
      communicationMinutes: min(sum((d) => d.a.totals.communication)),
      distractingMinutes: min(sum((d) => d.a.totals.distracting)),
      focusScorePercent: activeMs ? Math.round((productiveMs / activeMs) * 100) : 0,
      deepWorkMinutes: min(blocks.reduce((s, b) => s + b.ms, 0)),
      deepWorkBlocks: blocks.length,
      longestDeepWork: longest
        ? {
            minutes: min(longest.ms),
            weekday: longest.date.toLocaleDateString('en', { weekday: 'long' }),
            mainApp: Object.entries(longest.apps).sort((x, y) => y[1] - x[1])[0][0],
          }
        : null,
      switchesPerHour: activeMs ? Math.round((sum((d) => d.p.switches) / (activeMs / 3600000)) * 10) / 10 : 0,
      distractionVisits: sum((d) => d.p.visits),
      focusSessions: sum((d) => d.sessions.length),
      focusSessionMinutes: sum((d) => d.sessions.reduce((s, x) => s + x.minutes, 0)),
      completedSessions: sum((d) => d.sessions.filter((x) => x.completed).length),
    },
  };
}

/** Everything the report needs. `stats` is what may be sent to the AI: names and numbers only, no window titles or task text. */
export async function buildReportData(end, sessions) {
  const overrides = readOverrides();
  let aiCats = await loadAiCategories();
  const prevEnd = new Date(end);
  prevEnd.setDate(prevEnd.getDate() - 7);

  let cur = await analyzeWindow(end, overrides, aiCats);
  // Let the AI (if on) sort anything new from this week first, so the report uses good categories.
  const sorted = await classifyUnknown(analyze(cur.segs.flat(), overrides, aiCats).apps);
  if (sorted && !sorted.error) {
    aiCats = sorted;
    cur = await analyzeWindow(end, overrides, aiCats);
  }
  const prev = await analyzeWindow(prevEnd, overrides, aiCats);

  const now = summarize(cur.dates, cur.days, sessions);
  const before = summarize(prev.dates, prev.days, sessions);

  // Apps across the week.
  const apps = new Map();
  for (const a of cur.days)
    for (const g of a.apps) {
      const x = apps.get(g.key) || { name: g.key, category: g.cat, ms: 0 };
      x.ms += g.ms;
      apps.set(g.key, x);
    }
  const top = (cat, n) =>
    [...apps.values()]
      .filter((x) => x.category === cat && x.ms >= MIN)
      .sort((x, y) => y.ms - x.ms)
      .slice(0, n)
      .map((x) => ({ name: x.name, minutes: min(x.ms) }));

  // Hours across the week, and a day-by-hour heatmap for the page.
  const hours = Array.from({ length: 24 }, () => ({ productive: 0, distracting: 0, active: 0 }));
  const heat = now.per.map((d) =>
    d.a.hourly.map((h, hr) => {
      const active = h.productive + h.communication + h.neutral + h.distracting;
      hours[hr].productive += h.productive;
      hours[hr].distracting += h.distracting;
      hours[hr].active += active;
      return { productive: min(h.productive), distracting: min(h.distracting), active: min(active) };
    }),
  );
  const rankHours = (field) =>
    hours
      .map((h, hr) => ({ hour: hourLabel(hr), minutes: min(h[field]) }))
      .filter((h) => h.minutes >= 5)
      .sort((x, y) => y.minutes - x.minutes)
      .slice(0, 3);

  const triggers = {};
  now.per.forEach((d) => Object.entries(d.p.triggers).forEach(([k, n]) => (triggers[k] = (triggers[k] || 0) + n)));

  const days = now.per.map((d) => ({
    date: dayKey(d.date),
    weekday: d.date.toLocaleDateString('en', { weekday: 'long' }),
    start: d.p.first ? clock(d.p.first) : null,
    end: d.p.last ? clock(d.p.last) : null,
    activeMinutes: min(d.a.activeMs),
    productiveMinutes: min(d.a.totals.productive),
    communicationMinutes: min(d.a.totals.communication),
    neutralMinutes: min(d.a.totals.neutral),
    distractingMinutes: min(d.a.totals.distracting),
    focusScorePercent: d.a.score,
    deepWorkMinutes: min(d.p.blocks.reduce((s, b) => s + b.ms, 0)),
    switchesPerHour: d.a.activeMs ? Math.round((d.p.switches / (d.a.activeMs / 3600000)) * 10) / 10 : 0,
    focusSessions: d.sessions.length,
  }));
  const worked = days.filter((d) => d.activeMinutes >= 30);
  const avgClock = (field) => {
    const list = worked.map((d) => d[field]).filter(Boolean).map((t) => +t.slice(0, 2) * 60 + +t.slice(3));
    if (!list.length) return null;
    const m = Math.round(list.reduce((s, x) => s + x, 0) / list.length);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  };

  const stats = {
    period: { from: days[0].date, to: days[6].date },
    totals: now.totals,
    previousWeek: before.totals,
    days,
    schedule: {
      daysWorked: worked.length,
      usualStart: avgClock('start'),
      usualEnd: avgClock('end'),
      lateNights: worked.filter((d) => d.end && +d.end.slice(0, 2) >= 21).length,
    },
    topProductive: top('productive', 8),
    topCommunication: top('communication', 4),
    topDistracting: top('distracting', 8),
    distractionTriggers: Object.entries(triggers)
      .sort((x, y) => y[1] - x[1])
      .slice(0, 4)
      .map(([after, times]) => ({ after, times })),
    mostProductiveHours: rankHours('productive'),
    mostDistractedHours: rankHours('distracting'),
  };
  return { stats, heat };
}

const pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : null);

/** A report written from the numbers alone, used when AI help is off or unavailable. */
export function basicReport(s) {
  const t = s.totals;
  const p = s.previousWeek;
  const worked = s.days.filter((d) => d.activeMinutes >= 30);
  const best = [...worked].sort((a, b) => b.focusScorePercent - a.focusScorePercent)[0];
  const worst = [...worked].sort((a, b) => b.distractingMinutes - a.distractingMinutes)[0];
  const topD = s.topDistracting[0];
  const trig = s.distractionTriggers[0];
  const bestHour = s.mostProductiveHours[0];
  const badHour = s.mostDistractedHours[0];
  const dProd = pct(t.productiveMinutes, p.productiveMinutes);

  const insights = [];
  if (t.longestDeepWork)
    insights.push({
      title: `${t.deepWorkBlocks} deep-work ${t.deepWorkBlocks === 1 ? 'block' : 'blocks'} this week`,
      detail: `${fmtH(t.deepWorkMinutes)} of uninterrupted work in stretches of 25 minutes or more. The longest was ${fmtH(t.longestDeepWork.minutes)} in ${t.longestDeepWork.mainApp} on ${t.longestDeepWork.weekday}.`,
    });
  else insights.push({ title: 'No deep-work blocks yet', detail: 'You never stayed on productive work for 25 minutes without a break. That is the habit with the biggest payoff.' });
  insights.push({
    title: `${t.switchesPerHour} app switches an hour`,
    detail:
      p.switchesPerHour && p.switchesPerHour !== t.switchesPerHour
        ? `${t.switchesPerHour < p.switchesPerHour ? 'Down' : 'Up'} from ${p.switchesPerHour} the week before. Fewer switches usually means deeper focus.`
        : 'Every switch costs a few minutes of focus to get back into your work.',
  });
  if (trig) insights.push({ title: `Distractions start after ${trig.after}`, detail: `${trig.times} of your ${t.distractionVisits} distractions started right after you were on ${trig.after}.` });
  if (s.schedule.usualStart)
    insights.push({
      title: `You usually work ${s.schedule.usualStart} to ${s.schedule.usualEnd}`,
      detail: s.schedule.lateNights ? `You were still at the computer after 9pm on ${s.schedule.lateNights} ${s.schedule.lateNights === 1 ? 'day' : 'days'}.` : 'No late nights this week.',
    });

  const wins = [];
  if (best) wins.push(`${best.weekday} was your most focused day, with ${best.focusScorePercent}% productive time.`);
  if (dProd !== null && dProd > 0) wins.push(`${dProd}% more productive time than the week before.`);
  if (t.completedSessions) wins.push(`${t.completedSessions} focus sessions completed, ${fmtH(t.focusSessionMinutes)} in total.`);
  const problems = [];
  if (topD) problems.push(`${topD.name} took ${fmtH(topD.minutes)}.`);
  if (worst && worst.distractingMinutes > 15) problems.push(`${worst.weekday} had the most distraction: ${fmtH(worst.distractingMinutes)}.`);
  if (badHour) problems.push(`Distractions peak around ${badHour.hour}.`);

  const suggestions = [];
  if (trig)
    suggestions.push({
      title: `Mind the gap after ${trig.after}`,
      detail: `${trig.times} distractions began right after it. When you step away from it, pick the next task or take a real break instead of browsing.`,
    });
  if (bestHour) suggestions.push({ title: `Guard ${bestHour.hour} for hard work`, detail: `It's your most productive hour: start a 50 min focus session there.` });
  if (topD) suggestions.push({ title: `Keep ${topD.name} for breaks`, detail: `It cost ${fmtH(topD.minutes)} this week.` });
  suggestions.push({ title: 'Start the day with a focus session', detail: 'Begin before opening chat or email.' });

  return {
    headline: `${t.focusScorePercent}% productive, ${fmtH(t.deepWorkMinutes)} of deep work`,
    summary: `You were active for ${fmtH(t.activeMinutes)} over ${s.schedule.daysWorked} days: ${fmtH(t.productiveMinutes)} productive, ${fmtH(t.communicationMinutes)} on communication and ${fmtH(t.distractingMinutes)} on distractions.`,
    insights: insights.slice(0, 4),
    wins: wins.slice(0, 3),
    problems: problems.slice(0, 3),
    suggestions: suggestions.slice(0, 3),
    experiment: {
      title: t.switchesPerHour > 20 ? 'One app at a time for an hour' : 'Two deep-work blocks a day',
      detail:
        t.switchesPerHour > 20
          ? 'Each morning, pick one task and keep only the apps it needs open for a full hour. Compare your switches next week.'
          : 'Book two 50-minute focus sessions each day, one in your best hour. Compare your deep-work time next week.',
    },
  };
}

/** Builds the report for the 7 days ending on `end`. Uses Gemini when AI help is on. */
export async function generateReport(end, sessions) {
  const { stats, heat } = await buildReportData(end, sessions);
  const base = { id: reportId(end), generatedAt: Date.now(), stats, heat };
  if (!stats.totals.activeMinutes) return { ...base, report: null, source: 'empty' };
  const status = await api.aiStatus();
  if (status.enabled) {
    const res = await api.aiReport(stats);
    if (res && !res.error && res.headline) return { ...base, report: res, source: 'ai' };
    return { ...base, report: basicReport(stats), source: 'basic', error: res?.error };
  }
  return { ...base, report: basicReport(stats), source: 'basic' };
}
