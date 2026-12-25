import { prefersReducedMotion } from "../../lib/browser/reducedMotion";

declare global {
  interface Window {
    __portfolioReady?: boolean;
  }
}

/** Fired by loader.ts once the page is revealed; the flag covers bundles that load after it. */
export const READY_EVENT = "portfolio-ready";

export function onPortfolioReady(start: () => void): void {
  window.addEventListener(READY_EVENT, start);
  if (window.__portfolioReady) start();
}

/** For pointer-driven canvases: not on touch, not under reduced motion. */
export function onPointerMotionReady(start: () => void): void {
  if (prefersReducedMotion() || !window.matchMedia("(pointer: fine)").matches) return;
  onPortfolioReady(start);
}
