import { describe, expect, it } from 'bun:test';

import type { RequestLike } from '../src/domain/types.js';
import { extract } from '../src/domain/extract.js';
import { ALLOWED_HEADERS } from '../src/domain/headers.js';
import { FIXED_NOW, request, run, structural } from './helpers.js';

const UA = 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0';

describe('request input', () => {
  it('accepts a native Request', () => {
    const { snapshot, issues } = run(request('https://example.com/a?b=1', { 'User-Agent': UA }));

    expect(snapshot.hostname).toBe('example.com');
    expect(snapshot.pathname).toBe('/a');
    expect(snapshot.method).toBe('GET');
    expect(snapshot.headers['user-agent']).toBe(UA);
    expect(issues).toEqual([]);
  });

  it('accepts a structural request with a case-insensitive reader and no method', () => {
    const { snapshot } = run(structural('https://example.com/', { 'USER-AGENT': UA }));

    expect(snapshot.headers['user-agent']).toBe(UA);
    expect(snapshot.method).toBeUndefined();
  });

  it('reads only allowlisted headers', () => {
    const asked: string[] = [];
    const req: RequestLike = {
      url: 'https://example.com/',
      headers: {
        get: (name) => {
          asked.push(name);

          return null;
        },
      },
    };

    run(req);
    expect(asked).toEqual([...ALLOWED_HEADERS]);
    expect(asked).not.toContain('cookie');
    expect(asked).not.toContain('authorization');
    expect(asked).not.toContain('x-forwarded-for');
  });

  it('never reads the body', () => {
    let touched = false;
    const req = {
      url: 'https://example.com/',
      headers: new Headers(),
      get body(): never {
        touched = true;
        throw new Error('body read');
      },
      text(): never {
        touched = true;
        throw new Error('body read');
      },
    };

    run(req);
    expect(touched).toBeFalse();
  });

  it('does not mutate inputs', () => {
    const context = Object.freeze({
      ip: '2001:DB8::1',
      tenant: 't',
      geo: Object.freeze({ country: 'de' }),
    });
    const req = Object.freeze(structural('https://example.com/'));

    expect(() => run(req, context)).not.toThrow();
    expect(context.ip).toBe('2001:DB8::1');
  });
});

describe('URL', () => {
  it.each([
    'not a url',
    '/relative/path',
    'ftp://example.com/file',
    'data:text/plain,hi',
    'file:///etc/hosts',
    '',
  ])('fails fatally for %p', (url: string) => {
    const result = extract(structural(url), undefined, { now: () => FIXED_NOW, needIp: true });

    expect(result).toEqual({
      ok: false,
      issues: [{ stage: 'extraction', code: 'INVALID_URL', field: 'url' }],
    });
  });

  it('fails fatally for a non-string URL', () => {
    const req = { url: 42, headers: new Headers() } as unknown as RequestLike;
    const result = extract(req, undefined, { now: () => FIXED_NOW, needIp: true });

    expect(result.ok).toBeFalse();
  });

  it('rejects an oversized URL without truncating it', () => {
    const url = `https://example.com/${'a'.repeat(8200)}`;
    const result = extract(structural(url), undefined, { now: () => FIXED_NOW, needIp: true });

    expect(result).toEqual({
      ok: false,
      issues: [{ stage: 'extraction', code: 'INPUT_TOO_LARGE', field: 'url' }],
    });
  });

  it('normalizes the hostname and drops credentials, query and fragment', () => {
    const { snapshot } = run(structural('https://user:pass@EXAMPLE.com:8443/Path?q=secret#frag'));

    expect(snapshot.hostname).toBe('example.com');
    expect(snapshot.pathname).toBe('/Path');
    expect(JSON.stringify(snapshot)).not.toContain('secret');
    expect(JSON.stringify(snapshot)).not.toContain('pass');
    expect(JSON.stringify(snapshot)).not.toContain('frag');
  });
});

describe('method', () => {
  it.each([
    ['get', 'GET'],
    ['Head', 'HEAD'],
    ['patch', 'PATCH'],
    ['PROPFIND', 'PROPFIND'],
    ['customMethod', 'customMethod'],
  ])('normalizes %s', (input: string, expected: string) => {
    const req = { ...structural('https://example.com/'), method: input };

    expect(run(req).snapshot.method).toBe(expected);
  });

  it('omits an invalid method with an issue', () => {
    const req = { ...structural('https://example.com/'), method: 'GET /x' };
    const { snapshot, issues } = run(req);

    expect(snapshot.method).toBeUndefined();
    expect(issues).toEqual([{ stage: 'extraction', code: 'INVALID_METHOD', field: 'method' }]);
  });
});

