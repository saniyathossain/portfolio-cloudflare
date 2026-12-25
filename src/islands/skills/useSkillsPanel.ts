import { useEffect, useRef, useState } from "preact/hooks";
import { animateHeight } from "../../lib/browser/heightAnimation";
import { isPillVisible, mobileQuery, type SkillsFlatView } from "../../lib/skillsFlat";

export interface SkillsFlatSettings {
  readonly collapsedLimit: number;
  readonly mobileMaxWidthPx: number;
  readonly openMs: number;
  readonly closeMs: number;
  readonly settleMarginMs: number;
  readonly easing: string;
  readonly reducedMotionQuery: string;
}

interface PanelElements {
  readonly panel: HTMLElement;
  readonly inner: HTMLElement;
}

const PANEL_ID = "skills-flat-panel";
const INNER_SELECTOR = ".skills-flat__inner";
const PILL_SELECTOR = ".skills-flat__pill";

function findPanel(): PanelElements | null {
  const panel = document.getElementById(PANEL_ID);
  const inner = panel?.querySelector<HTMLElement>(INNER_SELECTOR);
  return panel && inner ? { panel, inner } : null;
}

function showPills(panel: HTMLElement, view: SkillsFlatView, collapsedLimit: number): void {
  panel.classList.toggle("is-open", view.isOpen);
  panel.querySelectorAll<HTMLElement>(PILL_SELECTOR).forEach((pill, pillIndex) => {
    pill.style.display = isPillVisible(pillIndex, view, collapsedLimit) ? "" : "none";
  });
}

function clipTo(panel: HTMLElement, heightPx: number): void {
  panel.style.overflow = "hidden";
  panel.style.height = `${heightPx}px`;
}

/** Phones clip the panel to its content so the height can animate; wider screens leave it to the layout. */
function restPanel({ panel, inner }: PanelElements, isMobile: boolean): void {
  panel.style.transition = "";
  if (isMobile) {
    clipTo(panel, inner.scrollHeight);
    return;
  }
  panel.style.height = "";
  panel.style.overflow = "";
}

function animatePanel(elements: PanelElements, view: SkillsFlatView, settings: SkillsFlatSettings): void {
  const { panel, inner } = elements;
  // Closing measures the panel before its pills go, opening after they are back.
  if (view.isOpen) showPills(panel, view, settings.collapsedLimit);
  clipTo(panel, view.isOpen ? panel.offsetHeight : panel.scrollHeight);
  if (!view.isOpen) showPills(panel, view, settings.collapsedLimit);
  animateHeight(panel, {
    toHeight: `${inner.scrollHeight}px`,
    durationMs: view.isOpen ? settings.openMs : settings.closeMs,
    settleMarginMs: settings.settleMarginMs,
    easing: settings.easing,
    onDone: () => {
      restPanel(elements, true);
    },
  });
}

/** Open state of the server-rendered skills panel, kept in step with the viewport width. */
export function useSkillsPanel(settings: SkillsFlatSettings) {
  const { collapsedLimit, mobileMaxWidthPx, reducedMotionQuery } = settings;
  const [view, setView] = useState<SkillsFlatView>({ isMobile: false, isOpen: false });
  const viewRef = useRef(view);
  viewRef.current = view;

  const commit = (next: SkillsFlatView): void => {
    viewRef.current = next;
    setView(next);
  };

  const applyAtOnce = (next: SkillsFlatView): void => {
    const elements = findPanel();
    if (elements) {
      showPills(elements.panel, next, collapsedLimit);
      restPanel(elements, next.isMobile);
    }
    commit(next);
  };

  useEffect(() => {
    const query = window.matchMedia(mobileQuery(mobileMaxWidthPx));
    const sync = () => {
      applyAtOnce({ isMobile: query.matches, isOpen: viewRef.current.isOpen });
    };
    sync();
    query.addEventListener("change", sync);
    return () => {
      query.removeEventListener("change", sync);
    };
  }, [mobileMaxWidthPx, collapsedLimit]);

  const toggle = (): void => {
    const next: SkillsFlatView = { isMobile: viewRef.current.isMobile, isOpen: !viewRef.current.isOpen };
    const elements = findPanel();
    if (!elements || window.matchMedia(reducedMotionQuery).matches) {
      applyAtOnce(next);
      return;
    }
    animatePanel(elements, next, settings);
    commit(next);
  };

  return { view, toggle };
}
