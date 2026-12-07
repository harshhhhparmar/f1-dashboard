export function formatLapTime(seconds, digits = 3) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const padded = rest.toFixed(digits).padStart(digits + 3, '0');
  return minutes > 0 ? `${minutes}:${padded}` : rest.toFixed(digits);
}

/** Race distances run past an hour; qualifying laps stay in m:ss.mmm. */
export function formatRaceTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  if (seconds < 3600) return formatLapTime(seconds);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds - hours * 3600 - minutes * 60;
  return `${hours}:${String(minutes).padStart(2, '0')}:${rest.toFixed(3).padStart(6, '0')}`;
}

export function formatDelta(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const sign = seconds > 0 ? '+' : '';
  return `${sign}${seconds.toFixed(3)}`;
}

export function formatCountdown(ms) {
  const safe = Math.max(0, ms);
  const totalSeconds = Math.floor(safe / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    done: safe <= 0,
  };
}

export function formatDateTime(ms, options = {}) {
  if (!Number.isFinite(ms)) return 'TBC';
  return new Date(ms).toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...options,
  });
}

export function formatTime(ms) {
  if (!Number.isFinite(ms)) return 'TBC';
  return new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function formatShortDate(iso) {
  if (!iso) return 'TBC';
  const date = new Date(`${iso}T12:00:00Z`);
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function formatPoints(points) {
  return Number.isFinite(points) ? points.toLocaleString() : '—';
}

export function formatStat(value, digits = 0) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toFixed(digits);
}

export function ordinal(n) {
  const value = Number(n);
  if (!Number.isFinite(value)) return '—';
  const mod100 = value % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${value}th`;
  return `${value}${['th', 'st', 'nd', 'rd'][value % 10] ?? 'th'}`;
}
