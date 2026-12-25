import { SecurityEventName } from "../../enums/SecurityEventName";
import { ApiErrorCode } from "../../enums/ApiErrorCode";
import { HttpStatus } from "../../enums/HttpStatus";
import { SecuritySeverity } from "../../enums/SecuritySeverity";
import type { RateRule } from "../../types/SecurityConfig";
import { jsonResponse } from "../http/jsonResponse";
import type { Logger } from "../logging/Logger";
import { timingSafeEqual } from "../support/timingSafeEqual";
import type { RateDecision, RateLimiter } from "./rateLimiter";
import { logSecurityEvent } from "./securityEvents";

/**
 * Owner-only: `Authorization: Bearer <ADMIN_TOKEN>`. Header only, because a token in the query string leaks into logs,
 * history and Referer. Repeated failures lock the IP out.
 */
export class AdminAuthenticator {
  constructor(
    private readonly adminToken: string | undefined,
    private readonly limiter: RateLimiter,
    private readonly failureRule: RateRule,
  ) {}

  /** The response that refuses the caller, or undefined when the caller is the owner. */
  async refuse(request: Request, clientIp: string, logger: Logger): Promise<Response | undefined> {
    const lockout = await this.limiter.peek("admin-auth", clientIp, this.failureRule);
    if (!lockout.allowed) return this.lockedOut(request, logger, lockout);

    const token = (request.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (this.adminToken && timingSafeEqual(token, this.adminToken)) return undefined;

    const failure = await this.limiter.consume("admin-auth", clientIp, this.failureRule);
    logSecurityEvent(logger, request, {
      event: SecurityEventName.AdminAuthFailed,
      severity: SecuritySeverity.High,
      reason: this.adminToken ? "bearer token did not match" : "ADMIN_TOKEN is not configured",
      detail: { tokenSupplied: token.length > 0 },
    });
    if (!failure.allowed) return this.lockedOut(request, logger, failure);
    return jsonResponse({ error: ApiErrorCode.Unauthorized }, HttpStatus.Unauthorized, {
      "WWW-Authenticate": "Bearer",
    });
  }

  private lockedOut(request: Request, logger: Logger, decision: RateDecision): Response {
    logSecurityEvent(logger, request, {
      event: SecurityEventName.AdminLockedOut,
      severity: SecuritySeverity.Critical,
      reason: `${this.failureRule.limit}+ failed admin authentications in ${this.failureRule.windowSeconds}s`,
    });
    return jsonResponse({ error: ApiErrorCode.RateLimited }, HttpStatus.TooManyRequests, {
      "Retry-After": String(decision.retryAfterSeconds),
    });
  }
}
