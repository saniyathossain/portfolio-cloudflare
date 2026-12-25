import { brandColorClass } from "../lib/brandPalette";
import { deriveUiTint } from "../lib/brandTint";
import { readableForeground } from "../lib/color";
import type { StackBrand } from "../types/StackBrand";
import type { BrandCatalog, UiConfig } from "../types/UiConfig";

/** Turns a stack name into everything a pill needs. The catalogue and tint rules are injected (from JSON). */
export class BrandResolver {
  constructor(
    private readonly catalog: BrandCatalog,
    private readonly uiConfig: Pick<UiConfig, "brandTint" | "brandIconBasePath">,
  ) {}

  /** Every tint `resolve` can return (each catalogued stack plus the unknown-brand fallback). */
  allTints(): string[] {
    const tints = Object.values(this.catalog.entries).map(
      (entry) => entry.tint ?? deriveUiTint(entry.color, this.uiConfig.brandTint),
    );
    tints.push(deriveUiTint(this.uiConfig.brandTint.unknownBrandColor, this.uiConfig.brandTint));
    return tints;
  }

  resolve(stackName: string): StackBrand {
    const lookupKey = stackName.toLowerCase().trim();
    const entry = this.catalog.entries[lookupKey];
    const rawColor = entry?.color ?? this.uiConfig.brandTint.unknownBrandColor;
    const color = entry?.tint ?? deriveUiTint(rawColor, this.uiConfig.brandTint);
    return {
      label: stackName,
      color,
      colorClass: brandColorClass(color),
      rawColor,
      iconSrc: entry ? `${this.uiConfig.brandIconBasePath}/${entry.icon}.svg` : null,
      monogram: (stackName.trim().charAt(0) || "?").toUpperCase(),
      foreground: readableForeground(color),
    };
  }

  /** Drops names whose icon already appears in the list, so no logo shows twice. */
  distinctByIcon(stackNames: readonly string[]): string[] {
    const seenIcons = new Set<string>();
    return stackNames.filter((stackName) => {
      const { iconSrc } = this.resolve(stackName);
      if (iconSrc === null) return true;
      if (seenIcons.has(iconSrc)) return false;
      seenIcons.add(iconSrc);
      return true;
    });
  }
}
