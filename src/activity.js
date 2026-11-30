// Turns raw window samples into apps/sites, categories and charts data.

export const CATS = {
  productive: { label: 'Productive', color: '#18a065' },
  communication: { label: 'Communication', color: '#2756f0' },
  neutral: { label: 'Neutral', color: '#b3bac6' },
  distracting: { label: 'Distracting', color: '#ee3d24' },
  away: { label: 'Away', color: '#dde2e9' },
};
export const CAT_ORDER = ['productive', 'communication', 'neutral', 'distracting'];

const BROWSER_EXE = /^(chrome|msedge|firefox|brave|opera|vivaldi|arc|iexplore)$/i;
const BROWSER_SUFFIX = /\s+[-—–]\s+(Google Chrome|Microsoft\s*Edge|Mozilla Firefox|Brave|Opera|Vivaldi|Arc)$/i;
const PROFILE_PART = /^(personal|work|default|profile \d+|guest|incognito|inprivate)$/i;

const RULES = {
  distracting: [
    'youtube', 'facebook', 'instagram', 'tiktok', 'twitter', ' / x', 'x.com', 'reddit', 'netflix', 'shahid', 'twitch',
    'snapchat', '9gag', 'pinterest', 'whatsapp', 'telegram', 'discord', 'steam', 'epic games', 'linkedin feed',
    'aliexpress', 'spotify', 'anghami', 'disney', 'prime video', 'kooora', 'yallakora',
  ],
  communication: ['slack', 'teams', 'outlook', 'gmail', 'mail', 'zoom', 'meet', 'webex', 'calendar', 'skype'],
  productive: [
    'idea', 'intellij', 'code', 'visual studio', 'devenv', 'terminal', 'powershell', 'cmd', 'pwsh', 'bash', 'datagrip',
    'dbeaver', 'postman', 'insomnia', 'github', 'gitlab', 'bitbucket', 'jira', 'atlassian', 'confluence', 'stack overflow',
    'stackoverflow', 'docs', 'notion', 'figma', 'claude', 'chatgpt', 'aws', 'grafana', 'kibana', 'datadog', 'sentry',
    'k9s', 'lens', 'docker', 'excel', 'word', 'powerpoint', 'sheets', 'localhost', 'swagger', 'jenkins', 'argo',
    'stint', 'notepad', 'obsidian',
  ],
};

export function isBrowser(seg) {
  return BROWSER_EXE.test(seg.exe || '');
}

/** Short name to group by: the website for browsers, the app name for everything else. */
export function describe(seg) {
  if (seg.idle) return { key: 'Away', detail: '' };
  // Our own window (older records may say "Focus Ninja", the app's previous name).
  if (/^(electron|stint|focus ninja)$/i.test(seg.exe || '') || seg.app === 'Focus Ninja') return { key: 'Stint', detail: '' };
  if (isBrowser(seg)) {
    let t = (seg.title || '').replace(/[​-‏]/g, '').replace(BROWSER_SUFFIX, '').replace(/\s+and \d+ more pages?$/i, '').trim();
    const parts = t.split(/\s+[-—–|·]\s+/).map((s) => s.trim()).filter(Boolean);
    while (parts.length > 1 && PROFILE_PART.test(parts[parts.length - 1])) parts.pop();
    t = parts.join(' - ');
    let site = parts.length > 1 ? parts[parts.length - 1] : parts[0] || 'Browser';
    if (site.length > 32) site = `${site.slice(0, 30)}…`;
    return { key: site, detail: t };
  }
  const app = (seg.app || seg.exe || 'Unknown').trim();
  return { key: app.length > 32 ? `${app.slice(0, 30)}…` : app, detail: seg.title || '' };
}

export function categorize(seg, info, overrides = {}) {
  if (seg.idle) return 'away';
  if (overrides[info.key]) return overrides[info.key];
  // Browsers: judge by site + page title. Apps: judge by app/exe name only (not file names).
  const hay = ` ${seg.exe} ${info.key} ${isBrowser(seg) ? info.detail : seg.app} `.toLowerCase();
  if (isBrowser(seg) && RULES.distracting.some((w) => hay.includes(w))) return 'distracting';
  for (const cat of ['communication', 'productive', 'distracting']) {
    if (RULES[cat].some((w) => hay.includes(w))) return cat;
  }
  return 'neutral';
}

