import { describe, expect, it } from 'bun:test';

import { fromCloudflare } from '../src/adapters/cloudflare.js';
import { fromNetlify } from '../src/adapters/netlify.js';
import { type NodeRequestLike, fromNode } from '../src/adapters/node.js';
import { fromVercel } from '../src/adapters/vercel.js';
import { createReqmeta } from '../src/index.js';

// Shapes follow each platform's documentation; values use documentation ranges.

describe('fromCloudflare', () => {
  const cfRequest = (cf: object | undefined, headers: Record<string, string> = {}) => ({
    headers: new Headers({ 'cf-connecting-ip': '203.0.113.7', ...headers }),
    cf,
  });

  it('maps request.cf and CF-Connecting-IP', () => {
    expect(
      fromCloudflare(
        cfRequest({
          country: 'DE',
          regionCode: 'BE',
          city: 'Berlin',
          timezone: 'Europe/Berlin',
          asn: 64_500,
          latitude: '52.52',
          longitude: '13.40',
          botManagement: { verifiedBot: false, score: 99 },
        }),
      ),
    ).toEqual({
      ip: '203.0.113.7',
      geo: { country: 'DE', region: 'DE-BE', city: 'Berlin', timezone: 'Europe/Berlin' },
      network: { asn: 64_500 },
      verifiedBot: false,
    });
  });

  it.each(['XX', 'T1'])('omits the placeholder country %s', (country: string) => {
    expect(fromCloudflare(cfRequest({ country, city: 'Somewhere' }))).toEqual({
      ip: '203.0.113.7',
    });
  });

  it('omits what Cloudflare did not provide, without throwing', () => {
    expect(fromCloudflare({ headers: new Headers() })).toEqual({});
    expect(fromCloudflare({ headers: new Headers(), cf: null })).toEqual({});
    expect(fromCloudflare(cfRequest({ asn: '64500', botManagement: null }))).toEqual({
      ip: '203.0.113.7',
    });
  });

  it('does not read X-Forwarded-For', () => {
    const request = { headers: new Headers({ 'x-forwarded-for': '198.51.100.1' }), cf: {} };

    expect(fromCloudflare(request).ip).toBeUndefined();
  });
});

describe('fromVercel', () => {
  it('maps the Vercel headers and decodes the city', () => {
    const headers = new Headers({
      'x-real-ip': '203.0.113.7',
      'x-vercel-ip-country': 'us',
      'x-vercel-ip-country-region': 'CA',
      'x-vercel-ip-city': 'San%20Jos%C3%A9',
      'x-vercel-ip-timezone': 'America/Los_Angeles',
      'x-vercel-ip-latitude': '37.33',
    });

    expect(fromVercel({ headers })).toEqual({
      ip: '203.0.113.7',
      geo: { country: 'US', region: 'US-CA', city: 'San José', timezone: 'America/Los_Angeles' },
    });
  });

  it('drops an undecodable city and tolerates missing headers', () => {
    expect(fromVercel({ headers: new Headers({ 'x-vercel-ip-city': '%E0%A4%A' }) })).toEqual({});
    expect(fromVercel({ headers: new Headers() })).toEqual({});
  });
});

describe('fromNetlify', () => {
  it('maps the function context', () => {
    expect(
      fromNetlify({
        ip: '2001:db8::7',
        geo: {
          city: 'Paris',
          country: { code: 'FR', name: 'France' },
          subdivision: { code: '75', name: 'Paris' },
          timezone: 'Europe/Paris',
          latitude: 48.85,
          longitude: 2.35,
        } as never,
      }),
    ).toEqual({
      ip: '2001:db8::7',
      geo: { country: 'FR', region: 'FR-75', city: 'Paris', timezone: 'Europe/Paris' },
    });
  });

  it('tolerates missing data', () => {
    expect(fromNetlify({})).toEqual({});
    expect(fromNetlify({ geo: { country: null, subdivision: { code: 'BE' } } })).toEqual({});
  });
});

