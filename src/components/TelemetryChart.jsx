import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Gauge, Radio, Timer } from 'lucide-react';
import { getCarData, getSessionDrivers, getSessionLaps } from '../api/openf1';
import { useApi } from '../hooks/useApi';
import { useNow } from '../hooks/useNow';
import { formatLapTime } from '../utils/format';
import { normalizeHex } from '../utils/teamColors';
import { ErrorState, SectionHeading, Select, Skeleton, Spinner } from './ui';

const METRICS = {
  speed: { label: 'Speed', unit: 'km/h', domain: ['auto', 'auto'], tick: (v) => v },
  rpm: { label: 'RPM', unit: 'rpm', domain: ['auto', 'auto'], tick: (v) => `${Math.round(v / 1000)}k` },
  throttle: { label: 'Throttle', unit: '%', domain: [0, 105], tick: (v) => `${v}%` },
};

function pickFastest(laps, driverNumber) {
  let best = null;
  for (const lap of laps) {
    if (lap.driver_number !== driverNumber) continue;
    if (!Number.isFinite(lap.lap_duration) || lap.lap_duration <= 0) continue;
    if (!lap.date_start) continue;
    if (!best || lap.lap_duration < best.lap_duration) best = lap;
  }
  return best;
}

function cleanLaps(laps, driverNumber) {
  const all = laps.filter(
    (lap) =>
      lap.driver_number === driverNumber &&
      Number.isFinite(lap.lap_duration) &&
      lap.lap_duration > 0 &&
      !lap.is_pit_out_lap,
  );
  if (!all.length) return [];
  const fastest = Math.min(...all.map((lap) => lap.lap_duration));
  return all
    .filter((lap) => lap.lap_number > 1 && lap.lap_duration <= fastest * 1.1)
    .sort((a, b) => a.lap_number - b.lap_number);
}

function resample(rows, startMs, duration, step = 0.2) {
  const buckets = new Map();
  for (const row of rows) {
    const t = (Date.parse(row.date) - startMs) / 1000;
    if (!(t >= 0) || t > duration) continue;
    const key = Math.round(t / step) * step;
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.n += 1;
      bucket.speed += row.speed ?? 0;
      bucket.rpm += row.rpm ?? 0;
      bucket.throttle += row.throttle ?? 0;
    } else {
      buckets.set(key, {
        n: 1,
        speed: row.speed ?? 0,
        rpm: row.rpm ?? 0,
        throttle: row.throttle ?? 0,
      });
    }
  }
  return [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([t, bucket]) => ({
      t,
      speed: bucket.speed / bucket.n,
      rpm: bucket.rpm / bucket.n,
      throttle: bucket.throttle / bucket.n,
    }));
}

