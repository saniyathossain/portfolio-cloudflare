import { SecurityEventName } from "../enums/SecurityEventName";
import { z } from "zod";
import { CounterStore } from "../enums/CounterStore";
import { regexSourceSchema } from "./regexSourceSchema";

const positiveInt = z.number().int().min(1);

const rateRuleSchema = z.strictObject({
  limit: positiveInt,
  windowSeconds: positiveInt,
  store: z.enum(CounterStore),
});

export const securitySchema = z.strictObject({
  $comment: z.string().optional(),
  /** Methods the static site answers; anything else gets 405 before the asset store is touched. */
  allowedMethods: z.array(z.enum(["GET", "HEAD", "OPTIONS"])).min(1),
  limits: z.strictObject({
    maxUrlLength: positiveInt,
    maxContactBodyBytes: positiveInt,
    maxCspReportBytes: positiveInt,
    maxVitalsBodyBytes: positiveInt,
    maxNameLength: positiveInt,
    maxEmailLength: positiveInt,
    maxProjectLength: positiveInt,
  }),
  /** How long contact submissions stay in KV (seconds). */
  contactRetentionSeconds: positiveInt,
  /** How long real-user Web Vitals rows are kept in D1 (days); pruned opportunistically on write. */
  vitalsRetentionDays: positiveInt,
  /** `Retry-After` sent with the maintenance 503 (seconds). */
  maintenanceRetryAfterSeconds: positiveInt,
  /** Owner read endpoint: page size when `?limit` is absent / the most it will return. */
  adminList: z.strictObject({ defaultLimit: positiveInt, maxLimit: positiveInt }),
  /** Hidden form field real visitors leave empty; bots that fill every input trip it. */
  honeypotField: z.string().regex(/^[a-z][a-z0-9_]*$/),
  blockedPathPatterns: z.array(regexSourceSchema),
  /** Requests per client network and window. `site` and `api` cover every request that reaches the Worker. */
  rateLimits: z.strictObject({
    site: rateRuleSchema,
    api: rateRuleSchema,
    contact: rateRuleSchema,
    adminAuthFailure: rateRuleSchema,
    cspReport: rateRuleSchema,
    vitals: rateRuleSchema,
  }),
  /** Temporary bans: security events add strikes, `strikeLimit` strikes within the window ban the client. */
  abuseProtection: z.strictObject({
    enabled: z.boolean(),
    strikeLimit: positiveInt,
    strikeWindowSeconds: positiveInt,
    /** First ban; doubles with every further one up to `maxBanSeconds`. */
    banSeconds: positiveInt,
    maxBanSeconds: positiveInt,
    /** IPv6 clients are counted by this many leading 16-bit groups (4 = /64, one subscriber). */
    ipv6PrefixGroups: z.number().int().min(1).max(8),
    maxTrackedClients: positiveInt,
    /** Strikes per security event; events not listed add none. A misspelt name fails the schema. */
    strikes: z.partialRecord(z.enum(SecurityEventName), z.number().int().min(0)),
  }),
});
