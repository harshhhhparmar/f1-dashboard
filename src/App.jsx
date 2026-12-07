import { useMemo, useState } from 'react';
import Header from './components/Navbar';
import RaceCountdown from './components/RaceCountdown';
import RaceCenter from './components/RaceCenter';
import RaceCalendar from './components/RaceCalendar';
import StandingsTable from './components/StandingsTable';
import DriverCompare from './components/DriverCompare';
import TelemetryChart from './components/TelemetryChart';
import { getSchedule, getSeasonStandings, DEFAULT_SEASON } from './api/jolpica';
import { getSeasonSessions } from './api/openf1';
import { useApi } from './hooks/useApi';

export default function App() {
  const [season, setSeason] = useState(DEFAULT_SEASON);
  const [selectedRound, setSelectedRound] = useState(null);

  const scheduleApi = useApi(() => getSchedule(season), [season]);
  const standingsApi = useApi(() => getSeasonStandings(season), [season]);
  const sessionsApi = useApi(() => getSeasonSessions(season), [season]);

  const races = scheduleApi.data ?? [];
  const raceSessions = useMemo(
    () => (sessionsApi.data ?? []).filter((session) => session.session_name === 'Race'),
    [sessionsApi.data],
  );

  const openRaceCentre = (round) => {
    setSelectedRound(round);
    document.getElementById('race-centre')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div id="top" className="min-h-screen">
      <Header
        season={season}
        onSeasonChange={(year) => {
          setSeason(year);
          setSelectedRound(null);
        }}
      />

      <main className="mx-auto max-w-[1400px] px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8">
        <RaceCountdown
          season={season}
          races={races}
          drivers={standingsApi.data?.drivers ?? []}
          loading={scheduleApi.loading || standingsApi.loading}
          error={scheduleApi.error}
          onRetry={scheduleApi.reload}
        />

        <RaceCenter
          season={season}
          races={races}
          sessions={sessionsApi.data}
          loading={scheduleApi.loading || sessionsApi.loading}
          error={scheduleApi.error || sessionsApi.error}
          onRetry={() => {
            scheduleApi.reload();
            sessionsApi.reload();
          }}
          selectedRound={selectedRound}
          onSelectRound={setSelectedRound}
        />

        <RaceCalendar
          season={season}
          races={races}
          loading={scheduleApi.loading}
          error={scheduleApi.error}
          onRetry={scheduleApi.reload}
          onSelect={openRaceCentre}
        />

        <StandingsTable
          season={season}
          standings={standingsApi.data}
          loading={standingsApi.loading}
          error={standingsApi.error}
          onRetry={standingsApi.reload}
        />

        <DriverCompare
          season={season}
          standings={standingsApi.data ?? { drivers: [], constructors: [] }}
          raceSessions={raceSessions.length ? raceSessions : null}
          driversLoading={standingsApi.loading}
        />

        <TelemetryChart
          season={season}
          sessions={raceSessions.length ? raceSessions : null}
          sessionsLoading={sessionsApi.loading}
          sessionsError={sessionsApi.error}
        />

        <footer className="mt-16 border-t-4 border-dashed border-hi/40 pt-6 text-sm leading-relaxed text-muted">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="hand-heading text-lg text-white">
              ★ PIT WALL ★
              <span className="ml-2 text-sm font-normal text-muted">scribbled with React, Tailwind, Recharts &amp; Lucide</span>
            </p>
            <div className="flex items-center gap-4">
              <a
                href="https://api.jolpi.ca/ergast/f1"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 transition hover:text-white"
              >
                Jolpica-F1
              </a>
              <a
                href="https://openf1.org"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 transition hover:text-white"
              >
                OpenF1
              </a>
            </div>
          </div>
          <p className="mt-3 max-w-3xl">
            F1 data is provided by third-party public APIs for demonstration purposes. OpenF1 covers
            sessions from 2023 onward; historical telemetry before that is unavailable.
          </p>
        </footer>
      </main>
    </div>
  );
}
