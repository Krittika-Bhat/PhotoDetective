"use client";

import type { ReactNode, Ref } from "react";

interface PushpinProps {
  pinRef?: Ref<HTMLDivElement>;
  color?: "evidence" | "brass";
  className?: string;
}

export function Pushpin({
  pinRef,
  color = "evidence",
  className = "-top-3.5 left-1/2 -translate-x-1/2",
}: PushpinProps) {
  const headColor =
    color === "brass"
      ? "from-[#ecd399] via-brass to-[#7a5d26]"
      : "from-[#e2504a] via-evidence to-[#7d1916]";

  return (
    <div
      ref={pinRef}
      aria-hidden="true"
      className={`pointer-events-none absolute z-20 ${className}`}
    >
      {/* Pin shadow on paper */}
      <span className="absolute top-3.5 left-2 h-3.5 w-3.5 rounded-full bg-black/45 blur-[2px]" />
      {/* Brass pin shaft / collar */}
      <span className="absolute top-3 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full border border-ink/50 bg-brass shadow-sm" />
      {/* Pushpin head */}
      <span
        className={`relative block h-5 w-5 rounded-full border border-ink/40 bg-gradient-to-br ${headColor} shadow-[0_3px_6px_rgba(0,0,0,0.55)]`}
      >
        <span className="absolute top-1 left-1 h-1.5 w-1.5 rounded-full bg-white/60" />
      </span>
    </div>
  );
}

interface EvidencePolaroidProps {
  src: string;
  alt: string;
  dimensions?: { width: number; height: number };
  label?: string;
  pinRef?: Ref<HTMLDivElement>;
  className?: string;
  imageClassName?: string;
  children?: ReactNode;
}

export function EvidencePolaroid({
  src,
  alt,
  dimensions,
  label = "EXHIBIT A",
  pinRef,
  className = "",
  imageClassName = "max-h-60 sm:max-h-72",
  children,
}: EvidencePolaroidProps) {
  return (
    <div
      className={`relative w-fit max-w-[290px] rounded-[2px] bg-paper p-3 pb-10 text-ink shadow-[0_24px_48px_rgba(0,0,0,0.78),0_6px_14px_rgba(0,0,0,0.5)] sm:max-w-[340px] sm:p-3.5 sm:pb-11 ${className}`}
    >
      <Pushpin pinRef={pinRef} color="evidence" />

      {/* Photo mat */}
      <div className="relative overflow-hidden bg-ink shadow-[inset_0_0_12px_rgba(0,0,0,0.65)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          width={dimensions?.width}
          height={dimensions?.height}
          decoding="async"
          className={`block h-auto w-auto max-w-full object-contain ${imageClassName}`}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 shadow-[inset_0_0_24px_rgba(20,17,15,0.35)]"
        />
        {children}
      </div>

      {/* Bottom polaroid margin caption */}
      <div className="mt-3 flex items-center justify-between gap-3 px-0.5 font-display text-[11px] tracking-[0.12em] text-ink/85 uppercase">
        <span>{label}</span>
        {dimensions && (
          <span>
            {dimensions.width}&times;{dimensions.height}
          </span>
        )}
      </div>
    </div>
  );
}
