# Public API (draft v0.4.1)

Intended v0.1 surface. Declarations are a design target, not working code; final signatures are fixed by contract tests. All records are readonly and optional fields are omitted when unknown. Behaviour is defined in [CONTRACT.md](CONTRACT.md).

The main entry exports `createReqmeta`, `createVisitorId` and the types below. Pure helpers stay internal until a consumer needs one. Adapters are subpath exports.

## Inputs

```ts
export type MaybePromise<T> = T | Promise<T>;

export interface HeaderReader {
  get(name: string): string | null;
}

export interface RequestLike {
  readonly url: string;
  readonly headers: HeaderReader;
  readonly method?: string;
}

export interface NetworkInfo {
  readonly asn?: number;
  readonly datacenter?: boolean;
}

export interface RequestContext {
  readonly ip?: string;
  readonly timestamp?: number; // Unix ms; defaults to Date.now() read once
  readonly tenant?: string;
  readonly geo?: GeoLocation;
  readonly network?: NetworkInfo; // evidence only, never in output
  readonly verifiedBot?: boolean;
}
```

## Output

```ts
export interface RequestInfo {
  readonly hostname: string;
  readonly pathname?: string;
  readonly method?: string;
}

export interface GeoLocation {
  readonly country?: string; // ISO 3166-1 alpha-2
  readonly region?: string; // ISO 3166-2 subdivision
  readonly city?: string;
  readonly timezone?: string; // IANA, opt-in
}

export interface Referrer {
  readonly hostname: string;
  readonly type: 'internal' | 'external';
}

export interface Campaign {
  readonly source?: string;
  readonly medium?: string;
  readonly campaign?: string;
  readonly term?: string;
  readonly content?: string;
  readonly id?: string;
}

export type Channel = 'paid' | 'email' | 'social' | 'search' | 'ai' | 'referral';

export type DeviceType = 'desktop' | 'mobile' | 'tablet' | 'tv' | 'wearable' | 'console' | 'other';

export interface ClientInfo {
  readonly browser?: { readonly name: string; readonly version?: string };
  readonly os?: { readonly name: string; readonly version?: string };
  readonly device?: DeviceType;
  readonly language?: string;
}

export type BotCategory =
  'search' | 'ai-training' | 'ai-assistant' | 'preview' | 'seo' | 'monitoring' | 'other';

export type ClassificationSignal =
  | 'document-navigation'
  | 'user-activated-navigation'
  | 'non-document-destination'
  | 'head-request'
  | 'sec-purpose-prefetch'
  | 'purpose-prefetch'
  | 'known-bot-agent'
  | 'generic-bot-agent'
  | 'known-programmatic-agent'
  | 'trusted-verified-bot'
  | 'datacenter-network';

export interface Classification {
  readonly agent: 'browser' | 'bot' | 'programmatic' | 'unknown';
  readonly botCategory?: BotCategory; // only when agent === 'bot'
  readonly purpose: 'navigation' | 'prefetch' | 'preview' | 'resource' | 'unknown';
  readonly signals: readonly ClassificationSignal[];
}

export interface VisitorId {
  readonly id: string; // 43-char base64url
  readonly version: 1;
  readonly validFrom?: number;
  readonly validUntil?: number;
}

export interface RequestMeta {
  readonly timestamp: number;
  readonly request: RequestInfo;
  readonly client: ClientInfo;
  readonly classification: Classification;
  readonly visitorId?: VisitorId;
  readonly geo?: GeoLocation;
  readonly referrer?: Referrer;
  readonly campaign?: Campaign;
  readonly channel?: Channel;
}
```

## Results and issues

```ts
export type IssueCode =
  | 'INVALID_URL'
  | 'INVALID_TIMESTAMP'
  | 'INVALID_METHOD'
  | 'INVALID_IP'
  | 'INVALID_HEADER'
  | 'INVALID_CONTEXT'
  | 'INPUT_TOO_LARGE'
  | 'INVALID_HOOK_RESULT'
  | 'HOOK_FAILED'
  | 'DEADLINE_EXCEEDED'
  | 'ABORTED'
  | 'MISSING_VISITOR_SIGNAL'
  | 'VISITOR_ID_FAILED';

export type AllowedHeader =
  | 'user-agent'
  | 'referer'
  | 'accept-language'
  | 'sec-ch-ua'
  | 'sec-ch-ua-mobile'
  | 'sec-ch-ua-platform'
  | 'sec-fetch-mode'
  | 'sec-fetch-dest'
  | 'sec-fetch-site'
  | 'sec-fetch-user'
  | 'sec-purpose'
  | 'purpose';

export type IssueField =
  | 'url'
  | 'method'
  | 'timestamp'
  | 'ip'
  | 'tenant'
  | 'geo'
  | 'network'
  | 'verifiedBot'
  | 'language'
  | AllowedHeader;

export interface Issue {
  readonly stage: 'extraction' | 'classification' | 'enrichment' | 'visitor-id';
  readonly code: IssueCode;
  readonly capability?: 'geo' | 'network';
  readonly field?: IssueField;
}

export type Result<T> =
  | { readonly ok: true; readonly data: T; readonly issues: readonly Issue[] }
  | { readonly ok: false; readonly issues: readonly Issue[] };
```

