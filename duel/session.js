import { ONLINE_API } from '../platform/endpoint.js?v=4.0.0';
import { blend, SNAPSHOT_MS, SNAPSHOT_TICKS } from '../duel/timeline.js?v=4.0.0';
import { HZ } from '../duel/motion.js?v=4.0.0';
import { Match } from '../duel/match.js?v=4.0.0';
import { playback } from './replay.js?v=4.0.0';
import { Prediction } from './prediction.js?v=4.0.0';

// A short tap can straddle one or two delayed acknowledgements. Do not
// replay an entire movement sample or extend a press during a long stall.
const TAP_MS = 100;

function token() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join(
    '',
  );
}
export function code() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(5)), (i) => alphabet[i % 32]).join('');
}
export class Session {
  constructor(mode, room, fail) {
    this.room = room;
    this.mode = mode;
    this.fail = fail;
    this.key = token();
    this.retry = 0;
    this.id = 0;
    this.predict = new Prediction();
    if (mode === 'practice') {
      this.practice = new Match({ practice: true, seed: parseInt(this.key.slice(0, 8), 16) });
      this.practice.connect(0);
      this.accept(this.practice.snapshot());
    } else this.open();
  }
  open() {
    this.status = this.joined ? 'Reconnecting' : 'Connecting';
    const ws = (this.ws = new WebSocket(ONLINE_API.replace(/^http/, 'ws') + '/duel/' + this.room));
    const live = () => this.ws === ws && !this.closed;
    const watchdog = () => {
      clearTimeout(this.deadline);
      this.deadline = setTimeout(() => {
        if (live()) {
          this.ws = null;
          ws.close();
          this.reconnect();
        }
      }, 3000);
    };
    watchdog();
    ws.onopen = () => {
      if (live())
        ws.send(JSON.stringify({ type: 'join', key: this.key, mode: this.joined ? 'resume' : this.mode }));
    };
    ws.onmessage = (e) => {
      if (!live()) return;
      const msg = JSON.parse(e.data);
      if (msg.type === 'joined') {
        this.id = msg.id;
        this.joined = true;
        this.predict = new Prediction();
        this.previous = this.drawn = this.clip = null;
        this.state = null;
        return;
      }
      this.accept(msg);
      watchdog();
      this.status = '';
      this.retry = 0;
    };
    ws.onclose = (e) => {
      if (!live()) return;
      clearTimeout(this.deadline);
      if (e.code === 4000 || e.code === 4001) this.fail(e.reason);
      else this.reconnect();
    };
  }
  reconnect() {
    if (this.closed) return;
    this.status = 'Reconnecting';
    if (++this.retry > 3) {
      this.fail('Connection lost');
      return;
    }
    this.timer = setTimeout(() => this.open(), 300 * this.retry);
  }
  close() {
    if (this.ws?.readyState === 1) this.send({ type: 'leave' });
    this.closed = true;
    clearTimeout(this.deadline);
    clearTimeout(this.timer);
    this.ws?.close();
  }
  accept(next) {
    if (!this.predict.accept(next.frame, next.players[this.id], next.phase === 'active')) return;
    if (this.predict.stream !== this.state?.players[this.id].stream) {
      this.drawn = null;
      this.clearPresses();
    } else if (!next.players[this.id].hp || next.phase !== 'active') this.clearPresses();
    this.previous = this.state;
    this.state = next;
    this.received = performance.now();
    const me = next.players[this.id];
    if (me.hp || this.clip?.stream !== me.stream || next.phase === 'waiting') this.clip = null;
    const clip = next.replay;
    if (!me.hp && clip && clip.stream === me.stream && this.clip?.frame !== clip.frame) {
      this.clip = { ...clip, start: this.received };
    }
  }
  replayAt(now) {
    // With very few paints available the whole impact hold can fit between
    // two frames. Prefer the room's decisive pose to a partial lead-in.
    if (now - this.lastPaint >= 200) this.slowUntil = now + 2000;
    this.lastPaint = now;
    if (this.status || !this.clip) return null;
    if (now < this.slowUntil) this.clip.impactOnly = true;
    // A delayed snapshot may leave only part of the respawn window.
    // Never start the lead-in over when the server is already near respawn.
    const ended = this.state.phase === 'ended';
    const age = ended ? 0 : ((this.state.frame - this.clip.frame) * 1000) / HZ;
    const view = playback(this.clip, Math.max(now, this.clip.start + age), ended && this.clip.shown);
    if (view?.impact) this.clip.shown = true;
    return view;
  }
  send(msg) {
    if (this.practice) this.practice.receive(0, msg);
    else if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(msg));
  }
  again() {
    if (this.state) this.send({ type: 'again', round: this.state.round });
  }
  clearPresses() {
    this.lastInput = this.tap = null;
    this.jumpUntil = -Infinity;
  }
  advanceGap(ticks) {
    if (this.closed || this.status || this.state?.phase !== 'active' || !this.state.players[this.id].hp)
      return;
    this.predict.coast(ticks);
  }
  queueInput(input, now) {
    const previous = this.lastInput;
    this.lastInput = input;
    if (this.predict.slots === 0) {
      this.predict.coast();
      if (input.jump && !previous?.jump) this.jumpUntil = now + TAP_MS;
      if (input.pulse && !previous?.pulse) {
        this.tap = { until: now + TAP_MS, yaw: input.yaw, pitch: input.pitch, view: this.drawn };
      }
      return;
    }

    // A released tap belongs to its original view. Continuous controls
    // (including movement) use the latest sample when capacity returns.
    if (!input.jump && now <= this.jumpUntil) input = { ...input, jump: true };
    if (input.pulse && this.drawn) input = { ...input, view: this.drawn };
    else if (!input.pulse && this.tap && now <= this.tap.until) {
      const { yaw, pitch, view } = this.tap;
      // Re-express the current stick direction in the tap's camera axes.
      // Turning after the tap must not rotate a step of movement with it.
      const delta = input.yaw - yaw;
      const cos = Math.cos(delta),
        sin = Math.sin(delta);
      const x = input.x * cos - input.z * sin,
        z = input.x * sin + input.z * cos;
      const length = Math.max(1, Math.hypot(x, z));
      input = { ...input, x: x / length, z: z / length, pulse: true, yaw, pitch, view };
    }
    this.jumpUntil = -Infinity;
    this.tap = null;
    this.predict.push(input);
    const submitted = this.predict.pending.at(-1);
    // Stop batching before the next snapshot could fill the remaining slots.
    if (this.predict.seq % 2 === 0 || input.jump || input.pulse || this.predict.slots <= SNAPSHOT_TICKS) {
      this.send(this.predict.flush(this.state.round));
    }
    return submitted;
  }
  tick(input, now = performance.now()) {
    if (this.closed || this.status) return;
    const s = this.state;
    const submitted = s?.phase === 'active' && s.players[this.id].hp ? this.queueInput(input, now) : null;
    if (this.practice) {
      this.practice.tick();
      if (this.practice.frame % SNAPSHOT_TICKS === 0) {
        const state = this.practice.snapshot();
        state.replay = this.practice.replays[0];
        this.accept(state);
      }
    }
    return submitted;
  }
  opponent(now) {
    const id = 1 - this.id;
    const { frame, players } = this.state;
    const a = this.previous?.players[id],
      b = players[id];
    const contiguous =
      this.previous?.frame === frame - SNAPSHOT_TICKS &&
      a.stream === b.stream &&
      a.hp &&
      b.hp &&
      !!a.protected === !!b.protected;
    const fraction = contiguous ? Math.min(1, Math.max(0, (now - this.received) / SNAPSHOT_MS)) : 1;
    this.drawn = { frame: frame - (1 - fraction) * SNAPSHOT_TICKS, stream: b.stream };
    return blend(a, b, fraction);
  }
}
