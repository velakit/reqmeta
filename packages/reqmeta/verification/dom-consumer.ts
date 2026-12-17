// Type-checked without Node types (tsconfig.dom.json): catches Node-only APIs leaking into the
// public declarations. Uses the public API the way a consumer would.
import {
  type GeoHook,
  type RequestMeta,
  type Result,
  createReqmeta,
  createVisitorId,
} from '@velakit/reqmeta';
import { fromCloudflare } from '@velakit/reqmeta/cloudflare';
import { fromNetlify } from '@velakit/reqmeta/netlify';
import { type NodeRequestLike, fromNode } from '@velakit/reqmeta/node';
import { fromVercel } from '@velakit/reqmeta/vercel';

const geo: GeoHook = (input, signal) =>
  signal.aborted ? undefined : { country: input.ip ? 'DE' : 'FR' };

const meta = createReqmeta({
  visitorId: { secret: new Uint8Array(32), namespace: 'app', rotation: { intervalMs: 3_600_000 } },
  hooks: { geo },
  network: { isDatacenter: (asn) => asn === 64_500 },
  privacy: { geo: 'city', versions: true },
  timeoutMs: 100,
});

export async function consume(request: Request): Promise<string | undefined> {
  const local: Result<RequestMeta> = meta.inspect(request, { ip: '192.0.2.1' });
  const full = await meta.analyze(request, { tenant: 't' }, { signal: AbortSignal.timeout(50) });
  const id = await createVisitorId({ secret: 's', namespace: 'n' }).generate({ timestamp: 0 });

  return local.ok && full.ok && id.ok
    ? (full.data.channel ?? full.data.classification.agent)
    : undefined;
}

export function adapters(request: Request, nodeRequest: NodeRequestLike): unknown[] {
  const node = fromNode(nodeRequest, { trustProxy: 1, origin: 'https://example.com' });

  return [
    fromCloudflare(request),
    fromVercel(request),
    fromNetlify({ ip: '192.0.2.1', geo: { country: { code: 'DE' } } }),
    meta.inspect(node.request, node.context),
  ];
}
