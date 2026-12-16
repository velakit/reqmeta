// Accept-Language parsing (CONTRACT §2, RFC 9110 §12.5.4).

import type { Issue } from './types.js';
import { MAX_LANGUAGE_ENTRIES } from './limits.js';

const TAG = /^[A-Za-z]{1,8}(?:-[\dA-Za-z]{1,8})*$/;
const WEIGHT = /^q=(0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/i;

/** Canonical BCP 47 casing: `en-us` → `en-US`, `zh-hant-tw` → `zh-Hant-TW`. */
export function canonicalLanguageTag(tag: string): string {
  let privateUse = false;

  return tag
    .split('-')
    .map((part, index) => {
      if (index === 0 || privateUse) {
        return part.toLowerCase();
      }

      if (part.length === 1) {
        privateUse = true;

        return part.toLowerCase();
      }

      if (part.length === 2) {
        return part.toUpperCase();
      }

      if (part.length === 4 && /^[A-Za-z]+$/.test(part)) {
        return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
      }

      return part.toLowerCase();
    })
    .join('-');
}

export function isLanguageTag(value: string): boolean {
  return TAG.test(value);
}

interface Entry {
  readonly tag: string;
  readonly weight: number;
  readonly order: number;
}

/**
 * Returns language tags in preference order. `q=0` and `*` are excluded, malformed entries
 * skipped, equal weights keep header order. More than the entry limit omits the header.
 */
export function parseAcceptLanguage(value: string | undefined, issues: Issue[]): string[] {
  if (value === undefined) {
    return [];
  }

  const parts = value.split(',');

  if (parts.length > MAX_LANGUAGE_ENTRIES) {
    issues.push({ stage: 'extraction', code: 'INPUT_TOO_LARGE', field: 'accept-language' });

    return [];
  }

  const entries: Entry[] = [];

  for (const [order, part] of parts.entries()) {
    const [rawTag = '', ...params] = part.split(';').map((piece) => piece.trim());
    let weight = 1;
    let valid = isLanguageTag(rawTag);

    for (const param of params) {
      const match = WEIGHT.exec(param);

      if (match?.[1] === undefined) {
        valid = false;
        break;
      }

      weight = Number(match[1]);
    }

    if (valid && weight > 0) {
      entries.push({ tag: canonicalLanguageTag(rawTag), weight, order });
    }
  }

  return entries
    .toSorted((a, b) => b.weight - a.weight || a.order - b.order)
    .map((entry) => entry.tag);
}
