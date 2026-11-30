// Captures README screenshots with headless Chrome or Edge.
// Usage: npm run build && npx vite preview --port 4173 (in another terminal), then `node scripts/screenshots.cjs`.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const browsers = [
  path.join(process.env.ProgramFiles || '', 'Google/Chrome/Application/chrome.exe'),
  path.join(process.env['ProgramFiles(x86)'] || '', 'Microsoft/Edge/Application/msedge.exe'),
  path.join(process.env.ProgramFiles || '', 'Microsoft/Edge/Application/msedge.exe'),
];
const browser = browsers.find((b) => fs.existsSync(b));
if (!browser) throw new Error('Chrome or Edge is needed for screenshots.');

const base = process.env.SCREENSHOT_URL || 'http://localhost:4173/';
const outDir = path.join(__dirname, '..', 'docs', 'screenshots');
const profile = fs.mkdtempSync(path.join(process.env.SCREENSHOT_TMP || os.tmpdir(), 'fn-shot-'));
fs.mkdirSync(outDir, { recursive: true });

const shots = [
  ['today.png', '?view=today'],
  ['focus.png', '?view=focus&demo=1'],
  ['insights.png', '?view=insights'],
];

for (const [file, query] of shots) {
  execFileSync(browser, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    `--user-data-dir=${profile}`,
    '--window-size=1120,760',
    '--force-device-scale-factor=2',
    '--virtual-time-budget=4000',
    `--screenshot=${path.join(outDir, file)}`,
    base + query,
  ]);
  console.log(`saved docs/screenshots/${file}`);
}
fs.rmSync(profile, { recursive: true, force: true });
