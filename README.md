# F1 Telemetry Dashboard

A dark, pit-wall styled Formula 1 dashboard built with React, Vite and Tailwind CSS.
It covers the full season: race calendar, driver and constructor standings, driver
head-to-head comparison, telemetry traces, and a Cricbuzz-style **Race Centre** with
live timing for every round.

## Features

- **Season selector** — 1950 to the current season.
- **Race calendar** — every round with circuit, date and winner.
- **Standings** — drivers and constructors, with points progress.
- **Driver head-to-head** — pick two drivers and compare season results side by side.
- **Telemetry** — speed/throttle/brake traces for a chosen session.
- **Race Centre** — for any round: full weekend session list, classification
  (race, sprint, qualifying), fastest laps and gaps, pit stops, race control
  messages, weather, and a live timing board during an ongoing session.

## Data sources

Both APIs are free and need no key:

- [Jolpica-F1](https://github.com/jolpica/jolpica-f1) — schedule, results, standings.
- [OpenF1](https://openf1.org) — sessions, positions, intervals, laps, pit stops,
  race control, weather.

Responses are cached in `sessionStorage` to keep the request count low.

> Note: the live timing board only shows data while a session is actually running.
> Outside a race weekend it stays idle by design.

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
