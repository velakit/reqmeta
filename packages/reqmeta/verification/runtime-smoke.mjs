// Imports the built package by name, the way a consumer would, and runs the engine end to end.
import { createReqmeta, createVisitorId } from '@velakit/reqmeta';
import { fromCloudflare } from '@velakit/reqmeta/cloudflare';
import { fromNetlify } from '@velakit/reqmeta/netlify';
import { fromNode } from '@velakit/reqmeta/node';
import { fromVercel } from '@velakit/reqmeta/vercel';

const fail = (message) => {
  throw new Error(`runtime smoke: ${message}`);
};

const engine = createReqmeta({
  visitorId: { secret: 'smoke-test-secret-0123456789abcdef', namespace: 'smoke' },
  hooks: { geo: async () => ({ country: 'NL', city: 'Amsterdam' }) },
  timeoutMs: 1000,
});
const request = new Request('https://example.com/a?utm_medium=cpc', {
  headers: {
    'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    referer: 'https://www.bing.com/',
  },
});
const result = await engine.analyze(request, { ip: '192.0.2.1', timestamp: 0 });

if (!result.ok) fail(JSON.stringify(result.issues));

const { data } = result;

if (data.classification.agent !== 'bot' || data.classification.botCategory !== 'search')
  fail('classification');

if (data.channel !== 'paid') fail('channel');

if (data.geo?.country !== 'NL' || data.geo.city !== undefined) fail('geo/privacy');

if (!/^[\w-]{43}$/.test(data.visitorId?.id ?? '')) fail('visitor ID');

if (JSON.stringify(result).includes('192.0.2.1')) fail('raw IP leaked');

const local = engine.inspect(request, { timestamp: 0 });

if (!local.ok || local.data.visitorId !== undefined) fail('inspect');

const id = await createVisitorId({ secret: 's', namespace: 'n', signals: ['ip'] }).generate({
  timestamp: 0,
  ip: '192.0.2.1',
});

if (!id.ok || id.data?.id.length !== 43) fail('standalone visitor ID');

const headers = new Headers({ 'cf-connecting-ip': '192.0.2.1', 'x-real-ip': '192.0.2.1' });

if (fromCloudflare({ headers, cf: { country: 'DE' } }).geo?.country !== 'DE')
  fail('cloudflare adapter');

if (fromVercel({ headers }).ip !== '192.0.2.1') fail('vercel adapter');

if (fromNetlify({ ip: '192.0.2.1' }).ip !== '192.0.2.1') fail('netlify adapter');

const node = fromNode({
  url: '/',
  headers: { host: 'example.com' },
  socket: { remoteAddress: '192.0.2.1' },
});

if (!engine.inspect(node.request, node.context).ok) fail('node adapter');

console.log('runtime smoke ok');