## Visitor ID

```ts
export type Rotation = 'daily' | 'weekly' | 'monthly' | 'never' | { readonly intervalMs: number };
export type VisitorSignal = 'ip' | 'userAgent' | 'language';

export interface VisitorIdConfig {
  readonly secret: string | Uint8Array;
  readonly namespace: string;
  readonly rotation?: Rotation; // default 'daily'
  readonly signals?: readonly VisitorSignal[]; // default ['ip', 'userAgent']
}

export interface VisitorIdInput {
  readonly timestamp: number;
  readonly tenant?: string;
  readonly ip?: string;
  readonly userAgent?: string;
  readonly language?: string;
}

export interface VisitorIdGenerator {
  generate(input: VisitorIdInput): Promise<Result<VisitorId | undefined>>;
}

export declare function createVisitorId(config: VisitorIdConfig): VisitorIdGenerator;
```

## Geo hook, network and privacy

```ts
export type GeoHook = (
  input: { readonly ip: string },
  signal: AbortSignal,
) => MaybePromise<GeoLocation | undefined>;

export interface NetworkConfig {
  /** Synchronous; decides datacenter evidence from a trusted ASN. */
  readonly isDatacenter?: (asn: number) => boolean;
}

export interface PrivacyPolicy {
  readonly geo?: 'none' | 'country' | 'region' | 'city'; // default 'country'
  readonly versions?: boolean; // default false
  readonly timezone?: boolean; // default false
  readonly pathname?: boolean; // default true
  readonly referrer?: boolean; // default true
  readonly campaign?: boolean; // default true
  readonly channel?: boolean; // default true
  readonly language?: boolean; // default true
}
```

## Engine

```ts
export interface ReqmetaConfig {
  readonly visitorId?: VisitorIdConfig;
  readonly hooks?: { readonly geo?: GeoHook };
  readonly network?: NetworkConfig;
  readonly privacy?: PrivacyPolicy;
  readonly timeoutMs?: number; // overall geo-hook deadline
}

export interface AnalyzeOptions {
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number; // overrides config.timeoutMs
}

export interface Reqmeta {
  /** Synchronous, built-in detection only. No visitor ID, no hooks. */
  inspect(request: RequestLike, context?: RequestContext): Result<RequestMeta>;
  /** inspect() plus visitor ID and geo-hook enrichment. */
  analyze(
    request: RequestLike,
    context?: RequestContext,
    options?: AnalyzeOptions,
  ): Promise<Result<RequestMeta>>;
}

export declare function createReqmeta(config?: ReqmetaConfig): Reqmeta;
```

## Adapters (subpath exports)

```ts
// reqmeta/cloudflare
export interface CloudflareRequestLike {
  readonly headers: HeaderReader;
  readonly cf?: CloudflareProperties | null; // country, regionCode, city, timezone, asn, botManagement
}
export declare function fromCloudflare(request: CloudflareRequestLike): RequestContext;

// reqmeta/vercel
export declare function fromVercel(request: { readonly headers: HeaderReader }): RequestContext;

// reqmeta/netlify
export declare function fromNetlify(context: NetlifyContextLike): RequestContext;

// reqmeta/node
export interface NodeRequestLike {
  readonly url?: string;
  readonly method?: string;
  readonly headers: Readonly<Record<string, string | readonly string[] | undefined>>;
  readonly socket?: { readonly remoteAddress?: string; readonly encrypted?: boolean };
}
export interface FromNodeOptions {
  readonly origin?: string; // e.g. 'https://example.com'; otherwise derived
  readonly trustProxy?: number; // trusted proxy hops, default 0
}
export declare function fromNode(
  req: NodeRequestLike,
  options?: FromNodeOptions,
): { readonly request: RequestLike; readonly context: RequestContext };
```

`NetlifyContextLike` and the Cloudflare `cf` shape are structural types covering only the fields read (CONTRACT §9).

## Example consumer

```ts
import { createReqmeta } from '@velakit/reqmeta';
import { fromCloudflare } from '@velakit/reqmeta/cloudflare';

const meta = createReqmeta({
  visitorId: { secret: env.VISITOR_SECRET, namespace: 'my-app' },
  network: { isDatacenter: (asn) => DATACENTER_ASNS.has(asn) }, // your list
});

const result = await meta.analyze(request, { ...fromCloudflare(request), tenant: workspaceId });

if (result.ok) {
  await store(result.data); // the consumer owns storage and counting
}
```
