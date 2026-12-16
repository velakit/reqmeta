// Basic in-house client parsing (CONTRACT §3). Browser, OS and device class only; no device
// models. Unknown stays absent: there is no default browser, OS or device.

import type { ClientInfo, DeviceType, NameVersion } from './types.js';
import type { HeaderSnapshot } from './headers.js';

export type ParsedClient = Omit<ClientInfo, 'language'>;

interface Rule {
  readonly name: string;
  /** Captures the version. Patterns never chain `.*` between tokens (no super-linear backtracking). */
  readonly pattern: RegExp;
  /** Further tokens that must all be present, tested independently. */
  readonly requires?: readonly RegExp[];
}

// Order matters: Chromium derivatives and iOS wrappers before Chrome; Chrome before Safari.
const BROWSERS: readonly Rule[] = [
  { name: 'Edge', pattern: /\bEdg(?:e|A|iOS)?\/(\d[\d.]*)/ },
  { name: 'Opera', pattern: /\b(?:OPR|OPiOS|OPT)\/(\d[\d.]*)/ },
  { name: 'Samsung Internet', pattern: /\bSamsungBrowser\/(\d[\d.]*)/ },
  { name: 'Yandex Browser', pattern: /\bYaBrowser\/(\d[\d.]*)/ },
  { name: 'Vivaldi', pattern: /\bVivaldi\/(\d[\d.]*)/ },
  { name: 'UC Browser', pattern: /\bUCBrowser\/(\d[\d.]*)/ },
  { name: 'Firefox', pattern: /\b(?:FxiOS|Firefox)\/(\d[\d.]*)/ },
  { name: 'Chrome', pattern: /\bCriOS\/(\d[\d.]*)/ },
  { name: 'Android WebView', pattern: /\bChrome\/(\d[\d.]*)/, requires: [/; wv\)/] },
  { name: 'Chrome', pattern: /\b(?:HeadlessChrome|Chrome|Chromium)\/(\d[\d.]*)/ },
  {
    name: 'Android Browser',
    pattern: /\bVersion\/(\d[\d.]*)/,
    requires: [/\bAndroid\b/, /\bSafari\//],
  },
  { name: 'Safari', pattern: /\bVersion\/(\d[\d.]*)/, requires: [/\bSafari\//] },
];

function isIosWebView(ua: string): boolean {
  return (
    /\b(?:iPhone|iPad|iPod)\b/.test(ua) && /\bAppleWebKit\//.test(ua) && !/\bSafari\//.test(ua)
  );
}

const WINDOWS_VERSIONS: Readonly<Record<string, string>> = {
  '10.0': '10',
  '6.3': '8.1',
  '6.2': '8',
  '6.1': '7',
  '6.0': 'Vista',
  '5.1': 'XP',
};

const TV =
  /\b(?:SmartTV|SMART-TV|Smart-TV|SmartHub|HbbTV|NetCast|Web0S|webOS\.TV|BRAVIA|AppleTV|CrKey|Roku|AFT[A-Z]\w*|GoogleTV|Android TV)\b/i;
const CONSOLE = /\b(?:PlayStation|Xbox|Nintendo)\b/i;
const WEARABLE = /\b(?:Wear OS|wearable)\b|\bWatch\b/i;
const DESKTOP_OS = new Set(['Windows', 'macOS', 'Linux', 'ChromeOS']);

function parseBrowser(ua: string): NameVersion | undefined {
  for (const { name, pattern, requires = [] } of BROWSERS) {
    if (!requires.every((token) => token.test(ua))) {
      continue;
    }

    const version = pattern.exec(ua)?.[1];

    if (version !== undefined) {
      return { name, version };
    }
  }

  if (isIosWebView(ua)) {
    return { name: 'iOS WebView' };
  }

  return undefined;
}

function parseOs(ua: string): NameVersion | undefined {
  const windows = /\bWindows NT (\d+\.\d+)/.exec(ua)?.[1];

  if (windows !== undefined) {
    return { name: 'Windows', version: WINDOWS_VERSIONS[windows] ?? windows };
  }

  const apple = /\b(iPhone|iPod|iPad)\b/.exec(ua);
  const appleVersion = apple ? /\bOS (\d+(?:_\d+)*)/.exec(ua.slice(apple.index))?.[1] : undefined;

  if (apple && appleVersion !== undefined) {
    return {
      name: apple[1] === 'iPad' ? 'iPadOS' : 'iOS',
      version: appleVersion.replaceAll('_', '.'),
    };
  }

  if (/\bAndroid\b/.test(ua)) {
    const version = /\bAndroid (\d+(?:\.\d+)*)/.exec(ua)?.[1];

    return version === undefined ? { name: 'Android' } : { name: 'Android', version };
  }

  if (/\bCrOS\b/.test(ua)) {
    return { name: 'ChromeOS' };
  }

  const mac = /\bMac OS X (\d+(?:[._]\d+)*)/.exec(ua)?.[1];

  if (mac !== undefined) {
    return { name: 'macOS', version: mac.replaceAll('_', '.') };
  }

  if (/\bMacintosh\b/.test(ua)) {
    return { name: 'macOS' };
  }

  if (/\bLinux\b/.test(ua)) {
    return { name: 'Linux' };
  }

  return undefined;
}

function parseDevice(ua: string, os: NameVersion | undefined): DeviceType | undefined {
  if (TV.test(ua) || (/\bTizen\b/.test(ua) && /\bTV\b/.test(ua))) {
    return 'tv';
  }

  if (CONSOLE.test(ua)) {
    return 'console';
  }

  if (WEARABLE.test(ua)) {
    return 'wearable';
  }

  switch (os?.name) {
    case 'iPadOS': {
      return 'tablet';
    }

    case 'iOS': {
      return 'mobile';
    }

    case 'Android': {
      return /\bMobile\b/.test(ua) ? 'mobile' : 'tablet';
    }

    default: {
      return os && DESKTOP_OS.has(os.name) ? 'desktop' : undefined;
    }
  }
}

// ---------------------------------------------------------------- Client Hints

interface Brand {
  readonly brand: string;
  readonly version: string;
}

const BRAND_ENTRY = /"([^"]{1,64})"\s*;\s*v\s*=\s*"([^"]{0,32})"/g;
const MAX_BRANDS = 16;

/** Parses `Sec-CH-UA` brand entries, bounded. */
export function parseBrands(value: string | undefined): Brand[] {
  if (value === undefined) {
    return [];
  }

  const brands: Brand[] = [];

  for (const match of value.matchAll(BRAND_ENTRY)) {
    if (brands.length >= MAX_BRANDS) {
      break;
    }

    brands.push({ brand: match[1] ?? '', version: match[2] ?? '' });
  }

  return brands;
}

const BRAND_NAMES: ReadonlyMap<string, string> = new Map([
  ['Microsoft Edge', 'Edge'],
  ['Opera', 'Opera'],
  ['Brave', 'Brave'],
  ['Vivaldi', 'Vivaldi'],
  ['YaBrowser', 'Yandex Browser'],
  ['Yandex', 'Yandex Browser'],
  ['Samsung Internet', 'Samsung Internet'],
  ['Google Chrome', 'Chrome'],
]);

const PLATFORM_NAMES: ReadonlyMap<string, string> = new Map([
  ['Windows', 'Windows'],
  ['macOS', 'macOS'],
  ['Linux', 'Linux'],
  ['Android', 'Android'],
  ['Chrome OS', 'ChromeOS'],
  ['ChromeOS', 'ChromeOS'],
  ['iOS', 'iOS'],
]);

function majorVersion(version: string): string | undefined {
  return /^\d+/.exec(version)?.[0];
}

function brandBrowser(brands: readonly Brand[]): NameVersion | undefined {
  for (const { brand, version } of brands) {
    const name = BRAND_NAMES.get(brand);

    if (name !== undefined) {
      const major = majorVersion(version);

      return major === undefined ? { name } : { name, version: major };
    }
  }

  const chromium = brands.find(({ brand }) => brand === 'Chromium');

  if (chromium) {
    const major = majorVersion(chromium.version);

    return major === undefined ? { name: 'Chromium' } : { name: 'Chromium', version: major };
  }

  return undefined;
}

function unquote(value: string | undefined): string | undefined {
  const match = value === undefined ? null : /^"([^"]*)"$/.exec(value);

  return match?.[1];
}

