// Screenshot images in the worker, made with OffscreenCanvas: a small JPEG thumbnail for the activity block and a
// compressed JPEG of the screenshot itself, so each request carries far less base64 and still shows the model the
// same page at the same size (point coordinates keep their CSS pixels).
function bytesOf(base64: string): Uint8Array<ArrayBuffer> {
  const raw = base64.includes(',') ? base64.slice(base64.indexOf(',') + 1) : base64;
  return Uint8Array.from(atob(raw), c => c.charCodeAt(0));
}

function base64Of(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

async function bitmapOf(base64: string, mimeType: string): Promise<ImageBitmap> {
  const bitmap = await createImageBitmap(new Blob([bytesOf(base64)], { type: mimeType }));
  return bitmap;
}

async function toJpeg(
  bitmap: ImageBitmap,
  width: number,
  height: number,
  quality: number,
): Promise<string | undefined> {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (!context) return undefined;
  // White behind the image: a JPEG has no transparency, and transparent pixels would turn black.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
  return base64Of(new Uint8Array(await blob.arrayBuffer()));
}

export async function thumbnail(base64: string, mimeType: string, max = 240): Promise<string | undefined> {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') return undefined;
  try {
    const bitmap = await bitmapOf(base64, mimeType);
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const data = await toJpeg(bitmap, width, height, 0.7);
    bitmap.close();
    return data ? `data:image/jpeg;base64,${data}` : undefined;
  } catch {
    return undefined;
  }
}

/**
 * A screenshot at its own dimensions as a JPEG, or undefined when the browser cannot make one. A PNG page shot is a
 * couple of megabytes of base64; the JPEG is a small fraction of that and costs the model the same pixels.
 */
export async function compressScreenshot(
  base64: string,
  mimeType: string,
): Promise<{ data: string; mediaType: string } | undefined> {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') return undefined;
  try {
    const bitmap = await bitmapOf(base64, mimeType);
    const data = await toJpeg(bitmap, bitmap.width, bitmap.height, 0.78);
    bitmap.close();
    return data ? { data, mediaType: 'image/jpeg' } : undefined;
  } catch {
    return undefined;
  }
}