function ChartTooltip({ active, payload, label, names, colors, mode, metric }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-lg border border-line bg-panel-2/95 px-3 py-2 text-xs shadow-2xl backdrop-blur">
      <div className="mb-1.5 text-[10px] uppercase tracking-[0.2em] text-muted">
        {mode === 'pace' ? `Lap ${label}` : `${Number(label).toFixed(1)}s`}
      </div>
      {payload.map((item) => (
        <div key={item.dataKey} className="flex items-center gap-2 py-0.5">
          <span className="h-1.5 w-3 rounded-full" style={{ background: item.color }} />
          <span className="text-white/70">{names[item.dataKey]}</span>
          <span className="tnum ml-auto pl-4 font-mono text-white">
            {mode === 'pace'
              ? formatLapTime(item.value)
              : `${Math.round(item.value)} ${METRICS[metric].unit}`}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function TelemetryChart({ season, sessions, sessionsLoading, sessionsError }) {
  const now = useNow(60_000);
  const [sessionKey, setSessionKey] = useState(null);
  const [driverA, setDriverA] = useState(null);
  const [driverB, setDriverB] = useState(null);
  const [mode, setMode] = useState('pace');
  const [metric, setMetric] = useState('speed');

  useEffect(() => {
    if (!sessions?.length) return;
    setSessionKey((current) => {
      if (sessions.some((session) => session.session_key === current)) return current;
      const finished = sessions.filter(
        (session) => new Date(session.date_start).getTime() <= now,
      );
      return (finished[finished.length - 1] ?? sessions[sessions.length - 1]).session_key;
    });
  }, [sessions, now]);

  const driversApi = useApi(
    () => (sessionKey ? getSessionDrivers(sessionKey) : Promise.resolve([])),
    [sessionKey],
  );
  const lapsApi = useApi(
    () => (sessionKey ? getSessionLaps(sessionKey) : Promise.resolve([])),
    [sessionKey],
  );

  const drivers = driversApi.data ?? [];
  const laps = lapsApi.data ?? [];

  useEffect(() => {
    if (!drivers.length) return;
    setDriverA((current) => {
      if (drivers.some((d) => d.driver_number === current)) return current;
      return drivers[0].driver_number;
    });
    setDriverB((current) => {
      if (drivers.some((d) => d.driver_number === current)) return current;
      const first = drivers.find((d) => d.driver_number !== driverA) ?? drivers[0];
      const rival = drivers.find(
        (d) => d.driver_number !== (driverA ?? first.driver_number) && d.team_name !== first.team_name,
      );
      return (rival ?? first).driver_number;
    });
  }, [drivers, driverA]);

  const driverInfoA = drivers.find((d) => d.driver_number === driverA) ?? null;
  const driverInfoB = drivers.find((d) => d.driver_number === driverB) ?? null;
  const colorA = normalizeHex(driverInfoA?.team_colour);
  const colorB = normalizeHex(driverInfoB?.team_colour);

  const pace = useMemo(() => {
    if (!laps.length || !driverA || !driverB) return { rows: [], aFast: null, bFast: null, aClean: [], bClean: [] };

    const aClean = cleanLaps(laps, driverA);
    const bClean = cleanLaps(laps, driverB);
    const aFast = aClean.reduce((best, lap) => (!best || lap.lap_duration < best.lap_duration ? lap : best), null);
    const bFast = bClean.reduce((best, lap) => (!best || lap.lap_duration < best.lap_duration ? lap : best), null);

    const byLap = new Map();
    for (const lap of aClean) byLap.set(lap.lap_number, { lap: lap.lap_number, a: lap.lap_duration });
    for (const lap of bClean) {
      const row = byLap.get(lap.lap_number) ?? { lap: lap.lap_number };
      row.b = lap.lap_duration;
      byLap.set(lap.lap_number, row);
    }

    return {
      rows: [...byLap.values()].sort((x, y) => x.lap - y.lap),
      aFast,
      bFast,
      aClean,
      bClean,
    };
  }, [laps, driverA, driverB]);

  const [trace, setTrace] = useState({ loading: false, error: null, data: null });

  useEffect(() => {
    if (mode !== 'trace' || !sessionKey || !laps.length || !driverA || !driverB) return undefined;

    const lapA = pickFastest(laps, driverA);
    const lapB = pickFastest(laps, driverB);
    if (!lapA || !lapB) {
      setTrace({
        loading: false,
        error: new Error('No completed flying laps are available for this pairing.'),
        data: null,
      });
      return undefined;
    }

    let active = true;
    setTrace({ loading: true, error: null, data: null });

    const startA = Date.parse(lapA.date_start);
    const startB = Date.parse(lapB.date_start);

    Promise.all([
      getCarData(sessionKey, driverA, startA, startA + lapA.lap_duration * 1000),
      getCarData(sessionKey, driverB, startB, startB + lapB.lap_duration * 1000),
    ])
      .then(([dataA, dataB]) => {
        if (!active) return;
        setTrace({
          loading: false,
          error: null,
          data: { dataA, dataB, lapA, lapB, startA, startB },
        });
      })
      .catch((error) => {
        if (active) setTrace({ loading: false, error, data: null });
      });

    return () => {
      active = false;
    };
  }, [mode, sessionKey, laps, driverA, driverB]);

  const traceData = useMemo(() => {
    if (!trace.data) return { rows: [], meta: null };
    const { dataA, dataB, lapA, lapB, startA, startB } = trace.data;
    const aPoints = resample(dataA, startA, lapA.lap_duration);
    const bPoints = resample(dataB, startB, lapB.lap_duration);

    const merged = new Map();
    for (const point of aPoints) {
      const key = Number(point.t.toFixed(1));
      merged.set(key, { t: key, a: point[metric] });
    }
    for (const point of bPoints) {
      const key = Number(point.t.toFixed(1));
      const row = merged.get(key) ?? { t: key };
      row.b = point[metric];
      merged.set(key, row);
    }

    const topSpeed = (rows) =>
      rows.reduce((max, row) => (row.speed > max ? row.speed : max), 0);

    return {
      rows: [...merged.values()].sort((x, y) => x.t - y.t),
      meta: {
        topA: topSpeed(aPoints),
        topB: topSpeed(bPoints),
        samplesA: dataA.length,
        samplesB: dataB.length,
      },
    };
  }, [trace.data, metric]);

  const sessionOptions = (sessions ?? [])
    .slice()
    .reverse()
    .map((session) => ({
      value: String(session.session_key),
      label: `${session.location} · ${new Date(session.date_start).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })}`,
    }));

  const driverOptions = drivers.map((driver) => ({
    value: String(driver.driver_number),
    label: `${driver.name_acronym} · ${driver.full_name.replace(/^[A-Z] /, '')} (${driver.team_name})`,
  }));

  const lapDelta =
    pace.aFast && pace.bFast ? pace.aFast.lap_duration - pace.bFast.lap_duration : null;

  const chartError = lapsApi.error ?? driversApi.error;

  return (
    <section id="telemetry" className="mt-16 scroll-mt-24 sm:mt-20">
      <SectionHeading
        eyebrow="Telemetry"
        title="Lap pace & car data"
        description="Lap-by-lap race pace from OpenF1, plus 3.7 Hz speed and throttle traces overlaid for two drivers."
        action={
          <span className="chip">
            <Radio className="h-3 w-3 text-f1red" />
            {laps.length ? `${laps.length.toLocaleString()} lap rows` : 'OpenF1'}
          </span>
        }
      />

      {sessionsError ? <ErrorState error={sessionsError} className="mb-3" /> : null}

      <div className="card p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Select
            label="Session"
            value={sessionKey ? String(sessionKey) : ''}
            onChange={(value) => {
              setSessionKey(Number(value));
              setDriverA(null);
              setDriverB(null);
            }}
            options={sessionOptions}
            disabled={sessionsLoading || !sessionOptions.length}
          />
          <Select
            label="Driver A"
            value={driverA ? String(driverA) : ''}
            onChange={(value) => setDriverA(Number(value))}
            options={driverOptions}
            disabled={!driverOptions.length}
          />
          <Select
            label="Driver B"
            value={driverB ? String(driverB) : ''}
            onChange={(value) => setDriverB(Number(value))}
            options={driverOptions}
            disabled={!driverOptions.length}
          />
          <div>
            <span className="label mb-1.5 block">View</span>
            <div className="flex h-[42px] items-center rounded-xl border border-line bg-panel-2 p-1">
              {[
                { key: 'pace', label: 'Lap pace' },
                { key: 'trace', label: 'Speed trace' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setMode(tab.key)}
                  className={`h-full flex-1 rounded-lg text-[11px] font-bold uppercase tracking-[0.12em] transition ${
                    mode === tab.key ? 'bg-white text-ink' : 'text-muted hover:text-white'
                  }`}
                  aria-pressed={mode === tab.key}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-y border-white/[0.06] py-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <Legend
              color={colorA}
              code={driverInfoA?.name_acronym ?? 'A'}
              team={driverInfoA?.team_name}
              value={
                mode === 'pace'
                  ? pace.aFast
                    ? formatLapTime(pace.aFast.lap_duration)
                    : '—'
                  : traceData.meta
                    ? `${Math.round(traceData.meta.topA)} km/h top`
                    : '—'
              }
            />
            <Legend
              color={colorB}
              code={driverInfoB?.name_acronym ?? 'B'}
              team={driverInfoB?.team_name}
              value={
                mode === 'pace'
                  ? pace.bFast
                    ? formatLapTime(pace.bFast.lap_duration)
                    : '—'
                  : traceData.meta
                    ? `${Math.round(traceData.meta.topB)} km/h top`
                    : '—'
              }
            />
          </div>

          <div className="flex items-center gap-2">
            {mode === 'pace' && lapDelta !== null ? (
              <span className="chip">
                <Timer className="h-3 w-3 text-f1red" />
                {lapDelta > 0 ? '+' : ''}
                {lapDelta.toFixed(3)}s
              </span>
            ) : null}
            {mode === 'trace' ? (
              <div className="flex items-center gap-1 rounded-full border border-line bg-panel-2 p-1">
                {Object.entries(METRICS).map(([key, meta]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMetric(key)}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] transition ${
                      metric === key ? 'bg-white/90 text-ink' : 'text-muted hover:text-white'
                    }`}
                  >
                    {meta.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <div className="mt-4 h-[320px] w-full sm:h-[400px]">
          {chartError ? (
            <ErrorState error={chartError} onRetry={() => lapsApi.reload()} />
          ) : lapsApi.loading || driversApi.loading ? (
            <ChartSkeleton />
          ) : mode === 'pace' ? (
            pace.rows.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={pace.rows} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                  <CartesianGrid stroke="#1e242c" strokeDasharray="3 6" vertical={false} />
                  <XAxis
                    dataKey="lap"
                    type="number"
                    domain={['dataMin', 'dataMax']}
                    tick={{ fill: '#8a94a3', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: '#252b34' }}
                    allowDecimals={false}
                  />
                  <YAxis
                    domain={['dataMin - 0.2', 'dataMax + 0.2']}
                    tickFormatter={(value) => formatLapTime(value, 1)}
                    tick={{ fill: '#8a94a3', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                    tickLine={false}
                    axisLine={false}
                    width={58}
                  />
                  <Tooltip
                    content={
                      <ChartTooltip
                        mode="pace"
                        names={{
                          a: driverInfoA?.name_acronym ?? 'A',
                          b: driverInfoB?.name_acronym ?? 'B',
                        }}
                      />
                    }
                  />
                  {pace.aFast ? (
                    <ReferenceLine
                      y={pace.aFast.lap_duration}
                      stroke={colorA}
                      strokeOpacity={0.25}
                      strokeDasharray="4 6"
                    />
                  ) : null}
                  <Line
                    type="monotone"
                    dataKey="a"
                    stroke={colorA}
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4, strokeWidth: 0 }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="b"
                    stroke={colorB}
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4, strokeWidth: 0 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <EmptyChart message="No flying laps were found for both drivers in this session." />
            )
          ) : trace.loading ? (
            <ChartSkeleton />
          ) : trace.error ? (
            <ErrorState error={trace.error} onRetry={() => setMode('trace')} />
          ) : traceData.rows.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={traceData.rows} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid stroke="#1e242c" strokeDasharray="3 6" vertical={false} />
                <XAxis
                  dataKey="t"
                  type="number"
                  domain={[0, 'dataMax']}
                  tickCount={8}
                  tickFormatter={(value) => `${value}s`}
                  tick={{ fill: '#8a94a3', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                  tickLine={false}
                  axisLine={{ stroke: '#252b34' }}
                />
                <YAxis
                  domain={METRICS[metric].domain}
                  tickFormatter={METRICS[metric].tick}
                  tick={{ fill: '#8a94a3', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                  tickLine={false}
                  axisLine={false}
                  width={46}
                />
                <Tooltip
                  content={
                    <ChartTooltip
                      mode="trace"
                      metric={metric}
                      names={{
                        a: driverInfoA?.name_acronym ?? 'A',
                        b: driverInfoB?.name_acronym ?? 'B',
                      }}
                    />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="a"
                  stroke={colorA}
                  strokeWidth={1.75}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="b"
                  stroke={colorB}
                  strokeWidth={1.75}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="No telemetry samples were returned for that lap window." />
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
          <span>
            {mode === 'pace'
              ? 'Pit-in/out laps and laps more than 10% off the driver’s fastest are hidden.'
              : `Fastest-lap overlay · ${traceData.meta ? `${traceData.meta.samplesA + traceData.meta.samplesB} samples` : 'OpenF1 car_data at 3.7 Hz'}`}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Gauge className="h-3 w-3" />
            Cached per session in sessionStorage
          </span>
        </div>
      </div>
    </section>
  );
}

function Legend({ color, code, team, value }) {
  return (
    <div className="flex items-center gap-2">
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />
      <span className="font-mono text-xs font-bold text-white">{code}</span>
      <span className="hidden text-[11px] text-muted sm:inline">{team}</span>
      <span className="tnum font-mono text-[11px] text-white/70">{value}</span>
    </div>
  );
}

function ChartSkeleton() {
  return (
    <div className="flex h-full items-end gap-2 px-2 pb-6">
      {Array.from({ length: 26 }).map((_, index) => (
        <div
          key={index}
          className="flex-1 animate-pulse rounded-t bg-white/[0.05]"
          style={{ height: `${25 + ((index * 37) % 65)}%` }}
        />
      ))}
    </div>
  );
}

function EmptyChart({ message }) {
  return (
    <div className="grid h-full place-items-center rounded-xl border border-dashed border-line text-sm text-muted">
      <div className="flex items-center gap-2">
        <Spinner className="h-3.5 w-3.5" />
        {message}
      </div>
    </div>
  );
}