describe('timestamp', () => {
  it('reads now() exactly once when absent', () => {
    let calls = 0;
    const result = extract(structural('https://example.com/'), undefined, {
      now: () => {
        calls += 1;

        return FIXED_NOW;
      },
      needIp: false,
    });

    expect(calls).toBe(1);
    expect(result.ok && result.snapshot.timestamp).toBe(FIXED_NOW);
  });

  it('uses a supplied timestamp without reading now()', () => {
    const result = extract(
      structural('https://example.com/'),
      { timestamp: 0 },
      {
        now: () => {
          throw new Error('now() called');
        },
        needIp: false,
      },
    );

    expect(result.ok && result.snapshot.timestamp).toBe(0);
  });

  it.each([1.5, Number.NaN, Infinity, 8.64e15 + 1, '1765886400000', 2 ** 53])(
    'fails fatally for %p',
    (timestamp: unknown) => {
      const result = extract(structural('https://example.com/'), { timestamp } as never, {
        now: () => FIXED_NOW,
        needIp: false,
      });

      expect(result).toEqual({
        ok: false,
        issues: [{ stage: 'extraction', code: 'INVALID_TIMESTAMP', field: 'timestamp' }],
      });
    },
  );

  it('reports both fatal issues in a fixed order', () => {
    const result = extract(
      structural('nope'),
      { timestamp: Number.NaN },
      {
        now: () => FIXED_NOW,
        needIp: false,
      },
    );

    expect(result.issues.map((issue) => issue.code)).toEqual(['INVALID_URL', 'INVALID_TIMESTAMP']);
  });
});

describe('headers', () => {
  it('omits oversized header values with an issue naming the header', () => {
    const { snapshot, issues } = run(
      request('https://example.com/', { 'User-Agent': 'a'.repeat(4097) }),
    );

    expect(snapshot.headers['user-agent']).toBeUndefined();
    expect(issues).toEqual([{ stage: 'extraction', code: 'INPUT_TOO_LARGE', field: 'user-agent' }]);
  });

  it('treats blank values as absent', () => {
    expect(
      run(structural('https://example.com/', { 'user-agent': '   ' })).snapshot.headers,
    ).toEqual({});
  });

  it('reports non-string, control-character and throwing reader values', () => {
    const values: Record<string, unknown> = { 'user-agent': 42, referer: 'a\nb' };
    const req: RequestLike = {
      url: 'https://example.com/',
      headers: {
        get: (name) => {
          if (name === 'purpose') {
            throw new Error('boom');
          }

          return (values[name] ?? null) as string | null;
        },
      },
    };
    const { issues } = run(req);

    expect(issues).toEqual([
      { stage: 'extraction', code: 'INVALID_HEADER', field: 'user-agent' },
      { stage: 'extraction', code: 'INVALID_HEADER', field: 'referer' },
      { stage: 'extraction', code: 'INVALID_HEADER', field: 'purpose' },
    ]);
  });

  it('reports a missing header reader', () => {
    const req = { url: 'https://example.com/' } as unknown as RequestLike;

    expect(run(req).issues).toEqual([{ stage: 'extraction', code: 'INVALID_HEADER' }]);
  });
});

describe('IP from context', () => {
  it('canonicalizes the trusted IP', () => {
    expect(run(structural('https://example.com/'), { ip: '::ffff:192.0.2.7' }).snapshot.ip).toBe(
      '192.0.2.7',
    );
  });

  it('omits an invalid IP with an issue', () => {
    const { snapshot, issues } = run(structural('https://example.com/'), { ip: '192.0.2.7:443' });

    expect(snapshot.ip).toBeUndefined();
    expect(issues).toEqual([{ stage: 'extraction', code: 'INVALID_IP', field: 'ip' }]);
  });

  it('ignores forwarding headers', () => {
    const req = request('https://example.com/', {
      'X-Forwarded-For': '203.0.113.5',
      'X-Real-IP': '203.0.113.6',
      Forwarded: 'for=203.0.113.7',
      'CF-Connecting-IP': '203.0.113.8',
    });

    expect(run(req).snapshot.ip).toBeUndefined();
  });

  it('does not read the IP when no feature needs it', () => {
    const { snapshot, issues } = run(structural('https://example.com/'), { ip: 'garbage' }, false);

    expect(snapshot.ip).toBeUndefined();
    expect(issues).toEqual([]);
  });

  it('treats an absent IP as no issue', () => {
    expect(run(structural('https://example.com/')).issues).toEqual([]);
  });
});

