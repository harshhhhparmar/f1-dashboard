# F1 Pit Wall — Telemetry & Race Schedule

> **Live demo:** https://harshhhhparmar.github.io/f1-dashboard/
> **Code:** https://github.com/harshhhhparmar/f1-dashboard

A dark, pit-wall styled Formula 1 dashboard for the 2026 season. Race calendar,
championship standings, driver head-to-head, car telemetry, and a Cricbuzz-style
**Race Centre** covering every round — including races after the title is decided.

![Pit Wall dashboard](https://harshhhhparmar.github.io/f1-dashboard/)

## Features

- **Season selector** — 2024 / 2025 / 2026.
- **Race calendar** — every round with circuit, date, winner and a link into its Race Centre.
- **Standings** — drivers and constructors with points.
- **Head-to-head** — compare two drivers' season results side by side.
- **Telemetry** — speed / throttle / brake traces per session.
- **Race Centre** — full weekend session list, classification (race, sprint, qualifying),
  fastest laps and gaps, pit stops, race control messages, weather, and a live timing
  board while a session is running.

## Data sources (both free, no API key)

- [Jolpica-F1](https://github.com/jolpica/jolpica-f1) — schedule, results, standings.
- [OpenF1](https://openf1.org) — sessions, positions, intervals, laps, pit stops, race control, weather.

Responses are cached in `sessionStorage` to keep request counts low. OpenF1 covers
sessions from 2023 onward.

## Run locally

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5173/.

## Build

```bash
npm run build
npm run preview
```

## Deploy

Pushing to `main` triggers `.github/workflows/deploy.yml`, which builds the app and
publishes `dist/` to GitHub Pages. In the repository settings, set
**Settings → Pages → Source** to **GitHub Actions** once.

## Stack

React 19 · Vite 6 · Tailwind CSS 4 · Recharts · Lucide React
