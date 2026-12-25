/** Boot loader — registers the service worker and loads the page scripts in dependency order. */
import { prefersReducedMotion } from "../lib/browser/reducedMotion";
import { logClientError, reasonOf } from "./lib/clientLog";
import { setupIslandRecovery } from "./lib/islandRecovery";
import { DEFERRED_SCRIPTS, EARLY_SCRIPTS, MOTION_SCRIPT, POINTER_SCRIPTS, VITALS_SCRIPT } from "./lib/pageScripts";

const ASSET_V = "7674390d6985"; // stamped by scripts/set-asset-version.js on every ./build.sh — do not hand-edit
const SERVICE_WORKER_URL = "/sw.js";
const IDLE_TIMEOUT_MS = 3000;
const RUM_META_NAME = "portfolio-rum";
const IDLE_FALLBACK_DELAY_MS = 800;
const reduced = prefersReducedMotion();
const finePointer = window.matchMedia("(pointer: fine)").matches;

// Tap-reveal brand pills on touch / no-hover (static force-open remains the reduced/no-JS fallback).
if (!reduced && (window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(hover: none)").matches)) {
  document.documentElement.classList.add("touch-pills");
}

function versioned(source: string): string {
  return source.includes("?") ? source : `${source}?v=${ASSET_V}`;
}

function loadScript(source: string): Promise<void> {
  const url = versioned(source);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = url;
    script.async = false;
    script.onload = () => {
      resolve();
    };
    script.onerror = () => {
      reject(new Error(`Failed to load ${url}`));
    };
    document.body.appendChild(script);
  });
}

function reportFailure(event: string, where: string) {
  return (thrown: unknown): void => {
    logClientError({ actor: "Boot", event, location: where, reason: reasonOf(thrown) });
  };
}

/** After `load`: its precache must not compete with the page for bandwidth. */
function registerServiceWorker(): void {
  if (!("serviceWorker" in navigator)) return;
  const register = () => {
    navigator.serviceWorker
      .register(SERVICE_WORKER_URL)
      .catch(reportFailure("service_worker_failed", SERVICE_WORKER_URL));
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}

/** True when the build enabled real-user metrics (meta tag) and this visitor falls inside the sampling rate. */
function isSampledForRum(): boolean {
  const content = document.querySelector(`meta[name="${RUM_META_NAME}"]`)?.getAttribute("content");
  if (!content || navigator.webdriver) return false;
  try {
    const { sample } = JSON.parse(content) as { sample?: number };
    return typeof sample === "number" && Math.random() < sample;
  } catch {
    return false;
  }
}

async function loadIdleScripts(): Promise<void> {
  const idleScripts: string[] = [MOTION_SCRIPT];
  if (isSampledForRum()) idleScripts.push(VITALS_SCRIPT);
  if (finePointer && !reduced) idleScripts.push(...POINTER_SCRIPTS);
  await Promise.all(idleScripts.map(loadScript));
}

function scheduleIdle(): void {
  const run = () => {
    loadIdleScripts().catch(reportFailure("script_failed", "idle scripts"));
  };
  if ("requestIdleCallback" in window) requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS });
  else setTimeout(run, IDLE_FALLBACK_DELAY_MS);
}

async function boot(): Promise<void> {
  registerServiceWorker();
  // One missing bundle must not stop the others.
  await Promise.all(EARLY_SCRIPTS.map(loadScript)).catch(reportFailure("script_failed", "early scripts"));
  await Promise.all(DEFERRED_SCRIPTS.map(loadScript)).catch(reportFailure("script_failed", "deferred scripts"));
  scheduleIdle();
}

setupIslandRecovery();

// A logo that fails to load becomes the pill's monogram, never a broken image.
document.addEventListener(
  "error",
  (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement)) return;
    const badge = image.closest(".brand-pill__badge");
    if (!badge) return;
    const monogram = document.createElement("span");
    monogram.className = "brand-pill__mono";
    monogram.textContent = (image.alt || "?").trim().charAt(0).toUpperCase() || "?";
    badge.replaceChild(monogram, image);
  },
  true,
);

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    void boot();
  });
} else {
  void boot();
}

export {};
