/**
 * Generates a collision-resistant document ID using Web Crypto `crypto.randomUUID()`.
 * Used across all Firestore documents, stock movements, receipts, and UI cart rows.
 */
export function generateUuid(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    cryptoApi.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant RFC 4122
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  throw new Error('Web Crypto API (crypto.randomUUID) is required to generate document IDs.');
}

export function generateDocumentId(prefix: string): string {
  const cleanPrefix = prefix.trim().replace(/[^a-zA-Z0-9_-]/g, '') || 'doc';
  return `${cleanPrefix}-${generateUuid()}`;
}
