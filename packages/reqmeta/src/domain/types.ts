// Public data types. Behaviour is defined in CONTRACT.md.

export type MaybePromise<T> = T | Promise<T>;

// ---------------------------------------------------------------- inputs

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
  /** Unix ms. Defaults to `Date.now()`, read once per call. */
  readonly timestamp?: number;
  readonly tenant?: string;
  readonly geo?: GeoLocation;
  /** Evidence only; never part of the output. */
  readonly network?: NetworkInfo;
  readonly verifiedBot?: boolean;
}

// ---------------------------------------------------------------- output

export interface RequestInfo {
  readonly hostname: string;
  readonly pathname?: string;
  readonly method?: string;
}

export interface GeoLocation {
  /** ISO 3166-1 alpha-2. */
  readonly country?: string;
  /** ISO 3166-2 subdivision, for example `DE-BE`. */
  readonly region?: string;
  readonly city?: string;
  /** IANA time zone; opt-in. */
  readonly timezone?: string;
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

export interface NameVersion {
  readonly name: string;
  readonly version?: string;
}

export interface ClientInfo {
  readonly browser?: NameVersion;
  readonly os?: NameVersion;
  readonly device?: DeviceType;
  readonly language?: string;
}

export type Agent = 'browser' | 'bot' | 'programmatic' | 'unknown';

export type BotCategory =
  'search' | 'ai-training' | 'ai-assistant' | 'preview' | 'seo' | 'monitoring' | 'other';

export type Purpose = 'navigation' | 'prefetch' | 'preview' | 'resource' | 'unknown';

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
  readonly agent: Agent;
  /** Present only when `agent` is `bot` and the bot is known. */
  readonly botCategory?: BotCategory;
  readonly purpose: Purpose;
  readonly signals: readonly ClassificationSignal[];
}

export interface VisitorId {
  /** 43-character base64url HMAC-SHA256 digest. */
  readonly id: string;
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

// ---------------------------------------------------------------- results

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

export type IssueStage = 'extraction' | 'classification' | 'enrichment' | 'visitor-id';

export interface Issue {
  readonly stage: IssueStage;
  readonly code: IssueCode;
  readonly capability?: 'geo' | 'network';
  readonly field?: IssueField;
}

export type Result<T> =
  | { readonly ok: true; readonly data: T; readonly issues: readonly Issue[] }
  | { readonly ok: false; readonly issues: readonly Issue[] };
