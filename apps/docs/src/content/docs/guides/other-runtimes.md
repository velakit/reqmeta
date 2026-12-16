---
title: Bun, Deno and Hono
description: These already hand you a Web Request; only the IP lookup differs.
---

No adapter is needed: pass the `Request` and the platform's client IP.

## Bun

```ts
Bun.serve({
  async fetch(request, server) {
    const result = await meta.analyze(request, { ip: server.requestIP(request)?.address });
    // ...
  },
});
```

## Deno

```ts
Deno.serve(async (request, info) => {
  const result = await meta.analyze(request, { ip: info.remoteAddr.hostname });
  // ...
});
```

## Hono

`c.req.raw` is the Web `Request`. On Cloudflare Workers use the adapter; elsewhere use Hono's `getConnInfo` helper for your runtime:

```ts
app.get('/:slug', async (c) => {
  const result = await meta.analyze(c.req.raw, fromCloudflare(c.req.raw)); // Workers
  // ...
});
```

Behind a reverse proxy, these socket addresses are the proxy's. Resolve the client IP from your proxy's header only when the proxy overwrites it and the server is unreachable around it.
