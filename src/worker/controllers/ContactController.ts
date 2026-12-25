import { environmentText } from "../support/environmentText";
import { EnvVar } from "../../enums/EnvVar";
import type { SecurityConfig } from "../../types/SecurityConfig";
import type { ListContactSubmissionsAction } from "../actions/ListContactSubmissionsAction";
import type { SubmitContactAction } from "../actions/SubmitContactAction";
import type { Logger } from "../logging/Logger";
import { KvContactSubmissionRepository } from "../repositories/ContactSubmissionRepository";
import { AdminAuthenticator } from "../security/AdminAuthenticator";
import { createRateLimiter, type MemoryCounters } from "../security/rateLimiter";
import type { WorkerEnvironment } from "../types/WorkerEnvironment";

export interface ContactControllerDependencies {
  readonly submit: SubmitContactAction;
  readonly list: ListContactSubmissionsAction;
  /** Isolate-local counters, used when neither the rate-limit binding nor KV is available. */
  readonly memoryCounters: MemoryCounters;
}

/** `/api/contact` routing only: `GET` is the owner-only read, everything else is a submission. */
export class ContactController {
  constructor(private readonly dependencies: ContactControllerDependencies) {}

  handle(request: Request, environment: WorkerEnvironment, logger: Logger, config: SecurityConfig): Promise<Response> {
    if (request.method !== "GET") return this.dependencies.submit.execute(request, environment, logger, config);

    const { list, memoryCounters } = this.dependencies;
    const authenticator = new AdminAuthenticator(
      environmentText(environment, EnvVar.AdminToken),
      createRateLimiter(environment, memoryCounters, config.abuseProtection.ipv6PrefixGroups),
      config.rateLimits.adminAuthFailure,
    );
    const repository = new KvContactSubmissionRepository(
      environment.CONTACT_KV,
      config.contactRetentionSeconds,
      logger.forActor("ContactSubmissionRepository"),
    );
    return list.execute(request, logger, config, authenticator, repository);
  }
}
