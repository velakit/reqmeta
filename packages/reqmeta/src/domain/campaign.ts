// UTM campaign extraction (CONTRACT §2).

import type { Campaign, Issue } from './types.js';
import { MAX_CAMPAIGN_VALUE_LENGTH } from './limits.js';

const UTM_KEYS = ['source', 'medium', 'campaign', 'term', 'content', 'id'] as const;

/**
 * Reads the allowlisted `utm_*` parameters. First occurrence wins; empty values are omitted;
 * oversized values are omitted with an issue. Returns `undefined` when nothing is present.
 */
export function extractCampaign(params: URLSearchParams, issues: Issue[]): Campaign | undefined {
  const campaign: Partial<Record<(typeof UTM_KEYS)[number], string>> = {};
  let found = false;

  for (const key of UTM_KEYS) {
    const value = params.get(`utm_${key}`)?.trim();

    if (!value) {
      continue;
    }

    if (value.length > MAX_CAMPAIGN_VALUE_LENGTH) {
      issues.push({ stage: 'extraction', code: 'INPUT_TOO_LARGE', field: 'url' });
      continue;
    }

    campaign[key] = value;
    found = true;
  }

  return found ? campaign : undefined;
}
