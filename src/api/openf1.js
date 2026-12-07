import { cachedJson, paceRequest } from './client';

const BASE = 'https://api.openf1.org/v1';

async function request(url, { emptyFallback = null, priority = 0 } = {}) {
  try {
    return await cachedJson(url, { pace: paceRequest, priority });
  } catch (error) {
    if (error?.status === 404 && emptyFallback !== null) return emptyFallback;
    throw error;
  }
}

async function get(path, params = {}, options) {
  const query = new URLSearchParams(params).toString();
  return request(`${BASE}/${path}${query ? `?${query}` : ''}`, options);
}

const toIsoSeconds = (ms) => new Date(ms).toISOString().slice(0, 19);

/**
 * OpenF1 answers `date>=` only when the brackets stay readable, and
 * URLSearchParams encodes them as a different operator (404), so windowed
 * queries are assembled by hand.
 */
function windowQuery(sessionKey, fromIso) {
  return fromIso
    ? `session_key=${sessionKey}&date%3E%3D${fromIso}`
    : `session_key=${sessionKey}`;
}

export async function getRaceSessions(year) {
  const sessions = await get('sessions', { year, session_name: 'Race' }, { emptyFallback: [] });
  return sessions
    .filter((session) => !session.is_cancelled)
    .sort((a, b) => new Date(a.date_start) - new Date(b.date_start));
}

/** Every session of the season (practice, sprint, qualifying, race). */
export async function getSeasonSessions(year) {
  const sessions = await get('sessions', { year }, { emptyFallback: [] });
  return sessions
    .filter((session) => !session.is_cancelled)
    .sort((a, b) => new Date(a.date_start) - new Date(b.date_start));
}

export async function getQualifyingSessions(year) {
  const sessions = await get('sessions', { year, session_name: 'Qualifying' }, { emptyFallback: [] });
  return sessions
    .filter((session) => !session.is_cancelled)
    .sort((a, b) => new Date(a.date_start) - new Date(b.date_start));
}

export function getSessionDrivers(sessionKey) {
  return get('drivers', { session_key: sessionKey }, { emptyFallback: [] });
}

export function getSessionLaps(sessionKey, fromMs) {
  const from = Number.isFinite(fromMs) ? toIsoSeconds(fromMs) : null;
  // Laps carry "date_start", not "date": filtering on date answers 404.
  const query = from
    ? `session_key=${sessionKey}&date_start%3E%3D${from}`
    : `session_key=${sessionKey}`;
  return request(`${BASE}/laps?${query}`, { emptyFallback: [] });
}

export function getSessionResults(sessionKey, options = {}) {
  return get('session_result', { session_key: sessionKey }, { emptyFallback: [], ...options });
}

/** Running order after every position change. */
export function getSessionPositions(sessionKey, fromMs) {
  const from = Number.isFinite(fromMs) ? toIsoSeconds(fromMs) : null;
  return request(`${BASE}/position?${windowQuery(sessionKey, from)}`, { emptyFallback: [] });
}

/** Gaps to the leader and to the car ahead. */
export function getSessionIntervals(sessionKey, fromMs) {
  const from = Number.isFinite(fromMs) ? toIsoSeconds(fromMs) : null;
  return request(`${BASE}/intervals?${windowQuery(sessionKey, from)}`, { emptyFallback: [] });
}

export function getSessionPitStops(sessionKey) {
  return get('pit', { session_key: sessionKey }, { emptyFallback: [] });
}

export function getSessionRaceControl(sessionKey) {
  return get('race_control', { session_key: sessionKey }, { emptyFallback: [] });
}

export function getSessionWeather(sessionKey) {
  return get('weather', { session_key: sessionKey }, { emptyFallback: [] });
}

/**
 * 3.7 Hz telemetry for a single driver inside a time window. The window is
 * required: a full race is tens of thousands of samples.
 */
export async function getCarData(sessionKey, driverNumber, fromMs, toMs) {
  // Built by hand: URLSearchParams would encode "date>=" as "date%3E%3D=",
  // which the API reads as a different operator and answers with a 404.
  const query = [
    `session_key=${sessionKey}`,
    `driver_number=${driverNumber}`,
    `date%3E%3D${toIsoSeconds(fromMs)}`,
    `date%3C%3D${toIsoSeconds(toMs)}`,
  ].join('&');

  return request(`${BASE}/car_data?${query}`, { emptyFallback: [] });
}
