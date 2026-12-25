import { makeSpring, type Spring } from "./spring";
import { easeOutCubicOvershoot, pickLensIndex } from "../editorial";
import type { UiConfig } from "../../types/UiConfig";
import { bindTabHover, bindTabPress, createTabLens, type TabLens } from "./tabLens";

/** Imperative DOM motion for the Editorial island: kept out of the component so it stays a thin view. */
export type EditorialConfig = UiConfig["editorial"];

export const PANEL_ID = "editorial-panel";
const LIST_SELECTOR = ".editorial-list";
const TAB_BUTTON_SELECTOR = ".editorial-tabs__btn";
const TAB_LENS_SELECTOR = ".editorial-tabs__lens";
const TAB_COUNT_SELECTOR = ".editorial-tabs__count";
const TITLE_SELECTOR = ".editorial-row__title";
const ROW_LINK_SELECTOR = ".editorial-row__link";
const ACTIVE_CLASS = "is-active";
const PRESSED_CLASS = "is-pressed";
const PERCENT_DECIMALS = 1;
const TILT_DECIMALS = 2;
const MILLISECONDS_PER_SECOND = 1000;

export function prefersReducedMotion(config: EditorialConfig): boolean {
  return window.matchMedia(config.reducedMotionQuery).matches;
}

function closestElement(target: EventTarget | null, selector: string): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>(selector) : null;
}

const countedElements = new WeakSet<HTMLElement>();

/** Rolls a tab count up from zero once per element (the same motion language as the stat counters). */
function animateCount(config: EditorialConfig, element: HTMLElement, target: number): void {
  if (prefersReducedMotion(config) || countedElements.has(element)) return;
  countedElements.add(element);
  const start = performance.now();
  // Write into the existing text node so the framework's reference to it stays valid.
  const textNode = element.firstChild instanceof Text ? element.firstChild : null;
  const run = (now: number): void => {
    const progress = Math.min((now - start) / config.motionMs.countUp, 1);
    const text = `${Math.round(easeOutCubicOvershoot(progress) * target)}`;
    if (textNode) textNode.data = text;
    else element.textContent = text;
    if (progress < 1) requestAnimationFrame(run);
  };
  requestAnimationFrame(run);
}

/**
 * One-shot: the first time the dock is at least `countRevealThreshold` visible, roll every tab count up.
 * Returns a disposer.
 */
export function bindTabCountReveal(config: EditorialConfig, dock: HTMLElement, counts: readonly number[]): () => void {
  if (prefersReducedMotion(config) || !("IntersectionObserver" in window)) return () => undefined;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        tabButtons(dock).forEach((button, index) => {
          const countElement = button.querySelector<HTMLElement>(TAB_COUNT_SELECTOR);
          const target = counts[index];
          if (countElement && target !== undefined) animateCount(config, countElement, target);
        });
        observer.disconnect();
      }
    },
    { threshold: config.countRevealThreshold },
  );
  observer.observe(dock);
  return () => {
    observer.disconnect();
  };
}

/** Word-split and blur crossfade of each row title (blur-reveal's technique). */
function cascadeTitle(element: HTMLElement): void {
  const blurReveal = window.blurReveal;
  if (!blurReveal || element.classList.contains("blur-reveal")) return;
  blurReveal.split(element);
  if (blurReveal.reduced) {
    element.classList.add("is-visible");
    return;
  }
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      blurReveal.reveal(element);
    });
  });
}

export function cascadeTitles(root: HTMLElement | null): void {
  root?.querySelectorAll<HTMLElement>(TITLE_SELECTOR).forEach(cascadeTitle);
}

let rowTiltBound = false;

/**
 * Cursor tilt on article rows: one delegated pointermove listener writing CSS custom properties only (never transform),
 * fed through a per-element spring. Fine pointers only, never under reduced motion.
 */
