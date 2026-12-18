"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { SavedCaseEntry } from "@/lib/caseHistory";

interface CaseHistoryDrawerProps {
  isOpen: boolean;
  cases: SavedCaseEntry[];
  activeCaseId: string | null;
  storageNotice: { type: "warning" | "error"; message: string } | null;
  onOpenChange: (open: boolean) => void;
  onSelectCase: (entry: SavedCaseEntry) => void;
  onDeleteCase: (id: string) => void;
  onDismissNotice: () => void;
}

function formatCaseDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function CaseHistoryDrawer({
  isOpen,
  cases,
  activeCaseId,
  storageNotice,
  onOpenChange,
  onSelectCase,
  onDeleteCase,
  onDismissNotice,
}: CaseHistoryDrawerProps) {
  const prefersReducedMotion = useReducedMotion();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      const focusTimer = requestAnimationFrame(() => {
        closeButtonRef.current?.focus();
      });

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          onOpenChange(false);
          return;
        }

        if (e.key === "Tab" && panelRef.current) {
          const focusable = panelRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          );
          if (focusable.length === 0) return;

          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      };

      window.addEventListener("keydown", handleKeyDown);
      return () => {
        cancelAnimationFrame(focusTimer);
        window.removeEventListener("keydown", handleKeyDown);
      };
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
  }, [isOpen, onOpenChange]);

  return (
    <>
      {/* Top-right "Case files" trigger */}
      <div className="fixed top-4 right-4 z-30">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => onOpenChange(true)}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-sm border border-brass/45 bg-ink/85 px-3.5 py-1.5 font-sans text-xs font-medium tracking-[0.14em] text-paper uppercase shadow-[0_8px_24px_rgba(0,0,0,0.6)] backdrop-blur-xs transition-all hover:border-brass hover:text-brass active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.7}
            className="h-4 w-4 text-brass"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M2.25 12.75V12A2.25 2.25 0 0 1 4.5 9.75h15A2.25 2.25 0 0 1 21.75 12v.75m-8.69-6.44-2.12-2.12a1.5 1.5 0 0 0-1.061-.44H4.5A2.25 2.25 0 0 0 2.25 6v12a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9a2.25 2.25 0 0 0-2.25-2.25h-5.379a1.5 1.5 0 0 1-1.06-.44Z"
            />
          </svg>
          <span>Case files</span>
          {cases.length > 0 && (
            <span className="rounded-xs bg-brass/20 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-brass">
              {cases.length}
            </span>
          )}
        </button>
      </div>

      {/* Side Drawer */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            {/* Backdrop */}
            <motion.div
              aria-hidden="true"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
              onClick={() => onOpenChange(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            />

            {/* Drawer panel */}
            <motion.aside
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-label="Case files"
              initial={prefersReducedMotion ? false : { x: "100%" }}
              animate={{ x: 0 }}
              exit={prefersReducedMotion ? undefined : { x: "100%" }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 320, damping: 32 }
              }
              className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-brass/30 bg-ink text-paper shadow-[-20px_0_60px_rgba(0,0,0,0.85)]"
            >
              {/* Drawer Header */}
              <div className="flex items-start justify-between gap-4 border-b border-smoke/25 px-5 py-4">
                <div>
                  <h2 className="font-display text-xl tracking-[0.1em] text-paper uppercase">
                    Case files
                  </h2>
                  <p className="mt-0.5 font-sans text-xs text-smoke">
                    Last 10 dossiers kept in this precinct&apos;s drawer
                  </p>
                </div>

                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="Close case files drawer"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm border border-smoke/40 text-paper/90 transition-colors hover:border-brass hover:text-brass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass"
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
                      d="M6 18 18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>

              {/* Storage-full warning or error */}
              {storageNotice && (
                <div
                  role="alert"
                  className={`mx-5 mt-4 flex items-start justify-between gap-3 rounded-sm border px-3.5 py-2.5 text-left ${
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
                    onClick={onDismissNotice}
                    aria-label="Dismiss storage notice"
                    className="shrink-0 cursor-pointer font-sans text-xs text-smoke hover:text-paper focus-visible:outline-2 focus-visible:outline-brass"
                  >
                    &times;
                  </button>
                </div>
              )}

              {/* Saved Cases List */}
              <div className="flex-1 overflow-y-auto px-5 py-4">
                {cases.length === 0 ? (
                  <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-sm border border-dashed border-smoke/35 px-6 py-10 text-center">
                    <p className="font-display text-base text-paper/90">
                      The filing cabinet is empty.
                    </p>
                    <p className="mt-2 font-sans text-xs leading-relaxed text-smoke">
                      Investigate a photograph to archive up to 10 case files here.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {cases.map((entry) => {
                      const chosenTheory =
                        entry.solvedIndex !== null
                          ? entry.report.theories[entry.solvedIndex]
                          : null;
                      const isActive = entry.id === activeCaseId;

                      return (
                        <li
                          key={entry.id}
                          className={`group rounded-sm border transition-colors ${
                            isActive
                              ? "border-brass/75 bg-brass/[0.08]"
                              : "border-smoke/30 bg-paper/[0.03] hover:border-brass/45"
                          }`}
                        >
                          <div className="flex items-start gap-3 p-3">
                            {/* Reopen clickable area */}
                            <button
                              type="button"
                              onClick={() => onSelectCase(entry)}
                              className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 rounded-xs text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass"
                            >
                              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-[2px] border border-paper/25 bg-ink">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={entry.thumbnailDataUrl}
                                  alt={`Thumbnail for ${entry.caseTitle}`}
                                  width={64}
                                  height={64}
                                  loading="lazy"
                                  decoding="async"
                                  className="h-full w-full object-cover"
                                />
                              </div>

                              <div className="min-w-0 flex-1">
                                <p className="line-clamp-2 font-display text-sm leading-snug text-paper group-hover:text-brass">
                                  {entry.caseTitle}
                                </p>

                                {chosenTheory ? (
                                  <p className="mt-1 line-clamp-1 font-sans text-xs text-paper/90">
                                    <span className="mr-1.5 inline-block rounded-[2px] bg-evidence/20 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-evidence-bright uppercase">
                                      Solved
                                    </span>
                                    {chosenTheory.genre}: {chosenTheory.title}
                                  </p>
                                ) : (
                                  <p className="mt-1 font-sans text-xs text-smoke">
                                    Open lead &bull; 3 theories
                                  </p>
                                )}

                                <p className="mt-1 font-sans text-[11px] text-smoke">
                                  {formatCaseDate(entry.createdAt)}
                                </p>
                              </div>
                            </button>

                            {/* Delete button */}
                            <button
                              type="button"
                              onClick={() => onDeleteCase(entry.id)}
                              aria-label={`Delete case ${entry.caseTitle}`}
                              title="Delete case"
                              className="mt-0.5 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-transparent text-smoke transition-colors hover:border-evidence/40 hover:bg-evidence/15 hover:text-evidence-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-evidence"
                            >
                              <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth={1.8}
                                className="h-4 w-4"
                                aria-hidden="true"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                                />
                              </svg>
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
