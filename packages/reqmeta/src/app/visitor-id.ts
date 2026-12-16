// Standalone visitor-ID generator (CONTRACT §5).

import type { Issue, IssueField, Result, VisitorId } from '../domain/types.js';
import { isValidTimestamp, validateTenant } from '../domain/context.js';
import { normalizeIp } from '../domain/ip.js';
import { canonicalLanguageTag, isLanguageTag } from '../domain/language.js';
import { MAX_HEADER_LENGTH, MAX_TENANT_LENGTH } from '../domain/limits.js';
import { type Rotation, getRotationWindow, validateRotation } from '../domain/rotation.js';
import { isPlainObject, isPrintable } from '../domain/text.js';
import {
  VISITOR_SIGNAL_ORDER,
  type VisitorSignal,
  buildPayload,
} from '../domain/visitor-payload.js';
import { base64url, hmacSha256, importHmacKey } from './hmac.js';

export type { Rotation } from '../domain/rotation.js';
export type { VisitorSignal } from '../domain/visitor-payload.js';

export interface VisitorIdConfig {
  /** UTF-8 string or raw bytes. At least 32 random bytes recommended. */
  readonly secret: string | Uint8Array;
  /** Application namespace; IDs from different namespaces never match. */
  readonly namespace: string;
  /** Default `daily`. */
  readonly rotation?: Rotation;
  /** Default `['ip', 'userAgent']`. */
  readonly signals?: readonly VisitorSignal[];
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

const SIGNAL_FIELDS: Readonly<Record<VisitorSignal, IssueField>> = {
  ip: 'ip',
  userAgent: 'user-agent',
  language: 'language',
};

export interface ResolvedVisitorConfig {
  readonly secret: Uint8Array<ArrayBuffer>;
  readonly namespace: string;
  readonly rotation: Rotation;
  readonly signals: readonly VisitorSignal[];
}

/** Validates and copies a visitor-ID configuration. Throws on invalid configuration. */
export function resolveVisitorConfig(config: unknown): ResolvedVisitorConfig {
  if (!isPlainObject(config)) {
    throw new TypeError('reqmeta: visitorId config must be an object');
  }

  const { secret, namespace, rotation = 'daily', signals = ['ip', 'userAgent'] } = config;
  let bytes: Uint8Array<ArrayBuffer>;

  if (typeof secret === 'string') {
    bytes = new TextEncoder().encode(secret);
  } else if (secret instanceof Uint8Array) {
    bytes = new Uint8Array(secret);
  } else {
    throw new TypeError('reqmeta: visitorId.secret must be a string or Uint8Array');
  }

  if (bytes.length === 0) {
    throw new TypeError('reqmeta: visitorId.secret must not be empty');
  }

  if (
    typeof namespace !== 'string' ||
    namespace.length === 0 ||
    namespace.length > MAX_TENANT_LENGTH ||
    !isPrintable(namespace)
  ) {
    throw new TypeError(
      'reqmeta: visitorId.namespace must be a non-empty string of at most 256 characters',
    );
  }

  if (
    !Array.isArray(signals) ||
    signals.length === 0 ||
    !signals.every((signal: unknown) => VISITOR_SIGNAL_ORDER.includes(signal as VisitorSignal))
  ) {
    throw new TypeError(
      "reqmeta: visitorId.signals must be a non-empty list of 'ip', 'userAgent', 'language'",
    );
  }

  const configured = new Set(signals as VisitorSignal[]);

  return {
    secret: bytes,
    namespace,
    rotation: validateRotation(rotation),
    signals: VISITOR_SIGNAL_ORDER.filter((signal) => configured.has(signal)),
  };
}

function signalValue(
  signal: VisitorSignal,
  input: VisitorIdInput,
  issues: Issue[],
): string | undefined {
  switch (signal) {
    case 'ip': {
      if (input.ip === undefined) {
        return undefined;
      }

      const ip = normalizeIp(input.ip);

      if (ip === undefined) {
        issues.push({ stage: 'visitor-id', code: 'INVALID_IP', field: 'ip' });
      }

      return ip;
    }

    case 'userAgent': {
      // Same normalization as the engine's header snapshot: trimmed, printable.
      const ua = typeof input.userAgent === 'string' ? input.userAgent.trim() : '';

      if (ua === '') {
        return undefined;
      }

      if (!isPrintable(ua)) {
        issues.push({ stage: 'visitor-id', code: 'INVALID_HEADER', field: 'user-agent' });

        return undefined;
      }

      if (ua.length > MAX_HEADER_LENGTH) {
        issues.push({ stage: 'visitor-id', code: 'INPUT_TOO_LARGE', field: 'user-agent' });

        return undefined;
      }

      return ua;
    }

    case 'language': {
      const { language } = input;

      return typeof language === 'string' && isLanguageTag(language)
        ? canonicalLanguageTag(language)
        : undefined;
    }
  }
}

/**
 * Builds a generator bound to one configuration. The secret is copied now and imported as a
 * non-extractable key on first use.
 */
export function createVisitorIdGenerator(config: ResolvedVisitorConfig): VisitorIdGenerator {
  let keyPromise: Promise<CryptoKey> | undefined;
  const encoder = new TextEncoder();

  const getKey = (): Promise<CryptoKey> => {
    keyPromise ??= importHmacKey(config.secret).catch((error: unknown) => {
      keyPromise = undefined;
      throw error;
    });

    return keyPromise;
  };

  return {
    async generate(input) {
      const issues: Issue[] = [];

      if (!isPlainObject(input) || !isValidTimestamp(input.timestamp)) {
        return {
          ok: false,
          issues: [{ stage: 'visitor-id', code: 'INVALID_TIMESTAMP', field: 'timestamp' }],
        };
      }

      let tenant: string | undefined;

      if (input.tenant !== undefined) {
        tenant = validateTenant(input.tenant);

        // Never fall back to the shared tenant-less space: that would merge tenants.
        if (tenant === undefined) {
          issues.push({ stage: 'visitor-id', code: 'INVALID_CONTEXT', field: 'tenant' });

          return { ok: true, data: undefined, issues };
        }
      }

      const signals: [VisitorSignal, string][] = [];
      const missing: VisitorSignal[] = [];

      for (const signal of config.signals) {
        const value = signalValue(signal, input, issues);

        if (value === undefined) {
          missing.push(signal);
        } else {
          signals.push([signal, value]);
        }
      }

      if (missing.length > 0) {
        for (const signal of missing) {
          issues.push({
            stage: 'visitor-id',
            code: 'MISSING_VISITOR_SIGNAL',
            field: SIGNAL_FIELDS[signal],
          });
        }

        return { ok: true, data: undefined, issues };
      }

      const window = getRotationWindow(config.rotation, input.timestamp);

      if (!window) {
        issues.push({ stage: 'visitor-id', code: 'VISITOR_ID_FAILED', field: 'timestamp' });

        return { ok: true, data: undefined, issues };
      }

      let digest: Uint8Array;

      try {
        const payload = encoder.encode(
          buildPayload({ namespace: config.namespace, tenant, window, signals }),
        );

        digest = await hmacSha256(await getKey(), payload);
      } catch {
        issues.push({ stage: 'visitor-id', code: 'VISITOR_ID_FAILED' });

        return { ok: true, data: undefined, issues };
      }

      const id: VisitorId = {
        id: base64url(digest),
        version: 1,
        ...(window.start !== null && { validFrom: window.start }),
        ...(window.end !== null && { validUntil: window.end }),
      };

      return { ok: true, data: id, issues };
    },
  };
}

/** Creates a standalone visitor-ID generator. Throws on invalid configuration. */
export function createVisitorId(config: VisitorIdConfig): VisitorIdGenerator {
  return createVisitorIdGenerator(resolveVisitorConfig(config));
}
