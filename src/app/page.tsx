"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import { CaseHistoryDrawer } from "@/components/CaseHistoryDrawer";
import { EvidenceDropzone } from "@/components/EvidenceDropzone";
import { TypewriterText } from "@/components/TypewriterText";
import {
  createThumbnailDataUrl,
  deleteCaseFromHistory,
  generateCaseId,
  loadCaseHistory,
  reconstructEvidenceFromCase,
  saveNewCaseToHistory,
  updateSavedCaseInHistory,
  type HistoryPersistResult,
  type SavedCaseEntry,
} from "@/lib/caseHistory";
import {
  ALLOWED_TONES,
  type CaseReport,
  type CaseTheory,
  type StoryTone,
} from "@/lib/caseSchema";
import type { ProcessedEvidence } from "@/lib/imageProcessor";

const InvestigationLoader = dynamic(
  () =>
    import("@/components/InvestigationLoader").then(
      (mod) => mod.InvestigationLoader,
    ),
  { ssr: false },
);

const CaseCorkboard = dynamic(
  () =>
    import("@/components/CaseCorkboard").then((mod) => mod.CaseCorkboard),
  { ssr: false },
);

type StorageNotice = {
  type: "warning" | "error";
  message: string;
} | null;

export default function Home() {
  const prefersReducedMotion = useReducedMotion();
  const [evidence, setEvidence] = useState<ProcessedEvidence | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [selectedTone, setSelectedTone] = useState<StoryTone>("Mixed");
  const [isInvestigating, setIsInvestigating] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [caseReport, setCaseReport] = useState<CaseReport | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  const [activeCaseId, setActiveCaseId] = useState<string | null>(null);
  const [solvedIndex, setSolvedIndex] = useState<number | null>(null);
  const [theoryVersions, setTheoryVersions] = useState<
    [number, number, number]
  >([0, 0, 0]);
  const [reinvestigatingMap, setReinvestigatingMap] = useState<
    Record<number, boolean>
  >({});
  const [reinvestigateErrors, setReinvestigateErrors] = useState<
    Record<number, string | null>
  >({});

  const [savedCases, setSavedCases] = useState<SavedCaseEntry[]>([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [storageNotice, setStorageNotice] = useState<StorageNotice>(null);

  useEffect(() => {
    const frameId = requestAnimationFrame(() => {
      setSavedCases(loadCaseHistory());
      setIsOffline(typeof navigator !== "undefined" && !navigator.onLine);
    });

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    const previewUrl = evidence?.previewUrl;
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [evidence]);

  const applyPersistResult = (result: HistoryPersistResult) => {
    setSavedCases(result.entries);
    if (result.error) {
      setStorageNotice({ type: "error", message: result.error });
    } else if (result.warning) {
      setStorageNotice({ type: "warning", message: result.warning });
    }
  };

  const handleEvidenceSelect = (nextEvidence: ProcessedEvidence | null) => {
    setEvidence(nextEvidence);
    setApiError(null);
    setCaseReport(null);
    setActiveCaseId(null);
    setSolvedIndex(null);
    setTheoryVersions([0, 0, 0]);
    setReinvestigatingMap({});
    setReinvestigateErrors({});
  };

  const handleReset = () => {
    handleEvidenceSelect(null);
    setSelectedTone("Mixed");
  };

  const handleInvestigate = async () => {
    if (!evidence || isProcessingImage || isInvestigating) return;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOffline(true);
      setApiError(
        "The telegraph line's down — you're offline. Reconnect and try again?",
      );
      return;
    }

    setIsInvestigating(true);
    setApiError(null);
    setCaseReport(null);
    setActiveCaseId(null);
    setSolvedIndex(null);
    setTheoryVersions([0, 0, 0]);
    setReinvestigatingMap({});
    setReinvestigateErrors({});

    try {
      const formData = new FormData();
      formData.append(
        "image",
        evidence.blob,
        evidence.fileName || "evidence.jpg",
      );
      formData.append("tone", selectedTone);

      const response = await fetch("/api/investigate", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as
        | (CaseReport & { error?: never })
        | { error?: string }
        | null;

      if (!response.ok) {
        const message =
          payload && "error" in payload && payload.error
            ? payload.error
            : "The trail went cold. Try again?";
        setApiError(message);
        return;
      }

      if (!payload || !("caseTitle" in payload)) {
        setApiError("The lab dossier came back unreadable. Try again?");
        return;
      }

      const newCaseId = generateCaseId();
      const thumbnailDataUrl = await createThumbnailDataUrl(evidence.dataUrl);
      const entry: SavedCaseEntry = {
        id: newCaseId,
        caseTitle: payload.caseTitle,
        createdAt: new Date().toISOString(),
        tone: selectedTone,
        thumbnailDataUrl,
        imageDataUrl: evidence.dataUrl,
        imageDimensions: evidence.processedDimensions,
        fileName: evidence.fileName,
        report: payload,
        solvedIndex: null,
      };

      const persistResult = saveNewCaseToHistory(entry);
      applyPersistResult(persistResult);

      setCaseReport(payload);
      setActiveCaseId(persistResult.ok ? newCaseId : null);
    } catch {
      const offlineNow = typeof navigator !== "undefined" && !navigator.onLine;
      if (offlineNow) setIsOffline(true);
      setApiError(
        offlineNow
          ? "The telegraph line's down — you're offline. Reconnect and try again?"
          : "The trail went cold. Try again?",
      );
    } finally {
      setIsInvestigating(false);
    }
  };

  const handleChooseTheory = (index: number) => {
    const nextSolvedIndex = solvedIndex === index ? null : index;
    setSolvedIndex(nextSolvedIndex);

    if (activeCaseId) {
      const result = updateSavedCaseInHistory(activeCaseId, (existing) => ({
        ...existing,
        solvedIndex: nextSolvedIndex,
      }));
      applyPersistResult(result);
    }
  };

  const handleReinvestigateTheory = async (
    index: number,
    nextGenre: string,
  ) => {
    if (!evidence || !caseReport || reinvestigatingMap[index]) return;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOffline(true);
      setReinvestigateErrors((prev) => ({
        ...prev,
        [index]:
          "The telegraph line's down — reconnect before chasing this lead.",
      }));
      return;
    }

    setReinvestigatingMap((prev) => ({ ...prev, [index]: true }));
    setReinvestigateErrors((prev) => ({ ...prev, [index]: null }));

    try {
      const formData = new FormData();
      formData.append(
        "image",
        evidence.blob,
        evidence.fileName || "evidence.jpg",
      );
      formData.append("tone", selectedTone);
      formData.append("mode", "single");
      formData.append("targetGenre", nextGenre);
      formData.append("previousTitle", caseReport.theories[index].title);
      formData.append("caseTitle", caseReport.caseTitle);

      const response = await fetch("/api/investigate", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as
        | { theory?: CaseTheory; error?: string }
        | null;

      if (!response.ok) {
        setReinvestigateErrors((prev) => ({
          ...prev,
          [index]:
            payload?.error || "That lead hit a dead end. Try again?",
        }));
        return;
      }

      const nextTheory = payload?.theory;
      if (!nextTheory) {
        setReinvestigateErrors((prev) => ({
          ...prev,
          [index]: "That lead came back smudged. Try reinvestigating again?",
        }));
        return;
      }

      const updatedTheories = [
        ...caseReport.theories,
      ] as CaseReport["theories"];
      updatedTheories[index] = nextTheory;
      const updatedReport: CaseReport = {
        ...caseReport,
        theories: updatedTheories,
      };

      setCaseReport(updatedReport);

      if (activeCaseId) {
        const persistResult = updateSavedCaseInHistory(
          activeCaseId,
          (existing) => ({
            ...existing,
            report: updatedReport,
          }),
        );
        applyPersistResult(persistResult);
      }

      setTheoryVersions((prev) => {
        const next: [number, number, number] = [...prev];
        next[index] += 1;
        return next;
      });
    } catch {
      const offlineNow = typeof navigator !== "undefined" && !navigator.onLine;
      if (offlineNow) setIsOffline(true);
      setReinvestigateErrors((prev) => ({
        ...prev,
        [index]: offlineNow
          ? "The telegraph line's down — you're offline. Reconnect and try again?"
          : "That lead hit a dead end. Try again?",
      }));
    } finally {
      setReinvestigatingMap((prev) => ({ ...prev, [index]: false }));
    }
  };

  const handleReopenCase = (entry: SavedCaseEntry) => {
    const restoredEvidence = reconstructEvidenceFromCase(entry);
    setEvidence(restoredEvidence);
    setSelectedTone(entry.tone || "Mixed");
    setCaseReport(entry.report);
    setActiveCaseId(entry.id);
    setSolvedIndex(entry.solvedIndex ?? null);
    setApiError(null);
    setTheoryVersions([0, 0, 0]);
    setReinvestigatingMap({});
    setReinvestigateErrors({});
    setIsDrawerOpen(false);
  };

  const handleDeleteCase = (id: string) => {
    const result = deleteCaseFromHistory(id);
    applyPersistResult(result);
    if (activeCaseId === id) {
      setActiveCaseId(null);
    }
  };

  const canInvestigate =
    Boolean(evidence) && !isProcessingImage && !isInvestigating && !isOffline;

  const isResultsView = Boolean(caseReport && evidence);
  const isLoadingView = Boolean(isInvestigating && evidence);

  return (
    <>
      <CaseHistoryDrawer
        isOpen={isDrawerOpen}
        cases={savedCases}
        activeCaseId={activeCaseId}
        storageNotice={storageNotice}
        onOpenChange={setIsDrawerOpen}
        onSelectCase={handleReopenCase}
        onDeleteCase={handleDeleteCase}
        onDismissNotice={() => setStorageNotice(null)}
      />

      <main
        className={`mx-auto flex w-full flex-1 flex-col items-center justify-center px-4 pt-16 pb-10 sm:px-6 sm:py-14 ${
          isResultsView ? "max-w-6xl" : "max-w-2xl"
        }`}
      >
        {/* Offline status notice */}
        {isOffline && (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 w-full max-w-lg rounded-sm border border-brass/60 bg-brass/12 px-4 py-2.5 text-left"
          >
            <p className="font-sans text-xs font-semibold tracking-[0.14em] text-brass uppercase">
              Line Dead (Offline)
            </p>
            <p className="mt-1 font-sans text-xs leading-relaxed text-paper/90">
              The telegraph line&apos;s down. Reconnect to investigate a new
              photo — archived Case files are still open for inspection.
            </p>
          </div>
        )}

        {/* Inline storage-full notice when drawer is closed */}
        {storageNotice && !isDrawerOpen && (
          <div
            role="alert"
            className={`mb-6 flex w-full max-w-lg items-start justify-between gap-3 rounded-sm border px-4 py-2.5 text-left ${
              storageNotice.type === "error"
                ? "border-evidence/70 bg-evidence/15 text-paper"
                : "border-brass/60 bg-brass/12 text-paper"
            }`}
          >
            <p className="font-sans text-xs leading-relaxed">
              {storageNotice.message}
            </p>
            <button
              type="button"
              onClick={() => setStorageNotice(null)}
              aria-label="Dismiss storage notice"
              className="shrink-0 cursor-pointer font-sans text-xs text-smoke hover:text-paper focus-visible:outline-2 focus-visible:outline-brass"
            >
              &times;
            </button>
          </div>
        )}

        {isResultsView && caseReport && evidence ? (
          <CaseCorkboard
            key={activeCaseId ?? caseReport.caseTitle}
            evidence={evidence}
            report={caseReport}
            solvedIndex={solvedIndex}
            theoryVersions={theoryVersions}
            reinvestigatingMap={reinvestigatingMap}
            reinvestigateErrors={reinvestigateErrors}
            onChooseTheory={handleChooseTheory}
            onReinvestigateTheory={(idx, genre) =>
              void handleReinvestigateTheory(idx, genre)
            }
            onReset={handleReset}
          />
        ) : (
          <div className="flex w-full flex-col items-center text-center">
            {/* Case Header */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="flex flex-col items-center gap-3.5"
            >
              <div className="case-stamp inline-block -rotate-2 rounded-sm border-2 border-evidence/85 px-4 py-1 font-display text-xs tracking-[0.26em] text-evidence-bright uppercase select-none sm:text-sm">
                CASE #0042
              </div>

              <h1 className="font-display text-3xl tracking-[0.14em] text-paper drop-shadow-[0_2px_18px_rgba(201,164,92,0.18)] sm:text-5xl">
                PHOTO DETECTIVE
              </h1>
            </motion.div>

            {isLoadingView && evidence ? (
              <InvestigationLoader evidence={evidence} />
            ) : (
              <>
                {/* Hero Typewriter Line */}
                <div className="mt-4 max-w-md">
                  <TypewriterText
                    text="Every photo has a story. Let's find it."
                    className="font-display text-base leading-relaxed tracking-[0.04em] text-brass/95 sm:text-lg"
                  />
                </div>

                {/* Evidence Upload / Polaroid Preview */}
                <section
                  aria-label="Evidence upload"
                  className="mt-8 w-full max-w-lg sm:mt-9"
                >
                  <EvidenceDropzone
                    evidence={evidence}
                    isProcessing={isProcessingImage || isInvestigating}
                    onProcessingChange={setIsProcessingImage}
                    onEvidenceSelect={handleEvidenceSelect}
                  />
                  <p className="mt-3 px-2 font-sans text-xs leading-relaxed text-smoke">
                    Photos are sent to Google&apos;s Gemini API to write the
                    story and are not stored by this app.
                  </p>
                </section>

                {/* Tone Selector */}
                <section
                  aria-label="Story tone"
                  className="mt-7 flex w-full max-w-lg flex-col items-center gap-3 sm:mt-8"
                >
                  <span className="font-sans text-xs font-medium tracking-[0.2em] text-smoke uppercase">
                    Tone
                  </span>

                  <div
                    role="group"
                    aria-label="Select story tone"
                    className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5"
                  >
                    {ALLOWED_TONES.map((tone) => {
                      const isSelected = selectedTone === tone;
                      return (
                        <button
                          key={tone}
                          type="button"
                          disabled={isInvestigating}
                          aria-pressed={isSelected}
                          onClick={() => setSelectedTone(tone)}
                          className={`min-h-[40px] cursor-pointer rounded-sm border px-3.5 py-1.5 font-sans text-xs font-medium tracking-wide transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm ${
                            isSelected
                              ? "border-brass bg-brass/15 text-brass shadow-[0_0_16px_rgba(201,164,92,0.16)]"
                              : "border-smoke/40 bg-ink/55 text-paper/85 hover:border-brass/60 hover:text-paper"
                          }`}
                        >
                          {tone}
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Investigate Action */}
                <div className="mt-7 sm:mt-8">
                  <button
                    type="button"
                    disabled={!canInvestigate}
                    onClick={() => void handleInvestigate()}
                    className={`inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-sm border px-8 py-3 font-display text-base tracking-[0.16em] uppercase transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass sm:text-lg ${
                      canInvestigate
                        ? "cursor-pointer border-evidence bg-evidence text-[#FFF9EF] shadow-[0_6px_26px_rgba(200,48,43,0.38)] hover:bg-evidence/90 active:translate-y-[1px]"
                        : "cursor-not-allowed border-smoke/35 bg-ink/40 text-smoke opacity-70"
                    }`}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1.8}
                      className="h-4 w-4 sm:h-5 sm:w-5"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="m21 21-4.35-4.35m1.85-5.15a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"
                      />
                    </svg>
                    Investigate
                  </button>
                </div>

                {/* API Error Banner */}
                {apiError && (
                  <div
                    role="alert"
                    className="mt-6 w-full max-w-lg rounded-sm border border-evidence/65 bg-evidence/15 px-4 py-3 text-left"
                  >
                    <p className="font-sans text-xs font-semibold tracking-[0.14em] text-evidence-bright uppercase">
                      Trail Gone Cold
                    </p>
                    <p className="mt-1 font-sans text-sm leading-relaxed text-paper/95">
                      {apiError}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>
    </>
  );
}
