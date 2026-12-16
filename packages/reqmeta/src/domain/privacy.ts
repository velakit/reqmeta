// Privacy policy (CONTRACT §7): on/off switches and geo precision, applied to built-in output
// and again to hook output.

import type { ClientInfo, GeoLocation, NameVersion } from './types.js';
import type { ParsedClient } from './client.js';
import { isPlainObject } from './text.js';

export type GeoPrecision = 'none' | 'country' | 'region' | 'city';

export interface PrivacyPolicy {
  /** Default `country`. */
  readonly geo?: GeoPrecision;
  /** Browser and OS versions. Default `false`. */
  readonly versions?: boolean;
  /** Default `false`. */
  readonly timezone?: boolean;
  /** Default `true`. */
  readonly pathname?: boolean;
  /** Default `true`. */
  readonly referrer?: boolean;
  /** Default `true`. */
  readonly campaign?: boolean;
  /** Default `true`. */
  readonly channel?: boolean;
  /** Default `true`. */
  readonly language?: boolean;
}

export type ResolvedPrivacy = Required<PrivacyPolicy>;

const DEFAULTS: ResolvedPrivacy = {
  geo: 'country',
  versions: false,
  timezone: false,
  pathname: true,
  referrer: true,
  campaign: true,
  channel: true,
  language: true,
};

const GEO_PRECISIONS: ReadonlySet<unknown> = new Set(['none', 'country', 'region', 'city']);
const SWITCHES = [
  'versions',
  'timezone',
  'pathname',
  'referrer',
  'campaign',
  'channel',
  'language',
] as const;

/** Validates a policy and fills defaults. Throws on unknown values. */
export function resolvePrivacy(policy: unknown): ResolvedPrivacy {
  if (policy === undefined) {
    return DEFAULTS;
  }

  if (!isPlainObject(policy)) {
    throw new TypeError('reqmeta: privacy must be an object');
  }

  if (policy.geo !== undefined && !GEO_PRECISIONS.has(policy.geo)) {
    throw new TypeError("reqmeta: privacy.geo must be 'none', 'country', 'region' or 'city'");
  }

  for (const key of SWITCHES) {
    if (policy[key] !== undefined && typeof policy[key] !== 'boolean') {
      throw new TypeError(`reqmeta: privacy.${key} must be a boolean`);
    }
  }

  const pick = <K extends keyof ResolvedPrivacy>(key: K): ResolvedPrivacy[K] =>
    (policy[key] as ResolvedPrivacy[K] | undefined) ?? DEFAULTS[key];

  return {
    geo: pick('geo'),
    versions: pick('versions'),
    timezone: pick('timezone'),
    pathname: pick('pathname'),
    referrer: pick('referrer'),
    campaign: pick('campaign'),
    channel: pick('channel'),
    language: pick('language'),
  };
}

/** Reduces geo to the configured precision; `undefined` when nothing remains. */
export function filterGeo(
  geo: GeoLocation | undefined,
  policy: ResolvedPrivacy,
): GeoLocation | undefined {
  if (!geo || policy.geo === 'none') {
    return undefined;
  }

  const fine = policy.geo === 'region' || policy.geo === 'city';
  const filtered: GeoLocation = {
    ...(geo.country !== undefined && { country: geo.country }),
    ...(fine && geo.region !== undefined && { region: geo.region }),
    ...(policy.geo === 'city' && geo.city !== undefined && { city: geo.city }),
    ...(policy.timezone && geo.timezone !== undefined && { timezone: geo.timezone }),
  };

  return Object.keys(filtered).length > 0 ? filtered : undefined;
}

function stripVersion(value: NameVersion | undefined, keep: boolean): NameVersion | undefined {
  if (!value || keep || value.version === undefined) {
    return value;
  }

  return { name: value.name };
}

export function filterClient(
  client: ParsedClient,
  language: string | undefined,
  policy: ResolvedPrivacy,
): ClientInfo {
  const browser = stripVersion(client.browser, policy.versions);
  const os = stripVersion(client.os, policy.versions);

  return {
    ...(browser && { browser }),
    ...(os && { os }),
    ...(client.device && { device: client.device }),
    ...(policy.language && language !== undefined && { language }),
  };
}
