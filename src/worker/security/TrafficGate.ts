import { SecurityEventName } from "../../enums/SecurityEventName";
import { HttpStatus } from "../../enums/HttpStatus";
import { SecuritySeverity } from "../../enums/SecuritySeverity";
import type { SecurityConfig } from "../../types/SecurityConfig";
import type { Logger } from "../logging/Logger";
import { BoundedMap } from "../support/BoundedMap";
import type { AbuseShield } from "./AbuseShield";
import { buildSecurityHeaders } from "./headers";
import { createRateLimiter, type MemoryCounters } from "./rateLimiter";
import { logSecurityEvent } from "./securityEvents";

const API_PREFIX = "/api/";

function tooManyRequests(request: Request, retryAfterSeconds: number): Response {
  const headers = {
    ...buildSecurityHeaders(request.url),
    "Cache-Control": "no-store",
    "Content-Type": "text/plain; charset=utf-8",
    "Retry-After": String(retryAfterSeconds),
  };
  const body = request.method === "HEAD" ? null : `Too many requests. Try again in ${retryAfterSeconds} seconds.`;
  return new Response(body, { status: HttpStatus.TooManyRequests, headers });
}

/** First step of the pipeline: banned clients and floods get a bare 429 before any asset, KV or email work. */
export class TrafficGate {
  private counters: MemoryCounters | undefined;

  constructor(private readonly shield: AbuseShield) {}

  async refuse(request: Request, logger: Logger, config: SecurityConfig): Promise<Response | undefined> {
    const { abuseProtection, rateLimits } = config;
    const clientIp = request.headers.get("CF-Connecting-IP") ?? "";
    const bannedSeconds = this.shield.secondsBanned(request, clientIp, abuseProtection);
    // Not logged: the ban itself was, and a log line per refused request would amplify the flood.
    if (bannedSeconds > 0) return tooManyRequests(request, bannedSeconds);

    const scope = new URL(request.url).pathname.startsWith(API_PREFIX) ? "api" : "site";
    const rule = rateLimits[scope];
    this.counters ??= new BoundedMap<number>(abuseProtection.maxTrackedClients);
    const limiter = createRateLimiter({}, this.counters, abuseProtection.ipv6PrefixGroups);
    const decision = await limiter.consume(scope, clientIp, rule);
    if (decision.allowed) return undefined;

    if (decision.isFirstRefusal) {
      logSecurityEvent(logger.forActor("TrafficGate"), request, {
        event: SecurityEventName.RateLimitExceeded,
        severity: SecuritySeverity.Medium,
        reason: `more than ${rule.limit} requests per ${rule.windowSeconds}s`,
        detail: { scope },
      });
    }
    return tooManyRequests(request, decision.retryAfterSeconds);
  }
}
