import { confirmEvent } from '../game-feel.js?v=3.0.1';
import { addDamageIndicator, drawDamageIndicatorLayer } from '../damage-indicators.js?v=3.0.1';
import { SHELL_PANEL } from '../app-lifecycle.js?v=3.0.1';
export function installFeedbackSystem({
  replaysSystem,
  widgetsSystem,
  graphicsSystem,
  tuningSystem,
  rulesSystem,
  infectionSystem,
  identitySystem,
  hudSystem,
  matchSystem,
  playerSystem,
  feedbackSystem,
  soundSystem,
  diagnosticsSystem,
  actorsSystem,
  lifecycleSystem,
  reticleSystem,
}) {
  let toastCurrent, toastQueue, actionFeedback;
  feedbackSystem.hitPulse = null;
  feedbackSystem.headshotUntil = 0;
  feedbackSystem.announcerCurrent = null;
  feedbackSystem.announcerQueue = [];
  toastCurrent = null;
  toastQueue = [];
  feedbackSystem.hurtUntil = 0;
  feedbackSystem.hitUntil = 0;
  feedbackSystem.blastFeedbackUntil = 0;
  feedbackSystem.blastFeedbackPower = 0;
  feedbackSystem.blastFeedbackSeed = 0;
  feedbackSystem.bloodSplats = [];
  feedbackSystem.damageIndicators = [];
  feedbackSystem.killFeed = [];
  actionFeedback = null;
  function handleHit(m) {
    const targetRemote = actorsSystem.remotes.get(m.target);
    if (targetRemote) {
      targetRemote.hp = m.hp;
      if (m.wasted) {
        targetRemote.traversal = null;
        targetRemote.ladder = null;
      }
      if (m.damage > 0) actorsSystem.flashRemote(targetRemote);
    }
    if (
      m.attacker === identitySystem.clientId &&
      m.blockedDamage > 0 &&
      !(m.damage > 0) &&
      showHitmarker('blocked')
    )
      soundSystem.playSoundCue('impactWall', 0.45);
    if (
      m.attacker === identitySystem.clientId &&
      m.target !== identitySystem.clientId &&
      m.weapon !== 'claw' &&
      m.damage > 0
    ) {
      const critical = !!m.headshot || !!m.weakpoint;
      if (showHitmarker(critical ? 'critical' : 'hit') && !m.wasted) {
        if (critical) soundSystem.soundHeadshot();
        else soundSystem.soundHitmarker();
      }
    }
    if (m.target === identitySystem.clientId) {
      if (m.blockedDamage > 0 && !(m.damage > 0)) {
        playerSystem.hp = m.hp;
        if (rulesSystem.currentGameMode() === 'infection' && Number.isFinite(Number(m.armor))) {
          const previousArmor = infectionSystem.localArmor;
          infectionSystem.localArmor = Math.max(0, Number(m.armor));
          if (previousArmor > 0 && infectionSystem.localArmor === 0) {
            showToast('BITE SHIELD BROKEN · NEXT BITE CONVERTS');
            soundSystem.playSoundCue('impactWall', 0.6);
          }
        }
        playerSystem.syncLocalStatus();
        return;
      }
      if (m.blast && diagnosticsSystem.diagnosticsRecordingEnabled())
        diagnosticsSystem.diagnosticsRecordEvent('blast_hit', {
          weapon: String(m.weapon || ''),
          damage: Number(m.damage) || 0,
          distance: diagnosticsSystem.diagnosticsRound(Number(m.distance) || 0, 2),
          directImpact: !!m.directImpact,
        });
      playerSystem.hp = m.hp;
      if (m.damage > 0 && infectionSystem.infectionShopOpen && playerSystem.hp > 0)
        infectionSystem.closeInfectionSupply();
      if (Number.isFinite(Number(m.armor))) {
        const previousArmor = infectionSystem.localArmor;
        infectionSystem.localArmor = Math.max(0, Number(m.armor));
        if (
          rulesSystem.currentGameMode() === 'infection' &&
          previousArmor > 0 &&
          infectionSystem.localArmor === 0
        )
          showToast('BITE SHIELD BROKEN · NEXT BITE CONVERTS');
      }
      playerSystem.knockX += m.knockback?.x || 0;
      playerSystem.knockZ += m.knockback?.z || 0;
      if (Number(m.knockback?.y) > 0)
        playerSystem.verticalVelocity = Math.max(playerSystem.verticalVelocity, m.knockback?.y || 0);
      if (Number(m.knockback?.y) > 0) playerSystem.onGround = false;
      addDamageFeedback(m);
      playerSystem.syncLocalStatus();
      showHurt();
      soundSystem.soundHurt();
      if (m.wasted) matchSystem.enterLocalDeath(m);
    }
  }
  function addDamageFeedback(m) {
    const damage = Math.max(0, Number(m.damage) || 0);
    if (!damage) return;
    const attacker =
      m.attacker && m.attacker !== identitySystem.clientId ? actorsSystem.remotes.get(m.attacker) : null;
    if (!replaysSystem.replayPlayback)
      addDamageIndicator(feedbackSystem.damageIndicators, m, {
        now: performance.now(),
        view: {
          x: graphicsSystem.camera.position.x,
          z: graphicsSystem.camera.position.z,
          yaw: graphicsSystem.camera.rotation.y,
        },
        legacyAttackerPosition: attacker?.group.position,
      });
    const count = Math.max(2, Math.min(9, Math.ceil(damage / 18)));
    for (let i = 0; i < count; i++) {
      const edge = Math.random(),
        side = Math.floor(Math.random() * 4);
      let x, y;
      if (side === 0) {
        x = 0.05 + edge * 0.9;
        y = 0.04 + Math.random() * 0.2;
      } else if (side === 1) {
        x = 0.78 + Math.random() * 0.18;
        y = 0.08 + edge * 0.82;
      } else if (side === 2) {
        x = 0.05 + edge * 0.9;
        y = 0.76 + Math.random() * 0.2;
      } else {
        x = 0.04 + Math.random() * 0.18;
        y = 0.08 + edge * 0.82;
      }
      feedbackSystem.bloodSplats.push({
        x,
        y,
        r: 0.006 + Math.random() * 0.018,
        stretch: 0.7 + Math.random() * 1.8,
        rot: Math.random() * Math.PI,
        until: performance.now() + 6500 + Math.random() * 3500,
        alpha: 0.28 + Math.random() * 0.38,
      });
    }
    if (feedbackSystem.bloodSplats.length > 42)
      feedbackSystem.bloodSplats.splice(0, feedbackSystem.bloodSplats.length - 42);
  }
  function drawBloodSplatter(c, w, h, now, missingHealth) {
    for (let i = feedbackSystem.bloodSplats.length - 1; i >= 0; i--) {
      const s = feedbackSystem.bloodSplats[i],
        remain = (s.until - now) / 8500;
      if (remain <= 0) {
        feedbackSystem.bloodSplats.splice(i, 1);
        continue;
      }
      const a = s.alpha * Math.min(1, remain * 2) * Math.max(0.18, missingHealth);
      c.save();
      c.translate(s.x * w, s.y * h);
      c.rotate(s.rot);
      c.scale(s.stretch, 1);
      c.fillStyle = `rgba(118,0,15,${a})`;
      c.beginPath();
      c.arc(0, 0, s.r * Math.min(w, h), 0, Math.PI * 2);
      c.fill();
      c.fillStyle = `rgba(76,0,8,${a * 0.72})`;
      c.beginPath();
      c.arc(
        s.r * Math.min(w, h) * 0.65,
        -s.r * Math.min(w, h) * 0.35,
        s.r * Math.min(w, h) * 0.42,
        0,
        Math.PI * 2,
      );
      c.fill();
      c.restore();
    }
  }
  function drawDamageIndicators(c, w, h, now) {
    drawDamageIndicatorLayer(c, w, h, now, feedbackSystem.damageIndicators, {
      x: graphicsSystem.camera.position.x,
      z: graphicsSystem.camera.position.z,
      yaw: graphicsSystem.camera.rotation.y,
    });
  }
  function showHitmarker(kind = 'hit') {
    const pulse = confirmEvent(feedbackSystem.hitPulse, kind, performance.now());
    if (pulse === feedbackSystem.hitPulse) return false;
    feedbackSystem.hitPulse = pulse;
    feedbackSystem.hitUntil = pulse.until;
    feedbackSystem.headshotUntil = kind === 'critical' ? pulse.until : 0;
    return true;
  }
  function showHurt() {
    feedbackSystem.hurtUntil = performance.now() + 650;
  }
  function showActionFeedback(text, control) {
    const now = performance.now();
    if (actionFeedback?.text === text && now < actionFeedback.until) return;
    actionFeedback = {
      text,
      control,
      until: now + 1200,
    };
    hudSystem.hudLastDraw = 0;
  }
  function drawActionFeedback(c, L, now) {
    if (!actionFeedback || now >= actionFeedback.until) return;
    const r =
        actionFeedback.control === 'build' ? infectionSystem.infectionBuildRect : L[actionFeedback.control],
      anchor = r
        ? r.r
          ? {
              x: r.x,
              y: r.y - r.r,
            }
          : {
              x: r.x + r.w / 2,
              y: r.y,
            }
        : {
            x: hudSystem.viewW / 2,
            y: hudSystem.viewH - L.safe.bottom - 52,
          };
    c.save();
    c.font = '750 9px system-ui';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const width = c.measureText(actionFeedback.text).width + 14,
      x = Math.max(
        L.safe.left + width / 2 + 4,
        Math.min(hudSystem.viewW - L.safe.right - width / 2 - 4, anchor.x),
      ),
      y = Math.max(L.safe.top + 14, anchor.y - 12);
    reticleSystem.roundRect(
      c,
      x - width / 2,
      y - 10,
      width,
      20,
      4,
      tuningSystem.HUD_SURFACE,
      tuningSystem.HUD_LINE,
    );
    c.fillStyle = '#eee5ce';
    c.fillText(actionFeedback.text, x, y);
    c.restore();
  }
  function showToast(text, { duration = 1600, priority = 1, key = '' } = {}) {
    const label = String(text || '').trim();
    if (!label) return;
    const toastKey = String(key || label),
      item = {
        text: label,
        key: toastKey,
        duration: Math.max(500, Number(duration) || 1600),
        priority: Math.max(0, Number(priority) || 0),
        queuedAt: performance.now(),
      };
    if (toastCurrent?.key === toastKey || toastQueue.some((entry) => entry.key === toastKey)) return;
    toastQueue.push(item);
    toastQueue.sort((a, b) => b.priority - a.priority || a.queuedAt - b.queuedAt);
    if (toastQueue.length > 5) toastQueue.length = 5;
    hudSystem.hudLastDraw = 0;
    widgetsSystem.tree.invalidate?.();
  }
  function activeToast(now) {
    if (
      toastCurrent &&
      (now >= toastCurrent.until ||
        (toastCurrent.key === 'benchmark' && lifecycleSystem.shell.panel === SHELL_PANEL.SETTINGS))
    )
      toastCurrent = null;
    while (toastQueue.length && now - toastQueue[0].queuedAt > 3000) toastQueue.shift();
    if (!toastCurrent && toastQueue.length) {
      const next = toastQueue.shift();
      toastCurrent = {
        ...next,
        startedAt: now,
        until: now + next.duration,
      };
    }
    return toastCurrent;
  }
  function clearToastNotifications() {
    actionFeedback = null;
    toastCurrent = null;
    toastQueue.length = 0;
  }
  Object.assign(feedbackSystem, {
    handleHit,
    drawBloodSplatter,
    drawDamageIndicators,
    showHitmarker,
    showActionFeedback,
    drawActionFeedback,
    showToast,
    activeToast,
    clearToastNotifications,
  });
}
