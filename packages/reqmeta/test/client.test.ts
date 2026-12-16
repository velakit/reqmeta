import { describe, expect, it } from 'bun:test';

import type { HeaderSnapshot } from '../src/domain/headers.js';
import { matchAgent } from '../src/domain/agents.js';
import { parseBrands, parseClient } from '../src/domain/client.js';
import { BROWSER_UAS as UA } from './fixtures/user-agents.js';

const ua = (value: string, extra: HeaderSnapshot = {}): ReturnType<typeof parseClient> =>
  parseClient({ 'user-agent': value, ...extra });

describe('parseClient', () => {
  it.each([
    [UA.chromeWindows, 'Chrome', 'Windows', 'desktop'],
    [UA.chromeMac, 'Chrome', 'macOS', 'desktop'],
    [UA.chromeLinux, 'Chrome', 'Linux', 'desktop'],
    [UA.chromeAndroid, 'Chrome', 'Android', 'mobile'],
    [UA.chromeAndroidTablet, 'Chrome', 'Android', 'tablet'],
    [UA.chromeOs, 'Chrome', 'ChromeOS', 'desktop'],
    [UA.edgeWindows, 'Edge', 'Windows', 'desktop'],
    [UA.operaWindows, 'Opera', 'Windows', 'desktop'],
    [UA.samsungAndroid, 'Samsung Internet', 'Android', 'mobile'],
    [UA.androidWebView, 'Android WebView', 'Android', 'mobile'],
    [UA.firefoxWindows, 'Firefox', 'Windows', 'desktop'],
    [UA.firefoxLinux, 'Firefox', 'Linux', 'desktop'],
    [UA.safariMac, 'Safari', 'macOS', 'desktop'],
    [UA.safariIphone, 'Safari', 'iOS', 'mobile'],
    [UA.safariIpad, 'Safari', 'iPadOS', 'tablet'],
    [UA.chromeIphone, 'Chrome', 'iOS', 'mobile'],
    [UA.firefoxIphone, 'Firefox', 'iOS', 'mobile'],
    [UA.edgeIphone, 'Edge', 'iOS', 'mobile'],
    [UA.iosWebView, 'iOS WebView', 'iOS', 'mobile'],
    [UA.smartTv, 'Safari', 'Linux', 'tv'],
    [UA.playstation, 'Safari', undefined, 'console'],
  ])('parses %s', (value: string, browser: string, os: string | undefined, device: string) => {
    const client = ua(value);

    expect(client.browser?.name).toBe(browser);
    expect(client.os?.name).toBe(os);
    expect(client.device).toBe(device);
  });

  it('keeps versions as found and maps Windows NT versions', () => {
    expect(ua(UA.chromeWindows)).toEqual({
      browser: { name: 'Chrome', version: '131.0.0.0' },
      os: { name: 'Windows', version: '10' },
      device: 'desktop',
    });
    expect(ua(UA.safariIphone).os).toEqual({ name: 'iOS', version: '18.2' });
    expect(ua(UA.safariMac).os).toEqual({ name: 'macOS', version: '10.15.7' });
  });

  it('has no default browser, OS or device', () => {
    expect(parseClient({})).toEqual({});
    expect(ua('SomethingUnknown/1.0')).toEqual({});
  });

  it('refines a Chrome user agent with a specific Client Hints brand', () => {
    const client = ua(UA.chromeWindows, {
      'sec-ch-ua': '"Brave";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
    });

    expect(client.browser).toEqual({ name: 'Brave', version: '131' });
  });

  it('keeps a specific user-agent browser over a generic hint', () => {
    const client = ua(UA.edgeWindows, {
      'sec-ch-ua': '"Chromium";v="131", "Not_A Brand";v="24"',
    });

    expect(client.browser?.name).toBe('Edge');
  });

  it('fills absent fields from hints without overriding the user agent', () => {
    expect(
      parseClient({
        'sec-ch-ua': '"Google Chrome";v="131", "Chromium";v="131"',
        'sec-ch-ua-platform': '"Windows"',
        'sec-ch-ua-mobile': '?0',
      }),
    ).toEqual({ os: { name: 'Windows' }, device: 'desktop' });

    expect(parseClient({ 'sec-ch-ua-platform': '"Android"', 'sec-ch-ua-mobile': '?1' })).toEqual({
      os: { name: 'Android' },
      device: 'mobile',
    });

    // Contradicting hint: the user agent stays authoritative.
    expect(ua(UA.chromeMac, { 'sec-ch-ua-platform': '"Windows"' }).os?.name).toBe('macOS');
  });

  it('never invents a browser from hints alone', () => {
    const client = ua('MyScraper/1.0', { 'sec-ch-ua': '"Google Chrome";v="120"' });

    expect(client.browser).toBeUndefined();
  });

  it('does not carry the Chrome version over to a versionless brand', () => {
    expect(ua(UA.chromeWindows, { 'sec-ch-ua': '"Brave";v=""' }).browser).toEqual({
      name: 'Brave',
    });
  });

  it('bounds the brand list', () => {
    const many = Array.from({ length: 40 }, (_, index) => `"B${index}";v="1"`).join(', ');

    expect(parseBrands(many)).toHaveLength(16);
  });

  it('stays fast on adversarial input', () => {
    const inputs = [
      `${'Android '.repeat(170)}Version/${'1'.repeat(2728)}`,
      `${'Version/1'.repeat(450)}`,
      `${'iPhone '.repeat(580)}`,
      `${'Tizen '.repeat(680)}`,
      `${'; wv) '.repeat(680)}`,
      `${'(compatible; '.repeat(310)}`,
      `(compatible;${'a'.repeat(4000)}`,
      `iPhone ${'AppleWebKit/1 '.repeat(280)}`,
      `${'a'.repeat(4000)}/`,
      `; wv)${' '.repeat(4000)}`,
    ];
    const started = performance.now();

    for (const input of inputs) {
      ua(input);
      matchAgent(input);
    }

    expect(performance.now() - started).toBeLessThan(50);
  });
});
