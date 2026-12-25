import { useEffect, useRef, useState } from "preact/hooks";
import type { SwapDirection } from "../../enums/SwapDirection";
import { prefersReducedMotion } from "../../lib/browser/reducedMotion";
import { stepIndex, swapDirectionOf } from "../../lib/heroCard";

const SWAP_CLASSES = [
  "is-swapping-next",
  "is-swapping-prev",
  "is-swap-instant",
  "is-entering-next",
  "is-entering-prev",
];

/** Reading layout forces the browser to flush pending style changes. */
function forceReflow(element: HTMLElement): number {
  return element.offsetWidth;
}

/**
 * Index and transition of the hero card carousel. The swap classes are toggled imperatively on stable nodes (never via
 * render) so rapid clicks retarget the transition instead of restarting it.
 */
export function useCardSwap(cardCount: number, swapMs: number) {
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const swapRef = useRef<HTMLDivElement>(null);
  const badgeIconRef = useRef<HTMLSpanElement>(null);
  const timerRef = useRef(0);
  const exitListenerRef = useRef<((event: TransitionEvent) => void) | null>(null);

  const commit = (next: number) => {
    indexRef.current = next;
    setIndex(next);
  };

  const clearPending = () => {
    window.clearTimeout(timerRef.current);
    const wrap = swapRef.current;
    if (wrap && exitListenerRef.current) wrap.removeEventListener("transitionend", exitListenerRef.current);
    exitListenerRef.current = null;
  };

  const finishSwap = (wrap: HTMLElement, next: number, direction: SwapDirection) => {
    clearPending();
    commit(next); // content updates while fully transparent/off-axis: invisible swap
    const icon = badgeIconRef.current;
    wrap.classList.add("is-swap-instant"); // transitions off for one frame: the reposition is a silent jump
    wrap.classList.remove("is-swapping-next", "is-swapping-prev");
    wrap.classList.add(`is-entering-${direction}`);
    icon?.classList.add("is-pulsing"); // brief content-acknowledge pulse
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        wrap.classList.remove("is-swap-instant", `is-entering-${direction}`); // now animates back to rest
        icon?.classList.remove("is-pulsing");
      });
    });
  };

  const startSwap = (wrap: HTMLElement, next: number, direction: SwapDirection) => {
    clearPending();
    // Clear anything an interrupted finishSwap left behind: is-swap-instant would disable the transition we trigger.
    wrap.classList.remove(...SWAP_CLASSES);
    forceReflow(wrap); // so a rapid re-click retargets the transition
    wrap.classList.add(`is-swapping-${direction}`);
    badgeIconRef.current?.classList.remove("is-pulsing");

    const onExitEnd = (event: TransitionEvent) => {
      if (event.target !== wrap || event.propertyName !== "opacity") return;
      finishSwap(wrap, next, direction);
    };
    exitListenerRef.current = onExitEnd;
    wrap.addEventListener("transitionend", onExitEnd);
    timerRef.current = window.setTimeout(() => {
      finishSwap(wrap, next, direction);
    }, swapMs);
  };

  const step = (offset: number) => {
    if (cardCount === 0) return;
    const next = stepIndex(indexRef.current, offset, cardCount);
    const wrap = swapRef.current;
    if (!wrap || prefersReducedMotion()) {
      commit(next);
      return;
    }
    startSwap(wrap, next, swapDirectionOf(offset));
  };

  useEffect(() => clearPending, []);

  return { index, swapRef, badgeIconRef, step };
}
