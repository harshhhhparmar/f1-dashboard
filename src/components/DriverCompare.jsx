import { useEffect, useMemo, useRef, useState } from 'react';
import { Swords } from 'lucide-react';
import {
  getQualifyingSessions,
  getSessionDrivers,
  getSessionLaps,
  getSessionResults,
} from '../api/openf1';
import { formatLapTime, formatPoints, formatStat } from '../utils/format';
import { teamColor } from '../utils/teamColors';
import { ErrorState, SectionHeading, Select, Skeleton, Spinner } from './ui';

function pickFastest(laps, driverNumber) {
  let best = null;
  for (const lap of laps) {
    if (lap.driver_number !== driverNumber) continue;
    if (!Number.isFinite(lap.lap_duration) || lap.lap_duration <= 0) continue;
    if (!best || lap.lap_duration < best.lap_duration) best = lap;
  }
  return best;
}

/**
 * Season detail comes from OpenF1 because Jolpica's results/qualifying paths
 * are behind a bot challenge. Fetching one session_result per race is
 * rate-limited globally to 3 req/s, so progress is surfaced to the user.
 */
function useSeasonDetail(season, raceSessions, attempt) {
  const [state, setState] = useState({ loading: false, done: 0, total: 0, error: null, data: null });

  useEffect(() => {
    if (!raceSessions?.length) return undefined;

    let active = true;
    let done = 0;
    let total = 0;
    let failed = 0;
    const bump = () => {
      done += 1;
      if (active) setState((prev) => (prev.loading ? { ...prev, done, total } : prev));
    };

    (async () => {
      setState({ loading: true, done: 0, total: 0, error: null, data: null });
      try {
        const now = Date.now();
        const finished = raceSessions.filter(
          (session) => new Date(session.date_start).getTime() <= now,
        );
        const races = finished.length ? finished : raceSessions;
        const latest = races[races.length - 1];

        const qualis = await getQualifyingSessions(season);
        total = races.length + qualis.length + 2;
        if (active) setState((prev) => ({ ...prev, total }));

        const [drivers, laps] = await Promise.all([
          getSessionDrivers(latest.session_key),
          getSessionLaps(latest.session_key),
        ]);
        bump();
        bump();

        const acronymByNumber = new Map(drivers.map((d) => [d.driver_number, d.name_acronym]));
        const stats = new Map();
        const ensure = (acronym) => {
          if (!stats.has(acronym)) {
            stats.set(acronym, { races: 0, podiums: 0, qualiSum: 0, qualiCount: 0 });
          }
          return stats.get(acronym);
        };

        const raceResults = await Promise.all(
          races.map(async (session) => {
            try {
              return await getSessionResults(session.session_key, { priority: 2 });
            } catch {
              failed += 1;
              return [];
            } finally {
              bump();
            }
          }),
        );

        for (const rows of raceResults) {
          for (const row of rows) {
            const acronym = acronymByNumber.get(row.driver_number);
            if (!acronym) continue;
            const entry = ensure(acronym);
            entry.races += 1;
            if (!row.dnf && !row.dns && !row.dsq && Number(row.position) > 0 && row.position <= 3) {
              entry.podiums += 1;
            }
          }
        }

        const qualiResults = await Promise.all(
          qualis.map(async (session) => {
            try {
              return await getSessionResults(session.session_key, { priority: 2 });
            } catch {
              failed += 1;
              return [];
            } finally {
              bump();
            }
          }),
        );

        for (const rows of qualiResults) {
          for (const row of rows) {
            const acronym = acronymByNumber.get(row.driver_number);
            if (!acronym || !Number(row.position)) continue;
            const entry = ensure(acronym);
            entry.qualiSum += Number(row.position);
            entry.qualiCount += 1;
          }
        }

        if (active) {
          setState({
            loading: false,
            done,
            total,
            error: null,
            data: { stats, laps, drivers, acronymByNumber, latestRace: latest, failed },
          });
        }
      } catch (error) {
        if (active) setState({ loading: false, done, total, error, data: null });
      }
    })();

    return () => {
      active = false;
    };
  }, [season, raceSessions, attempt]);

  return state;
}

