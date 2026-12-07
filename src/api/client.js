const MEMORY = new Map();
const IN_FLIGHT = new Map();
const PREFIX = 'f1dash:v1:';
const DEFAULT_TTL = 30 * 60 * 1000;
const MAX_STORED_BYTES = 700_000;

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function readStored(url, ttl) {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(PREFIX + url);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (!entry || typeof entry.at !== 'number') return null;
    if (Date.now() - entry.at >= ttl) return null;
    return entry;
  } catch {
    return null;
  }
}

function writeStored(url, entry) {
  if (typeof sessionStorage === 'undefined') return;
  try {
    const text = JSON.stringify(entry);
    if (text.length > MAX_STORED_BYTES) return;
    sessionStorage.setItem(PREFIX + url, text);
  } catch {
    // Quota exceeded or storage disabled — memory cache still covers this session.
  }
}

/**
 * GET JSON with a two-tier cache (memory + sessionStorage) and de-duplicated
 * in-flight requests. OpenF1 allows 3 req/s, so a `pace` callback can gate
 * network access without blocking cache hits.
 */
export async function cachedJson(url, { ttl = DEFAULT_TTL, pace, priority = 0 } = {}) {
  const now = Date.now();

  const memoryHit = MEMORY.get(url);
  if (memoryHit && now - memoryHit.at < ttl) return memoryHit.value;

  const storedHit = readStored(url, ttl);
  if (storedHit) {
    MEMORY.set(url, storedHit);
    return storedHit.value;
  }

  if (IN_FLIGHT.has(url)) return IN_FLIGHT.get(url);

  const request = (async () => {
    let response;
    const attempts = 3;

    for (let attempt = 1; ; attempt += 1) {
      if (pace) await pace(priority);

      try {
        response = await fetch(url, { headers: { Accept: 'application/json' } });
      } catch {
        if (attempt < attempts) {
          await delay(600 * attempt);
          continue;
        }
        throw new ApiError('Network unreachable. Check your connection and retry.');
      }

      // OpenF1 returns 429 when its 3 req/s budget is exceeded; back off and retry.
      if (response.status === 429 && attempt < attempts) {
        const retryAfter = Number(response.headers.get('Retry-After'));
        await delay(
          Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.min(8000, retryAfter * 1000)
            : 1000 * attempt,
        );
        continue;
      }

      break;
    }

    if (!response.ok) {
      if (response.status === 429) {
        throw new ApiError('The API rate limit was hit (429). Give it a moment, then retry.', 429);
      }
      if (response.status === 404) {
        throw new ApiError('No data available for that request yet.', 404);
      }
      throw new ApiError(`Request failed with status ${response.status}.`, response.status);
    }

    let value;
    try {
      value = await response.json();
    } catch {
      throw new ApiError('The API returned a response we could not read.', response.status);
    }

    const entry = { at: Date.now(), value };
    MEMORY.set(url, entry);
    writeStored(url, entry);
    return value;
  })();

  IN_FLIGHT.set(url, request);
  try {
    return await request;
  } finally {
    IN_FLIGHT.delete(url);
  }
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// OpenF1's free tier allows 3 requests per second; stay comfortably under it.
const MIN_GAP_MS = 480;
let nextSlot = 0;
const queue = [];
let pumpTimer = null;

/**
 * Priority-aware pacing. Lower `priority` wins, so a bulk background sync can
 * be queued without delaying the module the user is looking at.
 */
export function paceRequest(priority = 0) {
  return new Promise((resolve) => {
    queue.push({ priority, resolve });
    pump();
  });
}

function pump() {
  if (pumpTimer || queue.length === 0) return;

  const now = Date.now();
  if (now < nextSlot) {
    pumpTimer = setTimeout(() => {
      pumpTimer = null;
      pump();
    }, nextSlot - now);
    return;
  }

  let best = 0;
  for (let index = 1; index < queue.length; index += 1) {
    if (queue[index].priority < queue[best].priority) best = index;
  }

  const [task] = queue.splice(best, 1);
  nextSlot = now + MIN_GAP_MS;
  task.resolve();
  pump();
}
