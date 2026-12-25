import { SecurityEventName } from "../../src/enums/SecurityEventName";
import { describe, expect, it } from "vitest";
import rawSecurity from "../../src/content/security.json";
import { CounterStore } from "../../src/enums/CounterStore";
import { securitySchema } from "../../src/schemas/securitySchema";
import { securityServices } from "../../src/worker/bootstrap/container";
import { EnvironmentConfigResolver } from "../../src/worker/config/EnvironmentConfigResolver";
import { Logger } from "../../src/worker/logging/Logger";
import { AbuseShield } from "../../src/worker/security/AbuseShield";
import { createRateLimiter } from "../../src/worker/security/rateLimiter";
import { TrafficGate } from "../../src/worker/security/TrafficGate";
import { logSecurityEvent, SecuritySeverity } from "../../src/worker/security/securityEvents";
import { BoundedMap } from "../../src/worker/support/BoundedMap";
import { clientNetworkOf } from "../../src/worker/support/clientNetwork";
import type { LogRecord } from "../../src/types/LogRecord";
import type { WorkerEnvironment } from "../../src/worker/types/WorkerEnvironment";

const config = securitySchema.parse(rawSecurity);
const policy = { ...config.abuseProtection, strikeLimit: 4, banSeconds: 100, maxBanSeconds: 300 };
const requestFrom = (clientIp: string, path = "/") =>
  new Request(`https://saniyat.com${path}`, { headers: { "CF-Connecting-IP": clientIp } });

function recordingLogger() {
  const records: LogRecord[] = [];
  const channel = {
    name: "test",
    accepts: () => true,
    write: (record: LogRecord) => {
      records.push(record);
      return Promise.resolve();
    },
  };
  const options = {
    actor: "Test",
    requestId: "req-1",
    includeStackTrace: false,
    redactedKeys: [],
    maxStringLength: 200,
  };
  return { records, logger: new Logger(channel, options) };
}

describe("clientNetworkOf", () => {
  it("groups IPv6 by /64 and leaves IPv4 alone", () => {
    expect(clientNetworkOf("203.0.113.7", 4)).toBe("203.0.113.7");
    expect(clientNetworkOf("::ffff:203.0.113.7", 4)).toBe("203.0.113.7");
    const first = clientNetworkOf("2001:db8:1:2:aaaa::1", 4);
    expect(clientNetworkOf("2001:0DB8:0001:0002:bbbb:cccc:dddd:eeee", 4)).toBe(first);
    expect(clientNetworkOf("2001:db8:1:3::1", 4)).not.toBe(first);
    expect(clientNetworkOf("2001:db8::1", 4)).toBe("2001:db8:0:0::/64");
  });
});

describe("BoundedMap", () => {
  it("drops the entry that was written longest ago", () => {
    const counters = new BoundedMap<number>(2);
    counters.set("first", 1);
    counters.set("second", 1);
    counters.set("first", 2);
    counters.set("third", 1);
    expect([counters.get("first"), counters.get("second"), counters.size]).toEqual([2, undefined, 2]);
  });
});

describe("rate limiter storage", () => {
  const rule = { limit: 2, windowSeconds: 60, store: CounterStore.Shared };

  it("keeps limiting from memory when KV fails", async () => {
    const down = () => Promise.reject(new Error("quota used up"));
    const limiter = createRateLimiter({ CONTACT_KV: { get: down, put: down } }, new Map(), 4);
    const answers = [];
    for (let hit = 0; hit < 3; hit++) answers.push((await limiter.consume("contact", "1.1.1.1", rule)).allowed);
    expect(answers).toEqual([true, true, false]);
  });

  it("writes memory rules never, and shared rules only until the client is refused", async () => {
    let writes = 0;
    const store = {
      get: () => Promise.resolve(null),
      put: () => {
        writes += 1;
        return Promise.resolve();
      },
    };
    const limiter = createRateLimiter({ CONTACT_KV: store }, new Map(), 4);
    for (let hit = 0; hit < 20; hit++) {
      await limiter.consume("vitals", "1.1.1.1", { ...rule, store: CounterStore.Memory });
    }
    expect(writes).toBe(0);
    for (let hit = 0; hit < 20; hit++) await limiter.consume("contact", "1.1.1.1", rule);
    expect(writes).toBe(rule.limit + 1);
  });

  it("applies the JSON rule even when the binding would allow more", async () => {
    const environment = { RATE_LIMITER: { limit: () => Promise.resolve({ success: true }) } };
    const limiter = createRateLimiter(environment, new Map(), 4);
    for (let hit = 0; hit < rule.limit; hit++) await limiter.consume("contact", "1.1.1.1", rule);
    expect((await limiter.consume("contact", "1.1.1.1", rule)).allowed).toBe(false);
  });
});