function CompareRow({ label, a, b, colorA, colorB, format, lowerIsBetter = false, noteA, noteB }) {
  const aOk = Number.isFinite(a);
  const bOk = Number.isFinite(b);

  const best = lowerIsBetter
    ? Math.min(...[aOk ? a : Infinity, bOk ? b : Infinity])
    : Math.max(...[aOk ? a : -Infinity, bOk ? b : -Infinity]);

  const pct = (value) => {
    if (!Number.isFinite(value) || !Number.isFinite(best)) return 0;
    if (lowerIsBetter) {
      if (value <= 0) return 0;
      return Math.max(6, (best / value) * 100);
    }
    if (best <= 0) return 0;
    return Math.max(6, (value / best) * 100);
  };

  const aBetter = aOk && bOk && (lowerIsBetter ? a < b : a > b);
  const bBetter = aOk && bOk && (lowerIsBetter ? b < a : b > a);

  return (
    <div className="border-t border-white/[0.06] py-3.5 first:border-t-0">
      <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-3">
        <div className="text-right">
          <div
            className={`tnum font-mono text-lg font-bold leading-none ${
              aBetter ? 'text-white' : 'text-white/65'
            }`}
          >
            {numberLabel(a, format)}
          </div>
          {noteA ? <div className="mt-1 text-[10px] text-muted">{noteA}</div> : null}
        </div>
        <div className="label whitespace-nowrap text-center">{label}</div>
        <div>
          <div
            className={`tnum font-mono text-lg font-bold leading-none ${
              bBetter ? 'text-white' : 'text-white/65'
            }`}
          >
            {numberLabel(b, format)}
          </div>
          {noteB ? <div className="mt-1 text-[10px] text-muted">{noteB}</div> : null}
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <div className="flex h-1.5 flex-1 justify-end overflow-hidden rounded-full bg-white/[0.05]">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${pct(a)}%`, background: colorA }}
          />
        </div>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${pct(b)}%`, background: colorB }}
          />
        </div>
      </div>
    </div>
  );
}

function numberLabel(value, format) {
  if (!Number.isFinite(value)) return '—';
  return format ? format(value) : String(value);
}

