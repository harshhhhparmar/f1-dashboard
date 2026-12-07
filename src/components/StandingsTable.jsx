import { useState } from 'react';
import { Trophy } from 'lucide-react';
import { formatPoints } from '../utils/format';
import { teamColor, teamName } from '../utils/teamColors';
import { ErrorState, SectionHeading, Skeleton } from './ui';

function Toggle({ value, onChange }) {
  return (
    <div className="relative flex items-center rounded-full border border-line bg-panel p-1">
      <span
        className="absolute inset-y-1 w-[calc(50%-0.25rem)] rounded-full bg-white transition-transform duration-300 ease-out"
        style={{ transform: value === 'drivers' ? 'translateX(0)' : 'translateX(100%)' }}
      />
      {[
        { key: 'drivers', label: 'Drivers' },
        { key: 'constructors', label: 'Constructors' },
      ].map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => onChange(tab.key)}
          className={`relative z-10 min-w-[104px] rounded-full px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] transition ${
            value === tab.key ? 'text-ink' : 'text-muted hover:text-white'
          }`}
          aria-pressed={value === tab.key}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

function DriverCard({ entry, max, isLeader }) {
  const color = teamColor(entry.constructorId);

  return (
    <article
      className={`relative overflow-hidden rounded-xl border bg-panel p-4 transition hover:bg-panel-2 ${
        isLeader ? 'border-white/20' : 'border-line'
      }`}
    >
      <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: color }} />
      <div className="flex items-start gap-3 pl-2">
        <span className="tnum w-7 shrink-0 font-mono text-2xl font-bold leading-none text-white/15">
          {entry.position}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-1.5">
            <h3 className="truncate text-sm font-bold uppercase tracking-wide">
              {entry.lastName}
            </h3>
            <span className="truncate text-[11px] text-muted">{entry.firstName}</span>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
            <span className="font-mono">#{entry.number || '—'}</span>
            <span className="text-white/20">/</span>
            <span className="truncate">{entry.constructorName || teamName(entry.constructorId)}</span>
          </div>
        </div>
        <div className="text-right">
          <div className="tnum font-mono text-xl font-bold leading-none">{formatPoints(entry.points)}</div>
          <div className="mt-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-muted">pts</div>
        </div>
      </div>

      <div className="mt-3.5 flex items-center justify-between gap-3 pl-2">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
          {entry.wins > 0 ? <Trophy className="h-3 w-3" style={{ color }} /> : null}
          {entry.wins} {entry.wins === 1 ? 'win' : 'wins'}
        </span>
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${max ? Math.max(2, (entry.points / max) * 100) : 0}%`, background: color }}
          />
        </div>
      </div>
    </article>
  );
}

function ConstructorCard({ entry, max, isLeader }) {
  const color = teamColor(entry.constructorId);

  return (
    <article
      className={`relative overflow-hidden rounded-xl border bg-panel p-4 transition hover:bg-panel-2 ${
        isLeader ? 'border-white/20' : 'border-line'
      }`}
    >
      <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: color }} />
      <div className="flex items-start gap-3 pl-2">
        <span className="tnum w-7 shrink-0 font-mono text-2xl font-bold leading-none text-white/15">
          {entry.position}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-bold uppercase tracking-wide">
            {teamName(entry.constructorId, entry.name)}
          </h3>
          <div className="mt-1 text-[11px] text-muted">{entry.nationality}</div>
        </div>
        <div className="text-right">
          <div className="tnum font-mono text-xl font-bold leading-none">{formatPoints(entry.points)}</div>
          <div className="mt-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-muted">pts</div>
        </div>
      </div>

      <div className="mt-3.5 flex items-center justify-between gap-3 pl-2">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
          {entry.wins > 0 ? <Trophy className="h-3 w-3" style={{ color }} /> : null}
          {entry.wins} {entry.wins === 1 ? 'win' : 'wins'}
        </span>
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${max ? Math.max(2, (entry.points / max) * 100) : 0}%`, background: color }}
          />
        </div>
      </div>
    </article>
  );
}

export default function StandingsTable({ season, standings, loading, error, onRetry }) {
  const [view, setView] = useState('drivers');

  const drivers = standings?.drivers ?? [];
  const constructors = standings?.constructors ?? [];
  const list = view === 'drivers' ? drivers : constructors;
  const max = list[0]?.points ?? 0;

  return (
    <section id="standings" className="mt-16 scroll-mt-24 sm:mt-20">
      <SectionHeading
        eyebrow="Championship"
        title="Standings"
        description="Points, wins and team colours straight from the championship tables."
        action={<Toggle value={view} onChange={setView} />}
      />

      {error ? <ErrorState error={error} onRetry={onRetry} /> : null}

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-[104px]" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <p className="rounded-xl border border-line bg-panel p-6 text-sm text-muted">
          No {view} standings are available for {season} yet.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {view === 'drivers'
            ? drivers.map((entry) => (
                <DriverCard
                  key={entry.driverId}
                  entry={entry}
                  max={max}
                  isLeader={entry.position === 1}
                />
              ))
            : constructors.map((entry) => (
                <ConstructorCard
                  key={entry.constructorId}
                  entry={entry}
                  max={max}
                  isLeader={entry.position === 1}
                />
              ))}
        </div>
      )}

      {!loading && list.length ? (
        <p className="mt-3 text-[11px] text-muted">
          {view === 'drivers'
            ? `${drivers.length} drivers classified · ${season} FIA Formula One World Championship`
            : `${constructors.length} constructors classified · ${season} season`}
        </p>
      ) : null}
    </section>
  );
}
