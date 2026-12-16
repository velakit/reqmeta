import { describe, expect, it } from 'bun:test';

describe('package entry', () => {
  it('exports only the intended runtime values', async () => {
    const entry: object = await import('../src/index.js');

    expect(Object.keys(entry).toSorted()).toEqual(['createReqmeta', 'createVisitorId']);
  });
});
