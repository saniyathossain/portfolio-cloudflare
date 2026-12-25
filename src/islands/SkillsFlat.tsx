import { hiddenPillCount, isToggleShown } from "../lib/skillsFlat";
import { useSkillsPanel, type SkillsFlatSettings } from "./skills/useSkillsPanel";

interface SkillsFlatProps {
  /** Number of server-rendered pills in `#skills-flat-panel` (already one per logo). */
  readonly totalPills: number;
  readonly viewMoreLabel: string;
  readonly viewLessLabel: string;
  /** Pre-rendered chevron SVG (same markup the static page uses). */
  readonly chevronHtml: string;
  readonly settings: SkillsFlatSettings;
}

/** Mobile "View more" accordion for the Tools & craft strip. */
export default function SkillsFlat({
  totalPills,
  viewMoreLabel,
  viewLessLabel,
  chevronHtml,
  settings,
}: SkillsFlatProps) {
  const { view, toggle } = useSkillsPanel(settings);
  const hiddenCount = hiddenPillCount(totalPills, view.isMobile, settings.collapsedLimit);
  const showToggle = isToggleShown(view, hiddenCount);
  const showCount = !view.isOpen && hiddenCount > 0;

  return (
    <button
      type="button"
      className="skills-flat__toggle"
      hidden={!showToggle}
      onClick={toggle}
      aria-expanded={view.isOpen}
    >
      <span className="skills-flat__toggle-label">{view.isOpen ? viewLessLabel : viewMoreLabel}</span>
      <span className="skills-flat__toggle-count" hidden={!showCount}>
        {`+${hiddenCount}`}
      </span>
      <span
        className={view.isOpen ? "skills-flat__toggle-chevron is-open" : "skills-flat__toggle-chevron"}
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: chevronHtml }}
      />
    </button>
  );
}
