/**
 * Service worker: cache-first assets, network-first shell, offline page as the last resort. Built by
 * scripts/build-client.ts to public/sw.js: the worker must live at the site root.
 */
import { DEFERRED_SCRIPTS, EARLY_SCRIPTS, MOTION_SCRIPT, POINTER_SCRIPTS } from "./lib/pageScripts";

/** The few service-worker globals used here (the page tsconfig carries the DOM lib, not WebWorker). */
interface ExtendableEventLike extends Event {
  waitUntil(promise: Promise<unknown>): void;
}
interface FetchEventLike extends ExtendableEventLike {
  readonly request: Request;
  respondWith(response: Promise<Response>): void;
}
interface WorkerScope {
  readonly location: Location;
  readonly clients: { claim(): Promise<void> };
  skipWaiting(): Promise<void>;
  addEventListener(type: "install" | "activate", listener: (event: ExtendableEventLike) => void): void;
  addEventListener(type: "fetch", listener: (event: FetchEventLike) => void): void;
}

const worker = self as unknown as WorkerScope;

const CACHE_VERSION = "600aaf296813"; // stamped by scripts/hash-sw.js on every ./build.sh — do not hand-edit
const OFFLINE_PAGE_URL = "/errors/offline/";
const HOME_URL = "/";
const IMMUTABLE_PREFIXES = ["/assets/", "/_astro/"] as const;
/** Local modules, stylesheets, scripts and fonts named in the home page's HTML. */
const ASSET_URL_PATTERN = /["'(](\/(?:_astro|assets\/(?:css|js|fonts))\/[^"'()\s<>]+)/g;
const VERSION_PATTERN = /boot\.min\.js(\?v=[^"']+)/;
const SERVICE_UNAVAILABLE = 503;

function plainTextOffline(message: string): Response {
  return new Response(message, {
    status: SERVICE_UNAVAILABLE,
    statusText: "Service Unavailable",
    headers: { "Content-Type": "text/plain" },
  });
}

async function remember(request: Request, response: Response): Promise<void> {
  if (!response.ok) return;
  const cache = await caches.open(CACHE_VERSION);
  await cache.put(request, response.clone());
}

async function cacheFirst(request: Request): Promise<Response> {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  await remember(request, response);
  return response;
}

async function networkFirst(request: Request): Promise<Response> {
  const isPage = request.mode === "navigate";
  try {
    const response = await fetch(request);
    await remember(request, response);
    return response;
  } catch {
    const fallback = (await caches.match(request)) ?? (isPage ? await caches.match(HOME_URL) : undefined);
    if (fallback) return fallback;
    if (!isPage) return plainTextOffline("Offline and not cached.");
    // Serve the offline page (precached on install); plain text is the last resort if even that was never cached.
    const offlinePage = await caches.match(OFFLINE_PAGE_URL);
    return offlinePage ?? plainTextOffline("Offline and nothing cached yet — reconnect and reload.");
  }
}

// Any other page navigation (a deep link, a typo): network first, then a previously visited copy, then the offline page
// — never the browser's generic "can't be reached" screen.
async function navigationWithOfflinePage(request: Request): Promise<Response> {
  try {
    const response = await fetch(request);
    await remember(request, response);
    return response;
  } catch {
    const fallback = (await caches.match(request)) ?? (await caches.match(OFFLINE_PAGE_URL));
    return fallback ?? plainTextOffline("Offline — reconnect and reload.");
  }
}

type Strategy = (request: Request) => Promise<Response>;

/** Which strategy answers a same-origin GET, or undefined to let the browser handle it. */
function strategyFor(url: URL, request: Request): Strategy | undefined {
  const { pathname } = url;
  const isFirstPartyScript =
    pathname.startsWith("/assets/js/") && pathname.endsWith(".js") && !pathname.includes("/vendor/");
  if (isFirstPartyScript || pathname.startsWith("/assets/css/")) return networkFirst;
  // portfolio.json must stay fresh for feature-flag toggles — never cache-first under /assets/.
  if (pathname.endsWith("/portfolio.json")) return networkFirst;
  if (IMMUTABLE_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return cacheFirst;
  if (pathname === HOME_URL) return networkFirst;
  return request.mode === "navigate" ? navigationWithOfflinePage : undefined;
}

/** Everything the home page needs, read from its own HTML plus the bundles boot.ts adds. */
function pageAssets(html: string): string[] {
  const version = VERSION_PATTERN.exec(html)?.[1] ?? "";
  const booted = [...EARLY_SCRIPTS, ...DEFERRED_SCRIPTS, MOTION_SCRIPT, ...POINTER_SCRIPTS].map((url) => url + version);
  const named = [...html.matchAll(ASSET_URL_PATTERN)].map(([, url = ""]) => url.replaceAll("&amp;", "&"));
  return [...new Set([...named, ...booted])];
}

/** One missing file must not lose the rest, so every entry is stored on its own. */
async function precache(): Promise<void> {
  const cache = await caches.open(CACHE_VERSION);
  const store = (url: string) => cache.add(url).catch(() => undefined);
  await Promise.all([store(HOME_URL), store(OFFLINE_PAGE_URL)]);
  const home = await cache.match(HOME_URL);
  if (home) await Promise.all(pageAssets(await home.text()).map(store));
}

worker.addEventListener("install", (event) => {
  void worker.skipWaiting();
  event.waitUntil(precache());
});

worker.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))))
      .then(() => worker.clients.claim()),
  );
});

worker.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== worker.location.origin) return;
  const strategy = strategyFor(url, event.request);
  if (strategy) event.respondWith(strategy(event.request));
});
