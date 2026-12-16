---
title: inspect() and analyze()
description: What each method does, and how results and issues work.
---

```text
request + trusted context
  → extract    URL, allowlisted headers, IP, campaign, referrer, language
  → classify   browser/OS/device, agent, bot category, purpose, signals, channel
  → inspect()  privacy-filtered result (sync)
  → analyze()  + visitor ID (HMAC-SHA256) + geo hook under a deadline → privacy again
```

## `inspect()`

Synchronous and cheap: no Web Crypto, no hooks. Use it when you need classification inline, for example to skip work for bots before awaiting anything.

## `analyze()`

Everything `inspect()` does, plus:

- the **visitor ID**, if `visitorId` is configured;
- the **geo hook**, if configured, geo is not `none`, the context has no valid geo and an IP is available.

`inspect()` output always equals `analyze()` output without `visitorId` and hook geo, and `inspect()`'s issues are a prefix of `analyze()`'s issues.

## Deadline

`timeoutMs` (in the config or per call) and an optional `signal` bound the geo hook only:

```ts
const result = await meta.analyze(request, context, {
  timeoutMs: 150,
  signal: AbortSignal.timeout(500),
});
```

When either fires, `analyze()` returns what it has with a `DEADLINE_EXCEEDED` or `ABORTED` issue, and the hook's own `AbortSignal` aborts. Late results are ignored. The visitor ID is computed locally and is never cut off. A hook that blocks synchronously cannot be interrupted.

## Results

```ts
type Result<T> =
  { ok: true; data: T; issues: readonly Issue[] } | { ok: false; issues: readonly Issue[] };
```

Only an unusable URL or timestamp gives `ok: false`. A bad IP, an oversized header or a failing hook gives partial data plus issues. Invalid configuration throws when you call `createReqmeta()`. See [Issues](/reference/issues/).
