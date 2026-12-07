const SESSION_LABELS = {
  'Practice 1': 'FP1',
  'Practice 2': 'FP2',
  'Practice 3': 'FP3',
  'Sprint Qualifying': 'Sprint Q',
  Sprint: 'Sprint',
  Qualifying: 'Quali',
  Race: 'Race',
};

const LIVE_AFTER_END_MS = 10 * 60 * 1000;
const MATCH_WINDOW_MS = 5 * 24 * 60 * 60 * 1000;

export function sessionLabel(name) {
  return SESSION_LABELS[name] ?? name;
}

/** live while the session runs (plus a short cool-down), otherwise done or upcoming. */
export function sessionState(session, now = Date.now()) {
  const start = new Date(session.date_start).getTime();
  const end = new Date(session.date_end).getTime();
  if (!Number.isFinite(start)) return 'upcoming';
  if (now >= start && now <= end + LIVE_AFTER_END_MS) return 'live';
  if (now < start) return 'upcoming';
  return 'done';
}

/**
 * OpenF1 has no round number, so each Jolpica round is paired with the closest
 * race session in time (never reusing one). That survives schedule shuffles and
 * unusual venues such as the 2026 Kuala Lumpur round.
 */
export function buildWeekends(races = [], sessions = [], now = Date.now()) {
  const all = sessions.filter((session) => !session.is_cancelled);
  const raceSessions = all
    .filter((session) => session.session_name === 'Race')
    .sort((a, b) => new Date(a.date_start) - new Date(b.date_start));

  const used = new Set();

  return races.map((race) => {
    const target = Number.isFinite(race.lightsOut)
      ? race.lightsOut
      : new Date(`${race.date}T12:00:00Z`).getTime();

    let match = null;
    let best = Infinity;
    for (const candidate of raceSessions) {
      if (used.has(candidate.session_key)) continue;
      const diff = Math.abs(new Date(candidate.date_start) - target);
      if (diff < best && diff < MATCH_WINDOW_MS) {
        best = diff;
        match = candidate;
      }
    }
    if (match) used.add(match.session_key);

    const meetingSessions = match
      ? all
          .filter((session) => session.meeting_key === match.meeting_key)
          .map((session) => {
            const start = new Date(session.date_start).getTime();
            const end = new Date(session.date_end).getTime();
            return {
              ...session,
              label: sessionLabel(session.session_name),
              start,
              end,
              state: sessionState(session, now),
            };
          })
          .sort((a, b) => a.start - b.start)
      : [];

    const liveSession = meetingSessions.find((session) => session.state === 'live') ?? null;
    const raceSession = meetingSessions.find((session) => session.session_key === match?.session_key) ?? null;

    return {
      ...race,
      raceSession,
      sessions: meetingSessions,
      liveSession,
      raceState: raceSession?.state ?? (race.lightsOut && race.lightsOut <= now ? 'done' : 'upcoming'),
    };
  });
}

export function nextSessionOf(weekend, now = Date.now()) {
  return weekend.sessions.find((session) => session.start > now) ?? null;
}
