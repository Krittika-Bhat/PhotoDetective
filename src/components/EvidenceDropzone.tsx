"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EvidencePolaroid } from "@/components/EvidencePolaroid";
import {
  EvidenceValidationError,
  processEvidenceImage,
  type ProcessedEvidence,
} from "@/lib/imageProcessor";

interface EvidenceDropzoneProps {
  evidence: ProcessedEvidence | null;
  isProcessing: boolean;
  onProcessingChange: (processing: boolean) => void;
  onEvidenceSelect: (evidence: ProcessedEvidence | null) => void;
}

export function EvidenceDropzone({
  evidence,
  isProcessing,
  onProcessingChange,
  onEvidenceSelect,
}: EvidenceDropzoneProps) {
  const prefersReducedMotion = useReducedMotion();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const dragCounterRef = useRef(0);

  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;

    setErrorMessage(null);
    onProcessingChange(true);

    try {
      const processed = await processEvidenceImage(file);
      onEvidenceSelect(processed);
    } catch (err) {
      if (err instanceof EvidenceValidationError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          "The darkroom hit a snag — couldn't develop that print. Try another JPG, PNG, or WebP photo.",
        );
      }
    } finally {
      onProcessingChange(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    void handleFile(file);
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragging(false);

    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  const openFilePicker = () => {
    if (isProcessing) return;
    fileInputRef.current?.click();
  };

  const openCameraPicker = () => {
    if (isProcessing) return;
    cameraInputRef.current?.click();
  };

  const handleClear = () => {
    setErrorMessage(null);
    onEvidenceSelect(null);
  };

  return (
    <div
      className="w-full"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Hidden standard file picker (supports desktop browse + mobile gallery/camera sheet) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleInputChange}
        className="sr-only"
        aria-label="Upload photo evidence"
      />

      {/* Hidden mobile camera capture input */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        onChange={handleInputChange}
        className="sr-only"
        aria-label="Take a photo with camera"
      />

      <AnimatePresence mode="wait">
        {!evidence ? (
          <motion.div
            key="dropzone"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.2 }}
          >
            <div
              className={`group relative flex min-h-[220px] w-full flex-col items-center justify-center rounded-sm border-2 border-dashed px-6 py-8 text-center transition-all duration-200 sm:min-h-[250px] ${
                isDragging
                  ? "border-brass bg-brass/10 shadow-[0_0_36px_rgba(201,164,92,0.18)]"
                  : "border-paper/45 bg-paper/[0.03] hover:border-paper/75 hover:bg-paper/[0.055]"
              }`}
            >
              {/* Subtle paper corner marks */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2.5 left-2.5 h-3 w-3 border-t border-l border-paper/35"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2.5 right-2.5 h-3 w-3 border-t border-r border-paper/35"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2.5 left-2.5 h-3 w-3 border-b border-l border-paper/35"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 bottom-2.5 h-3 w-3 border-r border-b border-paper/35"
              />

              <button
                type="button"
                onClick={openFilePicker}
                disabled={isProcessing}
                aria-busy={isProcessing}
                className="flex w-full cursor-pointer flex-col items-center rounded-sm px-2 py-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass disabled:cursor-not-allowed"
              >
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-paper/25 bg-ink/60 text-brass transition-transform duration-200 group-hover:scale-105">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.6}
                    className="h-5 w-5"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5"
                    />
                  </svg>
                </div>

                <span className="font-display text-lg tracking-[0.08em] text-paper sm:text-xl">
                  {isProcessing
                    ? "Developing evidence..."
                    : isDragging
                      ? "Drop evidence on the desk"
                      : "Place evidence here"}
                </span>

                <span className="mt-2 font-sans text-xs text-paper/75 sm:text-sm">
                  Drag &amp; drop or click to choose &bull; JPG, PNG, WebP up to 25 MB
                </span>
              </button>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={openCameraPicker}
                  disabled={isProcessing}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-sm border border-smoke/50 bg-ink/75 px-3.5 py-1.5 font-sans text-xs font-medium text-paper/90 transition-colors hover:border-brass/75 hover:text-brass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.7}
                    className="h-3.5 w-3.5"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Z"
                    />
                  </svg>
                  Use camera
                </button>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key={evidence.previewUrl}
            className="flex flex-col items-center py-3"
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0, y: -42, scale: 1.08, rotate: -7 }
            }
            animate={{ opacity: 1, y: 0, scale: 1, rotate: -2 }}
            exit={
              prefersReducedMotion ? undefined : { opacity: 0, scale: 0.94 }
            }
            transition={{
              type: "spring",
              stiffness: 290,
              damping: 15,
              mass: 0.9,
            }}
          >
            {/* Tilted Polaroid frame with pushpin */}
            <EvidencePolaroid
              src={evidence.previewUrl}
              alt={`Evidence photo: ${evidence.fileName}`}
              dimensions={evidence.processedDimensions}
              className={`transition-transform duration-200 ${
                isDragging ? "ring-2 ring-brass ring-offset-4 ring-offset-ink" : ""
              }`}
            />

            {/* Subtle swap / camera / clear actions below polaroid */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={openFilePicker}
                disabled={isProcessing}
                className="min-h-[36px] cursor-pointer rounded-sm border border-smoke/40 bg-ink/60 px-3 py-1.5 font-sans text-xs font-medium text-paper/90 transition-colors hover:border-brass/70 hover:text-brass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass disabled:cursor-not-allowed disabled:opacity-50"
              >
                Swap photo
              </button>
              <button
                type="button"
                onClick={openCameraPicker}
                disabled={isProcessing}
                className="min-h-[36px] cursor-pointer rounded-sm border border-smoke/40 bg-ink/60 px-3 py-1.5 font-sans text-xs font-medium text-paper/90 transition-colors hover:border-brass/70 hover:text-brass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass disabled:cursor-not-allowed disabled:opacity-50"
              >
                Retake
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={isProcessing}
                className="min-h-[36px] cursor-pointer rounded-sm px-2.5 py-1.5 font-sans text-xs text-smoke transition-colors hover:text-evidence-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass disabled:cursor-not-allowed disabled:opacity-50"
              >
                Clear
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Detective-style validation error */}
      <AnimatePresence>
        {errorMessage && (
          <motion.div
            role="alert"
            initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="mt-4 rounded-sm border border-evidence/65 bg-evidence/15 px-4 py-3 text-left"
          >
            <p className="font-sans text-xs font-semibold tracking-[0.14em] text-evidence-bright uppercase">
              Evidence Rejected
            </p>
            <p className="mt-1 font-sans text-sm leading-relaxed text-paper/95">
              {errorMessage}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
