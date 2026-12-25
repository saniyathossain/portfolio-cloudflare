/** Scroll reveals + word split + stats count-up. */
import { prefersReducedMotion } from "../lib/browser/reducedMotion";
import { onPortfolioReady } from "./lib/pageReady";
import { createSeenOnceObserver } from "./lib/seenOnce";

const reduced = prefersReducedMotion();

const COUNT_UP_DURATION_MS = 2200;
const OVERSHOOT_START = 0.9;
const OVERSHOOT_AMPLITUDE = 0.025;
const ADAPTIVE_FONT_BASE = 16;
const ADAPTIVE_BASE_WIDTH = 1920;
const ADAPTIVE_COEFFICIENT = 0.6666;
const DEFAULT_STAGGER_STEP_MS = 85;
const DEFAULT_STAGGER_BASE_MS = 50;

/** Attribute value, falling back to `fallback` when it is missing OR empty (matches the legacy `||` behaviour). */
function attributeText(element: Element, name: string, fallback: string): string {
  const value = element.getAttribute(name);
  return value === null || value === "" ? fallback : value;
}

/** Integer data attribute with a default; NaN (garbled) is kept as-is, exactly like the legacy `parseInt`. */
function intAttribute(element: Element, name: string, fallback: string): number {
  return parseInt(attributeText(element, name, fallback), 10);
}

// easeOutCubic for the first 90%, then a small overshoot that settles.
function easeOutCubicOvershoot(progress: number): number {
  const cubicOut = (value: number): number => 1 - Math.pow(1 - value, 3);
  if (progress < OVERSHOOT_START) return cubicOut(progress / OVERSHOOT_START);
  const tail = (progress - OVERSHOOT_START) / (1 - OVERSHOOT_START); // 0..1 across the last 10%
  // Exactly 1 at t=0.9 and t=1, about 2.5% above in between.
  return 1 + OVERSHOOT_AMPLITUDE * Math.sin(tail * Math.PI);
}

/** Two nested animation frames: the first lets pending style writes paint, the second starts the transition. */
function afterTwoFrames(callback: () => void): void {
  requestAnimationFrame(() => {
    requestAnimationFrame(callback);
  });
}

// Shared with the late-mount watcher, for elements that are not in the DOM yet.
let revealObserver: IntersectionObserver | null = null;

// Read-only: is `element` already inside the viewport right now?
function isAlreadyVisible(element: Element): boolean {
  if (reduced || element.classList.contains("is-visible")) return false;
  const rect = element.getBoundingClientRect();
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
  const margin = Math.round(viewportHeight * 0.08);
  return rect.top < viewportHeight - margin && rect.bottom > margin;
}

/** Publishes the element's reveal delay (custom property + transition delay) before it becomes visible. */
function applyRevealDelay(element: HTMLElement): void {
  const delay = intAttribute(element, "data-delay", "0");
  element.style.setProperty("--reveal-delay", `${delay}ms`);
  if (delay) element.style.transitionDelay = `${delay}ms`;
}

// Write phase: call only after every element in the batch was read.
function applyRevealVisible(element: HTMLElement): void {
  applyRevealDelay(element);
  element.classList.add("is-visible");
  revealObserver?.unobserve(element);
}

function revealOnSeen(element: HTMLElement): void {
  applyRevealDelay(element);
  afterTwoFrames(() => {
    element.classList.add("is-visible");
  });
}

