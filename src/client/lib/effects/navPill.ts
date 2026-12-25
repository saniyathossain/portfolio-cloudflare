import { bindTabHover, bindTabPress, createTabLens, type LensBox } from "../../../lib/browser/tabLens";

const TAB_SELECTOR = "button";

interface SectionTarget {
  element: HTMLElement;
  index: number;
}

/** Scroll-spy: mark the section crossing the upper-middle band as active. Modal items (no section) are skipped. */
function observeSections(ids: string[], setActive: (index: number) => void): void {
  const targets: SectionTarget[] = [];
  ids.forEach((id, index) => {
    const element = document.getElementById(id);
    if (element) targets.push({ element, index });
  });
  if (!("IntersectionObserver" in window) || targets.length === 0) return;
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const target = targets.find((candidate) => candidate.element === entry.target);
        if (target) setActive(target.index);
      });
    },
    { rootMargin: "-45% 0px -50% 0px", threshold: 0 },
  );
  targets.forEach((target) => {
    observer.observe(target.element);
  });
}

/** Sliding nav lens: rests under the active section, glides to the hovered or focused item. */
export function setupNavPill(root: ParentNode, ids: string[]): void {
  const nav = root.querySelector<HTMLElement>(".nav-desktop");
  const pill = nav?.querySelector<HTMLElement>(".nav-desktop__pill");
  if (!nav || !pill) return;
  const buttons = Array.from(nav.querySelectorAll<HTMLElement>(TAB_SELECTOR));
  if (buttons.length === 0) return;
  const lens = createTabLens(pill);
  let boxes: LensBox[] = [];
  let activeIndex = 0;
  let hoverIndex = -1;
  let frame = 0;

  // Boxes are cached on load and resize, so following the scroll never reads layout.
  const collectBoxes = (): void => {
    boxes = buttons.map((button) => ({
      left: button.offsetLeft,
      top: button.offsetTop,
      width: button.offsetWidth,
      height: button.offsetHeight,
    }));
  };
  const render = (): void => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const box = boxes[hoverIndex >= 0 ? hoverIndex : activeIndex];
      if (box?.width) lens.moveTo(box);
      else lens.hide();
    });
  };
  const setActive = (index: number): void => {
    activeIndex = index;
    buttons.forEach((button, buttonIndex) => {
      button.classList.toggle("is-active", buttonIndex === index);
    });
    if (hoverIndex < 0) render();
  };

  requestAnimationFrame(collectBoxes);
  window.addEventListener(
    "resize",
    () => {
      collectBoxes();
      render();
    },
    { passive: true },
  );
  bindTabPress(nav, TAB_SELECTOR);
  bindTabHover(nav, TAB_SELECTOR, (index) => {
    hoverIndex = index;
    render();
  });
  observeSections(ids, setActive);
  setActive(0);
}
