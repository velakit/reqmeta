import { createHmac } from 'node:crypto';

import { describe, expect, it } from 'bun:test';

import { base64url, hmacSha256, importHmacKey } from '../src/app/hmac.js';
import { type VisitorIdConfig, createVisitorId } from '../src/app/visitor-id.js';
import { getRotationWindow } from '../src/domain/rotation.js';
import { buildPayload } from '../src/domain/visitor-payload.js';
import { FIXED_NOW } from './helpers.js';

const hex = (bytes: Uint8Array): string => Buffer.from(bytes).toString('hex');
const repeat = (byte: number, length: number): Uint8Array<ArrayBuffer> =>
  new Uint8Array(length).fill(byte);
const utf8 = (text: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(text);

describe('HMAC-SHA256 (RFC 4231)', () => {
  const cases: [string, Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>, string][] = [
    [
      '1',
      repeat(0x0b, 20),
      utf8('Hi There'),
      'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7',
    ],
    [
      '2',
      utf8('Jefe'),
      utf8('what do ya want for nothing?'),
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    ],
    [
      '3',
      repeat(0xaa, 20),
      repeat(0xdd, 50),
      '773ea91e36800e46854db8ebd09181a72959098b3ef8c122d9635514ced565fe',
    ],
    [
      '4',
      Uint8Array.from({ length: 25 }, (_, index) => index + 1),
      repeat(0xcd, 50),
      '82558a389a443c0ea4cc819899f2083a85f0faa3e578f8077a2e3ff46729665b',
    ],
    [
      '6',
      repeat(0xaa, 131),
      utf8('Test Using Larger Than Block-Size Key - Hash Key First'),
      '60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54',
    ],
    [
      '7',
      repeat(0xaa, 131),
      utf8(
        'This is a test using a larger than block-size key and a larger than block-size data. The key needs to be hashed before being used by the HMAC algorithm.',
      ),
      '9b09ffa71b942fcb27635fbcd5b0e944bfdc63644f0713938a7f51535c3a35e2',
    ],
  ];

  it.each(cases)(
    'test case %s',
    async (
      _name: string,
      key: Uint8Array<ArrayBuffer>,
      data: Uint8Array<ArrayBuffer>,
      expected: string,
    ) => {
      expect(hex(await hmacSha256(await importHmacKey(key), data))).toBe(expected);
    },
  );

  it('imports keys as non-extractable', async () => {
    const key = await importHmacKey(utf8('secret'));

    expect(key.extractable).toBeFalse();
  });
});

describe('base64url (RFC 4648 §10 vectors, unpadded)', () => {
  it.each([
    ['', ''],
    ['f', 'Zg'],
    ['fo', 'Zm8'],
    ['foo', 'Zm9v'],
    ['foob', 'Zm9vYg'],
    ['fooba', 'Zm9vYmE'],
    ['foobar', 'Zm9vYmFy'],
  ])('%p → %p', (input: string, expected: string) => {
    expect(base64url(utf8(input))).toBe(expected);
  });

  it('uses the URL-safe alphabet', () => {
    expect(base64url(new Uint8Array([0xfb, 0xff, 0xbf]))).toBe('-_-_');
  });
});

describe('payload v1', () => {
  const window = { tag: 'daily', start: 0, end: 86_400_000 };

  it('is a JSON array in fixed order with explicit nulls', () => {
    expect(
      buildPayload({
        namespace: 'app',
        tenant: undefined,
        window: { tag: 'never', start: null, end: null },
        signals: [['ip', '192.0.2.1']],
      }),
    ).toBe('["reqmeta:visitor",1,"app",null,"never",null,null,[["ip","192.0.2.1"]]]');
  });

  it('cannot be confused by delimiters inside values', () => {
    const a = buildPayload({
      namespace: 'a',
      tenant: 'b|c',
      window,
      signals: [['ip', '192.0.2.1']],
    });
    const b = buildPayload({
      namespace: 'a|b',
      tenant: 'c',
      window,
      signals: [['ip', '192.0.2.1']],
    });
    const c = buildPayload({
      namespace: 'a',
      tenant: '","b',
      window,
      signals: [['ip', '192.0.2.1']],
    });

    expect(new Set([a, b, c]).size).toBe(3);
    expect(JSON.parse(c)[3]).toBe('","b');
  });
});

const SECRET = 'test-secret-not-for-production-0123456789';
const BASE: VisitorIdConfig = { secret: SECRET, namespace: 'shortener' };
const UA_STRING = 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0';
const INPUT = { timestamp: FIXED_NOW, ip: '203.0.113.7', userAgent: UA_STRING };

function reference(config: VisitorIdConfig, payload: string): string {
  return createHmac('sha256', config.secret).update(payload, 'utf8').digest('base64url');
}

describe('createVisitorId', () => {
  it('matches an independent HMAC over the canonical payload', async () => {
    const result = await createVisitorId(BASE).generate({ ...INPUT, tenant: 'workspace-42' });
    const window = getRotationWindow('daily', FIXED_NOW);
    const payload = buildPayload({
      namespace: 'shortener',
      tenant: 'workspace-42',
      window: window ?? { tag: 'daily', start: null, end: null },
      signals: [
        ['ip', '203.0.113.7'],
        ['userAgent', UA_STRING],
      ],
    });

    expect(result).toEqual({
      ok: true,
      issues: [],
      data: {
        id: reference(BASE, payload),
        version: 1,
        validFrom: Date.UTC(2026, 11, 16),
        validUntil: Date.UTC(2026, 11, 17),
      },
    });
  });

  it('produces published golden IDs', async () => {
    const golden = [
      { config: BASE, input: INPUT, id: GOLDEN.dailyNoTenant },
      { config: BASE, input: { ...INPUT, tenant: 'workspace-42' }, id: GOLDEN.dailyTenant },
      {
        config: { ...BASE, rotation: 'never', signals: ['ip', 'userAgent', 'language'] },
        input: { ...INPUT, language: 'de-de' },
        id: GOLDEN.neverWithLanguage,
      },
      { config: { ...BASE, rotation: { intervalMs: 3_600_000 } }, input: INPUT, id: GOLDEN.hourly },
      { config: { ...BASE, secret: utf8(SECRET) }, input: INPUT, id: GOLDEN.dailyNoTenant },
    ] as const;

    for (const { config, input, id } of golden) {
      const result = await createVisitorId(config as VisitorIdConfig).generate(input);

      expect(result.ok && result.data?.id).toBe(id);
    }
  });

  it('is 43 base64url characters', async () => {
    const result = await createVisitorId(BASE).generate(INPUT);

    expect(result.ok && result.data?.id).toMatch(/^[\w-]{43}$/);
  });

  it('separates namespaces and tenants', async () => {
    const ids = await Promise.all([
      createVisitorId(BASE).generate(INPUT),
      createVisitorId({ ...BASE, namespace: 'other' }).generate(INPUT),
      createVisitorId(BASE).generate({ ...INPUT, tenant: 'a' }),
      createVisitorId(BASE).generate({ ...INPUT, tenant: 'b' }),
    ]);

    expect(new Set(ids.map((result) => result.ok && result.data?.id)).size).toBe(4);
  });

  it('treats equivalent IP forms as the same signal', async () => {
    const generator = createVisitorId(BASE);
    const a = await generator.generate({ ...INPUT, ip: '::ffff:203.0.113.7' });
    const b = await generator.generate(INPUT);

    expect(a.ok && a.data?.id).toBe(b.ok && b.data?.id);
  });

  it('rotates at the UTC boundary', async () => {
    const generator = createVisitorId(BASE);
    const midnight = Date.UTC(2026, 11, 17);
    const before = await generator.generate({ ...INPUT, timestamp: midnight - 1 });
    const after = await generator.generate({ ...INPUT, timestamp: midnight });

    expect(before.ok && before.data?.id).not.toBe(after.ok && after.data?.id);
  });

  it('ignores configured signal order', async () => {
    const a = await createVisitorId({ ...BASE, signals: ['userAgent', 'ip'] }).generate(INPUT);
    const b = await createVisitorId({ ...BASE, signals: ['ip', 'userAgent', 'ip'] }).generate(
      INPUT,
    );

    expect(a.ok && a.data?.id).toBe(b.ok && b.data?.id);
  });

  it('omits bounds for never', async () => {
    const result = await createVisitorId({ ...BASE, rotation: 'never' }).generate(INPUT);

    expect(result.ok && result.data && Object.keys(result.data)).toEqual(['id', 'version']);
  });

  it('gives no ID and names every missing signal', async () => {
    const result = await createVisitorId({
      ...BASE,
      signals: ['ip', 'userAgent', 'language'],
    }).generate({
      timestamp: FIXED_NOW,
      userAgent: '   ',
    });

    expect(result).toEqual({
      ok: true,
      data: undefined,
      issues: [
        { stage: 'visitor-id', code: 'MISSING_VISITOR_SIGNAL', field: 'ip' },
        { stage: 'visitor-id', code: 'MISSING_VISITOR_SIGNAL', field: 'user-agent' },
        { stage: 'visitor-id', code: 'MISSING_VISITOR_SIGNAL', field: 'language' },
      ],
    });
  });

  it('reports an invalid IP before the missing signal', async () => {
    const result = await createVisitorId(BASE).generate({ ...INPUT, ip: '203.0.113.7:80' });

    expect(result.issues).toEqual([
      { stage: 'visitor-id', code: 'INVALID_IP', field: 'ip' },
      { stage: 'visitor-id', code: 'MISSING_VISITOR_SIGNAL', field: 'ip' },
    ]);
  });

  it('normalizes the user agent like the engine', async () => {
    const generator = createVisitorId(BASE);
    const padded = await generator.generate({ ...INPUT, userAgent: `  ${UA_STRING} ` });
    const control = await generator.generate({ ...INPUT, userAgent: 'a\nb' });

    expect(padded.ok && padded.data?.id).toBe(GOLDEN.dailyNoTenant);
    expect(control.issues[0]).toEqual({
      stage: 'visitor-id',
      code: 'INVALID_HEADER',
      field: 'user-agent',
    });
  });

  it('never truncates an oversized user agent', async () => {
    const result = await createVisitorId(BASE).generate({ ...INPUT, userAgent: 'a'.repeat(4097) });

    expect(result.ok && result.data).toBeUndefined();
    expect(result.issues[0]).toEqual({
      stage: 'visitor-id',
      code: 'INPUT_TOO_LARGE',
      field: 'user-agent',
    });
  });

  it('refuses an invalid tenant instead of dropping it', async () => {
    const result = await createVisitorId(BASE).generate({ ...INPUT, tenant: '' });

    expect(result).toEqual({
      ok: true,
      data: undefined,
      issues: [{ stage: 'visitor-id', code: 'INVALID_CONTEXT', field: 'tenant' }],
    });
  });

  it('fails for an invalid timestamp', async () => {
    expect(await createVisitorId(BASE).generate({ ...INPUT, timestamp: 1.5 })).toEqual({
      ok: false,
      issues: [{ stage: 'visitor-id', code: 'INVALID_TIMESTAMP', field: 'timestamp' }],
    });
  });

  it('reports a window beyond the date range', async () => {
    const result = await createVisitorId(BASE).generate({ ...INPUT, timestamp: 8.64e15 });

    expect(result.issues).toEqual([
      { stage: 'visitor-id', code: 'VISITOR_ID_FAILED', field: 'timestamp' },
    ]);
  });

  it('copies the secret at creation', async () => {
    const secret = utf8(SECRET);
    const generator = createVisitorId({ ...BASE, secret });

    secret.fill(0);

    const result = await generator.generate(INPUT);

    expect(result.ok && result.data?.id).toBe(GOLDEN.dailyNoTenant);
  });

  it('never puts raw identity material in the result', async () => {
    const text = JSON.stringify(await createVisitorId(BASE).generate(INPUT));

    expect(text).not.toContain('203.0.113.7');
    expect(text).not.toContain('Firefox');
    expect(text).not.toContain(SECRET);
  });

  it.each([
    [{ secret: '', namespace: 'a' }],
    [{ secret: new Uint8Array(0), namespace: 'a' }],
    [{ secret: 42, namespace: 'a' }],
    [{ secret: 's' }],
    [{ secret: 's', namespace: '' }],
    [{ secret: 's', namespace: 'a', signals: [] }],
    [{ secret: 's', namespace: 'a', signals: ['cookie'] }],
    [{ secret: 's', namespace: 'a', rotation: 'hourly' }],
    [null],
  ])('throws for invalid config %#', (config: unknown) => {
    expect(() => createVisitorId(config as VisitorIdConfig)).toThrow(TypeError);
  });

  it('keeps the secret out of error messages', () => {
    try {
      createVisitorId({ secret: 'super-secret-value', namespace: '' });
    } catch (error) {
      expect(String(error)).not.toContain('super-secret-value');
    }
  });
});

// Golden values for payload v1. They change only with a new payload version.
// Computed independently (hand-written payload JSON + node:crypto); see docs visitor-ID page.
const GOLDEN = {
  dailyNoTenant: 'EjMGJa-wEt3HpJK1MQBApzss-iZWViXCKfwejWiDxzY',
  dailyTenant: 'UexM3SkvOxW9YRF1MVrDdjvZDEu_SnNJFvuMASbvnFk',
  neverWithLanguage: '4uVJQ9yR8M4AZFjlzqI9mLYXx9BPIimJQQOGrrkVb0w',
  hourly: 'I0UkoHs92L4dGXAiCV7JR82fgyrD6I-ugUrQPBtPWOw',
};
