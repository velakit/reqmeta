---
title: Quickstart
description: Turn one request into privacy-filtered metadata.
---

```ts
import { createReqmeta } from '@velakit/reqmeta';
import { fromCloudflare } from '@velakit/reqmeta/cloudflare';

// Create once, at module scope. Invalid configuration throws here.
const meta = createReqmeta({
  visitorId: { secret: env.VISITOR_SECRET, namespace: 'my-app' }, // optional
});

export default {
  async fetch(request: Request): Promise<Response> {
    const result = await meta.analyze(request, fromCloudflare(request));

    if (result.ok) {
      await store(result.data); // your storage, your counting
    }

    return new Response('ok');
  },
};
```

`result.data` looks like this:

```json
{
  "timestamp": 1797422400000,
  "request": { "hostname": "sho.rt", "pathname": "/abc", "method": "GET" },
  "client": {
    "browser": { "name": "Chrome" },
    "os": { "name": "Windows" },
    "device": "desktop",
    "language": "de-DE"
  },
  "classification": {
    "agent": "browser",
    "purpose": "navigation",
    "signals": ["document-navigation", "user-activated-navigation"]
  },
  "visitorId": {
    "id": "<43 base64url characters>",
    "version": 1,
    "validFrom": 1797379200000,
    "validUntil": 1797465600000
  },
  "geo": { "country": "DE" },
  "referrer": { "hostname": "mail.google.com", "type": "external" },
  "campaign": { "source": "newsletter", "medium": "email" },
  "channel": "email"
}
```

No IP address, user agent, query string, city or network data appears in it by default.

## Two methods

- `inspect(request, context?)` is synchronous: built-in parsing and classification only.
- `analyze(request, context?, options?)` is async: `inspect()` plus the visitor ID and the optional geo hook.

Both return a [`Result`](/reference/issues/): `ok: false` only when the URL or timestamp is unusable; everything else comes back as partial data plus `issues`.

## Not on Cloudflare?

Pass the trusted values yourself, or use the adapter for your platform: [Vercel](/guides/vercel/), [Netlify](/guides/netlify/), [Node.js](/guides/node/), or the [Bun, Deno and Hono recipes](/guides/other-runtimes/). Read [Trusted context](/concepts/trusted-context/) first.
