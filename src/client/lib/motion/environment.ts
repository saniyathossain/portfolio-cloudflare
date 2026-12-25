/** Pointer and motion capabilities, read once at load. */
import { prefersReducedMotion } from "../../../lib/browser/reducedMotion";
const reduce = prefersReducedMotion();
const finePointer = window.matchMedia("(pointer: fine)").matches;
const coarsePointer = window.matchMedia("(pointer: coarse)").matches;

export const motionEnvironment = {
  reduce,
  /** Desktop-only enhancements (magnetic CTAs, tilt, spring floats) need a fine pointer and no reduced-motion. */
  canEnhance: finePointer && !reduce,
  /** Touch parallax is half the desktop ranges — present but cheap. */
  parallaxScale: coarsePointer ? 0.5 : 1,
} as const;
