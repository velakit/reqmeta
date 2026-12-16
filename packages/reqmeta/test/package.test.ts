import { describe, expect, it } from 'bun:test';

describe('package entry', () => {
  it('loads without exports or side effects before milestone 1', async () => {
    const entry: object = await import('../src/index.js');

    expect(Object.keys(entry)).toEqual([]);
  });
});
