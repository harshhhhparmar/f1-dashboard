import { useEffect, useMemo, useState } from 'react';
import {
  CloudRain,
  Flag,
  MapPin,
  Radio,
  Trophy,
  Wind,
  Wrench,
} from 'lucide-react';
import {
  getSessionDrivers,
  getSessionIntervals,
  getSessionLaps,
  getSessionPitStops,
  getSessionPositions,
  getSessionRaceControl,
  getSessionResults,
  getSessionWeather,
} from '../api/openf1';
import { useApi } from '../hooks/useApi';
import { useNow } from '../hooks/useNow';
import { buildLiveOrder } from '../utils/liveTiming';
import { buildWeekends, nextSessionOf } from '../utils/raceWeekend';
import { normalizeHex } from '../utils/teamColors';
import {
  formatCountdown,
  formatDateTime,
  formatLapTime,
  formatRaceTime,
  formatTime,
} from '../utils/format';
import { ErrorState, SectionHeading, Skeleton } from './ui';

const POLL_MS = 7000;
const TABS = [
  { id: 'result', label: 'Classification', icon: Flag },
  { id: 'pits', label: 'Pit stops', icon: Wrench },
  { id: 'control', label: 'Race control', icon: Radio },
  { id: 'weather', label: 'Weather', icon: CloudRain },
];

const pad = (value) => String(value).padStart(2, '0');

