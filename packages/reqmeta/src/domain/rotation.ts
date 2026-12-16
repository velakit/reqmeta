// Visitor-ID rotation windows (CONTRACT §5). All calendar math is UTC; windows are half-open.

export type Rotation = 'daily' | 'weekly' | 'monthly' | 'never' | { readonly intervalMs: number };

export interface RotationWindow {
  /** Stable tag written into the payload, e.g. `daily` or `interval:3600000`. */
  readonly tag: string;
  readonly start: number | null;
  readonly end: number | null;
}

const DAY_MS = 86_400_000;
const MAX_DATE_MS = 8.64e15;

/** Throws a `TypeError` for anything that is not a supported rotation. */
export function validateRotation(rotation: unknown): Rotation {
  if (
    rotation === 'daily' ||
    rotation === 'weekly' ||
    rotation === 'monthly' ||
    rotation === 'never'
  ) {
    return rotation;
  }

  if (typeof rotation === 'object' && rotation !== null && 'intervalMs' in rotation) {
    const { intervalMs } = rotation;

    if (typeof intervalMs === 'number' && Number.isSafeInteger(intervalMs) && intervalMs > 0) {
      return { intervalMs };
    }
  }

  throw new TypeError(
    "reqmeta: rotation must be 'daily', 'weekly', 'monthly', 'never' or { intervalMs: positive safe integer }",
  );
}

function bounded(tag: string, start: number, end: number): RotationWindow | undefined {
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    Math.abs(start) > MAX_DATE_MS ||
    Math.abs(end) > MAX_DATE_MS
  ) {
    return undefined;
  }

  return { tag, start, end };
}

/**
 * Returns the window containing `timestamp`, or `undefined` when a bound would fall outside
 * the representable date range.
 */
export function getRotationWindow(
  rotation: Rotation,
  timestamp: number,
): RotationWindow | undefined {
  if (rotation === 'never') {
    return { tag: 'never', start: null, end: null };
  }

  if (rotation === 'daily') {
    const start = Math.floor(timestamp / DAY_MS) * DAY_MS;

    return bounded('daily', start, start + DAY_MS);
  }

  if (rotation === 'weekly') {
    const day = Math.floor(timestamp / DAY_MS);
    // 1970-01-01 was a Thursday; shift so Monday is 0.
    const weekday = (((day + 3) % 7) + 7) % 7;
    const start = (day - weekday) * DAY_MS;

    return bounded('weekly', start, start + 7 * DAY_MS);
  }

  if (rotation === 'monthly') {
    const date = new Date(timestamp);
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();

    // setUTCFullYear, unlike Date.UTC, does not map years 0–99 to 1900–1999.
    const start = new Date(0).setUTCFullYear(year, month, 1);
    const end = new Date(0).setUTCFullYear(year, month + 1, 1);

    return bounded('monthly', start, end);
  }

  const { intervalMs } = rotation;
  const start = Math.floor(timestamp / intervalMs) * intervalMs;

  return bounded(`interval:${intervalMs}`, start, start + intervalMs);
}
