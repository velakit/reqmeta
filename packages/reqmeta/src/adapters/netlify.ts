// reqmeta/netlify (CONTRACT §9): trusted context from the Netlify function context.

import type { RequestContext } from '../domain/types.js';
import { compactGeo, subdivision, text } from './shared.js';

/** The Netlify `context` fields this adapter reads. */
export interface NetlifyContextLike {
  readonly ip?: unknown;
  readonly geo?: {
    readonly city?: unknown;
    readonly country?: { readonly code?: unknown } | null;
    readonly subdivision?: { readonly code?: unknown } | null;
    readonly timezone?: unknown;
  } | null;
}

export function fromNetlify(context: NetlifyContextLike): RequestContext {
  const ip = text(context.ip);
  const geo = context.geo ?? undefined;
  const country = text(geo?.country?.code)?.toUpperCase();
  const location = compactGeo({
    country,
    region: subdivision(country, text(geo?.subdivision?.code)),
    city: text(geo?.city),
    timezone: text(geo?.timezone),
  });

  return {
    ...(ip !== undefined && { ip }),
    ...(location !== undefined && { geo: location }),
  };
}