describe("AbuseShield", () => {
  function strikeFrom(shield: AbuseShield, clientIp: string, event: SecurityEventName) {
    const request = requestFrom(clientIp);
    shield.secondsBanned(request, clientIp, policy);
    return shield.strike(request, event);
  }

  it("bans after enough strikes, for the whole IPv6 network, and doubles up to the maximum", () => {
    let now = 1_000_000;
    const shield = new AbuseShield(() => now);
    const lengths = [];
    for (let round = 0; round < 4; round++) {
      expect(strikeFrom(shield, "2001:db8:1:2::1", SecurityEventName.ScannerProbe)).toBeUndefined();
      lengths.push(strikeFrom(shield, "2001:db8:1:2::ffff", SecurityEventName.ScannerProbe));
      expect(shield.secondsBanned(requestFrom("x"), "2001:db8:1:2::9", policy)).toBeGreaterThan(0);
      expect(shield.secondsBanned(requestFrom("x"), "2001:db8:1:3::9", policy)).toBe(0);
      now += policy.maxBanSeconds * 1000;
      expect(shield.secondsBanned(requestFrom("x"), "2001:db8:1:2::9", policy)).toBe(0);
    }
    expect(lengths).toEqual([100, 200, 300, 300]);
  });

  it("forgets old strikes and ignores events without a weight", () => {
    let now = 1_000_000;
    const shield = new AbuseShield(() => now);
    strikeFrom(shield, "1.1.1.1", SecurityEventName.ScannerProbe);
    now += policy.strikeWindowSeconds * 1000 + 1;
    expect(strikeFrom(shield, "1.1.1.1", SecurityEventName.ScannerProbe)).toBeUndefined();
    for (let hit = 0; hit < 50; hit++) {
      expect(strikeFrom(shield, "2.2.2.2", SecurityEventName.CspViolation)).toBeUndefined();
    }
  });

  it("does nothing when switched off", () => {
    const shield = new AbuseShield();
    const request = requestFrom("1.1.1.1");
    shield.secondsBanned(request, "1.1.1.1", { ...policy, enabled: false });
    for (let hit = 0; hit < 50; hit++) expect(shield.strike(request, SecurityEventName.ScannerProbe)).toBeUndefined();
  });
});

describe("TrafficGate", () => {
  it("refuses a flood with 429, logs it once and leaves other clients alone", async () => {
    const { records, logger } = recordingLogger();
    const gate = new TrafficGate(new AbuseShield());
    const rateLimits = { ...config.rateLimits, site: { ...config.rateLimits.site, limit: 5 } };
    const limited = { ...config, rateLimits };
    const statuses = [];
    for (let hit = 0; hit < 20; hit++) {
      statuses.push((await gate.refuse(requestFrom("198.51.100.1"), logger, limited))?.status);
    }
    expect(statuses.filter((status) => status === 429)).toHaveLength(15);
    expect(records.map((record) => record.event)).toEqual(["rate_limit_exceeded"]);
    expect(await gate.refuse(requestFrom("198.51.100.2"), logger, limited)).toBeUndefined();
  });

  it("refuses a banned client before anything else, with Retry-After", async () => {
    const { records, logger } = recordingLogger();
    const gate = new TrafficGate(securityServices.abuseShield);
    const banned: string = SecurityEventName.ClientBanned;
    const probe = { event: SecurityEventName.ScannerProbe, severity: SecuritySeverity.Low, reason: "test" };
    for (let hit = 0; hit < config.abuseProtection.strikeLimit / 2; hit++) {
      const request = requestFrom("198.51.100.9", "/.env");
      expect(await gate.refuse(request, logger, config)).toBeUndefined();
      logSecurityEvent(logger, request, probe);
    }
    const refused = await gate.refuse(requestFrom("198.51.100.9"), logger, config);
    expect(refused?.status).toBe(429);
    expect(Number(refused?.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(records.filter((record) => record.event === banned)).toHaveLength(1);
  });
});

describe("strike weights", () => {
  it("refuses an event name that no code logs", () => {
    const strikes = { ...rawSecurity.abuseProtection.strikes, scaner_probe: 2 };
    const misspelt = { ...rawSecurity, abuseProtection: { ...rawSecurity.abuseProtection, strikes } };
    expect(securitySchema.safeParse(misspelt).success).toBe(false);
  });
});

describe("Worker variables", () => {
  const resolve = (variables: Record<string, string>) =>
    new EnvironmentConfigResolver(config).resolve(variables as unknown as WorkerEnvironment);

  it("override the flood limits and the ban policy", () => {
    const { config: resolved, issues } = resolve({
      RATE_LIMIT_SITE_LIMIT: "50",
      ABUSE_BAN_SECONDS: "60",
      ABUSE_PROTECTION: "off",
    });
    expect(issues).toEqual([]);
    expect(resolved.rateLimits.site.limit).toBe(50);
    expect(resolved.abuseProtection).toMatchObject({ banSeconds: 60, enabled: false });
    expect(resolve({ ABUSE_PROTECTION: "maybe" }).issues).toHaveLength(1);
  });
});
