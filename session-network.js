// One owner for heartbeat scheduling and half-open connection detection.
// Background throttling and a suspended event loop are not evidence of loss.
export function createSessionNetworkOwner({
  heartbeat,
  onTimeout,
  intervalMs = () => 4000,
  now = () => performance.now(),
  schedule = setTimeout,
  cancel = clearTimeout,
  visibilityTarget = globalThis.document,
  pageTarget = globalThis.window,
} = {}) {
  let socket = null,
    timer = null,
    disposed = false,
    generation = 0;
  let lastSentAt = -Infinity,
    since = 0,
    misses = 0;
  const pending = new Set();
  const cadence = () => Math.max(2000, Math.min(10000, Number(intervalMs()) || 4000));
  function clear() {
    generation++;
    if (timer !== null) cancel(timer);
    timer = null;
  }
  function reset(t) {
    pending.clear();
    since = t;
    misses = 0;
  }
  function stop(expectedSocket) {
    if (expectedSocket && expectedSocket !== socket) return;
    clear();
    socket = null;
    lastSentAt = -Infinity;
    reset(0);
  }
  function acknowledge(owner, token) {
    if (owner !== socket || !pending.has(token)) return false;
    reset(now());
    return true;
  }
  function pulse() {
    clear();
    const owner = socket;
    if (disposed || !owner || owner.readyState !== 1) {
      stop();
      return;
    }
    const t = now(),
      elapsed = t - lastSentAt,
      interval = cadence();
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
      } catch {
        /* Count send failures toward the same deadline. */
      }
    }
    const id = generation;
    if (owner === socket && !disposed)
      timer = schedule(() => {
        if (id === generation) pulse();
      }, interval);
  }
  function start(nextSocket) {
    if (disposed || nextSocket?.readyState !== 1 || nextSocket === socket) return;
    stop();
    socket = nextSocket;
    pulse();
  }
  function resumed() {
    if (socket) {
      reset(now());
      pulse();
    }
  }
  function visible() {
    if (!visibilityTarget?.hidden) resumed();
  }
  visibilityTarget?.addEventListener?.('visibilitychange', visible);
  pageTarget?.addEventListener?.('pageshow', resumed);
  // A timely, matched movement receipt also proves both directions work.
  // Keep outstanding ping tokens for clock estimation and diagnostics.
  function confirmed(owner) {
    if (!owner || owner !== socket) return;
    misses = 0;
    since = now();
  }
  return {
    start,
    stop,
    acknowledge,
    confirmed,
    resume: resumed,
    dispose() {
      stop();
      disposed = true;
      visibilityTarget?.removeEventListener?.('visibilitychange', visible);
      pageTarget?.removeEventListener?.('pageshow', resumed);
    },
  };
}

// Sample outgoing movement rather than opening another periodic timer.
// Only a reply for this connection's own probe can release a hold.
export function createMovementWatch() {
  let enabled = false,
    serial = 0,
    last = -Infinity,
    held = false,
    barrier = 0;
  let travel = 1;
  const delays = [],
    heartbeats = [];
  function observeHeartbeat(ms) {
    if (held || !Number.isFinite(ms) || ms < 0) return;
    heartbeats.push(ms);
    if (heartbeats.length > 8) heartbeats.shift();
  }
  const pending = new Map();
  function reset(supported = enabled) {
    if (!supported) heartbeats.length = 0;
    travel = 1;
    enabled = supported;
    pending.clear();
    delays.length = 0;
    last = -Infinity;
    held = false;
  }
  function probe(at, moving) {
    if (!enabled || (!moving && !pending.size && !held) || at - last < (held || !pending.size ? 200 : 120))
      return;
    last = at;
    pending.set(++serial, at);
    if (pending.size > 32) pending.delete(pending.keys().next().value);
    return serial;
  }
  function confirm(token, at) {
    const sent = pending.get(token);
    if (sent === undefined) return false;
    for (const id of pending.keys()) if (id <= token) pending.delete(id);
    // After a hold, require proof that a request sent during the hold
    // made a full round trip. Do not unlock on a buffered pre-hold reply.
    if (at < sent || (held && token <= barrier)) return false;
    // Use recent movement round trips. Loading screens and old lobby pings
    // must not stretch the prediction window in the next match.
    delays.push(at - sent);
    if (delays.length > 8) delays.shift();
    travel = 1;
    held = false;
    return true;
  }
  function check(at, frameMs = 0) {
    if (held) return 0;
    travel = 1;
    if (pending.size < 2) return 0;
    const age = at - pending.values().next().value;
    // Before movement has its own samples, use the fastest of recent
    // heartbeats. An isolated loading hitch must not inflate the deadline.
    const baseline =
      delays.length >= 3
        ? Math.min(...delays)
        : heartbeats.length >= 2
          ? Math.min(...heartbeats)
          : delays.length
            ? Math.min(...delays)
            : 300;
    // Reduce speculative travel before displaying a connection screen.
    // An ordinary delayed frame keeps touch and look controls, and a receipt
    // immediately returns movement to full speed without a catch-up burst.
    const coast = Math.max(160, baseline + 85);
    travel = Math.max(0, Math.min(1, (coast + 140 - age) / 140));
    // A short RTT spike or a single stalled browser frame should not
    // replace the gameplay screen. Retain the travel brake while waiting.
    const recent=delays.length>=3?delays:heartbeats;
    const typical=recent.length?[...recent].sort((a,b)=>a-b)[Math.floor((recent.length-1)*.75)]:baseline;
    const grace=Math.min(4000,Math.max(1200,typical+650,frameMs+450));
    if (age < grace || pending.size < 3) return 0;
    held = true;
    barrier = serial;
    last = -Infinity;
    return Math.round(age);
  }
  return {
    reset,
    probe,
    confirm,
    check,
    observeHeartbeat,
    get lastAckMs(){return delays.at(-1);},
    get travel() {
      return travel;
    },
    get held() {
      return held;
    },
  };
}
