import { SecurityEventName } from "../enums/SecurityEventName";
import { environmentText } from "./support/environmentText";
import { EnvVar } from "../enums/EnvVar";
import { HttpStatus } from "../enums/HttpStatus";
import type { SecuritySeverity as SecuritySeverityType } from "../enums/SecuritySeverity";
import { SecuritySeverity } from "../enums/SecuritySeverity";
import type { SecurityConfig } from "../types/SecurityConfig";
import { timingSafeEqual } from "./support/timingSafeEqual";
import type { SecurityServices } from "./bootstrap/container";
import type { ContactController } from "./controllers/ContactController";
import type { CspReportController } from "./controllers/CspReportController";
import type { VitalsController } from "./controllers/VitalsController";
import { errorPageResponse } from "./http/errorPage";
import type { StaticSiteResponder } from "./http/StaticSiteResponder";
import type { Logger } from "./logging/Logger";
import { buildSecurityHeaders, CSP_REPORT_PATH } from "./security/headers";
import type { GuardVerdict } from "./security/requestGuard";
import { logSecurityEvent } from "./security/securityEvents";
import { isMaintenanceOn } from "./services/FeatureFlags";
import type { TrafficGate } from "./security/TrafficGate";
import type { WorkerEnvironment } from "./types/WorkerEnvironment";

const CONTACT_PATH = "/api/contact";
const VITALS_PATH = "/api/vitals";

export interface WorkerApplicationDependencies {
  readonly security: SecurityServices;
  readonly trafficGate: TrafficGate;
  readonly contact: ContactController;
  readonly cspReports: CspReportController;
  readonly vitals: VitalsController;
  readonly staticSite: StaticSiteResponder;
}

type RejectedVerdict = Extract<GuardVerdict, { allowed: false }>;

/** The request pipeline, in order: traffic gate (bans, flood limits) → request guard → CORS preflight → maintenance gate → API routes → static site. */
export class WorkerApplication {
  /** Environments whose invalid variables were already reported (once per isolate, not once per request). */
  private readonly reportedEnvironments = new WeakSet<object>();

  constructor(private readonly dependencies: WorkerApplicationDependencies) {}

  async handle(request: Request, environment: WorkerEnvironment, logger: Logger): Promise<Response> {
    try {
      return await this.route(request, environment, logger);
    } catch (error) {
      logger.exception(
        {
          event: "unhandled_exception",
          location: `${request.method} ${new URL(request.url).pathname}`,
          reason: "request handler threw",
        },
        error,
      );
      return this.errorPage(request, environment, logger, "server-error", HttpStatus.InternalServerError);
    }
  }

  private async route(request: Request, environment: WorkerEnvironment, logger: Logger): Promise<Response> {
    const { security, trafficGate, contact, cspReports, vitals, staticSite } = this.dependencies;
    const { config, issues } = security.configResolver.resolve(environment);
    this.reportConfigIssues(environment, logger, issues);

    const refusal = await trafficGate.refuse(request, logger, config);
    if (refusal) return refusal;

    const verdict = security.guardFor(config).inspect(request);
    if (!verdict.allowed) return this.rejected(request, logger, verdict, config);

    // Same-origin only, so a CORS preflight is never legitimate: answer it without touching assets.
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: HttpStatus.NoContent,
        headers: { ...buildSecurityHeaders(request.url), Allow: config.allowedMethods.join(", ") },
      });
    }

    // Maintenance mode is a hard site-wide 503; the owner bypasses it with ?preview=<ADMIN_TOKEN>.
    const isUnderMaintenance = isMaintenanceOn(environment);
    const isPreview = isUnderMaintenance && this.hasPreviewAccess(request, environment, logger);
    if (isUnderMaintenance && !isPreview) return this.maintenance(request, environment, logger, config);

    const { pathname } = new URL(request.url);
    const endpoint = { [CSP_REPORT_PATH]: cspReports, [CONTACT_PATH]: contact, [VITALS_PATH]: vitals }[pathname];
    if (endpoint) return endpoint.handle(request, environment, logger, config);
    return staticSite.respond(request, environment, logger, { isPreview });
  }

  /** `?preview=` carries the admin token, so a wrong one is a login attempt: logged, and counted towards a ban. */
  private hasPreviewAccess(request: Request, environment: WorkerEnvironment, logger: Logger): boolean {
    const suppliedToken = new URL(request.url).searchParams.get("preview");
    if (suppliedToken === null) return false;
    const adminToken = environmentText(environment, EnvVar.AdminToken) ?? "";
    const isOwner = adminToken !== "" && timingSafeEqual(suppliedToken, adminToken);
    if (isOwner) return true;
    logSecurityEvent(logger.forActor("WorkerApplication"), request, {
      event: SecurityEventName.PreviewTokenRejected,
      severity: SecuritySeverity.High,
      reason: "maintenance preview token did not match",
    });
    return false;
  }

  /** Bare status for the visitor; the reason goes to the security log. */
  private rejected(request: Request, logger: Logger, verdict: RejectedVerdict, config: SecurityConfig): Response {
    const severity: SecuritySeverityType =
      verdict.event === SecurityEventName.ScannerProbe ? SecuritySeverity.Low : SecuritySeverity.Medium;
    logSecurityEvent(logger.forActor("RequestGuard"), request, {
      event: verdict.event,
      severity,
      reason: verdict.reason,
    });
    const headers: Record<string, string> = {
      ...buildSecurityHeaders(request.url),
      "Cache-Control": "no-store",
      "Content-Type": "text/plain; charset=utf-8",
    };
    if (verdict.status === HttpStatus.MethodNotAllowed) headers["Allow"] = config.allowedMethods.join(", ");
    return new Response(request.method === "HEAD" ? null : "Not available", { status: verdict.status, headers });
  }

  private maintenance(
    request: Request,
    environment: WorkerEnvironment,
    logger: Logger,
    config: SecurityConfig,
  ): Promise<Response> {
    logger.warn({
      event: "maintenance_served",
      location: new URL(request.url).pathname,
      reason: "MAINTENANCE_MODE is on",
    });
    return this.errorPage(request, environment, logger, "maintenance", HttpStatus.ServiceUnavailable, {
      overrides: { title: environment.MAINTENANCE_TITLE, message: environment.MAINTENANCE_MESSAGE },
      extraHeaders: { "Retry-After": String(config.maintenanceRetryAfterSeconds) },
    });
  }

  /** Ignored variables are a deploy mistake worth one warning, never a reason to fail requests. */
  private reportConfigIssues(environment: WorkerEnvironment, logger: Logger, issues: readonly string[]): void {
    if (issues.length === 0 || this.reportedEnvironments.has(environment)) return;
    this.reportedEnvironments.add(environment);
    for (const issue of issues) {
      logger.warn({
        event: "invalid_env_config",
        location: "EnvironmentConfigResolver",
        reason: `${issue}; the security.json default is used`,
      });
    }
  }

  private errorPage(
    request: Request,
    environment: WorkerEnvironment,
    logger: Logger,
    slug: string,
    status: number,
    options: {
      overrides?: { title?: string | undefined; message?: string | undefined };
      extraHeaders?: Record<string, string>;
    } = {},
  ): Promise<Response> {
    return errorPageResponse(
      { assets: environment.ASSETS, logger, baseHeaders: buildSecurityHeaders(request.url) },
      { requestUrl: request.url, slug, status, ...options },
    );
  }
}
