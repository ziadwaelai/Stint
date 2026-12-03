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

// Well-known sites, recognised anywhere in the page title, so all their pages group under one name
// (for example every repository page counts as "GitHub", not as its own site).
const SITE_ALIASES = [
  [/\bgithub\b/, 'GitHub'],
  [/\bgitlab\b/, 'GitLab'],
  [/\bbitbucket\b/, 'Bitbucket'],
  [/\bstack ?overflow\b/, 'Stack Overflow'],
  [/\bjira\b/, 'Jira'],
  [/\bconfluence\b/, 'Confluence'],
  [/google calendar|calendar\.google|^(mon|tues|wednes|thurs|fri|satur|sun)day, /, 'Google Calendar'],
  [/google meet|meet\.google|^meet\b|^[a-z]{3}-[a-z]{4}-[a-z]{3}$/, 'Google Meet'],
  [/\bgmail\b/, 'Gmail'],
  [/\byoutube\b/, 'YouTube'],
  [/\binstagram\b/, 'Instagram'],
  [/\bfacebook\b/, 'Facebook'],
  [/\blinkedin\b/, 'LinkedIn'],
  [/\breddit\b|the heart of the internet/, 'Reddit'],
  [/\bchatgpt\b/, 'ChatGPT'],
  [/\bgemini\b/, 'Gemini'],
  [/\bclaude\b/, 'Claude'],
  [/^(localhost|127\.0\.0\.1)\b/, 'localhost'],
  [/google drive|drive\.google/, 'Google Drive'],
  [/google docs|docs\.google/, 'Google Docs'],
  [/google search$|^google$/, 'Google Search'],
];

// Built-in rules, tuned for a software engineer. Words match whole words only ("noon" won't match "afternoon").
const RULES = {
  distracting: [
    'youtube', 'facebook', 'instagram', 'tiktok', 'twitter', 'x.com', 'reddit', 'netflix', 'shahid', 'twitch', 'snapchat',
    '9gag', 'pinterest', 'whatsapp', 'telegram', 'discord', 'steam', 'epic games', 'linkedin', 'aliexpress', 'amazon', 'noon',
    'shein', 'temu', 'jumia', 'spotify', 'anghami', 'disney', 'prime video', 'kooora', 'yallakora', 'game', 'games', 'poki',
    'miniclip', 'friv', 'crazygames', 'العاب', 'ألعاب', 'لعبة', 'مباراة', 'فيلم', 'مسلسل',
  ],
  communication: ['slack', 'teams', 'microsoft teams', 'outlook', 'gmail', 'mail', 'zoom', 'google meet', 'webex', 'calendar', 'google calendar', 'skype'],
  productive: [
    // editors, terminals, databases, API tools
    'idea', 'intellij', 'intellij idea', 'pycharm', 'webstorm', 'rider', 'goland', 'android studio', 'xcode', 'code',
    'visual studio', 'visual studio code', 'cursor', 'windsurf', 'sublime', 'vim', 'neovim', 'devenv', 'terminal',
    'windows terminal', 'powershell', 'cmd', 'pwsh', 'bash', 'datagrip', 'dbeaver', 'pgadmin', 'postman', 'insomnia', 'bruno',
    // code hosting, tickets, docs
    'github', 'gitlab', 'bitbucket', 'gitkraken', 'sourcetree', 'jira', 'atlassian', 'confluence', 'stack overflow', 'mdn',
    'readthedocs', 'docs', 'documentation', 'notion', 'obsidian', 'figma', 'swagger', 'graphql', 'localhost',
    // AI assistants
    'claude', 'chatgpt', 'gemini', 'copilot', 'perplexity',
    // cloud, infra, monitoring
    'aws', 'gcp', 'azure', 'console', 'cloudwatch', 'firebase', 'vercel', 'netlify', 'kubernetes', 'k8s', 'k9s', 'lens',
    'rancher', 'helm', 'terraform', 'docker', 'jenkins', 'argo', 'sonarqube', 'grafana', 'kibana', 'elastic', 'datadog',
    'sentry', 'kafka', 'redis', 'novnc', 'live demo',
    // office and learning
    'excel', 'word', 'microsoft word', 'powerpoint', 'microsoft powerpoint', 'sheets', 'google docs', 'google drive',
    'udemy', 'coursera', 'pluralsight', 'notepad', 'notepad++',
  ],
  // Known to be neither, so they aren't sent to the AI.
  neutral: [
    'google search', 'new tab', 'windows explorer', 'explorer', 'file explorer', 'settings', 'save password', 'downloads',
    'browser', 'desktop', 'unknown', 'stint', 'task manager', 'snippingtool', 'snipping tool', 'searchhost', 'search',
    'windows shell experience host', 'shellexperiencehost', 'start', 'lockapp', 'system tray', 'notification',
  ],
};

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Latin words need word boundaries; Arabic text is matched as plain text.
const RULE_RE = Object.fromEntries(
  Object.entries(RULES).map(([cat, words]) => [
    cat,
    new RegExp(words.map((w) => (/^[\x00-\x7f]+$/.test(w) ? `(^|[^a-z0-9])${escapeRe(w)}($|[^a-z0-9])` : escapeRe(w))).join('|'), 'i'),
  ]),
);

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
    const parts = t
      .split(/\s+[-—–|·]\s+/)
      .map((s) => s.replace(/^\(\d+\+?\)\s*/, '').trim()) // "(6335) YouTube" -> "YouTube"
      .filter(Boolean);
    while (parts.length > 1 && PROFILE_PART.test(parts[parts.length - 1])) parts.pop();
    t = parts.join(' - ');
    let site = parts.length > 1 ? parts[parts.length - 1] : parts[0] || 'Browser';
    const lower = `${t} | ${site}`.toLowerCase();
    const alias = SITE_ALIASES.find(([re]) => re.test(lower) || re.test(site.toLowerCase()));
    if (alias) site = alias[1];
    // GitHub page titles that don't say "GitHub": "owner/repo", "owner/repo: description", "Contributors to owner/repo", "owner repositories".
    else if (/^[\w.-]+\/[\w.-]+([:@]|$)|^contributors to [\w.-]+\/|^[\w.-]+ repositories$/i.test(site)) site = 'GitHub';
    else if (/^[\w-]+(\.[\w-]+)+\/\S*/.test(site)) site = site.split('/')[0]; // "site.com/path" -> "site.com"
    if (site.length > 32) site = `${site.slice(0, 30)}…`;
    return { key: site, detail: t };
  }
  const app = (seg.app || seg.exe || '').trim() || 'Desktop';
  return { key: app.length > 32 ? `${app.slice(0, 30)}…` : app, detail: seg.title || '' };
}

