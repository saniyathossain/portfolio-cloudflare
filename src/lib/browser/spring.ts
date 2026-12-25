const DEFAULT_SETTLE_THRESHOLD = 0.02;

export interface Spring {
  set(targetX: number, targetY: number): void;
}

/** rAF spring; the loop stops itself once both axes are within the threshold of the target. */
export function makeSpring(
  apply: (currentX: number, currentY: number) => void,
  stiffness: number,
  settleThreshold: number = DEFAULT_SETTLE_THRESHOLD,
): Spring {
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  let frame = 0;

  function tick(): void {
    currentX += (targetX - currentX) * stiffness;
    currentY += (targetY - currentY) * stiffness;
    apply(currentX, currentY);
    const unsettled = Math.abs(targetX - currentX) > settleThreshold || Math.abs(targetY - currentY) > settleThreshold;
    frame = unsettled ? requestAnimationFrame(tick) : 0;
  }

  return {
    set(nextX, nextY) {
      targetX = nextX;
      targetY = nextY;
      if (!frame) frame = requestAnimationFrame(tick);
    },
  };
}