describe('context values', () => {
  it('keeps valid tenant, geo, network and verifiedBot', () => {
    const { snapshot, issues } = run(structural('https://example.com/'), {
      tenant: 'workspace-42',
      geo: { country: 'de', region: 'de-be', city: ' Berlin ', timezone: 'Europe/Berlin' },
      network: { asn: 64_500, datacenter: false },
      verifiedBot: true,
    });

    expect(issues).toEqual([]);
    expect(snapshot.tenant).toBe('workspace-42');
    expect(snapshot.geo).toEqual({
      country: 'DE',
      region: 'DE-BE',
      city: 'Berlin',
      timezone: 'Europe/Berlin',
    });
    expect(snapshot.network).toEqual({ asn: 64_500, datacenter: false });
    expect(snapshot.verifiedBot).toBeTrue();
  });

  it('drops coordinates and unknown geo fields silently', () => {
    const geo = { country: 'DE', latitude: '52.52', longitude: '13.40' };
    const { snapshot, issues } = run(structural('https://example.com/'), { geo } as never);

    expect(snapshot.geo).toEqual({ country: 'DE' });
    expect(issues).toEqual([]);
  });

  it('drops invalid fields with one issue per context value', () => {
    const { snapshot, issues } = run(structural('https://example.com/'), {
      tenant: '',
      geo: { country: 'Germany', region: 'FR-75', city: 'x'.repeat(200), timezone: '../etc' },
      network: { asn: -1, datacenter: 'yes' },
      verifiedBot: 'true',
    } as never);

    expect(snapshot.tenant).toBeUndefined();
    expect(snapshot.geo).toEqual({ region: 'FR-75' });
    expect(snapshot.network).toBeUndefined();
    expect(snapshot.verifiedBot).toBeUndefined();
    expect(issues.map((issue) => issue.field)).toEqual(['tenant', 'geo', 'network', 'verifiedBot']);
    expect(issues.every((issue) => issue.code === 'INVALID_CONTEXT')).toBeTrue();
  });

  it('drops a region that contradicts the country', () => {
    const { snapshot, issues } = run(structural('https://example.com/'), {
      geo: { country: 'DE', region: 'FR-75' },
    });

    expect(snapshot.geo).toEqual({ country: 'DE' });
    expect(issues).toEqual([{ stage: 'extraction', code: 'INVALID_CONTEXT', field: 'geo' }]);
  });
});

describe('campaign', () => {
  it('reads the UTM allowlist, first occurrence wins, empty omitted', () => {
    const url =
      'https://example.com/?utm_source=news%20letter&utm_source=second&utm_medium=&utm_campaign=spring&utm_term=shoes&utm_content=hero&utm_id=42&utm_other=x&gclid=abc';
    const { snapshot } = run(structural(url));

    expect(snapshot.campaign).toEqual({
      source: 'news letter',
      campaign: 'spring',
      term: 'shoes',
      content: 'hero',
      id: '42',
    });
  });

  it('is absent without UTM parameters', () => {
    expect(run(structural('https://example.com/?a=1')).snapshot.campaign).toBeUndefined();
  });

  it('omits oversized values with an issue', () => {
    const { snapshot, issues } = run(
      structural(`https://example.com/?utm_source=${'a'.repeat(257)}&utm_medium=email`),
    );

    expect(snapshot.campaign).toEqual({ medium: 'email' });
    expect(issues).toEqual([{ stage: 'extraction', code: 'INPUT_TOO_LARGE', field: 'url' }]);
  });
});

describe('referrer', () => {
  const ref = (referer: string): ReturnType<typeof run> =>
    run(structural('https://example.com/page', { referer }));

  it('classifies internal and external hostnames', () => {
    expect(ref('https://example.com/other').snapshot.referrer).toEqual({
      hostname: 'example.com',
      type: 'internal',
    });
    expect(ref('https://www.example.com/').snapshot.referrer).toEqual({
      hostname: 'www.example.com',
      type: 'external',
    });
    expect(ref('http://news.example.org/a?b=c').snapshot.referrer).toEqual({
      hostname: 'news.example.org',
      type: 'external',
    });
  });

  it('ignores non-HTTP referrers without an issue', () => {
    const { snapshot, issues } = ref('android-app://com.example.app/');

    expect(snapshot.referrer).toBeUndefined();
    expect(issues).toEqual([]);
  });

  it('reports an unparseable referrer', () => {
    const { snapshot, issues } = ref('not a url');

    expect(snapshot.referrer).toBeUndefined();
    expect(issues).toEqual([{ stage: 'extraction', code: 'INVALID_HEADER', field: 'referer' }]);
  });

  it('is absent without a Referer header', () => {
    expect(run(structural('https://example.com/')).snapshot.referrer).toBeUndefined();
  });
});

describe('language', () => {
  const langs = (value: string): readonly string[] =>
    run(structural('https://example.com/', { 'accept-language': value })).snapshot.languages;

  it('orders by weight and keeps header order for ties', () => {
    expect(langs('fr;q=0.5, en-us, de;q=0.8, es;q=0.8')).toEqual(['en-US', 'de', 'es', 'fr']);
  });

  it('excludes q=0 and *', () => {
    expect(langs('*, de;q=0, en;q=0.1')).toEqual(['en']);
  });

  it('skips malformed entries', () => {
    expect(langs('en;q=2, 123, de-;q=1, fr;q=abc, it;q=0.7, zh-hant-tw;q=0.6')).toEqual([
      'it',
      'zh-Hant-TW',
    ]);
  });

  it('omits the header beyond 32 entries', () => {
    const value = Array.from({ length: 33 }, () => 'en').join(',');
    const { snapshot, issues } = run(
      structural('https://example.com/', { 'accept-language': value }),
    );

    expect(snapshot.languages).toEqual([]);
    expect(issues).toEqual([
      { stage: 'extraction', code: 'INPUT_TOO_LARGE', field: 'accept-language' },
    ]);
  });
});
