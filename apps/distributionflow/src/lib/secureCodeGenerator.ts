const SECURE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 unambiguous chars (divides 2^32 evenly -> zero modulo bias)
export const MIN_SECURE_CODE_RANDOM_CHARS = 12;

/**
 * Generates a cryptographically strong random alphanumeric token using Web Crypto `crypto.getRandomValues`.
 * Uses strictly cryptographic randomness with zero non-cryptographic PRNG fallback.
 */
export function generateCryptoRandomToken(length: number = MIN_SECURE_CODE_RANDOM_CHARS): string {
  const cleanLen = Math.max(MIN_SECURE_CODE_RANDOM_CHARS, Math.floor(length));
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi || typeof cryptoApi.getRandomValues !== 'function') {
    throw new Error('Web Crypto API (crypto.getRandomValues) is required for secure code generation.');
  }
  const randomWords = new Uint32Array(cleanLen);
  cryptoApi.getRandomValues(randomWords);

  let out = '';
  for (let i = 0; i < cleanLen; i++) {
    out += SECURE_CODE_ALPHABET[randomWords[i] % SECURE_CODE_ALPHABET.length];
  }
  return out;
}

/**
 * Formats a cryptographic random token into readable 4-char blocks with a prefix.
 * Default produces 12 random characters: PREFIX-XXXX-XXXX-XXXX.
 */
export function generateGroupedSecureCode(
  prefix: string,
  randomCharCount: number = MIN_SECURE_CODE_RANDOM_CHARS,
  groupSize: number = 4
): string {
  const token = generateCryptoRandomToken(randomCharCount);
  const groups: string[] = [];
  for (let i = 0; i < token.length; i += groupSize) {
    groups.push(token.slice(i, i + groupSize));
  }
  return `${prefix.toUpperCase()}-${groups.join('-')}`;
}
