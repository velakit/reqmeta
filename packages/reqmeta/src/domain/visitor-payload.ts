// Canonical visitor-ID payload v1 (CONTRACT §5). A JSON array in fixed order: no delimiter
// concatenation, explicit nulls, JSON escaping. Changing this format is a breaking change.

import type { RotationWindow } from './rotation.js';

export type VisitorSignal = 'ip' | 'userAgent' | 'language';

/** Canonical signal order, independent of configuration order. */
export const VISITOR_SIGNAL_ORDER: readonly VisitorSignal[] = ['ip', 'userAgent', 'language'];

export const PAYLOAD_DOMAIN = 'reqmeta:visitor';
export const PAYLOAD_VERSION = 1;

export interface PayloadInput {
  readonly namespace: string;
  readonly tenant: string | undefined;
  readonly window: RotationWindow;
  /** Signal values in canonical order. */
  readonly signals: readonly (readonly [VisitorSignal, string])[];
}

export function buildPayload(input: PayloadInput): string {
  return JSON.stringify([
    PAYLOAD_DOMAIN,
    PAYLOAD_VERSION,
    input.namespace,
    input.tenant ?? null,
    input.window.tag,
    input.window.start,
    input.window.end,
    input.signals.map(([name, value]) => [name, value]),
  ]);
}
