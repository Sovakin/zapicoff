export const SPRING = { type: 'spring', stiffness: 260, damping: 28 };

export const FADE_IN = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: SPRING
};

export const STAGGER_PARENT = {
  animate: { transition: { staggerChildren: 0.08, delayChildren: 0.04 } }
};

export const STAGGER_CHILD = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0, transition: SPRING }
};
