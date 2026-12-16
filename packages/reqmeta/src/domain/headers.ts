// Header allowlist and snapshot (CONTRACT §1). Only these headers are ever read.

import type { AllowedHeader, Issue } from './types.js';
import { MAX_HEADER_LENGTH } from './limits.js';
import { isPrintable } from './text.js';

export const ALLOWED_HEADERS: readonly AllowedHeader[] = [
  'user-agent',
  'referer',
  'accept-language',
  'sec-ch-ua',
  'sec-ch-ua-mobile',
  'sec-ch-ua-platform',
  'sec-fetch-mode',
  'sec-fetch-dest',
  'sec-fetch-site',
  'sec-fetch-user',
  'sec-purpose',
  'purpose',
];

export type HeaderSnapshot = Readonly<Partial<Record<AllowedHeader, string>>>;

/**
 * Copies allowlisted header values. Values are trimmed; empty values count as absent;
 * oversized, non-string or control-character values are omitted with an issue.
 */
export function readHeaders(headers: unknown, issues: Issue[]): HeaderSnapshot {
  const snapshot: Partial<Record<AllowedHeader, string>> = {};
  const reader = headers as { get?: unknown } | null | undefined;

  if (typeof reader?.get !== 'function') {
    issues.push({ stage: 'extraction', code: 'INVALID_HEADER' });

    return snapshot;
  }

  const get = reader.get as (name: string) => unknown;

  for (const name of ALLOWED_HEADERS) {
    let value: unknown;

    try {
      value = get.call(reader, name);
    } catch {
      issues.push({ stage: 'extraction', code: 'INVALID_HEADER', field: name });
      continue;
    }

    if (value === null || value === undefined) {
      continue;
    }

    if (typeof value !== 'string' || !isPrintable(value)) {
      issues.push({ stage: 'extraction', code: 'INVALID_HEADER', field: name });
      continue;
    }

    if (value.length > MAX_HEADER_LENGTH) {
      issues.push({ stage: 'extraction', code: 'INPUT_TOO_LARGE', field: name });
      continue;
    }

    const trimmed = value.trim();

    if (trimmed !== '') {
      snapshot[name] = trimmed;
    }
  }

  return snapshot;
}
