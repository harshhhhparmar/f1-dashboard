import { useState } from 'react';
import { Activity, Menu, X } from 'lucide-react';
import { SEASONS } from '../api/jolpica';

const LINKS = [
  { href: '#race-centre', label: 'Race centre' },
  { href: '#calendar', label: 'Calendar' },
  { href: '#standings', label: 'Standings' },
  { href: '#compare', label: 'Head-to-head' },
  { href: '#telemetry', label: 'Telemetry' },
];

export default function Navbar({ season, onSeasonChange }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b-4 border-dashed border-hi/60 bg-ink/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1400px] items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <a href="#top" className="group flex items-center gap-3" onClick={() => setOpen(false)}>
          <span className="grid h-10 w-10 place-items-center border-2 border-black bg-hi text-base font-black italic text-black shadow-[4px_4px_0_0_#000]" style={{ transform: 'rotate(-6deg)' }}>
            F1
          </span>
          <span className="leading-none">
            <span className="hand-heading block text-xl text-white">PIT WALL</span>
            <span className="mt-1 block text-[10px] font-bold uppercase tracking-[0.2em] text-muted">
              telemetry &amp; schedule ★
            </span>
          </span>
        </a>

        <nav className="ml-6 hidden items-center gap-0.5 lg:flex">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-md px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted transition hover:bg-white/5 hover:text-white"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden items-center gap-1.5 rounded-full border border-line bg-panel px-2.5 py-1 sm:flex">
            <Activity className="h-3 w-3 text-emerald-400" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
              Live API
            </span>
          </div>

          <div className="flex items-center rounded-full border border-line bg-panel p-1">
            {SEASONS.map((year) => (
              <button
                key={year}
                type="button"
                onClick={() => onSeasonChange(year)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold tabular-nums transition ${
                  season === year
                    ? 'bg-white text-ink shadow-sm'
                    : 'text-muted hover:text-white'
                }`}
                aria-pressed={season === year}
              >
                {year}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-panel text-white lg:hidden"
            aria-label="Toggle navigation"
            aria-expanded={open}
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open ? (
        <nav className="border-t border-white/[0.06] bg-panel/95 px-4 py-2 lg:hidden">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="block rounded-md px-2 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-muted transition hover:bg-white/5 hover:text-white"
            >
              {link.label}
            </a>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
