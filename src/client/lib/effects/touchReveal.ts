const OPEN_CLASS = "is-open";

/** Holds at most one open element of its kind. */
class SingleOpen {
  private openElement: Element | null = null;

  isOpen(element: Element): boolean {
    return this.openElement === element;
  }

  contains(node: Node): boolean {
    return this.openElement?.contains(node) ?? false;
  }

  open(element: Element): void {
    this.close();
    this.openElement = element;
    element.classList.add(OPEN_CLASS);
  }

  close(): void {
    this.openElement?.classList.remove(OPEN_CLASS);
    this.openElement = null;
  }
}

/** Tap-toggle for popovers and partner orbs. Lives outside motion.js, so it also works under reduced motion. */
export function setupTouchReveal(): void {
  const touch = window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(hover: none)").matches;
  if (!touch) return;

  const popovers = new SingleOpen();
  const orbs = new SingleOpen();
  const dismissAll = (): void => {
    popovers.close();
    orbs.close();
  };

  const handleOrbTap = (event: Event, orb: Element): void => {
    if (orbs.isOpen(orb)) {
      orbs.close();
      return; // second tap: allow navigation
    }
    event.preventDefault();
    popovers.close();
    orbs.open(orb);
  };

  const handlePopoverTap = (event: Event, popover: Element): void => {
    event.preventDefault();
    event.stopPropagation();
    orbs.close();
    if (popovers.isOpen(popover)) popovers.close();
    else popovers.open(popover);
  };

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const orb = target?.closest(".partner-orb");
    if (orb) {
      handleOrbTap(event, orb);
      return;
    }
    const popover = target?.closest(".popover");
    if (popover) handlePopoverTap(event, popover);
  });

  document.addEventListener(
    "pointerdown",
    ({ target }) => {
      if (!(target instanceof Node) || popovers.contains(target) || orbs.contains(target)) return;
      dismissAll();
    },
    true,
  );

  window.addEventListener("scroll", dismissAll, { passive: true });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") dismissAll();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") dismissAll();
  });
}
