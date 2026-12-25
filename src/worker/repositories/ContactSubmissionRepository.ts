import type { StoredContactSubmission } from "../../types/StoredContactSubmission";
import type { Logger } from "../logging/Logger";
import type { KvNamespace } from "../types/WorkerEnvironment";

const KEY_PREFIX = "contact:";

/** Where contact submissions are kept. Swapping the backing store (KV → D1) means one new class, not a controller edit. */
export interface ContactSubmissionRepository {
  readonly isConfigured: boolean;
  /** Persists one submission; resolves false (never throws) when it could not. */
  save(record: StoredContactSubmission): Promise<boolean>;
  /** Newest first, at most `limit` entries; corrupt entries are skipped. */
  recent(limit: number): Promise<StoredContactSubmission[]>;
}

/** KV holds plain text: an entry that is not a submission is skipped, so it cannot hide the others. */
function parseStored(value: string): StoredContactSubmission | undefined {
  try {
    const entry: unknown = JSON.parse(value);
    return isStoredSubmission(entry) ? entry : undefined;
  } catch {
    return undefined;
  }
}

function isStoredSubmission(entry: unknown): entry is StoredContactSubmission {
  return typeof entry === "object" && entry !== null && "ts" in entry && typeof entry.ts === "string";
}

/** Workers KV implementation (`CONTACT_KV`). Without the binding every operation is a harmless no-op. */
export class KvContactSubmissionRepository implements ContactSubmissionRepository {
  constructor(
    private readonly store: KvNamespace | undefined,
    private readonly retentionSeconds: number,
    private readonly logger: Logger,
  ) {}

  get isConfigured(): boolean {
    return this.store !== undefined;
  }

  async save(record: StoredContactSubmission): Promise<boolean> {
    if (!this.store) return false;
    try {
      await this.store.put(`${KEY_PREFIX}${record.ts}:${crypto.randomUUID()}`, JSON.stringify(record), {
        expirationTtl: this.retentionSeconds,
      });
      return true;
    } catch (error) {
      this.logger.exception(
        {
          event: "contact_store_failed",
          location: "ContactSubmissionRepository.save",
          reason: "KV put failed",
        },
        error,
      );
      return false;
    }
  }

  /** KV lists keys oldest first (they start with the timestamp), so walk every page and keep the tail. */
  private async newestKeys(store: KvNamespace, limit: number): Promise<string[]> {
    let newest: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await store.list({ prefix: KEY_PREFIX, ...(cursor ? { cursor } : {}) });
      newest = [...newest, ...page.keys.map((key) => key.name)].slice(-limit);
      cursor = page.list_complete === false ? page.cursor : undefined;
    } while (cursor);
    return newest;
  }

  async recent(limit: number): Promise<StoredContactSubmission[]> {
    if (!this.store) return [];
    const keys = await this.newestKeys(this.store, limit);
    const items: StoredContactSubmission[] = [];
    for (const key of keys) {
      const value = await this.store.get(key);
      if (value === null) continue;
      const submission = parseStored(value);
      if (submission) items.push(submission);
    }
    return items.sort((first, second) => second.ts.localeCompare(first.ts));
  }
}