export function bindRowTilt(config: EditorialConfig): void {
  const isTiltEnabled = window.matchMedia(config.finePointerQuery).matches && !prefersReducedMotion(config);
  if (!isTiltEnabled || rowTiltBound) return;
  rowTiltBound = true;
  const springs = new WeakMap<HTMLElement, Spring>();
  const springFor = (element: HTMLElement): Spring => {
    const cached = springs.get(element);
    if (cached) return cached;
    const spring = makeSpring(
      (tiltX, tiltY) => {
        element.style.setProperty("--tilt-x", `${tiltX.toFixed(TILT_DECIMALS)}deg`);
        element.style.setProperty("--tilt-y", `${tiltY.toFixed(TILT_DECIMALS)}deg`);
      },
      config.tilt.stiffness,
      config.tilt.settleThreshold,
    );
    springs.set(element, spring);
    return spring;
  };
  let frame = 0;
  let pending: PointerEvent | null = null;
  let current: HTMLElement | null = null;
  const apply = (): void => {
    frame = 0;
    if (!pending || !current) return;
    const rect = current.getBoundingClientRect();
    const offsetX = (pending.clientX - rect.left) / rect.width - 0.5;
    const offsetY = (pending.clientY - rect.top) / rect.height - 0.5;
    springFor(current).set(offsetX * config.tilt.maxDeg, -offsetY * config.tilt.maxDeg);
  };
  document.addEventListener(
    "pointermove",
    (event) => {
      const link = closestElement(event.target, ROW_LINK_SELECTOR);
      if (!link) return;
      current = link;
      pending = event;
      if (!frame) frame = requestAnimationFrame(apply);
    },
    { passive: true },
  );
  document.addEventListener(
    "pointerout",
    (event) => {
      const link = closestElement(event.target, ROW_LINK_SELECTOR);
      if (!link) return;
      if (event.relatedTarget instanceof Node && link.contains(event.relatedTarget)) return;
      springFor(link).set(0, 0);
    },
    { passive: true },
  );
}

function readEase(config: EditorialConfig): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue("--ease-pill-flip").trim();
  return value || config.fallbackEase;
}

function readReflowMs(config: EditorialConfig): number {
  const seconds = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--dur-pill-panel-reflow"));
  return Number.isFinite(seconds) ? Math.round(seconds * MILLISECONDS_PER_SECOND) : config.motionMs.reflow;
}

interface HeightAnimation {
  timer: number;
  onEnd: (event: TransitionEvent) => void;
}
/** Per-panel bookkeeping lives here, not on the element, so nothing is attached to it as an expando. */
const heightAnimations = new WeakMap<HTMLElement, HeightAnimation>();
const lastReflowHeights = new WeakMap<HTMLElement, number>();

function cancelHeightAnimation(panel: HTMLElement): void {
  const running = heightAnimations.get(panel);
  if (!running) return;
  window.clearTimeout(running.timer);
  panel.removeEventListener("transitionend", running.onEnd);
  heightAnimations.delete(panel);
}

function animateHeight(
  config: EditorialConfig,
  panel: HTMLElement,
  toHeight: string,
  durationMs: number,
  onDone: () => void,
): void {
  cancelHeightAnimation(panel);
  const inner = panel.querySelector<HTMLElement>(LIST_SELECTOR);
  const finish = (): void => {
    cancelHeightAnimation(panel);
    if (inner) {
      inner.style.willChange = "";
      inner.style.transform = "";
    }
    onDone();
  };
  const onEnd = (event: TransitionEvent): void => {
    if (event.propertyName === "height") finish();
  };
  panel.addEventListener("transitionend", onEnd);
  heightAnimations.set(panel, { timer: window.setTimeout(finish, durationMs + config.settleMarginMs), onEnd });
  requestAnimationFrame(() => {
    if (inner) {
      inner.style.willChange = "transform";
      inner.style.transform = "translateZ(0)";
    }
    panel.style.transition = `height ${durationMs}ms ${readEase(config)}`;
    panel.style.height = toHeight;
  });
}

function animatePanelReflow(config: EditorialConfig, panel: HTMLElement, onSettled?: () => void): void {
  const from = panel.offsetHeight;
  panel.style.overflow = "hidden";
  panel.style.height = `${from}px`;
  requestAnimationFrame(() => {
    const target = panel.scrollHeight;
    const settle = (): void => {
      panel.style.height = "";
      panel.style.overflow = "";
      panel.style.transition = "";
      lastReflowHeights.set(panel, panel.scrollHeight);
      onSettled?.();
    };
    if (Math.abs(from - target) < config.reflowTolerancePx) {
      settle();
      return;
    }
    animateHeight(config, panel, `${target}px`, readReflowMs(config), settle);
  });
}

