/**
 * Report codes count up (EL-036), so the resident follows a report with the code plus a random key:
 * EL-036-K7Q3. The key has no 0/O or 1/I/L (same alphabet as the API), so it survives being read aloud.
 */
const KEY = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const LOOKUP = new RegExp(`^EL-\\d{3,}-[${KEY}]{4}$`);

/** Sample reports with fixed keys in the seed, offered so the check page can be tried first. */
export const SAMPLE_LOOKUP_CODES = ["EL-026-H7QK", "EL-019-W3CX"] as const;

export function normaliseCode(s: string): string {
  return s.trim().toUpperCase().replace(/\s+/g, "-");
}

export function isLookupCode(s: string): boolean {
  return LOOKUP.test(s);
}
