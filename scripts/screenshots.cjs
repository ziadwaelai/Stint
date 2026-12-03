// Captures the README screenshots with headless Chrome or Edge, driven over the DevTools protocol.
// Usage: `npm run build`, then `npx vite preview --port 4173` in another terminal, then `node scripts/screenshots.cjs`.
// It fills in sample data (a name, three tasks, a week of focus sessions); the Insights page uses the built-in demo activity.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const BASE = process.env.SCREENSHOT_URL || 'http://localhost:4173/';
const OUT = path.join(__dirname, '..', 'docs', 'screenshots');
const PORT = 9400;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = [
  path.join(process.env.ProgramFiles || '', 'Google/Chrome/Application/chrome.exe'),
  path.join(process.env['ProgramFiles(x86)'] || '', 'Microsoft/Edge/Application/msedge.exe'),
  path.join(process.env.ProgramFiles || '', 'Microsoft/Edge/Application/msedge.exe'),
].find((b) => fs.existsSync(b));
if (!browser) throw new Error('Chrome or Edge is needed for screenshots.');

// ---------- a tiny DevTools-protocol client ----------
let ws;
let nextId = 1;
const pending = new Map();
function send(method, params = {}) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}
async function connect() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((r) => (ws.onopen = r));
        ws.onmessage = (e) => {
          const m = JSON.parse(e.data);
          const p = pending.get(m.id);
          if (!p) return;
          pending.delete(m.id);
          if (m.error) p.reject(new Error(m.error.message));
          else p.resolve(m.result);
        };
        return;
      }
    } catch {
      /* browser still starting */
    }
    await sleep(200);
  }
  throw new Error('Could not connect to the browser.');
}
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value;
async function open(url, { width = 1120, height = 760, transparent = false, wait = 2500 } = {}) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false });
  await send('Emulation.setDefaultBackgroundColorOverride', transparent ? { color: { r: 0, g: 0, b: 0, a: 0 } } : {});
  await send('Page.navigate', { url });
  await sleep(wait); // real time, so every entrance animation has finished
}
async function capture(file) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
  console.log(`saved docs/screenshots/${file}`);
}

// ---------- sample data ----------
function seedScript() {
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = new Date();
  const tasks = ['Fix the order sync bug', 'Review pull request #212', 'Write the release notes', 'Refactor the Kafka consumer', 'Update the API docs'];
  const sessions = [];
  for (let back = 7; back >= 0; back--) {
    const d = new Date(today);
    d.setDate(d.getDate() - back);
    const count = back === 0 ? 2 : [2, 3, 1, 3, 2, 0, 1, 2][back];
    for (let i = 0; i < count; i++) {
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9 + i * 2, 30).getTime();
      const minutes = [25, 50, 25][i % 3];
      sessions.push({ id: `s${back}-${i}`, task: tasks[(back + i) % tasks.length], start, end: start + minutes * 60000, minutes, completed: true });
    }
  }
  const k = key(today);
  const plans = {
    [k]: [
      { id: `${k}-0`, text: 'Fix the order sync bug', done: true },
      { id: `${k}-1`, text: 'Review pull request #212', done: false },
      { id: `${k}-2`, text: 'Write the release notes', done: false },
    ],
  };
  return `localStorage.clear();
    localStorage.setItem('fn.name', ${JSON.stringify(JSON.stringify('Alex'))});
    localStorage.setItem('fn.plans', ${JSON.stringify(JSON.stringify(plans))});
    localStorage.setItem('fn.sessions', ${JSON.stringify(JSON.stringify(sessions))});
    'ok'`;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const profile = fs.mkdtempSync(path.join(process.env.SCREENSHOT_TMP || os.tmpdir(), 'stint-shot-'));
  const proc = spawn(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio', `--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`, 'about:blank'], { stdio: 'ignore' });
  try {
    await connect();
    await send('Page.enable');
    await open(BASE, { wait: 800 });
    await evaluate(seedScript());

    // Focus: a session in progress (the hero image).
    await open(`${BASE}?view=focus&demo=1&screenshot=1`);
    // Capture half a second after the clock ticks, when the rolling digits have settled.
    // Freeze the blinking "running" dots at full color.
    await evaluate(`const s = document.createElement('style'); s.textContent = '.live-dot { animation: none !important; }'; document.head.append(s); 'ok'`);
    const untilTick = await evaluate(`(JSON.parse(localStorage.getItem('fn.timer')).endAt - Date.now()) % 1000`);
    await sleep(untilTick + 550);
    await capture('focus.png');
    // The demo session would otherwise keep running in the other screenshots.
    await evaluate(`localStorage.removeItem('fn.timer'); localStorage.removeItem('fn.report'); 'ok'`);

    // Today: name, three tasks, a week of sessions, and the "report ready" banner.
    await open(`${BASE}?view=today&screenshot=1`, { wait: 3500 });
    await capture('today.png');

    // Insights: computer activity for today.
    await open(`${BASE}?view=insights&screenshot=1`, { height: 1000, wait: 3000 });
    await capture('insights.png');

    // Reports: the weekly report, captured in two parts.
    await open(`${BASE}?view=reports&screenshot=1`, { height: 1000, wait: 3500 });
    await capture('report.png');
    await evaluate(`document.querySelector('.rep-two').scrollIntoView(); document.querySelector('.content').scrollTop -= 24; 'ok'`);
    await sleep(1500);
    await capture('report-patterns.png');

    // Settings.
    await open(`${BASE}?view=settings&screenshot=1`);
    await capture('settings.png');

    // Floating timer: resting ring and open pill. It's see-through, so it's shown over a dark, editor-like background,
    // the way it looks on top of your work.
    const backdrop = `document.body.style.background = 'linear-gradient(135deg, #1f2430, #2b3140)'; 'ok'`;
    await open(`${BASE}?demo=1#mini`, { width: 340, height: 96, wait: 800 });
    await evaluate(backdrop);
    await sleep(700);
    await capture('floating-ring.png');
    await open(`${BASE}?demo=1&expanded=1#mini`, { width: 340, height: 96, wait: 800 });
    await evaluate(backdrop);
    await sleep(700);
    await capture('floating-pill.png');

    // The end-of-session popup.
    await open(`${BASE}?demo=1#alert`, { width: 460, height: 460, transparent: true, wait: 2500 });
    await capture('popup.png');
  } finally {
    proc.kill();
    await sleep(500);
    fs.rmSync(profile, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
