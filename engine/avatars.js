import { soccerStyle,soccerTarget,soccerLockRadius } from '../soccer-rules.js?v=4.14.132';
import { createAuthoredServerCollision } from '../authored-server-collision.js?v=4.14.132';
import { advanceSoccerLaunch } from '../soccer-launch.js?v=4.14.132';
import { meleePose } from '../melee-presentation.js?v=4.14.132';
import { buildMeleeModel } from '../melee-model.js?v=4.14.132';
import { baseGameplayQuality } from './adaptive-quality.js?v=4.14.132';
import { traversalPresentation } from '../traversal-presentation.js?v=4.14.132';
import { syncFlash } from '../muzzle.js?v=4.14.132';
import { recoil } from '../carry.js?v=4.14.132';
import { weaponFamily, resolveWeaponRules, WEAPON_SWITCH_MS } from '../game-config.js?v=4.14.132';
import { advanceDrive } from '../locomotion.js?v=4.14.132';
import { poseOperator } from '../operator.js?v=4.14.132';
import { gaitStep } from '../game-feel.js?v=4.14.132';
import { battleRifleCycle } from '../battle-rifle.js?v=4.14.132';
import { poseWeaponModel } from '../weapon-models.js?v=4.14.132';
import { updateBossPresentation } from '../mode-presentation.js?v=4.14.132';
import { actorScale } from '../actor-rules.js?v=4.14.132';
import { RELATIONSHIP, normalizeTeam, teamLabel, relationshipColor } from '../team-model.js?v=4.14.132';
import { matchAllowsMovement } from '../gameplay-phase.js?v=4.14.132';
import { traversalPose } from '../movement-model.js?v=4.14.132';
import {fallStyle,ease} from '../fall.js?v=4.14.132';
const standardFall=fallStyle('tdm','',1,'');
export function installAvatarsSystem({
  movementSystem,
  mapsSystem,
  graphicsSystem,
  tuningSystem,
  rulesSystem,
  infectionSystem,
  loadoutSystem,
  identitySystem,
  settingsSystem,
  hudSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  combatSystem,
  soundSystem,
  diagnosticsSystem,
  actorsSystem,
  snapshotSystem,
  effectsSystem,
  devicesSystem,
  lifecycleSystem,
  scenerySystem,
  avatarsSystem,
}) {
  let infectedUniform,soccerGeometry,soccerCollision;
  avatarsSystem.REMOTE_HIT_FLASH_MS = 120;
  function syncRemoteBodyVisual(r, now = performance.now()) {
    const distance =
      baseGameplayQuality(settingsSystem.playerSettings.graphics, identitySystem.isTouch) === 'low'
        ? 13
        : baseGameplayQuality(settingsSystem.playerSettings.graphics, identitySystem.isTouch) === 'high'
          ? 32
          : 22;
    const threshold =
      (distance + (r.rig.far ? -1 : 1)) *
      Math.max(1, opticsSystem.baseFov / (graphicsSystem.camera?.fov || opticsSystem.baseFov));
    const far = graphicsSystem.camera?.position.distanceToSquared(r.group.position) > threshold * threshold;
    r.rig.uniform(avatarsSystem.operatorUniform(r.team, r.zombie), r.zombie, far);
    r.weaponViews[r.weapon]?.detail?.(far);
    if (r.weapon === 'akimbo1887') r.weaponViews.akimboLeft?.detail?.(far);
    r.factionColor = rulesSystem.remoteFactionColor(r.team, r.zombie);
    const mat = r.rig.material,
      flashing = now < Number(r.hitFlashUntil || 0);
    mat.emissive.set(flashing ? 0xd8d1c0 : 0);
    mat.emissiveIntensity = flashing ? 0.34 : 1;
  }
  function updateOperatorPose(r, now, actor = null, pose = null) {
    const air = actor ? !!actor.airborne : r.airborne;
    const down=actor ? actor.dead : r.hp<=0;
    const bend=down ? r.fallWeight||0 : 0;
    r.rig.air = air && !down;
    poseOperator(r, now, {
      crouch: actor ? (actor.crouchBlend ?? +!!actor.crouched) : r.crouchBlend || 0,
      slide: actor ? (actor.slideBlend ?? +!!actor.sliding) : r.slideBlend || 0,
      run: actor ? (actor.sprintBlend ?? +!!actor.sprinting) : r.sprintBlend || 0,
      speed: actor?.gait ?? r.gaitBlend ?? 0,
      drive: actor ? actor.drive : r.drive,
      phase: actor?.phase ?? r.animPhase ?? 0,
      action: actor ? actor.poseLower || 0 : r.poseLower || 0,
      kick: actor ? pose?.kick || 0 : recoil(now - (r.shotAt || -Infinity)),
      reload: actor ? pose?.reload || 0 : r.reloadProgress || 0,
      empty: actor ? pose?.empty : r.ammo[r.weapon] === 0,
      air: air && !down,
      special: !actor && !!(r.traversal || r.ladder),
      climbing: !actor && r.traversal ? traversalPresentation(r.traversal,
        traversalPose(r.traversal,now-snapshotSystem.currentRemoteViewDelayMs(r.bot)).progress) : null,
      pitch: actor?.pitch ?? r.renderPitch ?? 0,
      zombie: actor ? !!actor.zombie : r.zombie,
      dead: down,
      weapon: actor?.weapon || r.weapon,
      aim: actor ? (actor.aimBlend ?? actor.ads) : (r.aimBlend ?? r.ads),
    });
    if (bend) {
      const b=r.rig, side=r.model.rotation.z<0?-1:1;
      b.body.rotation.x += (.13 + .34*(1-bend))*bend;
      b.armL.rotation.x += (.4+.19*side)*bend;
      b.armR.rotation.x += (.4-.19*side)*bend;
      b.legL.rotation.x += (.18+.13*side)*bend;
      b.legR.rotation.x += (.18-.13*side)*bend;
      b.head.rotation.x *= 1-bend;
    }
  }
  function disposeRemoteTag(r) {
    if (!r?.tag) return;
    r.group.remove(r.tag);
    r.tag.material?.map?.dispose?.();
    r.tag.material?.dispose?.();
    r.tag = null;
  }
  function remoteNameTagVisible(r) {
    if (!r || r.hp <= 0) return false;
    const role = rulesSystem.gameplayRelation(r.team, r.bot);
    return role !== RELATIONSHIP.ENEMY || identitySystem.samePlayerId(r.id, hudSystem.aimedRemoteId) || hudSystem.soccerLock?.id===r.id;
  }
  function updateRemoteNameTagPresentation(r) {
    if (!r?.tag) return;
    const role = rulesSystem.gameplayRelation(r.team, r.bot),
      visible = remoteNameTagVisible(r);
    r.tag.visible = visible;
    if (!visible) return;
    const distance = graphicsSystem.camera?.position
        ? graphicsSystem.camera.position.distanceTo(r.group.position)
        : 0,
      enemy = role === RELATIONSHIP.ENEMY,
      opacity = enemy
        ? 0.96
        : graphicsSystem.THREE.MathUtils.clamp(0.96 - Math.max(0, distance - 24) / 220, 0.56, 0.96);
    r.tag.material.opacity = opacity;
  }
  function syncRemoteRelationshipVisual(r, { forceTag = false, source = 'relationship' } = {}) {
    if (!r) return;
    const role = rulesSystem.gameplayRelation(r.team, r.bot),
      color = relationshipColor(role),
      label = r.bot && !r.zombie ? `[BOT] ${r.name}` : r.name,
      tagChanged = forceTag || !r.tag || r.tagColor !== color || r.tagLabel !== label;
    r.relationship = role;
    r.relationshipColor = color;
    r.minimapColor = color;
    if (tagChanged) {
      disposeRemoteTag(r);
      r.tag = actorsSystem.makeNameTag(label, color);
      r.tag.position.set(0, 2.18, 0);
      r.group.add(r.tag);
      r.tagColor = color;
      r.tagLabel = label;
    }
    updateRemoteNameTagPresentation(r);
    diagnosticsSystem.diagnosticsVisualEvent('remote_relationship_visual', {
      id: String(r.id || ''),
      team: String(r.team || ''),
      teamLabel: teamLabel(r.team),
      role,
      color,
      source: String(source || 'relationship'),
    });
  }
  function applyRemoteIdentityVisual(
    r,
    { team = r?.team, bot = r?.bot, zombie = r?.zombie, name = r?.name, source = 'identity' } = {},
  ) {
    if (!r) return;
    r.team = normalizeTeam(team);
    r.bot = !!bot;
    r.zombie = !!zombie;
    r.name = String(name || r.name || 'Player');
    syncRemoteBodyVisual(r);
    syncRemoteRelationshipVisual(r, {
      forceTag: true,
      source,
    });
    diagnosticsSystem.diagnosticsVisualEvent('remote_identity_visual', {
      id: String(r.id || ''),
      team: r.team,
      teamLabel: teamLabel(r.team),
      factionColor: r.factionColor,
      bot: r.bot,
      zombie: r.zombie,
      source: String(source || 'identity'),
    });
  }
  function applyDeathPose(r, dead, dt, start = r.deathPose, style = r.fall || standardFall, recordedAir) {
    if (!dead) {
      if (r.deathPose || r.fallWeight) {
        r.model.rotation.x = r.model.rotation.z = r.model.position.y = 0;
        r.deathPose = r.fallWeight = 0;
      }
      return 0;
    }
    // Authored collapse, weight transfer, then a short, damped settle.
    const t=r.deathPose=Math.min(1,start+dt*1000/style.ms);
    const weight=r.fallWeight=ease(t/.88), contact=ease((t-.69)/.31);
    const scale=r.model.scale.x;
    const pos=r.group.position;
    // A launch already carries the actor through the air. Only settle at contact.
    const airborneArc=style.key==='arc' && (recordedAir ?? (r.soccerLaunch ? !r.soccerLaunch.settled : r.airborne));
    if (!airborneArc && (!r.fallFloor || r.fallFloor.x!==pos.x || r.fallFloor.z!==pos.z || r.fallFloor.y!==pos.y)) {
      const ground=mapsSystem.worldSupportHeight(pos.x,pos.z,pos.y+.03,false);
      r.fallFloor={x:pos.x,y:pos.y,z:pos.z,offset:Number.isFinite(ground)?Math.min(0,ground-pos.y):0};
    }
    r.model.rotation.z=style.side*(1.53*weight+.042*(weight-contact));
    r.model.rotation.x=style.tilt*weight;
    const sink=style.key==='burrow' ? ease((t-.14)/.86) : 0;
    r.model.position.y=weight*(scale*(.25+.033*(1-contact))+(airborneArc?0:r.fallFloor.offset))-sink*scale*1.1;
    if (sink===1) r.group.visible=false;
    return weight;
  }
  function presentRemoteMelee(r,srv,dead,traversing,laddering) {
    const m=r.meleePresentation;
    if(r.meleeProp)r.meleeProp.visible=false;
    if(!m || dead || traversing || laddering || r.zombie)return;
    const age=srv-m.startedAt;
    if(age<0)return;
    const p=meleePose(m.kind,age);
    if(!p.visible){r.meleePresentation=null;return;}
    if(r.meleePropKind!==m.kind){
      if(r.meleeProp){r.model.remove(r.meleeProp);effectsSystem.disposeObject3D(r.meleeProp);}
      r.meleeProp=buildMeleeModel(graphicsSystem.THREE,m.kind);
      r.meleePropKind=m.kind;r.model.add(r.meleeProp);
    }
    const prop=r.meleeProp;
    // Hide the assembled held weapon, not its component meshes. The normal
    // operator pose restores the assembled group when the swing ends.
    if(r[r.weapon])r[r.weapon].visible=false;
    prop.visible=true;
    prop.scale.setScalar(m.kind==='sword'?.62:.44);
    // The actor faces its local -Z; pose is applied after the regular rig pose.
    const a=p.strike,w=p.weight;
    prop.position.set(.35-(m.kind==='sword'?a*.7:a*.22),1.2+a*.18,-.35-a*.45);
    prop.rotation.set(p.rx,0,p.rz);
    r.rig.armR.rotation.set(-.8-a*1.1, m.kind==='sword'?-a*1.1:0,.35-a*.3);
    r.rig.elbowR.rotation.x=.35*(1-a);
    r.rig.armL.rotation.x=-.7*w;
  }
  let frustum, viewProjection, bounds;
  function updateRemoteVisuals(dt) {
    const camera=graphicsSystem.camera;
    const thin = actorsSystem.remotes.size && !graphicsSystem.audioListenerCamera &&
      !graphicsSystem.renderer.shadowMap.enabled && camera.isPerspectiveCamera;
    if(thin){
      const T=graphicsSystem.THREE;
      frustum??=new T.Frustum();
      viewProjection??=new T.Matrix4();
      bounds??=new T.Sphere(new T.Vector3(),4);
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    const now = performance.now(),
      srv = matchSystem.serverNow(),
      humanDelay=snapshotSystem.currentRemoteViewDelayMs(false,srv),
      botDelay=snapshotSystem.currentRemoteViewDelayMs(true,srv);
    for (const [id] of actorsSystem.remotes) {
      if (identitySystem.samePlayerId(id, identitySystem.clientId)) actorsSystem.removeRemote(id);
    }
    for (const r of actorsSystem.remotes.values()) {
      const previousY=r.group.position.y, previousX = r.group.position.x,
        previousZ = r.group.position.z;

      const delay=r.bot?botDelay:humanDelay, remoteRenderAt=srv-delay,remoteTraversalNow=now-delay;
      const traversalPoseNow = r.traversal ? traversalPose(r.traversal, remoteTraversalNow) : null;
      if (r.traversal && traversalPoseNow?.done) r.traversal = null;
      const traversing = !!traversalPoseNow && !traversalPoseNow.done,
        laddering = !!r.ladder,
        rendered = traversing ? traversalPoseNow : snapshotSystem.remoteSnapshotAt(r, remoteRenderAt);
      if (rendered) {
        if(traversalPoseNow||laddering||r.hp<=0)r.drawStamp=null;
        else snapshotSystem.presentRemote(r,rendered,now);
        r.group.position.set(rendered.x, rendered.y, rendered.z);
        if (Number.isFinite(Number(rendered.yaw))) r.group.rotation.y = Number(rendered.yaw);
        if (Number.isFinite(Number(rendered.pitch))) r.renderPitch = Number(rendered.pitch);
        if (typeof rendered.ads === 'boolean') r.ads = rendered.ads;
        if (typeof rendered.crouched === 'boolean') r.crouched = rendered.crouched;
        if (typeof rendered.sprinting === 'boolean') r.sprinting = rendered.sprinting;
        if (typeof rendered.sliding === 'boolean') r.sliding = rendered.sliding;
        r.airborne =
          traversing ||
          laddering ||
          rendered.y > mapsSystem.worldSupportHeight(rendered.x, rendered.z, rendered.y) + 0.08;
      }
      const dead = r.hp <= 0;
      if (dead || traversing || laddering) r.drive = null;
      if (dead && r.bossView) r.bossView.tell.visible = false;
      // A confirmed capture has no ground corpse. A new living snapshot
      // resets visibility; unrelated deaths retain their normal pose.
      r.group.visible = !(dead && r.ufoDeath);
      if(dead && r.soccerLaunch && !r.soccerLaunch.settled){
        r.soccerLaunch.blend=0;
      }
      if(dead && r.soccerLaunch){
        const p=advanceSoccerLaunch(r.soccerLaunch,dt,mapsSystem.activeWorldCollision);
        r.group.position.set(p.x,p.y,p.z);
      }
      applyDeathPose(r, dead && !r.ufoDeath, dt);
      if(dead && r.soccerLaunch){
        const launch=r.soccerLaunch;
        if(launch.settled) launch.blend=Math.min(1,(launch.blend||0)+dt*4);
        const mix=1-ease(launch.blend||0);
        r.model.rotation.x+=(-Math.min(1.2,launch.age*2.7)-r.model.rotation.x)*mix;
        r.model.rotation.z+=(Math.min(1,launch.age*6)*(.25+Math.sin(launch.age*4)*.3)-r.model.rotation.z)*mix;
      }
      updateRemoteNameTagPresentation(r);
      // Interpolate movement every frame. Allow a wide margin for limbs
      // and refresh the pose immediately whenever the camera turns back.
      if(thin && !dead && !r.boss && !traversing && !laddering &&
         now-(r.lastCosmeticAt??-Infinity)<80){
        bounds.center.copy(r.group.position);
        bounds.center.y+=1;
        if(!frustum.intersectsSphere(bounds)){
          r.poseDebt=Math.min(.08,(r.poseDebt||0)+dt);
          continue;
        }
      }
      const poseDt=dt+(r.poseDebt||0);
      r.poseDebt=0;
      r.lastCosmeticAt=now;
      syncRemoteBodyVisual(r,now);
      if (!dead) {
        r.crouchBlend = playerSystem.expFollow(r.crouchBlend || 0, r.crouched ? 1 : 0, 13, poseDt);
        r.sprintBlend = playerSystem.expFollow(r.sprintBlend || 0, r.sprinting ? 1 : 0, 16, poseDt);
        r.slideBlend = playerSystem.expFollow(r.slideBlend || 0, r.sliding ? 1 : 0, 18, poseDt);
        r.model.scale.y = actorScale(r);
        r.aimBlend = playerSystem.expFollow(r.aimBlend ?? +!!r.ads, +!!r.ads, 18, poseDt);
        if (r.tag)
          r.tag.position.y =
            (r.boss ? r.bossScale : 1) * graphicsSystem.THREE.MathUtils.lerp(2.18, 1.48, r.crouchBlend);
        const pos = r.group.position;
        if (!traversing && !laddering) {
          // Sample the terrain only near the observer and on natural ground.
          const floor =
            !r.rig.far &&
            !r.airborne &&
            graphicsSystem.camera.position.distanceToSquared(pos) < 225 &&
            Math.abs(pos.y - mapsSystem.terrainHeight(pos.x, pos.z)) < 0.06
              ? mapsSystem.terrainHeight
              : null;
          r.drive = advanceDrive(
            r.drive,
            pos,
            r.group.rotation.y,
            poseDt,
            r.airborne,
            r.crouchBlend,
            r.slideBlend,
            r.model.scale.x,
            floor,
          );
        }
        const distance = Math.hypot(r.group.position.x - previousX, r.group.position.z - previousZ);
        if(laddering)soundSystem.ladderContact?.(r,r.group.position.y-previousY,r.group.position);
        if(r.sliding&&!r.slideAudible&&!laddering&&!traversing){
          const p=r.group.position;
          soundSystem.playSpatialCue('slide',p.x,p.y,p.z,26,.51);
        }
        r.slideAudible=!!r.sliding;
        const walking =
          !r.airborne &&
          !traversing &&
          !laddering &&
          !r.sliding &&
          dt > 0 &&
          distance > 0.16 * dt &&
          distance < Math.max(0.6, dt * 22);
        const speed = walking
          ? Math.min(1, distance / (dt * rulesSystem.movementSettings.runSpeed * 0.75))
          : 0;
        r.gaitBlend = playerSystem.expFollow(r.gaitBlend || 0, speed, 16, dt);
        const previousPhase = r.animPhase;
        if (walking)
          r.animPhase = gaitStep(previousPhase, distance, rulesSystem.movementSettings.runSpeed, r.crouched);
        if (walking && r.drive?.contact && now >= r.nextFootstepAt) {
          r.footstepSide = +(r.drive.contact > 0);
          soundSystem.playSpatialCue(
            r.footstepSide ? 'footstepRight' : 'footstepLeft',
            r.group.position.x,
            r.group.position.y,
            r.group.position.z,
            30,
            r.crouched ? 0.24 : r.sprinting ? 0.52 : 0.42,
          );
          if (
            r.sprinting &&
            r.group.visible &&
            !avatarsSystem.reduceMotion?.matches &&
            graphicsSystem.graphicsPresentation().decoration &&
            mapsSystem.currentMapId !== 'moon'
          ) {
            if (
              pos.distanceToSquared(graphicsSystem.camera.position) < 225 &&
              Math.abs(pos.y - mapsSystem.terrainHeight(pos.x, pos.z)) < 0.12
            ) {
              const f = r.footstepSide ? r.drive.right : r.drive.left;
              effectsSystem.liveEffects?.impact(
                {
                  x: f.wx,
                  y: pos.y,
                  z: f.wz,
                },
                'step',
              );
            }
          }
          r.nextFootstepAt = now + 120;
        }
        if (traversing) {
          const p = traversalPoseNow.progress,
            pose = traversalPresentation(r.traversal,p);
          r.armL.rotation.x = -0.65 - pose.reach*1.22;
          r.armR.rotation.x = -0.65 - pose.reach*1.22;
          r.armL.rotation.z = -0.24;
          r.armR.rotation.z = 0.24;
          r.legL.rotation.x = 0.48 * pose.knee;
          r.legR.rotation.x = -0.3 * pose.knee;
        }
        if (laddering) {
          const phase = (now * 0.01) % (Math.PI * 2),
            wave = Math.sin(phase);
          r.armL.rotation.x = -1.35 + wave * 0.34;
          r.armR.rotation.x = -1.35 - wave * 0.34;
          r.armL.rotation.z = -0.2;
          r.armR.rotation.z = 0.2;
          r.legL.rotation.x = -wave * 0.42;
          r.legR.rotation.x = wave * 0.42;
        }
        const reloadActive = r.reloadUntil > srv;
        if (!reloadActive) {
          if (r.reloadUntil) {
            const w = r.reloadWeapon || r.weapon;
            r.ammo[w] = resolveWeaponRules(
              rulesSystem.worldSettings,
              w,
              effectsSystem.remoteAttachmentsForWeapon(r, w),
            ).mag;
          }
          r.reloadUntil = 0;
          r.reloadStartedAt = 0;
        }
        const remoteReloadWeapon = r.reloadWeapon || r.weapon,
          remoteMods = remoteReloadWeapon === r.primaryWeapon ? r.primaryAttachments : r.secondaryAttachments,
          total =
            resolveWeaponRules(rulesSystem.worldSettings, remoteReloadWeapon, remoteMods).reloadMs || 650,
          reloadP =
            reloadActive && remoteReloadWeapon === r.weapon
              ? graphicsSystem.THREE.MathUtils.clamp(
                  (srv - (r.reloadStartedAt || srv)) / Math.max(1, total),
                  0,
                  1,
                )
              : 0;
        r.reloadProgress = reloadP;
        const swapP = r.swapStartedAt
            ? graphicsSystem.THREE.MathUtils.clamp(
                (now - r.swapStartedAt) / Math.max(1, WEAPON_SWITCH_MS),
                0,
                1,
              )
            : 1,
          swapCurve = swapP < 1 ? Math.sin(Math.PI * swapP) : 0;
        if (swapP >= 1) r.swapStartedAt = 0;
        r.poseLower = swapCurve * 0.26;
        if (r.weapon === 'akimbo1887' && r.akimboCycleStartedAt) {
          const lc = akimbo1887CycleState(r.akimboCycleStartedAt.left, now, 'left'),
            rc = akimbo1887CycleState(r.akimboCycleStartedAt.right, now, 'right');
          r.akimboLeft.rotation.set(-0.08 + lc.spin, 0.14, -0.03);
          r.akimboRight.rotation.set(-0.08 + rc.spin, -0.14, 0.03);
        }
        for (const view of Object.values(r.weaponViews || {})) {
          const active = view.id === r.weapon,
            age = now - (r.shotAt || 0),
            actionMs = combatSystem.weaponVisualKickProfile(view.id).actionMs;
          let shot = active && age >= 0 && age < actionMs ? Math.sin((Math.PI * age) / actionMs) : 0;
          if (weaponFamily(view.id) === 'shotgun') {
            const p = graphicsSystem.THREE.MathUtils.clamp((age - 150) / 470, 0, 1);
            shot = active
              ? p < 0.44
                ? graphicsSystem.THREE.MathUtils.smoothstep(p, 0, 0.44)
                : 1 - graphicsSystem.THREE.MathUtils.smoothstep(p, 0.44, 1)
              : 0;
          }
          const cycle =
            weaponFamily(view.id) === 'battleRifle'
              ? reloadActive && active
                ? battleRifleCycle(1, 1 + Math.max(0, (reloadP - 0.6) / 0.4) * 1000, 1000)
                : battleRifleCycle(r.battleRifleCycleStartedAt, now, r.battleRifleCycleDuration)
              : null;
          poseWeaponModel(view, {
            shot,
            reload: reloadActive && active ? reloadP : 0,
            empty: r.ammo[view.id] === 0,
            loaded: r.ammo[view.id] !== 0,
            cycle,
          });
          if (view.flash) {
            const hand = view === r.weaponViews.akimboLeft ? 'left' : 'right';
            const shotTime = view.id === 'akimbo1887' ? r.akimboCycleStartedAt?.[hand] : r.shotAt;
            syncFlash(
              view.flash,
              active ? shotTime : 0,
              now,
              view.flash.userData.suppressed,
              avatarsSystem.reduceMotion?.matches,
            );
          }
          if (view.lever) {
            const hand = view === r.weaponViews.akimboLeft ? 'left' : 'right',
              cycle = akimbo1887CycleState(r.akimboCycleStartedAt?.[hand], now, hand);
            view.lever.rotation.x = -cycle.lever;
          }
        }
        if (r.zombie && !traversing && !laddering) {
          const age = srv - r.attackAt,
            windup = r.infectionImpactAt ? Math.max(0, r.infectionImpactAt - r.attackAt) : 0,
            strike =
              age >= 0 && age < windup
                ? -0.35 * (age / Math.max(1, windup))
                : Math.max(0, 1 - (age - windup) / 420);
          r.armL.rotation.x = -1.1 - strike * 0.7;
          r.armR.rotation.x = -1.25 - strike * 0.6;
          r.armL.rotation.z = -0.16;
          r.armR.rotation.z = 0.16;
        }
      }
      if (r.zombie && !r.traversal && !r.ladder) {
        const a = infectionSystem.infectionActorStates.get(r.id),
          active = a && srv < a.abilityUntil,
          windup = active && srv < a.abilityStartsAt;
        if (active) {
          r.body.rotation.x = windup ? -0.15 : a.infectionClass === 'brute' ? 0.23 : 0.13;
          r.armL.rotation.x = windup ? -0.65 : a.infectionClass === 'leaper' ? -1.8 : -1.25;
          r.armR.rotation.x = r.armL.rotation.x;
          if (r.airborne && a.infectionClass === 'leaper') {
            r.legL.rotation.x = -0.9;
            r.legR.rotation.x = -0.55;
          }
        }
      }
      if (r.bossView) updateBossPresentation(r, srv);
      updateOperatorPose(r, now);
      if(!dead && r.weapon==='soccerBall' && r.weaponViews.soccerBall){
        const view=r.weaponViews.soccerBall, age=now-(r.shotAt||-10000),p=age<500?Math.sin(Math.PI*Math.max(0,age)/500):0;
        view.group.position.set(0,.18,-.55);view.group.rotation.set(0,0,0);view.ball.position.set(0,0,0);view.group.visible=!traversing&&!laddering;
        for(const leg of Object.values(view.legs))leg.visible=false;
        const left=r.primaryAttachments?.foot!=='cristianoFoot';
        if(p>0){const leg=left?r.rig.legL:r.rig.legR;leg.rotation.x=-p*1.7;}
      }
      presentRemoteMelee(r,remoteRenderAt,dead,traversing,laddering);
      if (r.godRing?.visible) {
        r.godRing.rotation.z += dt * 1.8;
        r.godRing.material.opacity = 0.66 + 0.24 * Math.sin(now * 0.004 + r.group.position.x);
      }
    }
    scenerySystem.updateShadows();
    actorsSystem.updateTeammateDeathMarkers(now);
    updateAimNameplates(now);
  }
  function updateAimNameplates(now = performance.now()) {
    if (
      !graphicsSystem.THREE ||
      !graphicsSystem.camera ||
      !graphicsSystem.worldRoot ||
      !matchAllowsMovement(matchSystem.matchState) ||
      playerSystem.hp <= 0
    ) {
      hudSystem.aimedRemoteId = '';hudSystem.soccerLock=null;
      for (const r of actorsSystem.remotes.values()) updateRemoteNameTagPresentation(r);
      return;
    }
    if (now < hudSystem.nextAimTagCheckAt) return;
    hudSystem.nextAimTagCheckAt = now + 70;
    hudSystem.soccerLock=null;
    if(playerSystem.currentWeapon==='soccerBall' && mapsSystem.worldGeometry && lifecycleSystem.shell.canPlay){
      if(soccerGeometry!==mapsSystem.worldGeometry){soccerGeometry=mapsSystem.worldGeometry;soccerCollision=createAuthoredServerCollision(soccerGeometry);}
      const camera=graphicsSystem.camera, direction=camera.getWorldDirection(new graphicsSystem.THREE.Vector3());
      const style=soccerStyle(loadoutSystem.attachmentsForWeapon('soccerBall'));
      hudSystem.soccerLockRadius=soccerLockRadius(hudSystem.viewH,camera.fov,style);
      const hit=soccerTarget(camera.position.toArray(),direction.toArray(),
        [...actorsSystem.remotes.values()].filter(r=>r.hp>0&&!r.godMode&&rulesSystem.gameplayRelation(r.team,r.bot)===RELATIONSHIP.ENEMY)
         .map(r=>({id:r.id,hp:r.hp,x:r.group.position.x,y:r.group.position.y,z:r.group.position.z,crouched:r.crouched,boss:r.boss,bossScale:r.bossScale})),
        soccerCollision,style);
      if(hit){const projected=new graphicsSystem.THREE.Vector3(...hit.target).project(camera);hudSystem.soccerLock={id:hit.actor.id,x:projected.x,y:projected.y,hidden:hit.hidden};}
    }
    const actor = hudSystem.labelPicker?.pick(
      graphicsSystem.camera,
      graphicsSystem.worldRoot,
      actorsSystem.remotes.values(),
    );
    hudSystem.aimedRemoteId = actor && !rulesSystem.modeFriendly(actor.team) ? String(actor.id) : '';
    for (const r of actorsSystem.remotes.values()) updateRemoteNameTagPresentation(r);
  }
  function updateAim(dt) {
    const target = opticsSystem.adsWanted && playerSystem.hp > 0 && lifecycleSystem.shell.canPlay ? 1 : 0,
      spec = loadoutSystem.effectiveWeaponSpec(playerSystem.currentWeapon),
      transitionMs = Math.max(60, Number(target ? spec.adsInMs : spec.adsOutMs) || 180),
      seconds = Math.max(0.06, transitionMs / 1000),
      frameDt = Math.max(0, Number(dt) || 0);
    if (weaponFamily(playerSystem.currentWeapon) === 'sniper')
      opticsSystem.adsBlend = graphicsSystem.THREE.MathUtils.clamp(
        opticsSystem.adsBlend + (target ? 1 : -1) * (frameDt / seconds),
        0,
        1,
      );
    else {
      const rate = 4.605170186 / seconds,
        follow = 1 - Math.exp(-rate * frameDt);
      opticsSystem.adsBlend += (target - opticsSystem.adsBlend) * follow;
      if (Math.abs(target - opticsSystem.adsBlend) < 0.002) opticsSystem.adsBlend = target;
    }
    // Preserve the optical center and all zoom endpoints. FOV follows actual
    // travel, so sprint held against a wall does not imply forward speed.
    const openFov =
      opticsSystem.baseFov +
      (avatarsSystem.reduceMotion?.matches || playerSystem.hp <= 0
        ? 0
        : (movementSystem.sprintViewBlend * 3.6 + movementSystem.slideViewBlend * 2.1) *
          soundSystem.localMoveAmount);
    if (weaponFamily(playerSystem.currentWeapon) === 'sniper') {
      const desiredFov = graphicsSystem.THREE.MathUtils.lerp(
          openFov,
          opticsSystem.sniperTargetFov(),
          opticsSystem.sniperZoomAmount(),
        ),
        fovFollow = 1 - Math.exp(-18 * Math.max(0, Number(dt) || 0)),
        fov = graphicsSystem.camera.fov + (desiredFov - graphicsSystem.camera.fov) * fovFollow;
      if (Math.abs(graphicsSystem.camera.fov - fov) > 0.03) {
        graphicsSystem.camera.fov = fov;
        graphicsSystem.camera.updateProjectionMatrix();
      }
    } else {
      const eased = opticsSystem.adsBlend * opticsSystem.adsBlend * (3 - 2 * opticsSystem.adsBlend),
        fov = graphicsSystem.THREE.MathUtils.lerp(openFov, spec.adsFov, eased);
      if (Math.abs(graphicsSystem.camera.fov - fov) > 0.03) {
        graphicsSystem.camera.fov = fov;
        graphicsSystem.camera.updateProjectionMatrix();
      }
    }
  }
  function akimbo1887CycleState(startedAt, now, side) {
    if (!startedAt || now < startedAt)
      return {
        active: false,
        p: 1,
        kick: 0,
        spin: 0,
        lever: 0,
        lift: 0,
      };
    const p = graphicsSystem.THREE.MathUtils.clamp(
      (now - startedAt) / devicesSystem.AKIMBO_1887_CYCLE_MS,
      0,
      1,
    );
    if (p >= 1)
      return {
        active: false,
        p: 1,
        kick: 0,
        spin: 0,
        lever: 0,
        lift: 0,
      };
    const kickP = graphicsSystem.THREE.MathUtils.clamp(p / 0.17, 0, 1),
      spinP = playerSystem.smoothstep01((p - 0.09) / 0.73),
      actionP = graphicsSystem.THREE.MathUtils.clamp((p - 0.06) / 0.55, 0, 1);
    return {
      active: true,
      p,
      kick: Math.sin(Math.PI * kickP),
      spin: Math.PI * 2 * spinP,
      lever: Math.sin(Math.PI * actionP) * 1.02,
      lift: Math.sin(Math.PI * spinP) * 0.065,
    };
  }
  infectedUniform = {
    base: tuningSystem.ZOMBIE_BODY_COLOR,
    dark: '#31372a',
    light: '#a6bb7b',
    pattern: 'zombie',
  };
  avatarsSystem.operatorUniform = (team, zombie) =>
    zombie ? infectedUniform : rulesSystem.remoteUniformMeta(normalizeTeam(team), false);
  function watchMotionPreference() {
    avatarsSystem.reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  }
  Object.assign(avatarsSystem, {
    applyDeathPose, fallStyle,
    presentReplayMelee(r,actor,playAt) {
      if(!r)return;
      const saved=r.meleePresentation;
      r.meleePresentation=actor?.meleePresentation;
      try {presentRemoteMelee(r,playAt,!!actor?.dead,!!actor?.traversing,!!actor?.ladder);}
      finally{r.meleePresentation=saved;}
    },
    syncRemoteBodyVisual,
    updateOperatorPose,
    disposeRemoteTag,
    updateRemoteNameTagPresentation,
    syncRemoteRelationshipVisual,
    applyRemoteIdentityVisual,
    updateRemoteVisuals,
    updateAim,
    akimbo1887CycleState,
    watchMotionPreference,
  });
}
