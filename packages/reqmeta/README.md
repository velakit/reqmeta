# reqmeta

Privacy-first request metadata for server-side TypeScript. Turn an incoming HTTP request plus context you trust into clean analytics data.

> **Unreleased.** v0.1 is implemented and tested but not yet published to npm.

- **Request:** host, path and method; UTM campaign; referrer hostname; preferred language.
- **Client:** basic browser, OS and device class.
- **Classification with evidence:** who sent the request (browser, bot, script) and why (navigation, prefetch, preview, resource). Bots fall into categories: search, AI crawler, AI assistant, link preview, SEO, monitoring.
- **Channel:** paid, email, social, search, AI or referral.
- **Visitor ID (opt-in):** HMAC-SHA256 of IP and user agent, rotating daily by default, scoped per app and tenant.
- **Adapters:** Cloudflare, Vercel, Netlify and Node.js (`node:http`, Express, Fastify, Nest).
- **Zero runtime dependencies,** Web APIs only. Tested on Node.js 22+, Bun and Cloudflare Workers. Geo databases are your choice and never bundled.

```ts
import { createReqmeta } from '@velakit/reqmeta';
import { fromCloudflare } from '@velakit/reqmeta/cloudflare';

const meta = createReqmeta({ visitorId: { secret: env.VISITOR_SECRET, namespace: 'my-app' } });

const result = await meta.analyze(request, fromCloudflare(request));

if (result.ok) {
  await store(result.data); // { request, client, classification, visitorId, geo, referrer, campaign, channel }
}
```

The output never contains the raw IP, user agent, query string, cookies or network data. reqmeta does not store, count, deduplicate or track sessions; that stays with your application.

Docs: https://velakit.github.io/reqmeta/

## License

MIT