function StatusPill({ state }) {
  if (state === 'live') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-f1red px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.16em] text-white">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
        Live
      </span>
    );
  }
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.16em] ${
        state === 'done' ? 'bg-white/[0.07] text-muted' : 'bg-white/10 text-white/70'
      }`}
    >
      {state === 'done' ? 'Completed' : 'Upcoming'}
    </span>
  );
}

function EmptyPanel({ children }) {
  return (
    <div className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-muted">
      {children}
    </div>
  );
}

export default function RaceCenter({
  season,
  races,
  sessions,
  loading,
  error,
  onRetry,
  selectedRound,
  onSelectRound,
}) {
  const now = useNow(30_000);
  const weekends = useMemo(() => buildWeekends(races, sessions ?? [], now), [races, sessions, now]);

  const defaultRound = useMemo(() => {
    const live = weekends.find((weekend) => weekend.liveSession);
    if (live) return live.round;
    const done = [...weekends].reverse().find((weekend) => weekend.raceState === 'done');
    return done?.round ?? weekends[0]?.round ?? null;
  }, [weekends]);

  const activeRound = selectedRound ?? defaultRound;
  const active = weekends.find((weekend) => weekend.round === activeRound) ?? weekends[0] ?? null;

  const liveWeekend = weekends.find((weekend) => weekend.liveSession);
  const completed = weekends.filter((weekend) => weekend.raceState === 'done').length;

  return (
    <section id="race-centre" className="mt-16 scroll-mt-24 sm:mt-20">
      <SectionHeading
        eyebrow="Race centre"
        title={`${season} race by race`}
        description="Every round of the season, including races after the title is decided — full classification, live running order, pit stops, race control and weather for each session."
        action={
          <span className={`chip ${liveWeekend ? 'border-f1red/40 bg-f1red/10 text-f1red' : ''}`}>
            {liveWeekend ? (
              <>
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-f1red" />
                {liveWeekend.name.replace(' Grand Prix', '')} live
              </>
            ) : (
              <>
                <Flag className="h-3 w-3 text-f1red" />
                {completed}/{weekends.length || '—'} rounds done
              </>
            )}
          </span>
        }
      />

      {error ? <ErrorState error={error} onRetry={onRetry} /> : null}

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-[290px_minmax(0,1fr)]">
          <Skeleton className="h-[520px]" />
          <Skeleton className="h-[520px]" />
        </div>
      ) : !weekends.length ? (
        <EmptyPanel>No rounds are on the {season} calendar yet.</EmptyPanel>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[290px_minmax(0,1fr)]">
          <div className="card max-h-[560px] overflow-y-auto p-2">
            <div className="px-2 pb-2 pt-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-muted">
              All rounds
            </div>
            <div className="space-y-1">
              {weekends.map((weekend) => (
                <RoundRow
                  key={weekend.round}
                  weekend={weekend}
                  active={weekend.round === active?.round}
                  onSelect={() => onSelectRound?.(weekend.round)}
                />
              ))}
            </div>
          </div>

          <div className="card overflow-hidden">
            {active ? (
              <WeekendPanel key={active.round} weekend={active} now={now} />
            ) : (
              <EmptyPanel>Pick a round to see its sessions.</EmptyPanel>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function RoundRow({ weekend, active, onSelect }) {
  const live = Boolean(weekend.liveSession);
  const state = live ? 'live' : weekend.raceState;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={`flex w-full items-center gap-3 rounded-lg border px-2.5 py-2 text-left transition ${
        active
          ? 'border-f1red/50 bg-f1red/[0.09]'
          : 'border-transparent hover:border-white/10 hover:bg-white/[0.04]'
      }`}
    >
      <span
        className={`grid h-8 w-8 shrink-0 place-items-center rounded-md font-mono text-[11px] font-bold ${
          live ? 'bg-f1red text-white' : 'bg-white/[0.06] text-white/70'
        }`}
      >
        {pad(weekend.round)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-bold uppercase tracking-wide">
          {weekend.name.replace(' Grand Prix', '')}
        </span>
        <span className="mt-0.5 block truncate text-[10px] text-muted">
          {weekend.locality || weekend.country} · {formatDateTime(weekend.lightsOut, { weekday: undefined, year: undefined })}
        </span>
      </span>
      {live ? (
        <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-f1red" />
      ) : (
        <span
          className={`shrink-0 text-[9px] font-semibold uppercase tracking-[0.14em] ${
            state === 'done' ? 'text-muted/70' : 'text-white/40'
          }`}
        >
          {state === 'done' ? 'Done' : 'Next'}
        </span>
      )}
    </button>
  );
}

function WeekendPanel({ weekend, now }) {
  const [sessionKey, setSessionKey] = useState(null);
  const [tab, setTab] = useState('result');

  const liveSession = weekend.sessions.find((session) => session.state === 'live') ?? null;
  const fallback =
    [...weekend.sessions].reverse().find((session) => session.state === 'done') ??
    weekend.sessions[0] ??
    null;
  const session =
    weekend.sessions.find((item) => item.session_key === sessionKey) ?? liveSession ?? fallback;

  const live = session?.state === 'live';
  const started = session ? session.state !== 'upcoming' : false;
  const nextSession = nextSessionOf(weekend, now);

  return (
    <div>
      <div className="relative overflow-hidden border-b border-line bg-panel-2/70 p-4 sm:p-5">
        <div
          className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(225,6,0,0.22), transparent 65%)' }}
        />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="tnum font-mono text-[10px] text-muted">
                R{pad(weekend.round)} · {weekend.country}
              </span>
              <StatusPill state={weekend.liveSession ? 'live' : weekend.raceState} />
              {weekend.raceState === 'done' ? (
                <span className="inline-flex items-center gap-1 text-[9px] uppercase tracking-[0.14em] text-muted">
                  <Trophy className="h-3 w-3" /> Result final
                </span>
              ) : null}
            </div>
            <h3 className="mt-1 text-xl font-bold uppercase italic tracking-tight sm:text-2xl">
              {weekend.name}
            </h3>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {weekend.circuit} · {weekend.locality}, {weekend.country}
              </span>
              <span className="tnum font-mono">{formatDateTime(weekend.lightsOut)}</span>
            </p>
          </div>
          {weekend.sessions.length ? (
            <div className="text-right">
              <div className="label">{live ? 'Session live' : started ? 'Sessions' : 'Starts in'}</div>
              <div className="tnum mt-1 font-mono text-sm text-white/85">
                {live
                  ? formatTime(Date.now())
                  : started
                    ? `${weekend.sessions.filter((item) => item.state === 'done').length}/${weekend.sessions.length} complete`
                    : nextSession
                      ? relativeStart(nextSession.start - now)
                      : '—'}
              </div>
            </div>
          ) : null}
        </div>

        {weekend.sessions.length ? (
          <div className="relative mt-4 flex flex-wrap gap-1.5">
            {weekend.sessions.map((item) => {
              const selected = item.session_key === session?.session_key;
              return (
                <button
                  key={item.session_key}
                  type="button"
                  onClick={() => {
                    setSessionKey(item.session_key);
                    setTab('result');
                  }}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] transition ${
                    selected
                      ? 'border-white/25 bg-white/15 text-white'
                      : 'border-white/10 bg-white/[0.03] text-muted hover:border-white/20 hover:text-white'
                  }`}
                >
                  {item.state === 'live' ? (
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-f1red" />
                  ) : null}
                  {item.label}
                  <span className="tnum hidden font-mono text-[9px] font-normal text-muted sm:inline">
                    {formatTime(item.start)}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {!session ? (
        <div className="p-5">
          <EmptyPanel>
            No OpenF1 timing for this round yet. OpenF1 publishes sessions from 2023 onward — the
            schedule, result and standings above stay available.
          </EmptyPanel>
        </div>
      ) : !started ? (
        <UpcomingSession session={session} now={now} weekend={weekend} />
      ) : (
        <>
          <SessionTabs tab={tab} onChange={setTab} live={live} session={session} />
          <div className="p-4 sm:p-5">
            {tab === 'result' ? (
              <ResultTab session={session} live={live} />
            ) : tab === 'pits' ? (
              <PitsTab session={session} />
            ) : tab === 'control' ? (
              <ControlTab session={session} />
            ) : (
              <WeatherTab session={session} />
            )}
          </div>
        </>
      )}
    </div>
  );
}