/** Animates the panel to its new natural height (skipped when unchanged, or under reduced motion). */
export function reflowEditorialPanel(config: EditorialConfig, onSettled?: () => void): void {
  const panel = document.getElementById(PANEL_ID);
  if (!panel) {
    onSettled?.();
    return;
  }
  const to = panel.scrollHeight;
  const lastHeight = lastReflowHeights.get(panel);
  if (lastHeight !== undefined && Math.abs(lastHeight - to) < config.reflowTolerancePx) {
    onSettled?.();
    return;
  }
  if (prefersReducedMotion(config)) {
    lastReflowHeights.set(panel, to);
    onSettled?.();
    return;
  }
  animatePanelReflow(config, panel, onSettled);
}

function tabButtons(tabs: HTMLElement): HTMLElement[] {
  return Array.from(tabs.querySelectorAll<HTMLElement>(TAB_BUTTON_SELECTOR));
}

const lenses = new WeakMap<HTMLElement, TabLens>();

function lensOf(tabs: HTMLElement): TabLens | null {
  const known = lenses.get(tabs);
  if (known) return known;
  const element = tabs.querySelector<HTMLElement>(TAB_LENS_SELECTOR);
  if (!element) return null;
  const created = createTabLens(element);
  lenses.set(tabs, created);
  return created;
}

/** Moves the glass lens under the hovered/focused tab, else the active one. No-op while the tabs are hidden. */
export function syncTabLens(tabs: HTMLElement, isSearchMode: boolean, hoverIndex?: number): void {
  if (isSearchMode || getComputedStyle(tabs).visibility === "hidden") return;
  const lens = lensOf(tabs);
  const buttons = tabButtons(tabs);
  if (!lens || buttons.length === 0) return;
  const activeIndex = buttons.findIndex((button) => button.classList.contains(ACTIVE_CLASS));
  const button = buttons[pickLensIndex(activeIndex, hoverIndex)];
  if (!button?.offsetWidth) {
    lens.hide();
    return;
  }
  lens.moveTo({
    left: button.offsetLeft,
    top: button.offsetTop,
    width: button.offsetWidth,
    height: button.offsetHeight,
  });
}

/** Lights the pressed tab from the exact point that was touched. */
function bindPressLight(tabs: HTMLElement): () => void {
  const press = (event: PointerEvent): void => {
    const button = closestElement(event.target, TAB_BUTTON_SELECTOR);
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const percentX = ((event.clientX - rect.left) / rect.width) * 100;
    const percentY = ((event.clientY - rect.top) / rect.height) * 100;
    button.style.setProperty("--tx", `${percentX.toFixed(PERCENT_DECIMALS)}%`);
    button.style.setProperty("--ty", `${percentY.toFixed(PERCENT_DECIMALS)}%`);
    button.classList.add(PRESSED_CLASS);
  };
  const release = (): void => {
    for (const button of tabButtons(tabs)) button.classList.remove(PRESSED_CLASS);
  };
  const releaseTypes = ["pointerup", "pointerleave", "pointercancel"];
  tabs.addEventListener("pointerdown", press, { passive: true });
  for (const type of releaseTypes) tabs.addEventListener(type, release, { passive: true });
  return () => {
    tabs.removeEventListener("pointerdown", press);
    for (const type of releaseTypes) tabs.removeEventListener(type, release);
  };
}

/** Wires the tab list's lens: press ripple, hover/focus follow, and a rAF-coalesced re-sync on resize. */
export function bindTabLens(tabs: HTMLElement, resync: (hoverIndex: number) => void): () => void {
  let hoverIndex = -1;
  let frame = 0;
  const render = (): void => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      resync(hoverIndex);
    });
  };
  const unbindLight = bindPressLight(tabs);
  const unbindPress = bindTabPress(tabs, TAB_BUTTON_SELECTOR);
  const unbindHover = bindTabHover(tabs, TAB_BUTTON_SELECTOR, (index) => {
    hoverIndex = index;
    render();
  });
  const resizeObserver = "ResizeObserver" in window ? new ResizeObserver(render) : null;
  resizeObserver?.observe(tabs);
  window.addEventListener("resize", render, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    unbindLight();
    unbindPress();
    unbindHover();
    resizeObserver?.disconnect();
    window.removeEventListener("resize", render);
  };
}
