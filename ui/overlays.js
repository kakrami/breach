import { NULLIFIER as N } from '../game-config.js?v=4.14.119';
import { drawBenchmarkHud } from '../benchmark.js?v=4.14.119';
import {
  drawMatchScoreboard,
  drawMatchDeath,
  drawMatchTarget,
  createMatchMenuController,
} from '../match-menu-ui.js?v=4.14.119';
import { matchScoreboardPresentation, matchSurvivalText } from '../match-results.js?v=4.14.119';
import { INFECTION, infectionClass } from '../infection-rules.js?v=4.14.119';
import {
  loadoutClassById,
  KILLSTREAK_SPECS,
  displayedKillstreaks,
} from '../game-config.js?v=4.14.119';
import { teamLabel, relationshipFor, relationshipColor } from '../team-model.js?v=4.14.119';
import { matchAllowsMovement } from '../gameplay-phase.js?v=4.14.119';
import { scoreboardButton, GAMEPAD_BUTTON } from '../gamepad-input.js?v=4.14.119';
export function installOverlaysSystem({
  graphicsSystem,settingsSystem,
  avatarsSystem,
  replaysSystem,
  widgetsSystem,
  mapsSystem,
  tuningSystem,
  rulesSystem,
  infectionSystem,
  loadoutSystem,
  identitySystem,
  hudSystem,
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
  diagnosticsSystem,
  actorsSystem,
  rewardsSystem,
  rewardEffectsSystem,
  devicesSystem,
  controllerNavigationSystem,
  chatSystem,
  minimapSystem,
  benchmarkSystem,
  lifecycleSystem,
  overlaysSystem,
  touchSystem,
  navigationSystem,
  equipmentSystem,
  reticleSystem,
}) {
  let matchListOffset, matchCanvasLayoutKey;
  matchListOffset = 0;
  overlaysSystem.matchCanvasLayout = null;
  matchCanvasLayoutKey = '';
  overlaysSystem.matchCanvasShopScroll = 0;
  overlaysSystem.matchCanvasShopReleasedPointer = false;
  overlaysSystem.matchCanvasPointers = new Set();
  function matchCanvasReady() {
    return !!overlaysSystem.matchCanvasLayout && matchCanvasLayoutKey === hudSystem.matchCanvasCurrentKey();
  }
  function setMatchCanvasLayout(layout) {
    const key = hudSystem.matchCanvasCurrentKey();
    if (!key) return layout;
    if (key !== matchCanvasLayoutKey) matchListOffset = 0;
    if (key !== matchCanvasLayoutKey && layout.kind === 'shop') {
      movementSystem.keys.clear();
      touchSystem.resetTouchInput();
      combatSystem.clearFireInput();
      equipmentSystem.cancelEquipmentAction();
      devicesSystem.clearControllerGameplayInput();
      movementSystem.stopSlide();
      movementSystem.cancelSprint();
      devicesSystem.joy.x = devicesSystem.joy.y = 0;
      playerSystem.jumpBufferedUntil = 0;
      traversalSystem.traversalIntentUntil = 0;
      traversalSystem.traversalConsumedIntentSeq = traversalSystem.traversalIntentSeq;
      overlaysSystem.matchCanvasShopScroll = 0;
      layout.scroll = 0;
      if (
        devicesSystem.activeInputMode === devicesSystem.INPUT_MODE.KEYBOARD_MOUSE &&
        lifecycleSystem.playerPointerLocked()
      ) {
        overlaysSystem.matchCanvasShopReleasedPointer = true;
        (
          widgetsSystem.browserDocument.exitPointerLock || widgetsSystem.browserDocument.webkitExitPointerLock
        )?.call(widgetsSystem.browserDocument);
      }
    }
    overlaysSystem.matchCanvasLayout = layout;
    matchCanvasLayoutKey = key;
    overlaysSystem.matchCanvasMenus.setLayout(key, layout);
    return layout;
  }
  function setMatchCustomization(value) {
    const next = !!value;
    if (next !== matchSystem.matchCustom) {
      matchSystem.matchCustom = next;
      hudSystem.hudLayout = null;
      hudSystem.invalidate();
    }
  }
  function matchCanvasOptions({ final = false, roundEnd = false } = {}) {
    return {
      scroll: matchCanvasReady() ? matchListOffset : 0,
      ...matchScoreboardPresentation(matchSystem.matchState, {
        final,
        roundEnd,
        selfId: identitySystem.clientId,
        selfTeam: sessionSystem.myTeam,
        custom: matchSystem.matchCustom,
        rounds: INFECTION.rounds,
        rows: final ? scoresSystem.allCombatStats() : undefined,
      }),
      w: hudSystem.viewW,
      h: hudSystem.viewH,
      safe: (hudSystem.hudLayout || hudSystem.computeHudLayout()).safe,
      controller: devicesSystem.controllerInputActive(),
      touch: identitySystem.isTouch && devicesSystem.activeInputMode !== devicesSystem.INPUT_MODE.KEYBOARD_MOUSE,
      focusId: overlaysSystem.matchCanvasMenus.getFocus(),
    };
  }
  function matchCanvasRows() {
    const spec = rulesSystem.currentModeSpec(),
      final = matchSystem.matchState.status === 'ended';
    return scoresSystem.allCombatStats().map((p) => {
      const infection = identitySystem.samePlayerId(p.id, identitySystem.clientId)
        ? infectionSystem.localInfection
        : infectionSystem.infectionActorStates.get(p.id);
      return {
        ...p,
        infectionStats: infection?.[final ? 'infectionTotals' : 'infectionStats'],
        survivalMs: infection?.[final ? 'survivalTotalMs' : 'survivalMs'],
        color: relationshipColor(
          relationshipFor({
            self: identitySystem.samePlayerId(p.id, identitySystem.clientId),
            bot: p.bot,
            viewerTeam: sessionSystem.myTeam,
            actorTeam: p.team,
            teamBased: spec.teamBased,
          }),
        ),
        teamLabel: spec.teamBased ? teamLabel(p.team) : '',
      };
    });
  }
  function matchCanvasSubtitle() {
    return matchScoreboardPresentation(matchSystem.matchState, {
      custom: matchSystem.matchCustom,
      rounds: INFECTION.rounds,
    }).subtitle;
  }
  function matchCanvasPointerDown(e) {
    if (!matchCanvasReady()) return false;
    if (e.button !== undefined && e.button !== 0) {
      e.preventDefault();
      return true;
    }
    const p = touchSystem.canvasPoint(e),
      owned = overlaysSystem.matchCanvasMenus.pointerDown({
        id: e.pointerId,
        button: e.button ?? 0,
        ...p,
      });
    if (owned) {
      e.preventDefault();
      overlaysSystem.matchCanvasPointers.add(e.pointerId);
      try {
        widgetsSystem.canvas.setPointerCapture(e.pointerId);
      } catch {}
      return true;
    }
    if (overlaysSystem.matchCanvasLayout.kind !== 'death') {
      e.preventDefault();
      return true;
    }
    return false;
  }
  function matchCanvasPointerMove(e) {
    if (!overlaysSystem.matchCanvasPointers.has(e.pointerId)) return false;
    e.preventDefault();
    if (!matchCanvasReady()) overlaysSystem.matchCanvasMenus.pointerCancel(e.pointerId);
    else
      overlaysSystem.matchCanvasMenus.pointerMove({
        id: e.pointerId,
        ...touchSystem.canvasPoint(e),
      });
    return true;
  }
  function matchCanvasPointerEnd(e) {
    if (!overlaysSystem.matchCanvasPointers.delete(e.pointerId)) return false;
    e.preventDefault();
    if (e.type === 'pointerup' && matchCanvasReady())
      overlaysSystem.matchCanvasMenus.pointerUp({
        id: e.pointerId,
        ...touchSystem.canvasPoint(e),
      });
    else overlaysSystem.matchCanvasMenus.pointerCancel(e.pointerId);
    try {
      if (widgetsSystem.canvas.hasPointerCapture(e.pointerId))
        widgetsSystem.canvas.releasePointerCapture(e.pointerId);
    } catch {}
    return true;
  }
  function matchCanvasHandleKey(e) {
    if (!matchCanvasReady()) return false;
    if (overlaysSystem.matchCanvasLayout.kind === 'replay') return false;
    const supported = [
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Enter',
      'Space',
      'Escape',
      'PageUp',
      'PageDown',
      'Home',
      'End',
    ];
    if (!supported.includes(e.code)) {
      if (
        overlaysSystem.matchCanvasLayout.kind === 'shop' &&
        [
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'ShiftLeft',
          'ShiftRight',
          'KeyC',
          'KeyR',
          'KeyQ',
          'KeyB',
          'KeyV',
          'KeyF',
          'KeyG',
          'KeyH',
        ].includes(e.code)
      ) {
        e.preventDefault();
        return true;
      }
      return false;
    }
    e.preventDefault();
    if (!(e.repeat && ['Enter', 'Space', 'Escape'].includes(e.code)))
      overlaysSystem.matchCanvasMenus.key(e.code);
    return true;
  }
  function matchCanvasHandleController(pressed, dt) {
    if (!matchCanvasReady()) return false;
    if (
      controllerNavigationSystem.controllerScoreboardHeld &&
      !scoreboardButton(devicesSystem.gamepadFrame.physicalHeld)
    ) {
      controllerNavigationSystem.controllerScoreboardHeld = false;
      scoresSystem.scoreboardOpen = false;
      hudSystem.invalidate();
      return true;
    }
    if (scoreboardButton(pressed) && !scoresSystem.scoreboardOpen) {
      controllerNavigationSystem.controllerScoreboardHeld = true;
      scoresSystem.scoreboardOpen = true;
      scoresSystem.scoreboardPage = 0;
      hudSystem.invalidate();
      return true;
    }
    if (overlaysSystem.matchCanvasLayout.kind === 'death' && overlaysSystem.matchCanvasLayout.loadout && pressed[GAMEPAD_BUTTON.Y]) {
      infectionSystem.openInfectionArmory();
      return true;
    }
    if (overlaysSystem.matchCanvasLayout.kind === 'shop' && pressed[GAMEPAD_BUTTON.X]) {
      infectionSystem.buyInfectionItem(infectionSystem.infectionShopIndex);
      return true;
    }
    const nav = controllerNavigationSystem.controllerUiDirection(pressed);
    overlaysSystem.matchCanvasMenus.gamepad({
      A: pressed[GAMEPAD_BUTTON.A],
      B: pressed[GAMEPAD_BUTTON.B],
      LB: pressed[GAMEPAD_BUTTON.LB],
      RB: pressed[GAMEPAD_BUTTON.RB],
      UP: nav?.dy < 0,
      DOWN: nav?.dy > 0,
      LEFT: nav?.dx < 0,
      RIGHT: nav?.dx > 0,
      scrollY: devicesSystem.gamepadFrame.lookY,
      dt,
    });
    devicesSystem.clearControllerGameplayInput();
    return true;
  }
  function drawKillstreakPanel(c, r) {
    if (!r) return;
    const equipped = displayedKillstreaks(gearSystem.killstreakSelection, rewardsSystem.killstreakStatus.bonus, rewardsSystem.killstreakStatus.available);
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const hp = Math.max(0, Math.min(100, Math.ceil(playerSystem.hp)));
    const tone = hp < 30 ? '#ff7769' : hp < 60 ? '#ffcb73' : tuningSystem.HUD_ACCENT;
    reticleSystem.roundRect(c, r.x, r.y + 2, r.w, r.h - 2, 6, 'rgba(9,16,22,.72)', 'rgba(240,245,255,.2)');
    c.font = '900 11px system-ui';
    c.fillStyle = '#fff';
    c.fillText(hp, r.x + 27, r.y + 13);
    c.fillStyle = tone;
    c.fillRect(r.x + 6, r.y + 12, 8, 2);
    c.fillRect(r.x + 9, r.y + 9, 2, 8);
    const width = (r.w - 48) / 5;
    for (let i = 0; i < 5; i++) {
      c.fillStyle = 'rgba(255,255,255,.19)';
      c.fillRect(r.x + 42 + i * width, r.y + 10, width - 2, 5);
      c.fillStyle = tone;
      c.fillRect(r.x + 42 + i * width, r.y + 10, (width - 2) * Math.max(0, Math.min(1, hp / 20 - i)), 5);
    }
    const controller = devicesSystem.controllerInputActive(),
      readyCount = equipped.filter(kind => rewardsSystem.killstreakStatus.available.includes(kind)).length;
    c.font = '800 10px system-ui';
    if(equipped.length>r.slots.length)reticleSystem.roundRect(c,r.x+r.w-44,r.y-44,44,44,6,'rgba(9,16,22,.72)','rgba(183,255,190,.65)');
    equipped.forEach((kind, index) => {
      const slot = r.slots[index] || {x:r.x+r.w-44,y:r.y-44,w:44,h:44},
        ready = rewardsSystem.killstreakStatus.available.includes(kind),
        selected = ready && rewardsSystem.killstreakSelected === kind;
      const label =
        kind === 'lightning'
          ? 'LGT'
          : kind === 'asteroids'
            ? 'AST'
            : kind === 'earthquake'
              ? 'EQ'
              : kind === 'solarnuke'
                ? 'NUKE'
                : kind === 'resupply'
                  ? 'SUP'
                  : kind === 'recon' ? 'REC' : KILLSTREAK_SPECS[kind].short;
      const x = slot.x + slot.w / 2,
        bottom = slot.y + slot.h;
      const spent = !ready && rewardsSystem.killstreakStatus.earned.includes(kind);
      const progress = Math.min(
        1,
        (rewardsSystem.killstreakStatus.streak || 0) / KILLSTREAK_SPECS[kind].kills,
      );
      if (ready) {
        c.fillStyle = tuningSystem.HUD_ACCENT;
        c.fillRect(x - 19, bottom - 22, 38, 19);
      } else {
        c.fillStyle = 'rgba(255,255,255,.16)';
        c.fillRect(x - 16, bottom - 6, 32, 2);
        c.fillStyle = tuningSystem.HUD_ACCENT;
        c.fillRect(x - 16, bottom - 6, 32 * (spent ? 0 : progress), 2);
      }
      c.fillStyle = ready ? '#111820' : '#d2d8de';
      c.fillText(ready ? label : spent ? label + ' ✓' : label + ' ' + Math.max(0, KILLSTREAK_SPECS[kind].kills - (rewardsSystem.killstreakStatus.streak || 0)), x, bottom - 13, 40);
      if (selected) {
        if (controller) {
          // Draw small chevrons inside the selected reward, without growing its footprint.
          c.strokeStyle = 'rgba(15,24,32,.9)';
          c.lineWidth = 1.25;
          c.lineJoin = 'round';
          const chevron = (cx, cy, dx, dy) => {
            c.beginPath();
            c.moveTo(cx - dx*2 - dy*2, cy - dy*2 + dx*2);
            c.lineTo(cx + dx*2, cy + dy*2);
            c.lineTo(cx - dx*2 + dy*2, cy - dy*2 - dx*2);
            c.stroke();
          };
          chevron(x, bottom - 6, 0, 1);
          if (readyCount > 1) {
            chevron(x - 15, bottom - 6, -1, 0);
            chevron(x + 15, bottom - 6, 1, 0);
          }
        } else c.fillRect(x - 10, bottom - 6, 20, 2);
      }
    });
    c.restore();
  }
  function drawKillstreakTargetingPlayers(c, r) {
    const limit = minimapSystem.minimapWorldLimit(),
      toX = (x) => r.x + (x / limit + 1) * 0.5 * r.w,
      toY = (z) => r.y + (z / limit + 1) * 0.5 * r.h,
      teamBased = rulesSystem.currentModeSpec().teamBased,
      now = performance.now(),
      pulse = 0.5 + 0.5 * Math.sin(now * 0.008),
      targetRadius = Math.max(
        4,
        Number(KILLSTREAK_SPECS[rewardsSystem.killstreakTargeting?.kind]?.targetRadius) || 11,
      ),
      inside = [];
    for (const rmt of actorsSystem.remotes.values()) {
      if ((Number(rmt.hp) || 0) <= 0) continue;
      const friendly = teamBased && rulesSystem.modeFriendly(rmt.team),
        enemy = !friendly,
        x = toX(rmt.group.position.x),
        y = toY(rmt.group.position.z),
        distance = Math.hypot(
          rmt.group.position.x - rewardsSystem.killstreakTargeting.x,
          rmt.group.position.z - rewardsSystem.killstreakTargeting.z,
        );
      if (enemy && distance <= targetRadius) inside.push(rmt);
      c.save();
      c.translate(x, y);
      if (enemy) {
        c.rotate(Math.PI / 4);
        c.fillStyle = '#ff493f';
        c.fillRect(-4.8, -4.8, 9.6, 9.6);
        c.strokeStyle = `rgba(255,230,220,${0.72 + 0.28 * pulse})`;
        c.lineWidth = 1.4;
        c.strokeRect(-6.2, -6.2, 12.4, 12.4);
      } else {
        c.beginPath();
        c.moveTo(0, -5.8);
        c.lineTo(4.6, 4.6);
        c.lineTo(0, 2.7);
        c.lineTo(-4.6, 4.6);
        c.closePath();
        c.fillStyle = relationshipColor(rulesSystem.gameplayRelation(rmt.team, rmt.bot));
        c.fill();
        c.strokeStyle = '#dff4ff';
        c.lineWidth = 1;
        c.stroke();
      }
      c.restore();
    }
    if (movementSystem.position) {
      const x = toX(movementSystem.position.x),
        y = toY(movementSystem.position.z);
      c.save();
      c.translate(x, y);
      c.rotate(-playerSystem.yaw);
      c.beginPath();
      c.moveTo(0, -6.6);
      c.lineTo(5, 5.2);
      c.lineTo(0, 3);
      c.lineTo(-5, 5.2);
      c.closePath();
      c.fillStyle = rulesSystem.localDisplayColor();
      c.fill();
      c.strokeStyle = '#ffffff';
      c.lineWidth = 1.3;
      c.stroke();
      c.restore();
    }
    return inside.length;
  }
  // Draw only the temporary friendly team's curse marks over scenery.
  function shadowMarks(c,w,h,cam,aerial=false){
    if(!cam||(!aerial&&!rewardsSystem.veils.size))return;
    const point=cam.position.clone(),now=matchSystem.serverNow();
    c.save();
    for(const [id,r] of actorsSystem.remotes){
      if(r.hp<=0)continue;
      const v=rewardsSystem.veils.get(id),ally=rulesSystem.modeFriendly(r.team);
      const tagged=!ally&&v?.until>now&&(v.ownerId===identitySystem.clientId||rulesSystem.modeFriendly(v.ownerTeam));
      if(!tagged&&!aerial)continue;
      const p=r.group.position;
      point.set(p.x,p.y+1,p.z).project(cam);
      if(point.z>1||point.z<0||Math.abs(point.x)>1||Math.abs(point.y)>1)continue;
      const x=(1+point.x)*w/2,y=(1-point.y)*h/2;
      const size=Math.max(7,Math.min(aerial?17:32,h*.58/cam.position.distanceTo(p)));
      c.save();c.translate(x,y);
      c.strokeStyle=ally?'#66bfff':'#ff625a';c.lineWidth=1.6;
      if(tagged){
        c.scale(size/10,size/10);c.lineWidth=1.2;c.fillStyle='#ef5049ce';c.strokeStyle='#ffd5c6';
        c.beginPath();c.arc(0,-8,2.35,0,Math.PI*2);c.fill();c.stroke();
        c.beginPath();c.moveTo(-4,-4);c.lineTo(4,-4);c.lineTo(6,2);c.lineTo(4,3);c.lineTo(3,0);
        c.lineTo(3,10);c.lineTo(1,10);c.lineTo(0,4);c.lineTo(-1,10);c.lineTo(-3,10);
        c.lineTo(-3,0);c.lineTo(-4,3);c.lineTo(-6,2);c.closePath();c.fill();c.stroke();
      }else{
        for(const i of [-1,1])for(const j of [-1,1]){
          c.beginPath();c.moveTo(i*size*.45,j*size);c.lineTo(i*size,j*size);c.lineTo(i*size,j*size*.45);c.stroke();
        }
      }
      c.restore();
    }
    c.restore();
  }
  function drawShadow(c,w,h,t){
    const srv=matchSystem.serverNow(),cam=t.cam;
    c.save();c.textBaseline='middle';
    const shade=c.createRadialGradient(w*.5,h*.5,h*.27,w*.5,h*.5,Math.hypot(w,h)*.53);
    shade.addColorStop(0,'rgba(25,11,44,0)');shade.addColorStop(1,'rgba(13,7,23,.68)');
    c.fillStyle=shade;c.fillRect(0,0,w,h);
    const remaining=t.readyAt-srv;
    if(remaining>0||!cam){
      const seconds=Math.ceil(remaining/1000),progress=Math.max(0,1-remaining/N.arrival);
      c.fillStyle='#050811e6';c.fillRect(0,0,w,24);c.fillRect(0,h-60,w,60);
      c.fillStyle='#eeeaff';c.textAlign='left';c.font='900 18px system-ui';
      c.fillText('NULLIFIER',22,h-35);
      c.font='bold 11px monospace';c.fillStyle='#cbb2ff';
      c.fillText(remaining>2100?'SHADOW INBOUND':'LINKING VIEW',22,h-15);
      c.textAlign='right';c.fillText(cam?'CONTROL IN  0'+seconds:'LINKING',w-22,h-26);
      c.fillRect(0,h-61,cam?w*progress:0,2);
      c.restore();return;
    }
    shadowMarks(c,w,h,cam,true);
    const wait=Math.max(0,t.next-srv),sealed=rewardsSystem.veils.get(identitySystem.clientId)?.until-srv;
    c.shadowColor='#000';c.shadowBlur=3;c.font='bold 12px monospace';
    c.fillStyle='#eefaff';c.textAlign='left';c.fillText('NULLIFIER   /   IR',26,30);
    c.textAlign='right';c.fillText('00:'+String(Math.max(0,Math.ceil((t.endsAt-srv)/1000))).padStart(2,'0'),w-26,30);
    for(const x of [16,w-16]){
      const sign=x===16?1:-1;
      c.fillRect(x,15,sign*25,2);c.fillRect(x,15,2,25);
      c.fillRect(x,h-16,sign*25,2);c.fillRect(x,h-39,2,25);
    }
    c.fillStyle='#ffffff44';c.fillRect(w/2-49,26,98,3);
    c.fillStyle='#d0aeff';c.fillRect(w/2-49,26,98*Math.max(0,1-wait/N.interval),3);
    if(cam){
      const p=cam.position.clone().set(t.wx,mapsSystem.terrainHeight(t.wx,t.wz),t.wz).project(cam);
      const x=(1+p.x)*w/2,y=(1-p.y)*h/2;
      c.fillStyle=wait?'#c79aff':'#fff';c.shadowColor='#130b21';c.shadowBlur=3;
      for(const i of [-1,1]){c.fillRect(x+i*12-4,y-1,8,2);c.fillRect(x-1,y+i*12-4,2,8);}
      c.textAlign='center';c.font='bold 11px system-ui';
      if(sealed>0||t.count&&srv-t.castAt<850||!t.castAt)c.fillText(sealed>0?'NULLIFIED':t.count?t.count+' TAGGED':'CAST SHADOW',x,y+28);
    }
    c.restore();
  }
  function drawKillstreakTargeting(c, w, h) {
    if (!rewardsSystem.killstreakTargeting) return;
    const wormState=rewardsSystem.killstreakTargeting;
    if(wormState.kind==='nullifier'){
      drawShadow(c,w,h,wormState);
      if(!wormState.cam||wormState.readyAt>matchSystem.serverNow())return;
      if(devicesSystem.touchGameplayControlsVisible())reticleSystem.drawTouchControls(c,hudSystem.hudLayout||hudSystem.computeHudLayout(),performance.now(),'devourer');
      return;
    }
    if(wormState.devourerId||wormState.pendingWorm){
      if(wormState.devourerId){
        const quiet=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        const pulse=quiet?.48:.5+.5*Math.sin(performance.now()*.0022);
        const radius=Math.hypot(w,h)/2;
        c.save();const haze=c.createRadialGradient(w/2,h/2,radius*(.37-.045*pulse),w/2,h/2,radius);
        haze.addColorStop(0,'rgba(0,0,0,0)');haze.addColorStop(.63,`rgba(35,28,23,${.055+.045*pulse})`);
        haze.addColorStop(.85,`rgba(12,10,10,${.25+.12*pulse})`);haze.addColorStop(1,`rgba(0,0,0,${.59+.15*pulse})`);
        c.fillStyle=haze;c.fillRect(0,0,w,h);c.restore();
      }
      const layout=drawMatchTarget(c,{...matchCanvasOptions(),devourer:{
        pending:wormState.pendingWorm,remaining:Math.max(0,Math.ceil((wormState.endsAt-matchSystem.serverNow())/1000))||0,
        swallowed:wormState.swallowed||0,attack:wormState.attack,sense:wormState.sense,viewYaw:wormState.senseYaw??wormState.viewYaw}});
      if(devicesSystem.touchGameplayControlsVisible()){c.save();c.globalAlpha*=settingsSystem.playerSettings.touchOpacity??1;reticleSystem.drawTouchControls(c,hudSystem.hudLayout||hudSystem.computeHudLayout(),performance.now(),'devourer');c.restore();}
      rewardsSystem.killstreakTargetRect=rewardsSystem.killstreakTargetConfirmRect=null;
      rewardsSystem.killstreakTargetCancelRect=layout.cancel;
      return;
    }
    const spec = KILLSTREAK_SPECS[rewardsSystem.killstreakTargeting.kind] || KILLSTREAK_SPECS.asteroids,
      targetRadius = Math.max(4, Number(spec.targetRadius) || 11),
      enemies = [...actorsSystem.remotes.values()].filter(
        (r) =>
          (Number(r.hp) || 0) > 0 &&
          !(rulesSystem.currentModeSpec().teamBased && rulesSystem.modeFriendly(r.team)) &&
          Math.hypot(
            r.group.position.x - rewardsSystem.killstreakTargeting.x,
            r.group.position.z - rewardsSystem.killstreakTargeting.z,
          ) <= targetRadius,
      ).length;
    const layout = drawMatchTarget(c, {
        ...matchCanvasOptions(),
        title: spec.name,
        chosen: rewardsSystem.killstreakTargeting.chosen,
        quickDeploy: rewardsSystem.killstreakTargeting.quickDeploy,
        enemies,
      }),
      r = layout.map,
      { x, y } = r,
      size = r.w;
    rewardsSystem.killstreakTargetRect = r;
    rewardsSystem.killstreakTargetConfirmRect = layout.confirm;
    rewardsSystem.killstreakTargetCancelRect = layout.cancel;
    c.save();
    c.beginPath();
    c.rect(x, y, size, size);
    c.clip();
    c.drawImage(minimapSystem.getMinimapStatic(768, 768, mapsSystem.currentMapId), x, y, size, size);
    c.fillStyle = 'rgba(255,64,30,.055)';
    c.fillRect(x, y, size, size);
    drawKillstreakTargetingPlayers(c, r);
    const limit = minimapSystem.minimapWorldLimit(),
      tx = x + (rewardsSystem.killstreakTargeting.x / limit + 1) * 0.5 * size,
      ty = y + (rewardsSystem.killstreakTargeting.z / limit + 1) * 0.5 * size,
      scatter = (targetRadius / (limit * 2)) * size;
    c.fillStyle = 'rgba(255,95,50,.20)';
    c.strokeStyle = '#ff6f45';
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(tx, ty, scatter, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.strokeStyle = 'rgba(255,210,180,.88)';
    c.lineWidth = 1.2;
    c.setLineDash([4, 4]);
    c.beginPath();
    c.arc(tx, ty, Math.max(1, scatter - 4), 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.moveTo(tx - 12, ty);
    c.lineTo(tx + 12, ty);
    c.moveTo(tx, ty - 12);
    c.lineTo(tx, ty + 12);
    c.stroke();
    c.restore();
  }
  function drawCustomMatchLabel(c, L) {
    if (!matchSystem.matchCustom) return;
    c.save();
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.font = '750 10px system-ui';
    c.fillStyle = '#e8c38b';
    c.fillText('CUSTOM MATCH', L.kill.x, L.kill.y - 9);
    c.restore();
  }
  function drawHud(now) {
    if(playerSystem.hp<=0)rewardsSystem.supplyClaimRect=null;
    const prompt = replaysSystem.replayPresentation?.() && (devicesSystem.controllerInputActive() ? "controller" : devicesSystem.activeInputMode);
    if (prompt !== overlaysSystem.replayControllerHint) {
      overlaysSystem.replayControllerHint = prompt;
      hudSystem.invalidate();
    }
    const scopeAmount = opticsSystem.activeScopeMaskAmount(),
      scoped = scopeAmount > 0.002,
      scopeAnimating = scoped && scopeAmount < 0.998;
    if (!hudSystem.beginDraw(now, scoped, scopeAnimating)) return;
    if (!hudSystem.hudLayout) hudSystem.hudLayout = hudSystem.computeHudLayout();
    const c = hudSystem.hudCtx,
      s = hudSystem.hudScale,
      w = hudSystem.viewW,
      h = hudSystem.viewH,
      L = hudSystem.hudLayout,
      toast = feedbackSystem.activeToast(now);
    c.setTransform(s, 0, 0, s, 0, 0);
    c.clearRect(0, 0, w, h);
    c.textBaseline = 'middle';
    if (replaysSystem.replayPlayback) {
      replaysSystem.drawReplayHud(c, w, h);
      hudSystem.hudTexture.needsUpdate = true;
      return;
    }
    if (replaysSystem.replayPresentation?.()) {
      replaysSystem.drawReplayPendingHud(c, w, h);
      hudSystem.hudTexture.needsUpdate = true;
      return;
    }
    rewardEffectsSystem.drawKillstreakEnvironmentOverlay(c, w, h, now);
    if (now < playerSystem.flashUntil) {
      const a =
        now < playerSystem.flashPeakUntil
          ? 1
          : Math.max(
              0,
              (playerSystem.flashUntil - now) /
                Math.max(1, playerSystem.flashUntil - playerSystem.flashPeakUntil),
            );
      c.fillStyle = `rgba(255,255,255,${Math.min(0.96, a * 0.92)})`;
      c.fillRect(0, 0, w, h);
    }
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (!avatarsSystem?.reduceMotion?.matches && playerSystem.returnAt && now-playerSystem.returnAt<200 && playerSystem.hp>0) {
      c.fillStyle='rgba(12,30,40,'+(.25*(1-Math.max(0,now-playerSystem.returnAt)/200)**2)+')';
      c.fillRect(0,0,w,h);
    }
    const missingHealth = Math.max(
        0,
        Math.min(1, (infectionSystem.localMaxHp - playerSystem.hp) / infectionSystem.localMaxHp),
      ),
      hurtPulse = now < feedbackSystem.hurtUntil ? Math.max(0, (feedbackSystem.hurtUntil - now) / 700) : 0,
      damageAlpha = Math.min(0.82, missingHealth * 0.58 + hurtPulse * 0.38);
    if (playerSystem.hp>0 && damageAlpha > 0.01) {
      const g = c.createRadialGradient(
        w / 2,
        h / 2,
        Math.min(w, h) * 0.1,
        w / 2,
        h / 2,
        Math.max(w, h) * 0.72,
      );
      g.addColorStop(0, 'rgba(255,18,40,0)');
      g.addColorStop(0.58, `rgba(255,18,40,${damageAlpha * 0.12})`);
      g.addColorStop(0.82, `rgba(185,0,22,${damageAlpha * 0.42})`);
      g.addColorStop(1, `rgba(125,0,16,${damageAlpha})`);
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
    if (playerSystem.hp>0) feedbackSystem.drawBloodSplatter(c, w, h, now, missingHealth);
    if (scoresSystem.scoreboardOpen) {
      scoresSystem.drawScoreboard(c, L);
      hudSystem.drawNetworkDiagnostics(c, w, h);
      hudSystem.hudTexture.needsUpdate = true;
      return;
    }
    if (infectionSystem.infectionBuying()) {
      scoresSystem.drawInfectionShop(c, w, h);
      hudSystem.hudTexture.needsUpdate = true;
      return;
    }
    if (!matchAllowsMovement(matchSystem.matchState)) {
      scoresSystem.drawMatchStatus(c, w, h);
      if (identitySystem.isTouch && touchSystem.phaseMenuVisible()) {
        const r=L.phaseScores;
        c.save();
        reticleSystem.roundRect(c,r.x+4,r.y+4,r.w-8,r.h-8,10,'rgba(7,14,20,.64)',tuningSystem.HUD_LINE);
        c.fillStyle='#e7eef2';
        for(let i=0;i<3;i++){
          c.fillRect(r.x+15,r.y+15+i*6,3,2);
          c.fillRect(r.x+21,r.y+15+i*6,14,2);
        }
        c.restore();
        reticleSystem.drawMenuButton(c, L.phaseMenu);
      }
      hudSystem.drawNetworkDiagnostics(c, w, h);
      hudSystem.hudTexture.needsUpdate = true;
      return;
    }
    if (playerSystem.hp <= 0) {
      drawDeathScreen(c, L, w, h, now);
      hudSystem.drawNetworkDiagnostics(c, w, h);
      hudSystem.hudTexture.needsUpdate = true;
      return;
    }
    if(rewardsSystem.killstreakTargeting?.devourerId||rewardsSystem.killstreakTargeting?.pendingWorm){drawKillstreakTargeting(c,w,h);scoresSystem.drawAnnouncer(c,L,now);hudSystem.drawConnectionReadout(c,L,now,{worm:true});hudSystem.hudTexture.needsUpdate=true;return;}
    shadowMarks(c,w,h,graphicsSystem.camera);
    if (hudSystem.combatOverviewVisible(scopeAmount)) {
      minimapSystem.drawKillFeed(
        c,
        benchmarkSystem.benchmark.active
          ? {
              ...L.kill,
              y: L.kill.y + 23,
            }
          : L.kill,
        now,
      );
      minimapSystem.drawMiniMap(c, L.map);
      scoresSystem.drawTeamBar(c, L.team);
      scoresSystem.drawTeamIndicator(c, L.teamIndicator);
      drawCustomMatchLabel(c, L);
      if (rulesSystem.currentGameMode() !== 'infection') drawKillstreakPanel(c, L.streak);
    }
    if (scoped) {
      reticleSystem.drawScopeMask(c, w, h, scopeAmount);
      reticleSystem.drawThermalOptic(c, w, h, opticsSystem.thermalOpticAmount());
    }
    reticleSystem.drawMenuButton(c, L.menu);
    scoresSystem.drawAmmo(c, L.ammo);
    scoresSystem.drawInfectionShop(c, w, h);
    feedbackSystem.drawDamageIndicators(c, w, h, now);
    chatSystem.drawChatFeed(c, L, w, h, now);
    if (identitySystem.isTouch) chatSystem.drawChatButton(c, L.chat);
    if (chatSystem.chatOpen) scoresSystem.activeAnnouncer(now);
    else scoresSystem.drawAnnouncer(c, L, now);
    if (devicesSystem.touchGameplayControlsVisible()) {
      c.save();
      c.globalAlpha *= settingsSystem.playerSettings.touchOpacity ?? 1;
      reticleSystem.drawTouchControls(c, L, now);
      c.restore();
    }
    const supply=rewardEffectsSystem?.nearbySupply?.();
    rewardsSystem.supplyClaimRect=null;
    if(supply && !chatSystem.chatOpen && !scoresSystem.scoreboardOpen && !rewardsSystem.killstreakTargeting){
      const tw=184,th=42,tx=(w-tw)/2,ty=Math.min(h-th-70,h*.68);
      const p=Math.max(0,Math.min(1,supply.claimProgress||0));
      reticleSystem.roundRect(c,tx,ty,tw,th,7,'rgba(9,16,22,.88)','rgba(183,255,190,.8)');
      c.fillStyle='#baffbd';c.fillRect(tx+4,ty+th-5,(tw-8)*p,3);
      c.fillStyle='#fff';c.textAlign='center';c.font='800 12px system-ui';
      c.fillText(devicesSystem.controllerInputActive()?'HOLD X · CLAIM':devicesSystem.touchGameplayControlsVisible()?'HOLD TO CLAIM':'HOLD E · CLAIM',tx+tw/2,ty+16);
      c.font='600 10px system-ui';c.fillText(KILLSTREAK_SPECS[supply.reward]?.name||'SUPPLY DROP',tx+tw/2,ty+29);
      rewardsSystem.supplyClaimRect={x:tx,y:ty,w:tw,h:th};
    }
    feedbackSystem.drawActionFeedback(c, L, now);
    if (toast) {
      c.font = '800 11px system-ui';
      const toastLabel = chatSystem.clipHudText(c, toast.text, Math.max(70, L.notice.w - 20)),
        tw = Math.min(L.notice.w, c.measureText(toastLabel).width + 24),
        tx = L.notice.x + (L.notice.w - tw) / 2,
        ty = L.notice.y;
      reticleSystem.roundRect(c, tx, ty, tw, L.notice.h, 8, tuningSystem.HUD_SURFACE, tuningSystem.HUD_LINE);
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.fillText(toastLabel, tx + tw / 2, ty + L.notice.h / 2);
    }
    const hitActive = now < feedbackSystem.hitUntil,
      headshotHit = now < feedbackSystem.headshotUntil,
      scopeReticle = opticsSystem.activeScopeReticleAmount();
    if (scopeReticle > 0.002) {
      reticleSystem.drawScopeReticle(c, w, h, hitActive, headshotHit, scopeReticle);
      reticleSystem.drawSniperBreathMeter(c, w, h);
    } else
      reticleSystem.drawWeaponCrosshair(
        c,
        w / 2,
        h / 2,
        playerSystem.currentWeapon,
        hitActive,
        opticsSystem.adsBlend,
        headshotHit,
      );
    if(playerSystem.currentWeapon==='soccerBall'&&playerSystem.hp>0&&lifecycleSystem.shell.canPlay){
      const lock=hudSystem.soccerLock,cx=w/2,cy=h/2,r=Math.min(h*.45,hudSystem.soccerLockRadius||h*.19);
      c.save();c.strokeStyle=lock?'#8dffb4':'#ffffff80';c.lineWidth=1.6;
      c.beginPath();for(let i=0;i<4;i++){const a=i*Math.PI/2+.22;c.arc(cx,cy,r,a,a+.20);}c.stroke();
      if(lock){
        const x=(lock.x+1)*w/2,y=(1-lock.y)*h/2;
        c.strokeStyle=lock.hidden?'#8ee2ff':'#8dffb4';c.lineWidth=2;c.beginPath();c.moveTo(x-9,y);c.lineTo(x,y-9);c.lineTo(x+9,y);c.lineTo(x,y+9);c.closePath();c.stroke();
        c.textAlign='center';c.font='700 11px system-ui';c.fillStyle=c.strokeStyle;c.fillText(lock.hidden?(loadoutSystem.attachmentsForWeapon('soccerBall')?.foot==='cristianoFoot'?'COVER LOCK':'EDGE LOCK'):'TARGET LOCK',cx,Math.min(h-30,cy+r+17));
      }
      c.restore();
    }
    if (!identitySystem.isTouch && (devicesSystem.mouseCaptureRequired() || (devicesSystem.activeInputMode === devicesSystem.INPUT_MODE.CONTROLLER && !devicesSystem.gamepadFrame.connected))
      && lifecycleSystem.shell.canPlay && matchAllowsMovement(matchSystem.matchState)
      && !lifecycleSystem.playerPointerLocked() && !chatSystem.chatOpen) {
      const hint=devicesSystem.mouseCaptureRequired()?'CLICK GAME TO CAPTURE MOUSE':'PRESS A BUTTON TO CONNECT CONTROLLER';
      c.save();
      c.font='750 12px system-ui'; c.textAlign='center';
      const bw=Math.min(w-16,c.measureText(hint).width+28), bx=(w-bw)/2, by=h/2+42;
      reticleSystem.roundRect(c,bx,by,bw,32,7,tuningSystem.HUD_SURFACE,tuningSystem.HUD_LINE);
      c.fillStyle='#fff'; c.fillText(hint,w/2,by+16); c.restore();
    }
    if (hitActive) reticleSystem.drawHitConfirm(c, w / 2, h / 2, now);
    if (rewardsSystem.killstreakTargeting) drawKillstreakTargeting(c, w, h);
    if(rewardsSystem.veiled?.()&&playerSystem.hp>0&&!replaysSystem.replayPlayback){
      const left=rewardsSystem.veils.get(identitySystem.clientId).until-matchSystem.serverNow();
      c.save();c.fillStyle='#171225ee';c.fillRect(w/2-92,h*.21-12,184,24);
      c.textAlign='center';c.textBaseline='middle';c.fillStyle='#e5caff';c.font='bold 12px system-ui';
      c.fillText('NULLIFIED   /   '+Math.ceil(left/1000)+'s   ·   EVADE',w/2,h*.21);c.restore();
    }
    hudSystem.drawConnectionReadout(c,L,now);
    hudSystem.drawNetworkDiagnostics(c, w, h);
    if (benchmarkSystem.benchmark.active && !chatSystem.chatOpen && !rewardsSystem.killstreakTargeting)
      drawBenchmarkHud(
        c,
        benchmarkSystem.benchmark.active,
        L.kill.x,
        tuningSystem.NET_DIAG_URL_ENABLED ? 92 : L.kill.y,
      );
    hudSystem.hudTexture.needsUpdate = true;
  }
  function drawDeathScreen(c, L, w, h, now) {
    c.fillStyle = 'rgba(8,17,27,.29)';
    c.fillRect(0, 0, w, h);
    scoresSystem.drawTeamBar(c, L.team);
    minimapSystem.drawMiniMap(c, L.map);
    reticleSystem.drawMenuButton(c, L.menu);
    const coop = !!rulesSystem.currentModeSpec().cooperative,
      total =
        rulesSystem.currentGameMode() === 'infection'
          ? INFECTION.respawnMs
          : Math.max(500, Number(rulesSystem.worldSettings.combat.respawnMs) || 3000),
      remain = Math.max(0, playerSystem.wastedUntil - matchSystem.serverNow()),
      progress = Math.max(0, Math.min(1, 1 - remain / total)),
      details = [];
    if (playerSystem.fall) details.push(playerSystem.fall.label);
    if (opticsSystem.lastWastedWeapon) details.push(scoresSystem.weaponLabel(opticsSystem.lastWastedWeapon));
    if (opticsSystem.lastWastedHeadshot) details.push('HEADSHOT');
    if (opticsSystem.lastWastedDistance >= 1) details.push(`${opticsSystem.lastWastedDistance.toFixed(1)} m`);
    const classId = gearSystem.pendingClassId || gearSystem.activeClassId,
      classInfo = loadoutClassById(gearSystem.loadoutClasses, classId, loadoutSystem.selectedLoadout()),
      infection = rulesSystem.currentGameMode() === 'infection';
    setMatchCanvasLayout(
      drawMatchDeath(c, {
        ...matchCanvasOptions(),
        attacker: opticsSystem.lastWastedBy,
        detail: details.join(' · '),
        nextLoadout: infection
          ? infectionClass(infectionSystem.localInfection.infectionNextClass).label
          : String(classInfo?.name || 'CLASS').toUpperCase(),
        progress: coop ? 0 : progress,
        status: playerSystem.replayDeathAt ? 'PREPARING REPLAY' : infection
          ? remain > 120
            ? `RESPAWN ${Math.max(1, Math.ceil(remain / 1000))}`
            : 'FINDING A SAFE SPAWN'
          : coop
            ? 'RETURNING NEXT WAVE'
            : remain > 120
              ? `RESPAWN ${Math.max(1, Math.ceil(remain / 1000))}`
              : 'RESPAWNING',
        allowLoadout: !playerSystem.replayDeathAt && infection && infectionSystem.localInfected,
        loadoutLabel: infection ? 'CHOOSE NEXT SPAWN CLASS' : '',
        backdrop: false,
      }),
    );

  }
  function drawFinalStandings(c, w, h, returnIn) {
    const footerLines = [
      ...(rulesSystem.currentGameMode() === 'infection'
        ? [
            `YOUR SURVIVAL ${matchSurvivalText(infectionSystem.localInfection.survivalTotalMs)} · ${infectionSystem.localCash} CREDITS`,
          ]
        : []),
      returnIn > 0 ? `LOBBY IN ${returnIn}s` : 'RETURNING TO LOBBY',
    ];
    const layout = setMatchCanvasLayout(
      drawMatchScoreboard(c, {
        ...matchCanvasOptions({
          final: true,
        }),
        rows: matchCanvasRows(),
        selfId: identitySystem.clientId,
        page: scoresSystem.scoreboardPage,
        kind: 'results',
        footerLines,
      }),
    );
    scoresSystem.scoreboardPage = layout.page;
    scoresSystem.scoreboardPanel = {
      ...layout.panel,
      ...layout,
    };
  }
  function createMatchMenus() {
    overlaysSystem.matchCanvasMenus = createMatchMenuController({
      onScroll(value, layout) {
        if (layout.kind === 'shop') overlaysSystem.matchCanvasShopScroll = value;
        else matchListOffset = value;
        hudSystem.invalidate();
      },
      onPage(value) {
        scoresSystem.scoreboardPage = value;
        hudSystem.invalidate();
      },
      onTab(direction, layout) {
        if (layout?.kind === 'shop') {
          const tabs = infectionSystem.infectionTabs();
          infectionSystem.setInfectionTab(
            tabs[
              (tabs.findIndex((t) => t.id === infectionSystem.infectionShopTab) + direction + tabs.length) %
                tabs.length
            ].id,
          );
        }
      },
      onFocus(id, layout) {
        if (layout?.kind === 'shop') {
          const row = layout.focusTargets.find((row) => row.id === id);
          if (Number.isInteger(row?.index)) infectionSystem.infectionShopIndex = row.index;
        }
        hudSystem.invalidate();
      },
      onAction(action, target) {
        if (!matchCanvasReady()) return;
        if (action === 'skip') replaysSystem.skipReplayPlayback();
        else if (action === 'shopTab') infectionSystem.setInfectionTab(target.tab);
        else if (action === 'buy') infectionSystem.buyInfectionItem(target.index);
        else if (action === 'loadout') {
          if (rulesSystem.currentGameMode() === 'infection') infectionSystem.openInfectionArmory();
          else loadoutSystem.openMatchLoadout();
        }
        hudSystem.invalidate();
      },
      onBack(layout) {
        if (layout.kind === 'scoreboard') {
          controllerNavigationSystem.controllerScoreboardHeld = false;
          scoresSystem.scoreboardOpen = false;
        } else if (layout.kind === 'shop') infectionSystem.closeInfectionSupply();
        else if (!['results', 'replay'].includes(layout.kind)) navigationSystem.openPause();
        hudSystem.invalidate();
      },
    });
  }
  Object.assign(overlaysSystem, {
    matchCanvasReady,
    setMatchCanvasLayout,
    setMatchCustomization,
    matchCanvasOptions,
    matchCanvasRows,
    matchCanvasSubtitle,
    matchCanvasPointerDown,
    matchCanvasPointerMove,
    matchCanvasPointerEnd,
    matchCanvasHandleKey,
    matchCanvasHandleController,
    drawHud,
    drawKillstreakPanel,
    drawFinalStandings,
    createMatchMenus,
  });
}
