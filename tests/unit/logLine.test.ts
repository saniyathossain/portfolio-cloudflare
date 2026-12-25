import { describe, expect, it } from "vitest";
import { formatLogLine } from "../../src/lib/logLine";

const fields = {
  timestamp: "2026-12-25T10:00:00.000Z",
  level: "error",
  actor: "Boot",
  event: "script_failed",
  location: "/assets/js/a.js",
  reason: "not found",
};

describe("formatLogLine", () => {
  it("writes when, level, who, what, where and why on one line", () => {
    expect(formatLogLine(fields)).toBe(
      '[2026-12-25T10:00:00.000Z] ERROR who=Boot what=script_failed where=/assets/js/a.js why="not found"',
    );
  });

  it("marks an empty field, keeps a forged line break inside its quotes and adds ref, context and exception", () => {
    const text = formatLogLine({
      ...fields,
      location: "",
      reason: "a\n[2026] ERROR who=fake",
      requestId: "req-1",
      context: { status: 503 },
      exception: { name: "Error", message: "broke" },
    });
    const [first, context, exception, ...rest] = text.split("\n");
    expect(first).toContain('where=- why="a\\n[2026] ERROR who=fake" ref=req-1');
    expect(context).toBe('  context {"status":503}');
    expect(exception).toBe("  Error: broke");
    expect(rest).toEqual([]);
  });
});
