/**
 * Motion — pointer specular + scroll parallax (vanilla, always on desktop); magnetic CTAs + hero tilt (own rAF spring).
 */
import { onPortfolioReady } from "./lib/pageReady";
import { clockTapZoom, liquidTouch } from "./lib/motion/touch";
import { motionEnvironment } from "./lib/motion/environment";
import { pauseOffscreenDecor, settleHeroBeam } from "./lib/motion/decor";
import { applyParallax, heroSpatial } from "./lib/motion/heroParallax";
import { setupLens } from "./lib/motion/lens";
import { magnetic, specular, tilt } from "./lib/motion/pointerEffects";
import { pillFlip } from "./lib/motion/pillFlip";
import { setupPillRowReflow } from "./lib/motion/pillReflow";
import { pillTap } from "./lib/motion/pillTap";
import { scrollParallax } from "./lib/motion/scrollParallax";

function enhancePointerTargets(): void {
  if (!motionEnvironment.canEnhance) return;
  document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((element) => {
    magnetic(element);
  });
  const card = document.querySelector<HTMLElement>(".hero-card");
  if (card) tilt(card);
}

function boot(): void {
  enhancePointerTargets();
  specular();
  scrollParallax();
  heroSpatial();
  const reflowPanel = setupPillRowReflow();
  pillFlip(reflowPanel);
  pillTap(reflowPanel);
  pauseOffscreenDecor();
  settleHeroBeam();
  liquidTouch();
  clockTapZoom();
  if (!motionEnvironment.reduce) applyParallax(window.scrollY || 0);
}

function bootstrap(): void {
  setupLens(); // a still effect, so it also runs under reduced motion
  if (motionEnvironment.reduce) return; // reduced-motion: nothing animates.
  onPortfolioReady(boot);
}

bootstrap();
