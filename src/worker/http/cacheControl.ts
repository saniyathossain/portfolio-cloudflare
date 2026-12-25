const NO_TRANSFORM = "no-transform";

/** Adds `no-transform`, which stops Cloudflare from injecting its analytics beacon. */
export function withNoTransform(cacheControl: string | null): string {
  const current = (cacheControl ?? "").trim();
  if (current === "") return NO_TRANSFORM;
  if (current.split(",").some((directive) => directive.trim().toLowerCase() === NO_TRANSFORM)) return current;
  return `${current}, ${NO_TRANSFORM}`;
}
