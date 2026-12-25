import { describe, expect, it } from "vitest";
import { stepSpring, type EdgeSpring } from "../../src/lib/browser/tabLens";

const RESPONSE = 0.3;

function run(spring: EdgeSpring, target: number, frames: number, seconds: number): number[] {
  return Array.from({ length: frames }, () => {
    stepSpring(spring, target, RESPONSE, seconds);
    return spring.position;
  });
}

describe("stepSpring", () => {
  it("reaches the target without passing it", () => {
    const path = run({ position: 0, velocity: 0 }, 100, 60, 1 / 60);
    expect(Math.max(...path)).toBeLessThanOrEqual(100);
    expect(path.at(-1)).toBeCloseTo(100, 1);
  });

  it("lands in the same place at 60 and 120 frames a second", () => {
    const [slow] = run({ position: 0, velocity: 0 }, 100, 6, 1 / 60).slice(-1);
    const [fast] = run({ position: 0, velocity: 0 }, 100, 12, 1 / 120).slice(-1);
    expect(fast).toBeCloseTo(slow ?? 0, 6);
  });

  it("keeps its speed when the target changes on the way", () => {
    const spring: EdgeSpring = { position: 0, velocity: 0 };
    run(spring, 100, 6, 1 / 60);
    const before = spring.position;
    stepSpring(spring, 0, RESPONSE, 1 / 600);
    expect(spring.position).toBeGreaterThan(before);
  });
});
