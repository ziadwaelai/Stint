// Records which window is in front, every 2 seconds, into one JSON file per day.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const IDLE_LIMIT_SEC = 120; // no mouse/keyboard for 2 min = "Away"
const JOIN_GAP_MS = 15000;

function dayKey(ts) {
  const x = new Date(ts);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

class Tracker {
  constructor(dir, exePath) {
    this.dir = dir;
    this.exePath = exePath;
    fs.mkdirSync(dir, { recursive: true });
    this.days = new Map();
    this.dirty = new Set();
    this.current = null;
    this.proc = null;
    this.buf = '';
    this.running = false;
  }

  file(day) {
    return path.join(this.dir, `${day}.json`);
  }

  load(day) {
    if (!this.days.has(day)) {
      let segs = [];
      try {
        segs = JSON.parse(fs.readFileSync(this.file(day), 'utf8'));
      } catch {
        /* no file yet */
      }
      this.days.set(day, segs);
    }
    return this.days.get(day);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.spawnProbe();
    this.flushTimer = setInterval(() => this.flush(), 30000);
  }

  spawnProbe() {
    // stint-tracker.exe is a tiny native helper (see tracker.cs), built by `npm run build:tracker`.
    if (!fs.existsSync(this.exePath)) {
      console.error(`Activity tracker not found at ${this.exePath}. Run "npm run build:tracker".`);
      this.running = false;
      return;
    }
    this.proc = spawn(this.exePath, ['2000'], { windowsHide: true });
    this.proc.on('error', () => {});
    this.proc.stdout.setEncoding('utf8');
    this.proc.stdout.on('data', (chunk) => {
      this.buf += chunk;
      let i;
      while ((i = this.buf.indexOf('\n')) >= 0) {
        const line = this.buf.slice(0, i).trim();
        this.buf = this.buf.slice(i + 1);
        if (!line.startsWith('{')) continue;
        try {
          this.sample(JSON.parse(line));
        } catch {
          /* ignore bad line */
        }
      }
    });
    this.proc.stderr.on('data', () => {});
    this.proc.on('exit', () => {
      this.proc = null;
      if (this.running) setTimeout(() => this.running && !this.proc && this.spawnProbe(), 5000);
    });
  }

  stop() {
    this.running = false;
    clearInterval(this.flushTimer);
    if (this.proc) this.proc.kill();
    this.proc = null;
    this.closeCurrent();
    this.flush();
  }

  sample(s) {
    const now = Date.now();
    const exe = s.p || '';
    const idle = s.i >= IDLE_LIMIT_SEC || /^LockApp$/i.test(exe);
    let app = idle ? 'Away' : s.d || exe || 'Unknown';
    let title = idle ? '' : String(s.t || '').slice(0, 200);
    if (/^(electron|stint|focus ninja)$/i.test(exe)) {
      // Our own window shows a ticking countdown in its title; keep it as one entry.
      app = 'Stint';
      title = 'Stint';
    }
    const c = this.current;

    if (c && now - c.end < JOIN_GAP_MS && c.idle === idle && (idle || (c.exe === exe && c.title === title))) {
      c.end = now;
      return;
    }

    let start = now - 2000;
    if (c) {
      // When we go idle, the last few minutes were already idle: move them to "Away".
      if (idle && !c.idle) c.end = Math.max(c.start, now - s.i * 1000);
      if (now - c.end < JOIN_GAP_MS) start = c.end;
      this.push(c);
    }
    this.current = { exe, app, title, start, end: now, idle };
  }

  push(seg) {
    if (seg.end - seg.start < 1000) return;
    const day = dayKey(seg.start);
    const list = this.load(day);
    const last = list[list.length - 1];
    if (last && last.exe === seg.exe && last.title === seg.title && last.idle === seg.idle && seg.start - last.end < JOIN_GAP_MS) {
      last.end = seg.end;
    } else {
      list.push({ ...seg });
    }
    this.dirty.add(day);
  }

  closeCurrent() {
    if (this.current) this.push(this.current);
    this.current = null;
  }

  flush() {
    const cur = this.current;
    const curDay = cur ? dayKey(cur.start) : null;
    if (curDay) this.dirty.add(curDay);
    for (const day of this.dirty) {
      const list = this.load(day);
      const data = day === curDay ? [...list, cur] : list;
      try {
        fs.writeFileSync(this.file(day), JSON.stringify(data));
      } catch {
        /* disk issue, retry next flush */
      }
    }
    this.dirty.clear();
  }

  getDay(day) {
    const list = [...this.load(day)];
    if (this.current && dayKey(this.current.start) === day) list.push({ ...this.current, live: true });
    return list;
  }
}

module.exports = { Tracker };
