/** Where a rate rule keeps its counters. */
export enum CounterStore {
  /** This isolate only. Free, so it suits rules that every request touches. */
  Memory = "memory",
  /** KV as well, shared by all isolates. Each counted hit costs a KV write, so only for rare, important actions. */
  Shared = "shared",
}
