// Evidence-based classification (CONTRACT §3): who sent the request (agent, botCategory) and
// why (purpose), with the evidence (signals). Never discards or counts requests.

import type {
  Agent,
  BotCategory,
  Classification,
  ClassificationSignal,
  Issue,
  NetworkInfo,
  Purpose,
} from './types.js';
import type { HeaderSnapshot } from './headers.js';
import { matchAgent } from './agents.js';

const SIGNAL_ORDER: readonly ClassificationSignal[] = [
  'document-navigation',
  'user-activated-navigation',
  'non-document-destination',
  'head-request',
  'sec-purpose-prefetch',
  'purpose-prefetch',
  'known-bot-agent',
  'generic-bot-agent',
  'known-programmatic-agent',
  'trusted-verified-bot',
  'datacenter-network',
];

const NAVIGATION_DESTINATIONS = new Set(['document', 'iframe', 'frame']);

export interface ClassifyInput {
  readonly headers: HeaderSnapshot;
  readonly method?: string;
  readonly verifiedBot?: boolean;
  readonly network?: NetworkInfo;
  /** Whether the client parser recognized a browser. */
  readonly browserRecognized: boolean;
}

export interface ClassifyOptions {
  readonly isDatacenter?: (asn: number) => boolean;
}

function isDatacenterNetwork(
  network: NetworkInfo | undefined,
  options: ClassifyOptions,
  issues: Issue[],
): boolean {
  if (network?.datacenter !== undefined) {
    return network.datacenter;
  }

  if (network?.asn === undefined || options.isDatacenter === undefined) {
    return false;
  }

  try {
    return options.isDatacenter(network.asn) === true;
  } catch {
    issues.push({
      stage: 'classification',
      code: 'HOOK_FAILED',
      capability: 'network',
      field: 'network',
    });

    return false;
  }
}

function hasToken(value: string | undefined, token: string): boolean {
  return (
    value
      ?.toLowerCase()
      .split(/[\s,;]+/)
      .includes(token) ?? false
  );
}

export function classify(
  input: ClassifyInput,
  options: ClassifyOptions,
  issues: Issue[],
): Classification {
  const signals = new Set<ClassificationSignal>();
  const { headers } = input;
  const match = matchAgent(headers['user-agent'] ?? '');

  // Agent.
  let agent: Agent = 'unknown';
  let botCategory: BotCategory | undefined;

  if (input.verifiedBot === true) {
    signals.add('trusted-verified-bot');
    agent = 'bot';
  }

  if (match?.kind === 'bot') {
    signals.add('known-bot-agent');
    agent = 'bot';
    botCategory = match.category;
  } else if (match?.kind === 'programmatic') {
    signals.add('known-programmatic-agent');

    if (agent !== 'bot') {
      agent = 'programmatic';
    }
  } else if (match?.kind === 'generic-bot') {
    signals.add('generic-bot-agent');
    agent = 'bot';
  }

  if (agent === 'unknown' && input.browserRecognized) {
    agent = 'browser';
  }

  if (isDatacenterNetwork(input.network, options, issues)) {
    signals.add('datacenter-network');
  }

  // Purpose evidence.
  if (input.method === 'HEAD') {
    signals.add('head-request');
  }

  if (hasToken(headers['sec-purpose'], 'prefetch')) {
    signals.add('sec-purpose-prefetch');
  }

  if (hasToken(headers.purpose, 'prefetch')) {
    signals.add('purpose-prefetch');
  }

  const mode = headers['sec-fetch-mode']?.toLowerCase();
  const destination = headers['sec-fetch-dest']?.toLowerCase();

  if (
    mode === 'navigate' &&
    destination !== undefined &&
    NAVIGATION_DESTINATIONS.has(destination)
  ) {
    signals.add('document-navigation');

    if (headers['sec-fetch-user'] === '?1') {
      signals.add('user-activated-navigation');
    }
  } else if (destination !== undefined && !NAVIGATION_DESTINATIONS.has(destination)) {
    signals.add('non-document-destination');
  }

  let purpose: Purpose = 'unknown';

  if (botCategory === 'preview') {
    purpose = 'preview';
  } else if (signals.has('sec-purpose-prefetch') || signals.has('purpose-prefetch')) {
    purpose = 'prefetch';
  } else if (signals.has('document-navigation')) {
    purpose = 'navigation';
  } else if (signals.has('non-document-destination')) {
    purpose = 'resource';
  }

  return {
    agent,
    ...(botCategory && { botCategory }),
    purpose,
    signals: SIGNAL_ORDER.filter((signal) => signals.has(signal)),
  };
}
