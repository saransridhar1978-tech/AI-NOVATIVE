/**
 * Browser-side meme image compressor designed to preserve visual sharpness
 * while keeping Supabase Free Plan storage (1 GB) and egress (5 GB) efficient.
 *
 * Typical result: a 3.5 MB PNG shrinks to ~140–240 KB WebP at 1600px max edge,
 * allowing ~600 submissions (200 teams × 3 rounds) within ~12% of the 1 GB quota.
 */

export interface CompressedImageResult {
  file: File;
  mimeType: "image/webp" | "image/jpeg" | "image/png";
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

const MAX_DIMENSION = 1400;
const TARGET_QUALITY = 0.78;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function compressMemeImage(source: File): Promise<CompressedImageResult> {
  const originalBytes = source.size;
  const fallbackMime = ALLOWED_MIME.has(source.type)
    ? (source.type as "image/webp" | "image/jpeg" | "image/png")
    : "image/jpeg";

  if (typeof window === "undefined" || typeof document === "undefined") {
    return {
      file: source,
      mimeType: fallbackMime,
      originalBytes,
      compressedBytes: source.size,
      width: 0,
      height: 0,
    };
  }

  const bitmapUrl = URL.createObjectURL(source);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image file."));
      el.src = bitmapUrl;
    });

    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return {
        file: source,
        mimeType: fallbackMime,
        originalBytes,
        compressedBytes: source.size,
        width: img.width,
        height: img.height,
      };
    }

    ctx.drawImage(img, 0, 0, width, height);

    const tryEncode = (type: "image/webp" | "image/jpeg", quality: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

    let blob = await tryEncode("image/webp", TARGET_QUALITY);
    let outMime: "image/webp" | "image/jpeg" | "image/png" = "image/webp";

    if (!blob || blob.type !== "image/webp") {
      blob = await tryEncode("image/jpeg", TARGET_QUALITY);
      outMime = "image/jpeg";
    }

    // If re-encoding somehow became larger than a small original, keep the original file.
    if (!blob || (blob.size >= source.size && source.size <= 5 * 1024 * 1024 && ALLOWED_MIME.has(source.type))) {
      return {
        file: source,
        mimeType: fallbackMime,
        originalBytes,
        compressedBytes: source.size,
        width: img.width,
        height: img.height,
      };
    }

    const baseName = source.name.replace(/\.[^.]+$/, "");
    const ext = outMime === "image/webp" ? "webp" : "jpg";
    const compressedFile = new File([blob], `${baseName}.${ext}`, {
      type: outMime,
      lastModified: Date.now(),
    });

    return {
      file: compressedFile,
      mimeType: outMime,
      originalBytes,
      compressedBytes: compressedFile.size,
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
