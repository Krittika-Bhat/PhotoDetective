"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import { EvidencePolaroid, Pushpin } from "@/components/EvidencePolaroid";
import { TheoryCard } from "@/components/TheoryCard";
import { TypewriterText } from "@/components/TypewriterText";
import type { CaseReport } from "@/lib/caseSchema";
import { exportCaseFilePng } from "@/lib/exportCaseFile";
import type { ProcessedEvidence } from "@/lib/imageProcessor";

const CaseFileExportCard = dynamic(
  () =>
    import("@/components/CaseFileExportCard").then(
      (mod) => mod.CaseFileExportCard,
    ),
  { ssr: false },
);

interface CaseCorkboardProps {
  evidence: ProcessedEvidence;
  report: CaseReport;
  solvedIndex: number | null;
  theoryVersions: [number, number, number];
  reinvestigatingMap: Record<number, boolean>;
  reinvestigateErrors: Record<number, string | null>;
  onChooseTheory: (index: number) => void;
  onReinvestigateTheory: (index: number, nextGenre: string) => void;
  onReset: () => void;
}

interface StringLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const CLUE_ROTATIONS = ["-rotate-2", "rotate-1", "-rotate-1"] as const;
const FOLDER_OFFSETS = ["md:ml-0", "md:ml-4", "md:ml-1.5"] as const;

