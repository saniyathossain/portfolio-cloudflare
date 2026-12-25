/** The slice of a Workers KV namespace this Worker uses. */
export interface KvNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  list(options: { prefix: string; limit?: number; cursor?: string }): Promise<{
    keys: readonly { name: string }[];
    list_complete?: boolean;
    cursor?: string;
  }>;
}

export interface AssetBinding {
  fetch(request: Request): Promise<Response>;
}

export interface EmailBinding {
  send(message: unknown): Promise<void>;
}

/** Everything wrangler.toml / the dashboard hands the Worker. */
export interface WorkerEnvironment {
  readonly ASSETS: AssetBinding;
  readonly CONTACT_KV?: KvNamespace | undefined;
  readonly CONTACT_EMAIL?: EmailBinding | undefined;
  readonly CONTACT_FROM?: string | undefined;
  readonly CONTACT_TO?: string | undefined;
  readonly ADMIN_TOKEN?: string | undefined;
  readonly TURNSTILE_SECRET?: string | undefined;
  readonly MAINTENANCE_MODE?: string | undefined;
  readonly MAINTENANCE_TITLE?: string | undefined;
  readonly MAINTENANCE_MESSAGE?: string | undefined;
  readonly SKILLS_SCROLL_DESIGN?: string | undefined;
  /** Numeric tunables (MAX_*, RATE_LIMIT_*, …) are read through the index signature by EnvironmentConfigResolver. */
  readonly RATE_LIMITER?: unknown;
  readonly [binding: string]: unknown;
}

export interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}
