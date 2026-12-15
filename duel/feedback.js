import { PULSE_TICKS } from '../duel/match.js?v=4.0.0';
import { HZ } from '../duel/motion.js?v=4.0.0';

export function bearing(listener, other) {
  return listener.yaw - Math.atan2(listener.x - other.x, listener.z - other.z);
}

// Consume each confirmed pulse at most once, even if the same event spans
// several snapshots. Ignore events from an earlier life or a paused room.
export class Feedback {
  constructor(sound) {
    this.sound = sound;
    this.reset();
  }
  reset() {
    this.last = [-1, -1];
    this.localPulseAt = this.remotePulseAt = -Infinity;
    this.nextPulse = 0;
    this.pointUntil = 0;
    this.feet = [null, null];
    this.contacts = [];
    this.hurtUntil = this.hitUntil = this.shieldUntil = 0;
    this.frame = -1;
    this.count = null;
    this.phase = null;
    this.source = null;
  }
  // Only animate submitted controls. Hits, contacts and points come from
  // the room and never from the client's estimate of its own cadence.
  submit(cmd, now) {
    if (!cmd?.pulse) return;
    const tick = cmd.seq + (cmd.idle ?? 0);
    if (tick < this.nextPulse) return;
    this.nextPulse = tick + PULSE_TICKS;
    this.localPulseAt = now;
    this.sound.play('pulse');
  }
  update(s, id, listener, now, replay) {
    this.contacts.length = 0;
    if (!s || s.frame === this.frame) return;
    this.frame = s.frame;
    const count = Math.ceil(s.count / HZ);
    if (s.phase === 'countdown' && count > 0 && count !== this.count) this.sound.play('ready');
    if (s.phase === 'active' && this.phase === 'countdown') this.sound.play('go');
    this.count = count;
    this.phase = s.phase;
    if (s.phase !== 'active' && s.phase !== 'ended') return;
    for (const p of s.players) {
      const own = p.id === id,
        q = p.pose;
      const range = Math.hypot(q.x - listener.x, q.z - listener.z);
      const pan = own ? 0 : Math.sin(bearing(listener, q)) * 0.86;
      const volume = own ? 1 : Math.min(0.8, 7 / Math.max(1, range));
      const event = p.event;
      if (
        event &&
        event.frame > this.last[p.id] &&
        s.frame >= event.frame &&
        s.frame - event.frame < PULSE_TICKS
      ) {
        this.last[p.id] = event.frame;
        if (!replay) {
          if (!own) this.remotePulseAt = now;
          if (!own || this.localPulseAt === -Infinity) this.sound.play('pulse', volume, pan);
          if (event.at) {
            this.contacts.push({ at: event.at, from: q, kind: event.kind });
            this.sound.play(event.kind, volume, pan);
          }
        }
        const tagged = event.kind === 'point' || event.kind === 'tag';
        if (own && (tagged || event.kind === 'shield')) {
          this.sound.play(event.kind);
          if (event.kind === 'point') this.pointUntil = now + 620;
          if (tagged) this.hitUntil = now + 150;
          else this.shieldUntil = now + 175;
        } else if (!own && tagged) {
          this.hurtUntil = now + 440;
          this.source = q;
          this.sound.play('hurt');
        }
      }
      if (!p.hp || replay || s.phase !== 'active') {
        this.feet[p.id] = null;
        continue;
      }
      const prev = this.feet[p.id];
      let stride = 0;
      if (prev && prev.stream === p.stream && s.frame - prev.frame <= HZ / 4) {
        const delta = Math.hypot(q.x - prev.pose.x, q.z - prev.pose.z);
        if (q.grounded && !prev.pose.grounded) {
          this.sound.play('land', volume, pan);
        } else if (q.grounded && delta > 0.001 && delta <= 2.2) {
          stride = prev.stride + delta;
          const length = (delta * HZ) / (s.frame - prev.frame) > 5 ? 1.8 : 1.32;
          if (stride >= length) {
            this.sound.play('step', volume, pan);
            stride %= length;
          }
        }
      }
      this.feet[p.id] = { pose: q, stream: p.stream, frame: s.frame, stride };
    }
  }
}
