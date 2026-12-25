/** Timing and easing for one height transition (values come from `ui.json` → `experienceAccordion`). */
export interface HeightAnimationOptions {
  readonly toHeight: string;
  readonly durationMs: number;
  readonly easing: string;
  /** Extra wait past `durationMs` before the fallback timer force-finishes the transition. */
  readonly settleMarginMs: number;
  readonly onDone: () => void;
}

/** `_heightTimer` is set while a transition runs; pillReflow.ts reads it to leave that panel alone. */
interface HeightTimedPanel extends HTMLElement {
  _heightTimer?: number;
}

interface RunningAnimation {
  readonly timerId: number;
  readonly onTransitionEnd: (event: TransitionEvent) => void;
}

/** Per-panel bookkeeping, kept in a WeakMap so concurrent accordion rows never share state. */
const runningAnimations = new WeakMap<HTMLElement, RunningAnimation>();

export function cancelHeightAnimation(panel: HTMLElement): void {
  const running = runningAnimations.get(panel);
  if (!running) return;
  clearTimeout(running.timerId);
  panel.removeEventListener("transitionend", running.onTransitionEnd);
  runningAnimations.delete(panel);
  delete (panel as HeightTimedPanel)._heightTimer;
}

/** Open/close height-transition driver. */
export function animateHeight(panel: HTMLElement, options: HeightAnimationOptions): void {
  cancelHeightAnimation(panel);

  // Promote the inner content to its own compositor layer for the animation: rasterised once, then the panel's
  // overflow:hidden just clips the cached layer instead of repainting the glossy content every frame (Safari jank).
  const layer = panel.firstElementChild instanceof HTMLElement ? panel.firstElementChild : null;

  const finish = (): void => {
    cancelHeightAnimation(panel);
    if (layer) {
      layer.style.willChange = "";
      layer.style.transform = "";
    }
    options.onDone();
  };
  const onTransitionEnd = (event: TransitionEvent): void => {
    if (event.target === panel && event.propertyName === "height") finish();
  };
  panel.addEventListener("transitionend", onTransitionEnd);
  const timerId = window.setTimeout(finish, options.durationMs + options.settleMarginMs);
  runningAnimations.set(panel, { timerId, onTransitionEnd });
  (panel as HeightTimedPanel)._heightTimer = timerId;

  // translateZ(0) and a double rAF: Safari treats will-change as a hint and may start before the layer exists.
  requestAnimationFrame(() => {
    if (layer) {
      layer.style.willChange = "transform";
      layer.style.transform = "translateZ(0)";
    }
    requestAnimationFrame(() => {
      panel.style.transition = `height ${String(options.durationMs)}ms ${options.easing}`;
      panel.style.height = options.toHeight;
    });
  });
}
