import { cachedJson } from './client';

const BASE = 'https://api.jolpi.ca/ergast/f1';

const currentYear = new Date().getFullYear();

export const SEASONS = [currentYear, currentYear - 1, currentYear - 2];
export const DEFAULT_SEASON = SEASONS[0];

const iso = (part) => (part?.date ? `${part.date}T${part.time ?? '00:00:00Z'}` : null);

function normalizeRace(race) {
  const sessions = [
    ['Practice 1', race.FirstPractice],
    ['Practice 2', race.SecondPractice],
    ['Practice 3', race.ThirdPractice],
    ['Sprint qualifying', race.SprintQualifying],
    ['Sprint', race.Sprint],
    ['Qualifying', race.Qualifying],
  ]
    .filter(([, session]) => session?.date)
    .map(([name, session]) => ({ name, at: iso(session) }));

  const start = iso(race);

  return {
    season: Number(race.season),
    round: Number(race.round),
    name: race.raceName,
    circuitId: race.Circuit?.circuitId ?? '',
    circuit: race.Circuit?.circuitName ?? '',
    locality: race.Circuit?.Location?.locality ?? '',
    country: race.Circuit?.Location?.country ?? '',
    date: race.date,
    time: race.time ?? null,
    lightsOut: start ? new Date(start).getTime() : null,
    sessions,
  };
}

export async function getSchedule(season) {
  const data = await cachedJson(`${BASE}/${season}.json?limit=40`);
  const races = data?.MRData?.RaceTable?.Races ?? [];
  return races.map(normalizeRace).sort((a, b) => a.round - b.round);
}

export async function getDriverStandings(season) {
  const data = await cachedJson(`${BASE}/${season}/driverStandings.json?limit=100`);
  const list = data?.MRData?.StandingsTable?.StandingsLists?.[0]?.DriverStandings ?? [];

  return list
    .map((entry) => ({
      position: Number(entry.position),
      points: Number(entry.points),
      wins: Number(entry.wins),
      driverId: entry.Driver?.driverId ?? '',
      code: entry.Driver?.code ?? '',
      number: entry.Driver?.permanentNumber ?? '',
      firstName: entry.Driver?.givenName ?? '',
      lastName: entry.Driver?.familyName ?? '',
      nationality: entry.Driver?.nationality ?? '',
      constructorId: entry.Constructors?.[0]?.constructorId ?? '',
      constructorName: entry.Constructors?.[0]?.name ?? '',
    }))
    .sort((a, b) => a.position - b.position);
}

export async function getConstructorStandings(season) {
  const data = await cachedJson(`${BASE}/${season}/constructorStandings.json?limit=100`);
  const list = data?.MRData?.StandingsTable?.StandingsLists?.[0]?.ConstructorStandings ?? [];

  return list
    .map((entry) => ({
      position: Number(entry.position),
      points: Number(entry.points),
      wins: Number(entry.wins),
      constructorId: entry.Constructor?.constructorId ?? '',
      name: entry.Constructor?.name ?? '',
      nationality: entry.Constructor?.nationality ?? '',
    }))
    .sort((a, b) => a.position - b.position);
}

export async function getSeasonStandings(season) {
  const [drivers, constructors] = await Promise.all([
    getDriverStandings(season),
    getConstructorStandings(season),
  ]);
  return { drivers, constructors };
}
