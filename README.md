<p align="center"><img src="docs/logo.png" width="96" alt="Stint logo"></p>

<h1 align="center">Stint</h1>

A small Windows app for people who work from home and lose track of their day. It gives you a focus timer you can't miss, a three-item plan for the day, and an honest picture of where your computer time actually went.

![Focus timer mid-session](docs/screenshots/focus.png)

## What it does

**Focus timer.** Write down one task, pick 15, 25, 50 or 90 minutes, and start. The dial works like a stopwatch: its ticks turn red as time passes.

**You can't miss the end.** When a session or break ends while you're in another app, a popup appears in the middle of the screen, above everything, with a soft chime and a flashing taskbar icon. Pick **Take a 5 min break**, **Another round** or **Not now** right there, without opening Stint. If Stint is already in front, the message shows inside the app instead.

<p align="center"><img src="docs/screenshots/popup.png" width="340" alt="End-of-session popup"></p>

**Floating timer.** A small see-through ring that stays on top of every window and fills up as the session runs, without covering your work. Point at it and it opens into a pill with the countdown, your task and pause, open and close buttons; move away and it shrinks back after three seconds. It appears by itself when you switch away from Stint during a session and tucks itself away when you come back. Close it with its ✕ to keep it hidden for the rest of that session, or turn the automatic behavior off in the tray menu.

| Resting | When you point at it |
|---|---|
| ![Floating timer resting as a ring](docs/screenshots/floating-ring.png) | ![Floating timer opened into a pill](docs/screenshots/floating-pill.png) |

**Top three for today.** Write the three things that matter most today, in order. Start a session on any of them with one click, and tick them off when they're done.

![Today screen](docs/screenshots/today.png)

**Where the time went.** While the app runs (in its window or in the tray), it notes which app or website is in front of you every two seconds. The Insights page turns that into:

- a timeline of your day, with the exact app or page under your pointer
- minutes per hour, with your most distracted hour marked
- time per app and per website (YouTube, Jira and GitHub are listed separately, not just as "Chrome")
- a focus score: the share of your active time that was productive

Apps and sites are sorted into productive, communication, neutral and distracting. Built-in rules know the usual tools of a software engineer: every GitHub page counts as GitHub, and AI assistants, cloud consoles and monitoring tools count as productive, while games, social media and shopping count as distracting. If one is sorted wrong, click its category to change it, and the app remembers your choice. When you don't touch the mouse or keyboard for two minutes, that time counts as away, not as work.

![Insights: computer activity](docs/screenshots/insights.png)

**Weekly reports.** The first time you open Stint each day, it writes a report on the last seven days, and the **Reports** page keeps one for every week so you can step back through them. Each report goes past totals to the patterns behind your week:

- **Deep work**: stretches of 25 minutes or more of productive work without a break, and your longest one
- **Context switching**: how many times an hour you jump to a different app or site and stay there
- **Distraction triggers**: the work you were on right before each distraction started (for example "after Slack")
- **Your schedule**: when you usually start and finish, and late nights
- **When you focus**: a heatmap of days by hours, plus a day-by-day table
- Every number compared with the week before, then what went well, what held you back, three things to try, and one experiment to run next week

![Weekly report](docs/screenshots/report.png)

![Report patterns: day by day and focus heatmap](docs/screenshots/report-patterns.png)

### Optional AI help

Turn on **AI help** in Settings to let Google Gemini (free tier) sort the apps and sites the rules don't know, and write the weekly report with advice based on your own numbers. Without it, you still get a basic report from the numbers.

- Get a free key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey). If you already use the Lisan app, **Use my key from Lisan** copies its key.
- The key is stored encrypted with your Windows account.
- Only names of apps and websites (like "Slack") and minute totals are sent. Never window titles, page content or file names. On the free tier, Google may use what you send to improve its products.
- Set **Your job** so the AI knows what counts as productive for you.

![Settings](docs/screenshots/settings.png)

## Privacy

Everything stays on your computer. Stint has no account and no server. It sends nothing anywhere, unless you turn on the optional AI help described above.

- Activity is saved as one JSON file per day in `%APPDATA%\stint\activity`. Window titles can contain private text (email subjects, document names), so treat that folder like your browser history.
- To pause recording, use **Tracking on** on the Insights page or the tray menu.
- To delete your history, delete that folder.

## Install

1. Download `Stint Setup x.y.z.exe` from the [Releases](https://github.com/ziadwaelai/focus-app/releases) page.
2. Run it and pick an install folder. Any drive works.
3. Windows SmartScreen may warn that the publisher is unknown, because the installer isn't code-signed. Choose **More info**, then **Run anyway**.

Stint starts with Windows and waits in the tray (turn that off by right-clicking the tray icon). Closing the window keeps the app in the tray so it can keep recording. To exit completely, right-click the tray icon and choose **Quit**.

Requirements: Windows 10 or 11, 64-bit.

## Build from source

You need [Node.js](https://nodejs.org) 20 or newer. The activity tracker is compiled with the C# compiler that is already part of Windows, so there is nothing else to install.

```powershell
git clone https://github.com/ziadwaelai/focus-app.git
cd focus-app
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app with live reload |
| `npm run dist` | Builds the installer into `release/` |
| `npm run build:tracker` | Compiles `stint-tracker.exe` only |
| `npm run build` | Builds the interface only, into `dist/` |

Run `npx vite` on its own to open the interface in a normal browser with demo data; the Insights page shows a sample day there. Add `?view=focus&demo=1` to the address to see a session in progress.

To refresh the screenshots in `docs/screenshots`, run `npm run build`, start `npx vite preview --port 4173`, then run `node scripts/screenshots.cjs`.

## How it works

```
electron/
  main.cjs         windows, tray, end-of-session popup, floating timer, start with Windows
  tracker.cjs      runs stint-tracker.exe and saves activity per day
  tracker.cs       native helper: foreground window, process name, idle time
  ai.cjs           optional Gemini calls: sorting unknown apps, writing the weekly report
  preload.cjs      the small API the interface is allowed to call
  icon.cjs         draws the app and tray icon (no image files needed)
src/
  App.jsx          timer state, sessions, navigation
  activity.js      turns window titles into apps, sites and categories
  report.js        weekly patterns (deep work, switching, triggers, schedule) and the basic (no-AI) report
  ai.js            asks the main process to sort unknown apps with AI
  components/      Today, Focus (stopwatch dial), Insights, Reports, Settings, floating timer, popup
scripts/
  build-tracker.cjs  compiles tracker.cs with the built-in csc.exe
  screenshots.cjs    regenerates the images in docs/screenshots
```

The interface is React 19 with Vite and Framer Motion, inside Electron.

**Light on resources.** Measured on Windows 11 with the installed build:

| | Memory | CPU |
|---|---|---|
| Window open | about 310 MB | about 0.2% |
| Tray only, recording | about 215 MB | under 0.1% |
| Activity tracker (`stint-tracker.exe`) | 13 MB | negligible |

To get there, the GPU process is turned off (the UI is simple 2D), only the timer redraws while a session runs, the window is unloaded when you close it with no session running, and the tracker is a 6 KB native program instead of a PowerShell script.

## Contributing

Issues and pull requests are welcome. For a larger change, please open an issue first to talk it through.

The design follows a few rules worth keeping: red only means "time is running", other colors always carry a meaning (green productive, blue communication, red distracting), and motion is used only when you do something.

## License

[MIT](LICENSE)
