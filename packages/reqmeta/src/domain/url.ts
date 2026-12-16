// Request URL and method (CONTRACT §2).

import { MAX_METHOD_LENGTH, MAX_URL_LENGTH } from './limits.js';

export type UrlResult =
  | { readonly ok: true; readonly url: URL }
  | { readonly ok: false; readonly code: 'INVALID_URL' | 'INPUT_TOO_LARGE' };

/** Parses an absolute HTTP(S) URL. Nothing is manufactured from relative input. */
export function parseRequestUrl(raw: unknown): UrlResult {
  if (typeof raw !== 'string' || raw.length === 0) {
    return { ok: false, code: 'INVALID_URL' };
  }

  if (raw.length > MAX_URL_LENGTH) {
    return { ok: false, code: 'INPUT_TOO_LARGE' };
  }

  let url: URL;

  try {
    url = new URL(raw);
  } catch {
    return { ok: false, code: 'INVALID_URL' };
  }

  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.hostname === '') {
    return { ok: false, code: 'INVALID_URL' };
  }

  return { ok: true, url };
}

const STANDARD_METHODS = new Set([
  'GET',
  'HEAD',
  'POST',
  'PUT',
  'DELETE',
  'CONNECT',
  'OPTIONS',
  'TRACE',
  'PATCH',
]);

// RFC 9110 token characters.
const TOKEN = /^[!#$%&'*+.^`|~\w-]+$/;

export type MethodResult =
  { readonly ok: true; readonly method: string | undefined } | { readonly ok: false };

/**
 * Upper-cases standard methods and keeps extension methods as sent. A missing method is
 * unknown, not GET.
 */
export function normalizeMethod(raw: unknown): MethodResult {
  if (raw === undefined || raw === null) {
    return { ok: true, method: undefined };
  }

  if (typeof raw !== 'string' || raw.length > MAX_METHOD_LENGTH || !TOKEN.test(raw)) {
    return { ok: false };
  }

  const upper = raw.toUpperCase();

  return { ok: true, method: STANDARD_METHODS.has(upper) ? upper : raw };
}
