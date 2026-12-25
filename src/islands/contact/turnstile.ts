declare global {
  interface Window {
    /** Cloudflare Turnstile widget API, present once its script has loaded. */
    turnstile?: { reset(): void };
  }
}

/** Appends the Turnstile script once, and only when a site key is configured (keeps the request off page load). */
export function loadTurnstile(siteKey: string, scriptUrl: string): void {
  if (!siteKey || window.turnstile || document.querySelector(`script[src="${scriptUrl}"]`)) return;
  const script = document.createElement("script");
  script.src = scriptUrl;
  script.async = true;
  script.defer = true;
  document.head.appendChild(script);
}

export function resetTurnstile(): void {
  try {
    window.turnstile?.reset();
  } catch {
    /* widget not rendered */
  }
}
