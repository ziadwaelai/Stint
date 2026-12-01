<p align="center"><img src="docs/logo.png" width="96" alt="Stint logo"></p>

<h1 align="center">Stint</h1>

A small Windows app for people who work from home and lose track of their day. It gives you a focus timer you can't miss, a three-item plan for the day, and an honest picture of where your computer time actually went.

![Focus timer mid-session](docs/screenshots/focus.png)

## What it does

**Focus timer.** Write down one task, pick 15, 25, 50 or 90 minutes, and start. The dial works like a stopwatch: its ticks turn red as time passes. When the session ends you get a Windows notification and a nudge to take a five-minute break.

**You can't miss the end.** When a session or break ends while you're in another app, a popup appears in the middle of the screen, above everything, with a soft chime and a flashing taskbar icon. Pick **Take a 5 min break**, **Another round** or **Not now** right there, without opening Stint. If Stint is already in front, the message shows inside the app instead.

**Floating timer.** A small see-through ring that stays on top of every window and fills up as the session runs, without covering your work. Point at it and it opens into a pill with the countdown, your task and pause, open and close buttons; move away and it shrinks back after three seconds. It appears by itself when you switch away from Stint during a session and tucks itself away when you come back. Close it with its ✕ to keep it hidden for the rest of that session, or turn the automatic behavior off in the tray menu.

**Top three for today.** Write the three things that matter most today, in order. Start a session on any of them with one click, and tick them off when they're done.

**Where the time went.** While the app runs (in its window or in the tray), it notes which app or website is in front of you every two seconds. The Insights page turns that into:

- a timeline of your day, with the exact app or page under your pointer
- minutes per hour, with your most distracted hour marked
- time per app and per website (YouTube, Jira and GitHub are listed separately, not just as "Chrome")
- a focus score: the share of your active time that was productive

Apps and sites are sorted into productive, communication, neutral and distracting. If one is sorted wrong, click its category to change it, and the app remembers your choice. When you don't touch the mouse or keyboard for two minutes, that time counts as away, not as work.

| Today | Insights |
|---|---|
| ![Today screen](docs/screenshots/today.png) | ![Insights screen](docs/screenshots/insights.png) |

## Privacy

Everything stays on your computer. Stint has no account and no server, and sends nothing anywhere.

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

## How it works

```
electron/
  main.cjs         windows, tray, notifications, start with Windows
  tracker.cjs      runs stint-tracker.exe and saves activity per day
  tracker.cs       native helper: foreground window, process name, idle time
  preload.cjs      the small API the interface is allowed to call
  icon.cjs         draws the app and tray icon (no image files needed)
src/
  App.jsx          timer state, sessions, navigation
  activity.js      turns window titles into apps, sites and categories
  components/      Today, Focus (stopwatch dial), Insights, floating timer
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
