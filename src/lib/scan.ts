/** What a scanned QR code, or a typed tag, refers to. Pure. */

/** The same shape the CSV import allows for a tag. */
const TAG = /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/;

/**
 * Returns the equipment tag, or null. Only the tag is taken from an address: the
 * app then opens its own page, so a strange code can never send someone away.
 */
export function tagFromScan(text: string): string | null {
  let value = text.trim();
  if (/^https?:\/\//i.test(value)) {
    const path = /^https?:\/\/[^/?#]+\/a\/([^/?#]+)(?:\/report)?\/?(?:[?#].*)?$/i.exec(value);
    if (!path) return null;
    value = path[1]!;
  }
  return TAG.test(value) ? value.toUpperCase() : null;
}
