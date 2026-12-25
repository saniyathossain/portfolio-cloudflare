/** Words per minute Medium uses for its own "min read" label. */
const WORDS_PER_MINUTE = 265;

/** Minutes to read an article body given as HTML; null when it has no text. */
export function estimateReadMinutes(html: string): number | null {
  const words = html
    .replace(/<[^>]+>/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return words === 0 ? null : Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}
