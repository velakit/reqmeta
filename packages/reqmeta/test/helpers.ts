import type { RequestContext, RequestLike } from '../src/domain/types.js';
import { type ExtractResult, extract } from '../src/domain/extract.js';

export const FIXED_NOW = Date.UTC(2026, 11, 16, 12, 0, 0);

export function request(
  url: string,
  headers: Record<string, string> = {},
  method?: string,
): RequestLike {
  return new Request(url, { headers, ...(method !== undefined && { method }) });
}

/** Structural request with a custom header reader and no method. */
export function structural(url: string, headers: Record<string, string> = {}): RequestLike {
  const lower = new Map(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]));

  return { url, headers: { get: (name) => lower.get(name.toLowerCase()) ?? null } };
}

export function run(
  req: RequestLike,
  context?: RequestContext,
  needIp = true,
): ExtractResult & { ok: true } {
  const result = extract(req, context, { now: () => FIXED_NOW, needIp });

  if (!result.ok) {
    throw new Error(`expected success, got ${JSON.stringify(result.issues)}`);
  }

  return result;
}
