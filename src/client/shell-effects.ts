/** Shell effects bundle (docs/aidlc/55, 61). */
import { behavior, experienceAccordion } from "../content/ui.json";
import { attachExperienceAccordion } from "../lib/browser/experienceAccordion";
import { setupHeaderScrolled } from "./lib/effects/headerScrolled";
import { setupIdlePause } from "./lib/effects/idlePause";
import { setupNavPill } from "./lib/effects/navPill";
import { setupTouchReveal } from "./lib/effects/touchReveal";

const EXPERIENCE_SECTION_ID = "experience";
const NAV_TARGET_SELECTOR = ".nav-desktop [data-nav-target]";

/** Section ids in nav order, read from the server-rendered desktop nav (the single source of the order). */
function navSectionIds(): string[] {
  return Array.from(document.querySelectorAll<HTMLElement>(NAV_TARGET_SELECTOR))
    .map((item) => item.dataset["navTarget"] ?? "")
    .filter((id) => id !== "");
}

function start(): void {
  const experience = document.getElementById(EXPERIENCE_SECTION_ID);
  if (experience) attachExperienceAccordion(experience, experienceAccordion);
  setupNavPill(document, navSectionIds());
  const header = document.querySelector(".site-header .glass-pill");
  if (header) setupHeaderScrolled(header, behavior.headerScrolledPx);
  setupIdlePause();
  setupTouchReveal();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
else start();

export {};
