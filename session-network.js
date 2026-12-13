// One owner for heartbeat scheduling and half-open connection detection.
// Background throttling and a suspended event loop are not evidence of loss.
export function createSessionNetworkOwner({ heartbeat, onTimeout, intervalMs = () => 4000,
  now = () => performance.now(), schedule = setTimeout, cancel = clearTimeout,
  visibilityTarget = globalThis.document, pageTarget = globalThis.window } = {}) {
  let socket = null, timer = null, disposed = false, generation = 0;
  let lastSentAt = -Infinity, since = 0, misses = 0;
  const pending = new Set();
  const cadence = () => Math.max(2000, Math.min(10000, Number(intervalMs()) || 4000));
  function clear() { generation++; if (timer !== null) cancel(timer); timer = null; }
  function reset(t) { pending.clear(); since = t; misses = 0; }
  function stop(expectedSocket) {
    if (expectedSocket && expectedSocket !== socket) return;
    clear(); socket = null; lastSentAt = -Infinity; reset(0);
  }
  function acknowledge(owner, token) {
    if (owner !== socket || !pending.has(token)) return false;
    reset(now());
    return true;
  }
  function pulse() {
    clear();
    const owner = socket;
    if (disposed || !owner || owner.readyState !== 1) { stop(); return; }
    const t = now(), elapsed = t - lastSentAt, interval = cadence();
    if (visibilityTarget?.hidden || elapsed > Math.max(5000, interval * 2) || elapsed < 0) reset(t);
    if (misses >= 3 && t - since >= Math.max(8000, interval * 3) && onTimeout) {
      stop(owner);
      onTimeout(owner);
      return;
    }
    if (elapsed >= 1000 || elapsed < 0) {
      lastSentAt = t;
      misses++;
      try {
        const token = heartbeat(owner);
        if (token != null) pending.add(token);
        if (pending.size > 8) pending.delete(pending.values().next().value);
      } catch { /* Count send failures toward the same deadline. */ }
    }
    const id = generation;
    if (owner === socket && !disposed) timer = schedule(() => {
      if (id === generation) pulse();
    }, interval);
  }
  function start(nextSocket) {
    if (disposed || nextSocket?.readyState !== 1 || nextSocket === socket) return;
    stop(); socket = nextSocket; pulse();
  }
  function resumed() { if (socket) { reset(now()); pulse(); } }
  function visible() { if (!visibilityTarget?.hidden) resumed(); }
  visibilityTarget?.addEventListener?.('visibilitychange', visible);
  pageTarget?.addEventListener?.('pageshow', resumed);
  return { start, stop, acknowledge, resume: resumed,
    dispose() { stop(); disposed = true; visibilityTarget?.removeEventListener?.('visibilitychange', visible); pageTarget?.removeEventListener?.('pageshow', resumed); },
  };
}
