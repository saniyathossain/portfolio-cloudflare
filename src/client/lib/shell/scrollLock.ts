import { forceReflow } from "../effects/dom";

let isLocked = false;
let lockedScrollY = 0;

export function isScrollLocked(): boolean {
  return isLocked;
}

/**
 * Locks page scroll by pinning the body with `position: fixed` + a negative `top` (plain `overflow: hidden` resets
 * scrollTop to 0 in Chromium) and restores the real scroll position on unlock.
 */
export function applyScrollLock(on: boolean): void {
  if (on === isLocked) return;
  isLocked = on;
  const scrollY = on ? window.scrollY : lockedScrollY;
  const method = on ? "add" : "remove";
  document.documentElement.classList[method]("scroll-lock");
  document.body.classList[method]("scroll-lock");
  if (on) {
    lockedScrollY = scrollY;
    document.body.style.top = `${-scrollY}px`;
    return;
  }
  document.body.style.top = "";
  // Forces layout so scrollTo sees the restored height. Must be synchronous: the menu to modal hand-off re-locks right
  // after.
  forceReflow(document.body);
  // Explicit behavior:"instant" — html's `scroll-behavior: smooth` would otherwise animate the restore from 0.
  window.scrollTo({ top: scrollY, left: 0, behavior: "instant" });
}
