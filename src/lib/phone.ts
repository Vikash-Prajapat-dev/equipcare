/**
 * Reduces an Indian mobile number to its 10 digits, so "+91 90000-00001" and
 * "9000000001" are the same login. Returns null when it is not a mobile number.
 */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[\s\-().]/g, "").replace(/^(\+91|0091|91(?=\d{10}$)|0(?=\d{10}$))/, "");
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}
