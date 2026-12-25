/** Touch feedback: Liquid Glass press bloom on `.menu-btn`, and tap-to-zoom for the header clock face. */

/** Press bloom on .menu-btn, from the exact press point. */
export function liquidTouch(): void {
  const setPosition = (element: HTMLElement, event: PointerEvent): void => {
    const rect = element.getBoundingClientRect();
    const percentX = ((event.clientX - rect.left) / rect.width) * 100;
    const percentY = ((event.clientY - rect.top) / rect.height) * 100;
    element.style.setProperty("--tx", `${percentX.toFixed(1)}%`);
    element.style.setProperty("--ty", `${percentY.toFixed(1)}%`);
  };
  document.querySelectorAll<HTMLElement>(".menu-btn").forEach((button) => {
    if (!button.querySelector(".menu-btn__ripple")) return;
    // Press bloom only (no cursor-following hover glow — removed by request): the ripple springs from the exact press
    // point, set here on pointerdown.
    button.addEventListener(
      "pointerdown",
      (event) => {
        setPosition(button, event);
        button.classList.add("is-pressed");
      },
      { passive: true },
    );
    const release = (): void => {
      button.classList.remove("is-pressed");
    };
    button.addEventListener("pointerup", release, { passive: true });
    button.addEventListener("pointerleave", release, { passive: true });
    button.addEventListener("pointercancel", release, { passive: true });
  });
}

/** Tap toggles the clock's hover zoom. Checked per pointer event, so a mouse click never leaves it stuck. */
export function clockTapZoom(): void {
  const face = document.querySelector<HTMLElement>(".clock-face");
  if (!face) return;
  const header = document.querySelector(".site-header");
  const setZoom = (on: boolean): void => {
    face.classList.toggle("is-zoomed", on);
    // CSS fades the brand mark out while the clock is zoomed over it.
    if (header) header.classList.toggle("clock-zoomed", on);
  };
  face.addEventListener("pointerup", (event) => {
    if (event.pointerType === "mouse") return;
    event.stopPropagation();
    setZoom(!face.classList.contains("is-zoomed"));
  });
  document.addEventListener(
    "pointerup",
    (event) => {
      if (event.pointerType === "mouse") return;
      const insideFace = event.target instanceof Element && event.target.closest(".clock-face") !== null;
      if (!insideFace) setZoom(false);
    },
    { passive: true },
  );
}
