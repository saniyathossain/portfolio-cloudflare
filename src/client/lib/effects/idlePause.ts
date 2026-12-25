function noop(): void {
  /* default: no warp timer to cancel */
}

/** Pauses the endless decorations while the page is hidden or unfocused (`html.is-idle`). */
export function setupIdlePause(cancelWarpTimer: () => void = noop): void {
  const root = document.documentElement;
  const idle = (): void => {
    root.classList.add("is-idle");
    // `is-idle` only pauses @keyframes-driven decorations (browsers can't pause a CSS transition).
    const main = document.getElementById("main");
    if (main?.classList.contains("is-liquid-warp")) {
      cancelWarpTimer();
      main.classList.remove("is-liquid-warp");
    }
  };
  const active = (): void => {
    root.classList.remove("is-idle");
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) idle();
    else active();
  });
  window.addEventListener("blur", idle);
  window.addEventListener("focus", active);
}
