import { Session, code } from './session.js?v=4.0.0';
import { GOAL } from '../duel/match.js?v=4.0.0';
import { fixedClock, HZ } from '../duel/motion.js?v=4.0.0';
import { createView } from './view.js?v=4.0.0';
import { Sound } from './sound.js?v=4.0.0';
import { Feedback, bearing } from './feedback.js?v=4.0.0';
import { controls } from './controls.js?v=4.0.0';

export function play(mode) {
  const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map((el) => [el.id, el]));
  let session, stream, previousPhase, draw, step, timer;
  const input = controls(ui, () => session?.clearPresses());
  const sound = new Sound(ui.audio);
  const feedback = new Feedback(sound);
  const text = (el, value) => {
    if (el.textContent !== value) el.textContent = value;
  };
  function leave(reason = '') {
    clearInterval(timer);
    step = null;
    session?.close();
    sound.stop();
    feedback.reset();
    session = null;
    input.release();
    document.exitPointerLock?.();
    if (!reason) return location.replace('./#menu');
    ui.match.hidden = ui.panel.hidden = false;
    ui.exit.hidden = ui.detail.hidden = false;
    ui.hud.hidden = ui.invite.hidden = ui.results.hidden = true;
    ui.panel.classList.remove('finished');
    text(ui.subtitle, 'BREACH  /  DUEL');
    text(ui.title, 'UNAVAILABLE');
    text(ui.detail, reason);
    ui.homeBtn.hidden = false;
    ui.homeBtn.textContent = 'MAIN MENU';
    ui.summary.append(ui.homeBtn);
  }
  function start(mode, room = '') {
    if (session || !draw) return;
    stream = -1;
    previousPhase = null;
    sound.start();
    ui.match.hidden = false;
    ui.hud.hidden = true;
    ui.panel.hidden = true;
    ui.results.hidden = true;
    ui.panel.classList.remove('finished');
    try {
      session = new Session(mode, room, leave);
      step = fixedClock(sample, session.practice ? undefined : (ticks) => session.advanceGap(ticks));
      if (session.practice) {
        // Seed from the last paint so the first practice frame advances the countdown.
        step(last);
      } else {
        // WebGL can present fewer frames than the room simulates. Feed the
        // same clock between paints, even when no snapshot arrives.
        pump();
        timer = setInterval(pump, 1000 / 30);
      }
    } catch {
      leave('Could not connect. Try again.');
    }
  }
  ui.homeBtn.onclick = ui.exit.onclick = () => leave();
  ui.again.onclick = () => session?.again();
  ui.invite.onclick = async () => {
    const url = new URL('./', location.href);
    url.searchParams.set('duel', session.room);
    try {
      await navigator.clipboard.writeText(url.href);
      text(ui.invite, 'LINK COPIED');
    } catch {
      text(ui.detail, 'Enter this code in Join by code');
    }
  };
  function resumeAudio() {
    if (session && sound.ctx?.state === 'suspended') sound.start();
  }
  window.addEventListener('pointerdown', resumeAudio);
  window.addEventListener('keydown', resumeAudio);
  window.addEventListener('pagehide', () => session?.close());
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) location.replace('./#menu');
  });

  const clock = (seconds) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  function showResults(state, id) {
    const row = state.results.stats[id];
    text(ui.ourScore, state.players[id].score);
    text(ui.theirScore, state.players[1 - id].score);
    text(ui.opponentName, session.practice ? 'BOT' : 'RIVAL');
    text(ui.tags, row.hits + ' / ' + row.pulses);
    text(ui.accuracy, row.pulses ? Math.round((100 * row.hits) / row.pulses) + '%' : '—');
    text(ui.elapsed, clock(Math.ceil(state.results.elapsed / HZ)));
    const verdict = state.winner === null ? 'draw' : state.winner === id ? 'victory' : 'defeat';
    ui.panel.dataset.verdict = verdict;
    text(ui.title, verdict.toUpperCase());
    sound.play(verdict);
  }
  function update(now, replay) {
    const s = session.state,
      id = session.id;
    const phase = session.status ? 'connecting' : s?.phase;
    const panel = !replay && ['connecting', 'waiting', 'ended'].includes(phase);
    if (session.status || phase === 'waiting') feedback.reset();
    else feedback.update(s, id, session.predict.pose, now, replay);
    if (replay && ui.replay.hidden) input.release();
    ui.replay.hidden = !replay;
    ui.hud.classList.toggle('replaying', !!replay);
    if (replay) {
      const me = s.players[id];
      text(ui.perspective, session.practice ? 'BOT VIEW' : 'OPPONENT VIEW');
      text(ui.next, phase === 'ended' ? 'FINAL POINT' : 'RESPAWN  ' + Math.ceil(me.revive / HZ));
      ui.progress.style.transform = 'scaleX(' + replay.progress + ')';
      ui.replay.classList.toggle('impact', replay.impact);
    }
    const opening = ui.panel.hidden || phase !== previousPhase;
    ui.panel.hidden = !panel;
    ui.exit.hidden = panel && phase === 'ended';
    ui.hud.hidden = panel;
    if (panel) {
      if (document.pointerLockElement) document.exitPointerLock();
      if (opening) input.release();
      const ended = phase === 'ended',
        waiting = phase === 'waiting';
      ui.panel.classList.toggle('finished', ended);
      ui.invite.hidden = !waiting || session.id !== 0;
      ui.results.hidden = !ended;
      ui.detail.hidden = ended;
      text(ui.subtitle, ended ? 'RELAY   /   DUEL COMPLETE' : waiting ? 'ROOM CODE' : 'BREACH  /  DUEL');
      if (!ended) {
        text(ui.title, waiting ? session.room : session.status);
        text(ui.detail, waiting ? 'Share this code or send an invite link' : 'Establishing session…');
      } else if (opening) showResults(s, id);
      if (ended) {
        ui.again.disabled = s.ready[id];
        text(ui.again, s.ready[id] ? 'WAITING' : 'REMATCH');
      }
    } else {
      const p = s.players[id],
        q = s.players[1 - id];
      const secs = Math.ceil(s.remaining / HZ);
      text(ui.time, clock(secs));
      text(ui.rivalName, session.practice ? 'BOT' : 'RIVAL');
      ui.time.classList.toggle('closing', secs <= 10);
      const decisive = Math.max(p.score, q.score) === GOAL - 1;
      text(
        ui.moment,
        phase === 'active' && !replay && p.hp && q.hp && decisive
          ? p.score === q.score
            ? 'DECIDING POINT'
            : 'MATCH POINT'
          : '',
      );
      text(ui.mine, String(p.score));
      text(ui.theirs, String(q.score));
      ui.aim.classList.toggle('tag', replay ? replay.impact : feedback.hitUntil > now);
      ui.aim.classList.toggle('shield', !replay && feedback.shieldUntil > now);
      ui.aim.classList.toggle('point', !replay && feedback.pointUntil > now);
      ui.hud.classList.toggle('counting', phase === 'countdown');
      ui.hud.classList.toggle('scored', !replay && p.hp > 0 && !q.hp);
      ui.aim.hidden = !p.hp && !replay;
      const hurt = replay ? 0 : Math.max(0, (feedback.hurtUntil - now) / 440);
      ui.impact.style.opacity = hurt;
      if (hurt) {
        const listener = { x: session.predict.pose.x, z: session.predict.pose.z, yaw: input.yaw };
        ui.direction.style.transform =
          'translate(-50%,-50%) rotate(' + bearing(listener, feedback.source) + 'rad)';
      }
      for (let i = 0; i < 3; i++) {
        ui.hp.children[i].classList.toggle('on', i < p.hp);
        ui.otherHp.children[i].classList.toggle('on', i < q.hp);
      }
      text(
        ui.cue,
        phase === 'countdown'
          ? String(Math.max(1, Math.ceil(s.count / HZ)))
          : !p.hp
            ? 'RESPAWN  ' + Math.ceil(p.revive / HZ)
            : !q.hp
              ? 'POINT  +1'
              : p.protected
                ? 'SHIELDED'
                : q.protected
                  ? 'OPPONENT SHIELDED'
                  : session.predict.slots === 0
                    ? 'SYNCING'
                    : '',
      );
    }
    previousPhase = phase;
  }
  let last = 0,
    lastPreview = -Infinity;
  // A new life or connection resets input. A countdown ending does not.
  function syncControls() {
    const me = session?.state?.players[session.id];
    if (me && stream !== me.stream) {
      input.reset(session.predict.pose);
      stream = me.stream;
      feedback.reset();
    }
  }
  let displayTime;
  function sample() {
    syncControls();
    feedback.submit(session.tick(input.sample(), displayTime), displayTime);
  }
  function pump() {
    if (!step) return;
    displayTime = performance.now();
    step(displayTime);
  }
  function frame(now) {
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    if (session?.practice) {
      displayTime = now;
      step(now);
    } else if (session) pump();
    syncControls();
    const replay = session?.replayAt(now);
    if (session) update(now, replay);
    // Limit the idle scene on mobile while keeping live input at the display cadence.
    if ((session && ui.panel.hidden) || now - lastPreview >= 1000 / 24) {
      draw(now, dt, session, replay, input, feedback);
      lastPreview = now;
    }
    requestAnimationFrame(frame);
  }
  try {
    draw = createView(ui.world, ui.marker);
    // Finish the first GPU upload before starting either connection deadline.
    ui.match.hidden = ui.panel.hidden = false;
    ui.hud.hidden = ui.results.hidden = true;
    text(ui.subtitle, 'BREACH  /  DUEL');
    text(ui.title, 'PREPARING');
    text(ui.detail, 'Three hits per point. First to five wins.');
    draw(performance.now(), 0, null, null, input, feedback);
    requestAnimationFrame(() => {
      last = performance.now();
      if (mode === 'bot') start('practice');
      else if (mode === 'host') start('host', code());
      else start('guest', mode);
      requestAnimationFrame(frame);
    });
  } catch (e) {
    console.error(e);
    leave('Graphics unavailable. Enable WebGL 2 and reload.');
  }
}
