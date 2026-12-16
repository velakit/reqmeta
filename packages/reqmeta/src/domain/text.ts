// Small string predicates shared by the parsers.

// eslint-disable-next-line no-control-regex -- detecting control characters is the point
const CONTROL_CHARS = /[\u0000-\u0008\u000A-\u001F\u007F]/;

/** True for a string with no control characters other than tab. */
export function isPrintable(value: string): boolean {
  return !CONTROL_CHARS.test(value);
}

export function isPlainObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