/**
 * Category for one record, and where it came from:
 * your own choice ("you") > built-in rules ("rule") > the AI's answer ("ai") > "neutral" by default ("unknown").
 */
export function categorize(seg, info, overrides = {}, aiCats = {}) {
  if (seg.idle) return { cat: 'away', source: 'rule' };
  if (overrides[info.key]) return { cat: overrides[info.key], source: 'you' };
  // Browsers: judge by site + page title. Apps: judge by app/exe name only (not file names).
  const hay = `${seg.exe} | ${info.key} | ${isBrowser(seg) ? info.detail : seg.app}`;
  if (isBrowser(seg) && RULE_RE.distracting.test(hay)) return { cat: 'distracting', source: 'rule' };
  for (const cat of ['communication', 'productive', 'distracting', 'neutral']) {
    if (RULE_RE[cat].test(hay)) return { cat, source: 'rule' };
  }
  if (aiCats[info.key]) return { cat: aiCats[info.key], source: 'ai' };
  return { cat: 'neutral', source: 'unknown' };
}

export function analyze(segments, overrides = {}, aiCats = {}) {
  const items = segments
    .map((s) => {
      const info = describe(s);
      const { cat, source } = categorize(s, info, overrides, aiCats);
      return { ...s, ...info, cat, source, dur: Math.max(0, s.end - s.start) };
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
      g = { key: it.key, cat: it.cat, source: it.source, ms: 0, details: new Map(), browser: isBrowser(it) };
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
    if (h.distracting > 5 * 60000 && (worstHour === null || h.distracting > hourly[worstHour].distracting)) worstHour = i;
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
  // Vary each day a little (the same day always looks the same), with shorter Fridays and Saturdays.
  let seed = y * 372 + m * 31 + d;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const weekend = [5, 6].includes(new Date(y, m - 1, d).getDay());
  let t = base;
  const now = Date.now();
  const out = [];
  for (const [baseMin, exe, app, title] of plan) {
    const min = Math.max(3, Math.round(baseMin * (0.5 + rnd()) * (weekend ? 0.35 : 1)));
    const end = t + min * 60000;
    if (t > now) break;
    out.push({ exe: exe === 'idle' ? '' : exe, app, title, start: t, end: Math.min(end, now), idle: exe === 'idle' });
    t = end;
  }
  return out;
}