describe('fromNode', () => {
  const nodeReq = (overrides: Partial<NodeRequestLike> = {}): NodeRequestLike => ({
    url: '/abc?utm_source=x',
    method: 'GET',
    headers: { host: 'example.com', 'user-agent': 'curl/8.11.1' },
    socket: { remoteAddress: '::ffff:192.0.2.10', encrypted: false },
    ...overrides,
  });

  it('builds a request from Host, the path and the socket', () => {
    const { request, context } = fromNode(nodeReq());

    expect(request.url).toBe('http://example.com/abc?utm_source=x');
    expect(request.method).toBe('GET');
    expect(request.headers.get('User-Agent')).toBe('curl/8.11.1');
    expect(request.headers.get('referer')).toBeNull();
    expect(context).toEqual({ ip: '::ffff:192.0.2.10' });
  });

  it('uses https for TLS sockets and joins array headers', () => {
    const { request } = fromNode(
      nodeReq({
        socket: { remoteAddress: '192.0.2.10', encrypted: true },
        headers: { host: 'example.com', 'accept-language': ['de', 'en;q=0.5'] },
      }),
    );

    expect(request.url).toBe('https://example.com/abc?utm_source=x');
    expect(request.headers.get('accept-language')).toBe('de, en;q=0.5');
  });

  it('ignores forwarding headers by default', () => {
    const { request, context } = fromNode(
      nodeReq({
        headers: {
          host: 'example.com',
          'x-forwarded-for': '198.51.100.1',
          'x-forwarded-proto': 'https',
          'x-forwarded-host': 'evil.example',
        },
      }),
    );

    expect(request.url).toBe('http://example.com/abc?utm_source=x');
    expect(context.ip).toBe('::ffff:192.0.2.10');
  });

  it('trusts exactly trustProxy hops', () => {
    const req = nodeReq({
      headers: {
        host: 'internal:8080',
        'x-forwarded-for': '198.51.100.99, 203.0.113.7, 192.0.2.1',
        'x-forwarded-proto': 'http, https',
        'x-forwarded-host': 'spoofed.example, example.com',
      },
    });

    expect(fromNode(req, { trustProxy: 1 }).context.ip).toBe('192.0.2.1');
    expect(fromNode(req, { trustProxy: 2 }).context.ip).toBe('203.0.113.7');
    expect(fromNode(req, { trustProxy: 1 }).request.url).toBe(
      'https://example.com/abc?utm_source=x',
    );
    expect(fromNode(req, { trustProxy: 9 }).context).toEqual({});
  });

  it('uses a fixed origin and never lets the target change the host', () => {
    expect(
      fromNode(nodeReq({ url: '//evil.example/x' }), { origin: 'https://example.com/ignored' })
        .request.url,
    ).toBe('https://example.com//evil.example/x');
    expect(fromNode(nodeReq({ url: 'http://evil.example/p?q=1' })).request.url).toBe(
      'http://example.com/p?q=1',
    );
  });

  it.each(['x:@evil.example', 'x:.evil.example', 'a:b', 'mailto:someone'])(
    'never lets target %p change the host',
    (url: string) => {
      const built = fromNode(nodeReq({ url })).request.url;

      expect(new URL(built).hostname).toBe('example.com');
    },
  );

  it('gives an empty URL (fatal in the engine) without a usable host', () => {
    expect(fromNode(nodeReq({ headers: {} })).request.url).toBe('');
    expect(fromNode(nodeReq({ headers: { host: 'bad host/x' } })).request.url).toBe('');
  });

  it('validates options', () => {
    expect(() => fromNode(nodeReq(), { trustProxy: -1 })).toThrow(TypeError);
    expect(() => fromNode(nodeReq(), { trustProxy: 1.5 })).toThrow(TypeError);
    expect(() => fromNode(nodeReq(), { origin: 'example.com' })).toThrow(TypeError);
    expect(() => fromNode(nodeReq(), { origin: 'ftp://example.com' })).toThrow(TypeError);
  });

  it('feeds the engine end to end', () => {
    const { request, context } = fromNode(nodeReq());
    const result = createReqmeta().inspect(request, context);

    expect(result.ok && result.data.classification.agent).toBe('programmatic');
    expect(result.ok && result.data.campaign).toEqual({ source: 'x' });
  });
});
