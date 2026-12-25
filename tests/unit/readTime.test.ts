import { describe, expect, it } from "vitest";
import { estimateReadMinutes } from "../../scripts/lib/read-time";

describe("estimateReadMinutes", () => {
  it("counts words, not markup", () => {
    const paragraph = `<p class="graf">${"word ".repeat(265)}</p><img src="a.png" alt="">`;
    expect(estimateReadMinutes(paragraph)).toBe(1);
    expect(estimateReadMinutes(paragraph.repeat(4))).toBe(4);
  });

  it("shows at least one minute, and nothing for an empty body", () => {
    expect(estimateReadMinutes("<p>Short note</p>")).toBe(1);
    expect(estimateReadMinutes("<p></p>")).toBeNull();
  });
});
