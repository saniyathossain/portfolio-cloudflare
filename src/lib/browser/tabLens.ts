import { prefersReducedMotion } from "./reducedMotion";

/** The glass lens behind a row of tabs: one mover for the header nav and the Editorial filter. */
export interface LensBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface TabLens {
  moveTo(box: LensBox): void;
  hide(): void;
}

export interface EdgeSpring {
  position: number;
  velocity: number;
}

/** Seconds; the edge facing the target is quicker than the one behind it, so the lens stretches as it travels. */
const LEADING_RESPONSE = 0.24;
const TRAILING_RESPONSE = 0.36;
const MAX_FRAME_SECONDS = 0.064;
const MILLISECONDS_PER_SECOND = 1000;
const REST_DISTANCE_PX = 0.1;
const REST_SPEED = 4;
const MAX_SQUASH = 0.1;
const SQUASH_PER_SPEED = 1 / 9000;
const PRESSING_CLASS = "is-pressing";
const RELEASE_EVENTS = ["pointerup", "pointerleave", "pointercancel"] as const;

/** Exact step of a critically damped spring: stable at any frame rate, never overshoots, keeps its speed when retargeted. */
export function stepSpring(spring: EdgeSpring, target: number, response: number, seconds: number): void {
  const frequency = (2 * Math.PI) / response;
  const offset = spring.position - target;
  const drive = spring.velocity + frequency * offset;
  const decay = Math.exp(-frequency * seconds);
  spring.position = target + (offset + drive * seconds) * decay;
  spring.velocity = (spring.velocity - frequency * drive * seconds) * decay;
}

function isResting(spring: EdgeSpring, target: number): boolean {
  return Math.abs(spring.position - target) < REST_DISTANCE_PX && Math.abs(spring.velocity) < REST_SPEED;
}

export function createTabLens(lens: HTMLElement): TabLens {
  const left: EdgeSpring = { position: 0, velocity: 0 };
  const right: EdgeSpring = { position: 0, velocity: 0 };
  let target: LensBox | null = null;
  let frame = 0;
  let lastTime = 0;

  const paint = (box: LensBox): void => {
    const speed = Math.abs(left.velocity + right.velocity) / 2;
    const squash = 1 - Math.min(MAX_SQUASH, speed * SQUASH_PER_SPEED);
    lens.style.transform = `translate3d(${left.position}px, ${box.top}px, 0) scaleY(${squash})`;
    lens.style.width = `${right.position - left.position}px`;
    lens.style.height = `${box.height}px`;
  };

  const jumpTo = (box: LensBox): void => {
    cancelAnimationFrame(frame);
    frame = 0;
    Object.assign(left, { position: box.left, velocity: 0 });
    Object.assign(right, { position: box.left + box.width, velocity: 0 });
    paint(box);
  };

  const tick = (now: number): void => {
    if (!target) return;
    const seconds = Math.min(MAX_FRAME_SECONDS, (now - lastTime) / MILLISECONDS_PER_SECOND);
    lastTime = now;
    const targetRight = target.left + target.width;
    const movesRight = target.left + targetRight > left.position + right.position;
    stepSpring(left, target.left, movesRight ? TRAILING_RESPONSE : LEADING_RESPONSE, seconds);
    stepSpring(right, targetRight, movesRight ? LEADING_RESPONSE : TRAILING_RESPONSE, seconds);
    if (isResting(left, target.left) && isResting(right, targetRight)) {
      jumpTo(target);
      return;
    }
    paint(target);
    frame = requestAnimationFrame(tick);
  };

  return {
    moveTo(box) {
      const isFirstPlacement = target === null;
      target = box;
      lens.style.opacity = "1";
      if (isFirstPlacement || prefersReducedMotion()) {
        jumpTo(box);
        return;
      }
      if (frame) return;
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    },
    hide() {
      cancelAnimationFrame(frame);
      frame = 0;
      target = null;
      lens.style.opacity = "0";
    },
  };
}

/** Swells the lens while a tab is held down (CSS: `.is-pressing`). */
export function bindTabPress(tabs: HTMLElement, tabSelector: string): () => void {
  const press = (event: PointerEvent): void => {
    if (event.target instanceof Element && event.target.closest(tabSelector)) tabs.classList.add(PRESSING_CLASS);
  };
  const release = (): void => {
    tabs.classList.remove(PRESSING_CLASS);
  };
  tabs.addEventListener("pointerdown", press, { passive: true });
  for (const type of RELEASE_EVENTS) tabs.addEventListener(type, release, { passive: true });
  return () => {
    tabs.removeEventListener("pointerdown", press);
    for (const type of RELEASE_EVENTS) tabs.removeEventListener(type, release);
  };
}

/** Reports the hovered or focused tab, and -1 only once the whole row is left: a gap between two tabs is not a leave. */
export function bindTabHover(tabs: HTMLElement, tabSelector: string, onHover: (index: number) => void): () => void {
  const enter = (event: Event): void => {
    const tab = event.target instanceof Element ? event.target.closest(tabSelector) : null;
    if (tab) onHover([...tabs.querySelectorAll(tabSelector)].indexOf(tab));
  };
  const leave = (): void => {
    onHover(-1);
  };
  const focusOut = (event: FocusEvent): void => {
    if (!(event.relatedTarget instanceof Node && tabs.contains(event.relatedTarget))) leave();
  };
  tabs.addEventListener("pointerover", enter);
  tabs.addEventListener("focusin", enter);
  tabs.addEventListener("pointerleave", leave);
  tabs.addEventListener("focusout", focusOut);
  return () => {
    tabs.removeEventListener("pointerover", enter);
    tabs.removeEventListener("focusin", enter);
    tabs.removeEventListener("pointerleave", leave);
    tabs.removeEventListener("focusout", focusOut);
  };
}
