import { useMemo } from 'react';
import { Flag, MapPin } from 'lucide-react';
import { useNow } from '../hooks/useNow';
import { formatShortDate, formatTime } from '../utils/format';
import { ErrorState, SectionHeading, Skeleton } from './ui';

export default function RaceCalendar({ season, races, loading, error, onRetry, onSelect }) {
  const now = useNow(60_000);

  const { nextRound, completed } = useMemo(() => {
    const scheduled = races.filter((race) => Number.isFinite(race.lightsOut));
    const upcoming = scheduled.filter((race) => race.lightsOut > now);
    const done = scheduled.filter((race) => race.lightsOut <= now);
    return { nextRound: upcoming[0]?.round ?? null, completed: done.length };
  }, [races, now]);

  return (
    <section id="calendar" className="mt-16 scroll-mt-24 sm:mt-20">
      <SectionHeading
        eyebrow="Season calendar"
        title={`${season} race weekends`}
        description="Every round of the championship with circuit, country and race start time. The next round is highlighted."
        action={
          <span className="chip">
            <Flag className="h-3 w-3 text-f1red" />
            {completed}/{races.length || '—'} completed
          </span>
        }
      />

      {error ? <ErrorState error={error} onRetry={onRetry} /> : null}

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-36" />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {races.map((race) => {
            const isNext = race.round === nextRound;
            const isDone = Number.isFinite(race.lightsOut) && race.lightsOut <= now;

            return (
              <button
                key={race.round}
                type="button"
                onClick={() => onSelect?.(race.round)}
                aria-label={`Open race centre for round ${race.round}, ${race.name}`}
                className={`group relative overflow-hidden rounded-xl border p-4 text-left transition ${
                  isNext
                    ? 'border-f1red/60 bg-f1red/[0.07] shadow-[0_0_36px_-16px_rgba(225,6,0,0.85)]'
                    : 'border-line bg-panel hover:border-white/20 hover:bg-panel-2'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="tnum font-mono text-xs text-muted">
                    R{String(race.round).padStart(2, '0')}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.16em] ${
                      isNext
                        ? 'bg-f1red text-white'
                        : isDone
                          ? 'bg-white/[0.06] text-muted'
                          : 'bg-white/10 text-white/70'
                    }`}
                  >
                    {isNext ? 'Next' : isDone ? 'Done' : 'Upcoming'}
                  </span>
                </div>

                <h3 className="mt-3 text-sm font-bold uppercase leading-tight tracking-wide">
                  {race.name.replace(' Grand Prix', '')}
                </h3>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span className="truncate">
                    {race.locality}, {race.country}
                  </span>
                </p>
                <p className="mt-0.5 truncate text-[11px] text-muted/80">{race.circuit}</p>

                <div className="mt-3 flex items-center justify-between border-t border-white/[0.07] pt-2.5 text-[11px]">
                  <span className="tnum font-mono text-white/75">
                    {formatShortDate(race.date)}
                    {race.time ? ` · ${formatTime(race.lightsOut)}` : ''}
                  </span>
                  <span className="text-muted transition group-hover:text-white/80">
                    Race centre →
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

