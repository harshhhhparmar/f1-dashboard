function latestBy(rows, key) {
  const map = new Map();
  for (const row of rows) {
    if (row?.[key] === undefined || row?.[key] === null) continue;
    const previous = map.get(row[key]);
    if (!previous || String(row.date ?? '') >= String(previous.date ?? '')) map.set(row[key], row);
  }
  return map;
}

/** Number or numeric string; null when OpenF1 sends a label like "LAP 12". */
function toNumber(value) {
  const number = typeof value === 'string' ? Number(value) : value;
  return Number.isFinite(number) ? number : null;
}

/**
 * OpenF1 streams deltas, not a table: reduce the newest row per driver into a
 * single ordered classification. Pure so it can be checked without a browser.
 */
export function buildLiveOrder({ positions = [], intervals = [], laps = [], drivers = [] }) {
  const driverMap = new Map(drivers.map((driver) => [driver.driver_number, driver]));
  const positionMap = latestBy(positions, 'driver_number');
  const intervalMap = latestBy(intervals, 'driver_number');

  const lapMap = new Map();
  for (const lap of laps) {
    const driverNumber = lap.driver_number;
    if (driverNumber === undefined) continue;
    const lapNumber = toNumber(lap.lap_number) ?? 0;
    const previous = lapMap.get(driverNumber);
    const duration = toNumber(lap.lap_duration);
    if (!previous) {
      lapMap.set(driverNumber, { laps: lapNumber, last: duration });
      continue;
    }
    if (lapNumber > previous.laps) previous.laps = lapNumber;
    if (lapNumber >= previous.laps && Number.isFinite(duration)) previous.last = duration;
    else if (!Number.isFinite(previous.last) && Number.isFinite(duration)) previous.last = duration;
  }

  const rows = [];
  let currentLap = 0;

  for (const [driverNumber, position] of positionMap) {
    const interval = intervalMap.get(driverNumber);
    const lap = lapMap.get(driverNumber);
    if (lap && lap.laps > currentLap) currentLap = lap.laps;

    rows.push({
      driverNumber,
      position: toNumber(position.position) ?? 999,
      gapToLeader: toNumber(interval?.gap_to_leader),
      interval: toNumber(interval?.interval),
      laps: lap?.laps ?? 0,
      lastLap: lap?.last ?? null,
      driver: driverMap.get(driverNumber) ?? null,
    });
  }

  for (const lap of lapMap.values()) {
    if (lap.laps > currentLap) currentLap = lap.laps;
  }

  rows.sort((a, b) => a.position - b.position);

  const stamps = [positions, intervals].flat().map((row) => row.date).filter(Boolean).sort();
  return { rows, lap: currentLap || null, updatedAt: stamps.at(-1) ?? null };
}