export default function DriverCompare({ season, standings, raceSessions, driversLoading }) {
  const drivers = standings?.drivers ?? [];
  const [driverAId, setDriverAId] = useState('');
  const [driverBId, setDriverBId] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [inView, setInView] = useState(false);
  const sectionRef = useRef(null);

  // The season sync is ~48 rate-limited requests: start it only when the
  // section approaches the viewport so it never delays the modules above.
  useEffect(() => {
    const element = sectionRef.current;
    if (!element || inView) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '600px 0px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [inView]);

  const detail = useSeasonDetail(season, inView ? raceSessions : null, attempt);

  useEffect(() => {
    if (!drivers.length) return;
    setDriverAId((current) => {
      if (drivers.some((d) => d.driverId === current)) return current;
      const verstappen = drivers.find((d) => d.lastName === 'Verstappen');
      return verstappen?.driverId ?? drivers[0].driverId;
    });
    setDriverBId((current) => {
      if (drivers.some((d) => d.driverId === current)) return current;
      const antonelli = drivers.find((d) => d.lastName === 'Antonelli');
      const fallback = drivers[1] ?? drivers[0];
      return antonelli && antonelli.driverId !== driverAId
        ? antonelli.driverId
        : fallback.driverId;
    });
  }, [drivers, driverAId]);

  const entryA = drivers.find((d) => d.driverId === driverAId) ?? null;
  const entryB = drivers.find((d) => d.driverId === driverBId) ?? null;

  const stats = useMemo(() => {
    const empty = {
      podiumsA: null,
      podiumsB: null,
      racesA: null,
      racesB: null,
      qualiA: null,
      qualiB: null,
      fastestA: null,
      fastestB: null,
      fastestLapA: null,
      fastestLapB: null,
    };
    if (!detail.data || !entryA || !entryB) return empty;

    const { stats: table, acronymByNumber, laps } = detail.data;
    const dataFor = (entry) => {
      const row = table.get(entry.code);
      const number = [...acronymByNumber.entries()].find(([, acronym]) => acronym === entry.code)?.[0];
      const lap = number ? pickFastest(laps, number) : null;
      return {
        podiums: row?.races ? row.podiums : null,
        races: row?.races ?? null,
        quali: row?.qualiCount ? row.qualiSum / row.qualiCount : null,
        fastestLap: lap?.lap_duration ?? null,
        lapNumber: lap?.lap_number ?? null,
      };
    };

    const a = dataFor(entryA);
    const b = dataFor(entryB);

    return {
      podiumsA: a.podiums,
      podiumsB: b.podiums,
      racesA: a.races,
      racesB: b.races,
      qualiA: a.quali,
      qualiB: b.quali,
      fastestA: a.fastestLap,
      fastestB: b.fastestLap,
      fastestLapA: a.lapNumber,
      fastestLapB: b.lapNumber,
    };
  }, [detail.data, entryA, entryB]);

  const colorA = entryA ? teamColor(entryA.constructorId) : '#e10600';
  const colorB = entryB ? teamColor(entryB.constructorId) : '#3671C6';

  const lapDelta =
    Number.isFinite(stats.fastestA) && Number.isFinite(stats.fastestB)
      ? stats.fastestA - stats.fastestB
      : null;

  if (standings?.error) return null;

  return (
    <section id="compare" ref={sectionRef} className="mt-16 scroll-mt-24 sm:mt-20">
      <SectionHeading
        eyebrow="Head-to-head"
        title="Driver comparison"
        description="Pick any two drivers to compare points, podiums, average qualifying position and fastest race laps."
        action={
          detail.error ? (
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
              className="chip border-f1red/30 text-f1red hover:bg-f1red/10"
            >
              Sync failed · retry
            </button>
          ) : detail.loading ? (
            <span className="chip text-white/70">
              <Spinner className="h-3 w-3" />
              Syncing {detail.done}/{detail.total || '—'}
            </span>
          ) : detail.data ? (
            <span className="chip border-emerald-400/25 text-emerald-300/90">
              {detail.data.latestRace.circuit_short_name} telemetry synced
            </span>
          ) : null
        }
      />

      {detail.error ? (
        <ErrorState
          error={detail.error}
          onRetry={() => setAttempt((value) => value + 1)}
          className="mb-3"
        />
      ) : null}

      <div className="card p-4 sm:p-6">
        <div className="grid gap-3 lg:grid-cols-[1fr_auto_1fr] lg:items-center">
          <DriverPicker
            label="Driver A"
            value={driverAId}
            onChange={setDriverAId}
            drivers={drivers}
            entry={entryA}
            color={colorA}
            disabled={driversLoading}
          />
          <div className="mx-auto grid h-10 w-10 place-items-center rounded-full border border-line bg-panel-2">
            <Swords className="h-4 w-4 text-f1red" />
          </div>
          <DriverPicker
            label="Driver B"
            value={driverBId}
            onChange={setDriverBId}
            drivers={drivers}
            entry={entryB}
            color={colorB}
            disabled={driversLoading}
          />
        </div>

        <div className="mt-6">
          {detail.loading && !detail.data ? (
            <div className="space-y-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index}>
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="mt-2 h-1.5 w-full" />
                </div>
              ))}
            </div>
          ) : (
            <div>
              <CompareRow
                label="Points"
                a={entryA?.points}
                b={entryB?.points}
                colorA={colorA}
                colorB={colorB}
                format={(value) => formatPoints(value)}
              />
              <CompareRow
                label="Wins"
                a={entryA?.wins}
                b={entryB?.wins}
                colorA={colorA}
                colorB={colorB}
              />
              <CompareRow
                label="Podiums"
                a={stats.podiumsA}
                b={stats.podiumsB}
                colorA={colorA}
                colorB={colorB}
                noteA={stats.podiumsA !== null ? `of ${stats.racesA} races` : undefined}
                noteB={stats.podiumsB !== null ? `of ${stats.racesB} races` : undefined}
              />
              <CompareRow
                label="Avg qualifying"
                a={stats.qualiA}
                b={stats.qualiB}
                colorA={colorA}
                colorB={colorB}
                lowerIsBetter
                format={(value) => `P${formatStat(value, 1)}`}
              />
              <CompareRow
                label="Fastest lap"
                a={stats.fastestA}
                b={stats.fastestB}
                colorA={colorA}
                colorB={colorB}
                lowerIsBetter
                format={(value) => formatLapTime(value)}
                noteA={
                  stats.fastestLapA
                    ? `Lap ${stats.fastestLapA}${lapDelta !== null ? ` · ${lapDelta > 0 ? '+' : ''}${lapDelta.toFixed(3)}s` : ''}`
                    : undefined
                }
                noteB={
                  stats.fastestLapB
                    ? `Lap ${stats.fastestLapB}${lapDelta !== null ? ` · ${lapDelta < 0 ? '+' : ''}${(-lapDelta).toFixed(3)}s` : ''}`
                    : undefined
                }
              />
            </div>
          )}
        </div>

        <p className="mt-4 border-t border-white/[0.06] pt-3 text-[11px] leading-relaxed text-muted">
          Points and wins from Jolpica-F1 season standings. Podiums, qualifying and fastest laps
          computed from OpenF1 session data
          {detail.data?.latestRace ? ` — fastest laps from the ${detail.data.latestRace.location} race` : ''}.{detail.data?.failed ? ` ${detail.data.failed} session(s) could not be loaded.` : ''}
        </p>
      </div>
    </section>
  );
}

function DriverPicker({ label, value, onChange, drivers, entry, color, disabled }) {
  return (
    <div className="rounded-xl border border-line bg-panel-2/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="label">{label}</span>
        {entry ? (
          <span className="tnum font-mono text-[11px] text-muted">P{entry.position}</span>
        ) : null}
      </div>

      <Select
        className="mt-2"
        value={value}
        onChange={onChange}
        disabled={disabled || drivers.length === 0}
        options={drivers.map((driver) => ({
          value: driver.driverId,
          label: `${driver.code || driver.lastName} — ${driver.lastName}`,
        }))}
      />

      {entry ? (
        <div className="mt-3 flex items-center gap-3">
          <span className="h-8 w-1 rounded-full" style={{ background: color }} />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold uppercase tracking-wide">
              {entry.firstName} {entry.lastName}
            </div>
            <div className="truncate text-[11px] text-muted">
              {entry.constructorName} · {formatPoints(entry.points)} pts
            </div>
          </div>
        </div>
      ) : (
        <Skeleton className="mt-3 h-8" />
      )}
    </div>
  );
}
