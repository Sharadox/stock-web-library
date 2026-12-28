/** Crockford's base 32: digits and capitals without I, L, O and U, so a code read aloud or typed is never mistaken. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** A label's code: 8 characters of Crockford's base 32. */
export const LABEL_CODE = /^[0-9A-HJKMNP-TV-Z]{8}$/;

/**
 * A new label code (8 characters of Crockford's base 32, 40 random bits) for a QR label: short enough to type when
 * the camera can't read it. Unique in practice; the table's unique key refuses the rare repeat.
 *
 * @example
 * createLabelCode(); // "7K3M9QXZ"
 */
export function createLabelCode(
  fill: (bytes: Uint8Array<ArrayBuffer>) => Uint8Array = (bytes) => crypto.getRandomValues(bytes),
): string {
  return Array.from(fill(new Uint8Array(8)), (byte) => ALPHABET[byte % 32]).join("");
}