function observeReveal(element: HTMLElement): void {
  if (reduced) {
    element.classList.add("is-visible");
    return;
  }
  revealObserver ??= createSeenOnceObserver(revealOnSeen, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
  revealObserver.observe(element);
}

// Late elements are queued, then read in one pass and written in the next, to avoid forced reflows.
let lateMountQueue: HTMLElement[] = [];
let lateMountFrame = 0;

function revealVisibleBatch(elements: HTMLElement[]): void {
  const toReveal = elements.filter(isAlreadyVisible); // read phase — no writes yet
  toReveal.forEach(applyRevealVisible); // write phase — all reads already done
}

function flushLateMountQueue(): void {
  const elements = lateMountQueue;
  lateMountQueue = [];
  lateMountFrame = 0;
  revealVisibleBatch(elements);
}

function queueRevealCheck(element: HTMLElement): void {
  lateMountQueue.push(element);
  if (!lateMountFrame) lateMountFrame = requestAnimationFrame(() => requestAnimationFrame(flushLateMountQueue));
}

function observeAndCheckReveal(element: HTMLElement): void {
  observeReveal(element);
  queueRevealCheck(element);
}

function initReveals(): void {
  const elements = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
  elements.forEach(observeReveal);
  if (reduced || !elements.length) return;
  // Only #home and #about can be on screen at scroll position 0.
  const eager = elements.filter((element) => element.closest("#home, #about"));
  afterTwoFrames(() => {
    revealVisibleBatch(eager);
  });
}

function revealStaggerRow(row: HTMLElement): void {
  const kids = row.children;
  const step = intAttribute(row, "data-stagger-step", String(DEFAULT_STAGGER_STEP_MS));
  const base = intAttribute(row, "data-stagger-base", String(DEFAULT_STAGGER_BASE_MS));
  Array.from(kids).forEach((kid, index) => {
    if (kid instanceof HTMLElement || kid instanceof SVGElement) {
      kid.style.setProperty("--reveal-delay", `${base + index * step}ms`);
    }
  });
  afterTwoFrames(() => {
    row.classList.add("is-visible");
  });
}

let staggerObserver: IntersectionObserver | null = null;

function observeStagger(row: HTMLElement): void {
  if (reduced) {
    row.classList.add("is-visible");
    return;
  }
  staggerObserver ??= createSeenOnceObserver(revealStaggerRow, { threshold: 0.08, rootMargin: "0px 0px -4% 0px" });
  staggerObserver.observe(row);
}

function initStagger(): void {
  document.querySelectorAll<HTMLElement>("[data-stagger]").forEach(observeStagger);
}

function runCountUp(element: HTMLElement): void {
  const value = intAttribute(element, "data-value", "0");
  const suffix = attributeText(element, "data-suffix", "");
  const startTime = performance.now();
  const frame = (now: number): void => {
    const progress = Math.min((now - startTime) / COUNT_UP_DURATION_MS, 1);
    element.textContent = `${Math.round(easeOutCubicOvershoot(progress) * value)}${suffix}`;
    if (progress < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function initCountUp(): void {
  const elements = document.querySelectorAll<HTMLElement>("[data-count]");
  if (reduced) {
    elements.forEach((element) => {
      element.textContent = `${attributeText(element, "data-value", "0")}${attributeText(element, "data-suffix", "")}`;
    });
    return;
  }
  const observer = createSeenOnceObserver(runCountUp, { threshold: 0.3 });
  elements.forEach((element) => {
    observer.observe(element);
  });
}

function applyAdaptiveGrid(): void {
  const widthReduction = ((ADAPTIVE_BASE_WIDTH - window.innerWidth) / ADAPTIVE_BASE_WIDTH) * 100;
  const size = ADAPTIVE_FONT_BASE - (ADAPTIVE_FONT_BASE * (widthReduction * ADAPTIVE_COEFFICIENT)) / 100;
  if (size > ADAPTIVE_FONT_BASE) document.documentElement.style.fontSize = `${size}px`;
  else document.documentElement.style.removeProperty("font-size");
}

function initScrollProgress(): void {
  const bar = document.querySelector<HTMLElement>(".scroll-progress");
  if (!bar || reduced) return;
  const root = document.documentElement;
  let animationFrame = 0;
  const update = (): void => {
    animationFrame = 0;
    const max = root.scrollHeight - root.clientHeight;
    const progress = max > 0 ? Math.min(root.scrollTop / max, 1) : 0;
    bar.style.setProperty("--sp", progress.toFixed(4));
  };
  const schedule = (): void => {
    if (!animationFrame) animationFrame = requestAnimationFrame(update);
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  // First reading on the next frame, not now: scrollHeight / clientHeight here would flush a pending layout mid-boot.
  schedule();
}

function observeLateMountedNode(node: Node): void {
  if (!(node instanceof Element)) return;
  if (node instanceof HTMLElement && node.matches("[data-reveal]")) observeAndCheckReveal(node);
  if (node instanceof HTMLElement && node.matches("[data-stagger]")) observeStagger(node);
  node.querySelectorAll<HTMLElement>("[data-reveal]").forEach(observeAndCheckReveal);
  node.querySelectorAll<HTMLElement>("[data-stagger]").forEach(observeStagger);
}

// Safety net for elements that arrive after load.
function initLateMountWatcher(): void {
  if (reduced || !("MutationObserver" in window)) return;
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) mutation.addedNodes.forEach(observeLateMountedNode);
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

function boot(): void {
  initReveals();
  initStagger();
  initCountUp();
  initScrollProgress();
  initLateMountWatcher();
  applyAdaptiveGrid();
  // One write per frame: changing the root font size recalculates every rem.
  let gridFrame = 0;
  window.addEventListener("resize", () => {
    if (gridFrame) return;
    gridFrame = requestAnimationFrame(() => {
      gridFrame = 0;
      applyAdaptiveGrid();
    });
  });
}

onPortfolioReady(boot);
