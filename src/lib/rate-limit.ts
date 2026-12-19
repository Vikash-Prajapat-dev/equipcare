/**
 * Fixed-window counter held in memory. Enough for one app server; counts reset
 * when the app restarts.
 */
export function createRateLimiter(limit: number, windowMs: number) {
  const windows = new Map<string, { count: number; resetAt: number }>();

  function current(key: string, now: number) {
    const entry = windows.get(key);
    return entry && entry.resetAt > now ? entry : undefined;
  }

  return {
    isBlocked(key: string, now = Date.now()): boolean {
      return (current(key, now)?.count ?? 0) >= limit;
    },
    hit(key: string, now = Date.now()): void {
      const entry = current(key, now);
      if (entry) {
        entry.count++;
        return;
      }
      // Drop finished windows before the map can grow without limit.
      if (windows.size >= 10_000) {
        for (const [k, v] of windows) if (v.resetAt <= now) windows.delete(k);
      }
      windows.set(key, { count: 1, resetAt: now + windowMs });
    },
    clear(key: string): void {
      windows.delete(key);
    },
  };
}
