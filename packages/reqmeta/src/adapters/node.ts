// reqmeta/node (CONTRACT §9): node:http IncomingMessage (Express, Fastify's request.raw, Nest)
// → RequestLike + trusted context. Reads properties structurally; imports no Node built-ins.
//
// Forwarding headers are ignored unless trustProxy names an exact number of proxy hops in
// front of this server. Only set it when the server is unreachable except through them.

import type { HeaderReader, RequestContext, RequestLike } from '../domain/types.js';

export interface NodeRequestLike {
  readonly url?: string;
  readonly method?: string;
  readonly headers: Readonly<Record<string, string | readonly string[] | undefined>>;
  readonly socket?: { readonly remoteAddress?: string; readonly encrypted?: boolean } | null;
}

export interface FromNodeOptions {
  /** Fixed public origin, for example `https://example.com`. Otherwise derived per request. */
  readonly origin?: string;
  /** Number of trusted proxy hops. Default 0: forwarding headers are ignored. */
  readonly trustProxy?: number;
}

export interface NodeConversion {
  readonly request: RequestLike;
  readonly context: RequestContext;
}

const HOST = /^(?:[\dA-Za-z.-]+|\[[\d.:A-Fa-f]+\])(?::\d{1,5})?$/;

function validateOptions(options: FromNodeOptions | undefined): { origin?: string; hops: number } {
  const hops = options?.trustProxy ?? 0;

  if (!Number.isSafeInteger(hops) || hops < 0) {
    throw new TypeError('reqmeta/node: trustProxy must be a non-negative integer');
  }

  if (options?.origin === undefined) {
    return { hops };
  }

  let origin: URL;

  try {
    origin = new URL(options.origin);
  } catch {
    throw new TypeError('reqmeta/node: origin must be an absolute http(s) URL');
  }

  if (origin.protocol !== 'http:' && origin.protocol !== 'https:') {
    throw new TypeError('reqmeta/node: origin must be an absolute http(s) URL');
  }

  return { origin: origin.origin, hops };
}

function pathOf(target: string | undefined): string {
  if (target === undefined || target === '') {
    return '/';
  }

  if (target.startsWith('/')) {
    return target;
  }

  // Absolute-form request target (proxies): keep only path and query. Anything else, such as a
  // non-special scheme whose path does not start with "/", must not be pasted after the host.
  try {
    const url = new URL(target);

    return url.pathname.startsWith('/') ? `${url.pathname}${url.search}` : '/';
  } catch {
    return '/';
  }
}

export function fromNode(req: NodeRequestLike, options?: FromNodeOptions): NodeConversion {
  const { origin, hops } = validateOptions(options);

  const header = (name: string): string | undefined => {
    const value = req.headers[name.toLowerCase()];

    return typeof value === 'string' ? value : Array.isArray(value) ? value.join(', ') : undefined;
  };

  const list = (name: string): string[] =>
    (header(name) ?? '')
      .split(',')
      .map((entry) => entry.trim())
      .filter((entry) => entry !== '');

  /** The entry written by the outermost trusted proxy. */
  const trusted = (name: string): string | undefined => {
    const entries = list(name);

    return hops > 0 && entries.length > 0 ? entries[Math.max(0, entries.length - hops)] : undefined;
  };

  let base = origin;

  if (base === undefined) {
    const forwardedProto = trusted('x-forwarded-proto')?.toLowerCase();
    const protocol =
      forwardedProto === 'http' || forwardedProto === 'https'
        ? forwardedProto
        : req.socket?.encrypted === true
          ? 'https'
          : 'http';
    const host = trusted('x-forwarded-host') ?? header('host')?.trim();

    base = host !== undefined && HOST.test(host) ? `${protocol}://${host}` : undefined;
  }

  const chain = [...(hops > 0 ? list('x-forwarded-for') : []), req.socket?.remoteAddress ?? ''];
  const ip = chain[chain.length - 1 - hops];
  const headers: HeaderReader = { get: (name) => header(name) ?? null };

  let url = '';

  if (base !== undefined) {
    const candidate = `${base}${pathOf(req.url)}`;

    // Defence in depth: the request target must never change the origin.
    try {
      url = new URL(candidate).origin === new URL(base).origin ? candidate : `${base}/`;
    } catch {
      url = '';
    }
  }

  return {
    request: {
      url,
      headers,
      ...(req.method !== undefined && { method: req.method }),
    },
    context: ip ? { ip } : {},
  };
}
