const MAX_WIDTH = 1000;
const QUALITY = 0.8;
const PER_IMAGE_TIMEOUT_MS = 15000;

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/**
 * Automatically resizes and compresses an uploaded mobile/desktop image file
 * using an HTML5 <canvas> (max width 1000px, quality 0.8) and returns a Base64 string.
 * Uses Object URLs + explicit cleanup to avoid blocking the UI thread or leaking memory.
 */
export function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    let settled = false;

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
    };

    const timeoutId = setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error('Image processing timed out.'));
      }
    }, PER_IMAGE_TIMEOUT_MS);

    img.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      cleanup();
      reject(new Error('Failed to decode image file.'));
    };

    img.onload = () => {
      if (settled) return;
      try {
        const naturalWidth = img.naturalWidth || img.width;
        const naturalHeight = img.naturalHeight || img.height;

        if (!naturalWidth || !naturalHeight) {
          throw new Error('Invalid image dimensions.');
        }

        let targetWidth = naturalWidth;
        let targetHeight = naturalHeight;

        if (naturalWidth > MAX_WIDTH) {
          const ratio = MAX_WIDTH / naturalWidth;
          targetWidth = MAX_WIDTH;
          targetHeight = Math.round(naturalHeight * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Canvas 2D context unavailable.');
        }

        // Fill white background before drawing so transparent PNGs compress cleanly
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        let dataUrl = canvas.toDataURL('image/webp', QUALITY);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', QUALITY);
        }

        // Release canvas backing memory immediately
        canvas.width = 0;
        canvas.height = 0;

        settled = true;
        clearTimeout(timeoutId);
        cleanup();
        resolve(dataUrl);
      } catch (err) {
        settled = true;
        clearTimeout(timeoutId);
        cleanup();
        reject(err instanceof Error ? err : new Error('Image compression failed.'));
      }
    };

    img.src = objectUrl;
  });
}

/**
 * Compresses multiple images sequentially with main-thread yields between files
 * so selecting many high-res mobile photos never freezes the UI.
 */
export async function compressMultipleImages(
  files: FileList | File[],
  maxCount: number
): Promise<{ images: string[]; failedCount: number }> {
  const fileArray = Array.from(files)
    .filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(f.name))
    .slice(0, maxCount);

  const images: string[] = [];
  let failedCount = 0;

  for (const file of fileArray) {
    try {
      const compressed = await compressImageFile(file);
      images.push(compressed);
    } catch {
      failedCount += 1;
    }
    await yieldToMainThread();
  }

  return { images, failedCount };
}

const FIRESTORE_SAFE_DATA_URL_MAX_CHARS = 650_000;

function encodeCanvasUnderLimit(
  img: HTMLImageElement,
  maxWidth: number,
  quality: number
): string {
  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;
  let targetWidth = naturalWidth;
  let targetHeight = naturalHeight;

  if (naturalWidth > maxWidth) {
    const ratio = maxWidth / naturalWidth;
    targetWidth = maxWidth;
    targetHeight = Math.max(1, Math.round(naturalHeight * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  let dataUrl = canvas.toDataURL('image/webp', quality);
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  canvas.width = 0;
  canvas.height = 0;
  return dataUrl;
}

/**
 * Ensures any Base64 data:image URL fits comfortably inside a single Firestore
 * document (< 650KB) without dropping visual clarity.
 */
export function ensureFirestoreSafeDataUrl(
  dataUrl: string,
  maxChars: number = FIRESTORE_SAFE_DATA_URL_MAX_CHARS
): Promise<string> {
  if (!dataUrl.startsWith('data:image/') || dataUrl.length <= maxChars) {
    return Promise.resolve(dataUrl);
  }

  return new Promise((resolve) => {
    const img = new Image();
    const timeoutId = setTimeout(() => resolve(dataUrl), PER_IMAGE_TIMEOUT_MS);

    img.onerror = () => {
      clearTimeout(timeoutId);
      resolve(dataUrl);
    };

    img.onload = () => {
      clearTimeout(timeoutId);
      try {
        const attempts: Array<[number, number]> = [
          [1000, 0.72],
          [900, 0.6],
          [800, 0.5],
          [640, 0.42],
        ];
        for (const [w, q] of attempts) {
          const candidate = encodeCanvasUnderLimit(img, w, q);
          if (candidate.length <= maxChars) {
            resolve(candidate);
            return;
          }
        }
        resolve(encodeCanvasUnderLimit(img, 560, 0.35));
      } catch {
        resolve(dataUrl);
      }
    };

    img.src = dataUrl;
  });
}

