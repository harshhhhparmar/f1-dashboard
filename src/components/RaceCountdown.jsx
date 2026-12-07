import { useMemo } from 'react';
import { CalendarDays, Flag, MapPin, Timer, Trophy } from 'lucide-react';
import { useNow } from '../hooks/useNow';
import { formatCountdown, formatDateTime, formatPoints, formatTime } from '../utils/format';
import { teamColor } from '../utils/teamColors';
import { ErrorState, Skeleton } from './ui';

function CountdownCell({ value, label, accent = false }) {
  return (
    <div
      className={`rounded-xl border px-2 py-3 text-center sm:px-3 sm:py-4 ${
        accent ? 'border-f1red/40 bg-f1red/[0.08]' : 'border-white/10 bg-white/[0.03]'
      }`}
    >
      <div
        className={`tnum font-mono text-2xl font-bold leading-none sm:text-4xl ${
          accent ? 'text-white' : 'text-white/90'
        }`}
      >
        {String(value).padStart(2, '0')}
      </div>
      <div className="mt-2 text-[9px] font-semibold uppercase tracking-[0.22em] text-muted">
        {label}
      </div>
    </div>
  );
}

export default function RaceCountdown({ season, races, drivers, loading, error, onRetry }) {
  const now = useNow(1000);

  const { next, last, completed } = useMemo(() => {
    const scheduled = races.filter((race) => Number.isFinite(race.lightsOut));
    const done = scheduled.filter((race) => race.lightsOut <= now);
    const upcoming = scheduled
      .filter((race) => race.lightsOut > now)
      .sort((a, b) => a.lightsOut - b.lightsOut);
    return { next: upcoming[0] ?? null, last: done[done.length - 1] ?? null, completed: done.length };
  }, [races, now]);

  const champion = drivers?.[0] ?? null;
  const progress = races.length ? Math.round((completed / races.length) * 100) : 0;

  if (loading) {
    return (
      <section className="card overflow-hidden p-6 sm:p-8 lg:p-10">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="mt-4 h-10 w-3/4" />
        <Skeleton className="mt-3 h-4 w-1/2" />
        <div className="mt-8 grid grid-cols-4 gap-2 sm:gap-3">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="card p-6">
        <ErrorState error={error} onRetry={onRetry} />
      </section>
    );
  }

  if (!races.length) {
    return (
      <section className="card p-6 sm:p-8 lg:p-10">
        <span className="chip">{season} season</span>
        <h1 className="mt-4 text-3xl font-black uppercase italic tracking-tight sm:text-4xl">
          Calendar not published yet
        </h1>
        <p className="mt-2 max-w-xl text-sm text-muted">
          No rounds are on the {season} schedule yet. The countdown starts as soon as the calendar
          is released — earlier seasons stay available from the selector above.
        </p>
      </section>
    );
  }

  return (
    <section className="relative overflow-hidden rounded-3xl border border-line bg-panel">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.055) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.055) 1px, transparent 1px)',
          backgroundSize: '58px 58px',
          maskImage: 'radial-gradient(75% 70% at 85% 15%, black, transparent)',
          WebkitMaskImage: 'radial-gradient(75% 70% at 85% 15%, black, transparent)',
        }}
      />
      <div
        className="pointer-events-none absolute -right-24 -top-32 h-96 w-96 rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(225,6,0,0.32), transparent 65%)' }}
      />

      <div className="relative grid gap-8 p-5 sm:p-8 lg:grid-cols-[1.15fr_0.85fr] lg:p-10">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip border-f1red/40 bg-f1red/10 text-f1red">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-f1red" />
              {next ? 'Next Grand Prix' : 'Season complete'}
            </span>
            <span className="chip">{season} season</span>
            {next ? <span className="chip">Round {next.round} / {races.length}</span> : null}
          </div>

          {next ? (
            <>
              <h1 className="mt-5 text-4xl font-black uppercase italic leading-[0.95] tracking-tight sm:text-5xl lg:text-6xl">
                {next.name.replace(' Grand Prix', '')}
                <span className="block text-white/35">Grand Prix</span>
              </h1>

              <div className="mt-5 space-y-2 text-sm text-white/70">
                <p className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0 text-f1red" />
                  <span>
                    {next.circuit} · {next.locality}, {next.country}
                  </span>
                </p>
                <p className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 shrink-0 text-f1red" />
                  <span>
                    {formatDateTime(next.lightsOut)} · {formatTime(next.lightsOut)}
                    <span className="ml-1 text-xs text-muted">(your local time)</span>
                  </span>
                </p>
              </div>

              {next.sessions.length ? (
                <div className="mt-6 flex flex-wrap gap-2">
                  {next.sessions.map((session) => (
                    <div
                      key={session.name}
                      className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2"
                    >
                      <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-muted">
                        {session.name}
                      </div>
                      <div className="tnum mt-0.5 font-mono text-xs text-white/85">
                        {formatDateTime(new Date(session.at).getTime(), {
                          weekday: undefined,
                          year: undefined,
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          ) : (
            <>
              <h1 className="mt-5 text-4xl font-black uppercase italic leading-[0.95] tracking-tight sm:text-5xl">
                That&apos;s a wrap
                <span className="block text-white/35">{season} season</span>
              </h1>

              {champion ? (
                <div className="mt-6 flex items-center gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <span
                    className="grid h-12 w-12 shrink-0 place-items-center rounded-lg"
                    style={{ background: teamColor(champion.constructorId) }}
                  >
                    <Trophy className="h-5 w-5 text-black/80" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
                      World champion
                    </div>
                    <div className="truncate text-lg font-bold">
                      {champion.firstName} {champion.lastName}
                    </div>
                    <div className="text-xs text-muted">
                      {formatPoints(champion.points)} pts · {champion.wins} wins ·{' '}
                      {champion.constructorName}
                    </div>
                  </div>
                </div>
              ) : null}

              {last ? (
                <p className="mt-4 flex items-center gap-2 text-sm text-white/70">
                  <Flag className="h-4 w-4 text-f1red" />
                  Final round {last.round} · {last.name} · {formatDateTime(last.lightsOut)}
                </p>
              ) : null}
              <p className="mt-3 max-w-md text-xs text-muted">
                The next season calendar has not been published yet. Standings, comparisons and
                telemetry below stay fully available for completed races.
              </p>
            </>
          )}

          <div className="mt-7 max-w-md">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
              <span>Season progress</span>
              <span className="tnum font-mono text-white/70">
                {completed}/{races.length} rounds
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
              <div
                className="h-full rounded-full bg-f1red transition-all duration-700"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        <div className="lg:pl-4">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-f1red" />
            <span className="label">{next ? 'Lights out in' : 'Season status'}</span>
          </div>

          {next ? (
            <Countdown
              target={next.lightsOut}
              now={now}
            />
          ) : (
            <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div className="text-5xl font-black uppercase italic tracking-tight text-white/85">
                Finished
              </div>
              <p className="mt-2 text-sm text-muted">
                All {races.length} rounds of the {season} championship are complete. Switch seasons
                to review earlier races.
              </p>
              {last ? (
                <div className="mt-4 space-y-1 border-t border-white/10 pt-3 text-xs text-muted">
                  <div>
                    Last race: <span className="text-white/80">{last.name}</span>
                  </div>
                  <div className="tnum font-mono">{formatDateTime(last.lightsOut)}</div>
                </div>
              ) : null}
            </div>
          )}

          <div className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-[11px] leading-relaxed text-muted">
            Schedule &amp; standings from <span className="text-white/70">Jolpica-F1</span>. Session
            data and telemetry from <span className="text-white/70">OpenF1</span> (2023 onward).
          </div>
        </div>
      </div>
    </section>
  );
}

function Countdown({ target, now }) {
  const { days, hours, minutes, seconds, done } = formatCountdown(target - now);

  if (done) {
    return (
      <div className="mt-3 rounded-xl border border-f1red/30 bg-f1red/[0.07] p-5 text-sm text-white/80">
        The lights are out — this session has started.
      </div>
    );
  }

  return (
    <div className="mt-3">
      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        <CountdownCell value={days} label="Days" />
        <CountdownCell value={hours} label="Hours" />
        <CountdownCell value={minutes} label="Mins" />
        <CountdownCell value={seconds} label="Secs" accent />
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-f1red" />
          Counting live
        </span>
        <span className="tnum font-mono">{formatTime(target)} local</span>
      </div>
    </div>
  );
}
