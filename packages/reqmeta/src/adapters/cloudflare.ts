// reqmeta/cloudflare (CONTRACT §9): trusted context from Cloudflare's request.cf and the
// CF-Connecting-IP header, which Cloudflare sets. Safe only on Cloudflare (Workers, or an
// origin reachable exclusively through Cloudflare).

import type { HeaderReader, RequestContext } from '../domain/types.js';
import { compactGeo, subdivision, text } from './shared.js';

/** The `request.cf` fields this adapter reads. */
export interface CloudflareProperties {
  readonly country?: unknown;
  readonly regionCode?: unknown;
  readonly city?: unknown;
  readonly timezone?: unknown;
  readonly asn?: unknown;
  readonly botManagement?: { readonly verifiedBot?: unknown } | null;
}

export interface CloudflareRequestLike {
  readonly headers: HeaderReader;
  readonly cf?: CloudflareProperties | null;
}

// Cloudflare's placeholders: XX (unknown), T1 (Tor).
const PLACEHOLDER_COUNTRIES = new Set(['XX', 'T1']);

export function fromCloudflare(request: CloudflareRequestLike): RequestContext {
  const ip = text(request.headers.get('cf-connecting-ip'));
  const cf = request.cf ?? undefined;
  const rawCountry = text(cf?.country)?.toUpperCase();
  const country =
    rawCountry !== undefined && !PLACEHOLDER_COUNTRIES.has(rawCountry) ? rawCountry : undefined;
  const geo =
    country === undefined
      ? undefined
      : compactGeo({
          country,
          region: subdivision(country, text(cf?.regionCode)),
          city: text(cf?.city),
          timezone: text(cf?.timezone),
        });
  const asn = typeof cf?.asn === 'number' ? cf.asn : undefined;
  const verifiedBot = cf?.botManagement?.verifiedBot;

  return {
    ...(ip !== undefined && { ip }),
    ...(geo !== undefined && { geo }),
    ...(asn !== undefined && { network: { asn } }),
    ...(typeof verifiedBot === 'boolean' && { verifiedBot }),
  };
}
