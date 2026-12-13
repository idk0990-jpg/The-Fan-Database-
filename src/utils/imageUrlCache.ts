const blobUrlCache = new Map<string, string>();
const MAX_CACHE_ENTRIES = 500;

/**
 * Converts a Base64 data:image/... string into an in-memory Blob Object URL
 * using an LRU cache so scrolling lists and carousels pass lightweight
 * blob: URLs instead of copying multi-megabyte Base64 strings on render.
 */
export function getCachedImageSrc(src?: string): string | undefined {
  if (!src) return undefined;
  if (!src.startsWith('data:')) {
    return src;
  }

  const cached = blobUrlCache.get(src);
  if (cached) {
    // Refresh LRU recency
    blobUrlCache.delete(src);
    blobUrlCache.set(src, cached);
    return cached;
  }

  try {
    const commaIdx = src.indexOf(',');
    if (commaIdx === -1) return src;

    const header = src.slice(0, commaIdx);
    const body = src.slice(commaIdx + 1);
    const isBase64 = header.includes(';base64');
    const mimeMatch = header.match(/^data:([^;,]+)/i);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

    let bytes: Uint8Array<ArrayBuffer>;
    if (isBase64) {
      const binary = atob(body);
      const buffer = new ArrayBuffer(binary.length);
      bytes = new Uint8Array(buffer);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
    } else {
      const decoded = decodeURIComponent(body);
      const encoded = new TextEncoder().encode(decoded);
      const buffer = new ArrayBuffer(encoded.length);
      bytes = new Uint8Array(buffer);
      bytes.set(encoded);
    }

    const blob = new Blob([bytes], { type: mimeType });
    const objectUrl = URL.createObjectURL(blob);

    if (blobUrlCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = blobUrlCache.keys().next().value;
      if (oldestKey) {
        const oldestUrl = blobUrlCache.get(oldestKey);
        blobUrlCache.delete(oldestKey);
        if (oldestUrl) URL.revokeObjectURL(oldestUrl);
      }
    }

    blobUrlCache.set(src, objectUrl);
    return objectUrl;
  } catch {
    return src;
  }
}
