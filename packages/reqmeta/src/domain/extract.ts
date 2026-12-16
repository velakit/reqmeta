// Extraction: request + trusted context → internal snapshot (CONTRACT §1–2).
// The snapshot may hold the raw IP and user agent, so it is never returned to callers.

import type {
  Campaign,
  GeoLocation,
  Issue,
  NetworkInfo,
  Referrer,
  RequestContext,
  RequestLike,
} from './types.js';
import { extractCampaign } from './campaign.js';
import { isValidTimestamp, validateGeo, validateNetwork, validateTenant } from './context.js';
import { type HeaderSnapshot, readHeaders } from './headers.js';
import { normalizeIp } from './ip.js';
import { parseAcceptLanguage } from './language.js';
import { extractReferrer } from './referrer.js';
import { isPlainObject } from './text.js';
import { normalizeMethod, parseRequestUrl } from './url.js';

export interface Snapshot {
  readonly timestamp: number;
  readonly hostname: string;
  readonly pathname: string;
  readonly method?: string;
  readonly headers: HeaderSnapshot;
  readonly ip?: string;
  readonly tenant?: string;
  readonly geo?: GeoLocation;
  readonly network?: NetworkInfo;
  readonly verifiedBot?: boolean;
  readonly campaign?: Campaign;
  readonly referrer?: Referrer;
  /** Accepted languages in preference order. */
  readonly languages: readonly string[];
}

export interface ExtractOptions {
  /** Read once when the context has no timestamp. */
  readonly now: () => number;
  /** Whether any enabled feature needs the IP; otherwise it is not read at all. */
  readonly needIp: boolean;
}

export type ExtractResult =
  | { readonly ok: true; readonly snapshot: Snapshot; readonly issues: Issue[] }
  | { readonly ok: false; readonly issues: Issue[] };

function contextIssue(field?: Issue['field']): Issue {
  return field === undefined
    ? { stage: 'extraction', code: 'INVALID_CONTEXT' }
    : { stage: 'extraction', code: 'INVALID_CONTEXT', field };
}

export function extract(
  request: RequestLike,
  context: RequestContext | undefined,
  options: ExtractOptions,
): ExtractResult {
  const fatal: Issue[] = [];
  const issues: Issue[] = [];
  const req: Readonly<Record<string, unknown>> = isPlainObject(request) ? request : {};
  const ctx: Readonly<Record<string, unknown>> = isPlainObject(context) ? context : {};

  if (context !== undefined && !isPlainObject(context)) {
    issues.push(contextIssue());
  }

  // Native Request properties are prototype getters: read them directly, never spread.
  const urlResult = parseRequestUrl(req.url);

  if (!urlResult.ok) {
    fatal.push({ stage: 'extraction', code: urlResult.code, field: 'url' });
  }

  const timestamp = ctx.timestamp === undefined ? options.now() : ctx.timestamp;

  if (!isValidTimestamp(timestamp)) {
    fatal.push({ stage: 'extraction', code: 'INVALID_TIMESTAMP', field: 'timestamp' });
  }

  if (!urlResult.ok || !isValidTimestamp(timestamp)) {
    return { ok: false, issues: fatal };
  }

  const { url } = urlResult;
  const methodResult = normalizeMethod(req.method);

  if (!methodResult.ok) {
    issues.push({ stage: 'extraction', code: 'INVALID_METHOD', field: 'method' });
  }

  const headers = readHeaders(req.headers, issues);

  let ip: string | undefined;

  if (options.needIp && ctx.ip !== undefined) {
    ip = normalizeIp(ctx.ip);

    if (ip === undefined) {
      issues.push({ stage: 'extraction', code: 'INVALID_IP', field: 'ip' });
    }
  }

  let tenant: string | undefined;

  if (ctx.tenant !== undefined) {
    tenant = validateTenant(ctx.tenant);

    if (tenant === undefined) {
      issues.push(contextIssue('tenant'));
    }
  }

  let geo: GeoLocation | undefined;

  if (ctx.geo !== undefined) {
    const result = validateGeo(ctx.geo);

    geo = result.geo;

    if (result.invalid) {
      issues.push(contextIssue('geo'));
    }
  }

  let network: NetworkInfo | undefined;

  if (ctx.network !== undefined) {
    const result = validateNetwork(ctx.network);

    network = result.network;

    if (result.invalid) {
      issues.push(contextIssue('network'));
    }
  }

  let verifiedBot: boolean | undefined;

  if (ctx.verifiedBot !== undefined) {
    if (typeof ctx.verifiedBot === 'boolean') {
      verifiedBot = ctx.verifiedBot;
    } else {
      issues.push(contextIssue('verifiedBot'));
    }
  }

  const campaign = extractCampaign(url.searchParams, issues);
  const referrer = extractReferrer(headers.referer, url.hostname, issues);
  const languages = parseAcceptLanguage(headers['accept-language'], issues);

  const snapshot: Snapshot = {
    timestamp,
    hostname: url.hostname,
    pathname: url.pathname,
    headers,
    languages,
    ...(methodResult.ok && methodResult.method !== undefined && { method: methodResult.method }),
    ...(ip !== undefined && { ip }),
    ...(tenant !== undefined && { tenant }),
    ...(geo !== undefined && { geo }),
    ...(network !== undefined && { network }),
    ...(verifiedBot !== undefined && { verifiedBot }),
    ...(campaign !== undefined && { campaign }),
    ...(referrer !== undefined && { referrer }),
  };

  return { ok: true, snapshot, issues };
}
