---
title: Cloudflare Workers
description: fromCloudflare reads request.cf and CF-Connecting-IP.
---

```ts
import { createReqmeta } from '@velakit/reqmeta';
import { fromCloudflare } from '@velakit/reqmeta/cloudflare';

const meta = createReqmeta({
  network: { isDatacenter: (asn) => DATACENTER_ASNS.has(asn) }, // optional, your list
});

export default {
  async fetch(request: Request): Promise<Response> {
    const result = await meta.analyze(request, { ...fromCloudflare(request), tenant: 'acme' });
    // ...
  },
};
```

`fromCloudflare(request)` returns:

- `ip` from `CF-Connecting-IP`;
- `geo` from `request.cf`: `country`, `region` (`<country>-<regionCode>`, for example `DE-BE`), `city`, `timezone`. Cloudflare's placeholder countries `XX` (unknown) and `T1` (Tor) are omitted;
- `network.asn` from `request.cf.asn`;
- `verifiedBot` only when Bot Management exposes `cf.botManagement.verifiedBot` (an Enterprise feature).

Missing fields are omitted; the adapter never throws. Coordinates and other `cf` fields are not read.

**Trust:** `CF-Connecting-IP` is set by Cloudflare. In a Worker it is safe. On an origin server behind Cloudflare it is only safe when the origin cannot be reached except through Cloudflare.

CI runs the built package in workerd (the Workers runtime) through Miniflare.
