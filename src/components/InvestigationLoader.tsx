"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EvidencePolaroid } from "@/components/EvidencePolaroid";
import type { ProcessedEvidence } from "@/lib/imageProcessor";

const STATUS_LINES = [
  "Dusting for fingerprints...",
  "Interviewing the background...",
  "Following the shadows...",
] as const;

interface InvestigationLoaderProps {
  evidence: ProcessedEvidence;
}

export function InvestigationLoader({ evidence }: InvestigationLoaderProps) {
  const prefersReducedMotion = useReducedMotion();
  const [statusIndex, setStatusIndex] = useState(0);

  useEffect(() => {
    const intervalId = setInterval(() => {
      setStatusIndex((prev) => (prev + 1) % STATUS_LINES.length);
    }, 2200);

    return () => clearInterval(intervalId);
  }, []);

  const currentStatus = STATUS_LINES[statusIndex];

  return (
    <motion.section
      aria-label="Investigating evidence"
      initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25 }}
      className="mt-8 flex w-full max-w-lg flex-col items-center py-3 sm:mt-9"
    >
      <div className="-rotate-2">
        <EvidencePolaroid
          src={evidence.previewUrl}
          alt={`Inspecting evidence photo: ${evidence.fileName}`}
          dimensions={evidence.processedDimensions}
        >
          {/* Dimming veil so the magnifying beam stands out */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-ink/25"
          />

          {/* Sweeping magnifying glass overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <motion.div
              className="relative flex items-center justify-center"
              initial={false}
              animate={
                prefersReducedMotion
                  ? { x: 8, y: -4, rotate: -6 }
                  : {
                      x: ["-36%", "34%", "18%", "-30%", "-36%"],
                      y: ["-24%", "-14%", "24%", "18%", "-24%"],
                      rotate: [-10, 8, -4, 12, -10],
                    }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : {
                      duration: 4.8,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }
              }
            >
              {/* Soft spotlight pool inside the lens */}
              <div
                className="absolute h-28 w-28 -translate-x-2 -translate-y-2 rounded-full"
                style={{
                  background:
                    "radial-gradient(circle, rgba(234, 223, 200, 0.26) 0%, rgba(201, 164, 92, 0.14) 48%, transparent 72%)",
                }}
              />

              {/* Magnifying glass SVG */}
              <svg
                viewBox="0 0 96 96"
                fill="none"
                className="relative h-24 w-24 drop-shadow-[0_8px_16px_rgba(0,0,0,0.75)] sm:h-28 sm:w-28"
              >
                {/* Glass tint */}
                <circle
                  cx="40"
                  cy="40"
                  r="24"
                  fill="rgba(234, 223, 200, 0.12)"
                />
                {/* Outer brass bezel */}
                <circle
                  cx="40"
                  cy="40"
                  r="24"
                  stroke="#C9A45C"
                  strokeWidth="4.5"
                />
                {/* Inner brass rim highlight */}
                <circle
                  cx="40"
                  cy="40"
                  r="21"
                  stroke="rgba(234, 223, 200, 0.45)"
                  strokeWidth="1"
                />
                {/* Lens glare arc */}
                <path
                  d="M25 32 A17 17 0 0 1 42 23"
                  stroke="rgba(234, 223, 200, 0.65)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                {/* Brass neck */}
                <path
                  d="M57.5 57.5 L64 64"
                  stroke="#C9A45C"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                {/* Dark walnut handle */}
                <path
                  d="M62 62 L82 82"
                  stroke="#14110F"
                  strokeWidth="9"
                  strokeLinecap="round"
                />
                <path
                  d="M62 62 L82 82"
                  stroke="#C9A45C"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeOpacity="0.28"
                />
              </svg>
            </motion.div>
          </div>
        </EvidencePolaroid>
      </div>

      {/* Rotating status line */}
      <div
        role="status"
        aria-live="polite"
        className="mt-7 flex min-h-[2rem] items-center justify-center px-4"
      >
        <AnimatePresence mode="wait">
          <motion.p
            key={currentStatus}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -5 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.25 }}
            className="font-display text-base tracking-[0.06em] text-brass sm:text-lg"
          >
            {currentStatus}
          </motion.p>
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
