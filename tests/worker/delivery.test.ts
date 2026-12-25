import { describe, expect, it, vi } from "vitest";
import rawSecurity from "../../src/content/security.json";
import { securitySchema } from "../../src/schemas/securitySchema";
import { SubmitContactAction } from "../../src/worker/actions/SubmitContactAction";
import { createSecurityServices } from "../../src/worker/bootstrap/container";
import { StaticSiteResponder } from "../../src/worker/http/StaticSiteResponder";
import { NullChannel } from "../../src/worker/logging/channels/NullChannel";
import { Logger } from "../../src/worker/logging/Logger";
import type { WorkerEnvironment } from "../../src/worker/types/WorkerEnvironment";

vi.mock("cloudflare:email", () => ({ EmailMessage: vi.fn() }));

const config = securitySchema.parse(rawSecurity);
const logger = new Logger(new NullChannel("null"), {
  actor: "Test",
  requestId: "req-1",
  includeStackTrace: false,
  redactedKeys: [],
  maxStringLength: 100,
});
const environmentAnswering = (status: number): WorkerEnvironment => ({
  ASSETS: { fetch: () => Promise.resolve(new Response("body", { status, headers: { "Content-Type": "text/plain" } })) },
});

describe("SubmitContactAction", () => {
  const submit = (isStored: boolean, isMailed: boolean) =>
    new SubmitContactAction({
      clientProfiles: createSecurityServices().clientProfiles,
      turnstile: { verify: () => Promise.resolve(true) } as never,
      memoryCounters: new Map(),
      createRepository: () => ({
        isConfigured: isStored,
        save: () => Promise.resolve(isStored),
        recent: () => Promise.resolve([]),
      }),
      createNotifier: () => ({ notify: () => Promise.resolve(isMailed) }),
    }).execute(
      new Request("https://saniyat.com/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Ada", email: "ada@example.com", project: "Hello" }),
      }),
      environmentAnswering(200),
      logger,
      config,
    );

  it("only says ok when the message was stored or mailed", async () => {
    expect((await submit(true, false)).status).toBe(200);
    expect((await submit(false, true)).status).toBe(200);
    const lost = await submit(false, false);
    expect(lost.status).toBe(503);
    expect(await lost.json()).toEqual({ error: "undelivered" });
  });
});

describe("StaticSiteResponder cache policy", () => {
  const cacheControlOf = async (path: string, status: number) => {
    const request = new Request(`https://saniyat.com${path}`);
    const options = { isPreview: false };
    const response = await new StaticSiteResponder().respond(request, environmentAnswering(status), logger, options);
    return response.headers.get("Cache-Control");
  };

  it("keeps hashed assets for a year and never remembers a missing one", async () => {
    expect(await cacheControlOf("/_astro/Editorial.abc.js", 200)).toContain("immutable");
    expect(await cacheControlOf("/_astro/Editorial.abc.js", 404)).toBe("no-store");
    expect(await cacheControlOf("/assets/js/actions.min.js", 404)).toBe("no-store");
  });
});
