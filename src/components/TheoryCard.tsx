"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Pushpin } from "@/components/EvidencePolaroid";
import { TypewriterText } from "@/components/TypewriterText";
import type { CaseTheory } from "@/lib/caseSchema";

const REINVESTIGATE_GENRES = [
  "Mystery",
  "Noir Thriller",
  "Romance",
  "Comedy",
  "Sci-Fi",
  "Horror",
] as const;

interface TheoryCardProps {
  index: number;
  caseTitle: string;
  theory: CaseTheory;
  version: number;
  isSolved: boolean;
  isDimmed: boolean;
  isReinvestigating: boolean;
  reinvestigateError?: string | null;
  appearDelaySec: number;
  onReinvestigate: (index: number, nextGenre: string) => void;
  onChoose: (index: number) => void;
}

function buildPlainTextStory(caseTitle: string, theory: CaseTheory): string {
  return [
    `CASE #0042 — ${caseTitle}`,
    `[${theory.genre}] ${theory.title}`,
    "",
    "BEFORE:",
    theory.before,
    "",
    "THE MOMENT:",
    theory.moment,
    "",
    "AFTER:",
    theory.after,
    "",
    `TWIST: ${theory.twist}`,
  ].join("\n");
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy
    }
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function TheoryCard({
  index,
  caseTitle,
  theory,
  version,
  isSolved,
  isDimmed,
  isReinvestigating,
  reinvestigateError,
  appearDelaySec,
  onReinvestigate,
  onChoose,
}: TheoryCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const [genreOverride, setGenreOverride] = useState<{
    base: string;
    value: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const selectedGenre =
    genreOverride && genreOverride.base === theory.genre
      ? genreOverride.value
      : theory.genre;

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const genreChoices = useMemo(() => {
    const seen = new Set<string>([theory.genre.toLowerCase()]);
    const list = [theory.genre];
    for (const option of REINVESTIGATE_GENRES) {
      if (!seen.has(option.toLowerCase())) {
        seen.add(option.toLowerCase());
        list.push(option);
      }
    }
    return list;
  }, [theory.genre]);

  // If this card was just reinvestigated (version > 0), type immediately instead of waiting for corkboard stagger
  const baseStartMs = version > 0 ? 80 : Math.round(appearDelaySec * 1000) + 180;
  const storyKey = `${index}-${version}-${theory.title}`;

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(
      buildPlainTextStory(caseTitle, theory),
    );
    if (ok) {
      setCopied(true);
    }
  };

  return (
    <motion.article
      initial={prefersReducedMotion ? false : { opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : {
              delay: appearDelaySec,
              type: "spring",
              stiffness: 230,
              damping: 22,
            }
      }
      className={`relative transition-all duration-300 ${
        isDimmed
          ? "opacity-45 saturate-[0.72] hover:opacity-80 focus-within:opacity-95"
          : "opacity-100"
      }`}
    >
      {/* Folder manila tab */}
      <div className="inline-flex items-center gap-2 rounded-t-sm border border-b-0 border-ink/25 bg-[#D5C29B] px-3 py-0.5 font-sans text-[10px] font-semibold tracking-[0.18em] text-ink/85 uppercase">
        <span>File 0{index + 1}</span>
        {isSolved && (
          <span className="font-bold text-evidence-ink">&bull; Closed</span>
        )}
      </div>

      {/* Aged paper folder body */}
      <div
        className={`case-file-paper relative rounded-sm rounded-tl-none border px-5 py-5 pl-7 text-left text-ink shadow-[0_14px_30px_rgba(0,0,0,0.68)] transition-all duration-200 hover:shadow-[0_18px_38px_rgba(0,0,0,0.78)] sm:px-6 sm:py-5 sm:pl-8 ${
          isSolved
            ? "border-evidence/70 ring-2 ring-evidence/35"
            : "border-ink/25 hover:border-ink/45"
        }`}
      >
        <Pushpin color="evidence" className="top-4 -left-2.5 scale-90" />

        {/* SOLVED rubber stamp */}
        <AnimatePresence>
          {isSolved && (
            <motion.div
              key="solved-stamp"
              initial={
                prefersReducedMotion
                  ? false
                  : { opacity: 0, scale: 1.55, rotate: -14 }
              }
              animate={{ opacity: 0.94, scale: 1, rotate: -6 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.9 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 360, damping: 18 }
              }
              aria-label="Solved case theory"
              className="pointer-events-none absolute top-3.5 right-4 z-20 rounded-sm border-[3px] border-evidence px-3 py-1 font-display text-sm font-bold tracking-[0.22em] text-evidence-ink uppercase shadow-[0_0_0_1px_rgba(200,48,43,0.35)] select-none sm:top-4 sm:right-5 sm:text-base"
            >
              SOLVED
            </motion.div>
          )}
        </AnimatePresence>

        {/* Genre badge & Theory Title */}
        <div className="pr-24 sm:pr-28">
          <span className="inline-block rounded-[2px] bg-ink px-2.5 py-0.5 font-sans text-[11px] font-semibold tracking-[0.16em] text-brass uppercase">
            {theory.genre}
          </span>

          <h2 className="mt-2 font-display text-lg leading-snug text-ink sm:text-xl">
            {theory.title}
          </h2>
        </div>

        {/* Mini Timeline: Before -> The Moment -> After */}
        <div className="mt-4 space-y-3.5 border-l-2 border-ink/20 pl-4">
          {/* Before */}
          <div className="relative">
            <span
              aria-hidden="true"
              className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full border border-ink/40 bg-[#C9A45C]"
            />
            <div className="flex items-center gap-1.5 font-sans text-[10px] font-bold tracking-[0.18em] text-ink/80 uppercase">
              <span>Before</span>
              <span aria-hidden="true">&rarr;</span>
            </div>
            <TypewriterText
              key={`before-${storyKey}`}
              text={theory.before}
              speedMs={16}
              charsPerTick={4}
              startDelayMs={baseStartMs}
              hideCursorWhenDone
              cursorClassName="bg-ink/70"
              className="mt-1 font-display text-[13px] leading-relaxed text-ink/90 sm:text-sm"
            />
          </div>

          {/* The Moment */}
          <div className="relative">
            <span
              aria-hidden="true"
              className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full border border-ink/40 bg-evidence"
            />
            <div className="flex items-center gap-1.5 font-sans text-[10px] font-bold tracking-[0.18em] text-evidence-ink uppercase">
              <span>The Moment</span>
              <span aria-hidden="true">&rarr;</span>
            </div>
            <TypewriterText
              key={`moment-${storyKey}`}
              text={theory.moment}
              speedMs={16}
              charsPerTick={4}
              startDelayMs={baseStartMs + 280}
              hideCursorWhenDone
              cursorClassName="bg-ink/70"
              className="mt-1 font-display text-[13px] leading-relaxed text-ink/95 sm:text-sm"
            />
          </div>

          {/* After */}
          <div className="relative">
            <span
              aria-hidden="true"
              className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full border border-ink/40 bg-ink"
            />
            <div className="font-sans text-[10px] font-bold tracking-[0.18em] text-ink/80 uppercase">
              After
            </div>
            <TypewriterText
              key={`after-${storyKey}`}
              text={theory.after}
              speedMs={16}
              charsPerTick={4}
              startDelayMs={baseStartMs + 560}
              hideCursorWhenDone
              cursorClassName="bg-ink/70"
              className="mt-1 font-display text-[13px] leading-relaxed text-ink/90 sm:text-sm"
            />
          </div>
        </div>

        {/* Twist line in evidence red */}
        <div className="mt-4 border-t border-evidence/30 pt-3">
          <span className="block font-sans text-[10px] font-bold tracking-[0.18em] text-evidence-ink uppercase">
            Twist
          </span>
          <TypewriterText
            key={`twist-${storyKey}`}
            text={theory.twist}
            speedMs={18}
            charsPerTick={3}
            startDelayMs={baseStartMs + 840}
            hideCursorWhenDone
            cursorClassName="bg-evidence"
            className="mt-1 font-display text-sm leading-snug text-evidence-ink sm:text-[15px]"
          />
        </div>

        {/* Per-card reinvestigate error */}
        {reinvestigateError && (
          <div
            role="alert"
            className="mt-3 rounded-xs border border-evidence/60 bg-evidence/10 px-3 py-2 font-sans text-xs text-ink"
          >
            {reinvestigateError}
          </div>
        )}

        {/* Action Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-ink/15 pt-3.5">
          {/* Reinvestigate + Genre override */}
          <div className="flex flex-wrap items-center gap-1.5">
            <label htmlFor={`genre-select-${index}`} className="sr-only">
              Genre for File 0{index + 1} reinvestigation
            </label>
            <select
              id={`genre-select-${index}`}
              value={selectedGenre}
              disabled={isReinvestigating}
              onChange={(e) =>
                setGenreOverride({
                  base: theory.genre,
                  value: e.target.value,
                })
              }
              className="min-h-[34px] max-w-[170px] cursor-pointer truncate rounded-xs border border-ink/30 bg-paper/80 px-2 py-1 font-sans text-xs font-medium text-ink transition-colors hover:border-ink/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-55"
            >
              {genreChoices.map((genre) => (
                <option key={genre} value={genre}>
                  {genre}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={isReinvestigating}
              onClick={() => onReinvestigate(index, selectedGenre)}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xs border border-ink/35 bg-ink/[0.06] px-2.5 py-1 font-sans text-xs font-semibold text-ink transition-all hover:border-ink hover:bg-ink/12 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-55"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                className={`h-3.5 w-3.5 ${
                  isReinvestigating ? "animate-spin motion-reduce:animate-none" : ""
                }`}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182"
                />
              </svg>
              {isReinvestigating ? "Reinvestigating..." : "Reinvestigate"}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Copy story */}
            <button
              type="button"
              disabled={isReinvestigating}
              onClick={() => void handleCopy()}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xs border border-ink/35 bg-paper/75 px-2.5 py-1 font-sans text-xs font-semibold text-ink transition-all hover:border-ink hover:bg-paper active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-55"
            >
              {copied ? "Copied!" : "Copy story"}
            </button>

            {/* Choose this theory */}
            <button
              type="button"
              aria-pressed={isSolved}
              disabled={isReinvestigating}
              onClick={() => onChoose(index)}
              className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xs border px-3 py-1 font-sans text-xs font-semibold transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-evidence disabled:cursor-not-allowed disabled:opacity-55 ${
                isSolved
                  ? "border-evidence bg-evidence text-[#FFF9EF] shadow-[0_2px_10px_rgba(200,48,43,0.35)] hover:bg-evidence/90"
                  : "border-evidence/75 bg-evidence/10 text-evidence-ink hover:bg-evidence hover:text-[#FFF9EF]"
              }`}
            >
              {isSolved ? "Solved" : "Choose this theory"}
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
