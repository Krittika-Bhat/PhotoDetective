"use client";

import type { Ref } from "react";
import { EvidencePolaroid } from "@/components/EvidencePolaroid";
import type { CaseTheory } from "@/lib/caseSchema";

export const EXPORT_CARD_WIDTH = 880;
export const EXPORT_CARD_HEIGHT = 1100; // Exact 4:5 social-share ratio

interface CaseFileExportCardProps {
  cardRef: Ref<HTMLDivElement>;
  imageDataUrl: string;
  imageDimensions: { width: number; height: number };
  caseTitle: string;
  theory: CaseTheory;
}

export function CaseFileExportCard({
  cardRef,
  imageDataUrl,
  imageDimensions,
  caseTitle,
  theory,
}: CaseFileExportCardProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-[-9999px] z-[-1]"
    >
      <div
        ref={cardRef}
        style={{
          width: `${EXPORT_CARD_WIDTH}px`,
          height: `${EXPORT_CARD_HEIGHT}px`,
        }}
        className="case-file-paper relative flex flex-col justify-between overflow-hidden border-[3px] border-ink/30 p-11 text-ink"
      >
        {/* Subtle inner dossier border */}
        <div className="pointer-events-none absolute inset-4 border border-ink/15" />

        {/* Header Row: Masthead, Case Title & SOLVED Stamp */}
        <header className="relative z-10 flex items-start justify-between gap-6 border-b border-ink/20 pb-5">
          <div className="max-w-[600px]">
            <div className="flex items-center gap-3">
              <span className="font-display text-xs tracking-[0.26em] text-ink/70 uppercase">
                PHOTO DETECTIVE
              </span>
              <span className="inline-block rounded-xs border border-evidence/80 px-2.5 py-0.5 font-display text-[11px] tracking-[0.22em] text-evidence uppercase">
                CASE #0042
              </span>
            </div>
            <h1 className="mt-2.5 font-display text-[30px] leading-tight tracking-[0.04em] text-ink">
              {caseTitle}
            </h1>
          </div>

          <div className="shrink-0 -rotate-6 rounded-sm border-[4px] border-evidence px-4 py-1.5 font-display text-2xl font-bold tracking-[0.22em] text-evidence uppercase shadow-[0_0_0_1px_rgba(200,48,43,0.3)]">
            SOLVED
          </div>
        </header>

        {/* Middle Feature: Polaroid + Chosen Theory Headline */}
        <div className="relative z-10 my-5 flex items-center gap-8">
          <div className="shrink-0 -rotate-2">
            <EvidencePolaroid
              src={imageDataUrl}
              alt="Case evidence polaroid"
              dimensions={imageDimensions}
              className="!max-w-[290px] !p-3 !pb-9 shadow-[0_18px_36px_rgba(20,17,15,0.45)]"
              imageClassName="max-h-[225px]"
            />
          </div>

          <div className="flex flex-1 flex-col justify-center">
            <span className="w-fit rounded-[2px] bg-ink px-3 py-1 font-sans text-xs font-semibold tracking-[0.18em] text-brass uppercase">
              {theory.genre}
            </span>
            <h2 className="mt-3 font-display text-[26px] leading-snug text-ink">
              {theory.title}
            </h2>
            <p className="mt-2 font-sans text-xs font-medium tracking-[0.16em] text-ink/60 uppercase">
              Official Case Resolution
            </p>
          </div>
        </div>

        {/* Chosen Story Timeline */}
        <div className="relative z-10 flex flex-1 flex-col justify-center space-y-4 border-l-2 border-ink/25 pl-5">
          <div>
            <span className="block font-sans text-[11px] font-bold tracking-[0.18em] text-ink/65 uppercase">
              Before &rarr;
            </span>
            <p className="mt-1 font-display text-[15.5px] leading-[1.52] text-ink/90">
              {theory.before}
            </p>
          </div>

          <div>
            <span className="block font-sans text-[11px] font-bold tracking-[0.18em] text-evidence uppercase">
              The Moment &rarr;
            </span>
            <p className="mt-1 font-display text-[15.5px] leading-[1.52] text-ink">
              {theory.moment}
            </p>
          </div>

          <div>
            <span className="block font-sans text-[11px] font-bold tracking-[0.18em] text-ink/65 uppercase">
              After
            </span>
            <p className="mt-1 font-display text-[15.5px] leading-[1.52] text-ink/90">
              {theory.after}
            </p>
          </div>
        </div>

        {/* Bottom Twist & Archive Footer */}
        <footer className="relative z-10 mt-5 border-t border-evidence/35 pt-4">
          <span className="block font-sans text-[11px] font-bold tracking-[0.18em] text-evidence uppercase">
            Twist
          </span>
          <p className="mt-1 font-display text-[17px] leading-snug text-evidence">
            {theory.twist}
          </p>

          <div className="mt-4 flex items-center justify-between border-t border-ink/15 pt-2.5 font-sans text-[10px] font-medium tracking-[0.2em] text-ink/55 uppercase">
            <span>Photo Detective Case Archive</span>
            <span>Classified Fiction</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
