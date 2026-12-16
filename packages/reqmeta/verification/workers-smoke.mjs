// Runs the built package inside workerd (the Cloudflare Workers runtime) via Miniflare, with a
// synthetic request.cf, and checks the engine and the Cloudflare adapter end to end.
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Miniflare } from 'miniflare';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');

async function listJs(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const path = join(dir, entry.name);

      if (entry.isDirectory()) {
        return listJs(path);
      }

      return entry.name.endsWith('.js') ? [path] : [];
    }),
  );

  return files.flat();
}

const worker = `
import { createReqmeta } from './reqmeta/index.js';
import { fromCloudflare } from './reqmeta/adapters/cloudflare.js';

const meta = createReqmeta({
  visitorId: { secret: 'workers-smoke-secret-0123456789abcdef', namespace: 'smoke' },
  network: { isDatacenter: (asn) => asn === 64500 },
  privacy: { geo: 'region' },
});

export default {
  async fetch(request) {
    const result = await meta.analyze(request, fromCloudflare(request));
    return Response.json(result);
  },
};
`;

const modules = [{ type: 'ESModule', path: 'worker.mjs', contents: worker }];

for (const file of await listJs(dist)) {
  modules.push({
    type: 'ESModule',
    path: join('reqmeta', relative(dist, file)),
    contents: await readFile(file, 'utf8'),
  });
}

const mf = new Miniflare({ modules, compatibilityDate: '2026-07-01' });

try {
  const response = await mf.dispatchFetch('https://sho.rt/abc?utm_medium=social', {
    headers: {
      'user-agent': 'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',
      'cf-connecting-ip': '203.0.113.7',
    },
    cf: { country: 'DE', regionCode: 'BE', city: 'Berlin', asn: 64500 },
  });
  const result = await response.json();
  const fail = (message) => {
    throw new Error(`workers smoke: ${message}: ${JSON.stringify(result)}`);
  };

  if (!result.ok) fail('not ok');

  const { data } = result;

  if (data.classification.botCategory !== 'preview' || data.classification.purpose !== 'preview')
    fail('classification');

  if (!data.classification.signals.includes('datacenter-network')) fail('datacenter evidence');

  if (data.geo?.region !== 'DE-BE' || data.geo.city !== undefined) fail('geo');

  if (data.channel !== 'social') fail('channel');

  if (!/^[\w-]{43}$/.test(data.visitorId?.id ?? '')) fail('visitor ID');

  if (JSON.stringify(result).includes('203.0.113.7')) fail('raw IP leaked');

  console.log('workers smoke ok');
} finally {
  await mf.dispose();
}