/**
 * Parses the user agent, then lets low-entropy Client Hints refine it: a specific Chromium
 * brand replaces a generic Chrome name, and hints fill an absent OS or device. Hints never
 * override what the user agent states otherwise.
 */
export function parseClient(headers: HeaderSnapshot): ParsedClient {
  const ua = headers['user-agent'] ?? '';
  let browser = ua === '' ? undefined : parseBrowser(ua);
  let os = ua === '' ? undefined : parseOs(ua);
  let device = ua === '' ? undefined : parseDevice(ua, os);

  const hinted = brandBrowser(parseBrands(headers['sec-ch-ua']));

  // Only a specific brand refines a generic Chrome name; hints never invent a browser.
  if (
    hinted &&
    browser?.name === 'Chrome' &&
    hinted.name !== 'Chrome' &&
    hinted.name !== 'Chromium'
  ) {
    browser = hinted;
  }

  const platform = PLATFORM_NAMES.get(unquote(headers['sec-ch-ua-platform']) ?? '');

  if (os === undefined && platform !== undefined) {
    os = { name: platform };
  }

  if (device === undefined) {
    const mobile = headers['sec-ch-ua-mobile'];

    if (mobile === '?1') {
      device = 'mobile';
    } else if (mobile === '?0' && os && DESKTOP_OS.has(os.name)) {
      device = 'desktop';
    }
  }

  return {
    ...(browser && { browser }),
    ...(os && { os }),
    ...(device && { device }),
  };
}
