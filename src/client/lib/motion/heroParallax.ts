/**
 * Hero depth effects: pointer-driven spatial parallax on the hero image plane, and the scroll-driven float on the aurora
 * / watermark / liquid layers.
 */
import { motionEnvironment } from "./environment";

const { reduce, canEnhance, parallaxScale } = motionEnvironment;
const SPATIAL_RANGE_X = 9;
const SPATIAL_RANGE_Y = 7;

/** Shared with scrollParallax(): written by its IntersectionObserver, read by applyParallax(). */
export const heroVisibility = { inView: true };

/** The hero image drifts opposite the pointer; CSS composes it with the scroll offset. */
export function heroSpatial(): void {
  if (!canEnhance) return;
  const hero = document.getElementById("home");
  const layer = document.getElementById("heroLiquid");
  if (!hero || !layer) return;
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  let frame = 0;

  const settle = (): void => {
    currentX += (targetX - currentX) * 0.12;
    currentY += (targetY - currentY) * 0.12;
    layer.style.setProperty("--hero-spatial-x", `${currentX.toFixed(2)}px`);
    layer.style.setProperty("--hero-spatial-y", `${currentY.toFixed(2)}px`);
    frame =
      Math.abs(targetX - currentX) > 0.05 || Math.abs(targetY - currentY) > 0.05 ? requestAnimationFrame(settle) : 0;
  };

  function kick(): void {
    if (!frame) frame = requestAnimationFrame(settle);
  }

  hero.addEventListener(
    "pointermove",
    (event) => {
      const rect = hero.getBoundingClientRect();
      targetX = ((event.clientX - rect.left) / rect.width - 0.5) * -2 * SPATIAL_RANGE_X;
      targetY = ((event.clientY - rect.top) / rect.height - 0.5) * -2 * SPATIAL_RANGE_Y;
      kick();
    },
    { passive: true },
  );
  hero.addEventListener("pointerleave", () => {
    targetX = 0;
    targetY = 0;
    kick();
  });
}

/** Spring float on the hero layers; the loop runs until it settles, not one step per scroll event. */
const heroFloat = {
  targetAuroraY: 0,
  targetWatermarkY: 0,
  targetLiquidY: 0,
  currentAuroraY: 0,
  currentWatermarkY: 0,
  currentLiquidY: 0,
  initialised: false,
  frame: 0,
};

export function writeHeroParallaxVars(auroraY: number, watermarkY: number, liquidY: number): void {
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--aurora-y", `${auroraY.toFixed(1)}px`);
  rootStyle.setProperty("--wm-parallax-y", `${watermarkY.toFixed(1)}px`);
  rootStyle.setProperty("--hero-liquid-y", `${liquidY.toFixed(1)}px`);
  const glow = document.getElementById("heroGlow");
  if (glow) glow.style.setProperty("--glow-parallax-y", `${(auroraY * 1.4).toFixed(1)}px`);
}

function settleHeroFloat(): void {
  heroFloat.currentAuroraY += (heroFloat.targetAuroraY - heroFloat.currentAuroraY) * 0.3;
  heroFloat.currentWatermarkY += (heroFloat.targetWatermarkY - heroFloat.currentWatermarkY) * 0.3;
  heroFloat.currentLiquidY += (heroFloat.targetLiquidY - heroFloat.currentLiquidY) * 0.3;
  writeHeroParallaxVars(heroFloat.currentAuroraY, heroFloat.currentWatermarkY, heroFloat.currentLiquidY);
  const settled =
    Math.abs(heroFloat.targetAuroraY - heroFloat.currentAuroraY) < 0.05 &&
    Math.abs(heroFloat.targetWatermarkY - heroFloat.currentWatermarkY) < 0.05 &&
    Math.abs(heroFloat.targetLiquidY - heroFloat.currentLiquidY) < 0.05;
  heroFloat.frame = settled ? 0 : requestAnimationFrame(settleHeroFloat);
}

export function resetHeroFloat(): void {
  cancelAnimationFrame(heroFloat.frame);
  heroFloat.frame = 0;
  heroFloat.targetAuroraY = 0;
  heroFloat.targetWatermarkY = 0;
  heroFloat.targetLiquidY = 0;
  heroFloat.currentAuroraY = 0;
  heroFloat.currentWatermarkY = 0;
  heroFloat.currentLiquidY = 0;
  heroFloat.initialised = false;
}

export function applyParallax(scrollY: number): void {
  if (reduce || !heroVisibility.inView) return;
  const auroraY = Math.min(scrollY * 0.1 * parallaxScale, 70 * parallaxScale);
  const watermarkY = Math.min(scrollY * 0.06 * parallaxScale, 48 * parallaxScale);
  const liquidY = Math.min(scrollY * 0.08 * parallaxScale, 56 * parallaxScale);
  if (!canEnhance) {
    writeHeroParallaxVars(auroraY, watermarkY, liquidY);
    return;
  }
  heroFloat.targetAuroraY = auroraY;
  heroFloat.targetWatermarkY = watermarkY;
  heroFloat.targetLiquidY = liquidY;
  if (!heroFloat.initialised) {
    heroFloat.currentAuroraY = auroraY;
    heroFloat.currentWatermarkY = watermarkY;
    heroFloat.currentLiquidY = liquidY;
    heroFloat.initialised = true;
    writeHeroParallaxVars(auroraY, watermarkY, liquidY);
    return;
  }
  if (!heroFloat.frame) heroFloat.frame = requestAnimationFrame(settleHeroFloat);
}
