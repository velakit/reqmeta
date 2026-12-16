// Referrer hostname (CONTRACT §2). No registrable-domain logic in v0.1.

import type { Issue, Referrer } from './types.js';

/**
 * Returns the referrer hostname and whether it equals the request hostname. Non-HTTP(S)
 * referrers (for example `android-app://`) are absent without an issue; unparseable values
 * are absent with `INVALID_HEADER`.
 */
export function extractReferrer(
  value: string | undefined,
  requestHostname: string,
  issues: Issue[],
): Referrer | undefined {
  if (value === undefined) {
    return undefined;
  }

  let url: URL;

  try {
    url = new URL(value);
  } catch {
    issues.push({ stage: 'extraction', code: 'INVALID_HEADER', field: 'referer' });

    return undefined;
  }

  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.hostname === '') {
    return undefined;
  }

  return {
    hostname: url.hostname,
    type: url.hostname === requestHostname ? 'internal' : 'external',
  };
}
