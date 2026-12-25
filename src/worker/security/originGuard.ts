/**
 * CSRF guard for state-changing endpoints: refuses a present but foreign `Origin` or `Sec-Fetch-Site`. Requests with
 * neither (curl) pass; rate limits, Turnstile and the honeypot hold them back.
 */
export function isSameOriginRequest(request: Request): boolean {
  const requestOrigin = new URL(request.url).origin;
  const origin = request.headers.get("Origin");
  if (origin !== null) return origin === requestOrigin;
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  if (fetchSite === null) return true;
  return fetchSite === "same-origin" || fetchSite === "none";
}
