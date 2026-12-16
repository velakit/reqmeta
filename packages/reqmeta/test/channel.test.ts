import { describe, expect, it } from 'bun:test';

import type { Campaign, Referrer } from '../src/domain/types.js';
import { deriveChannel } from '../src/domain/channel.js';

const external = (hostname: string): Referrer => ({ hostname, type: 'external' });
const medium = (value: string): Campaign => ({ medium: value });

describe('channel from utm_medium', () => {
  it.each([
    ['cpc', 'paid'],
    ['PPC', 'paid'],
    ['display', 'paid'],
    ['paid', 'paid'],
    ['paidsearch', 'paid'],
    ['paid-social', 'paid'],
    [' Email ', 'email'],
    ['newsletter', 'email'],
    ['social', 'social'],
    ['social-media', 'social'],
  ])('%p → %s', (value: string, channel: string) => {
    expect(deriveChannel(medium(value), undefined)).toBe(channel);
  });

  it('wins over the referrer', () => {
    expect(deriveChannel(medium('email'), external('www.google.com'))).toBe('email');
  });

  it('falls through to the referrer when unrecognized', () => {
    expect(deriveChannel(medium('qr-code'), external('www.google.com'))).toBe('search');
    expect(deriveChannel(medium('qr-code'), undefined)).toBeUndefined();
    expect(deriveChannel({ source: 'newsletter' }, undefined)).toBeUndefined();
  });
});

describe('channel from referrer', () => {
  it.each([
    ['chatgpt.com', 'ai'],
    ['www.perplexity.ai', 'ai'],
    ['claude.ai', 'ai'],
    ['gemini.google.com', 'ai'],
    ['copilot.microsoft.com', 'ai'],
    ['mail.google.com', 'email'],
    ['outlook.live.com', 'email'],
    ['m.facebook.com', 'social'],
    ['l.instagram.com', 'social'],
    ['t.co', 'social'],
    ['www.linkedin.com', 'social'],
    ['old.reddit.com', 'social'],
    ['www.youtube.com', 'social'],
    ['www.google.com', 'search'],
    ['google.de', 'search'],
    ['www.google.co.uk', 'search'],
    ['www.google.com.au', 'search'],
    ['www.bing.com', 'search'],
    ['duckduckgo.com', 'search'],
    ['search.brave.com', 'search'],
    ['blog.example.org', 'referral'],
  ])('%s → %s', (hostname: string, channel: string) => {
    expect(deriveChannel(undefined, external(hostname))).toBe(channel);
  });

  it('checks AI and webmail before search on shared parent domains', () => {
    expect(deriveChannel(undefined, external('gemini.google.com'))).toBe('ai');
    expect(deriveChannel(undefined, external('mail.google.com'))).toBe('email');
  });

  it('matches on dot boundaries only', () => {
    expect(deriveChannel(undefined, external('notfacebook.com'))).toBe('referral');
    expect(deriveChannel(undefined, external('facebook.com.example.net'))).toBe('referral');
    expect(deriveChannel(undefined, external('google.example.com'))).toBe('referral');
    expect(deriveChannel(undefined, external('maps.google.com'))).toBe('referral');
  });

  it('tolerates a trailing dot', () => {
    expect(deriveChannel(undefined, external('www.google.com.'))).toBe('search');
  });

  it('is absent for internal or missing referrers', () => {
    expect(deriveChannel(undefined, { hostname: 'example.com', type: 'internal' })).toBeUndefined();
    expect(deriveChannel(undefined, undefined)).toBeUndefined();
  });
});
