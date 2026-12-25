import type { SecurityEventName } from "../../enums/SecurityEventName";
import type { AbusePolicy } from "../../types/SecurityConfig";
import { BoundedMap } from "../support/BoundedMap";
import { clientNetworkOf } from "../support/clientNetwork";

interface ClientRecord {
  readonly strikes: number;
  readonly strikesExpireAt: number;
  readonly bannedUntil: number;
  /** Bans so far; each one doubles the next. */
  readonly banCount: number;
}

interface AdmittedRequest {
  readonly client: string;
  readonly policy: AbusePolicy;
}

const UNKNOWN_CLIENT: ClientRecord = { strikes: 0, strikesExpireAt: 0, bannedUntil: 0, banCount: 0 };
const MAX_DOUBLINGS = 16;

/**
 * Temporary bans for clients that keep misbehaving. Security events add strikes (weights in security.json); at the limit
 * the client is refused before any other work, longer each time. Kept in isolate memory, so it costs no KV quota.
 */
export class AbuseShield {
  private records: BoundedMap<ClientRecord> | undefined;
  private readonly admitted = new WeakMap<Request, AdmittedRequest>();

  constructor(private readonly clock: () => number = () => Date.now()) {}

  /** Seconds the client is still banned for; 0 lets the request in and remembers whom to blame for its strikes. */
  secondsBanned(request: Request, clientIp: string, policy: AbusePolicy): number {
    if (!policy.enabled || clientIp === "") return 0;
    const client = clientNetworkOf(clientIp, policy.ipv6PrefixGroups);
    this.admitted.set(request, { client, policy });
    const remainingMs = this.recordOf(client).bannedUntil - this.clock();
    return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
  }

  /** Adds the event's strikes to the request's client. Returns the ban length in seconds when this one caused a ban. */
  strike(request: Request, event: SecurityEventName): number | undefined {
    const admitted = this.admitted.get(request);
    const weight = admitted?.policy.strikes[event] ?? 0;
    if (!admitted || weight === 0) return undefined;

    const { client, policy } = admitted;
    const now = this.clock();
    const record = this.recordOf(client);
    const isSameWindow = record.strikesExpireAt > now;
    const strikes = (isSameWindow ? record.strikes : 0) + weight;
    if (strikes < policy.strikeLimit) {
      const strikesExpireAt = isSameWindow ? record.strikesExpireAt : now + policy.strikeWindowSeconds * 1000;
      this.remember(client, { ...record, strikes, strikesExpireAt }, policy);
      return undefined;
    }

    const doublings = Math.min(record.banCount, MAX_DOUBLINGS);
    const banSeconds = Math.min(policy.banSeconds * 2 ** doublings, policy.maxBanSeconds);
    const banned = { ...UNKNOWN_CLIENT, bannedUntil: now + banSeconds * 1000, banCount: record.banCount + 1 };
    this.remember(client, banned, policy);
    return banSeconds;
  }

  private recordOf(client: string): ClientRecord {
    return this.records?.get(client) ?? UNKNOWN_CLIENT;
  }

  private remember(client: string, record: ClientRecord, policy: AbusePolicy): void {
    this.records ??= new BoundedMap(policy.maxTrackedClients);
    this.records.set(client, record);
  }
}
