import { describe, expect, it } from 'bun:test';

import type { HeaderSnapshot } from '../src/domain/headers.js';
import type { Issue, NetworkInfo } from '../src/domain/types.js';
import { matchAgent } from '../src/domain/agents.js';
import { type ClassifyOptions, classify } from '../src/domain/classify.js';
import { parseClient } from '../src/domain/client.js';
import {
  BOT_UAS as BOT,
  BROWSER_UAS as UA,
  PROGRAMMATIC_UAS as PROG,
} from './fixtures/user-agents.js';

interface Input {
  headers?: HeaderSnapshot;
  method?: string;
  verifiedBot?: boolean;
  network?: NetworkInfo;
}

function run(
  input: Input,
  options: ClassifyOptions = {},
): ReturnType<typeof classify> & { issues: Issue[] } {
  const issues: Issue[] = [];
  const headers = input.headers ?? {};
  const result = classify(
    {
      headers,
      ...(input.method !== undefined && { method: input.method }),
      ...(input.verifiedBot !== undefined && { verifiedBot: input.verifiedBot }),
      ...(input.network !== undefined && { network: input.network }),
      browserRecognized: parseClient(headers).browser !== undefined,
    },
    options,
    issues,
  );

  return { ...result, issues };
}

const navigate: HeaderSnapshot = {
  'user-agent': UA.chromeWindows,
  'sec-fetch-mode': 'navigate',
  'sec-fetch-dest': 'document',
  'sec-fetch-site': 'cross-site',
  'sec-fetch-user': '?1',
};

describe('bot categories', () => {
  it.each([
    [BOT.googlebot, 'search'],
    [BOT.googlebotSmartphone, 'search'],
    [BOT.bingbot, 'search'],
    [BOT.applebot, 'search'],
    [BOT.gptbot, 'ai-training'],
    [BOT.oaiSearchBot, 'ai-training'],
    [BOT.claudeBot, 'ai-training'],
    [BOT.perplexityBot, 'ai-training'],
    [BOT.ccbot, 'ai-training'],
    [BOT.chatgptUser, 'ai-assistant'],
    [BOT.claudeUser, 'ai-assistant'],
    [BOT.perplexityUser, 'ai-assistant'],
    [BOT.facebook, 'preview'],
    [BOT.twitter, 'preview'],
    [BOT.slack, 'preview'],
    [BOT.discord, 'preview'],
    [BOT.telegram, 'preview'],
    [BOT.whatsapp, 'preview'],
    [BOT.linkedin, 'preview'],
    [BOT.mastodon, 'preview'],
    [BOT.ahrefs, 'seo'],
    [BOT.semrush, 'seo'],
    [BOT.uptimeRobot, 'monitoring'],
    [BOT.pingdom, 'monitoring'],
    [BOT.adsbot, 'other'],
  ])('%s → %s', (ua: string, category: string) => {
    const result = run({ headers: { 'user-agent': ua } });

    expect(result.agent).toBe('bot');
    expect(result.botCategory).toBe(category);
    expect(result.signals).toContain('known-bot-agent');
  });

  it('marks previews with purpose preview', () => {
    expect(run({ headers: { 'user-agent': BOT.slack } }).purpose).toBe('preview');
  });

  it.each([BOT.genericCompatible, BOT.genericProduct, BOT.genericContact])(
    'detects self-declared unknown bots without a category: %s',
    (ua: string) => {
      const result = run({ headers: { 'user-agent': ua } });

      expect(result.agent).toBe('bot');
      expect(result.botCategory).toBeUndefined();
      expect(result.signals).toEqual(['generic-bot-agent']);
    },
  );

  it('does not flag real browsers as bots', () => {
    for (const ua of Object.values(UA)) {
      expect(matchAgent(ua)).toBeUndefined();
    }
  });
});

describe('agent', () => {
  it.each(Object.entries(PROG))('%s is programmatic', (_name: string, ua: string) => {
    const result = run({ headers: { 'user-agent': ua } });

    expect(result.agent).toBe('programmatic');
    expect(result.signals).toEqual(['known-programmatic-agent']);
  });

  it('recognizes a browser from its user agent', () => {
    expect(run({ headers: navigate }).agent).toBe('browser');
  });

  it('is unknown with no evidence at all', () => {
    expect(run({})).toEqual({ agent: 'unknown', purpose: 'unknown', signals: [], issues: [] });
    expect(run({ headers: { 'user-agent': 'SomethingUnknown/1.0' } }).agent).toBe('unknown');
  });

  it('lets trusted verifiedBot override browser inference, without a category', () => {
    const result = run({ headers: navigate, verifiedBot: true });

    expect(result.agent).toBe('bot');
    expect(result.botCategory).toBeUndefined();
    expect(result.signals).toContain('trusted-verified-bot');
  });

  it('keeps bot over programmatic and preserves both pieces of evidence', () => {
    const result = run({ headers: { 'user-agent': PROG.curl }, verifiedBot: true });

    expect(result.agent).toBe('bot');
    expect(result.signals).toEqual(['known-programmatic-agent', 'trusted-verified-bot']);
  });

  it('ignores verifiedBot false', () => {
    expect(run({ headers: navigate, verifiedBot: false }).agent).toBe('browser');
  });
});

