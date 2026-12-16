// IP literal validation and canonicalization (CONTRACT §2, RFC 5952).

import { MAX_IP_LENGTH } from './limits.js';

const IPV4 = /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const HEX_GROUP = /^[\dA-Fa-f]{1,4}$/;
const IPV6_CHARS = /^[\d.:A-Fa-f]+$/;

function parseIpv4(text: string): number[] | undefined {
  if (!IPV4.test(text)) {
    return undefined;
  }

  return text.split('.').map(Number);
}

function parseGroups(text: string): number[] | undefined {
  if (text === '') {
    return [];
  }

  const parts = text.split(':');
  const groups: number[] = [];

  for (const [index, part] of parts.entries()) {
    if (part.includes('.')) {
      const v4 = index === parts.length - 1 ? parseIpv4(part) : undefined;

      if (!v4) {
        return undefined;
      }

      const [a = 0, b = 0, c = 0, d = 0] = v4;

      groups.push(a * 256 + b, c * 256 + d);
      continue;
    }

    if (!HEX_GROUP.test(part)) {
      return undefined;
    }

    groups.push(Number.parseInt(part, 16));
  }

  return groups;
}

function parseIpv6(text: string): number[] | undefined {
  if (!IPV6_CHARS.test(text)) {
    return undefined;
  }

  const gap = text.indexOf('::');

  if (gap === -1) {
    const groups = parseGroups(text);

    return groups?.length === 8 ? groups : undefined;
  }

  if (text.includes('::', gap + 1)) {
    return undefined;
  }

  const headText = text.slice(0, gap);

  if (headText.includes('.')) {
    return undefined;
  }

  const head = parseGroups(headText);
  const tail = parseGroups(text.slice(gap + 2));

  if (!head || !tail) {
    return undefined;
  }

  const fill = 8 - head.length - tail.length;

  if (fill < 1) {
    return undefined;
  }

  return [...head, ...Array.from({ length: fill }, () => 0), ...tail];
}

function formatIpv6(groups: readonly number[]): string {
  let bestStart = -1;
  let bestLength = 0;

  for (let index = 0; index < groups.length;) {
    if (groups[index] !== 0) {
      index += 1;
      continue;
    }

    let end = index;

    while (end < groups.length && groups[end] === 0) {
      end += 1;
    }

    if (end - index > bestLength) {
      bestStart = index;
      bestLength = end - index;
    }

    index = end;
  }

  const hex = groups.map((group) => group.toString(16));

  if (bestLength < 2) {
    return hex.join(':');
  }

  return `${hex.slice(0, bestStart).join(':')}::${hex.slice(bestStart + bestLength).join(':')}`;
}

function isIpv4Mapped(groups: readonly number[]): boolean {
  return groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xff_ff;
}

/**
 * Returns the canonical text of a bare IPv4 or IPv6 literal, or `undefined` when the input is
 * not one. Ports, zone IDs, brackets, CIDR suffixes, hostnames and non-canonical IPv4 forms
 * (leading zeros, short forms) are rejected. IPv4-mapped IPv6 collapses to IPv4.
 */
export function normalizeIp(input: unknown): string | undefined {
  if (typeof input !== 'string' || input.length === 0 || input.length > MAX_IP_LENGTH) {
    return undefined;
  }

  if (!input.includes(':')) {
    return parseIpv4(input) ? input : undefined;
  }

  const groups = parseIpv6(input);

  if (!groups) {
    return undefined;
  }

  if (isIpv4Mapped(groups)) {
    const [high = 0, low = 0] = groups.slice(6);

    return [high >> 8, high & 0xff, low >> 8, low & 0xff].join('.');
  }

  return formatIpv6(groups);
}
