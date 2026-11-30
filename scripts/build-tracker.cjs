// Compiles electron/tracker.cs into electron/bin/stint-tracker.exe using the C# compiler that ships with Windows (.NET Framework 4).
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = path.join(root, 'electron', 'tracker.cs');
const out = path.join(root, 'electron', 'bin', 'stint-tracker.exe');

if (process.platform !== 'win32') {
  console.log('build-tracker: skipped (activity tracking only works on Windows).');
  process.exit(0);
}

if (fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(src).mtimeMs) {
  console.log('build-tracker: up to date.');
  process.exit(0);
}

const windir = process.env.WINDIR || 'C:\\Windows';
const csc = ['Framework64', 'Framework']
  .map((f) => path.join(windir, 'Microsoft.NET', f, 'v4.0.30319', 'csc.exe'))
  .find((p) => fs.existsSync(p));

if (!csc) {
  console.error('build-tracker: csc.exe not found. Install or enable .NET Framework 4.x (it is built into Windows 10 and 11).');
  process.exit(1);
}

fs.mkdirSync(path.dirname(out), { recursive: true });
execFileSync(csc, ['/nologo', '/optimize+', `/out:${out}`, src], { stdio: 'inherit' });
console.log(`build-tracker: wrote ${path.relative(root, out)}`);