function relativeStart(ms) {
  const { days, hours, minutes } = formatCountdown(ms);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(1, minutes)}m`;
}

function UpcomingSession({ session, now, weekend }) {
  const remaining = session.start - now;
  const { days, hours, minutes, seconds } = formatCountdown(remaining);

  return (
    <div className="p-4 sm:p-5">
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="label">{session.label}</div>
            <div className="mt-1 text-lg font-bold uppercase tracking-tight">
              {weekend.name} · {session.label}
            </div>
            <div className="mt-1 text-xs text-muted">{formatDateTime(session.start)}</div>
          </div>
          <div className="flex items-end gap-1.5">
            {[
              [days, 'D'],
              [hours, 'H'],
              [minutes, 'M'],
              [seconds, 'S'],
            ].map(([value, unit]) => (
              <div key={unit} className="rounded-lg border border-white/10 bg-panel px-2 py-1.5 text-center">
                <div className="tnum font-mono text-lg font-bold leading-none">{pad(value)}</div>
                <div className="mt-1 text-[8px] uppercase tracking-[0.18em] text-muted">{unit}</div>
              </div>
            ))}
          </div>
        </div>
        <p className="mt-3 border-t border-white/10 pt-3 text-[11px] text-muted">
          Live timing, classification, pit stops and race control appear here automatically once the
          session starts.
        </p>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {weekend.sessions.map((item) => (
          <div
            key={item.session_key}
            className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-xs"
          >
            <span className="font-semibold uppercase tracking-wide text-white/80">{item.label}</span>
            <span className="tnum font-mono text-[11px] text-muted">
              {formatDateTime(item.start, { weekday: 'short', day: 'numeric', month: 'short' })} ·{' '}
              {formatTime(item.start)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SessionTabs({ tab, onChange, live, session }) {
  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-line px-3 pt-3 sm:px-5">
      {TABS.map((item) => {
        const Icon = item.icon;
        const active = item.id === tab;
        const label = item.id === 'result' && live ? 'Live order' : item.label;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-[11px] font-bold uppercase tracking-[0.12em] transition ${
              active
                ? 'border-f1red text-white'
                : 'border-transparent text-muted hover:text-white'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
            {item.id === 'result' && live ? (
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-f1red" />
            ) : null}
          </button>
        );
      })}
      <span className="ml-auto hidden pr-1 text-[10px] uppercase tracking-[0.14em] text-muted sm:block">
        {session.label} · {live ? 'auto-refresh 7s' : 'final'}
      </span>
    </div>
  );
}

function useSessionDrivers(sessionKey) {
  return useApi(
    () => (sessionKey ? getSessionDrivers(sessionKey) : Promise.resolve([])),
    [sessionKey],
  );
}

function driverMapOf(drivers) {
  return new Map((drivers ?? []).map((driver) => [driver.driver_number, driver]));
}

function DriverCell({ driver, number }) {
  const colour = normalizeHex(driver?.team_colour);
  return (
    <div className="flex items-center gap-2.5">
      <span className="h-6 w-1 shrink-0 rounded-full" style={{ background: colour }} />
      <span className="w-10 shrink-0 font-mono text-[11px] font-bold uppercase">
        {driver?.name_acronym ?? `#${number}`}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-xs text-white/85">
          {driver?.full_name ?? `Car ${number}`}
        </span>
        <span className="block truncate text-[10px] text-muted">{driver?.team_name ?? '—'}</span>
      </span>
    </div>
  );
}

