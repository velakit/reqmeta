import { describe, expect, it } from 'bun:test';

import type { GeoHook, ReqmetaConfig } from '../src/app/reqmeta.js';
import type { RequestContext, RequestLike, RequestMeta, Result } from '../src/domain/types.js';
import { runWithDeadline } from '../src/app/deadline.js';
import { createReqmeta } from '../src/index.js';
import { BROWSER_UAS as UA } from './fixtures/user-agents.js';
import { FIXED_NOW, request } from './helpers.js';

const SECRET = 'engine-test-secret-0123456789abcdef';
const IP = '203.0.113.7';

const click = (): RequestLike =>
  request('https://sho.rt/abc?utm_source=newsletter&utm_medium=email&secret=1#frag', {
    'User-Agent': UA.chromeWindows,
    Referer: 'https://mail.google.com/',
    'Accept-Language': 'de-DE,de;q=0.9,en;q=0.5',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-User': '?1',
    Cookie: 'session=abc',
    Authorization: 'Bearer token',
  });

const context: RequestContext = {
  ip: IP,
  timestamp: FIXED_NOW,
  tenant: 'workspace-42',
  geo: { country: 'DE', region: 'DE-BE', city: 'Berlin', timezone: 'Europe/Berlin' },
  network: { asn: 64_500 },
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

function data(result: Result<RequestMeta>): RequestMeta {
  if (!result.ok) {
    throw new Error(`expected success: ${JSON.stringify(result.issues)}`);
  }

  return result.data;
}

describe('inspect()', () => {
  it('returns privacy-filtered metadata synchronously', () => {
    const result = createReqmeta().inspect(click(), context);

    expect(result).not.toBeInstanceOf(Promise);
    expect(result).toEqual({
      ok: true,
      issues: [],
      data: {
        timestamp: FIXED_NOW,
        request: { hostname: 'sho.rt', pathname: '/abc', method: 'GET' },
        client: {
          browser: { name: 'Chrome' },
          os: { name: 'Windows' },
          device: 'desktop',
          language: 'de-DE',
        },
        classification: {
          agent: 'browser',
          purpose: 'navigation',
          signals: ['document-navigation', 'user-activated-navigation'],
        },
        geo: { country: 'DE' },
        referrer: { hostname: 'mail.google.com', type: 'external' },
        campaign: { source: 'newsletter', medium: 'email' },
        channel: 'email',
      },
    });
  });

  it('fails only for fatal input', () => {
    expect(
      createReqmeta().inspect(request('https://example.com/'), { timestamp: 1.5 }).ok,
    ).toBeFalse();
    expect(createReqmeta().inspect({ url: '/relative', headers: new Headers() }).ok).toBeFalse();
  });

  it('defaults the timestamp to now', () => {
    const before = Date.now();
    const meta = data(createReqmeta().inspect(request('https://example.com/')));

    expect(meta.timestamp).toBeGreaterThanOrEqual(before);
    expect(meta.timestamp).toBeLessThanOrEqual(Date.now());
  });

  it('is deterministic and does not mutate inputs', () => {
    const engine = createReqmeta();
    const frozen = Object.freeze({ ...context, geo: Object.freeze({ ...context.geo }) });

    expect(engine.inspect(click(), frozen)).toEqual(engine.inspect(click(), frozen));
  });

  it('wires isDatacenter as evidence only', () => {
    const engine = createReqmeta({ network: { isDatacenter: (asn) => asn === 64_500 } });
    const meta = data(engine.inspect(click(), context));

    expect(meta.classification.agent).toBe('browser');
    expect(meta.classification.signals).toContain('datacenter-network');
  });
});

describe('privacy', () => {
  it('never outputs raw identifying data', async () => {
    const engine = createReqmeta({
      visitorId: { secret: SECRET, namespace: 'app' },
      privacy: { geo: 'city', versions: true, timezone: true },
      network: { isDatacenter: () => true },
    });
    const text = JSON.stringify(await engine.analyze(click(), context));

    for (const forbidden of [
      IP,
      'Mozilla',
      'session=abc',
      'Bearer',
      'secret=1',
      'frag',
      '64500',
      SECRET,
    ]) {
      expect(text).not.toContain(forbidden);
    }
  });

  it.each([
    ['none', undefined],
    ['country', { country: 'DE' }],
    ['region', { country: 'DE', region: 'DE-BE' }],
    ['city', { country: 'DE', region: 'DE-BE', city: 'Berlin' }],
  ])('geo precision %s', (geo: string, expected: unknown) => {
    const meta = data(
      createReqmeta({ privacy: { geo } as ReqmetaConfig['privacy'] }).inspect(click(), context),
    );

    expect(meta.geo).toEqual(expected);
  });

  it('adds timezone and versions only when enabled', () => {
    const meta = data(
      createReqmeta({ privacy: { timezone: true, versions: true } }).inspect(click(), context),
    );

    expect(meta.geo).toEqual({ country: 'DE', timezone: 'Europe/Berlin' });
    expect(meta.client.browser).toEqual({ name: 'Chrome', version: '131.0.0.0' });
    expect(meta.client.os).toEqual({ name: 'Windows', version: '10' });
  });

  it('switches off pathname, referrer, campaign, channel and language', () => {
    const meta = data(
      createReqmeta({
        privacy: {
          pathname: false,
          referrer: false,
          campaign: false,
          channel: false,
          language: false,
        },
      }).inspect(click(), context),
    );

    expect(meta.request).toEqual({ hostname: 'sho.rt', method: 'GET' });
    expect(meta.referrer).toBeUndefined();
    expect(meta.campaign).toBeUndefined();
    expect(meta.channel).toBeUndefined();
    expect(meta.client.language).toBeUndefined();
  });

  it('does not read the IP when nothing needs it', () => {
    const result = createReqmeta().inspect(click(), { ip: 'not-an-ip' });

    expect(result.issues).toEqual([]);
  });

  it('applies the policy to hook output', async () => {
    const engine = createReqmeta({
      hooks: { geo: () => ({ country: 'FR', region: 'FR-75', city: 'Paris' }) },
    });
    const meta = data(await engine.analyze(click(), { ip: IP }));

    expect(meta.geo).toEqual({ country: 'FR' });
  });
});

describe('analyze()', () => {
  const visitorConfig: ReqmetaConfig = { visitorId: { secret: SECRET, namespace: 'app' } };

  it('adds a visitor ID', async () => {
    const meta = data(await createReqmeta(visitorConfig).analyze(click(), context));

    expect(meta.visitorId?.id).toMatch(/^[\w-]{43}$/);
    expect(meta.visitorId?.validFrom).toBe(Date.UTC(2026, 11, 16));
  });

  it('matches the standalone generator', async () => {
    const { createVisitorId } = await import('../src/index.js');
    const standalone = await createVisitorId({ secret: SECRET, namespace: 'app' }).generate({
      timestamp: FIXED_NOW,
      tenant: 'workspace-42',
      ip: IP,
      userAgent: UA.chromeWindows,
    });
    const meta = data(await createReqmeta(visitorConfig).analyze(click(), context));

    expect(meta.visitorId).toEqual(standalone.ok ? standalone.data : undefined);
  });

  it('is inspect() plus visitor ID and hook geo, with inspect() issues as a prefix', async () => {
    const engine = createReqmeta({
      ...visitorConfig,
      hooks: { geo: () => ({ country: 'DE' }) },
      network: { isDatacenter: () => true },
    });
    const ctx = { ip: '203.0.113.7', timestamp: FIXED_NOW, tenant: '' } as RequestContext;
    const local = engine.inspect(click(), ctx);
    const full = await engine.analyze(click(), ctx);
    const rest: { -readonly [K in keyof RequestMeta]?: RequestMeta[K] } = { ...data(full) };

    delete rest.visitorId;
    delete rest.geo;

    expect(rest).toEqual(data(local));
    expect(full.issues.slice(0, local.issues.length)).toEqual([...local.issues]);
    expect(full.issues.map((issue) => issue.stage)).toEqual(['extraction', 'visitor-id']);
  });

  it('gives no visitor ID for an invalid tenant', async () => {
    const result = await createReqmeta(visitorConfig).analyze(click(), { ...context, tenant: '' });

    expect(data(result).visitorId).toBeUndefined();
    expect(result.issues).toEqual([
      { stage: 'extraction', code: 'INVALID_CONTEXT', field: 'tenant' },
      { stage: 'visitor-id', code: 'INVALID_CONTEXT', field: 'tenant' },
    ]);
  });

  it('reports a missing visitor signal', async () => {
    const result = await createReqmeta(visitorConfig).analyze(click(), { timestamp: FIXED_NOW });

    expect(data(result).visitorId).toBeUndefined();
    expect(result.issues).toEqual([
      { stage: 'visitor-id', code: 'MISSING_VISITOR_SIGNAL', field: 'ip' },
    ]);
  });

  it('fails for fatal input', async () => {
    expect(
      (await createReqmeta(visitorConfig).analyze({ url: 'x', headers: new Headers() })).ok,
    ).toBeFalse();
  });
});

describe('geo hook', () => {
  function counting(result: unknown): GeoHook & { calls: unknown[][] } {
    const calls: unknown[][] = [];
    const hook = ((...args: unknown[]) => {
      calls.push(args);

      return result;
    }) as GeoHook & { calls: unknown[][] };

    hook.calls = calls;

    return hook;
  }

  it('receives only the canonical IP and a signal', async () => {
    const hook = counting({ country: 'NL' });

    await createReqmeta({ hooks: { geo: hook } }).analyze(click(), { ip: '::ffff:203.0.113.7' });
    expect(hook.calls).toHaveLength(1);
    expect(hook.calls[0]?.[0]).toEqual({ ip: IP });
    expect(hook.calls[0]?.[1]).toBeInstanceOf(AbortSignal);
  });

  it('is skipped for trusted context geo, missing IP, geo none and inspect()', async () => {
    const hook = counting({ country: 'NL' });
    const engine = createReqmeta({ hooks: { geo: hook } });

    await engine.analyze(click(), { ip: IP, geo: { country: 'DE' } });
    await engine.analyze(click(), {});
    engine.inspect(click(), { ip: IP });
    await createReqmeta({ hooks: { geo: hook }, privacy: { geo: 'none' } }).analyze(click(), {
      ip: IP,
    });
    expect(hook.calls).toHaveLength(0);
  });

  it('runs when context geo is entirely invalid', async () => {
    const hook = counting({ country: 'NL' });
    const meta = data(
      await createReqmeta({ hooks: { geo: hook } }).analyze(click(), {
        ip: IP,
        geo: { country: 'XYZ' },
      }),
    );

    expect(meta.geo).toEqual({ country: 'NL' });
  });

  it('treats a throwing result getter as an invalid result without leaking its error', async () => {
    const hook = (() => ({
      get country(): string {
        throw new Error(`boom ${IP}`);
      },
    })) as unknown as GeoHook;
    const result = await createReqmeta({ hooks: { geo: hook } }).analyze(click(), { ip: IP });

    expect(result.issues).toEqual([
      { stage: 'enrichment', code: 'INVALID_HOOK_RESULT', capability: 'geo' },
    ]);
    expect(JSON.stringify(result)).not.toContain('boom');
  });

  it('accepts sync and async results and drops unknown fields', async () => {
    const sync = data(
      await createReqmeta({ hooks: { geo: () => ({ country: 'nl', lat: 1 }) as never } }).analyze(
        click(),
        { ip: IP },
      ),
    );
    const asyncMeta = data(
      await createReqmeta({ hooks: { geo: async () => ({ country: 'NL' }) } }).analyze(click(), {
        ip: IP,
      }),
    );

    expect(sync.geo).toEqual({ country: 'NL' });
    expect(asyncMeta.geo).toEqual({ country: 'NL' });
  });

  it.each([
    ['undefined', () => undefined, []],
    ['empty object', () => ({}), ['INVALID_HOOK_RESULT']],
    ['malformed field', () => ({ country: 'Netherlands' }), ['INVALID_HOOK_RESULT']],
    ['non-object', () => 'NL', ['INVALID_HOOK_RESULT']],
    [
      'throw',
      () => {
        throw new Error('raw details');
      },
      ['HOOK_FAILED'],
    ],
    ['reject', () => Promise.reject(new Error('raw details')), ['HOOK_FAILED']],
  ])('%s', async (_name: string, hook: GeoHook, codes: string[]) => {
    const result = await createReqmeta({ hooks: { geo: hook } }).analyze(click(), { ip: IP });

    expect(data(result).geo).toBeUndefined();
    expect(result.issues.map((issue) => issue.code)).toEqual(codes);
    expect(JSON.stringify(result)).not.toContain('raw details');

    for (const issue of result.issues) {
      expect(issue).toEqual({ stage: 'enrichment', code: issue.code, capability: 'geo' });
    }
  });
});

describe('deadline', () => {
  it('returns partial data on timeout and aborts the hook signal', async () => {
    let hookSignal: AbortSignal | undefined;
    const engine = createReqmeta({
      visitorId: { secret: SECRET, namespace: 'app' },
      timeoutMs: 10,
      hooks: {
        geo: async (_input, signal) => {
          hookSignal = signal;
          await sleep(200);

          return { country: 'NL' };
        },
      },
    });
    const started = performance.now();
    const result = await engine.analyze(click(), { ip: IP, timestamp: FIXED_NOW });

    expect(performance.now() - started).toBeLessThan(150);
    expect(data(result).geo).toBeUndefined();
    expect(data(result).visitorId).toBeDefined();
    expect(result.issues).toEqual([
      { stage: 'enrichment', code: 'DEADLINE_EXCEEDED', capability: 'geo' },
    ]);
    expect(hookSignal?.aborted).toBeTrue();
  });

  it('lets per-call timeoutMs override the config', async () => {
    const engine = createReqmeta({
      timeoutMs: 1000,
      hooks: { geo: () => sleep(200).then(() => ({ country: 'NL' })) },
    });
    const result = await engine.analyze(click(), { ip: IP }, { timeoutMs: 5 });

    expect(result.issues.map((issue) => issue.code)).toEqual(['DEADLINE_EXCEEDED']);
  });

  it('honours a caller abort', async () => {
    const controller = new AbortController();
    const engine = createReqmeta({
      hooks: { geo: () => sleep(200).then(() => ({ country: 'NL' })) },
    });
    const pending = engine.analyze(click(), { ip: IP }, { signal: controller.signal });

    controller.abort();
    expect((await pending).issues.map((issue) => issue.code)).toEqual(['ABORTED']);
  });

  it('does not call the hook with a pre-aborted signal', async () => {
    let calls = 0;
    const engine = createReqmeta({
      hooks: {
        geo: () => {
          calls += 1;

          return { country: 'NL' };
        },
      },
    });
    const result = await engine.analyze(click(), { ip: IP }, { signal: AbortSignal.abort() });

    expect(calls).toBe(0);
    expect(result.issues.map((issue) => issue.code)).toEqual(['ABORTED']);
  });

  it('never cuts visitor-ID generation', async () => {
    const controller = new AbortController();

    controller.abort();

    const engine = createReqmeta({
      visitorId: { secret: SECRET, namespace: 'app' },
      hooks: { geo: () => undefined },
    });
    const result = await engine.analyze(
      click(),
      { ip: IP },
      { signal: controller.signal, timeoutMs: 1 },
    );

    expect(data(result).visitorId).toBeDefined();
  });

  it('ignores late resolutions and rejections', async () => {
    const outcome = await runWithDeadline(
      () => sleep(30).then(() => Promise.reject(new Error('late'))),
      5,
      undefined,
    );

    expect(outcome).toEqual({ status: 'timeout' });
    await sleep(50);
  });

  it('removes its abort listener', async () => {
    const controller = new AbortController();
    let removed = 0;
    const signal = controller.signal;
    const original = signal.removeEventListener.bind(signal);

    signal.removeEventListener = ((...args: Parameters<AbortSignal['removeEventListener']>) => {
      removed += 1;
      original(...args);
    }) as AbortSignal['removeEventListener'];

    await runWithDeadline(() => 1, 1000, signal);
    expect(removed).toBe(1);
  });
});

describe('configuration', () => {
  it.each([
    [{ timeoutMs: 0 }],
    [{ timeoutMs: -1 }],
    [{ timeoutMs: Number.NaN }],
    [{ timeoutMs: 2 ** 31 }],
    [{ hooks: { geo: 'x' } }],
    [{ hooks: 'x' }],
    [{ network: { isDatacenter: 1 } }],
    [{ privacy: { geo: 'street' } }],
    [{ privacy: { versions: 'yes' } }],
    [{ visitorId: { secret: '', namespace: 'a' } }],
    [{ visitorId: { secret: 's', namespace: 'a', rotation: { intervalMs: 0 } } }],
    ['config'],
  ])('throws early for %p', (config: unknown) => {
    expect(() => createReqmeta(config as ReqmetaConfig)).toThrow();
  });

  it('rejects invalid per-call options', async () => {
    const engine = createReqmeta();

    await expect(engine.analyze(click(), {}, { timeoutMs: -1 })).rejects.toThrow(RangeError);
    await expect(engine.analyze(click(), {}, { signal: {} as AbortSignal })).rejects.toThrow(
      TypeError,
    );
  });
});

describe('privacy defaults', () => {
  it('treats explicit undefined switches as defaults', () => {
    const meta = data(
      createReqmeta({ privacy: { geo: undefined, pathname: undefined } }).inspect(click(), context),
    );

    expect(meta.geo).toEqual({ country: 'DE' });
    expect(meta.request.pathname).toBe('/abc');
  });
});
