import { SimReconciler } from '../vendor/colyseus-prediction.js?v=4.0.0';
import { SNAPSHOT_MS, SNAPSHOT_TICKS } from '../duel/timeline.js?v=4.0.0';
import { coast, move, MAX_FRAME_STEPS, MAX_PENDING, INPUT_GRACE, STEP } from '../duel/motion.js?v=4.0.0';
import { floorAt } from '../duel/arena.js?v=4.0.0';

// A room can correct a pose without consuming a command. Colyseus normally
// reconciles when the acknowledgement advances. Use the same SDK operation
// for a revised checkpoint at the current acknowledgement.
class DuelSimulation extends SimReconciler {
  revise(ack) {
    this.reconcile(ack);
  }
}

// Use the WebSocket outbox itself as the SDK input handle. A command is
// predicted at sampling time, even when two commands share one wire packet.
export class Prediction {
  pending = [];
  frame = -1;
  seq = 0;
  sent = 0;
  ack = 0;
  idle = 0;
  stream = -1;
  sampledSeq = -1;
  limit = INPUT_GRACE;
  get slots() {
    return this.limit - this.pending.length;
  }
  get epoch() {
    return this.stream;
  }
  get sentCount() {
    return this.seq;
  }
  get lastProcessed() {
    return this.ack;
  }
  get pendingCount() {
    return this.pending.length;
  }
  at(seq) {
    return this.pending[seq - this.ack - 1];
  }
  // Breach stamps the displayed opponent frame in the command itself.
  reckonTimeAt() {
    return 0;
  }
  onSend(listener) {
    this.notify = listener;
    return () => {
      this.notify = undefined;
    };
  }
  createSimulation() {
    return new DuelSimulation({
      input: this,
      stepSeconds: STEP,
      smoothMs: SNAPSHOT_MS,
      snap: 1.5,
      world: { ...this.checkpoint },
      adopt: (world) => Object.assign(world, this.checkpoint),
      step: (_, world, cmd) => {
        const idle = cmd.idle ?? 0;
        world.pose = move(coast(world.pose, idle - world.idle), cmd);
        world.idle = idle;
      },
      pose: ({ pose: { x, y, z } }) => ({ x, y, z }),
      // Keep the latest movement sample. Only reconciliation offsets decay.
      interpolate: (_, current) => current,
    });
  }
  accept(frame, p, active, now = performance.now()) {
    if (frame <= this.frame || p.stream < this.stream) return false;
    if (this.stream === p.stream && (p.ack < this.ack || p.ack > this.seq)) return false;
    const changed = this.stream !== p.stream;
    const reset = changed || !p.hp || !active;
    // Advance any previous visual offset before applying a new correction.
    if (this.sim && !reset) this.sim.tick(now);
    const advanced = p.ack > this.ack;
    const sampling = this.ack === 0 || advanced;
    if (reset) {
      this.pending.length = 0;
      this.limit = INPUT_GRACE;
      this.sampledSeq = p.ack;
      this.idle = p.idle ?? 0;
      this.stream = p.stream;
      this.seq = this.sent = p.ack;
    } else if (advanced) this.pending.splice(0, p.ack - this.ack);
    this.ack = p.ack;
    this.frame = frame;
    // Reserve two snapshot intervals plus one slow frame. Count a burst
    // of replies as one sample, even if it drains the full queue.
    if (sampling && this.seq !== this.sampledSeq) {
      this.sampledSeq = this.seq;
      const target = this.pending.length + 2 * SNAPSHOT_TICKS + MAX_FRAME_STEPS;
      this.limit = Math.min(MAX_PENDING, Math.max(INPUT_GRACE, target, this.limit - 1));
    }

    const previous = this.checkpoint;
    const base = p.fall?.origin ?? p.pose;
    const idle = p.idle ?? 0;
    this.checkpoint = { pose: base, idle };
    this.idle = Math.max(this.idle, idle + (this.pending.length ? 0 : (p.fall?.ticks ?? 0)));
    if (!this.sim) this.sim = this.createSimulation();
    else if (reset && !changed) this.sim.reset();
    this.sim.tick(now);
    if (
      !reset &&
      !advanced &&
      (previous.idle !== idle || Object.keys(base).some((k) => base[k] !== previous.pose[k]))
    ) {
      this.sim.revise(this.ack);
    }
    // Gravity after the newest command has no sequence number. The next
    // command will include that time, so never add it to the SDK state twice.
    this.pose = coast(this.sim.world.pose, this.idle - this.sim.world.idle);
    return true;
  }
  coast(ticks = 1) {
    while (ticks-- > 0 && !this.pose.grounded) {
      this.pose = coast(this.pose);
      this.idle++;
    }
  }
  push(input, now = performance.now()) {
    if (!this.pose || !this.slots) return false;
    this.sim.tick(now);
    const cmd = { ...input, seq: ++this.seq };
    if (this.idle) cmd.idle = this.idle;
    this.pending.push(cmd);
    this.notify(cmd.seq);
    this.pose = this.sim.world.pose;
    return true;
  }
  flush(round) {
    if (this.sent === this.seq) return null;
    const commands = this.pending.slice(Math.max(0, this.sent - this.ack));
    this.sent = this.seq;
    return { type: 'input', stream: this.stream, round, commands };
  }
  camera(now = performance.now()) {
    if (!this.sim) return this.pose;
    this.sim.tick(now);
    const { x, y, z } = this.sim.pose();
    const height = this.idle === this.sim.world.idle ? y : this.pose.y;
    if (x === this.pose.x && height === this.pose.y && z === this.pose.z) return this.pose;
    // Smoothing is visual only. Never put the viewpoint inside cover.
    if (floorAt(x, z) > height + 0.0001) return this.pose;
    return { ...this.pose, x, y: height, z };
  }
}
