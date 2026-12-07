import { AlertTriangle, ChevronDown, RotateCw } from 'lucide-react';

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-lg bg-white/[0.06] ${className}`} />;
}

export function SectionHeading({ eyebrow, title, description, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="flex items-center gap-2">
          <span className="h-3 w-1 rounded-full bg-f1red" />
          <p className="label text-f1red/90">{eyebrow}</p>
        </div>
        <h2 className="mt-2 text-2xl font-bold uppercase tracking-tight sm:text-3xl">{title}</h2>
        {description ? <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p> : null}
      </div>
      {action ? <div className="flex items-center gap-2">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ error, onRetry, className = '' }) {
  return (
    <div
      className={`flex flex-col items-start gap-3 rounded-xl border border-f1red/30 bg-f1red/[0.06] p-4 text-sm sm:flex-row sm:items-center ${className}`}
    >
      <AlertTriangle className="h-4 w-4 shrink-0 text-f1red" />
      <p className="flex-1 text-white/80">{error?.message ?? 'Something went wrong loading this data.'}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-white/10"
        >
          <RotateCw className="h-3 w-3" />
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function Select({ label, value, onChange, options, disabled, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {label ? <span className="label mb-1.5 block">{label}</span> : null}
      <span className="relative block">
        <select
          className="select disabled:cursor-not-allowed disabled:opacity-50"
          value={value ?? ''}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value} className="bg-panel text-white">
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      </span>
    </label>
  );
}

export function Spinner({ className = '' }) {
  return (
    <RotateCw className={`animate-spin ${className}`} style={{ animationDuration: '1.4s' }} />
  );
}
