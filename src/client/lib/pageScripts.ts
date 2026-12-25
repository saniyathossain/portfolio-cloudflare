/** Bundles boot.ts adds to the page; the service worker stores the same list so an offline visit still works. */
export const EARLY_SCRIPTS = ["/assets/js/actions.min.js", "/assets/js/shell-effects.min.js"] as const;
export const DEFERRED_SCRIPTS = ["/assets/js/reveal.min.js", "/assets/js/blur-reveal.min.js"] as const;
export const MOTION_SCRIPT = "/assets/js/motion.min.js";
export const POINTER_SCRIPTS = ["/assets/js/liquid-hero.min.js", "/assets/js/aurora.min.js"] as const;
export const VITALS_SCRIPT = "/assets/js/vitals.min.js";
