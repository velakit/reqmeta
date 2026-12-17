---
title: Node.js, Express, Fastify, Nest
description: fromNode converts an IncomingMessage and resolves the client IP explicitly.
---

`node:http` hands you an `IncomingMessage`, not a Web `Request`: headers are a plain object and the URL is relative. `fromNode` converts it.

```ts
import express from 'express';
import { createReqmeta } from '@velakit/reqmeta';
import { fromNode } from '@velakit/reqmeta/node';

const meta = createReqmeta();
const app = express();

app.get('/:slug', async (req, res) => {
  const { request, context } = fromNode(req, { origin: 'https://sho.rt', trustProxy: 1 });
  const result = await meta.analyze(request, { ...context, tenant: 'acme' });
  // ...
});
```

With Fastify pass `request.raw`; with Nest (Express platform) pass the injected `@Req()`.

## Options

- `origin`: your public origin, for example `https://sho.rt`. Recommended. Without it the origin comes from the `Host` header (client-controlled) and the socket's TLS state.
- `trustProxy`: how many proxies you run in front of this server. Default `0`: `X-Forwarded-*` headers are ignored and the IP is the socket address.

With `trustProxy: n`, the client IP is the `n`-th address from the right of `X-Forwarded-For` plus the socket address. Fewer entries than that gives no IP. Protocol and host come from the entry the outermost trusted proxy wrote in `X-Forwarded-Proto` and `X-Forwarded-Host`.

**Trust:** only set `trustProxy` when the server is unreachable except through exactly those proxies. Otherwise clients can choose their IP.
