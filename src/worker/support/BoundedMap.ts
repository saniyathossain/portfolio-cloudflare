/** A map that forgets its least recently written entry once full, so rotating clients cannot grow it without limit. */
export class BoundedMap<TValue> {
  private readonly entries = new Map<string, TValue>();

  constructor(private readonly maxEntries: number) {}

  get size(): number {
    return this.entries.size;
  }

  get(key: string): TValue | undefined {
    return this.entries.get(key);
  }

  set(key: string, value: TValue): void {
    this.entries.delete(key);
    this.entries.set(key, value);
    if (this.entries.size <= this.maxEntries) return;
    const oldest = this.entries.keys().next();
    if (!oldest.done) this.entries.delete(oldest.value);
  }
}
