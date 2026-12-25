/** An observer that reports each element the first time it scrolls into view, then lets go of it. */
export function createSeenOnceObserver(
  onSeen: (element: HTMLElement) => void,
  options: IntersectionObserverInit,
): IntersectionObserver {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting || !(entry.target instanceof HTMLElement)) continue;
      onSeen(entry.target);
      observer.unobserve(entry.target);
    }
  }, options);
  return observer;
}