describe('purpose', () => {
  it('detects user-activated document navigation', () => {
    const result = run({ headers: navigate });

    expect(result.purpose).toBe('navigation');
    expect(result.signals).toEqual(['document-navigation', 'user-activated-navigation']);
  });

  it('treats iframe navigation as navigation', () => {
    expect(run({ headers: { ...navigate, 'sec-fetch-dest': 'iframe' } }).purpose).toBe(
      'navigation',
    );
  });

  it.each(['image', 'script', 'empty', 'style'])(
    'treats %s destinations as resources',
    (dest: string) => {
      const result = run({
        headers: {
          'user-agent': UA.chromeWindows,
          'sec-fetch-mode': 'no-cors',
          'sec-fetch-dest': dest,
        },
      });

      expect(result.purpose).toBe('resource');
      expect(result.signals).toEqual(['non-document-destination']);
    },
  );

  it.each([
    [{ 'sec-purpose': 'prefetch' }, 'sec-purpose-prefetch'],
    [{ 'sec-purpose': 'prefetch;prerender' }, 'sec-purpose-prefetch'],
    [{ purpose: 'prefetch' }, 'purpose-prefetch'],
  ])('detects prefetch from %p', (extra: HeaderSnapshot, signal: string) => {
    const result = run({ headers: { ...navigate, ...extra } });

    expect(result.purpose).toBe('prefetch');
    expect(result.signals).toContain(signal);
    expect(result.agent).toBe('browser');
  });

  it('records HEAD without calling it a bot', () => {
    const result = run({ headers: navigate, method: 'HEAD' });

    expect(result.agent).toBe('browser');
    expect(result.signals).toContain('head-request');
  });

  it('preserves contradictory evidence', () => {
    const result = run({ headers: { ...navigate, 'user-agent': BOT.googlebot } });

    expect(result.agent).toBe('bot');
    expect(result.purpose).toBe('navigation');
    expect(result.signals).toEqual([
      'document-navigation',
      'user-activated-navigation',
      'known-bot-agent',
    ]);
  });
});

describe('datacenter evidence', () => {
  it('uses trusted context datacenter without changing agent', () => {
    const result = run({ headers: navigate, network: { datacenter: true } });

    expect(result.agent).toBe('browser');
    expect(result.signals).toContain('datacenter-network');
  });

  it('asks isDatacenter with the trusted ASN', () => {
    const asked: number[] = [];
    const result = run(
      { headers: navigate, network: { asn: 64_500 } },
      {
        isDatacenter: (asn) => {
          asked.push(asn);

          return asn === 64_500;
        },
      },
    );

    expect(asked).toEqual([64_500]);
    expect(result.signals).toContain('datacenter-network');
    expect(result.agent).toBe('browser');
  });

  it('prefers context datacenter over isDatacenter', () => {
    const result = run(
      { headers: navigate, network: { asn: 64_500, datacenter: false } },
      {
        isDatacenter: () => {
          throw new Error('should not be called');
        },
      },
    );

    expect(result.signals).not.toContain('datacenter-network');
    expect(result.issues).toEqual([]);
  });

  it('degrades to no evidence when isDatacenter throws', () => {
    const result = run(
      { headers: navigate, network: { asn: 64_500 } },
      {
        isDatacenter: () => {
          throw new Error('boom');
        },
      },
    );

    expect(result.signals).not.toContain('datacenter-network');
    expect(result.issues).toEqual([
      { stage: 'classification', code: 'HOOK_FAILED', capability: 'network', field: 'network' },
    ]);
  });

  it('requires a strict true from isDatacenter', () => {
    const result = run(
      { headers: navigate, network: { asn: 64_500 } },
      { isDatacenter: () => 1 as unknown as boolean },
    );

    expect(result.signals).not.toContain('datacenter-network');
  });
});
