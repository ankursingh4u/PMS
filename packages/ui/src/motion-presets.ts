import type { Transition } from "motion/react";

/** Springs for things that move (drawers, cards). 150-250ms feel, per docs/spec.md Animation rules. */
export const springPreset: Transition = {
  type: "spring",
  stiffness: 400,
  damping: 32,
  mass: 0.8,
};

/** Fades for things that appear (toasts). */
export const fadePreset: Transition = {
  type: "tween",
  duration: 0.2,
  ease: "easeOut",
};

export const fadeInUp = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 8 },
  transition: fadePreset,
};

export const shellIn = {
  initial: { opacity: 0, scale: 0.98 },
  animate: { opacity: 1, scale: 1 },
  transition: springPreset,
};
