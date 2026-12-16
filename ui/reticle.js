import { markerShape } from '../game-feel.js?v=4.1.1';
import { infectionAbilityActive, infectionClass } from '../infection-rules.js?v=4.1.1';
import { matchAllowsCombat } from '../gameplay-phase.js?v=4.1.1';
export function installReticleSystem({
  graphicsSystem,
  tuningSystem,
  rulesSystem,
  infectionSystem,
  settingsSystem,
  sessionSystem,
  gearSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  movementSystem,
  scoresSystem,
  feedbackSystem,
  traversalSystem,
  combatSystem,
  soundSystem,
  actorsSystem,
  devicesSystem,
  lifecycleSystem,
  controllerSystem,
  modelsSystem,
  reticleSystem,
}) {
  function drawMenuButton(c, r) {
    scoresSystem.drawCachedButton(c, r, paintMenuButton);
  }
  function paintMenuButton(c, r) {
    roundRect(c, r.x, r.y, r.w, r.h, 8, tuningSystem.HUD_SURFACE, tuningSystem.HUD_LINE);
    const cx = r.x + r.w / 2,
      cy = r.y + r.h / 2;
    c.save();
    c.strokeStyle = 'rgba(245,249,252,.92)';
    c.lineWidth = 1.8;
    c.lineCap = 'round';
    for (const off of [-5, 0, 5]) {
      c.beginPath();
      c.moveTo(cx - 7, cy + off);
      c.lineTo(cx + 7, cy + off);
      c.stroke();
    }
    c.restore();
  }
  function drawWeaponCrosshair(c, x, y, weapon, hit, ads = 0, headshot = false) {
    if (combatSystem.combatActionActive()) return;
    const adsAmount = Math.max(0, Math.min(1, ads)),
      hideInAds = modelsSystem.weaponUsesIronSights(weapon) || weapon === 'grenadeLauncher',
      adsFade =
        weapon === 'sniper'
          ? 1 - playerSystem.smoothstep01((adsAmount - 0.16) / 0.2)
          : hideInAds
            ? 1 - playerSystem.smoothstep01((adsAmount - 0.52) / 0.42)
            : 1;
    if (adsFade <= 0.01) return;
    const color = headshot ? '#ffd36d' : hit ? '#fff' : 'rgba(255,255,255,.94)',
      gap = controllerSystem.accuracyCrosshairRadius();
    c.save();
    c.globalAlpha = adsFade;
    c.strokeStyle = color;
    c.fillStyle = color;
    c.shadowColor = 'rgba(0,0,0,.88)';
    c.shadowBlur = 3;
    c.lineWidth = hit ? 2.35 : 1.65;
    c.lineCap = 'round';
    if (weapon === 'grenadeLauncher') {
      // Launcher-specific range ladder: center aiming ring plus descending holdover
      // marks communicates the grenade's arcing trajectory instead of reusing a
      // rifle crosshair that implies a flat shot.
      const spread = Math.max(7, gap * 0.72),
        ring = 4.3 + spread * 0.08;
      c.lineWidth = hit ? 2.2 : 1.45;
      c.beginPath();
      c.arc(x, y, ring, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(x, y, 1.15, 0, Math.PI * 2);
      c.fill();
      const ladder = [
        {
          dy: 14,
          w: 13,
        },
        {
          dy: 25,
          w: 18,
        },
        {
          dy: 38,
          w: 24,
        },
        {
          dy: 53,
          w: 30,
        },
      ];
      c.beginPath();
      c.moveTo(x, y + ring + 3);
      c.lineTo(x, y + 57);
      for (const mark of ladder) {
        c.moveTo(x - mark.w / 2, y + mark.dy);
        c.lineTo(x + mark.w / 2, y + mark.dy);
      }
      c.stroke();
      c.globalAlpha = 0.72;
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(x - 18 - spread * 0.25, y - 5);
      c.quadraticCurveTo(x - 23 - spread * 0.3, y, x - 18 - spread * 0.25, y + 5);
      c.moveTo(x + 18 + spread * 0.25, y - 5);
      c.quadraticCurveTo(x + 23 + spread * 0.3, y, x + 18 + spread * 0.25, y + 5);
      c.stroke();
    } else if (weapon === 'akimbo1887') {
      const r = Math.max(38, Math.min(64, gap * 1.12 + 10)),
        arc = 0.82;
      c.lineWidth = hit ? 2.65 : 2.05;
      c.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 - arc / 2;
        c.arc(x, y, r, a, a + arc);
      }
      c.stroke();
      c.globalAlpha *= 0.72;
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(x, y, Math.max(9, r * 0.24), 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = adsFade;
      c.beginPath();
      c.arc(x, y, 1.8, 0, Math.PI * 2);
      c.fill();
    } else if (weapon === 'shotgun' || weapon === 'semiShotgun') {
      const r = Math.max(8, gap),
        arc = 0.5;
      c.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 - arc / 2;
        c.arc(x, y, r, a, a + arc);
      }
      c.stroke();
      c.beginPath();
      c.arc(x, y, 1.5, 0, Math.PI * 2);
      c.fill();
    } else {
      const len = weapon === 'machineGun' ? 9 : weapon === 'assault' ? 8 : weapon === 'sniper' ? 6 : 5.5,
        inner = Math.max(3.5, gap);
      if (weapon === 'sniper') c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x - inner - len, y);
      c.lineTo(x - inner, y);
      c.moveTo(x + inner, y);
      c.lineTo(x + inner + len, y);
      c.moveTo(x, y - inner - len);
      c.lineTo(x, y - inner);
      c.moveTo(x, y + inner);
      c.lineTo(x, y + inner + len);
      c.stroke();
      c.beginPath();
      c.arc(x, y, weapon === 'assault' ? 1.35 : weapon === 'sniper' ? 1.1 : 1.6, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }
  function drawHitConfirm(c, x, y, now) {
    const marker = markerShape(feedbackSystem.hitPulse, now);
    if (!marker) return;
    const { gap, size, width, color, opacity } = marker;
    c.save();
    c.globalAlpha *= opacity;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = 'round';
    c.shadowColor = 'rgba(0,0,0,.92)';
    c.shadowBlur = 3;
    c.beginPath();
    for (const dx of [-1, 1])
      for (const dy of [-1, 1]) {
        c.moveTo(x + dx * gap, y + dy * gap);
        c.lineTo(x + dx * (gap + size), y + dy * (gap + size));
      }
    c.stroke();
    c.restore();
  }
  function drawScopeMask(c, w, h, amount = 1) {
    const a = graphicsSystem.THREE.MathUtils.clamp(amount, 0, 1),
      r = Math.min(w, h) * controllerSystem.MAGNIFIED_SCOPE_SCREEN_RADIUS,
      cx = w / 2,
      cy = h / 2;
    if (a <= 0.001) return;
    c.save();
    c.beginPath();
    c.rect(0, 0, w, h);
    c.arc(cx, cy, r, 0, Math.PI * 2, true);
    c.fillStyle = `rgba(0,0,0,${0.985 * a})`;
    c.fill('evenodd');
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.clip();
    const vignette = c.createRadialGradient(cx, cy, r * 0.62, cx, cy, r);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(0.82, `rgba(0,0,0,${0.035 * a})`);
    vignette.addColorStop(1, `rgba(0,0,0,${0.46 * a})`);
    c.fillStyle = vignette;
    c.fillRect(cx - r, cy - r, r * 2, r * 2);
    c.restore();
    c.save();
    c.globalAlpha = a;
    c.strokeStyle = 'rgba(7,9,11,.98)';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.10)';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(cx, cy, r - 4, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
  function setRemoteThermalSignature(r, mode) {
    if (!r.rig.thermal) {
      r.rig.thermal = new graphicsSystem.THREE.MeshBasicMaterial({
        toneMapped: false,
      });
      r.rig.thermal.userData.thermalOpticSignature = true;
    }
    r.rig.thermal.color.set(mode === 'white' ? 0xf4f7ff : 0xff8e24);
    r.rig.mesh.material = r.rig.thermal;
    r.thermalActive = true;
  }
  function restoreRemoteThermalSignature(r, dispose = false) {
    r.rig.mesh.material = r.rig.material;
    r.thermalActive = false;
    if (dispose) {
      r.rig.thermal?.dispose();
      r.rig.thermal = null;
    }
  }
  function syncThermalOpticSignatures() {
    // A lobby can receive its roster before the 3D scene exists.
    if (!graphicsSystem.engineReady || !actorsSystem.remotes.size) return;
    const mode = opticsSystem.thermalOpticMode(),
      active = !!mode && opticsSystem.thermalOpticScopeAmount() > 0.9 && playerSystem.hp > 0;
    for (const r of actorsSystem.remotes.values()) {
      const visibleHeat = active && r.hp > 0 && !rulesSystem.modeFriendly(r.team);
      if (visibleHeat) setRemoteThermalSignature(r, mode);
      else if (r.thermalActive) restoreRemoteThermalSignature(r);
    }
  }
  function drawThermalOptic(c, w, h, amount = 1) {
    const mode = opticsSystem.thermalOpticMode(),
      a = graphicsSystem.THREE.MathUtils.clamp(amount, 0, 1);
    if (!mode || a <= 0.001) return;
    const r = Math.min(w, h) * controllerSystem.MAGNIFIED_SCOPE_SCREEN_RADIUS,
      cx = w / 2,
      cy = h / 2;
    c.save();
    c.beginPath();
    c.arc(cx, cy, r - 5, 0, Math.PI * 2);
    c.clip();
    c.globalAlpha = a;
    c.fillStyle = mode === 'orange' ? 'rgba(16,19,20,.10)' : 'rgba(10,12,13,.14)';
    c.fillRect(cx - r, cy - r, r * 2, r * 2);
    const vignette = c.createRadialGradient(cx, cy, r * 0.46, cx, cy, r);
    vignette.addColorStop(0, 'rgba(255,255,255,.015)');
    vignette.addColorStop(0.72, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, mode === 'orange' ? 'rgba(5,7,8,.30)' : 'rgba(3,4,5,.36)');
    c.fillStyle = vignette;
    c.fillRect(cx - r, cy - r, r * 2, r * 2);
    c.globalAlpha = a * 0.1;
    c.fillStyle = 'rgba(255,255,255,.28)';
    for (let y = cy - r; y < cy + r; y += 4) c.fillRect(cx - r, y, r * 2, 1);
    c.restore();
  }
  function drawScopeReticle(c, w, h, hit, headshot = false, amount = 1) {
    const a = graphicsSystem.THREE.MathUtils.clamp(amount, 0, 1),
      r = Math.min(w, h) * controllerSystem.MAGNIFIED_SCOPE_SCREEN_RADIUS,
      cx = w / 2,
      cy = h / 2,
      gap = Math.max(7, r * 0.032),
      post = Math.max(30, r * 0.17);
    if (a <= 0.001) return;
    c.save();
    c.globalAlpha = a;
    c.strokeStyle = 'rgba(8,11,13,.94)';
    c.fillStyle = 'rgba(8,11,13,.94)';
    c.lineCap = 'butt';
    c.lineWidth = 3.4;
    c.beginPath();
    c.moveTo(cx - r + 8, cy);
    c.lineTo(cx - post, cy);
    c.moveTo(cx + post, cy);
    c.lineTo(cx + r - 8, cy);
    c.moveTo(cx, cy - r + 8);
    c.lineTo(cx, cy - post);
    c.moveTo(cx, cy + post);
    c.lineTo(cx, cy + r - 8);
    c.stroke();
    c.lineWidth = 1.35;
    c.beginPath();
    c.moveTo(cx - post, cy);
    c.lineTo(cx - gap, cy);
    c.moveTo(cx + gap, cy);
    c.lineTo(cx + post, cy);
    c.moveTo(cx, cy - post);
    c.lineTo(cx, cy - gap);
    c.moveTo(cx, cy + gap);
    c.lineTo(cx, cy + post);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, 1.65, 0, Math.PI * 2);
    c.fill();
    c.font = '900 9px system-ui';
    c.textAlign = 'center';
    c.fillStyle = 'rgba(255,255,255,.72)';
    c.shadowColor = 'rgba(0,0,0,.8)';
    c.shadowBlur = 2;
    c.fillText(opticsSystem.activeScopeZoomLabel(), cx, cy - r + 20);
    c.restore();
  }
  function drawSniperBreathMeter(c, w, h) {
    if (
      playerSystem.currentWeapon !== 'sniper' ||
      opticsSystem.adsBlend < controllerSystem.SNIPER_BREATH_READY_BLEND
    )
      return;
    const used =
      opticsSystem.sniperBreathReserve < 0.995 ||
      opticsSystem.sniperBreathActive ||
      opticsSystem.sniperBreathExhausted;
    if (!used) return;
    const r = Math.min(w, h) * controllerSystem.MAGNIFIED_SCOPE_SCREEN_RADIUS,
      cx = w / 2,
      y = h / 2 + r - 22,
      bw = Math.max(44, Math.min(66, r * 0.28)),
      bh = 3,
      x = cx - bw / 2;
    c.save();
    c.globalAlpha = 0.78;
    c.fillStyle = 'rgba(255,255,255,.16)';
    c.fillRect(x, y, bw, bh);
    c.fillStyle = opticsSystem.sniperBreathExhausted
      ? '#ff6973'
      : opticsSystem.sniperBreathActive
        ? tuningSystem.HUD_ACCENT
        : 'rgba(235,244,248,.74)';
    c.fillRect(x, y, bw * graphicsSystem.THREE.MathUtils.clamp(opticsSystem.sniperBreathReserve, 0, 1), bh);
    c.restore();
  }
  function drawTouchControls(c, L, now, movementOnly = false) {
    c.save();
    if (devicesSystem.touchRoleActive('joy')) {
      const j = {
        x: devicesSystem.joy.centerX,
        y: devicesSystem.joy.centerY,
        r: L.joy.r,
      };
      c.beginPath();
      c.arc(j.x, j.y, j.r, 0, Math.PI * 2);
      c.fillStyle = 'rgba(9,11,13,.42)';
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,.24)';
      c.lineWidth = 1.5;
      c.stroke();
      c.beginPath();
      c.arc(j.x, j.y, j.r * 0.72, 0, Math.PI * 2);
      c.strokeStyle = 'rgba(255,255,255,.08)';
      c.stroke();
      const max = j.r * 0.45,
        sx = j.x + devicesSystem.joy.x * max,
        sy = j.y + devicesSystem.joy.y * max;
      c.beginPath();
      c.arc(sx, sy, j.r * 0.4, 0, Math.PI * 2);
      c.fillStyle = 'rgba(215,255,88,.16)';
      c.fill();
      c.strokeStyle = 'rgba(215,255,88,.42)';
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,.58)';
      c.font = '900 10px system-ui';
      c.textAlign = 'center';
      c.fillText(movementSystem.sprinting ? 'SPRINT' : 'MOVE', j.x, j.y + j.r * 0.7);
    }
    c.restore();
    if (movementOnly === 'fly') return;
    if (movementOnly) {
      drawRoundControl(c, L.crouch, movementSystem.crouched, 'crouch');
      drawRoundControl(c, L.jump, now < devicesSystem.touchVisual.jumpUntil, 'jump');
      return;
    }
    if (infectionSystem.localInfected) {
      const locked =
        !combatSystem.combatWeaponAvailable(now) ||
        matchSystem.matchState.infectionPhase !== 'active' ||
        infectionSystem.infectionRecovering() ||
        matchSystem.serverNow() < infectionSystem.localInfection.infectionReadyAt;
      drawRoundControl(c, L.leftFire, false, 'fire', locked);
      drawRoundControl(c, L.fire, false, 'fire', locked);
      drawRoundControl(c, L.crouch, movementSystem.crouched, 'crouch');
      drawRoundControl(c, L.jump, false, 'jump');
      drawRoundControl(
        c,
        L.flash,
        infectionAbilityActive(
          {
            ...infectionSystem.localInfection,
            infected: true,
          },
          matchSystem.serverNow(),
        ),
        'flash',
        matchSystem.serverNow() < infectionSystem.localInfection.abilityReadyAt ||
          infectionSystem.infectionRecovering() ||
          matchSystem.serverNow() < infectionSystem.localInfection.infectionReadyAt,
      );
      return;
    }
    const weaponLocked = !combatSystem.combatWeaponAvailable(now) || !matchAllowsCombat(matchSystem.matchState);
    drawRoundControl(c, L.leftFire, now < devicesSystem.touchVisual.fireUntil, 'fire', weaponLocked);
    drawRoundControl(c, L.crouch, movementSystem.crouched, 'crouch');
    drawRoundControl(
      c,
      L.flash,
      combatSystem.equipmentAimKind() === gearSystem.tacticalEquipment ||
        now < devicesSystem.touchVisual.flashUntil,
      'flash',
    );
    if (rulesSystem.currentGameMode() !== 'infection')
      drawRoundControl(
        c,
        L.sticky,
        combatSystem.equipmentAimKind() === gearSystem.lethalEquipment ||
          now < devicesSystem.touchVisual.stickyUntil,
        'sticky',
      );
    drawRoundControl(c, L.fire, now < devicesSystem.touchVisual.fireUntil, 'fire', weaponLocked);
    if (!infectionSystem.localInfected && playerSystem.currentWeapon !== 'akimbo1887')
      drawRoundControl(c, L.aim, opticsSystem.adsWanted, 'aim', weaponLocked);
    drawRoundControl(c, L.jump, now < devicesSystem.touchVisual.jumpUntil, 'jump');
    drawRoundControl(
      c,
      L.reload,
      now < devicesSystem.touchVisual.reloadUntil || !!playerSystem.reloadUntil,
      'reload',
      weaponLocked,
    );
    drawRoundControl(c, L.swap, now < devicesSystem.touchVisual.swapUntil, 'swap', weaponLocked);
    if (playerSystem.currentWeapon === 'assault')
      drawRoundControl(
        c,
        L.mode,
        now < devicesSystem.touchVisual.modeUntil || playerSystem.assaultFireMode === 'auto',
        'mode',
        weaponLocked,
      );
    else if (
      playerSystem.currentWeapon === 'sniper' &&
      opticsSystem.adsWanted &&
      opticsSystem.adsBlend >= controllerSystem.SNIPER_BREATH_READY_BLEND
    )
      drawRoundControl(
        c,
        L.steady,
        opticsSystem.sniperBreathActive,
        'steady',
        weaponLocked || opticsSystem.sniperBreathExhausted,
      );
  }
  function drawRoundControl(c, b, active, type, disabled = false) {
    c.save();
    if (disabled) c.globalAlpha = 0.34;
    c.beginPath();
    c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    const hot = type === 'fire',
      aim = type === 'aim';
    c.fillStyle = active
      ? aim
        ? 'rgba(215,255,88,.30)'
        : hot
          ? 'rgba(255,95,103,.48)'
          : 'rgba(215,255,88,.22)'
      : hot
        ? 'rgba(60,22,25,.56)'
        : 'rgba(9,11,13,.62)';
    c.fill();
    c.strokeStyle = active
      ? aim
        ? tuningSystem.HUD_ACCENT
        : hot
          ? 'rgba(255,132,139,.86)'
          : tuningSystem.HUD_ACCENT
      : hot
        ? 'rgba(255,115,123,.52)'
        : 'rgba(255,255,255,.22)';
    c.lineWidth = active ? 2 : 1.4;
    c.stroke();
    drawControlIcon(c, b.x, b.y - b.r * 0.08, b.r, type, active);
    const label =
      type === 'fire'
        ? infectionSystem.localInfected
          ? 'CLAWS'
          : 'FIRE'
        : type === 'flash' && rulesSystem.currentGameMode() === 'infection'
          ? infectionSystem.localInfected
            ? matchSystem.serverNow() < infectionSystem.localInfection.abilityReadyAt
              ? Math.ceil((infectionSystem.localInfection.abilityReadyAt - matchSystem.serverNow()) / 1000) +
                's'
              : infectionClass(infectionSystem.localInfection.infectionClass).ability
            : `FROST ${infectionSystem.localInfection.infectionGrenades?.frost || 0}`
          : type === 'aim'
            ? playerSystem.currentWeapon === 'sniper' || opticsSystem.thermalOpticMode()
              ? opticsSystem.adsWanted
                ? 'EXIT'
                : opticsSystem.activeScopeZoomLabel()
              : 'ADS'
            : type === 'steady'
              ? 'HOLD'
              : type === 'jump'
                ? traversalSystem.ladderState
                  ? 'JUMP OFF'
                  : traversalSystem.traversal
                    ? 'CLIMB'
                    : 'JUMP'
                : type === 'crouch'
                  ? movementSystem.sliding
                    ? 'SLIDE'
                    : movementSystem.crouched
                      ? 'STAND'
                      : 'CROUCH'
                  : type === 'reload'
                    ? 'RELOAD'
                    : type === 'swap'
                      ? 'SWAP'
                      : type === 'mode'
                        ? playerSystem.assaultFireMode.toUpperCase()
                        : type === 'flash'
                          ? combatSystem.equipmentAimKind() === gearSystem.tacticalEquipment
                            ? 'THROW'
                            : `${gearSystem.tacticalEquipment === 'flash' ? 'FLASH' : 'SMOKE'} ${sessionSystem.godMode ? '∞' : playerSystem.equipment[gearSystem.tacticalEquipment] || 0}`
                          : type === 'sticky'
                            ? combatSystem.equipmentAimKind() === gearSystem.lethalEquipment
                              ? 'THROW'
                              : `${gearSystem.lethalEquipment === 'sticky' ? 'SEMTEX' : 'FRAG'} ${sessionSystem.godMode ? '∞' : playerSystem.equipment[gearSystem.lethalEquipment] || 0}`
                            : '';
    c.textAlign = 'center';
    c.fillStyle = active ? '#fff' : 'rgba(230,243,249,.68)';
    c.font = `900 ${Math.max(8, Math.min(10, b.r * 0.26))}px system-ui`;
    c.fillText(label, b.x, b.y + b.r * 0.56, Math.max(26, b.r * 1.55));
    c.restore();
  }
  function drawControlIcon(c, x, y, r, type, active) {
    const q = Math.max(8, r * 0.44),
      ink = active ? '#fff' : 'rgba(241,250,255,.92)';
    c.save();
    c.strokeStyle = ink;
    c.fillStyle = ink;
    c.lineWidth = Math.max(1.35, r * 0.055);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (type === 'fire') {
      const a = q * 0.63,
        g = q * 0.24;
      c.beginPath();
      c.moveTo(x - a, y - g);
      c.lineTo(x - a, y - a);
      c.lineTo(x - g, y - a);
      c.moveTo(x + g, y - a);
      c.lineTo(x + a, y - a);
      c.lineTo(x + a, y - g);
      c.moveTo(x + a, y + g);
      c.lineTo(x + a, y + a);
      c.lineTo(x + g, y + a);
      c.moveTo(x - g, y + a);
      c.lineTo(x - a, y + a);
      c.lineTo(x - a, y + g);
      c.stroke();
      c.beginPath();
      c.arc(x, y, q * 0.105, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'aim') {
      const a = q * 0.68,
        g = q * 0.22;
      c.beginPath();
      c.moveTo(x - a, y - g);
      c.lineTo(x - a, y - a);
      c.lineTo(x - g, y - a);
      c.moveTo(x + g, y - a);
      c.lineTo(x + a, y - a);
      c.lineTo(x + a, y - g);
      c.moveTo(x + a, y + g);
      c.lineTo(x + a, y + a);
      c.lineTo(x + g, y + a);
      c.moveTo(x - g, y + a);
      c.lineTo(x - a, y + a);
      c.lineTo(x - a, y + g);
      c.stroke();
      c.beginPath();
      c.arc(x, y, q * 0.18, 0, Math.PI * 2);
      c.stroke();
    } else if (type === 'jump') {
      c.beginPath();
      c.moveTo(x - q * 0.55, y + q * 0.25);
      c.lineTo(x, y - q * 0.48);
      c.lineTo(x + q * 0.55, y + q * 0.25);
      c.stroke();
      c.beginPath();
      c.moveTo(x - q * 0.52, y + q * 0.56);
      c.lineTo(x + q * 0.52, y + q * 0.56);
      c.stroke();
    } else if (type === 'reload') {
      c.beginPath();
      c.arc(x, y, q * 0.56, -0.7, Math.PI * 1.45);
      c.stroke();
      c.beginPath();
      c.moveTo(x + q * 0.42, y - q * 0.46);
      c.lineTo(x + q * 0.72, y - q * 0.42);
      c.lineTo(x + q * 0.58, y - q * 0.14);
      c.stroke();
    } else if (type === 'swap') {
      c.beginPath();
      c.moveTo(x - q * 0.66, y - q * 0.26);
      c.lineTo(x + q * 0.43, y - q * 0.26);
      c.lineTo(x + q * 0.2, y - q * 0.49);
      c.moveTo(x + q * 0.66, y + q * 0.26);
      c.lineTo(x - q * 0.43, y + q * 0.26);
      c.lineTo(x - q * 0.2, y + q * 0.49);
      c.stroke();
    } else if (type === 'flash') {
      c.beginPath();
      c.roundRect(x - q * 0.38, y - q * 0.45, q * 0.76, q * 0.78, q * 0.18);
      c.stroke();
      c.beginPath();
      c.moveTo(x - q * 0.1, y - q * 0.55);
      c.lineTo(x + q * 0.18, y - q * 0.72);
      c.lineTo(x + q * 0.34, y - q * 0.6);
      c.stroke();
      for (const a of [-0.9, 0, 0.9]) {
        const sx = x + Math.sin(a) * q * 0.66,
          sy = y + Math.cos(a) * q * 0.66;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(x + Math.sin(a) * q * 0.84, y + Math.cos(a) * q * 0.84);
        c.stroke();
      }
    } else if (type === 'sticky') {
      c.beginPath();
      c.arc(x, y, q * 0.5, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(x, y, q * 0.15, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(x - q * 0.12, y - q * 0.55);
      c.lineTo(x + q * 0.18, y - q * 0.76);
      c.lineTo(x + q * 0.34, y - q * 0.62);
      c.stroke();
    } else if (type === 'crouch') {
      c.beginPath();
      c.arc(x - q * 0.28, y - q * 0.32, q * 0.18, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(x - q * 0.13, y - q * 0.18);
      c.lineTo(x + q * 0.12, y + q * 0.04);
      c.lineTo(x + q * 0.48, y + q * 0.04);
      c.moveTo(x + q * 0.12, y + q * 0.04);
      c.lineTo(x - q * 0.1, y + q * 0.36);
      c.moveTo(x + q * 0.1, y + q * 0.05);
      c.lineTo(x + q * 0.34, y + q * 0.35);
      c.stroke();
    } else if (type === 'steady') {
      c.beginPath();
      c.moveTo(x - q * 0.7, y);
      c.lineTo(x - q * 0.4, y);
      c.bezierCurveTo(x - q * 0.3, y - q * 0.2, x - q * 0.18, y + q * 0.2, x - q * 0.08, y);
      c.bezierCurveTo(x + q * 0.02, y - q * 0.2, x + q * 0.14, y + q * 0.2, x + q * 0.24, y);
      c.lineTo(x + q * 0.7, y);
      c.stroke();
    } else if (type === 'mode') {
      const n = playerSystem.assaultFireMode === 'auto' ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const yy = y + (i - (n - 1) / 2) * q * 0.33;
        c.beginPath();
        c.roundRect(x - q * 0.5, yy - q * 0.085, q * 0.82, q * 0.17, q * 0.085);
        c.fill();
        c.beginPath();
        c.moveTo(x + q * 0.35, yy);
        c.lineTo(x + q * 0.58, yy);
        c.stroke();
      }
    }
    c.restore();
  }
  function roundRect(c, x, y, w, h, r, fill, stroke) {
    if (w <= 0 || h <= 0) return;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = 1;
      c.stroke();
    }
  }
  function startIntroMusic() {
    if (settingsSystem.masterMuted || lifecycleSystem.shell.inMatch || soundSystem.introMusicHandle) return;
    soundSystem.introMusicHandle = soundSystem.playSoundCue('introMusic', 1, {
      loop: true,
      onended: () => {
        soundSystem.introMusicHandle = null;
      },
    });
  }
  function stopIntroMusic() {
    if (soundSystem.introMusicHandle) {
      soundSystem.introMusicHandle.stop();
      soundSystem.introMusicHandle = null;
    }
  }
  function weaponShotSoundId(weapon = 'pistol', suppressed = false) {
    if (suppressed) {
      if (weapon === 'pistol') return 'shotPistolSuppressed';
      if (weapon === 'akimbo1887') return 'shot1887Suppressed';
      if (weapon === 'assault') return 'shotAssaultSuppressed';
      if (weapon === 'ump') return 'shotUmpSuppressed';
      if (weapon === 'machineGun') return 'shotMachineGunSuppressed';
      if (weapon === 'shotgun') return 'shotShotgunSuppressed';
      if (weapon === 'sniper' || weapon === 'battleRifle') return 'shotSniperSuppressed';
    }
    return weapon === 'battleRifle'
      ? 'shotBattleRifle'
      : weapon === 'assault'
        ? 'shotAssault'
        : weapon === 'ump'
          ? 'shotUmp'
          : weapon === 'machineGun'
            ? 'shotMachineGun'
            : weapon === 'akimbo1887'
              ? 'shot1887'
              : weapon === 'shotgun'
                ? 'shotShotgun'
                : weapon === 'semiShotgun'
                  ? 'shotSemiShotgun'
                  : weapon === 'sniper'
                    ? 'shotSniper'
                    : weapon === 'grenadeLauncher'
                      ? 'shotGl'
                      : weapon === 'rpg'
                        ? 'shotRpg'
                        : 'shotPistol';
  }
  Object.assign(reticleSystem, {
    drawMenuButton,
    drawWeaponCrosshair,
    drawHitConfirm,
    drawScopeMask,
    restoreRemoteThermalSignature,
    syncThermalOpticSignatures,
    drawThermalOptic,
    drawScopeReticle,
    drawSniperBreathMeter,
    drawTouchControls,
    roundRect,
    startIntroMusic,
    stopIntroMusic,
    weaponShotSoundId,
  });
}
