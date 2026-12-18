import {
  detectImageMimeFromBytes,
  type DetectedImageMime,
} from "@/lib/imageSignature";

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_IMAGE_DIMENSION = 1280;
export const ACCEPTED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

const ACCEPTED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];
const JPEG_QUALITY = 0.85;

export type EvidenceValidationErrorCode =
  | "INVALID_TYPE"
  | "FILE_TOO_LARGE"
  | "PROCESSING_FAILED";

export class EvidenceValidationError extends Error {
  code: EvidenceValidationErrorCode;

  constructor(code: EvidenceValidationErrorCode, message: string) {
    super(message);
    this.name = "EvidenceValidationError";
    this.code = code;
  }
}

export interface ProcessedEvidence {
  blob: Blob;
  previewUrl: string;
  dataUrl: string;
  mimeType: string;
  fileName: string;
  originalSize: number;
  processedSize: number;
  originalDimensions: { width: number; height: number };
  processedDimensions: { width: number; height: number };
}

function isSupportedImageFile(file: File): boolean {
  if (
    ACCEPTED_MIME_TYPES.includes(
      file.type as (typeof ACCEPTED_MIME_TYPES)[number],
    )
  ) {
    return true;
  }

  // Fallback for browsers that leave file.type empty on certain drag/drop sources
  if (!file.type) {
    const lowerName = file.name.toLowerCase();
    return ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  }

  return false;
}

export function validateEvidenceFile(file: File): void {
  if (!isSupportedImageFile(file)) {
    throw new EvidenceValidationError(
      "INVALID_TYPE",
      "Hold it, gumshoe — that file isn't photographic evidence. Only JPG, PNG, or WebP photos belong on this desk.",
    );
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    throw new EvidenceValidationError(
      "FILE_TOO_LARGE",
      `Too heavy for the case file (${sizeMb} MB). Keep the print under 25 MB before turning it in.`,
    );
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new EvidenceValidationError(
          "PROCESSING_FAILED",
          "The darkroom couldn't develop that photo. Try another JPG, PNG, or WebP file.",
        ),
      );
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(
            new EvidenceValidationError(
              "PROCESSING_FAILED",
              "Failed to compress the evidence print. Please try another photo.",
            ),
          );
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality,
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(
          new EvidenceValidationError(
            "PROCESSING_FAILED",
            "Could not encode the processed evidence print.",
          ),
        );
      }
    };
    reader.onerror = () =>
      reject(
        new EvidenceValidationError(
          "PROCESSING_FAILED",
          "Could not encode the processed evidence print.",
        ),
      );
    reader.readAsDataURL(blob);
  });
}

export async function detectRealImageMime(
  file: File,
): Promise<DetectedImageMime> {
  const headerSlice = file.slice(0, 16);
  const headerBuffer = await headerSlice.arrayBuffer();
  const detected = detectImageMimeFromBytes(new Uint8Array(headerBuffer));

  if (!detected) {
    throw new EvidenceValidationError(
      "INVALID_TYPE",
      "Nice try, gumshoe — that file's wearing a fake mustache. Only real JPG, PNG, or WebP images belong on this desk.",
    );
  }

  return detected;
}

export async function processEvidenceImage(
  file: File,
): Promise<ProcessedEvidence> {
  validateEvidenceFile(file);
  const realMime = await detectRealImageMime(file);

  const sourceUrl = URL.createObjectURL(file);

  try {
    const img = await loadImageElement(sourceUrl);
    const origWidth = img.naturalWidth || img.width;
    const origHeight = img.naturalHeight || img.height;

    if (!origWidth || !origHeight) {
      throw new EvidenceValidationError(
        "PROCESSING_FAILED",
        "That print looks blank or corrupted. Try a different photograph.",
      );
    }

    const longestSide = Math.max(origWidth, origHeight);
    const scale =
      longestSide > MAX_IMAGE_DIMENSION ? MAX_IMAGE_DIMENSION / longestSide : 1;

    const targetWidth = Math.max(1, Math.round(origWidth * scale));
    const targetHeight = Math.max(1, Math.round(origHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new EvidenceValidationError(
        "PROCESSING_FAILED",
        "Your browser couldn't open the darkroom canvas.",
      );
    }

    // Fill warm dark/paper base before drawing in case of transparent PNGs
    ctx.fillStyle = "#14110F";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const outputMime =
      realMime === "image/webp" ? "image/webp" : "image/jpeg";
    const blob = await canvasToBlob(canvas, outputMime, JPEG_QUALITY);
    const dataUrl = await blobToDataUrl(blob);
    const previewUrl = URL.createObjectURL(blob);

    return {
      blob,
      previewUrl,
      dataUrl,
      mimeType: blob.type || outputMime,
      fileName: file.name,
      originalSize: file.size,
      processedSize: blob.size,
      originalDimensions: { width: origWidth, height: origHeight },
      processedDimensions: { width: targetWidth, height: targetHeight },
    };
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}
