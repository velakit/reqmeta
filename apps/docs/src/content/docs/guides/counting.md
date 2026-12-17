---
title: Counting clicks
description: A recipe for deciding what to count. reqmeta reports; you decide.
---

reqmeta never drops or counts requests. This recipe shows one way to turn its evidence into a "count this click?" decision, for example in a link shortener.

```ts
import type { RequestMeta } from '@velakit/reqmeta';

interface Click {
  meta: RequestMeta;
  linkId: string;
  sentAt?: number; // when your email containing the link went out, if known
}

export function countable({ meta, sentAt }: Click): boolean {
  const { agent, purpose, signals } = meta.classification;

  if (agent === 'bot' || agent === 'programmatic') return false; // crawlers, previews, scripts
  if (purpose === 'prefetch' || purpose === 'preview') return false;

  // Email security scanners: datacenter network plus a click within seconds of sending.
  const fast = sentAt !== undefined && meta.timestamp - sentAt < 10_000;

  if (signals.includes('datacenter-network') && fast) return false;

  return true;
}
```

Adjust it to your traffic:

- **AI assistants.** `botCategory: 'ai-assistant'` (ChatGPT-User, Claude-User, …) is a fetch a person asked for. You may want to count it separately rather than drop it.
- **HEAD requests** (`head-request` signal) are often link checkers. Count them only if your redirect logic treats them like GET.
- **Deduplication.** Count unique visitors per link and window with `visitorId.id`, remembering it identifies a signal combination, not a person.

Store the evidence (`classification`, `channel`) with each event, so you can change the rule later without losing data.
