"use client";

import { useEffect } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "framer-motion";

const REST_X_PERCENT = 50;
const REST_Y_PERCENT = 38;
const FOLLOW_RANGE_X = 28;
const FOLLOW_RANGE_Y = 24;

export function DeskLamp() {
  const prefersReducedMotion = useReducedMotion();

  const targetX = useMotionValue(REST_X_PERCENT);
  const targetY = useMotionValue(REST_Y_PERCENT);

  const smoothX = useSpring(targetX, { stiffness: 65, damping: 22, mass: 0.8 });
  const smoothY = useSpring(targetY, { stiffness: 65, damping: 22, mass: 0.8 });

  useEffect(() => {
    if (prefersReducedMotion) {
      targetX.set(REST_X_PERCENT);
      targetY.set(REST_Y_PERCENT);
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      const width = window.innerWidth || 1;
      const height = window.innerHeight || 1;
      const normalizedX = event.clientX / width - 0.5;
      const normalizedY = event.clientY / height - 0.5;

      targetX.set(REST_X_PERCENT + normalizedX * FOLLOW_RANGE_X);
      targetY.set(REST_Y_PERCENT + normalizedY * FOLLOW_RANGE_Y);
    };

    const handlePointerLeave = () => {
      targetX.set(REST_X_PERCENT);
      targetY.set(REST_Y_PERCENT);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("pointerleave", handlePointerLeave);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, [prefersReducedMotion, targetX, targetY]);

  const background = useMotionTemplate`
    radial-gradient(560px circle at ${smoothX}% ${smoothY}%, rgba(201, 164, 92, 0.16), rgba(234, 223, 200, 0.05) 36%, transparent 72%),
    radial-gradient(960px circle at ${smoothX}% ${smoothY}%, rgba(201, 164, 92, 0.07), transparent 68%)
  `;

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
      style={{ background }}
    />
  );
}
