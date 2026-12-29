import { weaponFamily, veilAllows } from '../game-config.js?v=4.14.127';
import { drawReticleDisplay, reticleDisplay } from '../reticle-display.js?v=4.14.127';
import { markerShape } from '../game-feel.js?v=4.14.127';
import { infectionAbilityActive, infectionClass } from '../infection-rules.js?v=4.14.127';
import { matchAllowsCombat } from '../gameplay-phase.js?v=4.14.127';
export function installReticleSystem({
  graphicsSystem,
  identitySystem,
  replaysSystem,
  loadoutSystem,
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
  rewardsSystem,
  lifecycleSystem,
  controllerSystem,
  modelsSystem,
  reticleSystem,
}) {
  function drawMenuButton(c, r) {
    scoresSystem.drawCachedButton(c, r, paintMenuButton);
  }
  function paintMenuButton(c, r) {
    roundRect(c, r.x + 4, r.y + 4, r.w - 8, r.h - 8, 10, 'rgba(7,14,20,.64)', tuningSystem.HUD_LINE);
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
  function drawWeaponCrosshair(c, x, y, weapon, hit, ads = 0, headshot = false, replayGap = null) {
    if (replayGap == null && combatSystem.combatActionActive()) return;
    const adsAmount = Math.max(0, Math.min(1, ads)),
      hideInAds = modelsSystem.weaponUsesIronSights(weapon) || weapon === 'grenadeLauncher',
      adsFade =
        weaponFamily(weapon) === 'sniper'
          ? 1 - playerSystem.smoothstep01((adsAmount - 0.16) / 0.2)
          : hideInAds
            ? 1 - playerSystem.smoothstep01((adsAmount - 0.52) / 0.42)
            : 1;
    if (adsFade <= 0.01) return;
    const color = headshot ? '#ffd36d' : hit ? '#fff' : 'rgba(255,255,255,.94)',
      gap = replayGap ?? controllerSystem.accuracyCrosshairRadius(),
      display = reticleDisplay(loadoutSystem.attachmentsForWeapon(weapon)?.display);
    if (display) {
      c.save();
      c.globalAlpha *= adsFade;
      const family = weaponFamily(weapon);
      const displayRadius = family === 'akimbo1887' ? Math.max(38, Math.min(64, gap * 1.12 + 10))
        : family === 'shotgun' || family === 'semiShotgun' ? Math.max(8, gap) : gap;
      drawReticleDisplay(c, x, y, displayRadius, display, headshot || hit ? color : '');
      c.restore();
      return;
    }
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
    } else if (weaponFamily(weapon) === 'shotgun' || weaponFamily(weapon) === 'semiShotgun') {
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
      const len = weaponFamily(weapon) === 'machineGun' ? 9 : weaponFamily(weapon) === 'assault' ? 8 : weaponFamily(weapon) === 'sniper' ? 6 : 5.5,
        inner = Math.max(3.5, gap);
      if (weaponFamily(weapon) === 'sniper') c.lineWidth = 1.2;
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
      c.arc(x, y, weaponFamily(weapon) === 'assault' ? 1.35 : weaponFamily(weapon) === 'sniper' ? 1.1 : 1.6, 0, Math.PI * 2);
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
  function setRemoteThermalSignature(r, mode, shadow=false) {
    if (!r.rig.thermal) {
      r.rig.thermal = new graphicsSystem.THREE.MeshBasicMaterial({
        toneMapped: false,
      });
      r.rig.thermal.userData.thermalOpticSignature = true;
    }
    const mesh=r.rig.mesh,mat=r.rig.thermal;
    if(shadow&&!r.shadowPass){
      r.shadowPass={order:mesh.renderOrder};
      mesh.renderOrder=900;
      mat.depthTest=mat.depthWrite=mat.fog=false;
      mat.needsUpdate=true;
    }else if(!shadow)restoreShadowPass(r);
    r.rig.thermal.color.set(mode === 'blue' ? 0x348bff : mode === 'red' ? 0xff2828 : mode === 'white' ? 0xf4f7ff : 0xff8e24);
    r.rig.mesh.material = r.rig.thermal;
    r.thermalActive = true;
  }
  function restoreShadowPass(r){
    if(!r.shadowPass)return;
    r.rig.mesh.renderOrder=r.shadowPass.order;
    r.shadowPass=null;
    const mat=r.rig.thermal;
    mat.depthTest=mat.depthWrite=mat.fog=true;
    mat.needsUpdate=true;
  }
  function restoreRemoteThermalSignature(r, dispose = false) {
    restoreShadowPass(r);
    r.rig.mesh.material = r.rig.material;
    r.thermalActive = false;
    if (dispose) {
      r.rig.thermal?.dispose();
      r.rig.thermal = null;
    }
  }
  const reducedShadowMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  function syncThermalOpticSignatures() {
    // A lobby can receive its roster before the 3D scene exists.
    if (!graphicsSystem.engineReady || !actorsSystem.remotes.size) return;
    const creature = !!opticsSystem.devourerThermalActive?.(),
      mode = creature ? 'red' : opticsSystem.thermalOpticMode(),
      active = creature || (!!mode && opticsSystem.thermalOpticScopeAmount() > 0.9 && playerSystem.hp > 0);
    const now=rewardsSystem?.veils?.size?matchSystem.serverNow():0,quiet=reducedShadowMotion?.matches;
    for (const [id,r] of actorsSystem.remotes) {
      const v=r.hp>0&&now&&!replaysSystem?.replayPlayback&&rewardsSystem.visibleVeil?.(id,now);
      if(v&&!rulesSystem.modeFriendly(r.team)&&(v.ownerId===identitySystem.clientId||rulesSystem.modeFriendly(v.ownerTeam))){
        setRemoteThermalSignature(r,'white',true);
        r.rig.thermal.color.setScalar(quiet?.19:.004+.32*(.5+.5*Math.sin(now*.011)));
        continue;
      }
      const visibleHeat = active && r.hp > 0 && (creature || !rulesSystem.modeFriendly(r.team));
      if (visibleHeat) setRemoteThermalSignature(r, creature&&rulesSystem.modeFriendly(r.team)?'blue':mode);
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
    const display = reticleDisplay(loadoutSystem.attachmentsForWeapon(playerSystem.currentWeapon)?.display);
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
    if (display) drawReticleDisplay(c, cx, cy, gap, display, headshot ? '#ffd36d' : hit ? '#fff' : '');
    else {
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
    }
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
    } else if ((!movementOnly||movementOnly==='devourer') && L.joy.r > 0) {
      const j = L.joy;
      c.translate(j.x, j.y);
      c.strokeStyle = 'rgba(255,255,255,.35)';
      c.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.arc(0, 0, j.r * 0.65, 0.24, 1.33);
        c.stroke();
        c.rotate(Math.PI / 2);
      }
      c.fillStyle = 'rgba(12,18,25,.26)';
      c.beginPath();
      c.arc(0, 0, j.r * 0.3, 0, 2 * Math.PI);
      c.fill();
      c.stroke();
    }
    c.restore();
    if (movementOnly === 'devourer') {
      const t=rewardsSystem.killstreakTargeting;
      const locked=!t?.devourerId||!!rewardsSystem.veiled?.();
      const action=t?.kind==='nullifier'?'CAST':t?.attack?'BURROW':'RISE';
      drawRoundControl(c,L.leftFire,now<devicesSystem.touchVisual.leftFireUntil,'fire',locked,action);
      drawRoundControl(c,L.fire,now<devicesSystem.touchVisual.fireUntil,'fire',locked,action);
      return;
    }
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
    const weaponLocked =
      !combatSystem.combatWeaponAvailable(now) || !matchAllowsCombat(matchSystem.matchState);
    drawRoundControl(c, L.leftFire, now < devicesSystem.touchVisual.leftFireUntil, 'fire', weaponLocked);
    drawRoundControl(c, L.crouch, movementSystem.crouched, 'crouch');
    drawRoundControl(
      c,
      L.flash,
      combatSystem.equipmentAimKind() === gearSystem.tacticalEquipment ||
        now < devicesSystem.touchVisual.flashUntil,
      'flash',rewardsSystem.veiled?.()&&!veilAllows(gearSystem.tacticalEquipment),
    );
    if (rulesSystem.currentGameMode() !== 'infection')
      drawRoundControl(
        c,
        L.sticky,
        combatSystem.equipmentAimKind() === gearSystem.lethalEquipment ||
          now < devicesSystem.touchVisual.stickyUntil,
        'sticky',rewardsSystem.veiled?.(),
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
    if(L.melee)drawRoundControl(c,L.melee,now<(combatSystem.meleeReadyAt||0),'melee',weaponLocked);
    if (playerSystem.currentWeapon === 'assault')
      drawRoundControl(
        c,
        L.mode,
        now < devicesSystem.touchVisual.modeUntil || playerSystem.assaultFireMode === 'auto',
        'mode',
        weaponLocked,
      );
    else if (
      weaponFamily(playerSystem.currentWeapon) === 'sniper' &&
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
  function drawRoundControl(c, b, active, type, disabled = false,action='') {
    c.save();
    const hot = type === 'fire',
      toggle = type === 'mode',
      ammo = type === 'reload';
    if(hot&&!action)action=infectionSystem.localInfected?'CLAWS':playerSystem.currentWeapon==='soccerBall'?'KICK':'';
    const caption = !!action ||
      ['flash', 'sticky', 'steady', 'mode','melee'].includes(type) ||
      (type === 'aim' && (weaponFamily(playerSystem.currentWeapon) === 'sniper' || opticsSystem.thermalOpticMode())) ||
      (type === 'jump' && (traversalSystem.ladderState || traversalSystem.traversal)) ||
      (type === 'fire' && infectionSystem.localInfected);
    if (disabled && !ammo) c.globalAlpha *= 0.44;
    const radius = b.r - (hot ? 2 : 1);
    c.translate(b.x, b.y);
    if (active && !toggle && !ammo) c.scale(0.93, 0.93);
    c.beginPath();
    c.arc(0, 0, radius, 0, 2 * Math.PI);
    c.fillStyle =
      active && !toggle ? 'rgba(202,253,49,.89)' : hot ? 'rgba(16,22,27,.48)' : 'rgba(9,16,22,.52)';
    c.fill();
    c.strokeStyle = hot ? 'rgba(255,255,255,.7)' : 'rgba(237,244,255,.34)';
    c.lineWidth = 1;
    c.stroke();
    if (hot || active || ammo) {
      const cap = ammo ? Math.max(1, loadoutSystem.effectiveWeaponSpec(playerSystem.currentWeapon).mag) : 1;
      const n = ammo ? Math.max(0, Math.floor(playerSystem.ammo[playerSystem.currentWeapon] || 0)) : 0;
      const reloading = ammo && !!playerSystem.reloadUntil;
      const fraction = reloading
        ? 1 -
          (playerSystem.reloadUntil - matchSystem.serverNow()) /
            Math.max(1, playerSystem.reloadUntil - playerSystem.reloadStartedAt)
        : ammo && !sessionSystem.godMode
          ? n / cap
          : 1;
      c.strokeStyle = ammo && fraction < 0.25 && !reloading ? '#ff8368' : tuningSystem.HUD_ACCENT;
      if (reloading) c.strokeStyle = tuningSystem.HUD_ACCENT;
      c.lineWidth = reloading ? 3 : hot ? 2.5 : 2;
      const start = hot ? 0.14 : -Math.PI / 2;
      for (let i = 0; i < (hot ? 2 : 1); i++) {
        c.beginPath();
        c.arc(
          0,
          0,
          radius - 1.5,
          start + i * Math.PI,
          start + i * Math.PI + (hot ? Math.PI - 0.28 : 2 * Math.PI * Math.max(0, Math.min(1, fraction))),
        );
        c.stroke();
      }
      if (ammo) {
        c.fillStyle = active ? '#0f181d' : 'white';
        c.textBaseline = 'middle';
        c.textAlign = 'center';
        c.font = '900 16px system-ui';
        c.fillText(sessionSystem.godMode ? '∞' : String(n), 0, -3, radius * 1.65);
        c.font = '800 8px system-ui';
        c.fillText(reloading ? 'RELOAD' : '↻ ' + cap, 0, 9, radius * 1.43);
        c.restore();
        return;
      }
    }
    const ink = active && !toggle ? '#0d161c' : '#fff';
    drawControlIcon(c, 0, caption ? -b.r * 0.17 : 0, b.r * (caption ? 1 : 1.26), action||type, active, ink);
    if (!caption) {
      c.restore();
      return;
    }
    let label = '';
    if (type === 'fire') label = action;
    else if(type==='melee')label='MELEE';
    else if (type === 'mode') label = playerSystem.assaultFireMode.toUpperCase();
    else if (type === 'aim') label = opticsSystem.adsWanted ? 'EXIT' : opticsSystem.activeScopeZoomLabel();
    else if (type === 'steady') label = 'HOLD';
    else if (type === 'jump') label = traversalSystem.ladderState ? 'JUMP OFF' : 'CLIMB';
    else if (type === 'flash' && rulesSystem.currentGameMode() === 'infection') {
      const local = infectionSystem.localInfection;
      const cooldown = Math.ceil((local.abilityReadyAt - matchSystem.serverNow()) / 1000);
      label = infectionSystem.localInfected
        ? cooldown > 0
          ? cooldown + 's'
          : infectionClass(local.infectionClass).ability
        : 'FROST ' + (local.infectionGrenades?.frost || 0);
    } else {
      const kind = type === 'flash' ? gearSystem.tacticalEquipment : gearSystem.lethalEquipment;
      const name = kind === 'sticky' ? 'SEMTEX' : kind.toUpperCase();
      label =
        combatSystem.equipmentAimKind() === kind
          ? 'THROW'
          : matchSystem.serverNow() < (playerSystem.equipmentDisruptedUntil || 0)
            ? 'LOCK ' + Math.ceil((playerSystem.equipmentDisruptedUntil - matchSystem.serverNow()) / 1000) + 's'
            : name + ' ' + (sessionSystem.godMode ? '∞' : playerSystem.equipment[kind] || 0);
    }
    c.textAlign = 'center';
    c.fillStyle = toggle && active ? tuningSystem.HUD_ACCENT : ink;
    c.font = '800 9px system-ui';
    c.fillText(label, 0, b.r * 0.44, Math.max(28, b.r * 1.55));
    c.restore();
  }
  function drawControlIcon(c, x, y, r, type, active, ink = '#fff') {
    const q = Math.max(9, r * 0.5);
    c.save();
    c.strokeStyle = ink;
    c.fillStyle = ink;
    c.lineWidth = Math.max(1.6, r * 0.052);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if(type==='CAST'){
      c.translate(x,y);
      c.beginPath();c.moveTo(-q*.47,q*.32);
      c.bezierCurveTo(-q,q*.27,-q,-q*.38,-q*.45,-q*.37);
      c.bezierCurveTo(-q*.32,-q*.96,q*.45,-q*.92,q*.5,-q*.3);
      c.bezierCurveTo(q*.98,-q*.3,q*.98,q*.32,q*.48,q*.32);
      c.closePath();c.fillStyle=active?'#523267':'#30243e';c.fill();c.stroke();
      c.beginPath();c.moveTo(-q*.5,q*.58);c.lineTo(q*.12,q*.58);
      c.quadraticCurveTo(q*.48,q*.58,q*.18,q*.79);c.stroke();
    }else if(type==='RISE'||type==='BURROW'){
      c.translate(x,y);if(type==='BURROW')c.rotate(Math.PI);
      c.beginPath();c.moveTo(-q*.73,q*.62);c.lineTo(q*.73,q*.62);c.stroke();
      c.beginPath();c.moveTo(-q*.41,q*.58);c.quadraticCurveTo(-q*.6,-q*.4,-q*.09,-q*.47);
      c.moveTo(q*.27,q*.58);c.quadraticCurveTo(q*.09,q*.15,q*.48,-q*.09);c.stroke();
      c.beginPath();c.ellipse(q*.2,-q*.35,q*.47,q*.31,.43,0,Math.PI*2);c.stroke();
      for(const a of [-.21,0,.21]){c.beginPath();c.moveTo(q*(.22+a),q*(-.62+a*.4));c.lineTo(q*(.16+a),q*(-.4+a*.4));c.stroke();}
    }else if(type==='CLAWS'){
      for(const i of [-1,0,1]){c.beginPath();c.moveTo(x+q*(i*.38+.18),y-q*.63);c.quadraticCurveTo(x+i*q*.38,y,x+q*(i*.38-.25),y+q*.58);c.stroke();}
    }else if(type==='KICK'){
      c.beginPath();c.arc(x,y,q*.69,0,2*Math.PI);c.stroke();
      c.beginPath();for(let i=0;i<5;i++){const a=i*Math.PI*.4;c.lineTo(x+q*.33*Math.sin(a),y-q*.33*Math.cos(a));}c.closePath();c.fill();
    }else if (type === 'fire') {
      c.translate(x, y);
      c.rotate(0.64);
      for (const i of [-1, 0, 1]) {
        const x0 = i * q * 0.38,
          y0 = Math.abs(i) * q * 0.18;
        c.beginPath();
        c.moveTo(x0 - q * 0.126, y0 + q * 0.32);
        c.lineTo(x0 - q * 0.126, y0 - q * 0.29);
        c.lineTo(x0, y0 - q * 0.59);
        c.lineTo(x0 + q * 0.126, y0 - q * 0.29);
        c.lineTo(x0 + q * 0.126, y0 + q * 0.32);
        c.fill();
        c.fillRect(x0 - q * 0.126, y0 + q * 0.39, q * 0.252, q * 0.1);
      }
    } else if(type==='melee'){
      c.beginPath();
      c.moveTo(x-q*.6,y+q*.52);c.lineTo(x+q*.45,y-q*.58);c.lineTo(x+q*.66,y-q*.65);c.lineTo(x+q*.56,y-q*.42);
      c.lineTo(x-q*.43,y+q*.65);c.closePath();c.stroke();
      c.beginPath();c.moveTo(x-q*.62,y+q*.1);c.lineTo(x-q*.1,y+q*.63);c.stroke();
    } else if (type === 'aim') {
      c.beginPath();
      c.arc(x, y, q * 0.59, 0, 2 * Math.PI);
      c.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        c.beginPath();
        c.moveTo(x + Math.cos(a) * q * 0.36, y + Math.sin(a) * q * 0.36);
        c.lineTo(x + Math.cos(a) * q * 0.82, y + Math.sin(a) * q * 0.82);
        c.stroke();
      }
      c.beginPath();
      c.arc(x, y, 1.55, 0, Math.PI * 2);
      c.fill();
    } else if (type === 'jump') {
      c.beginPath();
      for (const dy of [-0.24, 0.25]) {
        c.moveTo(x - q * 0.53, y + q * (dy + 0.22));
        c.lineTo(x, y + q * (dy - 0.24));
        c.lineTo(x + q * 0.53, y + q * (dy + 0.22));
      }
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
      c.arc(x + q * 0.15, y - q * 0.56, q * 0.205, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(x + q * 0.02, y - q * 0.24);
      c.lineTo(x - q * 0.37, y + q * 0.13);
      c.lineTo(x + q * 0.36, y + q * 0.17);
      c.lineTo(x + q * 0.57, y + q * 0.61);
      c.moveTo(x - q * 0.37, y + q * 0.13);
      c.lineTo(x - q * 0.08, y + q * 0.57);
      c.lineTo(x - q * 0.62, y + q * 0.57);
      c.moveTo(x, y - q * 0.19);
      c.lineTo(x + q * 0.34, y - q * 0.04);
      c.lineTo(x + q * 0.69, y - q * 0.18);
      c.lineWidth = q * 0.19;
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
    if(soundSystem.introMusicHandle?.cancelled)soundSystem.introMusicHandle=null;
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
    weapon = weaponFamily(weapon);
    if(weapon==='soccerBall')return 'soccerKick';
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
    setRemoteThermalSignature,
    syncThermalOpticSignatures,
    drawThermalOptic,
    drawScopeReticle,
    drawSniperBreathMeter,
    drawTouchControls,
    drawControlIcon,
    roundRect,
    startIntroMusic,
    stopIntroMusic,
    weaponShotSoundId,
  });
}
