"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

interface TypewriterTextProps {
  text: string;
  as?: "p" | "h1" | "h2";
  className?: string;
  speedMs?: number;
  startDelayMs?: number;
  charsPerTick?: number;
  hideCursorWhenDone?: boolean;
  cursorClassName?: string;
}

export function TypewriterText({
  text,
  as: Component = "p",
  className = "",
  speedMs = 36,
  startDelayMs = 220,
  charsPerTick = 1,
  hideCursorWhenDone = false,
  cursorClassName = "bg-brass",
}: TypewriterTextProps) {
  const prefersReducedMotion = useReducedMotion();
  const [visibleCount, setVisibleCount] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion) {
      const id = requestAnimationFrame(() => setVisibleCount(text.length));
      return () => cancelAnimationFrame(id);
    }

    const resetId = requestAnimationFrame(() => setVisibleCount(0));
    let intervalId: ReturnType<typeof setInterval> | undefined;
    const delayId = setTimeout(() => {
      intervalId = setInterval(() => {
        setVisibleCount((prev) => {
          if (prev >= text.length) {
            if (intervalId) clearInterval(intervalId);
            return prev;
          }
          return Math.min(text.length, prev + Math.max(1, charsPerTick));
        });
      }, speedMs);
    }, startDelayMs);

    return () => {
      cancelAnimationFrame(resetId);
      clearTimeout(delayId);
      if (intervalId) clearInterval(intervalId);
    };
  }, [charsPerTick, prefersReducedMotion, speedMs, startDelayMs, text]);

  const displayedText = text.slice(0, visibleCount);
  const isDone = visibleCount >= text.length;
  const showCursor = !(hideCursorWhenDone && isDone) && !prefersReducedMotion;

  return (
    <Component className={`relative ${className}`}>
      <span className="sr-only">{text}</span>
      {/* Invisible copy reserves exact wrapped height so typing causes zero layout shift */}
      <span aria-hidden="true" className="invisible select-none">
        {text}
      </span>
      <span aria-hidden="true" className="absolute inset-0">
        {displayedText}
        {showCursor && (
          <span
            className={`ml-0.5 inline-block h-[1em] w-[2px] translate-y-[0.12em] ${cursorClassName} ${
              isDone ? "animate-pulse opacity-75" : "opacity-100"
            }`}
          />
        )}
      </span>
    </Component>
  );
}
