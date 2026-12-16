// Helpers shared by the adapters. Adapters pass values through; the engine validates them.

import type { GeoLocation } from '../domain/types.js';

export function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}

/** Builds an ISO 3166-2 code from a country and a subdivision code that may lack the prefix. */
export function subdivision(
  country: string | undefined,
  code: string | undefined,
): string | undefined {
  if (code === undefined) {
    return undefined;
  }

  if (code.includes('-')) {
    return code;
  }

  return country === undefined ? undefined : `${country}-${code}`;
}

export function compactGeo(
  geo: Record<keyof GeoLocation, string | undefined>,
): GeoLocation | undefined {
  const entries = Object.entries(geo).filter(([, value]) => value !== undefined);

  return entries.length > 0 ? (Object.fromEntries(entries) as GeoLocation) : undefined;
}
