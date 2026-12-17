---
title: API
description: The public surface of reqmeta v0.1.
---

## `createReqmeta(config?)`

```ts
interface ReqmetaConfig {
  visitorId?: VisitorIdConfig;
  hooks?: { geo?: GeoHook };
  network?: { isDatacenter?: (asn: number) => boolean };
  privacy?: PrivacyPolicy;
  timeoutMs?: number; // geo-hook deadline
}

interface Reqmeta {
  inspect(request: RequestLike, context?: RequestContext): Result<RequestMeta>;
  analyze(
    request: RequestLike,
    context?: RequestContext,
    options?: AnalyzeOptions,
  ): Promise<Result<RequestMeta>>;
}

interface AnalyzeOptions {
  signal?: AbortSignal;
  timeoutMs?: number; // overrides config.timeoutMs
}

type GeoHook = (
  input: { ip: string },
  signal: AbortSignal,
) => GeoLocation | undefined | Promise<GeoLocation | undefined>;
```

## Inputs

```ts
interface RequestLike {
  url: string; // absolute http(s)
  headers: { get(name: string): string | null };
  method?: string;
}

interface RequestContext {
  ip?: string;
  timestamp?: number; // Unix ms, default Date.now()
  tenant?: string;
  geo?: GeoLocation;
  network?: { asn?: number; datacenter?: boolean };
  verifiedBot?: boolean;
}
```

A native `Request` is a `RequestLike`.

## Output

```ts
interface RequestMeta {
  timestamp: number;
  request: { hostname: string; pathname?: string; method?: string };
  client: {
    browser?: { name: string; version?: string };
    os?: { name: string; version?: string };
    device?: 'desktop' | 'mobile' | 'tablet' | 'tv' | 'wearable' | 'console' | 'other';
    language?: string;
  };
  classification: Classification; // see Concepts → Classification
  visitorId?: { id: string; version: 1; validFrom?: number; validUntil?: number };
  geo?: { country?: string; region?: string; city?: string; timezone?: string };
  referrer?: { hostname: string; type: 'internal' | 'external' };
  campaign?: {
    source?: string;
    medium?: string;
    campaign?: string;
    term?: string;
    content?: string;
    id?: string;
  };
  channel?: 'paid' | 'email' | 'social' | 'search' | 'ai' | 'referral';
}
```

All output is plain JSON. Absent fields are omitted, never `null`.

## `createVisitorId(config)`

```ts
interface VisitorIdConfig {
  secret: string | Uint8Array;
  namespace: string;
  rotation?: 'daily' | 'weekly' | 'monthly' | 'never' | { intervalMs: number };
  signals?: readonly ('ip' | 'userAgent' | 'language')[];
}

interface VisitorIdGenerator {
  generate(input: {
    timestamp: number;
    tenant?: string;
    ip?: string;
    userAgent?: string;
    language?: string;
  }): Promise<Result<VisitorId | undefined>>;
}
```

## Adapters

```ts
import { fromCloudflare } from '@velakit/reqmeta/cloudflare'; // (request) => RequestContext
import { fromVercel } from '@velakit/reqmeta/vercel'; //         (request) => RequestContext
import { fromNetlify } from '@velakit/reqmeta/netlify'; //       (context) => RequestContext
import { fromNode } from '@velakit/reqmeta/node'; // (req, { origin?, trustProxy? }) => { request, context }
```

The authoritative behaviour is [CONTRACT.md](https://github.com/velakit/reqmeta/blob/main/packages/reqmeta/CONTRACT.md) in the repository.
