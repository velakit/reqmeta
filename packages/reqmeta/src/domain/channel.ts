// Channel derivation (CONTRACT §4): utm_medium first, then the referrer hostname.
// Absent otherwise; the library never invents "direct".

import type { Campaign, Channel, Referrer } from './types.js';
import {
  AI_DOMAINS,
  EMAIL_MEDIUMS,
  GOOGLE_SEARCH,
  PAID_MEDIUM_PREFIX,
  PAID_MEDIUMS,
  SEARCH_DOMAINS,
  SOCIAL_DOMAINS,
  SOCIAL_MEDIUMS,
  WEBMAIL_DOMAINS,
} from './channels.js';

function fromMedium(medium: string | undefined): Channel | undefined {
  const value = medium?.trim().toLowerCase();

  if (!value) {
    return undefined;
  }

  if (PAID_MEDIUMS.has(value) || value.startsWith(PAID_MEDIUM_PREFIX)) {
    return 'paid';
  }

  if (EMAIL_MEDIUMS.has(value)) {
    return 'email';
  }

  if (SOCIAL_MEDIUMS.has(value)) {
    return 'social';
  }

  return undefined;
}

/** Exact match or subdomain on a dot boundary: `m.facebook.com` matches, `notfacebook.com` does not. */
export function matchesDomain(hostname: string, domains: readonly string[]): boolean {
  return domains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}

function fromReferrer(referrer: Referrer | undefined): Channel | undefined {
  if (referrer?.type !== 'external') {
    return undefined;
  }

  const host = referrer.hostname.replace(/\.$/, '');

  if (matchesDomain(host, AI_DOMAINS)) {
    return 'ai';
  }

  if (matchesDomain(host, WEBMAIL_DOMAINS)) {
    return 'email';
  }

  if (matchesDomain(host, SOCIAL_DOMAINS)) {
    return 'social';
  }

  if (GOOGLE_SEARCH.test(host) || matchesDomain(host, SEARCH_DOMAINS)) {
    return 'search';
  }

  return 'referral';
}

export function deriveChannel(
  campaign: Campaign | undefined,
  referrer: Referrer | undefined,
): Channel | undefined {
  return fromMedium(campaign?.medium) ?? fromReferrer(referrer);
}
