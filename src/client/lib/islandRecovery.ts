import { logClientError, logClientWarning, reasonOf } from "./clientLog";

const HYDRATION_ERROR_EVENT = "astro:hydration-error";
const RELOADED_KEY = "island-reload";
const NOT_FOUND = 404;

interface HydrationErrorDetail {
  readonly error: unknown;
  readonly componentUrl: string | null;
}

/** Remembers which chunk caused a reload. False when that chunk already did, or when storage is blocked. */
function claimReload(chunkUrl: string): boolean {
  try {
    if (sessionStorage.getItem(RELOADED_KEY) === chunkUrl) return false;
    sessionStorage.setItem(RELOADED_KEY, chunkUrl);
    return true;
  } catch {
    return false;
  }
}

/** True when the chunk the page asked for was a 404. */
async function isMissing(chunkUrl: string): Promise<boolean> {
  try {
    const seenByPage = await fetch(chunkUrl, { cache: "force-cache" });
    if (seenByPage.status !== NOT_FOUND) return false;
    // Static files are cached for a year, a 404 included (public/_headers), so replace the remembered answer.
    await fetch(chunkUrl, { cache: "reload" });
    return true;
  } catch {
    return false; // Offline: a reload would only make it worse.
  }
}

/**
 * A page opened around a deploy can ask for island chunks the server does not have (any more, or yet). Load the current
 * page, once per chunk.
 */
export function setupIslandRecovery(): void {
  document.addEventListener(HYDRATION_ERROR_EVENT, (event) => {
    const { error, componentUrl } = (event as CustomEvent<HydrationErrorDetail>).detail;
    const rendererUrl = event.target instanceof Element ? event.target.getAttribute("renderer-url") : null;
    const chunkUrls = [componentUrl, rendererUrl].filter((url): url is string => Boolean(url));
    event.preventDefault(); // Replaces Astro's own console line with ours.
    const entry = { actor: "IslandRecovery", location: componentUrl ?? location.pathname };
    logClientError({ ...entry, event: "island_hydration_failed", reason: reasonOf(error) });
    void Promise.all(chunkUrls.map(isMissing)).then((isMissingAt) => {
      const missing = chunkUrls.find((_url, index) => isMissingAt[index]);
      if (!missing || !claimReload(missing)) return;
      logClientWarning({ ...entry, event: "stale_page_reload", reason: "a chunk of this page was not found" });
      location.reload();
    });
  });
}