export function analyze(segments, overrides) {
  const items = segments
    .map((s) => {
      const info = describe(s);
      return { ...s, ...info, cat: categorize(s, info, overrides), dur: Math.max(0, s.end - s.start) };
    })
    .filter((x) => x.dur > 0)
    .sort((a, b) => a.start - b.start);

  const totals = { productive: 0, communication: 0, neutral: 0, distracting: 0, away: 0 };
  const byKey = new Map();
  const hourly = Array.from({ length: 24 }, () => ({ productive: 0, communication: 0, neutral: 0, distracting: 0 }));

  for (const it of items) {
    totals[it.cat] += it.dur;
    if (it.cat === 'away') continue;
    let g = byKey.get(it.key);
    if (!g) {
      g = { key: it.key, cat: it.cat, ms: 0, details: new Map(), browser: isBrowser(it) };
      byKey.set(it.key, g);
    }
    g.ms += it.dur;
    if (it.detail) g.details.set(it.detail, (g.details.get(it.detail) ?? 0) + it.dur);
    // split across hour boundaries
    let t = it.start;
    while (t < it.end) {
      const d = new Date(t);
      const nextHour = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1).getTime();
      const end = Math.min(it.end, nextHour);
      hourly[d.getHours()][it.cat] += end - t;
      t = end;
    }
  }

  const activeMs = totals.productive + totals.communication + totals.neutral + totals.distracting;
  const apps = [...byKey.values()]
    .map((g) => ({ ...g, details: [...g.details.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6) }))
    .sort((a, b) => b.ms - a.ms);

  // Merge neighbours of the same category into blocks for the day strip.
  const blocks = [];
  for (const it of items) {
    const last = blocks[blocks.length - 1];
    if (last && last.cat === it.cat && it.start - last.end < 60000) {
      last.end = Math.max(last.end, it.end);
      last.apps.set(it.key, (last.apps.get(it.key) ?? 0) + it.dur);
    } else {
      blocks.push({ cat: it.cat, start: it.start, end: it.end, apps: new Map([[it.key, it.dur]]) });
    }
  }

  let worstHour = null;
  hourly.forEach((h, i) => {
    if (h.distracting > 5 * 60000 && (!worstHour || h.distracting > hourly[worstHour].distracting)) worstHour = i;
  });

  return {
    items,
    totals,
    activeMs,
    apps,
    blocks,
    hourly,
    worstHour,
    first: items[0]?.start ?? null,
    last: items[items.length - 1]?.end ?? null,
    score: activeMs ? Math.round((totals.productive / activeMs) * 100) : 0,
  };
}

export function nextCat(cat) {
  return CAT_ORDER[(CAT_ORDER.indexOf(cat) + 1) % CAT_ORDER.length];
}

export function hourLabel(h) {
  const hh = ((h + 11) % 12) + 1;
  return `${hh}${h < 12 || h === 24 ? 'am' : 'pm'}`;
}

/** Fake day used only when the UI runs in a plain browser (no Electron), so the screens can be previewed. */
export function demoDay(day) {
  const [y, m, d] = day.split('-').map(Number);
  const base = new Date(y, m - 1, d, 9, 0).getTime();
  const plan = [
    [25, 'idea64', 'IntelliJ IDEA', 'orders-service – OrderSyncService.kt'],
    [6, 'chrome', 'Google Chrome', 'Shorts - YouTube - Google Chrome'],
    [18, 'idea64', 'IntelliJ IDEA', 'orders-service – OrderSyncServiceTest.kt'],
    [12, 'slack', 'Slack', 'Slack | backend-team | Acme'],
    [9, 'chrome', 'Google Chrome', 'Home / X - Google Chrome'],
    [20, 'chrome', 'Google Chrome', 'ORD-1432 Fix order sync - Jira - Google Chrome'],
    [5, 'idle', 'Away', ''],
    [30, 'ms-teams', 'Microsoft Teams', 'Daily standup | Microsoft Teams'],
    [14, 'WhatsApp', 'WhatsApp', 'WhatsApp'],
    [35, 'Code', 'Visual Studio Code', 'focus-app - Visual Studio Code'],
    [11, 'chrome', 'Google Chrome', 'Funny cats compilation - YouTube - Google Chrome'],
    [40, 'idle', 'Away', ''],
    [22, 'WindowsTerminal', 'Windows Terminal', 'kubectl logs orders'],
    [16, 'chrome', 'Google Chrome', 'Pull request #212 · acme/orders · GitHub - Google Chrome'],
    [8, 'explorer', 'Windows Explorer', 'Downloads'],
    [13, 'chrome', 'Google Chrome', 'Instagram - Google Chrome'],
    [28, 'idea64', 'IntelliJ IDEA', 'orders-service – KafkaConsumer.kt'],
    [10, 'OUTLOOK', 'Microsoft Outlook', 'Inbox - Outlook'],
  ];
  let t = base;
  const now = Date.now();
  const out = [];
  for (const [min, exe, app, title] of plan) {
    const end = t + min * 60000;
    if (t > now) break;
    out.push({ exe: exe === 'idle' ? '' : exe, app, title, start: t, end: Math.min(end, now), idle: exe === 'idle' });
    t = end;
  }
  return out;
}
