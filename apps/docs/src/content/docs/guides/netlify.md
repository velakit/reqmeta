---
title: Netlify
description: fromNetlify reads the function context.
---

```ts
import type { Context } from '@netlify/functions';
import { createReqmeta } from '@velakit/reqmeta';
import { fromNetlify } from '@velakit/reqmeta/netlify';

const meta = createReqmeta();

export default async (request: Request, context: Context): Promise<Response> => {
  const result = await meta.analyze(request, fromNetlify(context));
  // ...
};
```

`fromNetlify(context)` reads `context.ip` and `context.geo`: country code, subdivision code (combined into an ISO 3166-2 code such as `FR-75`), city and timezone. Coordinates and postal code are not read. Netlify provides no ASN.
