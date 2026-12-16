// Geo hook execution and validation (CONTRACT §6).

import type { GeoLocation, Issue, IssueCode, MaybePromise } from '../domain/types.js';
import { validateGeo } from '../domain/context.js';
import { runWithDeadline } from './deadline.js';

export type GeoHook = (
  input: { readonly ip: string },
  signal: AbortSignal,
) => MaybePromise<GeoLocation | undefined>;

export interface GeoHookResult {
  readonly geo?: GeoLocation;
  readonly issues: readonly Issue[];
}

const OUTCOME_CODES: Readonly<Record<'failed' | 'timeout' | 'aborted', IssueCode>> = {
  failed: 'HOOK_FAILED',
  timeout: 'DEADLINE_EXCEEDED',
  aborted: 'ABORTED',
};

function enrichmentIssue(code: IssueCode): Issue {
  return { stage: 'enrichment', code, capability: 'geo' };
}

/**
 * Calls the hook with only the IP. Results are whitelisted field by field; an empty or
 * malformed result is discarded entirely.
 */
export async function runGeoHook(
  hook: GeoHook,
  ip: string,
  timeoutMs: number | undefined,
  signal: AbortSignal | undefined,
): Promise<GeoHookResult> {
  const input = Object.freeze({ ip });
  const outcome = await runWithDeadline((abort) => hook(input, abort), timeoutMs, signal);

  if (outcome.status !== 'ok') {
    return { issues: [enrichmentIssue(OUTCOME_CODES[outcome.status])] };
  }

  if (outcome.value === undefined) {
    return { issues: [] };
  }

  let validation: ReturnType<typeof validateGeo>;

  try {
    validation = validateGeo(outcome.value);
  } catch {
    // Untrusted result, for example a throwing getter: never surface its error.
    return { issues: [enrichmentIssue('INVALID_HOOK_RESULT')] };
  }

  const { geo, invalid } = validation;

  if (invalid || geo === undefined) {
    return { issues: [enrichmentIssue('INVALID_HOOK_RESULT')] };
  }

  return { geo, issues: [] };
}
