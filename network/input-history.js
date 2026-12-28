import { SimReconciler } from '../vendor/colyseus-prediction.js?v=4.14.121';
import { STEP, MAX_PENDING, MAX_BATCH, stepCharacter } from '../character-motion.js?v=4.14.121';

// Ordered WebSocket input handle for the Colyseus SDK. A network packet can cover
// several fixed steps. Reconciliation consumes a prefix without resending any step.
export class InputHistory {
  epoch = 0;
  lastProcessed = 0;
  sentCount = 0;
  flushed = 0;
  entries = [];
  packets = new Map();
  get pendingCount() {
    return this.entries.length;
  }
  get unsent() {
    return this.sentCount - this.flushed;
  }
  at(id) {
    return this.entries[id - this.lastProcessed - 1];
  }
  reckonTimeAt() {
    return 0;
  }
  onSend(fn) {
    this.notify = fn;
    return () => {
      this.notify = null;
    };
  }
  clear() {
    this.sim?.dispose();
    this.sim = null;
    this.entries.length = 0;
    this.packets.clear();
    this.sentCount = this.flushed = this.lastProcessed = 0;
    this.epoch++;
  }
  begin(pose) {
    this.checkpoint = pose;
    const history = this;
    class CharacterPrediction extends SimReconciler {
      refreshCheckpoint() {
        this.reconcile(history.lastProcessed);
      }
      truthMatchesAt() {
        return history.matched;
      }
    }
    this.sim = new CharacterPrediction({
      input: this,
      stepSeconds: STEP,
      smoothMs: 0,
      world: { pose },
      adopt: (world) => {
        world.pose = this.checkpoint;
      },
      step: (_, world, cmd) => {
        const p = world.pose;
        if (cmd.event) {
          world.pose = { ...p, ...cmd.event };
        } else {
          world.pose = stepCharacter(p, cmd.drive, cmd.rules, cmd.space);
        }
        cmd.pose = world.pose;
      },
      pose: ({ pose }) => ({ x: pose.x, y: pose.y, z: pose.z }),
    });
  }
  predict(pose, drive, rules, space) {
    if (!this.sim) this.begin(pose);
    if (this.pendingCount >= MAX_PENDING || this.unsent >= MAX_BATCH) return pose;
    // External impulses and immediate jump presses can occur between ticks.
    this.event(pose);
    this.push({ drive, rules, space });
    return this.sim.world.pose;
  }
  push(entry) {
    this.entries.push(entry);
    this.notify(++this.sentCount);
  }
  event(pose) {
    const previous = this.sim?.world.pose;
    if (!previous) return;
    let event;
    for (const k of ['vx', 'vz', 'vy', 'grounded', 'kx', 'kz']) {
      if (pose[k] !== previous[k]) (event ??= {})[k] = pose[k];
    }
    if (event) this.push({ event });
  }
  batch() {
    return this.entries
      .slice(this.flushed - this.lastProcessed)
      .filter((c) => c.drive)
      .map((c) => c.drive);
  }
  sent(seq) {
    if (!this.sim || !this.unsent) return;
    this.flushed = this.sentCount;
    this.packets.set(seq, { id: this.flushed, entry: this.at(this.flushed) });
  }
  impulse({ kx, kz, vy, grounded }) {
    if (!this.sim) return null;
    // The ordered hit changes the last server pose, not the latest predicted one.
    // Keep packet IDs intact so the next ack can consume exactly its own steps.
    this.checkpoint = { ...this.checkpoint, kx, kz, vy, grounded };
    this.matched = false;
    this.sim.refreshCheckpoint();
    return this.sim.world.pose;
  }
  accept(seq, truth) {
    const batch = this.packets.get(seq);
    if (!batch || batch.id <= this.lastProcessed) return null;
    for (const id of this.packets.keys()) if (id <= seq) this.packets.delete(id);
    this.entries.splice(0, batch.id - this.lastProcessed);
    this.lastProcessed = batch.id;
    this.checkpoint = truth;
    // Identical checkpoints only advance the watermark. Avoid collision work
    // at network frequency when the two worlds already agree.
    const changed = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'grounded', 'kx', 'kz'].some(
      (k) => truth[k] !== batch.entry.pose[k],
    );
    this.matched = !changed;
    this.sim.tick(performance.now());
    return changed ? this.sim.world.pose : null;
  }
}
