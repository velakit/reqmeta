// The engine (CONTRACT §1–8): createReqmeta(), inspect() and analyze().

import type {
  GeoLocation,
  Issue,
  RequestContext,
  RequestLike,
  RequestMeta,
  Result,
  VisitorId,
} from '../domain/types.js';
import { deriveChannel } from '../domain/channel.js';
import { classify } from '../domain/classify.js';
import { type ParsedClient, parseClient } from '../domain/client.js';
import { type Snapshot, extract } from '../domain/extract.js';
import {
  type PrivacyPolicy,
  type ResolvedPrivacy,
  filterClient,
  filterGeo,
  resolvePrivacy,
} from '../domain/privacy.js';
import { isPlainObject } from '../domain/text.js';
import { type GeoHook, runGeoHook } from './geo-hook.js';
import {
  type ResolvedVisitorConfig,
  type VisitorIdConfig,
  type VisitorIdGenerator,
  createVisitorIdGenerator,
  resolveVisitorConfig,
} from './visitor-id.js';

export type { GeoHook } from './geo-hook.js';
export type { GeoPrecision, PrivacyPolicy } from '../domain/privacy.js';

export interface NetworkConfig {
  /** Synchronous; decides datacenter evidence from a trusted ASN. Your list, not ours. */
  readonly isDatacenter?: (asn: number) => boolean;
}

export interface ReqmetaConfig {
  readonly visitorId?: VisitorIdConfig;
  readonly hooks?: { readonly geo?: GeoHook };
  readonly network?: NetworkConfig;
  readonly privacy?: PrivacyPolicy;
  /** Overall geo-hook deadline in ms. Never applies to visitor-ID generation. */
  readonly timeoutMs?: number;
}

export interface AnalyzeOptions {
  readonly signal?: AbortSignal;
  /** Overrides `config.timeoutMs` for this call. */
  readonly timeoutMs?: number;
}

export interface Reqmeta {
  /** Synchronous, built-in detection only: no visitor ID, no hooks. */
  inspect(request: RequestLike, context?: RequestContext): Result<RequestMeta>;
  /** `inspect()` plus visitor ID and geo-hook enrichment. */
  analyze(
    request: RequestLike,
    context?: RequestContext,
    options?: AnalyzeOptions,
  ): Promise<Result<RequestMeta>>;
}

// setTimeout's maximum delay.
const MAX_TIMEOUT_MS = 2_147_483_647;

function validateTimeout(value: unknown, name: string): number | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value <= 0 ||
    value > MAX_TIMEOUT_MS
  ) {
    throw new RangeError(`reqmeta: ${name} must be a positive number of milliseconds`);
  }

  return value;
}

function validateFunction<T>(value: unknown, name: string): T | undefined {
  if (value !== undefined && typeof value !== 'function') {
    throw new TypeError(`reqmeta: ${name} must be a function`);
  }

  return value as T | undefined;
}

interface ResolvedConfig {
  readonly visitor: ResolvedVisitorConfig | undefined;
  readonly geoHook: GeoHook | undefined;
  readonly isDatacenter: ((asn: number) => boolean) | undefined;
  readonly privacy: ResolvedPrivacy;
  readonly timeoutMs: number | undefined;
}

function resolveConfig(config: unknown): ResolvedConfig {
  if (config === undefined) {
    return {
      visitor: undefined,
      geoHook: undefined,
      isDatacenter: undefined,
      privacy: resolvePrivacy(undefined),
      timeoutMs: undefined,
    };
  }

  if (!isPlainObject(config)) {
    throw new TypeError('reqmeta: config must be an object');
  }

  const { hooks, network } = config;

  if (hooks !== undefined && !isPlainObject(hooks)) {
    throw new TypeError('reqmeta: hooks must be an object');
  }

  if (network !== undefined && !isPlainObject(network)) {
    throw new TypeError('reqmeta: network must be an object');
  }

  return {
    visitor: config.visitorId === undefined ? undefined : resolveVisitorConfig(config.visitorId),
    geoHook: validateFunction<GeoHook>(hooks?.geo, 'hooks.geo'),
    isDatacenter: validateFunction<(asn: number) => boolean>(
      network?.isDatacenter,
      'network.isDatacenter',
    ),
    privacy: resolvePrivacy(config.privacy),
    timeoutMs: validateTimeout(config.timeoutMs, 'timeoutMs'),
  };
}

interface Analysis {
  readonly snapshot: Snapshot;
  readonly client: ParsedClient;
  readonly classification: RequestMeta['classification'];
  readonly channel: RequestMeta['channel'];
}

