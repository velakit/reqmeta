// Validation of caller-trusted context values (CONTRACT §1) and hook geo output.

import type { GeoLocation, NetworkInfo } from './types.js';
import { MAX_CITY_LENGTH, MAX_TENANT_LENGTH, MAX_TIMEZONE_LENGTH } from './limits.js';
import { isPlainObject, isPrintable } from './text.js';

// ECMAScript Date range: ±8.64e15 ms around the epoch.
const MAX_DATE_MS = 8.64e15;

export function isValidTimestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && Math.abs(value) <= MAX_DATE_MS;
}

export function validateTenant(value: unknown): string | undefined {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > MAX_TENANT_LENGTH ||
    !isPrintable(value)
  ) {
    return undefined;
  }

  return value;
}

const COUNTRY = /^[A-Za-z]{2}$/;
const REGION = /^([A-Za-z]{2})-[\dA-Za-z]{1,3}$/;
const TIMEZONE = /^[\w+-]+(?:\/[\w+-]+){0,2}$/;

export interface GeoValidation {
  /** Valid fields only; `undefined` when none are valid. */
  readonly geo: GeoLocation | undefined;
  /** True when the input was not an object or any known field was invalid. */
  readonly invalid: boolean;
}

/**
 * Keeps known geo fields that pass type, format and length checks. Unknown fields (such as
 * coordinates) are dropped silently. A region whose country prefix contradicts the country
 * is dropped as invalid.
 */
export function validateGeo(value: unknown): GeoValidation {
  if (!isPlainObject(value)) {
    return { geo: undefined, invalid: true };
  }

  const geo: { country?: string; region?: string; city?: string; timezone?: string } = {};
  let invalid = false;
  const { country, region, city, timezone } = value;

  if (country !== undefined) {
    if (typeof country === 'string' && COUNTRY.test(country)) {
      geo.country = country.toUpperCase();
    } else {
      invalid = true;
    }
  }

  if (region !== undefined) {
    const match = typeof region === 'string' ? REGION.exec(region) : null;
    const prefix = match?.[1]?.toUpperCase();

    if (typeof region === 'string' && prefix && (!geo.country || geo.country === prefix)) {
      geo.region = region.toUpperCase();
    } else {
      invalid = true;
    }
  }

  if (city !== undefined) {
    if (
      typeof city === 'string' &&
      city.trim() !== '' &&
      city.length <= MAX_CITY_LENGTH &&
      isPrintable(city)
    ) {
      geo.city = city.trim();
    } else {
      invalid = true;
    }
  }

  if (timezone !== undefined) {
    if (
      typeof timezone === 'string' &&
      timezone.length <= MAX_TIMEZONE_LENGTH &&
      TIMEZONE.test(timezone)
    ) {
      geo.timezone = timezone;
    } else {
      invalid = true;
    }
  }

  return { geo: Object.keys(geo).length > 0 ? geo : undefined, invalid };
}

const MAX_ASN = 4_294_967_295;

export interface NetworkValidation {
  readonly network: NetworkInfo | undefined;
  readonly invalid: boolean;
}

export function validateNetwork(value: unknown): NetworkValidation {
  if (!isPlainObject(value)) {
    return { network: undefined, invalid: true };
  }

  const network: { asn?: number; datacenter?: boolean } = {};
  let invalid = false;
  const { asn, datacenter } = value;

  if (asn !== undefined) {
    if (typeof asn === 'number' && Number.isInteger(asn) && asn > 0 && asn <= MAX_ASN) {
      network.asn = asn;
    } else {
      invalid = true;
    }
  }

  if (datacenter !== undefined) {
    if (typeof datacenter === 'boolean') {
      network.datacenter = datacenter;
    } else {
      invalid = true;
    }
  }

  return { network: Object.keys(network).length > 0 ? network : undefined, invalid };
}
