import type { CaseReport, StoryTone } from "@/lib/caseSchema";
import type { ProcessedEvidence } from "@/lib/imageProcessor";

export const CASE_HISTORY_STORAGE_KEY = "photo-detective:case-history:v1";
export const MAX_SAVED_CASES = 10;

export interface SavedCaseEntry {
  id: string;
  caseTitle: string;
  createdAt: string;
  tone: StoryTone;
  thumbnailDataUrl: string;
  imageDataUrl: string;
  imageDimensions: { width: number; height: number };
  fileName: string;
  report: CaseReport;
  solvedIndex: number | null;
}

export interface HistoryPersistResult {
  ok: boolean;
  entries: SavedCaseEntry[];
  warning?: string;
  error?: string;
}

export function generateCaseId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `case-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isQuotaExceededError(error: unknown): boolean {
  if (error instanceof DOMException) {
    return (
      error.name === "QuotaExceededError" ||
      error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
      error.code === 22 ||
      error.code === 1014
    );
  }
  if (error instanceof Error) {
    return /quota/i.test(error.message);
  }
  return false;
}

function isValidSavedCase(item: unknown): item is SavedCaseEntry {
  if (!item || typeof item !== "object") return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.caseTitle === "string" &&
    typeof candidate.createdAt === "string" &&
    typeof candidate.thumbnailDataUrl === "string" &&
    typeof candidate.imageDataUrl === "string" &&
    Boolean(candidate.report) &&
    typeof candidate.report === "object"
  );
}

export function loadCaseHistory(): SavedCaseEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CASE_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidSavedCase).slice(0, MAX_SAVED_CASES);
  } catch {
    return [];
  }
}

function tryWriteEntries(
  entries: SavedCaseEntry[],
  previousEntries: SavedCaseEntry[],
): HistoryPersistResult {
  if (typeof window === "undefined") {
    return { ok: false, entries: previousEntries };
  }

  const capped = entries.slice(0, MAX_SAVED_CASES);

  try {
    window.localStorage.setItem(
      CASE_HISTORY_STORAGE_KEY,
      JSON.stringify(capped),
    );
    return { ok: true, entries: capped };
  } catch (err) {
    if (!isQuotaExceededError(err)) {
      return {
        ok: false,
        entries: previousEntries,
        error: "Could not access browser storage to save this case file.",
      };
    }

    // Attempt trimming oldest entries one by one so the newest case still fits
    for (let keepCount = capped.length - 1; keepCount >= 1; keepCount--) {
      const subset = capped.slice(0, keepCount);
      try {
        window.localStorage.setItem(
          CASE_HISTORY_STORAGE_KEY,
          JSON.stringify(subset),
        );
        return {
          ok: true,
          entries: subset,
          warning:
            "Browser storage is nearly full — older case files were cleared to save this one.",
        };
      } catch (retryErr) {
        if (!isQuotaExceededError(retryErr)) {
          break;
        }
      }
    }

    return {
      ok: false,
      entries: previousEntries,
      error:
        "Case drawer storage is full. Delete older case files in the Case files drawer to free up space.",
    };
  }
}

export function saveNewCaseToHistory(
  entry: SavedCaseEntry,
): HistoryPersistResult {
  const existing = loadCaseHistory().filter((item) => item.id !== entry.id);
  return tryWriteEntries([entry, ...existing], existing);
}

export function updateSavedCaseInHistory(
  id: string,
  updater: (existing: SavedCaseEntry) => SavedCaseEntry,
): HistoryPersistResult {
  const existing = loadCaseHistory();
  const index = existing.findIndex((item) => item.id === id);
  if (index === -1) {
    return { ok: true, entries: existing };
  }
  const updated = [...existing];
  updated[index] = updater(existing[index]);
  return tryWriteEntries(updated, existing);
}

export function deleteCaseFromHistory(id: string): HistoryPersistResult {
  const existing = loadCaseHistory();
  const next = existing.filter((item) => item.id !== id);
  return tryWriteEntries(next, existing);
}

export async function createThumbnailDataUrl(
  sourceDataUrl: string,
  maxSide = 160,
): Promise<string> {
  if (typeof document === "undefined") return sourceDataUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (!width || !height) {
        resolve(sourceDataUrl);
        return;
      }

      const scale = Math.min(1, maxSide / Math.max(width, height));
      const targetW = Math.max(1, Math.round(width * scale));
      const targetH = Math.max(1, Math.round(height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(sourceDataUrl);
        return;
      }

      ctx.fillStyle = "#14110F";
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "medium";
      ctx.drawImage(img, 0, 0, targetW, targetH);

      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = () => resolve(sourceDataUrl);
    img.src = sourceDataUrl;
  });
}

export function reconstructEvidenceFromCase(
  entry: SavedCaseEntry,
): ProcessedEvidence {
  const match = entry.imageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
  const mimeType = match?.[1] || "image/jpeg";
  const base64 = match?.[2] || "";

  let blob: Blob;
  if (base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    blob = new Blob([bytes], { type: mimeType });
  } else {
    blob = new Blob([], { type: mimeType });
  }

  const previewUrl = URL.createObjectURL(blob);

  return {
    blob,
    previewUrl,
    dataUrl: entry.imageDataUrl,
    mimeType,
    fileName: entry.fileName || "evidence.jpg",
    originalSize: blob.size,
    processedSize: blob.size,
    originalDimensions: entry.imageDimensions,
    processedDimensions: entry.imageDimensions,
  };
}