function buildMeta(
  analysis: Analysis,
  policy: ResolvedPrivacy,
  geo: GeoLocation | undefined,
  visitorId: VisitorId | undefined,
): RequestMeta {
  const { snapshot } = analysis;
  const filteredGeo = filterGeo(geo, policy);

  return {
    timestamp: snapshot.timestamp,
    request: {
      hostname: snapshot.hostname,
      ...(policy.pathname && { pathname: snapshot.pathname }),
      ...(snapshot.method !== undefined && { method: snapshot.method }),
    },
    client: filterClient(analysis.client, snapshot.languages[0], policy),
    classification: analysis.classification,
    ...(visitorId && { visitorId }),
    ...(filteredGeo && { geo: filteredGeo }),
    ...(policy.referrer && snapshot.referrer && { referrer: snapshot.referrer }),
    ...(policy.campaign && snapshot.campaign && { campaign: snapshot.campaign }),
    ...(policy.channel && analysis.channel && { channel: analysis.channel }),
  };
}

function validateOptions(options: unknown): { signal?: AbortSignal; timeoutMs?: number } {
  if (options === undefined) {
    return {};
  }

  if (!isPlainObject(options)) {
    throw new TypeError('reqmeta: analyze options must be an object');
  }

  const { signal } = options;

  if (
    signal !== undefined &&
    (typeof signal !== 'object' ||
      signal === null ||
      typeof (signal as AbortSignal).addEventListener !== 'function' ||
      typeof (signal as AbortSignal).aborted !== 'boolean')
  ) {
    throw new TypeError('reqmeta: options.signal must be an AbortSignal');
  }

  const timeoutMs = validateTimeout(options.timeoutMs, 'options.timeoutMs');

  return {
    ...(signal !== undefined && { signal: signal as AbortSignal }),
    ...(timeoutMs !== undefined && { timeoutMs }),
  };
}

/** Creates a configured engine. Throws on invalid configuration. */
export function createReqmeta(config?: ReqmetaConfig): Reqmeta {
  const resolved = resolveConfig(config);
  const { privacy, geoHook, visitor } = resolved;
  const generator: VisitorIdGenerator | undefined = visitor && createVisitorIdGenerator(visitor);
  const geoHookActive = geoHook !== undefined && privacy.geo !== 'none';
  const needIp = geoHookActive || (visitor?.signals.includes('ip') ?? false);
  const classifyOptions = resolved.isDatacenter ? { isDatacenter: resolved.isDatacenter } : {};

  function run(request: RequestLike, context: RequestContext | undefined): Result<Analysis> {
    const extracted = extract(request, context, { now: Date.now, needIp });

    if (!extracted.ok) {
      return extracted;
    }

    const { snapshot } = extracted;
    const issues: Issue[] = [...extracted.issues];
    const client = parseClient(snapshot.headers);
    const classification = classify(
      {
        headers: snapshot.headers,
        browserRecognized: client.browser !== undefined,
        ...(snapshot.method !== undefined && { method: snapshot.method }),
        ...(snapshot.verifiedBot !== undefined && { verifiedBot: snapshot.verifiedBot }),
        ...(snapshot.network !== undefined && { network: snapshot.network }),
      },
      classifyOptions,
      issues,
    );
    const channel = deriveChannel(snapshot.campaign, snapshot.referrer);

    return { ok: true, data: { snapshot, client, classification, channel }, issues };
  }

  return {
    inspect(request, context) {
      const result = run(request, context);

      if (!result.ok) {
        return result;
      }

      return {
        ok: true,
        data: buildMeta(result.data, privacy, result.data.snapshot.geo, undefined),
        issues: result.issues,
      };
    },

    async analyze(request, context, options) {
      const { signal, timeoutMs = resolved.timeoutMs } = validateOptions(options);
      const result = run(request, context);

      if (!result.ok) {
        return result;
      }

      const { snapshot } = result.data;
      const rawTenant = isPlainObject(context) ? context.tenant : undefined;

      const visitorPromise = generator?.generate({
        timestamp: snapshot.timestamp,
        ...(rawTenant !== undefined && { tenant: rawTenant as string }),
        ...(snapshot.ip !== undefined && { ip: snapshot.ip }),
        ...(snapshot.headers['user-agent'] !== undefined && {
          userAgent: snapshot.headers['user-agent'],
        }),
        ...(snapshot.languages[0] !== undefined && { language: snapshot.languages[0] }),
      });

      // Trusted context geo wins and skips the hook.
      const geoPromise =
        geoHookActive && snapshot.geo === undefined && snapshot.ip !== undefined
          ? runGeoHook(geoHook, snapshot.ip, timeoutMs, signal)
          : undefined;

      const [visitorResult, geoResult] = await Promise.all([visitorPromise, geoPromise]);
      const visitorId = visitorResult?.ok ? visitorResult.data : undefined;

      return {
        ok: true,
        data: buildMeta(result.data, privacy, geoResult?.geo ?? snapshot.geo, visitorId),
        issues: [...result.issues, ...(visitorResult?.issues ?? []), ...(geoResult?.issues ?? [])],
      };
    },
  };
}