export function CaseCorkboard({
  evidence,
  report,
  solvedIndex,
  theoryVersions,
  reinvestigatingMap,
  reinvestigateErrors,
  onChooseTheory,
  onReinvestigateTheory,
  onReset,
}: CaseCorkboardProps) {
  const prefersReducedMotion = useReducedMotion();

  const boardRef = useRef<HTMLDivElement>(null);
  const exportCardRef = useRef<HTMLDivElement>(null);
  const polaroidAnchorRef = useRef<HTMLDivElement>(null);
  const folderAnchorRefs = useRef<Array<HTMLDivElement | null>>([
    null,
    null,
    null,
  ]);

  const [lines, setLines] = useState<StringLine[]>([]);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const measureStrings = useCallback(() => {
    const boardEl = boardRef.current;
    const polaroidEl = polaroidAnchorRef.current;
    if (!boardEl || !polaroidEl) return;

    const boardRect = boardEl.getBoundingClientRect();
    const startRect = polaroidEl.getBoundingClientRect();

    // Only compute lines when desktop 2-column layout is visible (md+)
    if (boardRect.width === 0 || startRect.width === 0) return;

    const x1 = startRect.left + startRect.width / 2 - boardRect.left;
    const y1 = startRect.top + startRect.height / 2 - boardRect.top;

    const nextLines: StringLine[] = [];
    for (let i = 0; i < 3; i++) {
      const targetEl = folderAnchorRefs.current[i];
      if (!targetEl) continue;
      const endRect = targetEl.getBoundingClientRect();
      nextLines.push({
        x1,
        y1,
        x2: endRect.left + endRect.width / 2 - boardRect.left,
        y2: endRect.top + endRect.height / 2 - boardRect.top,
      });
    }

    if (nextLines.length === 3) {
      setLines(nextLines);
    }
  }, []);

  useLayoutEffect(() => {
    const frameId = requestAnimationFrame(measureStrings);
    return () => cancelAnimationFrame(frameId);
  }, [
    measureStrings,
    evidence.previewUrl,
    report.caseTitle,
    report.theories,
    solvedIndex,
    reinvestigateErrors,
  ]);

  useEffect(() => {
    const boardEl = boardRef.current;
    if (!boardEl) return;

    const observer = new ResizeObserver(() => {
      measureStrings();
    });
    observer.observe(boardEl);
    window.addEventListener("resize", measureStrings);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measureStrings);
    };
  }, [measureStrings]);

  const solvedTheory =
    solvedIndex !== null ? report.theories[solvedIndex] ?? null : null;

  const handleDownloadCaseFile = async () => {
    if (!exportCardRef.current || !solvedTheory || isExporting) return;

    setIsExporting(true);
    setExportError(null);

    try {
      await exportCaseFilePng(exportCardRef.current, report.caseTitle);
    } catch {
      setExportError(
        "The darkroom press jammed while exporting that dossier. Try again?",
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <section aria-label="Investigation corkboard" className="w-full">
      {/* Offscreen 4:5 PNG Export Poster when a theory is chosen */}
      {solvedTheory && (
        <CaseFileExportCard
          cardRef={exportCardRef}
          imageDataUrl={evidence.dataUrl}
          imageDimensions={evidence.processedDimensions}
          caseTitle={report.caseTitle}
          theory={solvedTheory}
        />
      )}

      {/* Corkboard Header: CASE #0042 stamp + typed caseTitle */}
      <div className="mb-6 flex flex-col items-center gap-3 text-center">
        <div className="case-stamp inline-block -rotate-2 rounded-sm border-2 border-evidence/85 px-4 py-1 font-display text-xs tracking-[0.26em] text-evidence-bright uppercase select-none sm:text-sm">
          CASE #0042
        </div>

        <TypewriterText
          key={report.caseTitle}
          as="h1"
          text={report.caseTitle}
          speedMs={28}
          startDelayMs={120}
          className="max-w-2xl font-display text-2xl leading-snug tracking-[0.06em] text-paper drop-shadow-[0_2px_16px_rgba(201,164,92,0.18)] sm:text-3xl"
        />
      </div>

      {/* Framed Corkboard Surface */}
      <div
        ref={boardRef}
        className="corkboard-surface relative mx-auto w-full overflow-hidden rounded-sm border-2 border-brass/30 p-5 shadow-[0_28px_72px_rgba(0,0,0,0.85),inset_0_0_70px_rgba(0,0,0,0.65)] sm:p-8 lg:p-10"
      >
        {/* Brass corner rivets */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 left-2.5 h-2.5 w-2.5 rounded-full border border-ink/60 bg-brass/75 shadow-xs"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 right-2.5 h-2.5 w-2.5 rounded-full border border-ink/60 bg-brass/75 shadow-xs"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2.5 left-2.5 h-2.5 w-2.5 rounded-full border border-ink/60 bg-brass/75 shadow-xs"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 bottom-2.5 h-2.5 w-2.5 rounded-full border border-ink/60 bg-brass/75 shadow-xs"
        />

        {/* Red SVG strings connecting polaroid pushpin to the 3 folders (hidden on mobile) */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 hidden h-full w-full md:block"
        >
          {lines.map((line, index) => {
            const midX = (line.x1 + line.x2) / 2;
            const sag = 22 + index * 12;
            const controlY = (line.y1 + line.y2) / 2 + sag;
            const pathD = `M ${line.x1} ${line.y1} Q ${midX} ${controlY} ${line.x2} ${line.y2}`;
            const stringDelay = 0.92 + index * 0.14;
            const isDimmedString =
              solvedIndex !== null && solvedIndex !== index;

            return (
              <motion.path
                key={index}
                d={pathD}
                fill="none"
                stroke="#C8302B"
                strokeWidth={2}
                strokeLinecap="round"
                style={{
                  filter: "drop-shadow(0 2px 3px rgba(0, 0, 0, 0.7))",
                }}
                initial={
                  prefersReducedMotion
                    ? false
                    : { pathLength: 0, opacity: 0 }
                }
                animate={{
                  pathLength: 1,
                  opacity: isDimmedString ? 0.35 : 0.92,
                }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : {
                        pathLength: {
                          delay: stringDelay,
                          duration: 0.42,
                          ease: "easeInOut",
                        },
                        opacity: {
                          delay: stringDelay,
                          duration: 0.2,
                        },
                      }
                }
              />
            );
          })}
        </svg>

        {/* Responsive Corkboard Grid: vertical stack on mobile, 2 columns on md+ */}
        <div className="relative z-20 grid grid-cols-1 items-start gap-8 md:grid-cols-[0.86fr_1.14fr] md:gap-9 lg:gap-12">
          {/* Left / Center-Left: Pinned Polaroid + 3 Sticky-Note Clues */}
          <div className="flex flex-col items-center gap-5 md:pt-6">
            {/* Clue 1 pinned slightly offset above the polaroid */}
            <motion.div
              initial={
                prefersReducedMotion ? false : { opacity: 0, y: -10, scale: 0.92 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { delay: 0.45, duration: 0.3, ease: "easeOut" }
              }
              className={`relative w-full max-w-[270px] self-center rounded-[2px] bg-[#E8D59E] px-4 py-3 pt-4 text-left text-ink shadow-[0_10px_22px_rgba(0,0,0,0.55)] md:ml-2 md:self-start ${CLUE_ROTATIONS[0]}`}
            >
              <Pushpin
                color="brass"
                className="-top-2.5 left-1/2 -translate-x-1/2 scale-75"
              />
              <span className="block font-sans text-[10px] font-bold tracking-[0.18em] text-evidence-ink uppercase">
                Clue 01
              </span>
              <p className="mt-1 font-display text-xs leading-snug text-ink/90 sm:text-[13px]">
                {report.photoClues[0]}
              </p>
            </motion.div>

            {/* Step 1: Polaroid drops onto the corkboard */}
            <div className="relative flex justify-center py-2">
              {/* Static anchor matching top-center pushpin position for SVG strings */}
              <div
                ref={polaroidAnchorRef}
                aria-hidden="true"
                className="pointer-events-none absolute top-1 left-1/2 h-2 w-2 -translate-x-1/2"
              />

              <motion.div
                onAnimationComplete={measureStrings}
                initial={
                  prefersReducedMotion
                    ? false
                    : { opacity: 0, y: -34, scale: 1.08, rotate: -6 }
                }
                animate={{ opacity: 1, y: 0, scale: 1, rotate: -2 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : {
                        type: "spring",
                        stiffness: 280,
                        damping: 16,
                        mass: 0.9,
                      }
                }
              >
                <EvidencePolaroid
                  src={evidence.previewUrl}
                  alt={`Evidence photo: ${evidence.fileName}`}
                  dimensions={evidence.processedDimensions}
                  imageClassName="max-h-52 sm:max-h-60"
                />
              </motion.div>
            </div>

            {/* Clues 2 & 3 pinned below left & right of the polaroid */}
            <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
              {[1, 2].map((clueIdx) => (
                <motion.div
                  key={clueIdx}
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0, y: 12, scale: 0.92 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : {
                          delay: 0.45 + clueIdx * 0.14,
                          duration: 0.3,
                          ease: "easeOut",
                        }
                  }
                  className={`relative mx-auto w-full max-w-[270px] rounded-[2px] bg-[#E8D59E] px-4 py-3 pt-4 text-left text-ink shadow-[0_10px_22px_rgba(0,0,0,0.55)] ${CLUE_ROTATIONS[clueIdx]}`}
                >
                  <Pushpin
                    color="brass"
                    className="-top-2.5 left-1/2 -translate-x-1/2 scale-75"
                  />
                  <span className="block font-sans text-[10px] font-bold tracking-[0.18em] text-evidence-ink uppercase">
                    Clue 0{clueIdx + 1}
                  </span>
                  <p className="mt-1 font-display text-xs leading-snug text-ink/90 sm:text-[13px]">
                    {report.photoClues[clueIdx]}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Right Column: 3 Full Case-File Theory Cards */}
          <div className="flex flex-col gap-6">
            {report.theories.map((theory, index) => (
              <div
                key={`slot-${index}`}
                className={`relative ${FOLDER_OFFSETS[index]}`}
              >
                {/* Static left-edge anchor matching the folder pushpin for SVG strings */}
                <div
                  ref={(el) => {
                    folderAnchorRefs.current[index] = el;
                  }}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-10 left-0 h-2 w-2"
                />

                <TheoryCard
                  index={index}
                  caseTitle={report.caseTitle}
                  theory={theory}
                  version={theoryVersions[index]}
                  isSolved={solvedIndex === index}
                  isDimmed={solvedIndex !== null && solvedIndex !== index}
                  isReinvestigating={Boolean(reinvestigatingMap[index])}
                  reinvestigateError={reinvestigateErrors[index]}
                  appearDelaySec={1.4 + index * 0.18}
                  onReinvestigate={onReinvestigateTheory}
                  onChoose={onChooseTheory}
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Export error if PNG export fails */}
      {exportError && (
        <div
          role="alert"
          className="mx-auto mt-5 max-w-md rounded-sm border border-evidence/65 bg-evidence/15 px-4 py-2.5 text-center font-sans text-xs text-paper"
        >
          {exportError}
        </div>
      )}

      {/* Bottom Actions: Download Case File (when solved) + New Investigation */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
        {solvedTheory && (
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleDownloadCaseFile()}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-sm border border-brass bg-brass px-5 py-2 font-sans text-xs font-semibold tracking-[0.15em] text-ink uppercase shadow-[0_6px_24px_rgba(201,164,92,0.28)] transition-all hover:bg-brass/90 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass disabled:cursor-not-allowed disabled:opacity-65"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3"
              />
            </svg>
            {isExporting ? "Developing dossier..." : "Download case file"}
          </button>
        )}

        <button
          type="button"
          onClick={onReset}
          className="min-h-[42px] cursor-pointer rounded-sm border border-smoke/45 bg-ink/70 px-5 py-2 font-sans text-xs font-medium tracking-[0.16em] text-paper/90 uppercase transition-all hover:border-brass hover:text-brass active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass"
        >
          Investigate Another Photo
        </button>
      </div>
    </section>
  );
}
