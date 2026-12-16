import { describe, expect, it } from 'bun:test';

import { normalizeIp } from '../src/domain/ip.js';

// Documentation ranges only (RFC 5737, RFC 3849).
describe('normalizeIp', () => {
  it.each([
    ['192.0.2.1', '192.0.2.1'],
    ['198.51.100.255', '198.51.100.255'],
    ['203.0.113.0', '203.0.113.0'],
    ['0.0.0.0', '0.0.0.0'],
  ])('accepts canonical IPv4 %s', (input: string, expected: string) => {
    expect(normalizeIp(input)).toBe(expected);
  });

  it.each([
    ['2001:DB8::1', '2001:db8::1'],
    ['2001:0db8:0000:0000:0000:0000:0000:0001', '2001:db8::1'],
    ['2001:db8:0:0:1:0:0:1', '2001:db8::1:0:0:1'], // first of equal runs
    ['2001:db8:0:1:0:0:0:1', '2001:db8:0:1::1'], // longest run, not first
    ['2001:db8:0:1:1:1:1:1', '2001:db8:0:1:1:1:1:1'], // single zero group not compressed
    ['::', '::'],
    ['::1', '::1'],
    ['2001:db8::', '2001:db8::'],
    ['2001:db8::c000:201', '2001:db8::c000:201'],
  ])('canonicalizes IPv6 %s per RFC 5952', (input: string, expected: string) => {
    expect(normalizeIp(input)).toBe(expected);
  });

  it.each([
    ['::ffff:192.0.2.1', '192.0.2.1'],
    ['::FFFF:c000:0201', '192.0.2.1'],
    ['0:0:0:0:0:ffff:203.0.113.9', '203.0.113.9'],
  ])('collapses IPv4-mapped %s', (input: string, expected: string) => {
    expect(normalizeIp(input)).toBe(expected);
  });

  it.each([
    '192.0.2.01', // leading zero
    '192.0.2', // short form
    '192.0.2.256',
    '192.0.2.1:8080', // port
    '[2001:db8::1]', // brackets
    '[2001:db8::1]:443',
    'fe80::1%eth0', // zone ID
    '192.0.2.0/24', // CIDR
    '2001:db8::/32',
    'example.com',
    '2001:db8::1::1', // two gaps
    '2001:db8:1:2:3:4:5:6:7', // nine groups
    '2001:db8:1:2:3:4:5', // seven groups, no gap
    '1:2:3:4:5:6:7::8', // gap filling nothing
    ':1:2:3:4:5:6:7',
    '2001:db8::12345',
    '192.0.2.1::', // IPv4 not last
    ' 192.0.2.1',
    '',
    'x'.repeat(46),
  ])('rejects %p', (input: string) => {
    expect(normalizeIp(input)).toBeUndefined();
  });

  it('rejects non-strings', () => {
    expect(normalizeIp(3_221_225_985)).toBeUndefined();
    expect(normalizeIp(null)).toBeUndefined();
  });

  it('is idempotent', () => {
    for (const input of [
      '2001:DB8:0:0:1:0:0:1',
      '::ffff:198.51.100.7',
      '2001:db8::',
      '192.0.2.9',
    ]) {
      const once = normalizeIp(input);

      expect(normalizeIp(once)).toBe(once);
    }
  });
});
