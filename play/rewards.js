import {createAuthoredServerCollision} from '../authored-server-collision.js?v=4.14.125';
import {
  KILLSTREAK_SPECS, NULLIFIER as N,
  KILLSTREAK_SELECTION_COUNT,
  normalizeKillstreak,
  normalizeKillstreakSelection,
  displayedKillstreaks,
} from '../game-config.js?v=4.14.125';
import { matchAllowsCombat } from '../gameplay-phase.js?v=4.14.125';
import { GAMEPAD_BUTTON } from '../gamepad-input.js?v=4.14.125';
export function installRewardsSystem({
  widgetsSystem,
  graphicsSystem, mapsSystem,
  loadoutSystem,
  identitySystem,
  hudSystem,
  connectionSystem,
  gearSystem,
  matchSystem,
  playerSystem,
  movementSystem,
  scoresSystem,
  feedbackSystem,
  combatSystem,
  lobbySystem,
  rewardsSystem,
  devicesSystem,
  controllerSystem,
  minimapSystem,
  lifecycleSystem,
  touchSystem,
  equipmentSystem,
}) {
  rewardsSystem.veils=new Map();
  rewardsSystem.visibleVeil=(id,now)=>{
    const status=rewardsSystem.veils.get(id);
    return status&&now>=status.visibleAt&&now<status.until?status:null;
  };
  rewardsSystem.veiled=()=>matchSystem.serverNow()<(rewardsSystem.veils.get(identitySystem.clientId)?.until||0);
  rewardsSystem.killstreakSelected = '';
  rewardsSystem.killstreakTargeting = null;
  rewardsSystem.killstreakTargetRect = null;
  rewardsSystem.killstreakTargetConfirmRect = null;
  rewardsSystem.killstreakTargetCancelRect = null;
  rewardsSystem.killstreakControlUntil = 0;
  rewardsSystem.earthquakeControlUntil = 0;
  rewardsSystem.earthquakeControlSeed = 0;
  rewardsSystem.earthquakeControlStrength = 0;
  rewardsSystem.ufoLocalLift = 0;
  rewardsSystem.ufoLocalDeath = false;
  function normalizedKillstreakList(value, { unique = false } = {}) {
    const out = [];
    for (const raw of Array.isArray(value) ? value : []) {
      const id = normalizeKillstreak(raw);
      if (!id) continue;
      if (unique && out.includes(id)) continue;
      out.push(id);
      if (out.length >= 8) break;
    }
    return out;
  }
  function readyKillstreakKinds() {
    return displayedKillstreaks(gearSystem.killstreakSelection, rewardsSystem.killstreakStatus.bonus, rewardsSystem.killstreakStatus.available).filter((kind) =>
      rewardsSystem.killstreakStatus.available.includes(kind),
    );
  }
  function selectReadyKillstreak(preferred = '') {
    const ready = readyKillstreakKinds(),
      wanted = normalizeKillstreak(preferred);
    if (wanted && ready.includes(wanted)) rewardsSystem.killstreakSelected = wanted;
    else if (!ready.includes(rewardsSystem.killstreakSelected))
      rewardsSystem.killstreakSelected = ready[0] || '';
    hudSystem.invalidate();
    return rewardsSystem.killstreakSelected;
  }
  function killstreakKeyboardKey(kind) {
    const i = displayedKillstreaks(gearSystem.killstreakSelection, rewardsSystem.killstreakStatus.bonus, rewardsSystem.killstreakStatus.available).indexOf(normalizeKillstreak(kind));
    return i >= 0 && i < KILLSTREAK_SELECTION_COUNT + 1 ? String(i + 3) : '';
  }
  function applyKillstreakState(value = {}) {
    if (Array.isArray(value.selection)) {
      gearSystem.killstreakSelection = normalizeKillstreakSelection(value.selection);
      loadoutSystem.rememberKillstreakSelection(gearSystem.killstreakSelection);
      lobbySystem.lobbyKillstreakSyncPending = false;
      if (
        !lobbySystem.lobbyKillstreakDraft ||
        lobbySystem.lobbyKillstreakDraft.length === KILLSTREAK_SELECTION_COUNT
      )
        lobbySystem.lobbyKillstreakDraft = [...gearSystem.killstreakSelection];
    }
    const selected = new Set(gearSystem.killstreakSelection);
    const bonus = normalizeKillstreak(value.bonus);
    rewardsSystem.killstreakStatus = {
      bonus: bonus === 'resupply' ? '' : bonus,
      streak: Math.max(0, Math.floor(Number(value.streak) || 0)),
      available: normalizedKillstreakList(value.available).filter((kind) => selected.has(kind) || (kind === bonus && bonus !== 'resupply')),
      earned: normalizedKillstreakList(value.earned, {
        unique: true,
      }).filter((kind) => selected.has(kind)),
    };
    hudSystem.hudLayout=null;
    selectReadyKillstreak(rewardsSystem.killstreakSelected);
    for (const kind of normalizedKillstreakList(value.justEarned, {
      unique: true,
    }).filter((id) => selected.has(id))) {
      const spec = KILLSTREAK_SPECS[kind],
        key = killstreakKeyboardKey(kind);
      if (spec)
        scoresSystem.queueAnnouncer(
          `${spec.name} READY`,
          devicesSystem.controllerInputActive()
            ? '← / → SELECT · ↓ USE'
            : identitySystem.isTouch
              ? 'TAP STREAK TO USE'
              : `${spec.kills} KILL STREAK · ${key}`,
          1900,
          7,
        );
    }
    lobbySystem.renderLobbyKillstreakSetup();
    hudSystem.invalidate();
  }
  function resetKillstreakClientState({ clearRewards = true } = {}) {
    if (clearRewards)
      rewardsSystem.killstreakStatus = {
        streak: 0,
        available: [],
        earned: [],
      };
    else
      rewardsSystem.killstreakStatus = {
        ...rewardsSystem.killstreakStatus,
        streak: 0,
        earned: [],
      };
    rewardsSystem.killstreakSelected = '';
    rewardsSystem.killstreakTargeting = null;
    rewardsSystem.killstreakTargetRect = null;
    rewardsSystem.killstreakTargetConfirmRect = null;
    rewardsSystem.killstreakTargetCancelRect = null;
    rewardsSystem.killstreakControlUntil = 0;
    rewardsSystem.earthquakeControlUntil = 0;
    rewardsSystem.earthquakeControlSeed = 0;
    rewardsSystem.earthquakeControlStrength = 0;
    rewardsSystem.ufoLocalLift = 0;
    hudSystem.invalidate();
  }
  function cycleKillstreak(direction = 1) {
    const ready = readyKillstreakKinds();
    if (!ready.length) {
      feedbackSystem.showActionFeedback('NOT READY', 'streak');
      return false;
    }
    let index = ready.indexOf(rewardsSystem.killstreakSelected);
    if (index < 0) index = 0;
    else index = (index + (direction < 0 ? -1 : 1) + ready.length) % ready.length;
    rewardsSystem.killstreakSelected = ready[index];
    hudSystem.invalidate();
    return true;
  }
  function killstreakCanUse(kind) {
    const id = normalizeKillstreak(kind);
    return (
      !!id && (!rewardsSystem.veiled()||['recon','resupply'].includes(id)) &&
      !rewardsSystem.killstreakTargeting?.pendingWorm && !rewardsSystem.killstreakTargeting?.devourerId &&
      lifecycleSystem.shell.canPlay &&
      matchAllowsCombat(matchSystem.matchState) &&
      playerSystem.hp > 0 &&
      matchSystem.serverNow() >= rewardsSystem.killstreakControlUntil &&
      rewardsSystem.killstreakStatus.available.includes(id)
    );
  }
  let lastWormSteer=-Infinity;
  function finishDevourerControl(){
    if(!rewardsSystem.killstreakTargeting?.devourerId&&!rewardsSystem.killstreakTargeting?.pendingWorm)return;
    rewardsSystem.killstreakTargeting=null;
    rewardsSystem.killstreakTargetRect=rewardsSystem.killstreakTargetConfirmRect=rewardsSystem.killstreakTargetCancelRect=null;
    controllerSystem.resetControllerAimMotion();
    movementSystem.keys.clear();touchSystem?.resetTouchInput?.();
    hudSystem.invalidate();
    if(devicesSystem.mouseCaptureRequired?.()&&!lifecycleSystem.playerPointerLocked?.())feedbackSystem.showToast?.('CLICK GAME TO RESUME',{duration:1500,key:'worm-resume'});
  }
  function receiveDevourer(m){
    if(m.phase==='end'||m.phase==='destroyed'){if(rewardsSystem.killstreakTargeting?.devourerId===m.id)finishDevourerControl();return;}
    if(playerSystem.hp<=0)return;
    let t=rewardsSystem.killstreakTargeting;
    if(t?.devourerId!==m.id){
      if(m.phase!=='start')return;
      if(!t?.pendingWorm&&m.ownerId!==identitySystem.clientId)return;
      t=rewardsSystem.killstreakTargeting={kind:m.kind,startedAt:m.startedAt,devourerId:m.id,wx:Number(m.x)||0,wz:Number(m.z)||0,heading:Number(m.heading)||0,viewYaw:Number(m.heading)||0,viewPitch:m.kind==='nullifier' ? -.86 : .46,endsAt:m.endsAt,swallowed:0,sense:Array(12).fill(0),senseTarget:Array(12).fill(0)};
      lastWormSteer=-Infinity;controllerSystem.resetControllerAimMotion();
      movementSystem.keys.clear();touchSystem?.resetTouchInput?.();combatSystem.clearFireInput();
    }
    if(m.phase==='sense'){if(Array.isArray(m.levels)&&m.levels.length===12)t.senseTarget=m.levels.map(v=>Math.max(0,Math.min(1,Number(v)||0)));return;}
    if(m.kind==='nullifier'){t.health=m.health??t.health??N.health;t.readyAt=m.startedAt+N.arrival;t.next=m.next||t.next||t.readyAt;t.wy=m.y;}
    t.wx=Number(m.x)||0;t.wz=Number(m.z)||0;t.heading=Number(m.heading)||0;
    if(m.phase==='emerge'){t.pendingAttackUntil=0;}
    if(m.phase==='emerge'||m.phase==='move')t.attack=m.attack;
    if(Number.isFinite(m.swallowed))t.swallowed=m.swallowed;
    if(m.endsAt)t.endsAt=m.endsAt;
    hudSystem.invalidate();
  }
  function lookDevourer(dx,dy){
    const t=rewardsSystem.killstreakTargeting;if(!t?.devourerId)return;
    if(t.kind==='nullifier'&&t.readyAt>matchSystem.serverNow())return;
    t.viewYaw=Math.atan2(Math.sin(t.viewYaw-dx),Math.cos(t.viewYaw-dx));
    // Signed camera pitch, independent of terrain height and horizontal movement.
    t.viewPitch=t.kind==='nullifier'
      ?Math.max(-Math.PI/2,Math.min(1.28,t.viewPitch-dy))
      :Math.max(.18,Math.min(.95,t.viewPitch+dy));
  }
  let shadowMap,shadowScene;
  function shadowSurface(cam){
    const map=mapsSystem.worldGeometry;
    if(!cam||!map)return null;
    if(shadowMap!==map){shadowMap=map;shadowScene=createAuthoredServerCollision(map);}
    const o=cam.position,end=o.clone().set(0,0,1).unproject(cam);
    const u=shadowScene.segmentFirstWorldOcclusionT(o.x,o.y,o.z,end.x,end.y,end.z);
    if(u==null)return null;
    const point=o.clone().lerp(end,u);
    if(Math.max(Math.abs(point.x),Math.abs(point.z))>map.ARENA_LIMIT)return null;
    return {x:point.x,z:point.z,surfaceY:point.y};
  }
  function attackDevourer(){
    const t=rewardsSystem.killstreakTargeting;
    if(!t?.devourerId||performance.now()<(t.pendingAttackUntil||0))return false;
    if(rewardsSystem.veiled()||t.kind==='nullifier'&&matchSystem.serverNow()<t.next)return false;
    const tile=t.kind==='nullifier'?shadowSurface(t.cam):null;
    if(t.kind==='nullifier'&&!tile)return false;
    t.pendingAttackUntil=performance.now()+280;
    connectionSystem.send({t:'devourerControl',id:t.devourerId,action:'attack',heading:t.viewYaw,...tile});return true;
  }
  function updateDevourerInput(dt=0){
    const t=rewardsSystem.killstreakTargeting;
    if(!t?.devourerId)return;
    if(t.kind==='nullifier'&&t.readyAt>matchSystem.serverNow())return;
    const now=performance.now(),controller=devicesSystem.controllerInputActive();
    if(controller){
      const delta=controllerSystem.controllerAimDelta(dt);
      if(t.kind==='nullifier')lookDevourer(-delta.yaw,-delta.pitch);
      else lookDevourer(-delta.yaw*1.65,-delta.pitch*1.35);
    }
    const {mx:x,mz:z}=movementSystem.movementInput({remoteControl:true});
    const h=t.viewYaw,co=Math.cos(h),si=Math.sin(h);
    if(t.kind!=='nullifier')for(let i=0;i<12;i++)t.sense[i]+=(t.senseTarget[i]-t.sense[i])*Math.min(1,dt*8);
    if(now-lastWormSteer<80)return;
    lastWormSteer=now;
    connectionSystem.send({t:'devourerControl',id:t.devourerId,action:'steer',x:t.kind!=='nullifier'&&z>0?0:x*co+z*si,z:t.kind!=='nullifier'&&z>0?0:-x*si+z*co,heading:h});
  }
  function beginDevourer(kind){
    movementSystem.keys.clear();touchSystem.resetTouchInput();combatSystem.clearFireInput();
    equipmentSystem.cancelEquipmentAction();movementSystem.cancelSprint();scoresSystem.scoreboardOpen=false;
    rewardsSystem.killstreakTargeting={kind,pendingWorm:true,requestedAt:performance.now()};
    connectionSystem.send({t:'killstreak',kind});hudSystem.invalidate();return true;
  }
  function closeKillstreakTargeting({ recapture = false } = {}) {
    if (!rewardsSystem.killstreakTargeting) return;
    if(rewardsSystem.killstreakTargeting.devourerId||rewardsSystem.killstreakTargeting.pendingWorm)return;
    rewardsSystem.killstreakTargeting = null;
    rewardsSystem.killstreakTargetRect = null;
    rewardsSystem.killstreakTargetConfirmRect = null;
    rewardsSystem.killstreakTargetCancelRect = null;
    hudSystem.invalidate();
    if (recapture && devicesSystem.mouseCaptureRequired())
      void lifecycleSystem.shell.capturePointerFromGesture();
  }
  function openKillstreakTargeting(kind) {
    const id = normalizeKillstreak(kind),
      spec = KILLSTREAK_SPECS[id];
    if (!spec?.targeted || !killstreakCanUse(id)) return false;
    movementSystem.keys.clear();
    touchSystem.resetTouchInput();
    combatSystem.clearFireInput();
    equipmentSystem.cancelEquipmentAction();
    movementSystem.cancelSprint();
    scoresSystem.scoreboardOpen = false;
    rewardsSystem.killstreakSelected = id;
    rewardsSystem.killstreakTargeting = {
      kind: id,
      x: movementSystem.position?.x || 0,
      z: movementSystem.position?.z || 0,
      chosen: false,
      quickDeploy: id === 'asteroids',
    };
    // Show a useful initial target along the player's current view. It is
    // always movable until A/Enter/Deploy; no lock-and-confirm step.
    if (rewardsSystem.killstreakTargeting.quickDeploy) {
      const limit = minimapSystem.minimapWorldLimit(),
        distance = Math.max(8, (Number(spec.targetRadius) || 20) * 0.75);
      rewardsSystem.killstreakTargeting.x = graphicsSystem.THREE.MathUtils.clamp(
        rewardsSystem.killstreakTargeting.x - Math.sin(playerSystem.yaw || 0) * distance, -limit, limit);
      rewardsSystem.killstreakTargeting.z = graphicsSystem.THREE.MathUtils.clamp(
        rewardsSystem.killstreakTargeting.z - Math.cos(playerSystem.yaw || 0) * distance, -limit, limit);
    }
    rewardsSystem.killstreakTargetRect = null;
    rewardsSystem.killstreakTargetConfirmRect = null;
    rewardsSystem.killstreakTargetCancelRect = null;
    if (
      (widgetsSystem.tree.pointerLockElement || widgetsSystem.tree.webkitPointerLockElement) ===
      widgetsSystem.canvas
    )
      (widgetsSystem.tree.exitPointerLock || widgetsSystem.tree.webkitExitPointerLock)?.call(
        widgetsSystem.tree,
      );
    hudSystem.invalidate();
    return true;
  }
  function confirmKillstreakTarget({ recapture = false } = {}) {
    if(rewardsSystem.killstreakTargeting?.devourerId||rewardsSystem.killstreakTargeting?.pendingWorm)return false;
    if (!rewardsSystem.killstreakTargeting || !killstreakCanUse(rewardsSystem.killstreakTargeting.kind))
      return false;
    if (!rewardsSystem.killstreakTargeting.chosen && !rewardsSystem.killstreakTargeting.quickDeploy) {
      feedbackSystem.showToast('SELECT A TARGET FIRST', {
        duration: 900,
        key: 'streak-target',
      });
      return false;
    }
    const target = {
      ...rewardsSystem.killstreakTargeting,
    };
    connectionSystem.send({
      t: 'killstreak',
      kind: target.kind,
      x: target.x,
      z: target.z,
    });
    closeKillstreakTargeting({recapture});
    return true;
  }
  function requestKillstreak(kind = rewardsSystem.killstreakSelected) {
    const id = normalizeKillstreak(kind);
    if (!killstreakCanUse(id)) {
      feedbackSystem.showActionFeedback('NOT READY', 'streak');
      return false;
    }
    rewardsSystem.killstreakSelected = id;
    if(id==='devourer'||id==='nullifier')return beginDevourer(id);
    if (KILLSTREAK_SPECS[id]?.targeted) return openKillstreakTargeting(id);
    combatSystem.clearFireInput();
    equipmentSystem.cancelEquipmentAction();
    connectionSystem.send({
      t: 'killstreak',
      kind: id,
    });
    return true;
  }
  function killstreakTargetFromCanvas(x, y, { choose = true, recapture = false } = {}) {
    const r = rewardsSystem.killstreakTargetRect;
    if (!r || !touchSystem.pointInRect(x, y, r) || !rewardsSystem.killstreakTargeting) return false;
    const limit = minimapSystem.minimapWorldLimit();
    rewardsSystem.killstreakTargeting.x = graphicsSystem.THREE.MathUtils.clamp(
      (((x - r.x) / r.w) * 2 - 1) * limit,
      -limit,
      limit,
    );
    rewardsSystem.killstreakTargeting.z = graphicsSystem.THREE.MathUtils.clamp(
      (((y - r.y) / r.h) * 2 - 1) * limit,
      -limit,
      limit,
    );
    if(rewardsSystem.killstreakTargeting.devourerId||rewardsSystem.killstreakTargeting.pendingWorm)return false;
    if (choose) {
      rewardsSystem.killstreakTargeting.chosen = true;
      if (rewardsSystem.killstreakTargeting.quickDeploy)
        return confirmKillstreakTarget({ recapture });
    }
    hudSystem.invalidate();
    return true;
  }
  function updateControllerKillstreakTarget(dt, pressed) {
    if (!rewardsSystem.killstreakTargeting) return false;
    const t=rewardsSystem.killstreakTargeting;
    if(t.devourerId||t.pendingWorm){
      if(pressed[GAMEPAD_BUTTON.RT])attackDevourer();
      return true;
    }
    const limit = minimapSystem.minimapWorldLimit(),
      speed = Math.max(24, limit * (rewardsSystem.killstreakTargeting.quickDeploy ? 1.8 : 1.2)),
      moving =
        (rewardsSystem.killstreakTargeting.quickDeploy || !rewardsSystem.killstreakTargeting.chosen) &&
        (Math.abs(devicesSystem.gamepadFrame.moveX) > 0.08 ||
          Math.abs(devicesSystem.gamepadFrame.moveY) > 0.08);
    if (moving) {
      rewardsSystem.killstreakTargeting.x = graphicsSystem.THREE.MathUtils.clamp(
        rewardsSystem.killstreakTargeting.x + devicesSystem.gamepadFrame.moveX * speed * dt,
        -limit,
        limit,
      );
      rewardsSystem.killstreakTargeting.z = graphicsSystem.THREE.MathUtils.clamp(
        rewardsSystem.killstreakTargeting.z + devicesSystem.gamepadFrame.moveY * speed * dt,
        -limit,
        limit,
      );
    }
    if (pressed[GAMEPAD_BUTTON.A]) {
      if (rewardsSystem.killstreakTargeting.quickDeploy || rewardsSystem.killstreakTargeting.chosen) confirmKillstreakTarget();
      else {
        rewardsSystem.killstreakTargeting.chosen = true;
        feedbackSystem.showToast('TARGET LOCKED · A DEPLOY · B EDIT', {
          duration: 1100,
          key: 'streak-target',
        });
      }
    } else if (pressed[GAMEPAD_BUTTON.B]) {
      if (!rewardsSystem.killstreakTargeting.quickDeploy && rewardsSystem.killstreakTargeting.chosen) {
        rewardsSystem.killstreakTargeting.chosen = false;
        feedbackSystem.showToast('TARGET UNLOCKED', {
          duration: 700,
          key: 'streak-target',
        });
      } else closeKillstreakTargeting();
    }
    hudSystem.invalidate();
    return true;
  }
  rewardsSystem.killstreakStatus = {
    streak: 0,
    available: [],
    earned: [],
  };
  Object.assign(rewardsSystem, {
    receiveDevourer,finishDevourerControl,updateDevourerInput,lookDevourer,attackDevourer,
    applyKillstreakState,
    resetKillstreakClientState,
    cycleKillstreak,
    closeKillstreakTargeting,
    confirmKillstreakTarget,
    requestKillstreak,
    killstreakTargetFromCanvas,
    updateControllerKillstreakTarget,
  });
}
