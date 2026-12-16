// reqmeta/vercel (CONTRACT §9): trusted context from headers Vercel sets and overwrites.
// Safe only on Vercel deployments; elsewhere clients can forge these headers.

import type { HeaderReader, RequestContext } from '../domain/types.js';
import { compactGeo, subdivision, text } from './shared.js';

export interface VercelRequestLike {
  readonly headers: HeaderReader;
}

function decode(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  try {
    return decodeURIComponent(value);
  } catch {
    return undefined;
  }
}

export function fromVercel(request: VercelRequestLike): RequestContext {
  const header = (name: string): string | undefined => text(request.headers.get(name));
  const ip = header('x-real-ip');
  const country = header('x-vercel-ip-country')?.toUpperCase();
  const geo = compactGeo({
    country,
    region: subdivision(country, header('x-vercel-ip-country-region')),
    city: decode(header('x-vercel-ip-city')),
    timezone: header('x-vercel-ip-timezone'),
  });

  return {
    ...(ip !== undefined && { ip }),
    ...(geo !== undefined && { geo }),
  };
}
