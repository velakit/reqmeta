# Public API (draft v0.3)

Intended v0.1 surface. Declarations are a design target, not working code; final signatures are fixed by contract tests. All records are readonly and optional fields are omitted when unknown. Behaviour is defined in [CONTRACT.md](CONTRACT.md).

## Inputs

```ts
export type MaybePromise<T> = T | Promise<T>;

export interface HeaderReader {
  get(name: string): string | null;
}

export interface AnalyticsRequest {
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

export type DeviceType = 'desktop' | 'mobile' | 'tablet' | 'tv' | 'wearable' | 'console' | 'other';

export interface ClientInfo {
  readonly browser?: { readonly name: string; readonly version?: string };
  readonly os?: { readonly name: string; readonly version?: string };
  readonly device?: DeviceType;
  readonly language?: string;
}

export type ClassificationSignal =
  | 'document-navigation'
  | 'user-activated-navigation'
  | 'non-document-destination'
  | 'head-request'
  | 'sec-purpose-prefetch'
  | 'purpose-prefetch'
  | 'known-crawler-agent'
  | 'known-preview-agent'
  | 'known-programmatic-agent'
  | 'trusted-verified-bot'
  | 'datacenter-network'
  | 'hook-bot';

export interface Classification {
  readonly agent: 'browser' | 'bot' | 'programmatic' | 'unknown';
  readonly purpose: 'navigation' | 'prefetch' | 'preview' | 'resource' | 'unknown';
  readonly signals: readonly ClassificationSignal[];
}

export interface VisitorId {
  readonly id: string; // 43-char base64url
  readonly version: 1;
  readonly validFrom?: number;
  readonly validUntil?: number;
}

export interface AnalyticsData {
  readonly timestamp: number;
  readonly request: RequestInfo;
  readonly client: ClientInfo;
  readonly classification: Classification;
  readonly visitorId?: VisitorId;
  readonly geo?: GeoLocation;
  readonly referrer?: Referrer;
  readonly campaign?: Campaign;
}
```

## Results and issues

```ts
export type IssueCode =
  | 'INVALID_URL'
  | 'INVALID_TIMESTAMP'
  | 'INVALID_IP'
  | 'INVALID_HEADER'
  | 'INPUT_TOO_LARGE'
  | 'INVALID_HOOK_RESULT'
  | 'HOOK_FAILED'
  | 'DEADLINE_EXCEEDED'
  | 'ABORTED'
  | 'MISSING_VISITOR_SIGNAL'
  | 'VISITOR_ID_FAILED';

export interface Issue {
  readonly stage: 'extraction' | 'classification' | 'enrichment' | 'visitor-id';
  readonly code: IssueCode;
  readonly capability?: 'geo' | 'client' | 'bot';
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

## Hooks and privacy

```ts
export interface ClientHints {
  readonly brands?: readonly { readonly brand: string; readonly version: string }[];
  readonly platform?: string;
  readonly mobile?: boolean;
}

export interface Hooks {
  readonly geo?: (
    input: { readonly ip?: string },
    signal: AbortSignal,
  ) => MaybePromise<GeoLocation | undefined>;
  readonly client?: (
    input: { readonly userAgent?: string; readonly hints?: ClientHints },
    signal: AbortSignal,
  ) => MaybePromise<Omit<ClientInfo, 'language'> | undefined>;
  readonly bot?: (
    input: { readonly userAgent?: string; readonly method?: string },
    signal: AbortSignal,
  ) => MaybePromise<{ readonly bot: boolean; readonly kind?: 'crawler' | 'preview' } | undefined>;
}

export interface PrivacyPolicy {
  readonly geo?: 'none' | 'country' | 'region' | 'city'; // default 'country'
  readonly versions?: boolean; // default false
  readonly timezone?: boolean; // default false
  readonly pathname?: boolean; // default true
  readonly referrer?: boolean; // default true
  readonly campaign?: boolean; // default true
  readonly language?: boolean; // default true
}
```

## Engine

```ts
export interface AnalyticsConfig {
  readonly visitorId?: VisitorIdConfig;
  readonly hooks?: Hooks;
  readonly privacy?: PrivacyPolicy;
  readonly timeoutMs?: number; // overall hook deadline
}

export interface AnalyzeOptions {
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number; // overrides config.timeoutMs
}

export interface Analytics {
  /** Synchronous, built-in detection only. No visitor ID, no hooks. */
  local(request: AnalyticsRequest, context?: RequestContext): Result<AnalyticsData>;
  /** local() plus visitor ID and hook refinements. */
  analyze(
    request: AnalyticsRequest,
    context?: RequestContext,
    options?: AnalyzeOptions,
  ): Promise<Result<AnalyticsData>>;
}

export declare function createAnalytics(config?: AnalyticsConfig): Analytics;
```

Pure helpers (exported once contract-tested): `parseClient`, `classify`, `normalizeIp`, `extractCampaign`, `extractReferrer`, `parseAcceptLanguage`, `getRotationWindow`.

Subpath `reqmeta/cloudflare` (milestone 5): `fromCloudflare(request)` → `RequestContext` built from `request.cf` and `CF-Connecting-IP` (country, region, city, ASN; `verifiedBot` only when Bot Management exposes it).

## Example consumer

```ts
import { createAnalytics } from 'reqmeta';

const analytics = createAnalytics({
  visitorId: { secret: env.VISITOR_SECRET, namespace: 'shortener' },
  privacy: { geo: 'country' },
  timeoutMs: 150,
});

const result = await analytics.analyze(request, { ip, tenant: workspaceId });

if (result.ok) {
  await store({ ...result.data, linkId }); // consumer owns storage and counting
}
```