function ResultTab({ session, live }) {
  const driversApi = useSessionDrivers(session.session_key);
  const resultsApi = useApi(
    () => (live ? Promise.resolve([]) : getSessionResults(session.session_key)),
    [session.session_key, live],
  );
  const drivers = driverMapOf(driversApi.data);

  if (live) return <LiveOrder session={session} drivers={drivers} />;

  if (resultsApi.loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton key={index} className="h-10" />
        ))}
      </div>
    );
  }

  if (resultsApi.error) return <ErrorState error={resultsApi.error} onRetry={resultsApi.reload} />;
  if (!resultsApi.data?.length) {
    return <EmptyPanel>No classification has been published for this session yet.</EmptyPanel>;
  }

  return <ResultTable results={resultsApi.data} drivers={drivers} />;
}

function timeOf(entry) {
  const pick = (value) =>
    Array.isArray(value)
      ? [...value].reverse().find((item) => Number.isFinite(item)) ?? null
      : Number.isFinite(value)
        ? value
        : null;
  return { time: pick(entry.duration), gap: pick(entry.gap_to_leader) };
}

function ResultTable({ results, drivers }) {
  const rows = [...results].sort((a, b) => (a.position ?? 999) - (b.position ?? 999));
  const showPoints = rows.some((row) => Number.isFinite(row.points) && row.points > 0);
  const showLaps = rows.some((row) => Number.isFinite(row.number_of_laps));

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] border-collapse text-left">
        <thead>
          <tr className="border-b border-white/10 text-[9px] uppercase tracking-[0.16em] text-muted">
            <th className="w-10 py-2 pr-2 font-semibold">Pos</th>
            <th className="py-2 pr-2 font-semibold">Driver</th>
            {showLaps ? <th className="w-14 py-2 px-2 text-right font-semibold">Laps</th> : null}
            <th className="w-28 py-2 px-2 text-right font-semibold">Time / gap</th>
            {showPoints ? <th className="w-12 py-2 pl-2 text-right font-semibold">Pts</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((entry) => {
            const driver = drivers.get(entry.driver_number);
            const { time, gap } = timeOf(entry);
            const status = entry.dsq ? 'DSQ' : entry.dnf ? 'DNF' : entry.dns ? 'DNS' : null;
            return (
              <tr
                key={entry.driver_number}
                className="border-b border-white/[0.04] text-sm transition last:border-0 hover:bg-white/[0.03]"
              >
                <td className="py-2 pr-2">
                  <span
                    className={`tnum font-mono text-xs font-bold ${
                      entry.position === 1 ? 'text-white' : 'text-white/70'
                    }`}
                  >
                    {entry.position ?? '—'}
                  </span>
                </td>
                <td className="py-2 pr-2">
                  <DriverCell driver={driver} number={entry.driver_number} />
                </td>
                {showLaps ? (
                  <td className="tnum py-2 px-2 text-right font-mono text-[11px] text-muted">
                    {entry.number_of_laps ?? '—'}
                  </td>
                ) : null}
                <td className="tnum py-2 px-2 text-right font-mono text-[11px]">
                  {status ? (
                    <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-white/70">
                      {status}
                    </span>
                  ) : entry.position === 1 && Number.isFinite(time) ? (
                    <span className="text-white">{formatRaceTime(time)}</span>
                  ) : Number.isFinite(gap) && gap > 0 ? (
                    <span className="text-white/70">+{gap.toFixed(3)}</span>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                {showPoints ? (
                  <td className="tnum py-2 pl-2 text-right font-mono text-[11px] text-white/80">
                    {Number.isFinite(entry.points) && entry.points > 0 ? entry.points : '—'}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function useLiveTiming(sessionKey, drivers) {
  const [state, setState] = useState({ rows: [], lap: null, updatedAt: null, loading: true, error: null });

  useEffect(() => {
    if (!sessionKey) return undefined;
    let active = true;
    let initial = true;
    let timer = null;

    async function load() {
      try {
        const now = Date.now();
        const [positions, intervals, laps] = await Promise.all([
          getSessionPositions(sessionKey, now - (initial ? 20 : 1) * 60 * 1000),
          getSessionIntervals(sessionKey, now - (initial ? 20 : 1) * 60 * 1000),
          getSessionLaps(sessionKey, now - (initial ? 45 : 12) * 60 * 1000),
        ]);
        if (!active) return;
        const order = buildLiveOrder({ positions, intervals, laps, drivers });
        setState({ ...order, loading: false, error: null });
        initial = false;
      } catch (error) {
        if (active) setState((prev) => ({ ...prev, loading: false, error }));
      }
    }

    load();
    timer = setInterval(() => {
      if (!document.hidden) load();
    }, POLL_MS);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [sessionKey, drivers]);

  return state;
}

function LiveOrder({ session, drivers }) {
  const timing = useLiveTiming(session.session_key, drivers);
  const rows = timing.rows;

  if (timing.error && !rows.length) {
    return <ErrorState error={timing.error} />;
  }

  if (!rows.length) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs text-muted">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-f1red" />
          Waiting for the first timing broadcast from {session.label}…
        </div>
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-10" />
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[10px] uppercase tracking-[0.16em] text-muted">
        <span className="inline-flex items-center gap-2">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-f1red" />
          Live running order
          {timing.lap ? <span className="text-white/70">· lap {timing.lap}</span> : null}
        </span>
        <span className="tnum font-mono">
          Updated {timing.updatedAt ? formatTime(new Date(timing.updatedAt).getTime()) : '—'}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-left">
          <thead>
            <tr className="border-b border-white/10 text-[9px] uppercase tracking-[0.16em] text-muted">
              <th className="w-10 py-2 pr-2 font-semibold">Pos</th>
              <th className="py-2 pr-2 font-semibold">Driver</th>
              <th className="w-24 py-2 px-2 text-right font-semibold">Gap</th>
              <th className="w-24 py-2 px-2 text-right font-semibold">Interval</th>
              <th className="w-24 py-2 pl-2 text-right font-semibold">Last lap</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.driverNumber}
                className="border-b border-white/[0.04] text-sm last:border-0 hover:bg-white/[0.03]"
              >
                <td className="tnum py-2 pr-2 font-mono text-xs font-bold text-white/80">
                  {row.position === 999 ? '—' : row.position}
                </td>
                <td className="py-2 pr-2">
                  <DriverCell driver={row.driver} number={row.driverNumber} />
                </td>
                <td className="tnum py-2 px-2 text-right font-mono text-[11px] text-white/70">
                  {row.position === 1 ? 'Leader' : Number.isFinite(row.gapToLeader) ? `+${row.gapToLeader.toFixed(3)}` : '—'}
                </td>
                <td className="tnum py-2 px-2 text-right font-mono text-[11px] text-muted">
                  {Number.isFinite(row.interval) && row.interval > 0 ? `+${row.interval.toFixed(3)}` : '—'}
                </td>
                <td className="tnum py-2 pl-2 text-right font-mono text-[11px] text-white/70">
                  {Number.isFinite(row.lastLap) ? formatLapTime(row.lastLap) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PitsTab({ session }) {
  const driversApi = useSessionDrivers(session.session_key);
  const pitsApi = useApi(() => getSessionPitStops(session.session_key), [session.session_key]);
  const drivers = driverMapOf(driversApi.data);

  if (pitsApi.loading) return <Skeleton className="h-40" />;
  if (pitsApi.error) return <ErrorState error={pitsApi.error} onRetry={pitsApi.reload} />;

  const stops = [...(pitsApi.data ?? [])].sort(
    (a, b) => (a.lap_number ?? 0) - (b.lap_number ?? 0),
  );
  if (!stops.length) return <EmptyPanel>No pit stops recorded for this session.</EmptyPanel>;

  const quickest = stops.reduce(
    (best, stop) =>
      Number.isFinite(stop.stop_duration) && (!best || stop.stop_duration < best.stop_duration)
        ? stop
        : best,
    null,
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[10px] uppercase tracking-[0.16em] text-muted">
        <span>{stops.length} stops</span>
        {quickest ? (
          <span>
            Fastest stop{' '}
            <span className="text-white/80">
              {drivers.get(quickest.driver_number)?.name_acronym ?? `#${quickest.driver_number}`} ·{' '}
              {quickest.stop_duration.toFixed(1)}s
            </span>
          </span>
        ) : null}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] border-collapse text-left">
          <thead>
            <tr className="border-b border-white/10 text-[9px] uppercase tracking-[0.16em] text-muted">
              <th className="w-14 py-2 pr-2 font-semibold">Lap</th>
              <th className="py-2 pr-2 font-semibold">Driver</th>
              <th className="w-24 py-2 px-2 text-right font-semibold">Stop</th>
              <th className="w-24 py-2 pl-2 text-right font-semibold">Lane</th>
            </tr>
          </thead>
          <tbody>
            {stops.map((stop, index) => (
              <tr
                key={`${stop.driver_number}-${stop.lap_number}-${index}`}
                className="border-b border-white/[0.04] text-sm last:border-0 hover:bg-white/[0.03]"
              >
                <td className="tnum py-2 pr-2 font-mono text-xs text-white/80">{stop.lap_number}</td>
                <td className="py-2 pr-2">
                  <DriverCell driver={drivers.get(stop.driver_number)} number={stop.driver_number} />
                </td>
                <td className="tnum py-2 px-2 text-right font-mono text-[11px] text-white">
                  {Number.isFinite(stop.stop_duration) ? `${stop.stop_duration.toFixed(1)}s` : '—'}
                </td>
                <td className="tnum py-2 pl-2 text-right font-mono text-[11px] text-muted">
                  {Number.isFinite(stop.lane_duration) ? `${stop.lane_duration.toFixed(1)}s` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function controlTone(flag) {
  const value = (flag ?? '').toUpperCase();
  if (value.includes('RED')) return 'border-f1red text-f1red';
  if (value.includes('YELLOW') || value.includes('SAFETY')) return 'border-amber-400 text-amber-300';
  if (value.includes('GREEN') || value === 'CLEAR') return 'border-emerald-400 text-emerald-300';
  if (value.includes('BLUE')) return 'border-sky-400 text-sky-300';
  return 'border-white/20 text-white/60';
}

function ControlTab({ session }) {
  const controlApi = useApi(() => getSessionRaceControl(session.session_key), [session.session_key]);

  if (controlApi.loading) return <Skeleton className="h-52" />;
  if (controlApi.error) return <ErrorState error={controlApi.error} onRetry={controlApi.reload} />;

  const messages = [...(controlApi.data ?? [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  if (!messages.length) return <EmptyPanel>No race control messages for this session.</EmptyPanel>;

  return (
    <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
      {messages.map((message, index) => (
        <div
          key={`${message.date}-${index}`}
          className={`rounded-lg border-l-2 bg-white/[0.025] px-3 py-2 ${controlTone(message.flag)}`}
        >
          <div className="flex flex-wrap items-center gap-2 text-[9px] uppercase tracking-[0.14em] text-muted">
            <span className="font-mono">{formatTime(new Date(message.date).getTime())}</span>
            {Number.isFinite(message.lap_number) ? <span>Lap {message.lap_number}</span> : null}
            <span>{message.category}</span>
            {message.flag ? <span className="font-semibold">{message.flag}</span> : null}
            {message.scope ? <span className="text-muted/70">{message.scope}</span> : null}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-white/85">{message.message}</p>
        </div>
      ))}
    </div>
  );
}

function WeatherMetric({ label, value, suffix = '' }) {
  return (
    <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2.5">
      <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-muted">{label}</div>
      <div className="tnum mt-1 font-mono text-lg font-bold text-white/90">
        {Number.isFinite(value) ? `${value.toFixed(1)}${suffix}` : '—'}
      </div>
    </div>
  );
}

function WeatherTab({ session }) {
  const weatherApi = useApi(() => getSessionWeather(session.session_key), [session.session_key]);

  if (weatherApi.loading) return <Skeleton className="h-40" />;
  if (weatherApi.error) return <ErrorState error={weatherApi.error} onRetry={weatherApi.reload} />;

  const readings = [...(weatherApi.data ?? [])].sort((a, b) =>
    String(a.date).localeCompare(String(b.date)),
  );
  const latest = readings.at(-1);
  if (!latest) return <EmptyPanel>No weather readings for this session.</EmptyPanel>;

  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        <WeatherMetric label="Air temp" value={latest.air_temperature} suffix="°C" />
        <WeatherMetric label="Track temp" value={latest.track_temperature} suffix="°C" />
        <WeatherMetric label="Humidity" value={latest.humidity} suffix="%" />
        <WeatherMetric label="Wind speed" value={latest.wind_speed} suffix=" m/s" />
        <WeatherMetric label="Pressure" value={latest.pressure} suffix=" hPa" />
        <WeatherMetric label="Wind dir" value={latest.wind_direction} suffix="°" />
        <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2.5">
          <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-muted">Rain</div>
          <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-white/90">
            <CloudRain className="h-4 w-4" />
            {latest.rainfall ? 'Rain detected' : 'Dry'}
          </div>
        </div>
        <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2.5">
          <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-muted">Readings</div>
          <div className="tnum mt-1 font-mono text-sm font-bold text-white/90">{readings.length}</div>
        </div>
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-muted">
        <Wind className="h-3 w-3" />
        Latest reading {formatTime(new Date(latest.date).getTime())} ·{' '}
        {readings.length} samples this session
      </p>
    </div>
  );
}
