---
title: Vercel
description: fromVercel reads the x-vercel-ip-* headers.
---

```ts
import { createReqmeta } from '@velakit/reqmeta';
import { fromVercel } from '@velakit/reqmeta/vercel';

const meta = createReqmeta();

export async function GET(request: Request): Promise<Response> {
  const result = await meta.analyze(request, fromVercel(request));
  // ...
}
```

`fromVercel(request)` reads `x-real-ip`, `x-vercel-ip-country`, `x-vercel-ip-country-region` (combined into an ISO 3166-2 code such as `US-CA`), `x-vercel-ip-city` (URL-decoded) and `x-vercel-ip-timezone`. Coordinates are not read.

**Trust:** Vercel overwrites these headers at its edge, so they are trustworthy **only on Vercel deployments**. Anywhere else a client can send them, so do not use this adapter outside Vercel.

Vercel provides no ASN, so datacenter evidence needs your own lookup.
