import { environmentText } from "../support/environmentText";
import { EnvVar } from "../../enums/EnvVar";
import { HttpStatus } from "../../enums/HttpStatus";
import type { Logger } from "../logging/Logger";
import { CSP_MANIFEST_PATH, loadCspManifest } from "../security/cspManifest";
import { ACCEPT_CLIENT_HINTS, buildSecurityHeaders, strictContentSecurityPolicy } from "../security/headers";
import { readEnvironmentFlag, resolveFlag } from "../services/FeatureFlags";
import type { WorkerEnvironment } from "../types/WorkerEnvironment";
import { withNoTransform } from "./cacheControl";
import { EARLY_HINTS } from "./earlyHints";
import { errorPageResponse } from "./errorPage";

const CLIENT_ERROR_FLOOR: number = HttpStatus.BadRequest;
const SERVER_ERROR_FLOOR: number = HttpStatus.InternalServerError;
const PORTFOLIO_JSON_PATH = "/assets/data/portfolio.json";
const ONE_YEAR_IMMUTABLE = "public, max-age=31536000, immutable";
const ONE_HOUR = "public, max-age=3600";
const NOT_CACHED = "no-store";
const ALWAYS_REVALIDATE = "public, max-age=0, must-revalidate";

type JsonObject = Record<string, unknown>;

function asObject(value: unknown): JsonObject {
  return typeof value === "object" && value !== null ? (value as JsonObject) : {};
}

function isHtmlResponse(requestUrl: string, response: Response): boolean {
  const { pathname } = new URL(requestUrl);
  if (pathname === "/" || pathname.endsWith(".html")) return true;
  return (response.headers.get("content-type") ?? "").includes("text/html");
}

/** A missing file must not be remembered: during a deploy the next request may well find it. */
function cacheControlFor(pathname: string, status: number): string | undefined {
  if (status >= CLIENT_ERROR_FLOOR) return NOT_CACHED;
  if (pathname.startsWith("/assets/data/") && pathname.endsWith(".json")) return ONE_HOUR;
  if (pathname.startsWith("/assets/") || pathname.startsWith("/_astro/")) return ONE_YEAR_IMMUTABLE;
  if (pathname === "/" || pathname.endsWith(".html")) return ALWAYS_REVALIDATE;
  return undefined;
}

export interface StaticResponseOptions {
  /** True for the `?preview=<ADMIN_TOKEN>` maintenance bypass: the response must never be cached or shared. */
  readonly isPreview: boolean;
}

/** Serves the built site from the ASSETS binding and layers on security headers, cache policy and preload hints. */
export class StaticSiteResponder {
  async respond(
    request: Request,
    environment: WorkerEnvironment,
    logger: Logger,
    options: StaticResponseOptions,
  ): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === CSP_MANIFEST_PATH) {
      return this.errorPage(request, environment, logger, "not-found", HttpStatus.NotFound);
    }
    const response = await environment.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(buildSecurityHeaders(request.url))) headers.set(name, value);

    if (url.pathname === PORTFOLIO_JSON_PATH && response.ok) return this.portfolioJson(response, environment, headers);

    const cacheControl = cacheControlFor(url.pathname, response.status);
    if (cacheControl) headers.set("Cache-Control", cacheControl);
    if (options.isPreview) headers.set("Cache-Control", "no-store");

    const passThrough = () =>
      new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    if (!isHtmlResponse(request.url, response)) return passThrough();

    if (response.status >= SERVER_ERROR_FLOOR) {
      logger.error({
        event: "upstream_failed",
        location: url.pathname,
        reason: `asset store answered ${response.status}`,
      });
      return this.errorPage(request, environment, logger, "bad-gateway", HttpStatus.BadGateway);
    }
    await this.applyHtmlHeaders(headers, environment, request.url);
    return passThrough();
  }

  private errorPage(
    request: Request,
    environment: WorkerEnvironment,
    logger: Logger,
    slug: string,
    status: HttpStatus,
  ): Promise<Response> {
    return errorPageResponse(
      { assets: environment.ASSETS, logger, baseHeaders: buildSecurityHeaders(request.url) },
      { requestUrl: request.url, slug, status },
    );
  }

  /**
   * `no-transform` is opt-in (BLOCK_EDGE_INJECTION=on): Cloudflare does not compress responses that carry it (doc 71).
   */
  private async applyHtmlHeaders(headers: Headers, environment: WorkerEnvironment, requestUrl: string): Promise<void> {
    headers.set("Link", EARLY_HINTS);
    headers.set("Accept-CH", ACCEPT_CLIENT_HINTS);
    // Hash-based CSP for built pages; if the manifest cannot be read the permissive policy stays (the page keeps working).
    const manifest = await loadCspManifest(environment.ASSETS, new URL(requestUrl).origin);
    if (manifest) {
      const beacon = environmentText(environment, EnvVar.CspAllowCloudflareBeacon);
      const allowBeacon = readEnvironmentFlag(beacon) !== false;
      headers.set("Content-Security-Policy", strictContentSecurityPolicy(requestUrl, manifest, allowBeacon));
    }
    if (readEnvironmentFlag(environmentText(environment, EnvVar.BlockEdgeInjection)) === true) {
      headers.set("Cache-Control", withNoTransform(headers.get("Cache-Control")));
    }
  }

  /** The Worker var SKILLS_SCROLL_DESIGN overrides the JSON default, so the flag is resolved per request, uncached. */
  private async portfolioJson(response: Response, environment: WorkerEnvironment, headers: Headers): Promise<Response> {
    const raw = asObject(await response.json());
    const site = asObject(raw["site"]);
    const features = asObject(site["features"]);
    const flags = asObject(features["flags"]);
    flags["skillsScrollDesign"] = resolveFlag(
      flags["skillsScrollDesign"] as boolean | undefined,
      environment.SKILLS_SCROLL_DESIGN,
    );
    features["flags"] = flags;
    site["features"] = features;
    raw["site"] = site;
    headers.set("Cache-Control", "no-store");
    return new Response(JSON.stringify(raw), { status: response.status, statusText: response.statusText, headers });
  }
}
