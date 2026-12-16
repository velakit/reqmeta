import { describe, expect, it } from 'bun:test';

import { getRotationWindow, validateRotation } from '../src/domain/rotation.js';

const utc = (...parts: [number, number, number, number?, number?, number?, number?]): number =>
  Date.UTC(...parts);

describe('getRotationWindow', () => {
  it('daily windows are UTC days, half-open', () => {
    const midnight = utc(2026, 11, 16);

    expect(getRotationWindow('daily', midnight - 1)).toEqual({
      tag: 'daily',
      start: utc(2026, 11, 15),
      end: midnight,
    });
    expect(getRotationWindow('daily', midnight)).toEqual({
      tag: 'daily',
      start: midnight,
      end: utc(2026, 11, 17),
    });
    expect(getRotationWindow('daily', utc(2026, 11, 16, 23, 59, 59, 999))?.start).toBe(midnight);
  });

  it('weekly windows start Monday 00:00 UTC', () => {
    // 2026-12-14 is a Monday.
    const monday = utc(2026, 11, 14);
    const window = { tag: 'weekly', start: monday, end: utc(2026, 11, 21) };

    expect(getRotationWindow('weekly', monday)).toEqual(window);
    expect(getRotationWindow('weekly', utc(2026, 11, 20, 23, 59, 59, 999))).toEqual(window);
    expect(getRotationWindow('weekly', monday - 1)?.start).toBe(utc(2026, 11, 7));
    // Before the epoch (1969-12-31 was a Wednesday; its week starts Monday 1969-12-29).
    expect(getRotationWindow('weekly', -1)?.start).toBe(utc(1969, 11, 29));
  });

  it('monthly windows start on the 1st, including leap years and year rollover', () => {
    expect(getRotationWindow('monthly', utc(2028, 1, 29, 12))).toEqual({
      tag: 'monthly',
      start: utc(2028, 1, 1),
      end: utc(2028, 2, 1),
    });
    expect(getRotationWindow('monthly', utc(2026, 11, 31, 23, 59, 59, 999))).toEqual({
      tag: 'monthly',
      start: utc(2026, 11, 1),
      end: utc(2027, 0, 1),
    });
    expect(getRotationWindow('monthly', utc(2027, 0, 1))?.start).toBe(utc(2027, 0, 1));
  });

  it('monthly windows are correct for years 0–99', () => {
    const june = new Date(0).setUTCFullYear(50, 5, 15);
    const window = getRotationWindow('monthly', june);

    expect(window?.start).toBe(new Date(0).setUTCFullYear(50, 5, 1));
    expect(window?.end).toBe(new Date(0).setUTCFullYear(50, 6, 1));
  });

  it('custom intervals are anchored to the epoch', () => {
    expect(getRotationWindow({ intervalMs: 3_600_000 }, utc(2026, 11, 16, 12, 30))).toEqual({
      tag: 'interval:3600000',
      start: utc(2026, 11, 16, 12),
      end: utc(2026, 11, 16, 13),
    });
    expect(getRotationWindow({ intervalMs: 1000 }, -1)).toEqual({
      tag: 'interval:1000',
      start: -1000,
      end: 0,
    });
  });

  it('never has null bounds', () => {
    expect(getRotationWindow('never', 123)).toEqual({ tag: 'never', start: null, end: null });
  });

  it('rejects windows beyond the date range', () => {
    expect(getRotationWindow('daily', 8.64e15)).toBeUndefined();
    expect(getRotationWindow({ intervalMs: 2 ** 52 }, 8.64e15)).toBeUndefined();
  });

  it('every timestamp lies inside its window', () => {
    for (let step = 0; step < 500; step += 1) {
      const timestamp = utc(2020, 0, 1) + step * 7_777_777_777;

      for (const rotation of ['daily', 'weekly', 'monthly', { intervalMs: 90_000 }] as const) {
        const window = getRotationWindow(rotation, timestamp);

        expect(window?.start).toBeLessThanOrEqual(timestamp);
        expect(window?.end).toBeGreaterThan(timestamp);
      }
    }
  });
});

describe('validateRotation', () => {
  it.each(['daily', 'weekly', 'monthly', 'never', { intervalMs: 1 }])(
    'accepts %p',
    (rotation: unknown) => {
      expect(() => validateRotation(rotation)).not.toThrow();
    },
  );

  it.each([
    'hourly',
    { intervalMs: 0 },
    { intervalMs: -5 },
    { intervalMs: 1.5 },
    { intervalMs: 2 ** 53 },
    null,
    5,
  ])('rejects %p', (rotation: unknown) => {
    expect(() => validateRotation(rotation)).toThrow(TypeError);
  });
});
